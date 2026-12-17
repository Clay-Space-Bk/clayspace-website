# EVAL — Admin control over the Clay Space website

How the score is measured, what has been measured, and how to measure it again.

## 1. The question

> On a scale of 1–100, how much control does the admin give staff over the
> site to make edits — safely?

Baseline **20** (Dec 16, 2026): designer-mode preview only, one shared
password, all content in code. The rubric below adds up to 80 points on top.

## 2. Rubric

Each row is scored **full, partial or zero**, with evidence (file, test, command
and result). Partial credit is allowed only with a stated reason. Rows marked
*live* need Chris's accounts and can be fully credited only once they exist.

### Original checklist (52 points → 72)

| Row | Pts | Full credit requires | Evidence source |
|---|---|---|---|
| S1 Gate `/admin/*` only | 3 | With `SITE_PUBLIC=1`, public pages 200; every `/admin` variant (case, encoding, `//`, `..`, `.txt`, RSC headers) gated; design endpoints 401/405 without session | `tests/gate.test.ts`; live `next start` probe |
| S3 Branch protection | 3 | Rulesets or protection on `main` of website, Studio ONE, tokens: PR + 1 approval + CI + no force-push | `gh api …/branches/main` |
| W1 Loader with fallback | 3 | No snapshot → export identical to `main`; invalid snapshot → fallback (until N5) | `tests/content/loader.test.ts`; export compare |
| W2 Classes/events/team | 2 | Studio ONE edits render on the right pages | eval harness |
| W3 Nav + page text | 1 | Reorder, labels, copy slots render; icons and sub-menus intact | eval harness; `check:nav-icons` |
| W4 Release opens PR | 2 | Branch, commits, PR; requester from cookie only | `tests/release.test.ts` |
| D1 Draft/published tables | 5 | Separate states; generated status | Studio ONE `test:website` |
| D2 Versions + restore | 3 | Restore writes a new version; editor refused | `test:website`; harness |
| D3 Audit | 3 | One row per write incl. grants/revokes; append-only | `test:website` |
| D4 Named logins + roles | 9 | No self sign-up; hashing; lockout; deactivation; editor/approver/owner separation; four named website accounts; requester can't approve own release | `test:auth`; `tests/admin-auth.test.ts`; live probe; N3 for the last point |
| D5 Publish | 4 | Validation with item errors; preview-only images blocked; rollback; *live* Blob + hook; fails loud (N5) | `test:website`; harness; *live* |
| U1 Edit forms reach site | 6 | Every form field visibly reaches the site; enough text slots to edit main pages (N4) | harness; field-to-render audit |
| U2 Image upload + alt | 4 | Magic-byte check, size limit, visible alt ≥3, `<img alt>` on site; *live* Blob upload | `test:website`; harness; *live* |
| U3 Nav reorder | 1 | One transactional reorder; order reaches site | `test:website`; harness |
| U4 Preview | 3 | Staff see real rendered pages with drafts before publishing (N2) | *live* preview deploy |

### Step 2 rows (8 points, 72 → 80, added Dec 17)

| Row | Pts | Full credit requires |
|---|---|---|
| X1 Page sections | 3 | Reorder/show/hide sections on at least the home, classes and about pages; contract v1.2 validated both sides; no-snapshot export unchanged |
| X2 Scheduling | 2 | Future item hidden until its time, shown after the next scheduled build |
| X3 SEO panel | 1 | Title, description, sharing image per page reach `<head>`; length limits enforced |
| X4 Writing help | 1 | Suggestions saved as drafts only; audited; never publishes |
| X5 Two-person publish | 1 | Setting blocks a sole editor publishing their own change |

Score = 20 + sum of awarded points. The rubric covers 80; the last 20 points
are not yet defined.

## 3. Results so far

