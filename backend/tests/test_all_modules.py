import json
import unittest
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from app.core.security import create_access_token, hash_password
from app.db.session import SessionLocal
from app.models.audit_log import AuditLog
from app.models.food_distribution import FoodDistribution
from app.models.food_donation import FoodDonation
from app.models.food_feedback import FoodFeedback
from app.models.food_handover import FoodHandover
from app.models.food_image import FoodImage
from app.models.food_listing import FoodListing
from app.models.food_quality_report import FoodQualityReport
from app.models.food_reservation import FoodReservation
from app.models.food_safety_check import FoodSafetyCheck
from app.models.ngo import NGO
from app.models.notification import Notification
from app.models.user import AccountStatus, User, UserRole
from app.models.volunteer import NGOVolunteerMembership, Volunteer
from app.services import expiry_service, notification_service
from app.models.notification import NotificationType

BASE_URL = "http://localhost:8000/api/v1"


def api_request(
    method: str,
    path: str,
    token: str | None = None,
    body: dict | None = None,
) -> tuple[int, dict | list]:
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        data=data,
        headers=headers,
        method=method,
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode())


def upload_multipart(
    path: str,
    token: str,
    filename: str,
    content_type: str,
    file_bytes: bytes,
) -> tuple[int, dict | list]:
    boundary = "----AharaLoopTestBoundary7MA4YWxkTrZu0gW"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="files"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + file_bytes + f"\r\n--{boundary}--\r\n".encode()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
    }
    req = urllib.request.Request(f"{BASE_URL}{path}", data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode())


