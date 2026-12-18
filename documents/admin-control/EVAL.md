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

### Step 3 rows (20 points, 80 → 100, added Dec 17)

Agreed with Chris on Dec 17. WBS §5 and the sheet tab "Path to 100" carry the
tasks, hours and owners. *Live* rows need real accounts or real staff.

| Row | Pts | Full credit requires |
|---|---|---|
| Y1 Launch | 2 | *Live:* `SITE_PUBLIC=1` on clayspacebk.com; every public page 200 on the real domain; `/admin/*` still gated; `ADMIN_PASSWORD` removed |
| Y2 Backups | 1 | Nightly Studio ONE database backup off the machine; a restore drill into a scratch database passes and is documented |
| Y3 Browser tests | 2 | Playwright drives create, edit, upload, preview, publish, restore and access in Studio ONE; runs in CI on every PR |
| Y4 Accessibility | 1 | Studio ONE website screens pass axe with no serious issues; the whole edit-and-publish flow works by keyboard alone |
| Y5 Approve button | 1 | A reviewer can approve a changed item without editing it; approval is audited and satisfies two-person publish; approver ≠ last editor enforced |
| Y6 Staff accounts | 1 | *Live:* Janine, Olive, Gabrielle and Raphael sign in with their own accounts and roles; Chris's temporary extra roles removed |
| Y7 Guide and training | 1 | Staff guide published; each staff member has made and published (or had approved) one real change |
| Y8 Roll back a publish | 1 | One action restores the previous published snapshot, audited, and triggers a rebuild; tested end to end |
| Y9 Media library | 1 | Replace an image everywhere, see where it's used, remove unused ones (blocked while used), strip EXIF location on upload |
| Y10 Events from Sawyer | 2 | Sawyer events sync into Studio ONE as drafts and reach the site; no double entry; sync failures visible. Depends on Sawyer's API |
| Y11 Classes from Sawyer | 1 | Same for class listings, keeping booking links in step. Depends on Sawyer's API |
| Y12 Alerts | 1 | A failed deploy, or the live site behind the latest publish for over 30 minutes, notifies Chris; tested by forcing each |
| Y13 Link check | 1 | Publish checks booking, ticket and image links and blocks broken ones with an item-level error |
| Y14 Image sizes | 1 | Uploads produce responsive sizes; the site serves them with `srcset`; total image weight on the home page drops measurably (evidence: E2E-66; home page measured in §3, "Review 4 fixes") |
| Y15 Footer and secondary nav | 1 | Footer and secondary links editable through an additive contract change, validated both sides; no-snapshot export unchanged |
| Y16 Cross-repo CI | 1 | Every PR in either repo runs the end-to-end eval against the other repo's main and must pass |
| Y17 Audit export and retention | 1 | Owners export the audit log as CSV for a date range; a documented retention rule is enforced without breaking append-only history |

Score = 20 + sum of awarded points (maximum 100). If Sawyer's API can't
support Y10/Y11, replace those 3 points with rows agreed in writing first.

## 3. Results so far

