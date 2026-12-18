#!/usr/bin/env python3
"""Website half of the v1.2 checks (E2E-49 … E2E-53): the build made from the
snapshot that Studio ONE published in seed-v12.mts (edit phase), compared with
the built-in build where that matters.

    python3 check_v12.py <out-v12> <out-builtin>

The strings come from the E2E_V12_* variables run-e2e.sh exports (the same
ones seed-v12.mts wrote). One PASS/FAIL line per check id; exit 1 on any FAIL.
"""
import html
import os
import re
import sys

OUT, BUILTIN = sys.argv[1], sys.argv[2]
E = os.environ
fails = 0


def page(route, out=OUT):
    p = os.path.join(out, route.strip("/"), "index.html") if route != "/" else os.path.join(out, "index.html")
    return open(p, encoding="utf-8").read()


def body(route, out=OUT):
    """Visible markup: no head, scripts or styles (flight data repeats text)."""
    s = page(route, out)
    s = re.sub(r"<head\b.*?</head>", "", s, flags=re.S)
    return html.unescape(re.sub(r"<(script|style)\b.*?</\1>", "", s, flags=re.S))


def main(route, out=OUT):
    """From <main> on: past the nav, whose labels repeat section names."""
    b = body(route, out)
    return b[b.find("<main"):]


def head(route):
    return html.unescape(re.search(r"<head\b.*?</head>", page(route), flags=re.S).group(0))


def report(cid, desc, problems):
    global fails
    if problems:
        fails += 1
        print(f"FAIL {cid} {desc}: " + "; ".join(problems)[:600])
    else:
        print(f"PASS {cid} {desc}")


def in_order(route, needles, out=OUT):
    b = main(route, out)
    pos = [b.find(n) for n in needles]
    if any(p < 0 for p in pos):
        return [f"{route}: missing {[n for n, p in zip(needles, pos) if p < 0]}"]
    return [] if pos == sorted(pos) else [f"{route}: order {dict(zip(needles, pos))}"]


# ── E2E-49  sections ─────────────────────────────────────────────────────
p = []
# Built-in order first, so a marker that does not move with its section is caught.
p += in_order("/", ["st-video-area", "Classes & Memberships", "st-counter-area", "WHAT’S HAPPENING", "st-cta-area"], BUILTIN)
p += in_order("/", [E["E2E_HERO"], "st-cta-area", "Classes & Memberships", "WHAT’S HAPPENING", "st-video-area"])
if "st-counter-area" in body("/"):
    p.append("/: hidden 'numbers' section still renders")
p += in_order("/about", ['id="story"', 'id="faq"'], BUILTIN)
p += in_order("/about", ["Frequently Asked Questions", 'id="story"', 'id="amenities"'])
b = body("/about")
if 'id="team"' in b or "A team effort" in b:
    p.append("/about: hidden 'team' section still renders")
p += in_order("/cafe", ['id="coffee"', 'id="bites"'], BUILTIN)
p += in_order("/cafe", ['id="bites"', 'id="coffee"'])
if 'id="tea"' in body("/cafe"):
    p.append("/cafe: hidden 'tea' section still renders")
report("E2E-49", "site build follows the published sections: / cta second, quote last, numbers hidden; /about faq before story, team hidden; /cafe bites before coffee, tea hidden", p)

# ── E2E-50  nav drops links to hidden anchors ────────────────────────────
p, bad = [], []
for root, _, files in os.walk(OUT):
    for f in files:
        if f.endswith(".html"):
            s = open(os.path.join(root, f), encoding="utf-8").read()
            if re.search(r'/about/?#team\b|/cafe/?#tea\b', s):
                bad.append(os.path.relpath(os.path.join(root, f), OUT))
if bad:
    p.append(f"{len(bad)} pages still link to /about#team or /cafe#tea: {bad[:4]}")
if not re.search(r'/about/?#team\b', page("/", BUILTIN)) or not re.search(r'/cafe/?#tea\b', page("/", BUILTIN)):
    p.append("the built-in build has no /about#team or /cafe#tea link to drop (check is vacuous)")
