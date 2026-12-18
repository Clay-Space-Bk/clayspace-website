#!/usr/bin/env python3
"""Measure the image bytes a built page downloads, at a phone and a desktop width.

    npm run build
    python3 scripts/images/measure-page-weight.py out [/ /classes ...] [--dpr 3] [--shots DIR]

Serves the export on a local port, opens each route in headless Chromium
(Playwright; PLAYWRIGHT_BROWSERS_PATH must point at its browsers), aborts every
request that is not to that local server, and counts the bytes of every image
response:

  initial  — after load, before any scrolling (what lazy-loading saves)
  scrolled — after scrolling to the bottom and back, so every lazy image has
             loaded (what responsive sizes save)

Widths: 390 x 844 (phone) and 1440 x 900 (desktop), at device pixel ratio 1
unless --dpr is given. With --shots, writes a
screenshot per route, width and scroll stop, for before/after comparison
(scripts/images/compare-shots.py). Prints one JSON object.
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:]]
shots = None
dpr = 1
if "--dpr" in args:
    i = args.index("--dpr")
    dpr = float(args[i + 1])
    del args[i : i + 2]
if "--shots" in args:
    i = args.index("--shots")
    shots = args[i + 1]
    del args[i : i + 2]
OUT = args[0] if args else "out"
ROUTES = args[1:] or ["/"]
WIDTHS = {"phone": (390, 844), "desktop": (1440, 900)}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


handler = functools.partial(Quiet, directory=os.path.abspath(OUT))
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_address[1]}"

result = {}
with sync_playwright() as p:
    browser = p.chromium.launch()
    for route in ROUTES:
        for name, (w, h) in WIDTHS.items():
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, reduced_motion="reduce")
            page = ctx.new_page()
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
            seen = {}

            def on_response(resp, seen=seen):
                if resp.request.resource_type != "image" or not resp.ok:
                    return
                try:
                    seen[resp.url] = len(resp.body())
                except Exception:
                    pass

            page.on("response", on_response)
            page.goto(BASE + route, wait_until="load")
            page.wait_for_timeout(1500)
            initial = dict(seen)
            if shots:
                os.makedirs(shots, exist_ok=True)
                slug = route.strip("/").replace("/", "_") or "home"
                page.screenshot(path=f"{shots}/{slug}-{name}-top.png")
            height = page.evaluate("document.documentElement.scrollHeight")
            y = 0
            while y < height:
                page.mouse.wheel(0, h // 2)
                page.evaluate(f"window.scrollTo(0, {y})")
                page.wait_for_timeout(120)
                y += h // 2
                height = page.evaluate("document.documentElement.scrollHeight")
            page.wait_for_timeout(1000)
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(500)
            result[f"{route} {name}"] = {
                "initial": {"images": len(initial), "bytes": sum(initial.values())},
                "scrolled": {"images": len(seen), "bytes": sum(seen.values())},
                "files": dict(sorted(seen.items(), key=lambda kv: -kv[1])),
            }
            ctx.close()
    browser.close()
srv.shutdown()
print(json.dumps(result, indent=2))