| Date | Reviewer | Score | Main gaps |
|---|---|---|---|
| Dec 16 | Chris + Claude (estimate) | 20 | Baseline |
| Dec 17 | Independent review 1 | **61** | Studio ONE UUID nav ids broke the site nav; preview-only images publishable; alt/photos/bios never rendered; designer role unused; no branch protection |
| Dec 17 | Independent review 2 | **64** | No branch protection (−3); no rendered preview (−2); release PR authored by bot token, accounts all equal (−1); 6 text slots, hover-only class body (−1); silent fallback (−0.5); Blob untested live (−0.5) |
| Dec 17 | `eval/run-e2e.sh` (37 checks, Studio ONE `website-review-fixes` + website `admin-control-docs`) | **37 / 37 pass** | Harness checks rows S1, W1–W4, D1–D5, U1–U4 end to end; it does not change the score by itself |
| Dec 17 | `eval/run-e2e.sh` on website `admin-80` (N3, N4, N5, X1, X2, X3 merged), Studio ONE `website-review-fixes` and `website-80` | **37 / 37 pass** on each | Harness now applies Studio ONE's `website_v1_2` migration when present and checks the N5 readback (meta + `/content-snapshot.json`) in E2E-25/26; `eval/check_combined.py` asserts sections + slots + SEO + visibleFrom + nav on one fixture build. Score unchanged until review |
| Dec 17 | `eval/run-e2e.sh` on website `admin-80`, extended to 60 checks | **60 / 60** with Studio ONE `website-80` (52 s warm, 72 s cold); **37 / 37** with `website-review-fixes` (v1.2 checks skipped) | New E2E-38 … 60 drive Studio ONE's own store / publish / preview / settings / assist / live functions and check the built site: sections (X1), scheduling incl. DST (X2), SEO in `<head>` (X3), writing help with the model mocked (X4), two-person publish (X5), slot `maxLength` (N4), dry-run preview + `CONTENT_ALLOW_PREVIEW` (N2/U4), fail-loud + emergency fallback over a local HTTP server and live readback match / builtin / behind (N5/D5). No product defect found. Still manual: real Blob, real deploy and preview hooks, GitHub PRs, browser UI, branch protection. Score unchanged until review |
| Dec 17 | Independent review 3 | **73.5** | See "Review 3" below |
| Dec 17 | `eval/run-e2e.sh` on website `admin-80` after the review 3 fixes (E2E-24 scans every snapshot; E2E-61 nav order reaches the site; E2E-62 no piggybacking) | **62 / 62** with Studio ONE PR #17 head `240166f` (`s1-80`, 60 s); **38 / 38** with `website-review-fixes` (`s1-fix`, 28 s) | Negative control: the same Studio ONE with its two-person rule reverted to "sole editor" scores 61 / 62 — only E2E-62 fails ("piggyback publish was accepted"). Score unchanged until review |

