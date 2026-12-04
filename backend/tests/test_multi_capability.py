import json
import unittest
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from app.core.security import create_email_activation_token
from app.db.session import SessionLocal
from app.models.food_listing import FoodListing
from app.models.food_reservation import FoodReservation
from app.models.user import User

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


class TestMultiCapabilityAccounts(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.user_ids: list[int] = []
        cls.listing_ids: list[int] = []

    @classmethod
    def tearDownClass(cls) -> None:
        db = SessionLocal()
        try:
            if cls.listing_ids:
                db.execute(
                    delete(FoodReservation).where(
                        FoodReservation.food_listing_id.in_(cls.listing_ids)
                    )
                )
                db.execute(
                    delete(FoodListing).where(FoodListing.id.in_(cls.listing_ids))
                )
            if cls.user_ids:
                db.execute(delete(User).where(User.id.in_(cls.user_ids)))
            db.commit()
        finally:
            db.close()

    def test_single_account_multiple_capabilities_flow(self) -> None:
        suffix = int(datetime.now(timezone.utc).timestamp() * 1000) % 1000000
        email_a = f"multi_a_{suffix}@example.com"
        phone_a = f"+919500{suffix:06d}"

        # Register User A starting with only CAN_RESERVE
        st, reg_a = api_request(
            "POST",
            "/auth/register",
            body={
                "full_name": "Multi User A",
                "email": email_a,
                "phone": phone_a,
                "password": "Password123!",
                "capabilities": ["CAN_RESERVE"],
            },
        )
        self.assertEqual(st, 201, reg_a)
        self.user_ids.append(reg_a["id"])
        self.assertEqual(reg_a["capabilities"], ["CAN_RESERVE"])
        self.assertEqual(reg_a["account_status"], "PENDING")

        # Activate User A via verification link before logging in
        tok_a = create_email_activation_token(reg_a["id"], email_a)
        with urllib.request.urlopen(
            f"{BASE_URL}/auth/verify-email?token={tok_a}",
            timeout=10,
        ) as verify_resp_a:
            self.assertEqual(verify_resp_a.status, 200)

        st, login_a = api_request(
            "POST",
            "/auth/login",
            body={"email_or_phone": email_a, "password": "Password123!"},
        )
        self.assertEqual(st, 200, login_a)
        token_a = login_a["access_token"]

        now = datetime.now(timezone.utc)
        listing_payload = {
            "title": "Community Shared Dinner",
            "description": "Home kitchen extra meals",
            "category": "COOKED_MEALS",
            "quantity": 6,
            "quantity_unit": "servings",
            "distribution_mode": "DIRECT",
            "pickup_address": "Koti, Hyderabad",
            "latitude": 17.385,
            "longitude": 78.4867,
            "prepared_at": (now - timedelta(hours=1)).isoformat(),
            "available_from": (now - timedelta(minutes=15)).isoformat(),
            "available_until": (now + timedelta(hours=4)).isoformat(),
            "expires_at": (now + timedelta(hours=6)).isoformat(),
            "storage_type": "AMBIENT",
            "allergen_info": [],
            "is_vegetarian": True,
        }

        # Before enabling CAN_DONATE -> 403
        st, _ = api_request("POST", "/food-listings", token_a, listing_payload)
        self.assertEqual(st, 403)

        # Attempting self-grant of ADMIN privilege -> 403
        st, _ = api_request(
            "PATCH",
            "/users/me/capabilities",
            token_a,
            {"capabilities": ["CAN_RESERVE", "CAN_ADMINISTER_PLATFORM"]},
        )
        self.assertEqual(st, 403)

        # Enable CAN_DONATE + CAN_VOLUNTEER on the SAME account
        st, updated = api_request(
            "PATCH",
            "/users/me/capabilities",
            token_a,
            {"capabilities": ["CAN_RESERVE", "CAN_DONATE", "CAN_VOLUNTEER"]},
        )
        self.assertEqual(st, 200, updated)
        self.assertEqual(
            set(updated["capabilities"]),
            {"CAN_RESERVE", "CAN_DONATE", "CAN_VOLUNTEER"},
        )

        # Same account can now donate/create a food listing
        st, created_listing = api_request(
            "POST", "/food-listings", token_a, listing_payload
        )
        self.assertEqual(st, 201, created_listing)
        self.listing_ids.append(created_listing["id"])

        # Register User B directly with BOTH DONOR + RECIPIENT capabilities at signup
        email_b = f"multi_b_{suffix}@example.com"
        phone_b = f"+919600{suffix:06d}"
        st, reg_b = api_request(
            "POST",
            "/auth/register",
            body={
                "full_name": "Multi User B",
                "email": email_b,
                "phone": phone_b,
                "password": "Password123!",
                "capabilities": ["CAN_RESERVE", "CAN_DONATE"],
            },
        )
        self.assertEqual(st, 201, reg_b)
        self.user_ids.append(reg_b["id"])
        self.assertEqual(set(reg_b["capabilities"]), {"CAN_DONATE", "CAN_RESERVE"})
        self.assertEqual(reg_b["account_status"], "PENDING")

        # Activate User B via verification link before logging in
        tok_b = create_email_activation_token(reg_b["id"], email_b)
        with urllib.request.urlopen(
            f"{BASE_URL}/auth/verify-email?token={tok_b}",
            timeout=10,
        ) as verify_resp_b:
            self.assertEqual(verify_resp_b.status, 200)

        st, login_b = api_request(
            "POST",
            "/auth/login",
            body={"email_or_phone": email_b, "password": "Password123!"},
        )
        self.assertEqual(st, 200, login_b)
        token_b = login_b["access_token"]

        # User B can BOTH reserve from User A AND create its own listing
        st, res_b = api_request(
            "POST",
            "/food-reservations",
            token_b,
            {"food_listing_id": created_listing["id"], "quantity": 2},
        )
        self.assertEqual(st, 201, res_b)

        st, own_listing_b = api_request(
            "POST", "/food-listings", token_b, listing_payload
        )
        self.assertEqual(st, 201, own_listing_b)
        self.listing_ids.append(own_listing_b["id"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

