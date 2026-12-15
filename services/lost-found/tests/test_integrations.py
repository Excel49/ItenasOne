import json
import unittest
from urllib.error import HTTPError, URLError
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException

from app import integrations


class FakeResponse:
    def __init__(self, body):
        self.body = json.dumps(body).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return self.body


class UserIdentityIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.user_id = uuid4()
        self.url = f"http://auth-user:3001/auth/internal/users/{self.user_id}"

    def test_user_identity_uses_internal_auth_request_and_returns_identity(self):
        payload = {"id": str(self.user_id), "nama": "Demo Mahasiswa", "nim_nip": "DEMO-002", "role": "MHS", "status": "ACTIVE"}
        with patch.object(integrations.settings, "AUTH_SERVICE_URL", "http://auth-user:3001/"), \
             patch.object(integrations, "urlopen", return_value=FakeResponse(payload)) as open_request:
            result = integrations.user_identity(self.user_id)

        self.assertEqual(result, payload)
        request = open_request.call_args.args[0]
        self.assertEqual(request.full_url, self.url)
        self.assertEqual(request.get_method(), "GET")
        headers = {key.lower(): value for key, value in request.header_items()}
        self.assertEqual(headers["x-internal-key"], integrations.settings.INTERNAL_SERVICE_KEY)
        self.assertEqual(open_request.call_args.kwargs["timeout"], 3)

    def test_user_identity_returns_controlled_not_found_when_auth_has_no_user(self):
        with patch.object(integrations, "urlopen", side_effect=HTTPError(self.url, 404, "Not Found", {}, None)):
            with self.assertRaises(HTTPException) as raised:
                integrations.user_identity(self.user_id)
        self.assertEqual(raised.exception.status_code, 404)

    def test_user_identity_maps_auth_errors_and_unavailability_without_name_error(self):
        cases = ((HTTPError(self.url, 500, "Internal Server Error", {}, None), 502),
                 (URLError("connection refused"), 503),
                 (TimeoutError("timed out"), 503))
        for error, expected_status in cases:
            with self.subTest(error=type(error).__name__), patch.object(integrations, "urlopen", side_effect=error):
                with self.assertRaises(HTTPException) as raised:
                    integrations.user_identity(self.user_id)
                self.assertEqual(raised.exception.status_code, expected_status)


if __name__ == "__main__":
    unittest.main()
