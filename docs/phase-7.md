# Phase 7 · Optional Gemini review

BriefReady builds the editable local draft first. The reviewer can ask Gemini to look for decisions the first pass missed. The original text stays visible. Every suggestion can be discarded. A checked suggestion adds an unapproved row. It never overwrites a decision or automatically approves a client preview.

## Try it without a key

Use the same Node and Python setup as the [main checks](../README.md). In PowerShell at the project root run `npm.cmd run test:review`. Open [the local test page](http://127.0.0.1:4179/) within five minutes. The yellow notice identifies the simulation. It uses the production UI, API and validators with a fixed HTTP response in place of Google. Use only the examples below.

1. Paste the following fictional message exactly and click **Create brief**.

   > Design a logo. Contact demo@example.invalid. Use navy ink.

2. The default Confidential mode only makes the local draft. Choose **Privacy settings**, change **Request privacy** to **Internal**, then select **Review with Gemini**. Verify that the preview contains `[EMAIL]`. The original still shows the fictional address.
3. **Send masked request** should be disabled. Check the consent box and send. The two existing items should be marked **Already covered**. Compare **File format** with the related size and format question. The warning is a local check for common topics. It can miss paraphrases or flag questions about different tasks.
4. Tick only **Logo backgrounds** and choose **Add selected to draft (1)**. Check for a **Gemini draft** label, an editable question and a Missing status without a quote. The existing local work should be unchanged. Open the review again. Consent should be unchecked. Press Escape to close.
5. Try again in a fresh tab with the word `navy` replaced by `red`. Expect a request limit warning. Choose **Continue locally**. Verify that the logo and red ink are still in the original and the draft. Change the colour to `green` in a fresh request to test rejection of an unsupported quote.
6. To test a confirmed suggestion, start a fresh tab and enable **Start manually without local suggestions** and **Internal** in Privacy settings before creating the navy example. Select only **Artwork** in Gemini review. Check that its quote highlights the correct phrase, its approval is off and it only enters the checklist after you approve it. Preview approval is still a separate action.

The simulation is for testing the workflow. It cannot measure model accuracy. It automatically shuts down after five minutes. Restart the command to repeat the check.

## Verify an actual model response

1. Create a key in [Google AI Studio](https://aistudio.google.com/api-keys). Review the applicable Google data terms and quota for the project. Keep the key private.
2. Run `npm.cmd run dev:ai` in a local interactive PowerShell terminal. The launcher reads `GEMINI_API_KEY` from the shell or, if unset, from the Git-ignored `.env` in the project root. Restart after changing the file. With no key configured you can enter one at the hidden prompt for this session or press Enter to start local mode.
3. Use [port 8000](http://127.0.0.1:8000/). The static preview on 5173 or 5174 has no AI connection. The [health check](http://127.0.0.1:8000/health) reports whether a provider was configured. It does not contact Google or test the key.
4. Repeat the review with a fictional request. Only agree if the preview is safe to share. Expect a suggestion list or a message that there are no new decisions. The exact result can vary. Check the source, actor, date and negation before accepting any suggestion. An unavailable, timed-out, limited or invalid response leaves the local draft available.
5. To check the network, filter the browser Network panel by `suggestions`. Creating a draft or opening a preview should make no API call. One explicit send should produce one same-origin POST with just `id` and `text`. The key stays on the Python server. Use Ctrl+C in the terminal to stop it.

## Boundaries and limitations

- The static build forbids browser connections. Only the backend with a configured provider enables same-origin review. Confidential and shared-device sessions disable the send action. Only the masked original is eligible. Do not paste information you lack permission to send. Pattern detection can miss names and unusual formats.
- The server checks origin, the explicit consent header, body size, allowed fields and common sensitive patterns. The consent check is single-use in the editor. The header and origin checks are not user authentication. The single-process limits are 180 requests per peer per minute including assets, six eligible model requests per peer and 20 total per minute. No automatic retries. Stopping the wait cannot recall a request already sent.
- The backend uses one [Gemini structured response](https://ai.google.dev/gemini-api/docs/structured-output) from `gemini-3.1-flash-lite`. It supplies no tools, references, replies or session history. Strict validation rejects an entire invalid batch. At most 16 suggestions are accepted. The server finds each unique exact quote and computes UTF-16 offsets. The browser maps the masked offsets to original text and checks the surrounding wording. Matching the words does not guarantee the interpretation. Verify it yourself.
- The reviewer can select new items and correct them. Previously approved decisions stay in place. An import resets the outgoing preview. An eligible saved draft preserves the Gemini label and drops approvals and consent.
- For public hosting the live path requires the Python service, built site, a server-side secret and exact HTTPS `BRIEFREADY_ORIGIN` without a trailing slash. Preserve the Host header. Use HTTPS, restricted access to secrets, cost limits, redacted logs and deployment-level throttling. The loopback launch command is for local development. Never deploy the test server.

## Repeatable checks

Run `npm.cmd run check` for TypeScript, the production bundle, 123 Node tests and 17 Python tests. Run `npm.cmd run test:browser` and open [the browser checks](http://127.0.0.1:4178/) for the local editor. These checks and the simulation require no Gemini key. Live provider verification remains a separate step.