class TestAllBackendModules(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.user_ids: list[int] = []
        cls.listing_ids: list[int] = []
        cls.ngo_ids: list[int] = []
        cls.volunteer_ids: list[int] = []

        db = SessionLocal()
        try:
            s = int(datetime.now(timezone.utc).timestamp())
            cls.donor = User(
                full_name="MDonor",
                email=f"mdonor_{s}@example.com",
                phone=f"+91910001{s % 10000:04d}",
                hashed_password=hash_password("Pass1234!"),
                role=UserRole.DONOR,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            cls.recipient = User(
                full_name="MRecipient",
                email=f"mrecip_{s}@example.com",
                phone=f"+91910002{s % 10000:04d}",
                hashed_password=hash_password("Pass1234!"),
                role=UserRole.RECIPIENT,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            cls.ngo_admin = User(
                full_name="MNGOAdmin",
                email=f"mngo_{s}@example.com",
                phone=f"+91910003{s % 10000:04d}",
                hashed_password=hash_password("Pass1234!"),
                role=UserRole.NGO_ADMIN,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            cls.vol_user = User(
                full_name="MVolunteer",
                email=f"mvol_{s}@example.com",
                phone=f"+91910004{s % 10000:04d}",
                hashed_password=hash_password("Pass1234!"),
                role=UserRole.VOLUNTEER,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            cls.admin = User(
                full_name="MAdmin",
                email=f"madmin_{s}@example.com",
                phone=f"+91910005{s % 10000:04d}",
                hashed_password=hash_password("Pass1234!"),
                role=UserRole.ADMIN,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            db.add_all([cls.donor, cls.recipient, cls.ngo_admin, cls.vol_user, cls.admin])
            db.commit()
            for u in [cls.donor, cls.recipient, cls.ngo_admin, cls.vol_user, cls.admin]:
                db.refresh(u)
                cls.user_ids.append(u.id)

            cls.donor_tok = create_access_token(cls.donor.id)
            cls.recip_tok = create_access_token(cls.recipient.id)
            cls.ngo_tok = create_access_token(cls.ngo_admin.id)
            cls.vol_tok = create_access_token(cls.vol_user.id)
            cls.admin_tok = create_access_token(cls.admin.id)
            cls.suffix = s
        finally:
            db.close()

    @classmethod
    def tearDownClass(cls) -> None:
        db = SessionLocal()
        try:
            if cls.listing_ids:
                db.execute(delete(FoodFeedback).where(FoodFeedback.food_listing_id.in_(cls.listing_ids)))
                db.execute(delete(FoodQualityReport).where(FoodQualityReport.food_listing_id.in_(cls.listing_ids)))
                db.execute(delete(FoodSafetyCheck).where(FoodSafetyCheck.food_listing_id.in_(cls.listing_ids)))
                db.execute(delete(FoodImage).where(FoodImage.food_listing_id.in_(cls.listing_ids)))
                db.execute(delete(FoodHandover).where(FoodHandover.food_listing_id.in_(cls.listing_ids)))
                donation_ids = [
                    d[0] for d in db.query(FoodDonation.id).filter(FoodDonation.food_listing_id.in_(cls.listing_ids)).all()
                ]
                if donation_ids:
                    db.execute(delete(FoodDistribution).where(FoodDistribution.donation_id.in_(donation_ids)))
                    db.execute(delete(FoodDonation).where(FoodDonation.id.in_(donation_ids)))
                db.execute(delete(FoodReservation).where(FoodReservation.food_listing_id.in_(cls.listing_ids)))
                db.execute(delete(FoodListing).where(FoodListing.id.in_(cls.listing_ids)))
            if cls.ngo_ids:
                db.execute(delete(NGOVolunteerMembership).where(NGOVolunteerMembership.ngo_id.in_(cls.ngo_ids)))
                db.execute(delete(NGO).where(NGO.id.in_(cls.ngo_ids)))
            if cls.volunteer_ids:
                db.execute(delete(Volunteer).where(Volunteer.id.in_(cls.volunteer_ids)))
            if cls.user_ids:
                db.execute(delete(Notification).where(Notification.user_id.in_(cls.user_ids)))
                db.execute(delete(AuditLog).where(AuditLog.actor_id.in_(cls.user_ids)))
                db.execute(delete(User).where(User.id.in_(cls.user_ids)))
            db.commit()
        finally:
            db.close()

    def _make_listing(self, qty: int = 10, mode: str = "BOTH") -> int:
        now = datetime.now(timezone.utc)
        st, body = api_request(
            "POST",
            "/food-listings",
            self.donor_tok,
            {
                "title": "Hyderabad Biryani Surplus",
                "description": "Fresh veg biryani",
                "category": "COOKED_MEALS",
                "quantity": qty,
                "quantity_unit": "servings",
                "distribution_mode": mode,
                "pickup_address": "Madhapur, Hyderabad",
                "latitude": 17.4483,
                "longitude": 78.3915,
                "prepared_at": (now - timedelta(hours=1)).isoformat(),
                "available_from": (now - timedelta(minutes=30)).isoformat(),
                "available_until": (now + timedelta(hours=4)).isoformat(),
                "expires_at": (now + timedelta(hours=6)).isoformat(),
                "storage_type": "AMBIENT",
                "allergen_info": [],
                "is_vegetarian": True,
            },
        )
        self.assertEqual(st, 201, body)
        self.listing_ids.append(body["id"])
        return body["id"]

    def test_01_handover_feedback_safety_images_discovery(self) -> None:
        lid = self._make_listing(qty=10, mode="BOTH")

        # Discovery nearby (Madhapur -> 0 km away)
        st, disc = api_request("GET", "/food-discovery/nearby?latitude=17.4483&longitude=78.3915&radius_km=5")
        self.assertEqual(st, 200, disc)
        self.assertTrue(any(item["id"] == lid for item in disc["items"]))

        # Image upload, list, update, delete
        st, imgs = upload_multipart(f"/food-listings/{lid}/images", self.donor_tok, "meal.png", "image/png", b"\x89PNG\r\n\x1a\n1234")
        self.assertEqual(st, 201, imgs)
        img_id = imgs[0]["id"]
        st, img_list = api_request("GET", f"/food-listings/{lid}/images")
        self.assertEqual(st, 200)
        self.assertEqual(len(img_list), 1)
        st, img_upd = api_request("PATCH", f"/food-images/{img_id}", self.donor_tok, {"display_order": 2})
        self.assertEqual(st, 200)
        self.assertEqual(img_upd["display_order"], 2)
        st, _ = api_request("DELETE", f"/food-images/{img_id}", self.donor_tok)
        self.assertEqual(st, 200)

        # Safety check + Quality report
        st, chk = api_request("POST", "/food-safety/checks", self.admin_tok, {"food_listing_id": lid, "result": "APPROVED", "inspection_notes": "Clean"})
        self.assertEqual(st, 201, chk)
        st, rep = api_request("POST", "/food-quality/reports", self.recip_tok, {"food_listing_id": lid, "issue_type": "OTHER", "description": "Minor packaging dent"})
        self.assertEqual(st, 201, rep)
        st, rep_res = api_request("PATCH", f"/food-quality/reports/{rep['id']}/resolve", self.admin_tok, {"status": "RESOLVED", "resolution_notes": "Checked"})
        self.assertEqual(st, 200)
        self.assertEqual(rep_res["status"], "RESOLVED")

        # Reservation -> Donor detail -> Confirm -> Handover -> Verify -> Complete -> Feedback
        st, res = api_request("POST", "/food-reservations", self.recip_tok, {"food_listing_id": lid, "quantity": 4})
        self.assertEqual(st, 201, res)
        st, res_det = api_request("GET", f"/food-reservations/donor/{res['id']}", self.donor_tok)
        self.assertEqual(st, 200)
        self.assertEqual(res_det["id"], res["id"])
        st, _ = api_request("PATCH", f"/food-reservations/{res['id']}/confirm", self.donor_tok)
        self.assertEqual(st, 200)

        st, ho = api_request("POST", "/food-handovers", self.donor_tok, {"reservation_id": res["id"], "handover_type": "DIRECT"})
        self.assertEqual(st, 201, ho)
        st, ho_my = api_request("GET", "/food-handovers/my", self.recip_tok)
        self.assertEqual(st, 200)
        self.assertTrue(any(h["id"] == ho["id"] for h in ho_my))
        st, ho_v = api_request("PATCH", f"/food-handovers/{ho['id']}/verify", self.donor_tok, {"received_by_name": "Recip"})
        self.assertEqual(st, 200)
        self.assertEqual(ho_v["status"], "IN_PROGRESS")
        st, ho_c = api_request("PATCH", f"/food-handovers/{ho['id']}/complete", self.donor_tok, {})
        self.assertEqual(st, 200)
        self.assertEqual(ho_c["status"], "COMPLETED")
        # Duplicate completion -> 409
        st, _ = api_request("PATCH", f"/food-handovers/{ho['id']}/complete", self.donor_tok, {})
        self.assertEqual(st, 409)

        # Feedback
        st, fb = api_request("POST", "/food-feedback", self.recip_tok, {"handover_id": ho["id"], "rating": 5, "comments": "Great!"})
        self.assertEqual(st, 201, fb)
        st, fb_dup = api_request("POST", "/food-feedback", self.recip_tok, {"handover_id": ho["id"], "rating": 4})
        self.assertEqual(st, 409)
        st, _ = api_request("PATCH", f"/food-feedback/{fb['id']}", self.recip_tok, {"rating": 4})
        self.assertEqual(st, 200)
        st, _ = api_request("DELETE", f"/food-feedback/{fb['id']}", self.recip_tok)
        self.assertEqual(st, 200)

    def test_02_ngo_volunteer_membership_and_distribution(self) -> None:
        # NGO register + verify
        st, ngo = api_request(
            "POST",
            "/ngos",
            self.ngo_tok,
            {
                "name": f"AharaCare {self.suffix}",
                "registration_number": f"REG-{self.suffix}",
                "contact_person": "Coordinator",
                "contact_email": "ngo@example.com",
                "contact_phone": "+919876543210",
                "address_line": "Banjara Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500034",
                "latitude": 17.4156,
                "longitude": 78.4347,
                "verification_document_url": "https://secret.example/doc.pdf",
            },
        )
        self.assertEqual(st, 201, ngo)
        self.ngo_ids.append(ngo["id"])
        st, _ = api_request("PATCH", f"/ngos/{ngo['id']}/verify", self.admin_tok, {"verification_status": "VERIFIED"})
        self.assertEqual(st, 200)

        # Public listing should not expose verification_document_url
        st, pub = api_request("GET", f"/ngos/{ngo['id']}")
        self.assertEqual(st, 200)
        self.assertNotIn("verification_document_url", pub)

        # Volunteer register + verify
        st, vol = api_request("POST", "/volunteers", self.vol_tok, {"bio": "Ready to help", "latitude": 17.42, "longitude": 78.44})
        self.assertEqual(st, 201, vol)
        self.volunteer_ids.append(vol["id"])
        st, _ = api_request("PATCH", f"/volunteers/{vol['id']}/verify", self.admin_tok, {"verification_status": "VERIFIED"})
        self.assertEqual(st, 200)

        # Membership invite + accept
        st, mem = api_request("POST", f"/ngos/{ngo['id']}/members", self.ngo_tok, {"volunteer_id": vol["id"], "role": "VOLUNTEER"})
        self.assertEqual(st, 201, mem)
        st, mem_acc = api_request("PATCH", f"/ngos/{ngo['id']}/members/{mem['id']}", self.vol_tok, {"status": "ACTIVE"})
        self.assertEqual(st, 200)
        self.assertEqual(mem_acc["status"], "ACTIVE")
        st, my_mems = api_request("GET", "/volunteers/me/memberships", self.vol_tok)
        self.assertEqual(st, 200)
        self.assertEqual(len(my_mems), 1)

        # Donation -> Accept -> Distribution -> Assign -> Complete
        lid = self._make_listing(qty=8, mode="ASSISTED")
        st, don = api_request("POST", "/food-donations", self.ngo_tok, {"food_listing_id": lid, "ngo_id": ngo["id"], "quantity": 6})
        self.assertEqual(st, 201, don)
        st, don_acc = api_request("PATCH", f"/food-donations/{don['id']}/accept", self.donor_tok)
        self.assertEqual(st, 200)
        self.assertEqual(don_acc["status"], "ACCEPTED")

        st, dist = api_request("POST", "/food-distributions", self.ngo_tok, {"donation_id": don["id"], "recipient_id": self.recipient.id, "quantity": 6})
        self.assertEqual(st, 201, dist)
        st, dist_over = api_request("POST", "/food-distributions", self.ngo_tok, {"donation_id": don["id"], "recipient_id": self.recipient.id, "quantity": 1})
        self.assertEqual(st, 409)
        st, dist_asg = api_request("PATCH", f"/food-distributions/{dist['id']}/assign", self.ngo_tok, {"volunteer_id": vol["id"]})
        self.assertEqual(st, 200)
        self.assertEqual(dist_asg["status"], "ASSIGNED")
        st, dist_done = api_request("PATCH", f"/food-distributions/{dist['id']}/complete", self.vol_tok, {})
        self.assertEqual(st, 200)
        self.assertEqual(dist_done["status"], "DELIVERED")

    def test_03_notifications_admin_and_expiry(self) -> None:
        # Verify product workflows automatically generated in-app notifications
        for tok, expected_types in (
            (self.donor_tok, {"FOOD_LISTING", "RESERVATION", "HANDOVER", "DONATION"}),
            (self.ngo_tok, {"NGO", "DONATION", "VOLUNTEER"}),
            (self.vol_tok, {"VOLUNTEER"}),
            (self.recip_tok, {"RESERVATION", "HANDOVER", "DONATION"}),
        ):
            st, auto_notifs = api_request("GET", "/notifications", tok)
            self.assertEqual(st, 200)
            found_types = {item["notification_type"] for item in auto_notifs}
            for req_type in expected_types:
                self.assertIn(req_type, found_types, f"Missing {req_type} notification in {found_types}")
            if tok is self.ngo_tok:
                ngo_titles = {item["title"] for item in auto_notifs}
                self.assertIn("NGO Status: VERIFIED", ngo_titles)

        db = SessionLocal()
        try:
            notification_service.send_internal_notification(
                db,
                user_id=self.recipient.id,
                notification_type=NotificationType.SYSTEM,
                title="Welcome",
                message="Test notification",
            )
            db.commit()
        finally:
            db.close()

        st, cnt = api_request("GET", "/notifications/unread-count", self.recip_tok)
        self.assertEqual(st, 200)
        self.assertGreaterEqual(cnt["unread_count"], 1)
        st, notifs = api_request("GET", "/notifications", self.recip_tok)
        self.assertEqual(st, 200)
        nid = notifs[0]["id"]
        st, _ = api_request("PATCH", f"/notifications/{nid}/read", self.recip_tok)
        self.assertEqual(st, 200)
        st, _ = api_request("PATCH", "/notifications/read-all", self.recip_tok)
        self.assertEqual(st, 200)
        st, _ = api_request("DELETE", f"/notifications/{nid}", self.recip_tok)
        self.assertEqual(st, 200)

        # Admin endpoints
        st, dash = api_request("GET", "/admin/dashboard", self.admin_tok)
        self.assertEqual(st, 200)
        self.assertIn("total_users", dash)
        st, _ = api_request("GET", "/admin/dashboard", self.recip_tok)
        self.assertEqual(st, 403)
        st, _ = api_request("PATCH", f"/admin/users/{self.recipient.id}/status", self.admin_tok, {"account_status": "ACTIVE"})
        self.assertEqual(st, 200)
        st, logs = api_request("GET", "/admin/audit-logs", self.admin_tok)
        self.assertEqual(st, 200)
        self.assertTrue(len(logs) >= 1)

        # Expiry sweep idempotency
        db = SessionLocal()
        try:
            res = expiry_service.run_expiry_sweep(db)
            self.assertIn("expired_listings", res)
            self.assertIn("expired_reservations", res)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)

