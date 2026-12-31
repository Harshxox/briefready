import asyncio
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.boundary import RequestBoundary
from backend.contracts import verify_output


class PrivacyBoundary(unittest.TestCase):
    def test_hosted_editor_and_probes_do_not_spend_the_api_quota(self):
        service = RequestBoundary(create_app(), limit=1, read_paths={"/health", "/app.js"})
        with TestClient(service) as client:
            for _ in range(3):
                self.assertEqual(client.get("/health").status_code, 200)
                if client.get("/app.js").status_code == 429:
                    self.fail("Public file used the API quota")
            self.assertEqual(client.post("/api/suggestions").status_code, 503)
            self.assertEqual(client.post("/health").status_code, 429)
            self.assertEqual(client.get("/health").status_code, 200)
            self.assertEqual(client.get("/other").status_code, 429)

    def test_size_and_headers(self):
        with TestClient(create_app()) as client:
            response = client.get("/health")
            self.assertEqual(response.headers["cache-control"], "no-store")
            self.assertEqual(response.headers["x-content-type-options"], "nosniff")
            self.assertEqual(client.post("/analyse", content=b"x" * 32769).status_code, 413)
            streamed = client.post("/analyse", content=iter([b"x" * 18000, b"x" * 16000]))
            self.assertEqual(streamed.status_code, 413)
            self.assertEqual(client.post("/analyse", json={"text": "sample"}).status_code, 404)

    def test_rate_limit_uses_socket_peer(self):
        service = RequestBoundary(create_app(), limit=2)
        with TestClient(service) as client:
            for _ in range(2):
                self.assertEqual(client.get("/health").status_code, 200)
            result = client.get("/health", headers={"X-Forwarded-For": "192.0.2.1"})
            self.assertEqual(result.status_code, 429)
            self.assertEqual(result.headers["retry-after"], "60")
            self.assertEqual(len(service.recent), 1)

    def test_deadline_and_failure_responses_are_generic(self):
        service = FastAPI()

        @service.get("/slow")
        async def slow():
            await asyncio.sleep(1)

        @service.get("/failure")
        async def failure():
            raise ValueError("SYNTHETIC PRIVATE MARKER")

        service.add_middleware(RequestBoundary, timeout=0.15)
        with TestClient(service) as client:
            for route, status in [("/slow", 408), ("/failure", 500)]:
                result = client.get(route)
                self.assertEqual(result.status_code, status)
                self.assertEqual(result.json(), {"error": "Request unavailable"})
                self.assertNotIn("PRIVATE", result.text)

    def test_batch_requires_exact_evidence_and_no_actions(self):
        text = "[EMAIL] Friday"
        item = {"kind": "date", "label": "Due", "value": "Friday",
                "links": [{"id": "request", "start": 8, "quote": "Friday"}]}
        good = {"suggestions": [item]}
        self.assertEqual(len(verify_output(good, text).suggestions), 1)
        for bad in [good | {"tools": []}, {"suggestions": [item] * 61},
                    {"suggestions": [item, item | {"approved": True}]},
                    {"suggestions": [item | {"links": [{"id": "request", "start": 2, "quote": "MA"}]}]},
                    {"suggestions": [item | {"links": [{"id": "request", "start": 8, "quote": "Monday"}]}]},
                    {"suggestions": [item | {"value": "x" * 6000}] * 12}]:
            with self.assertRaises(ValueError):
                verify_output(bad, text)
