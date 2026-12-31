"""Opt-in, offline-scored comparison. Only the ten fictional requests can be sent."""
import argparse
import csv
import getpass
import json
import os
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import httpx

from backend.credentials import gemini_key
from backend.gemini import ENDPOINT, MODEL, unique_object

ROOT = Path(__file__).resolve().parents[1]
COLUMNS = ["case", "side", "claims", "gap_targets", "questions", "supported", "gaps_found", "useful"]
SECTIONS = ("confirmed", "unclear", "missing", "questions")
PROMPT = """Turn this project request into a draft brief. Separate confirmed requirements,
unclear wording and missing decisions. Quote the original after each confirmed requirement
and for unclear items. Give up to three prioritised client questions. Use one item per
decision and return only the four lists requested. Do not name yourself or the product."""
SCHEMA = {"type": "object", "required": list(SECTIONS), "properties": {
    key: {"type": "array", "items": {"type": "string"}, "maxItems": 3 if key == "questions" else 30}
    for key in SECTIONS}}


def fixtures():
    env = {k: v for k, v in os.environ.items() if k not in ("GEMINI_API_KEY", "GOOGLE_API_KEY")}
    raw = subprocess.check_output(["node", "evaluation/packet.mjs"], cwd=ROOT, env=env, timeout=30)
    records = json.loads(raw)
    if len(records) != 10 or len({r["id"] for r in records}) != 10:
        raise ValueError("Unexpected dataset")
    return records


def baseline(client, text):
    # No gold labels, local decisions, tools, source verifier or retries in this baseline.
    body = {"contents": [{"role": "user", "parts": [{"text": PROMPT + "\n\n" + text}]}],
            "generationConfig": {"maxOutputTokens": 4096, "responseFormat": {
                "text": {"mimeType": "APPLICATION_JSON", "schema": SCHEMA}}}}
    res = client.post(ENDPOINT, json=body)
    res.raise_for_status()
    candidate, = res.json()["candidates"]
    if candidate["finishReason"] != "STOP":
        raise ValueError("Incomplete response")
    part, = candidate["content"]["parts"]
    data = json.loads(part["text"], object_pairs_hook=unique_object)
    if not isinstance(data, dict) or set(data) != set(SECTIONS):
        raise ValueError("Invalid sections")
    for key in SECTIONS:
        items = data[key]
        if not isinstance(items, list) or len(items) > (3 if key == "questions" else 30):
            raise ValueError("Invalid list")
        for line in items:
            if not isinstance(line, str) or not line.strip() or len(line) > 1200 or not line.isprintable():
                raise ValueError("Unexpected content")
    return data


def make_packet(records, responses, folder):
    if len(records) != len(responses):
        raise ValueError("Incomplete comparison")
    # Keep the mapping away from the two files given to reviewers.
    rng = random.SystemRandom()
    labels = ["A", "B"] * (len(records)//2) + ["A"] * (len(records)%2)
    rng.shuffle(labels)
    rubric = {}
    rows = []
    lines = ["Blind comparison of draft briefs", "",
             "Score each side independently. Read the original first. Count each claim once.",
             "Supported = confirmed lines with correct meaning and an exact supporting quote.",
             "Check actors, dates, conditions and exclusions. Duplicates receive no extra credit.",
             "Gaps found = distinct listed gap targets recovered as missing. Count each once.",
             "Useful = distinct questions that settle open decisions. Ignore tool identity.",
             "Fill only the last three columns of ratings.csv. Use zero when none apply.", ""]
    for record, other, local_side in zip(records, responses, labels):
        case = record["id"]
        lines.extend([case, record["request"], "Reference facts", *["- "+f for f in record["facts"]],
                      "Gap targets — "+", ".join(record["missing"]), ""])
        for side in ("A", "B"):
            data = record["local"] if local_side == side else other
            name = "BriefReady local" if local_side == side else "Basic Gemini"
            lines.append("Draft "+side)
            for key in SECTIONS:
                lines.extend([key.capitalize(), *["- "+line for line in data[key]]])
            lines.append("")
            bounds = [len(data["confirmed"]), len(record["missing"]), len(data["questions"])]
            rubric[case+"-"+side] = [name, bounds]
            rows.append([case, side, *bounds, "", "", ""])
    folder.mkdir(parents=True, exist_ok=False)
    (folder/"review.txt").write_text("\n".join(lines), encoding="utf-8")
    with (folder/"ratings.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(COLUMNS)
        writer.writerows(rows)
    (folder/"mapping.json").write_text(json.dumps({"model": MODEL, "rubric": rubric}), encoding="utf-8")


def score(folder):
    rubric = json.loads((folder/"mapping.json").read_text(encoding="utf-8"))["rubric"]
    scores = {}
    with (folder/"ratings.csv").open(encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        if next(reader, []) != COLUMNS:
            raise ValueError("Invalid headers")
        for row in reader:
            if len(row) != len(COLUMNS):
                raise ValueError("Invalid row")
            name, bounds = rubric.pop(row[0]+"-"+row[1])
            if list(map(int, row[2:5])) != bounds:
                raise ValueError("Denominator changed")
            totals = scores.setdefault(name, [[0, 0] for _ in bounds])
            for pair, value, limit in zip(totals, map(int, row[5:]), bounds):
                if not 0 <= value <= limit:
                    raise ValueError("Out of range")
                pair[0] += value
                pair[1] += limit
    if rubric or len(scores) != 2:
        raise ValueError("Missing rows")
    return scores


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--live", action="store_true", help="Request ten synthetic baseline responses")
    options.add_argument("--score", type=Path, help="Directory containing completed ratings.csv")
    args = parser.parse_args()
    if args.score:
        for name, totals in score(args.score).items():
            print(name)
            for metric, (n, d) in zip(("Supported", "Missing", "Useful"), totals):
                print(metric, f"{n}/{d}" if d else "unscored")
        return
    data = fixtures()
    print("Prepared", len(data), "fictional requests. No user briefs are included.")
    if not args.live:
        print("Dry run only. Use npm.cmd run compare -- --live to start a blind comparison.")
        return
    if not sys.stdin.isatty():
        raise ValueError("Interactive review required")
    for record in data:
        print(record["id"], record["request"])
    print("Google Gemini will receive only the baseline instruction and each request above.")
    if input("Up to 10 calls may use quota or incur charges. Type SEND 10 to proceed: ") != "SEND 10":
        print("Cancelled without sending.")
        return
    key = gemini_key() or getpass.getpass("Gemini API key (hidden): ").strip()
    if not key:
        print("Cancelled without sending.")
        return
    root = ROOT/".private"/"comparison"
    root.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(dir=root, prefix="run-"))
    print("Local folder", folder)
    with httpx.Client(headers={"x-goog-api-key": key}, timeout=25, trust_env=False,
                      follow_redirects=False) as client:
        answers = []
        for row in data:
            print("Requesting", row["id"])
            answers.append(baseline(client, row["request"]))
    make_packet(data, answers, folder/"review")
    print("Give reviewers review.txt and ratings.csv from the review folder. Keep mapping.json separate.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError, httpx.HTTPError, ValueError, TypeError, KeyError, EOFError):
        sys.exit("No score. Check the build, key, quota, response format or completed ratings. No automatic retries.")
