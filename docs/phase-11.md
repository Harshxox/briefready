# Phase 11 | Render backup

[BriefReady on Vercel](https://briefready-upright.vercel.app/) is the primary deployment. See the [Vercel release guide](vercel.md) for the current setup.

The [Render backup](https://briefready-upright.onrender.com/) uses one Python web service in Singapore. FastAPI serves the React build and the optional Gemini routes from the same origin. The instructions below apply only to Render.

## Render configuration

Use the repository root on the public `main` branch. Set `NODE_VERSION=22.22.0`, `PYTHON_VERSION=3.13.12` and the health path to `/health`. The dashboard controls this service. Automatic deploys are off. After manually pushing changes, use **Manual Deploy → Deploy latest commit** and check that the live commit matches the push.

Build command

```sh
python -m pip install -r backend/requirements.txt && npm ci --include=dev --no-audit --no-fund && npm run build && test -s dist/site/index.html && test -s dist/site/app.js && test -s dist/site/style.css
```

Start command

```sh
export BRIEFREADY_ORIGIN="${BRIEFREADY_ORIGIN:-$RENDER_EXTERNAL_URL}" && exec python -m uvicorn backend.app:app --host 0.0.0.0 --port "$PORT" --workers 1 --no-access-log --no-proxy-headers --no-server-header
```

Render provides the port and the HTTPS URL. If using a custom domain, set `BRIEFREADY_ORIGIN` to its exact HTTPS origin without a trailing slash. Keep one worker so the in-memory limits apply to the whole instance. Browsers behind the same proxy can share an AI request quota. The server ignores untrusted forwarded addresses. The static files and health probes have a separate path through the middleware so they do not use up the request budget for suggestions.

## Check the release

1. Run `npm ci --include=dev` from a clean checkout. Keep the Linux entries in the lockfile when working on Windows. Run `npm run check` and `npm run test:browser`, then open the diagnostic URL it prints.
2. In Render, wait for **Live**. Open `/health` and check for `status: ok`. With no key, `external_processing` should be false.
3. In a private window, open the root page. Try “Design four museum panels. We will send images by 10 May. No stock photos. Keep it simple.” Check that 10 May is a client handoff and stock photos are excluded. Edit a question, approve the work, check the preview and copy the brief and checklist.
4. Keep `GEMINI_API_KEY` unset for a local-only review. For optional AI, put a fresh restricted key in the service’s Environment settings, save and deploy, and test with fictional data. Never put it in the public bundle, Git or the submission. Client consent is still required. A free hosting plan does not guarantee free model usage.

Render Free can take about a minute to wake after 15 minutes without traffic. The browser-only [backup editor](https://briefready-upright.aeity-system-5141.chatgpt.site) runs without the Python server. Each site address has its own browser storage. Run `npm run release:static` to build a new copy in a fresh directory under `dist`. Only upload the printed directory to a static host. It contains 25 browser files, has no AI endpoint and rejects unexpected credentials during packaging.

[Render Free limits](https://render.com/docs/free) · [Web service ports](https://render.com/docs/web-services) · [Deployment options](https://render.com/docs/deploys)

## Contribution disclosure

Codex assisted with deployment, rebuilding the lockfile, packaging, server configuration, tests and this guide. The example is fictional. A successful local test does not establish that the Render deploy is live.
