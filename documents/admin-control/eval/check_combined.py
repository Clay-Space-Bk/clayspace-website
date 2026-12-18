#!/usr/bin/env python3
"""Assert, in a built export, every effect of tests/fixtures/content/valid-v12-combined.json
at once: page sections (reorder/hide, locked sections kept), copy slots (incl. a
section slot following its section by key through a reorder), page SEO in <head>,
visibleFrom (scheduled items hidden, past ones shown), nav links into hidden
sections dropped, and the content-snapshot readback.

    CONTENT_SNAPSHOT_FILE=tests/fixtures/content/valid-v12-combined.json npm run build
    python3 documents/admin-control/eval/check_combined.py out

Prints PASS/FAIL per assertion; exits 1 on any failure.
"""
import html
import json
import os
import re
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"
SNAP_ID = "fixture-v12-combined-0001"
fails = 0


def page(route):
    p = os.path.join(OUT, route.strip("/"), "index.html") if route != "/" else os.path.join(OUT, "index.html")
    return open(p, encoding="utf-8").read()


def body(route):
    """Visible markup: no head, scripts or styles (flight data repeats text)."""
    s = page(route)
    s = re.sub(r"<head\b.*?</head>", "", s, flags=re.S)
    return html.unescape(re.sub(r"<(script|style)\b.*?</\1>", "", s, flags=re.S))


def main(route):
    """The page's <main> onwards: past the nav, whose labels repeat section names."""
    b = body(route)
    return b[b.find("<main"):]


def head(route):
    return html.unescape(re.search(r"<head\b.*?</head>", page(route), flags=re.S).group(0))


def check(name, ok, detail=""):
    global fails
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f": {detail}"))
    fails += 0 if ok else 1


# Listed sections are sorted by `order` into the places the listed sections
# held (sections.ts): two listed sections swap places, the rest stay put.
def order(route, *needles):
    b = main(route)
    pos = [b.find(n) for n in needles]
    return all(p >= 0 for p in pos) and pos == sorted(pos), dict(zip(needles, pos))


# ── sections ──────────────────────────────────────────────────────────────
ok, d = order("/", "[slothero-title]", "st-cta-area", "Classes & Memberships", "st-video-area", "WHAT’S HAPPENING")
check("/ sections: hero locked first; cta and quote swap places", ok, d)
check("/ sections: numbers hidden", "st-counter-area" not in body("/"))
ok, d = order("/classes", "Published hero heading [slotclasses-hero-title]", "Private Lessons", "Book a class", "Try it first", "Center & Throw")
check("/classes sections: private and classes swap; locked book kept in place", ok, d)
check("/classes sections: notes hidden", "Class fees include clay and glaze" not in body("/classes"))
ok, d = order("/about", "Frequently Asked Questions", 'id="story"', 'id="amenities"')
check("/about sections: faq before story", ok, d)
b = body("/about")
check("/about sections: values, equity, team hidden", all(x not in b for x in ["Our Values", 'id="equity"', 'id="team"', "A team effort"]))
b = body("/cafe")
ok, d = order("/cafe", 'id="bites"', 'id="coffee"')
check("/cafe sections: bites before coffee, tea hidden", ok and 'id="tea"' not in b, d)
ok, d = order("/membership", "Before you apply", "Communal · work-table", "How it works", "Levels & pricing")
check("/membership sections: apply and levels swap places", ok, d)

# ── slots ────────────────────────────────────────────────────────────────
for route, marker in [("/", "[slothero-title]"), ("/", "[slotamenities-body]"), ("/about", "[slotabout-story-heading]"),
                      ("/cafe", "[slotcafe-hero-title]"), ("/membership", "[slotmembership-lede]"), ("/clay-camp", "[slotclay-camp-whattoexpe")]:
    check(f"{route} slot {marker}", marker in body(route))
for route, sec, marker in [("/classes", "Private Lessons", "[slotclasses-priva"), ("/membership", "Before you apply", "[slotmembership-beforey"),
                           ("/events", "Host with us", "[slotevents-hostwithus-body")]:
    b = main(route)
    i, j = b.find(sec), b.find(marker)
    check(f"{route} section slot follows '{sec}' by key (reordered page)", 0 <= i < j and b[i:j].count("<section") == 0, (i, j))

# ── SEO ──────────────────────────────────────────────────────────────────
h = head("/")
check("/ SEO title", "<title>SEO Home [slotseo]</title>" in h)
check("/ SEO description + og/twitter", 'name="description" content="Published description for Home [slotseo-d]"' in h
      and 'property="og:title" content="SEO Home [slotseo]"' in h and 'name="twitter:title" content="SEO Home [slotseo]"' in h)
check("/ SEO image", 'property="og:image" content="https://example.blob.vercel-storage.com/seo/slotseo.jpg"' in h)
check("/membership SEO title on a sectioned page", "<title>SEO Membership [slotmembership-seo]</title>" in head("/membership"))
check("/cafe SEO title on a sectioned page", "<title>SEO Café [slotcafe-seo]</title>" in head("/cafe"))

# ── visibleFrom ──────────────────────────────────────────────────────────
b = body("/classes")
check("visibleFrom: past class shown, 2099 class hidden", "Center & Throw" in b and "Next Level" not in b)
b = body("/events")
check("visibleFrom: past-visible event shown, scheduled event hidden", "Fixture Announced Show" in b and "Fixture Open Studio" in b and "Fixture Scheduled Market" not in b)
check("visibleFrom: scheduled person off /team", "Olivia Hock" not in body("/team") and "Olivia Hock" not in page("/team"))

# ── nav ──────────────────────────────────────────────────────────────────
bad = []
for root, _, files in os.walk(OUT):
    for f in files:
        if f.endswith(".html"):
            s = open(os.path.join(root, f), encoding="utf-8").read()
            if re.search(r'/about/?#team\b|/cafe/?#tea\b', s):
                bad.append(os.path.relpath(os.path.join(root, f), OUT))
check("nav: no page links to hidden /about#team or /cafe#tea (markup or flight data)", not bad, bad[:5])
s = page("/")
check("nav: links to visible anchors kept (/about#faq, /cafe#coffee)", "/about#faq" in s and "/cafe#coffee" in s)

# ── readback ─────────────────────────────────────────────────────────────
check("meta content-snapshot on pages", f'name="content-snapshot" content="{SNAP_ID}"' in head("/") and f'name="content-snapshot" content="{SNAP_ID}"' in head("/cafe"))
j = json.load(open(os.path.join(OUT, "content-snapshot.json")))
check("content-snapshot.json", j == {"snapshotId": SNAP_ID, "publishedAt": "2026-12-17T18:00:00Z", "kind": "published"}, j)

print(f"COMBINED {'ok' if not fails else 'FAIL'} ({fails} failed)")
sys.exit(1 if fails else 0)
