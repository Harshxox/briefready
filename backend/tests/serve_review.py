"""Five-minute loopback UI check. Only two fictional requests have fixture responses."""
import asyncio
import json

import httpx
import uvicorn

from backend.app import create_app
from backend.gemini import Gemini
from backend.tests.test_gemini import completion, finding


def simulate(request):
    text = json.loads(request.content)["contents"][0]["parts"][0]["text"]
    if text == "Design a logo. Contact [EMAIL]. Use red ink.":
        return httpx.Response(429)
    if text != "Design a logo. Contact [EMAIL]. Use navy ink.":
        return httpx.Response(200, json=completion([finding("Unsupported example")]))
    return httpx.Response(200, json=completion([
        finding(),
        finding("Use navy ink.", kind="constraint", label="Colour"),
        finding("", "Missing", "Which backgrounds should the logo work on?", "acceptance", "Logo backgrounds"),
        finding("", "Missing", "Which file type should we supply?", "constraint", "File format"),
    ]))


async def main():
    provider = Gemini("simulation", transport=httpx.MockTransport(simulate))
    application = create_app(provider)
    config = uvicorn.Config(application, host="127.0.0.1", port=4179,
                            access_log=False, proxy_headers=False)
    server = uvicorn.Server(config)
    asyncio.get_running_loop().call_later(300, setattr, server, "should_exit", True)
    print("Synthetic review tests only. No Google connection. Closes in five minutes.", flush=True)
    await server.serve()


if __name__ == "__main__":
    asyncio.run(main())
