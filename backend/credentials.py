"""Read one credential for the local AI launcher or an opt-in live comparison."""
import os
from pathlib import Path

from dotenv import dotenv_values

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


def gemini_key() -> str:
    # A shell override wins. Never load the file into the process environment.
    if "GEMINI_API_KEY" in os.environ:
        return os.environ["GEMINI_API_KEY"].strip()
    values = dotenv_values(ENV_FILE, encoding="utf-8-sig", interpolate=False)
    return (values.get("GEMINI_API_KEY") or "").strip()
