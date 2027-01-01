# BriefReady on Vercel

[Open BriefReady](https://briefready-upright.vercel.app/) | [Health check](https://briefready-upright.vercel.app/health) | [Back to the README](../README.md)

The Vercel Hobby project is a separate deployment from Render. It was deployed from a local copy of the source. Pushing to GitHub does not automatically redeploy this project. The production domain above is the intended address for the editor and both same-origin Gemini routes. Drafts saved on Render stay in that browser origin.

## Architecture

- The FastAPI preset imports the ASGI app from the root `app.py`. The React build copies 25 screened files to `public/`. The build uses only the presence of the production secret to set the public model name and same-origin connection policy. Browser assets never need the secret value.
- Keep `requirements.txt` and `backend/requirements.txt` identical. The Vercel builder needs direct package pins in the root file. Render uses the backend file. The Python suite checks the pair.
- Configure `GEMINI_API_KEY` as a Production Secret, then redeploy. Keep local `.env` and `.private/` out of Git and deployment uploads. The server uses `VERCEL_PROJECT_PRODUCTION_URL` for production. If a custom domain is added, verify the canonical origin before sharing. `BRIEFREADY_ORIGIN` can override it with an exact HTTPS origin without a trailing slash.
- Request limits are per running Python instance. Instances can start or scale independently. Set a provider quota for a hard project-wide ceiling. The optional Gemini service has separate usage limits.

## Repeat a release

Run `npm run check` with Node 22 or newer and the Python requirements installed. Run `npm run test:browser` and visit the printed loopback URL for the diagnostics. Use a Vercel CLI session signed in to the project owner. Verify that the dry run excludes secrets, private samples and stale builds before publishing.

    vercel project inspect briefready-upright --scope harshxoxs-projects
    vercel deploy --dry --prod --project briefready-upright --scope harshxoxs-projects
    vercel deploy --prod --project briefready-upright --scope harshxoxs-projects

Publish only when the team lead requests it. The production link should open signed out. Check `/health` and use a fictional request in Public mode for the consent and reply tests. A positive health flag alone does not verify a Gemini response.

## Verification on 1 January 2027

- Production deployment `dpl_G2KdnytpPD3zky9DbGhKgMXtdiYc`. Public home and `/health` returned 200. All 24 non-HTML assets matched the local release byte for byte. The HTML contains the model name.
- A separate Linux preview ran `npm run check` with 270 JavaScript and 30 Python checks passing. Local browser diagnostics passed 8 browser and 147 editor checks. The local Windows sandbox could compile TypeScript but blocked esbuild from reading an ancestor directory. The Vercel build completed on Linux.
- A signed-out Chrome run exercised 147 editor checks against production using the deployed UI, adapted for the top-level page, active consent controls and responsive widths. These overlap the local tests. Clipboard writes were intercepted. A separate browser flow downloaded and read the approved text file and exercised trusted-device save, reopen and delete.
- Two fictional requests and a separately consented reply received HTTP 200 from the live Gemini routes. A report deadline was matched and approved. A conditional QR code was suggested as unclear and added as a draft. A local withdrawal reopened the date while preserving the unrelated deliverable.
- Missing consent returned 403. Unsuitable payloads returned 422. Simulated provider quota and blocked clipboard tests kept the draft usable. These are functional checks with fictional data. No independent security audit or human usability study is claimed.

Codex assisted with the deployment configuration, tests, hosting and this record. The team lead manages Git commits and pushes.