| Dec 17 | Independent review 4 (website `admin-90`, Studio ONE `website-90` @ `2c8b50a`) | **83.5** (73.5 + 10.0 on Step 3) | Steps 1–2 unchanged (Chris's accounts). Step 3 withheld: live rows Y1/Y6/Y7; Y10/Y11 blocked on Sawyer; Y16 `e2e` "green" was a skip (D1); Y14 home page not measured; Y13 booking/ticket links only warn (D3); harness had no Step 3 checks (D11). Report: `review4.md` (outside the repo) |
| Dec 18 | Review-4 fixes on website `web-fix-90` (Y14, D11, D1/Y16) | **EVAL 68 / 68** with Studio ONE `website-90` (`s1-90`, 125 s); **62 / 62** with `website-80` (`s1-80`, 110 s; E2E-63 … 68 skipped) | E2E-63 … 68 check approve, rollback, footer, image variants → `srcset`, dead-link block and audit export end to end. Home-page image weight measured (below). `e2e.yml` fails instead of skipping. Score unchanged until review |

### Review 4 fixes (Dec 18, website `web-fix-90`)

**Y14 — home-page image weight.** Measured with
`scripts/images/measure-page-weight.py` on `npm run build` output, served
locally in headless Chromium (every non-local request aborted), image
responses only, device pixel ratio 1:

| `/` at | Before: on load | Before: scrolled to the end | After: on load | After: scrolled to the end | Change (scrolled) |
|---|---|---|---|---|---|
| 390 × 844 (phone) | 1,951,148 B (19 images) | 2,563,282 B (25) | 706,883 B (19) | 834,330 B (25) | **−67 %** |
| 1440 × 900 (desktop) | 2,064,189 B (20) | 2,851,349 B (28) | 913,460 B (20) | 1,101,004 B (29) | **−61 %** |

What changed: resized copies of the 11 photos `/` uses (`npm run
images:responsive`, committed), `srcset` + `sizes` on every home `<img>`
except the SVG-masked class cards, a media-query `image-set()` for the hero
background, and the wheel-room photo lazy instead of `priority`. The two
2400px studio photos were 1.39 MB of the phone's 2.56 MB. Screenshots of each
image section, before vs after, at both widths
(`scripts/images/compare-shots.py`): same element sizes everywhere, mean pixel
difference 0–2.6 of 255 (resampling only). Limits, honestly: at device pixel
ratio 3 the phone saves 23 % (2.56 → 1.98 MB) and the desktop is flat
(2.85 → 2.87 MB: the browser picks the originals, and the hero's 2x original
is the same file as before); "on load" barely drops in image *count* because
Chrome's lazy-load margin is larger than the hero; the four class-card photos
(~380 KB) are SVG `<image>`s, which can't take `srcset`. The desktop's 29th
image: `product-02` now arrives as two copies (160w for the 54px avatar, 480w
for a workshop tile, 28 KB together) where one 113 KB original served both.

**D11 — Step 3 in the harness.** E2E-63 approve (second approver, own approval
refused, publish then succeeds), E2E-64 rollback (new `publishes` row,
`rollback_of`, first snapshot restored, published copies re-pointed, drafts
untouched, editor refused), E2E-65 footer (published, then rendered by a site
build from that snapshot on `/`, `/classes`, `/about`), E2E-66 image variants
(Studio ONE's real upload pipeline with Blob mocked → snapshot → `srcset` on
`/team`), E2E-67 a dead internal link blocks publish, E2E-68 audit export
(owner CSV, editor 403). Each runs only where the Studio ONE checkout has the
feature; [eval/checks.md](eval/checks.md).

**D1 / Y16 — a skipped `e2e` no longer passes** (website side).
`.github/workflows/e2e.yml` fails with an error when `STUDIO_ONE_READ_TOKEN`
is missing (unless the pull request is from a fork, which still skips with a
notice) or when the Studio ONE ref has no website module. `actionlint` clean.
Studio ONE's workflow still needs the same change, and Y16 needs the token,
the ref variable and the rulesets (WBS §5, task 36).

### Review 3 (Dec 17) — 73.5

Reviewer's per-row scores (website `admin-80` before `dbc3575`, Studio ONE
`website-80` before `240166f`). 53.5 of 60 rubric points; the 6.5 withheld
all need Chris's accounts.

| Row | Awarded / available | Reviewer's evidence or reason |
|---|---|---|
| S1 | 3 / 3 | Live `VERCEL=1 next start`, `SITE_PUBLIC=1`: every `/admin` variant gated; endpoints 401 / 405 |
| S3 | 0 / 3 | `gh api`: website and Studio ONE `main` unprotected, no rulesets |
| W1 | 3 / 3 | Export vs `main`: same visible text; only intended markup differences |
| W2 | 2 / 2 | E2E-33…37 |
| W3 | 1 / 1 | E2E-06, 22, 28…32 |
| W4 | 2 / 2 | `release.test`; live 403 for design-only, 503 without token |
| D1 | 5 / 5 | `test:website` 148/148 |
| D2 | 3 / 3 | E2E-17/18 |
| D3 | 3 / 3 | E2E-05/07/08/12/17/21 |
| D4 | 8 / 9 | −1: requester-can't-approve not enforced until the tokens-repo files pass on GitHub (WBS N3) |
| D5 | 3.5 / 4 | −0.5: live Blob + deploy hook unverified |
| U1 | 6 / 6 | 29 slots on 12 pages; every contract field rendered and editable |
| U2 | 3.5 / 4 | −0.5: live Blob upload unverified |
| U3 | 1 / 1 | One-transaction reorder; nav-order unit test |
| U4 | 2 / 3 | −1: no real preview deployment (*live*) |
| X1 | 3 / 3 | E2E-38/39/49/50 |
| X2 | 1.5 / 2 | −0.5: daily rebuild not operational until merged to `main` with the hook secret |
| X3 | 1 / 1 | E2E-41/52 |
| X4 | 1 / 1 | E2E-43/44; mutation run caught a write |
| X5 | 1 / 1 | E2E-46/47 (piggyback since fixed, E2E-62) |

