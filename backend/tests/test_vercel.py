"""Vercel origin, public editor and server-side gateway tests."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from fastapi.testclient import TestClient

from app import app
from backend.app import configured_origin, create_app
from backend.page import MODEL


class VercelRelease(unittest.TestCase):
    def test_production_and_preview_are_separate(self):
        env = dict(VERCEL="1", VERCEL_ENV="production", VERCEL_URL="build.example",
                   VERCEL_PROJECT_PRODUCTION_URL="brief.example")
        self.assertEqual(configured_origin(env), "https://brief.example")
        self.assertEqual(configured_origin(dict(env, VERCEL_ENV="preview")), "https://build.example")
        self.assertEqual(configured_origin(dict(env, BRIEFREADY_ORIGIN="https://custom.example")),
                         "https://custom.example")
        self.assertEqual(configured_origin({"RENDER_EXTERNAL_URL": "https://render.example"}),
                         "https://render.example")
        self.assertEqual(configured_origin({}), "")

    def test_entrypoint_and_origin_gate_for_both_routes(self):
        self.assertEqual(TestClient(app).get("/health").json()["service"], "BriefReady")
        site = "https://brief.example"
        client = TestClient(create_app(object(), site), base_url=site)
        for path in ("/api/suggestions", "/api/reply-links"):
            for origin in ("https://build.example", "https://other.example"):
                headers = {"Origin": origin, "X-BriefReady-Consent": "once", "X-Forwarded-Host": "brief.example"}
                self.assertEqual(client.post(path, headers=headers, json={}).status_code, 403)
            self.assertEqual(client.post(path, headers={"Origin": site}, json={}).status_code, 403)
            self.assertEqual(client.post(path, headers={"Origin": site, "X-BriefReady-Consent": "once"},
                                         json={}).status_code, 422)

    def test_cdn_build_with_and_without_secret(self):
        with tempfile.TemporaryDirectory() as session:
            public = Path(session, "public")
            public.mkdir()
            page = public / "index.html"
            original = Path("src/ui/index.html").read_text(encoding="utf-8")
            for key in ("", "synthetic-private-value"):
                page.write_text(original, encoding="utf-8")
                subprocess.run([sys.executable, str(Path("backend/page.py").resolve())],
                               cwd=session, env=dict(os.environ, GEMINI_API_KEY=key), check=True)
                content = page.read_text(encoding="utf-8")
                self.assertEqual(MODEL in content, bool(key))
                self.assertEqual("connect-src 'self'" in content, bool(key))
                self.assertNotIn("synthetic-private-value", content)
                self.assertNotIn("data-simulation", content)
                if not key:
                    self.assertEqual(original, content)

    def test_vercel_and_render_use_the_same_dependencies(self):
        self.assertEqual(Path("requirements.txt").read_text().splitlines(),
                         Path("backend/requirements.txt").read_text().splitlines())
