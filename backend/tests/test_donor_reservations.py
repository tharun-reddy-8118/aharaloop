import json
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from app.core.security import create_access_token, hash_password
from app.db.session import SessionLocal
from app.models.food_listing import FoodListing
from app.models.food_reservation import FoodReservation
from app.models.user import AccountStatus, User, UserRole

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


class TestDonorReservationManagement(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.created_user_ids: list[int] = []
        cls.created_listing_ids: list[int] = []
        cls.created_reservation_ids: list[int] = []

        db = SessionLocal()
        try:
            suffix = int(datetime.now(timezone.utc).timestamp())
            donor1 = User(
                full_name="Test Donor One",
                email=f"test_donor1_{suffix}@example.com",
                phone=f"+91900001{suffix % 10000:04d}",
                hashed_password=hash_password("StrongPass123!"),
                role=UserRole.DONOR,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            donor2 = User(
                full_name="Test Donor Two",
                email=f"test_donor2_{suffix}@example.com",
                phone=f"+91900002{suffix % 10000:04d}",
                hashed_password=hash_password("StrongPass123!"),
                role=UserRole.DONOR,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            recipient = User(
                full_name="Test Recipient",
                email=f"test_recipient_{suffix}@example.com",
                phone=f"+91900003{suffix % 10000:04d}",
                hashed_password=hash_password("StrongPass123!"),
                role=UserRole.RECIPIENT,
                account_status=AccountStatus.ACTIVE,
                is_active=True,
            )
            db.add_all([donor1, donor2, recipient])
            db.commit()
            db.refresh(donor1)
            db.refresh(donor2)
            db.refresh(recipient)

            cls.donor1_id = donor1.id
            cls.donor2_id = donor2.id
            cls.recipient_id = recipient.id
            cls.created_user_ids.extend([donor1.id, donor2.id, recipient.id])

            cls.donor1_token = create_access_token(donor1.id)
            cls.donor2_token = create_access_token(donor2.id)
            cls.recipient_token = create_access_token(recipient.id)
        finally:
            db.close()

    @classmethod
    def tearDownClass(cls) -> None:
        db = SessionLocal()
        try:
            if cls.created_listing_ids:
                db.execute(
                    delete(FoodReservation).where(
                        FoodReservation.food_listing_id.in_(cls.created_listing_ids)
                    )
                )
                db.execute(
                    delete(FoodListing).where(
                        FoodListing.id.in_(cls.created_listing_ids)
                    )
                )
            if cls.created_user_ids:
                db.execute(
                    delete(User).where(User.id.in_(cls.created_user_ids))
                )
            db.commit()
        finally:
            db.close()

    def _create_listing(self, token: str, title: str, quantity: int) -> int:
        now = datetime.now(timezone.utc)
        st, body = api_request(
            "POST",
            "/food-listings",
            token,
            {
                "title": title,
                "description": "Integration test listing",
                "category": "COOKED_MEALS",
                "quantity": quantity,
                "quantity_unit": "servings",
                "distribution_mode": "DIRECT",
                "pickup_address": "123 Integration Street",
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
        self.created_listing_ids.append(body["id"])
        return body["id"]

    def _create_reservation(self, token: str, listing_id: int, quantity: int) -> dict:
        st, body = api_request(
            "POST",
            "/food-reservations",
            token,
            {
                "food_listing_id": listing_id,
                "quantity": quantity,
                "recipient_message": "Test reservation",
            },
        )
        self.assertEqual(st, 201, body)
        self.created_reservation_ids.append(body["id"])
        return body

    def test_01_donor_listing_pagination_and_filtering(self) -> None:
        l1 = self._create_listing(self.donor1_token, "Donor1 Meals", 10)
        l2 = self._create_listing(self.donor2_token, "Donor2 Meals", 10)

        r1 = self._create_reservation(self.recipient_token, l1, 2)
        r2 = self._create_reservation(self.recipient_token, l1, 3)
        r_other = self._create_reservation(self.recipient_token, l2, 4)

        # Confirm r1 so we can test status filtering
        st, _ = api_request("PATCH", f"/food-reservations/{r1['id']}/confirm", self.donor1_token)
        self.assertEqual(st, 200)

        # Donor 1 sees only their own 2 reservations, newest first
        st, data = api_request("GET", "/food-reservations/donor?skip=0&limit=1", self.donor1_token)
        self.assertEqual(st, 200)
        self.assertEqual(data["total"], 2)
        self.assertEqual(data["skip"], 0)
        self.assertEqual(data["limit"], 1)
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(data["items"][0]["id"], r2["id"])
        self.assertEqual(data["items"][0]["listing_title"], "Donor1 Meals")

        # Donor 2 does not see Donor 1's reservations
        st, data2 = api_request("GET", "/food-reservations/donor", self.donor2_token)
        self.assertEqual(st, 200)
        self.assertEqual(data2["total"], 1)
        self.assertEqual(data2["items"][0]["id"], r_other["id"])

        # Status filtering
        st, confirmed = api_request("GET", "/food-reservations/donor?status=CONFIRMED", self.donor1_token)
        self.assertEqual(st, 200)
        self.assertEqual(confirmed["total"], 1)
        self.assertEqual(confirmed["items"][0]["id"], r1["id"])

    def test_02_confirm_transitions_and_authorization(self) -> None:
        lid = self._create_listing(self.donor1_token, "Confirm Test Meals", 5)
        r = self._create_reservation(self.recipient_token, lid, 3)

        # Non-owner (donor2 and recipient) cannot confirm
        st, _ = api_request("PATCH", f"/food-reservations/{r['id']}/confirm", self.donor2_token)
        self.assertEqual(st, 403)
        st, _ = api_request("PATCH", f"/food-reservations/{r['id']}/confirm", self.recipient_token)
        self.assertEqual(st, 403)

        # Owner confirms PENDING -> CONFIRMED
        st, res = api_request("PATCH", f"/food-reservations/{r['id']}/confirm", self.donor1_token)
        self.assertEqual(st, 200)
        self.assertEqual(res["status"], "CONFIRMED")

        # Confirming again fails with 409
        st, _ = api_request("PATCH", f"/food-reservations/{r['id']}/confirm", self.donor1_token)
        self.assertEqual(st, 409)

        # Rejecting a CONFIRMED reservation fails with 409
        st, _ = api_request(
            "PATCH",
            f"/food-reservations/{r['id']}/reject",
            self.donor1_token,
            {"rejection_reason": "Too late"},
        )
        self.assertEqual(st, 409)

        # Quantity remained counted only once (2 remaining out of 5)
        st, over = api_request(
            "POST",
            "/food-reservations",
            self.recipient_token,
            {"food_listing_id": lid, "quantity": 3},
        )
        self.assertEqual(st, 409)

    def test_03_reject_releases_quantity_and_restores_listing(self) -> None:
        lid = self._create_listing(self.donor1_token, "Reject Test Meals", 4)
        r = self._create_reservation(self.recipient_token, lid, 4)

        # Listing should now be RESERVED
        st, listing = api_request("GET", f"/food-listings/{lid}")
        self.assertEqual(st, 200)
        self.assertEqual(listing["status"], "RESERVED")

        # Non-owner cannot reject
        st, _ = api_request(
            "PATCH",
            f"/food-reservations/{r['id']}/reject",
            self.donor2_token,
            {"rejection_reason": "Not mine"},
        )
        self.assertEqual(st, 403)

        # Empty/whitespace rejection reason fails validation
        st, _ = api_request(
            "PATCH",
            f"/food-reservations/{r['id']}/reject",
            self.donor1_token,
            {"rejection_reason": "   "},
        )
        self.assertEqual(st, 422)

        # Owner rejects PENDING -> REJECTED, restores listing to AVAILABLE
        st, rejected = api_request(
            "PATCH",
            f"/food-reservations/{r['id']}/reject",
            self.donor1_token,
            {"rejection_reason": "  Unable to fulfill this reservation.  "},
        )
        self.assertEqual(st, 200)
        self.assertEqual(rejected["status"], "REJECTED")
        self.assertEqual(rejected["rejection_reason"], "Unable to fulfill this reservation.")

        # Cannot confirm a REJECTED reservation
        st, _ = api_request("PATCH", f"/food-reservations/{r['id']}/confirm", self.donor1_token)
        self.assertEqual(st, 409)

        # Listing is AVAILABLE again and all 4 units can be reserved
        st, listing_after = api_request("GET", f"/food-listings/{lid}")
        self.assertEqual(st, 200)
        self.assertEqual(listing_after["status"], "AVAILABLE")
        r_new = self._create_reservation(self.recipient_token, lid, 4)
        self.assertEqual(r_new["quantity"], 4)

    def test_04_concurrency_confirm_vs_reject_and_cancel_vs_reject(self) -> None:
        # 1) Concurrent confirm vs reject on same reservation
        lid1 = self._create_listing(self.donor1_token, "Race Confirm Reject", 5)
        r1 = self._create_reservation(self.recipient_token, lid1, 3)

        with ThreadPoolExecutor(max_workers=2) as pool:
            f_confirm = pool.submit(
                api_request,
                "PATCH",
                f"/food-reservations/{r1['id']}/confirm",
                self.donor1_token,
            )
            f_reject = pool.submit(
                api_request,
                "PATCH",
                f"/food-reservations/{r1['id']}/reject",
                self.donor1_token,
                {"rejection_reason": "Race reject"},
            )
            statuses = sorted([f_confirm.result()[0], f_reject.result()[0]])

        self.assertEqual(statuses, [200, 409])

        # 2) Concurrent cancel vs reject on same reservation
        lid2 = self._create_listing(self.donor1_token, "Race Cancel Reject", 5)
        r2 = self._create_reservation(self.recipient_token, lid2, 5)

        with ThreadPoolExecutor(max_workers=2) as pool:
            f_cancel = pool.submit(
                api_request,
                "PATCH",
                f"/food-reservations/{r2['id']}/cancel",
                self.recipient_token,
            )
            f_reject = pool.submit(
                api_request,
                "PATCH",
                f"/food-reservations/{r2['id']}/reject",
                self.donor1_token,
                {"rejection_reason": "Race reject 2"},
            )
            statuses2 = sorted([f_cancel.result()[0], f_reject.result()[0]])

        self.assertEqual(statuses2, [200, 409])

        # Listing must be AVAILABLE with full 5 units free
        st, listing2 = api_request("GET", f"/food-listings/{lid2}")
        self.assertEqual(st, 200)
        self.assertEqual(listing2["status"], "AVAILABLE")
        r_check = self._create_reservation(self.recipient_token, lid2, 5)
        self.assertEqual(r_check["quantity"], 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)

