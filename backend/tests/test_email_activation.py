from datetime import datetime, timezone
import io
import re
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import UploadFile
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core import email as email_mod
from app.core import storage as storage_mod
from app.core.config import settings
from app.db.session import SessionLocal
from app.main import app
from app.models.user import AccountStatus, User


class TestEmailActivationAndCloudinaryStorage(unittest.TestCase):
    def setUp(self) -> None:
        self.created_emails: list[str] = []

    def tearDown(self) -> None:
        if self.created_emails:
            db = SessionLocal()
            try:
                db.execute(delete(User).where(User.email.in_(self.created_emails)))
                db.commit()
            finally:
                db.close()

    def test_register_requires_activation_link_or_six_digit_code(self) -> None:
        suffix = int(datetime.now(timezone.utc).timestamp() * 1000) % 1000000
        email_a = f"act_link_{suffix}@example.com"
        phone_a = f"+919710{suffix:06d}"
        email_b = f"act_code_{suffix}@example.com"
        phone_b = f"+919720{suffix:06d}"
        self.created_emails.extend([email_a, email_b])

        sent_messages: list = []

        class FakeSMTPSSL:
            def __init__(self, *_args, **_kwargs) -> None:
                pass

            def __enter__(self):
                return self

            def __exit__(self, *_args) -> None:
                return None

            def login(self, _user: str, _password: str) -> None:
                return None

            def send_message(self, msg) -> None:
                sent_messages.append(msg)

        with (
            patch.object(settings, "SMTP_EMAIL", "sender@gmail.com"),
            patch.object(settings, "SMTP_APP_PASSWORD", "abcd efgh ijkl mnop"),
            patch.object(email_mod.smtplib, "SMTP_SSL", FakeSMTPSSL),
            TestClient(app, raise_server_exceptions=True) as client,
        ):
            # 1) Register user A -> blocked before activation
            reg_a = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Link User",
                    "email": email_a,
                    "phone": phone_a,
                    "password": "Password123!",
                    "capabilities": ["CAN_RESERVE"],
                },
            )
            self.assertEqual(reg_a.status_code, 201, reg_a.text)
            self.assertEqual(reg_a.json()["account_status"], "PENDING")
            self.assertFalse(reg_a.json()["is_email_verified"])
            self.assertEqual(len(sent_messages), 1)

            blocked_login = client.post(
                "/api/v1/auth/login",
                json={"email_or_phone": email_a, "password": "Password123!"},
            )
            self.assertEqual(blocked_login.status_code, 403)

            plain_a = sent_messages[0].get_body(preferencelist=("plain",)).get_content()
            token_match = re.search(r"verify-email\?token=([A-Za-z0-9._-]+)", plain_a)
            self.assertIsNotNone(token_match, plain_a)

            # Activate via clickable Gmail link
            verify_link_res = client.get(
                f"/api/v1/auth/verify-email?token={token_match.group(1)}"
            )
            self.assertEqual(verify_link_res.status_code, 200)
            self.assertIn("Account Activated", verify_link_res.text)

            ok_login = client.post(
                "/api/v1/auth/login",
                json={"email_or_phone": email_a, "password": "Password123!"},
            )
            self.assertEqual(ok_login.status_code, 200, ok_login.text)
            self.assertEqual(ok_login.json()["user"]["account_status"], "ACTIVE")
            self.assertTrue(ok_login.json()["user"]["is_email_verified"])

            # 2) Register user B -> resend code -> reject old/wrong code -> verify with latest 6-digit code
            reg_b = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Code User",
                    "email": email_b,
                    "phone": phone_b,
                    "password": "Password123!",
                    "capabilities": ["CAN_DONATE"],
                },
            )
            self.assertEqual(reg_b.status_code, 201, reg_b.text)
            self.assertEqual(len(sent_messages), 2)

            resend = client.post(
                "/api/v1/auth/resend-verification",
                json={"email": email_b},
            )
            self.assertEqual(resend.status_code, 200)
            self.assertEqual(len(sent_messages), 3)

            latest_plain = sent_messages[-1].get_body(preferencelist=("plain",)).get_content()
            code_match = re.search(r"activation code:\s*(\d{6})", latest_plain)
            self.assertIsNotNone(code_match, latest_plain)
            valid_code = code_match.group(1)
            wrong_code = "000000" if valid_code != "000000" else "111111"

            bad_verify = client.post(
                "/api/v1/auth/verify-code",
                json={"email": email_b, "code": wrong_code},
            )
            self.assertEqual(bad_verify.status_code, 400)

            good_verify = client.post(
                "/api/v1/auth/verify-code",
                json={"email": email_b, "code": valid_code},
            )
            self.assertEqual(good_verify.status_code, 200, good_verify.text)
            tok_data = good_verify.json()
            self.assertEqual(tok_data["user"]["account_status"], AccountStatus.ACTIVE.value)
            self.assertTrue(tok_data["user"]["is_email_verified"])

            me_res = client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {tok_data['access_token']}"},
            )
            self.assertEqual(me_res.status_code, 200)

    def test_cloudinary_signed_upload_and_delete(self) -> None:
        import asyncio

        fake_resp = MagicMock()
        fake_resp.status_code = 200
        fake_resp.json.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v1/aharaloop/food_images/test.jpg",
            "public_id": "aharaloop/food_images/test",
        }

        fake_client = MagicMock()
        fake_client.__aenter__ = AsyncMock(return_value=fake_client)
        fake_client.__aexit__ = AsyncMock(return_value=None)
        fake_client.post = AsyncMock(return_value=fake_resp)

        upload = UploadFile(
            file=io.BytesIO(b"\xff\xd8\xff\xe0fakejpeg"),
            filename="meal.jpg",
            headers={"content-type": "image/jpeg"},
        )

        with (
            patch.object(settings, "CLOUDINARY_CLOUD_NAME", "demo"),
            patch.object(settings, "CLOUDINARY_API_KEY", "12345"),
            patch.object(settings, "CLOUDINARY_API_SECRET", "supersecret"),
            patch.object(storage_mod.httpx, "AsyncClient", return_value=fake_client),
            patch.object(storage_mod.httpx, "post") as mock_destroy,
        ):
            url, key = asyncio.run(storage_mod.save_food_image(upload))
            self.assertEqual(
                url,
                "https://res.cloudinary.com/demo/image/upload/v1/aharaloop/food_images/test.jpg",
            )
            self.assertEqual(key, "cloudinary:aharaloop/food_images/test")
            posted_kwargs = fake_client.post.call_args.kwargs
            self.assertIn("signature", posted_kwargs["data"])
            self.assertEqual(posted_kwargs["data"]["folder"], "aharaloop/food_images")

            storage_mod.delete_stored_file(key)
            mock_destroy.assert_called_once()

    def test_persistent_access_token_without_expiry_when_zero(self) -> None:
        from app.core.security import create_access_token, decode_access_token

        with patch.object(settings, "ACCESS_TOKEN_EXPIRE_MINUTES", 0):
            token = create_access_token(42)
            payload = decode_access_token(token)
            self.assertEqual(payload["sub"], "42")
            self.assertNotIn("exp", payload)

    def test_serverless_sweep_throttling(self) -> None:
        from app.services import expiry_service

        mock_db = MagicMock()
        with (
            patch.object(expiry_service, "_last_sweep_monotonic", None),
            patch.object(
                expiry_service.expiry_repo,
                "expire_stale_listings_and_reservations",
                return_value={"expired_listings": 1, "expired_reservations": 0},
            ) as mock_sweep,
        ):
            first = expiry_service.sweep_if_stale(mock_db, min_interval_seconds=60.0)
            second = expiry_service.sweep_if_stale(mock_db, min_interval_seconds=60.0)
            self.assertEqual(first, {"expired_listings": 1, "expired_reservations": 0})
            self.assertIsNone(second)
            mock_sweep.assert_called_once_with(mock_db)