| Date | Reviewer | Score | Main gaps |
|---|---|---|---|
| Dec 16 | Chris + Claude (estimate) | 20 | Baseline |
| Dec 17 | Independent review 1 | **61** | Studio ONE UUID nav ids broke the site nav; preview-only images publishable; alt/photos/bios never rendered; designer role unused; no branch protection |
| Dec 17 | Independent review 2 | **64** | No branch protection (−3); no rendered preview (−2); release PR authored by bot token, accounts all equal (−1); 6 text slots, hover-only class body (−1); silent fallback (−0.5); Blob untested live (−0.5) |
| Dec 17 | `eval/run-e2e.sh` (37 checks, Studio ONE `website-review-fixes` + website `admin-control-docs`) | **37 / 37 pass** | Harness checks rows S1, W1–W4, D1–D5, U1–U4 end to end; it does not change the score by itself |
| Dec 17 | `eval/run-e2e.sh` on website `admin-80` (N3, N4, N5, X1, X2, X3 merged), Studio ONE `website-review-fixes` and `website-80` | **37 / 37 pass** on each | Harness now applies Studio ONE's `website_v1_2` migration when present and checks the N5 readback (meta + `/content-snapshot.json`) in E2E-25/26; `eval/check_combined.py` asserts sections + slots + SEO + visibleFrom + nav on one fixture build. Score unchanged until review |
| Dec 17 | `eval/run-e2e.sh` on website `admin-80`, extended to 60 checks | **60 / 60** with Studio ONE `website-80` (52 s warm, 72 s cold); **37 / 37** with `website-review-fixes` (v1.2 checks skipped) | New E2E-38 … 60 drive Studio ONE's own store / publish / preview / settings / assist / live functions and check the built site: sections (X1), scheduling incl. DST (X2), SEO in `<head>` (X3), writing help with the model mocked (X4), two-person publish (X5), slot `maxLength` (N4), dry-run preview + `CONTENT_ALLOW_PREVIEW` (N2/U4), fail-loud + emergency fallback over a local HTTP server and live readback match / builtin / behind (N5/D5). No product defect found. Still manual: real Blob, real deploy and preview hooks, GitHub PRs, browser UI, branch protection. Score unchanged until review |

Review 2 defects not yet fixed (ranked): no branch protection (high); requester
can approve own release (medium); silent fallback when snapshot is bad
(medium); no rendered preview (medium); open redirect via `next=/\host` after
sign-in (low); website sign-in has no rate limit, failure logging or Origin
check (low); Studio ONE lockout can be triggered by anyone on the LAN (low,
by design); restored-but-identical items show "changed" (low); `CLAUDE.md`
"82 links across 41 pages" is stale (low).

## 4. How to run it

Three layers, cheapest first.

1. **Unit and integration tests** (CI runs these on every PR)
   - Website: `npm test` — gate, admin auth, release, content loader, nav.
   - Studio ONE: `npm run test:website` then `npm run test:auth` against a
     database whose name ends in `_test` (CI's `db-tests` job does this).
2. **End-to-end harness** — `documents/admin-control/eval/run-e2e.sh`.
   Imports today's content into a scratch Studio ONE database, makes staff
   edits, checks the permission and safety rules, dry-run publishes, builds
   the website from the snapshot and compares it with a no-snapshot build.
   With Studio ONE `website-80` or later it also exercises sections, slots,
   SEO, scheduling, writing help (model mocked), preview, fail-loud builds,
   live readback and two-person publish (60 checks; 37 on older checkouts).
   Prints `PASS/FAIL E2E-nn …` per check and `EVAL passed/total`.
   Check list and row mapping: [eval/checks.md](eval/checks.md).
   Usage: [eval/README.md](eval/README.md).
3. **Independent review** — a reviewer who hasn't seen the authors' notes
   scores every row above with evidence, runs layers 1 and 2, probes the live
   gate, and lists defects. Required after each step before the sheet's
   "Reviewed points" column changes.

## 5. Not covered by automation

Live Vercel Blob upload and deploy hook, real GitHub PR creation, the Studio
ONE screens in a browser, Google sign-in, Vercel environment settings, and
branch protection itself. These are checked by hand in the independent review
and marked *live* above.