s = page("/")
if not re.search(r'/about/?#faq\b', s) or not re.search(r'/cafe/?#coffee\b', s):
    p.append("links to visible anchors (/about#faq, /cafe#coffee) are gone too")
report("E2E-50", "nav no longer links to hidden anchors /about#team and /cafe#tea on any page (markup or flight data); visible anchors kept", p)

# ── E2E-51  slots ────────────────────────────────────────────────────────
p = []
for route, key in [("/", "E2E_V12_HOME_AMENITIES"), ("/about", "E2E_V12_STORY_HEADING"), ("/cafe", "E2E_V12_CAFE_HERO"), ("/contact", "E2E_V12_CONTACT_HEADING")]:
    if E[key] not in body(route):
        p.append(f"{route} lacks {E[key]!r}")
    if E[key] in body(route, BUILTIN):
        p.append(f"built-in {route} already has {E[key]!r}")
m = main("/about")
i, k, j = m.find('id="story"'), m.find("Frequently Asked Questions"), m.find(E["E2E_V12_STORY_HEADING"])
if not (0 <= k < i < j and m[i:j].count("<section") == 0):
    p.append(f"/about story.heading is not inside the moved story section (faq {k}, story {i}, slot {j})")
if "x" * 5 in body("/cafe"):
    p.append("/cafe shows the refused over-limit text")
report("E2E-51", "accepted slots render (/ amenities.body, /about story.heading inside its moved section, /cafe hero.title, /contact visit.heading); the over-limit text never reached the site", p)

# ── E2E-52  SEO in <head> ────────────────────────────────────────────────
p = []
h = head("/cafe")
t, d, url, alt = E["E2E_V12_CAFE_SEO_TITLE"], E["E2E_V12_CAFE_SEO_DESC"], E["E2E_V12_CAFE_SEO_URL"], E["E2E_V12_CAFE_SEO_ALT"]


def meta(attr, name, value):
    return re.search(rf'<meta {attr}="{re.escape(name)}" content="{re.escape(value)}"', h) is not None


want = [
    ("title", f"<title>{t}</title>" in h),
    ("description", meta("name", "description", d)),
    ("og:title", meta("property", "og:title", t)),
    ("og:description", meta("property", "og:description", d)),
    ("og:image", meta("property", "og:image", url)),
    ("og:image:alt", meta("property", "og:image:alt", alt)),
    ("twitter:title", meta("name", "twitter:title", t)),
    ("twitter:description", meta("name", "twitter:description", d)),
    ("twitter:image", meta("name", "twitter:image", url)),
    ("twitter:image:alt", meta("name", "twitter:image:alt", alt)),
]
p += [f"/cafe <head> lacks {n}" for n, ok in want if not ok]
if f"<title>{E['E2E_V12_ABOUT_SEO_TITLE']}</title>" not in head("/about"):
    p.append("/about <title> is not the accepted SEO title")
report("E2E-52", "SEO reaches <head>: /cafe title, description, og:* and twitter:* incl. image and image alt; /about title", p)

# ── E2E-53  scheduling ───────────────────────────────────────────────────
p = []
cl, ev, tm, ab = body("/classes"), body("/events"), page("/team"), page("/about")
if E["E2E_V12_PAST_CLASS"] not in cl:
    p.append("past-visible class missing from /classes")
if E["E2E_V12_FUTURE_CLASS"] in page("/classes"):
    p.append("future class is on /classes")
if E["E2E_V12_PAST_EVENT"] not in ev:
    p.append("past-visible event missing from /events")
if E["E2E_V12_FUTURE_EVENT"] in page("/events"):
    p.append("future event is on /events")
if E["E2E_TEAM_BIO"] not in body("/team"):
    p.append("past-visible team member's bio missing from /team")
if E["E2E_V12_FUTURE_PERSON"] in tm or E["E2E_V12_FUTURE_PERSON"] in ab:
    p.append("future team member is on /team or /about")
report("E2E-53", "visibleFrom: the 2099 class, event and team member are hidden (markup and flight data); the past-dated ones show", p)

sys.exit(1 if fails else 0)
