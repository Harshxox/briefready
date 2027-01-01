"""Same-origin BriefReady UI and optional, consent-only Gemini gateway."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse

from backend.boundary import RequestBoundary
from backend.gemini import Gemini, MaskedRequest, MaskedReply, ProviderError, unique_object
from backend.page import editor_html

SITE = Path(__file__).resolve().parents[1] / "dist" / "site"
ASSETS = {"style.css", "app.js", "app.js.LEGAL.txt", "mark.svg", "illustration.svg",
          "inter.woff2", "newsreader.woff2", "newsreader-italic.woff2", "orbit-LICENSE.txt",
          "portrait.webp", "orbit-m.webp", "orbit-n.webp", "orbit-h.webp",
          *(f"avatar-{i}.jpg" for i in range(1, 8)),
          "dm-sans.woff2", "lora.woff2", "dm-sans-LICENSE.txt", "lora-LICENSE.txt"}
ERRORS = {"quota": 429, "timeout": 504, "unavailable": 503, "invalid_output": 502, "restricted": 422}


def error(name, code):
    return JSONResponse({"error": name}, status_code=code,
                        headers={"Retry-After": "60"} if code == 429 else {})


def same_origin(request, public_origin):
    origin = request.headers.get("origin", "")
    if request.headers.get("sec-fetch-site", "same-origin") != "same-origin":
        return False
    if public_origin:
        return origin == public_origin and request.headers.get("host") == urlsplit(public_origin).netloc
    return (request.url.hostname in {"127.0.0.1", "localhost", "::1"}
            and origin == f"{request.url.scheme}://{request.headers.get('host')}")


def create_app(provider=None, public_origin=""):
    if public_origin:
        parsed = urlsplit(public_origin)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or public_origin != f"https://{parsed.netloc}":
            raise ValueError("Configure an exact HTTPS origin without a trailing slash")
    app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(RequestBoundary, timeout=22, limit=180,
                       read_paths={"/health", "/", "/index.html", *("/" + name for name in ASSETS)})
    # These extra limits apply only to eligible model requests, not static assets.
    peer = RequestBoundary(None, limit=6)
    total = RequestBoundary(None, limit=20)

    @app.get("/health")
    def health():
        return {"status": "ok", "service": "BriefReady", "external_processing": provider is not None}

    @app.post("/api/reply-links")
    @app.post("/api/suggestions")
    async def suggestions(request: Request):
        if provider is None:
            return error("offline", 503)
        if not same_origin(request, public_origin) or request.headers.get("x-briefready-consent") != "once":
            return error("consent_required", 403)
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            return error("invalid_request", 415)
        try:
            raw = json.loads((await request.body()).decode("utf-8"), object_pairs_hook=unique_object)
            schema = MaskedReply if request.url.path == "/api/reply-links" else MaskedRequest
            approved = schema.model_validate(raw)
            if not approved.allowed():
                return error("restricted", 422)
        except (ValueError, TypeError, RecursionError):
            return error("invalid_request", 422)
        if not peer.allowed(request.client.host if request.client else "local") or not total.allowed("overall"):
            return error("quota", 429)
        try:
            return await provider.analyse(approved)
        except ProviderError as exc:
            category = str(exc) if str(exc) in ERRORS else "unavailable"
            return error(category, ERRORS[category])

    @app.get("/")
    @app.get("/index.html")
    def editor():
        page = SITE / "index.html"
        if not page.exists():
            return error("build_required", 503)
        html = editor_html(page.read_text(encoding="utf-8"), provider is not None,
                           getattr(provider, "simulated", False))
        return HTMLResponse(html, headers={
            "Content-Security-Policy": "default-src 'self'; connect-src " +
            ("'self'" if provider else "'none'") + "; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        })

    def static(request: Request):
        asset = request.url.path.lstrip("/")
        path = SITE / asset
        if asset not in ASSETS or not path.is_file():
            return error("not_found", 404)
        return FileResponse(path, media_type="text/javascript" if asset.endswith(".js") else None)

    for asset in ASSETS:
        app.add_api_route("/" + asset, static, methods=["GET"])

    return app


def configured_origin(env):
    explicit = env.get("BRIEFREADY_ORIGIN", "").strip() or env.get("RENDER_EXTERNAL_URL", "").strip()
    if explicit or env.get("VERCEL") != "1":
        return explicit
    # Only trust deployment metadata, never a caller-supplied forwarded host.
    host = env.get("VERCEL_PROJECT_PRODUCTION_URL") if env.get("VERCEL_ENV") == "production" else None
    host = host or env.get("VERCEL_URL")
    return f"https://{host}" if host else ""


key = os.environ.get("GEMINI_API_KEY", "").strip()
origin = configured_origin(os.environ)
app = create_app(Gemini(key) if key else None, origin)
del key
