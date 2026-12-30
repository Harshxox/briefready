"""Desktop development launcher. Nothing is written to an environment file."""
import os
import sys
from getpass import getpass

import uvicorn

from backend.app import create_app
from backend.gemini import Gemini


def main():
    secret = os.environ.get("GEMINI_API_KEY", "").strip()
    if not secret and sys.stdin.isatty():
        secret = getpass("Gemini API key (hidden, Enter for local mode): ").strip()
    provider = Gemini(secret) if secret else None
    print("Gemini enabled with explicit consent." if provider else "Local review only. No Gemini key.")
    uvicorn.run(create_app(provider), host="127.0.0.1", port=8000, access_log=False, proxy_headers=False)


if __name__ == "__main__":
    main()
