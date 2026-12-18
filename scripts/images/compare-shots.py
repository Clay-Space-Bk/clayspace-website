#!/usr/bin/env python3
"""Screenshot the home page's image sections in two exports and compare them.

    python3 scripts/images/compare-shots.py OUT_BEFORE OUT_AFTER SHOTS_DIR

For each width (390 phone, 1440 desktop) and each section that carries a
responsive image, screenshots the element in both exports (after every image
has loaded) and prints the mean absolute pixel difference (0–255) and the
share of pixels that differ by more than 24 in any channel. Identical layout
and a resampled copy of the same photo give a small mean and few such pixels;
a wrong crop, a missing image or a layout shift does not. Exits 1 if any
section's size differs or its mean difference exceeds 4.
"""
import functools, http.server, os, socketserver, sys, threading
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

A, B, SHOTS = sys.argv[1:4]
SECTIONS = [".st-hero-area", ".creative-choose-avater", ".st-video-img", ".st-portfolio-area",
            ".st-award-list-thumb-wrap", ".st-blog-area", ".clay-class-card"]
WIDTHS = {"phone": (390, 844), "desktop": (1440, 900)}

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve(d):
    s = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=os.path.abspath(d)))
    s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f"http://127.0.0.1:{s.server_address[1]}"

def local_only(base):
    """A route handler that aborts every request not to `base`."""
    return lambda route: route.continue_() if route.request.url.startswith(base) else route.abort()

os.makedirs(SHOTS, exist_ok=True)
servers = {k: serve(d) for k, d in (("before", A), ("after", B))}
bad = 0
with sync_playwright() as p:
    br = p.chromium.launch()
    for wname, (w, h) in WIDTHS.items():
        for tag, (srv, base) in servers.items():
            ctx = br.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
            pg = ctx.new_page()
            pg.route("**/*", local_only(base))
            pg.goto(base + "/", wait_until="load")
            # Load every lazy image, then wait for all of them.
            pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')")
            pg.wait_for_function("[...document.images].every(i => i.complete)", timeout=30000)
            pg.wait_for_timeout(1500)
            for sel in SECTIONS:
                el = pg.query_selector(sel)
                if not el or not el.is_visible():
                    continue
                el.scroll_into_view_if_needed()
                pg.wait_for_timeout(400)
                el.screenshot(path=f"{SHOTS}/{wname}-{sel.strip('.')}-{tag}.png", animations="disabled")
            ctx.close()
        for sel in SECTIONS:
            name = sel.strip(".")
            a, b = (f"{SHOTS}/{wname}-{name}-{t}.png" for t in ("before", "after"))
            if not (os.path.exists(a) and os.path.exists(b)):
                if os.path.exists(a) != os.path.exists(b):
                    print(f"FAIL {wname} {sel}: shown in only one export"); bad += 1
                continue
            ia, ib = Image.open(a).convert("RGB"), Image.open(b).convert("RGB")
            if ia.size != ib.size:
                print(f"FAIL {wname} {sel}: size {ia.size} vs {ib.size}"); bad += 1
                continue
            d = ImageChops.difference(ia, ib)
            px = list(d.getdata())
            mean = sum(sum(x) for x in px) / (3 * len(px))
            big = sum(1 for x in px if max(x) > 24) / len(px)
            ok = mean <= 4
            bad += 0 if ok else 1
            print(f"{'PASS' if ok else 'FAIL'} {wname:7} {sel:28} {ia.size[0]}x{ia.size[1]}  mean diff {mean:.2f}  pixels >24: {big:.2%}")
    br.close()
sys.exit(1 if bad else 0)
