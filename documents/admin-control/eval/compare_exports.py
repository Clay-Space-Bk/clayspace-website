#!/usr/bin/env python3
"""Compare two static exports page by page.

    python3 compare_exports.py <export A> <export B> [--expect /,/classes,...] [--show N]

Every *.html under each export is normalised before comparing, so build noise
does not count as a difference:

  - <script> blocks are dropped (the RSC flight data repeats the page text and
    carries build ids; the visible HTML is what we compare)
  - <link> tags are dropped (hashed CSS / preload names)
  - /_next/static/... paths and long hex hashes are replaced by placeholders
  - whitespace between tags is removed, and each tag goes on its own line
  - the values of <meta name="content-snapshot"> and "content-snapshot-kind"
    are blanked: every page names the snapshot it was built from (the N5
    readback), so two builds from different snapshots always differ there.
    run-e2e.sh checks those values directly instead (E2E-26).

A page is named by its route: out/classes/index.html -> /classes, out/index.html -> /.

With --expect, exits 1 unless the set of differing routes is EXACTLY the
expected set and both exports have the same pages. Prints one summary line
that starts with "RESULT ok" or "RESULT fail".
"""
import argparse
import difflib
import os
import re
import sys


def norm(s: str) -> str:
    s = re.sub(r"<script\b[^>]*>.*?</script>", "", s, flags=re.S)
    s = re.sub(r'(<meta name="content-snapshot(?:-kind)?" content=")[^"]*"', r'\1"', s)
    s = re.sub(r"<link\b[^>]*>", "", s)
    s = re.sub(r"/_next/static/[^\"'\s)]+", "/_next/X", s)
    s = re.sub(r"\b[0-9a-f]{16,}\b", "H", s)
    s = re.sub(r"(?<=>)\s+|\s+(?=<)", "", s)
    s = re.sub(r"><", ">\n<", s)
    return s


def route(rel: str) -> str:
    rel = rel.replace(os.sep, "/")
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("/index.html")]
    return "/" + rel[: -len(".html")]


def pages(root: str) -> dict:
    out = {}
    for d, _, fs in os.walk(root):
        for f in fs:
            if f.endswith(".html"):
                p = os.path.join(d, f)
                out[route(os.path.relpath(p, root))] = p
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("a")
    ap.add_argument("b")
    ap.add_argument("--expect", default=None, help="comma-separated routes expected to differ")
    ap.add_argument("--show", type=int, default=8, help="diff lines to print per differing page")
    args = ap.parse_args()

    pa, pb = pages(args.a), pages(args.b)
    only_a, only_b = sorted(set(pa) - set(pb)), sorted(set(pb) - set(pa))
    if only_a:
        print("only in A:", only_a)
    if only_b:
        print("only in B:", only_b)

    differing = []
    for r in sorted(set(pa) & set(pb)):
        with open(pa[r], encoding="utf-8") as fa, open(pb[r], encoding="utf-8") as fb:
            x, y = norm(fa.read()).splitlines(), norm(fb.read()).splitlines()
        if x != y:
            differing.append(r)
            d = list(difflib.unified_diff(x, y, lineterm="", n=0))
            changed = sum(1 for line in d if line[:1] in "+-" and not line.startswith(("+++", "---")))
            print(f"== {r}  ({changed} changed lines)")
            for line in [l for l in d if not l.startswith(("+++", "---", "@@"))][: args.show]:
                print("   " + line[:200])

    total = len(set(pa) & set(pb))
    print(f"pages compared {total}, differing {len(differing)}: {', '.join(differing) or '-'}")

    if args.expect is None:
        return 0

    want = sorted({r.strip().rstrip("/") or "/" for r in args.expect.split(",") if r.strip()})
    got = sorted(differing)
    problems = []
    if only_a or only_b:
        problems.append(f"page sets differ (A-only {len(only_a)}, B-only {len(only_b)})")
    unexpected = sorted(set(got) - set(want))
    missing = sorted(set(want) - set(got))
    if unexpected:
        problems.append(f"unexpected differences on {', '.join(unexpected)}")
    if missing:
        problems.append(f"expected differences missing on {', '.join(missing)}")
    if problems:
        print("RESULT fail " + "; ".join(problems))
        return 1
    print(f"RESULT ok {total} pages, differences exactly on {', '.join(got)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
