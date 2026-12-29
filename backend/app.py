"""No client input, persistence or external AI in Phase 1."""
from fastapi import FastAPI

app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {"status": "ok", "service": "BriefReady", "external_processing": False}
