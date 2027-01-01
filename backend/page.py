"""One editor template for both FastAPI and Vercel's static CDN."""
import os
from pathlib import Path

MODEL = "gemini-3.1-flash-lite"


def editor_html(html, enabled, simulated=False):
    if not enabled:
        return html
    marker = ' data-simulation="true"' if simulated else ''
    return html.replace("connect-src 'none'", "connect-src 'self'").replace(
        "</head>", f'<meta name="briefready-model" content="{MODEL}"{marker}></head>')


if __name__ == "__main__":
    page = Path("public/index.html")
    # Only the model name is public. The key stays in the server environment.
    enabled = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    page.write_text(editor_html(page.read_text(encoding="utf-8"), enabled), encoding="utf-8")
