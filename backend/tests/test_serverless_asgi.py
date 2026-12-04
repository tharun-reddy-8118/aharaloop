import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from opentelemetry import _logs, metrics, trace

from api.index import app


class _LegacyVercelProvider:
    pass


def _legacy_single_arg_get_logger(name: str):
    raise AssertionError(f"Unexpected call to _logs.get_logger({name!r})")


class TestServerlessAsgi(unittest.TestCase):
    def test_native_telemetry_disabled_for_asgi_and_lifespan(self) -> None:
        if hasattr(app, "_native_telemetry"):
            self.assertFalse(app._native_telemetry.enabled())
        if hasattr(app, "_telemetry"):
            self.assertFalse(app._telemetry["auto_configure"])

    def test_vercel_single_arg_otel_get_logger_does_not_crash_requests(self) -> None:
        provider = _LegacyVercelProvider()
        with (
            patch.object(_logs, "get_logger_provider", return_value=provider),
            patch.object(trace, "get_tracer_provider", return_value=provider),
            patch.object(metrics, "get_meter_provider", return_value=provider),
            patch.object(_logs, "get_logger", side_effect=_legacy_single_arg_get_logger),
            TestClient(app, raise_server_exceptions=True) as client,
        ):
            root_res = client.get("/")
            self.assertEqual(root_res.status_code, 200)
            self.assertEqual(root_res.json().get("status"), "running")

            health_res = client.get("/health")
            self.assertEqual(health_res.status_code, 200)
            self.assertEqual(health_res.json().get("status"), "healthy")
