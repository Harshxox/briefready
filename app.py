"""Vercel FastAPI entrypoint. Render continues to use backend.app directly."""
from backend.app import app

__all__ = ["app"]
