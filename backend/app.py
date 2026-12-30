"""No client ingestion or external processing. Only the health route is mounted."""
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend.boundary import RequestBoundary

app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(RequestBoundary)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"error": "Invalid request"}, status_code=422)


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {"status": "ok", "service": "BriefReady", "external_processing": False}
