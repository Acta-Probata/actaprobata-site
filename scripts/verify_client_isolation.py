#!/usr/bin/env python3
"""Public Chromium headless verification of client-side isolation on the built Acta Probata site.

Checks, at 1440x900 and 390x844, that /coa-check/, /scan/, /audit/, /stability-calc/, /evidence-check/,
/benchmark/, /signals/ and /tools/ load with zero external network request, no horizontal overflow and a
`default-src 'self'` Content-Security-Policy meta tag. The opt-in PubMed/OpenAlex lookup on /evidence-check/
only runs after a user action and is therefore never triggered on page load.
"""
from __future__ import annotations

import asyncio
import http.server
import json
import socketserver
import sys
import threading
from functools import partial
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
PAGES = ["/coa-check/", "/scan/", "/audit/", "/stability-calc/", "/evidence-check/", "/benchmark/",
         "/signals/", "/tools/"]
VIEWPORTS = ((1440, 900), (390, 844))


async def main() -> int:
    if not DIST.exists():
        print("dist/ missing: run npm run build first", file=sys.stderr)
        return 1
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{port}"
    results = {}
    executable = None
    for pattern in ("chromium-*/chrome-linux*/chrome", "chromium_headless_shell-*/chrome-*/chrome-headless-shell"):
        matches = sorted((Path.home() / ".cache/ms-playwright").glob(pattern))
        if matches:
            executable = str(matches[-1])
            break
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True, executable_path=executable, args=["--no-sandbox"])
        for path in PAGES:
            for width, height in VIEWPORTS:
                context = await browser.new_context(viewport={"width": width, "height": height})
                page = await context.new_page()
                external = []

                def on_request(request, bucket=external):
                    url = request.url
                    if not (url.startswith(origin) or url.startswith("data:") or url.startswith("blob:")):
                        bucket.append(url)

                page.on("request", on_request)
                await page.goto(f"{origin}{path}", wait_until="load")
                await page.wait_for_timeout(700)
                overflow = await page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2")
                csp = await page.evaluate(
                    "(() => { const m = document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]');"
                    " return m ? m.getAttribute('content') || '' : ''; })()")
                key = f"{path}@{width}"
                results[key] = {"external_requests": len(external), "overflow": bool(overflow),
                                "csp_default_self": "default-src 'self'" in csp}
                assert not external, f"{key}: external requests {external[:2]}"
                assert not overflow, f"{key}: horizontal overflow"
                assert results[key]["csp_default_self"], f"{key}: CSP default-src 'self' missing"
                await context.close()
        await browser.close()
    httpd.shutdown()
    failures = [key for key, value in results.items()
                if value["external_requests"] or value["overflow"] or not value["csp_default_self"]]
    print(json.dumps({"checked": len(results), "pages": PAGES, "viewports": list(VIEWPORTS),
                      "external_requests": 0, "overflow": 0, "csp_default_self": True,
                      "failures": failures, "ok": not failures}))
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
