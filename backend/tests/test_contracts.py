import unittest

from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.app import create_app
from backend.contracts import verify_suggestion


class PhaseOne(unittest.TestCase):
    def setUp(self):
        self.text = "📎 First draft. Final draft."
        self.data = dict(kind="deliverable", label="Draft", value="Final draft",
                         links=[dict(id="request", start=16, quote="Final draft")])

    def test_health_and_no_ingestion(self):
        with TestClient(create_app()) as client:
            self.assertEqual(client.get("/health").json(), {
                "status": "ok", "service": "BriefReady", "external_processing": False})
            self.assertEqual(client.post("/analyse", json={}).status_code, 404)
            self.assertEqual(client.post("/health", json={}).status_code, 405)

    def test_utf16_roundtrip(self):
        self.assertEqual(verify_suggestion(self.data, self.text).links[0].start, 16)

    def test_exact_quote_required(self):
        for patch in (dict(start=15), dict(quote="first draft"), dict(id="reply"),
                      dict(approvedValue="Final draft"), dict(start="16")):
            self.data["links"] = [dict(id="request", start=16, quote="Final draft") | patch]
            with self.assertRaises(ValueError):
                verify_suggestion(self.data, self.text)

    def test_no_model_authority(self):
        for key in ["status", "approved", "reviewed", "cancelled", "id", "privateNote"]:
            with self.assertRaises(ValidationError):
                verify_suggestion(self.data | {key: True}, self.text)

    def test_missing_needs_no_quote_and_no_claim(self):
        with self.assertRaises(ValueError):
            verify_suggestion(self.data | {"links": []}, self.text)
        item = verify_suggestion(self.data | {"value": "", "links": []}, self.text)
        self.assertEqual(item.links, [])

    def test_invalid_data_has_no_raw_input_in_error_string(self):
        with self.assertRaises(ValidationError) as caught:
            verify_suggestion(self.data | {"kind": "PRIVATE TEXT"}, self.text)
        self.assertNotIn("PRIVATE TEXT", str(caught.exception))
