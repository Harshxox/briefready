"""Small, bounded ASGI boundary for the single-process demo service."""
import asyncio
from collections import deque
from time import monotonic

from starlette.responses import JSONResponse


class RequestBoundary:
    def __init__(self, app, *, limit=60, window=60, timeout=8, byte_limit=32768, read_paths=()):
        self.app = app
        self.limit = limit
        self.window = window
        self.timeout = timeout
        self.byte_limit = byte_limit
        self.read_paths = frozenset(read_paths)
        self.recent = {}

    def allowed(self, client):
        # No request text, URL, forwarded headers or credentials in the buckets.
        now = monotonic()
        if client not in self.recent and len(self.recent) >= 1024:
            self.recent = {k: q for k, q in self.recent.items() if q and q[-1] > now - self.window}
            if len(self.recent) >= 1024:
                return False
        events = self.recent.setdefault(client, deque())
        while events and events[0] <= now - self.window:
            events.popleft()
        if len(events) >= self.limit:
            return False
        events.append(now)
        return True

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        started = False

        async def secure(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                if not any(k == b"content-security-policy" for k, _ in message["headers"]):
                    message["headers"].append(
                        (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'"))
                message["headers"].extend([
                    (b"cache-control", b"no-store"),
                    (b"x-content-type-options", b"nosniff"),
                    (b"referrer-policy", b"no-referrer"),
                ])
            await send(message)

        async def fail(status):
            headers = {"Retry-After": str(self.window)} if status == 429 else {}
            await JSONResponse({"error": "Request unavailable"}, status_code=status,
                               headers=headers)(scope, receive, secure)

        async def handle():
            # Several browsers behind the same gateway can load the editor at once.
            # Only named read-only files and readiness probes bypass the API bucket.
            public_read = scope["method"] in {"GET", "HEAD"} and scope["path"] in self.read_paths
            if not public_read and not self.allowed((scope.get("client") or ("unknown",))[0]):
                return await fail(429)
            lengths = [v for k, v in scope["headers"] if k == b"content-length"]
            if lengths:
                size = lengths[0]
                if len(lengths) != 1 or not size.isdigit():
                    return await fail(400)
                if len(size) > 10 or int(size) > self.byte_limit:
                    return await fail(413)
            body = bytearray()
            while True:
                part = await receive()
                if part["type"] == "http.disconnect":
                    return
                chunk = part.get("body", b"")
                if len(body) + len(chunk) > self.byte_limit:
                    return await fail(413)
                body.extend(chunk)
                if not part.get("more_body", False):
                    break

            pending = True

            async def replay():
                nonlocal pending
                if not pending:
                    return await receive()
                pending = False
                return {"type": "http.request", "body": bytes(body), "more_body": False}

            await self.app(scope, replay, secure)

        try:
            await asyncio.wait_for(handle(), timeout=self.timeout)
        except asyncio.TimeoutError:
            if not started:
                await fail(408)
        except Exception:
            # Never propagate the exception text or a validation payload to the client.
            if not started:
                await fail(500)
