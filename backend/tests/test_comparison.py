import csv
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from evaluation import compare


def variant(confirmed):
    return {"confirmed": [confirmed], "unclear": [], "missing": ["Deadline"], "questions": ["When is it due?"]}


def fixture(name):
    return {"id": name, "request": "Write a report.", "facts": ["fixture fact"],
            "missing": ["deadline"], "local": variant("Draft a report")}


def fake_response(data):
    return httpx.Response(200, json={"candidates": [{"finishReason": "STOP",
        "content": {"parts": [{"text": json.dumps(data)}]}}]})


class Comparison(unittest.TestCase):
    def test_dry_run_and_cancel_make_no_calls(self):
        with patch.object(compare, "fixtures", return_value=[fixture("X1")]), \
                patch.object(compare, "baseline") as call, patch("builtins.print"), \
                patch("builtins.input", return_value="cancel"), patch.object(compare.sys.stdin, "isatty", return_value=True):
            for argv in (["compare"], ["compare", "--live"]):
                with patch.object(compare.sys, "argv", argv):
                    compare.main()
            call.assert_not_called()

    def test_uses_only_basic_prompt_and_fictional_text(self):
        calls = []

        def provider(req):
            calls.append(json.loads(req.content))
            return fake_response(variant("Write a report"))

        with httpx.Client(transport=httpx.MockTransport(provider)) as client:
            text = fixture("X1")["request"]
            result = compare.baseline(client, text)
            self.assertEqual(result, variant("Write a report"))
            self.assertEqual(len(calls), 1)
            self.assertEqual(calls[0]["contents"], [{"role": "user", "parts": [
                {"text": compare.PROMPT + "\n\n" + text}]}])
            self.assertNotIn("tools", calls[0])

    def test_malformed_content_rejected(self):
        bad = variant("Unexpected\nheading")
        for data in (bad, {}, dict(variant("A"), approved=True), dict(variant("A"), questions=["?"]*4)):
            with httpx.Client(transport=httpx.MockTransport(lambda req: fake_response(data))) as client:
                with self.assertRaises(ValueError):
                    compare.baseline(client, "Write a report.")

    def test_blind_packet_requires_complete_bounded_ratings(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"review"
            records = [fixture("X"+str(i)) for i in range(10)]
            compare.make_packet(records, [variant("Produce the report")]*10, path)
            for file in ("review.txt", "ratings.csv"):
                text = (path/file).read_text(encoding="utf-8")
                self.assertNotIn("Gemini", text)
                self.assertNotIn("BriefReady", text)
            with self.assertRaises(ValueError):
                compare.score(path)
            file = path/"ratings.csv"
            with file.open(newline="", encoding="utf-8") as f:
                rows = list(csv.reader(f))

            def save(values):
                with file.open("w", newline="", encoding="utf-8") as f:
                    csv.writer(f).writerows(values)
            for r in rows[1:]:
                r[5:] = ["1", "0", "1"]
            save(rows)
            scores = compare.score(path)
            self.assertEqual(len(scores), 2)
            for totals in scores.values():
                self.assertEqual(totals, [[10, 10], [0, 10], [10, 10]])
            save(rows[:-1])
            with self.assertRaises(ValueError):
                compare.score(path)
            rows[1][-1] = "2"
            save(rows)
            with self.assertRaises(ValueError):
                compare.score(path)
            rows[1][-1] = "1"
            rows[1][3] = "3"
            save(rows)
            with self.assertRaises(ValueError):
                compare.score(path)