Mutation audit: four deliberate product breakages (assist writes the draft;
preview writes the live snapshot; two-person check disabled; `isVisible`
always true) were each caught by the intended check.

Smallest path to 80 (+6.5): branch protection on all three repos (+3);
tokens-repo install with `github=`/`perms=` and the README step 7 test (+1);
Blob store + live deploy hook, one real upload and publish (+1); preview hook +
`preview` branch, one real preview (+1); merge to `main` and run the daily
rebuild once (+0.5).

| Defect (review 3) | Severity | Status |
|---|---|---|
| tokens-repo two-person check can be swapped by the PR itself (a `pull_request_review` run uses the PR's workflow copy; `release/*` could be force-pushed to rewrite the first commit's `requestedByGithub`) | medium | **Fixed on `admin-80`**, install pending (Chris): App-sourced commit status from a default-branch-only workflow, `main`-only environment for the App key, requester from every commit, pushers excluded, force-push fails closed, `release/*` ruleset. `tokens-repo/README.md`; `tests/release-approval.test.ts` |
| Studio ONE preview readable by anyone with the Blob URL | medium | **Fixed in Studio ONE `240166f`** (private preview store); website reads it with `CONTENT_SNAPSHOT_TOKEN` (`tests/content/private-token.test.ts`) |
| Two-person publish: an approver could edit after an editor's save and publish alone ("piggyback") | medium | **Fixed in Studio ONE `240166f`** (latest edit must be someone else's); harness E2E-62 passes on `240166f`, fails on the old rule |
| Sign-in / release Origin check uses `req.nextUrl.origin` (proxy, 127.0.0.1 vs localhost) | low | **Fixed** — `src/lib/origin.ts`, `tests/origin.test.ts` |
| Vercel project reports `framework: null` — does the proxy run? | question | **Not a defect** — `vercel.json` pins `nextjs` (overrides the project setting); production build shows the Next builder and "Proxy (Middleware)"; `/admin/` answers with the sign-in page. docs/DEPLOYING.md, `tests/vercel-config.test.ts` |
| Harness: E2E-24 scanned only the first snapshot; no check that a changed nav order reaches the site; no piggyback check | low | **Fixed** — E2E-24 scans every snapshot file; E2E-61, E2E-62 appended |
| Stale docs (this list, SPEC contract version and fail-loud, WBS "still open", PRD status, "82 links across 41 pages") | low | **Fixed** |

Earlier defects, current status: no branch protection (high) — **open**,
Chris is turning it on; requester can approve own release (medium) —
**fixed in code** (N3), enforced once the tokens-repo files and rulesets are
installed; silent fallback (medium) — **fixed** (N5, fail loud); no rendered
preview (medium) — **built** (N2), live preview deploy not yet set up; open
redirect via `next=/\host` (low) — **fixed** (`src/lib/safe-next.ts`); website
sign-in Origin check and failure logging (low) — **fixed** (rate limit: a
~1 s delay per failed named sign-in; no lockout, no storage on Vercel);
Studio ONE lockout triggerable on the LAN (low) — **by design**;
restored-but-identical items show "changed" (low) — open; "82 links across 41
pages" (low) — **fixed** (re-counted Dec 17: 49 internal hrefs across 118
HTML files, all resolve except the proxy-only `/admin-logout/`).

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
   live readback and two-person publish (62 checks; 38 on older checkouts),
   and with `website-90` the Step 3 features — approve, rollback, footer,
   image variants, link check, audit export (68 checks).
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
