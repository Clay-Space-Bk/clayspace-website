# WBS — Admin control over the Clay Space website

All estimates are in **hours**. Points are the rubric in [EVAL](EVAL.md).
Live tracker: the Google Sheet *Clay Space admin — path to 72* (status, owners,
reviewed points). This file is the plan; the sheet is the day-to-day status.

Score: **20** (Dec 16) → **64** reviewed (Dec 17) → **73.5** (review 3) → **83.5** (review 4, Dec 17: 73.5 on Steps 1–2 + 10 on Step 3). Plan: **80** (Steps 1–2) → **100** (Step 3, §5).

## 0. Done — phases 1 and 2 (reviewed Dec 17, 64 / 100)

| ID | Item | Pts | Reviewed | Where |
|---|---|---|---|---|
| S1 | Gate `/admin/*` only after launch (`SITE_PUBLIC=1`) | 3 | 3 | website `named-admin-logins` |
| W1 | Build-time content loader with fallback | 3 | 3 | website |
| W2 | Classes, events, team from snapshot | 2 | 2 | website |
| W3 | Nav and page text from snapshot | 1 | 1 | website |
| W4 | Design release opens a PR | 2 | 2 | website |
| D1 | Content tables, draft / published | 5 | 5 | Studio ONE #9 |
| D2 | Versions and restore | 3 | 3 | #9 |
| D3 | Audit log incl. role grants | 3 | 3 | #9, #12 |
| D4 | Named logins and roles (staff auth, owners, 4 website accounts) | 9 | 8 | #10, #12, website |
| D5 | Publish: validate, Blob, hook, rollback | 4 | 3.5 | #9, #12 |
| U1 | Edit forms that reach the site | 6 | 5 | #11, website |
| U2 | Image upload, visible alt that reaches visitors | 4 | 3.5 | #11, #12, website |
| U3 | Nav reorder | 1 | 1 | #11, #12 |
| U4 | Preview before publish | 3 | 1 | #11 |
| S3 | Branch protection | 3 | 0 | Chris |
| | **Total** | **52** | **44** | |

## 1. Chris's setup (blocks live use and part of Step 1)

| ID | Task | Hours | Depends on |
|---|---|---|---|
| C1 | Push website bundle `named-admin-logins` (+ this docs branch); open PR into `main` | 0.25 | — |
| C2 | Review and merge Studio ONE stack #9 → #10, #11 → `s1-integrated` → #12 | 2 | — |
| C3 | Branch protection rulesets on website, Studio ONE, tokens (**S3, +3 pts**) | 0.5 | — |
| C4 | Run migrations + `studio-one-setup-cmangun.sql`; `STUDIO_OWNER_EMAILS`; `staff:set-password` | 0.5 | C2 |
| C5 | `npm run website:import` from `npm run content:fallback` output | 0.25 | C4 |
| C6 | Vercel Blob store + deploy hook (P1); put tokens in Studio ONE `.env.local` | 0.5 | — |
| C7 | GitHub fine-grained token for release PRs (P2) | 0.25 | — |
| C8 | Four website accounts: `admin:hash-password` ×4, `ADMIN_USERS`, `ADMIN_SESSION_SECRET`; remove `ADMIN_PASSWORD` | 0.5 | C1 |
| | **Subtotal** | **4.75** | |

## 2. Step 1 — to 72 (+8)

| ID | Task | Pts | Hours | Owner | Depends on | Done when |
|---|---|---|---|---|---|---|
| N1 | Branch protection (= C3) | 3 | 0.5 | Chris | — | `protected:true` / rulesets on all three `main` |
| N2 | Rendered preview: preview snapshot to Blob path, preview deploy hook, URL in Publish screen | 2 | 10 | Agents | C6 | Staff open a Vercel preview showing their drafts on real pages; live site untouched |
| N3 | Two-person design release: `github=` per account, per-account permissions, CODEOWNERS, approver ≠ requester check | 1 | 5 | Agents + Chris (CODEOWNERS) | C3, C7 | A release PR requested by X can't be approved by X |

**N3 status (Dec 17, branch `two-person-release`, not pushed):** agent side
done. `ADMIN_USERS` entries take `;github=<login>;perms=design+release`
(default `design`; `super-admin` all; shared login `design` only), enforced in
`src/proxy.ts` (403s) and `src/lib/design/release.ts` (needs `github=`); release
PRs record `meta.release.requestedByGithub`. The clayspace-tokens check
(`release-approval`: an APPROVED review on the head commit from someone other
than the requester, the PR author or a bot), `CODEOWNERS` and install steps are
in `documents/admin-control/tokens-repo/`, tested by
`tests/release-approval.test.ts`. Also fixed: `next=` open redirect, login
Origin/Sec-Fetch-Site check, failed sign-in log line. **Open — Chris
(≈1 h):** add `github=`/`perms=` to `ADMIN_USERS`; a separate release account
for `GITHUB_TOKEN`; install the tokens-repo files, the release-approval
GitHub App and environment, and the two rulesets (`main`, `release/*`) — needs
GitHub Team for rulesets and environments on a private repo (C3). Hardened
after review 3: the required status comes only from the App, posted by a
default-branch-only workflow (§3, "Review 3 fixes"). The point counts once step 7 of that
README passes on GitHub.
| N4 | ~25 editable text slots across main pages; class body readable without hover | 1 | 6 | Agents | — | Each slot round-trips Studio ONE → site; keyboard/touch shows class body |
| | *Status (Dec 17, branch `copy-seo-failloud`): site side done — 29 slots on 12 pages in `src/lib/content/slots.ts`, `npm run content:slots` catalog; class body opens on focus, touch and a Details toggle. Studio ONE still has to offer the catalog.* | | | | | |
| N5 | Fail loud: build fails on bad/unreachable snapshot when URL set; `content-snapshot` meta; Studio ONE shows live snapshot id | 0.5 | 3 | Agents | — | Broken snapshot → red Vercel build; Studio ONE shows which snapshot is live |
| | *Status (Dec 17, `copy-seo-failloud`): site side done — URL builds fail on any bad/preview snapshot (`CONTENT_ALLOW_FALLBACK=1` override); `content-snapshot` meta + `/content-snapshot.json`. Studio ONE read-back not done.* | | | | | |
| N6 | Live Blob upload + one real publish | 0.5 | 2 | Chris + agent | C2, C6 | Image served from Blob; site rebuilt from Blob snapshot |
| | **Subtotal** | **8** | **26.5** | | | |

## 3. Step 2 — to 80 (+8, new rubric rows)

| ID | Task | Pts | Hours | Depends on | Done when |
|---|---|---|---|---|---|
| X1 | Page sections: contract v1.2 `sections`; Studio ONE editor; site honours order/visibility | 3 | 16 | Step 1 | Hiding/reordering a section on 3 pages works end to end; no-snapshot export unchanged |
| X2 | Scheduled publishing: `publishAt`, early publish hidden-until, daily Vercel cron rebuild | 2 | 6 | N5 | An item scheduled for tomorrow appears after the next daily build, not before |
| X3 | SEO panel: per-page title/description/image with length checks | 1 | 5 | X1 | Values appear in page `<head>`; limits enforced |
| | *Status (Dec 17, `copy-seo-failloud`): site side done — `pages[].seo` → title, description, og/twitter image + alt on 12 pages, in the slot catalog. Studio ONE panel not done.* | | | | |
| X4 | Writing help: draft-only suggestions, audited `assist` | 1 | 6 | — | Suggestion saved as draft; can't publish; audit row present |
| X5 | Optional two-person content publish | 1 | 3 | staff accounts exist | With the setting on, a sole editor can't publish own change |
| | **Subtotal** | **8** | **36** | | |

**Status (Dec 17, 2026, branch `sections-scheduling`, website side only):**

- **X1 — website side done.** Catalog of 41 section keys on 6 pages
  (`/`, `/classes`, `/about`, `/membership`, `/events`, `/cafe`) in
  `src/lib/content/sections.ts`; `npm run content:sections` prints it for
  Studio ONE. Order/hide honoured; unknown keys ignored; 7 locked sections
  (each page's hero/H1, `/classes` `book`). Verified with a v1.2 fixture
  build: reorder and hide on all 6 pages, nav-rail canary passes. No-snapshot
  export: 692 of 701 exported HTML/flight files byte-identical (build id and
  chunk names normalised); `/`, `/membership`, `/cafe` (9 files) identical in
  DOM and in flight data up to RSC row renumbering, because their page
  component now awaits the snapshot. **Open:** the Studio ONE editor for
  sections (the other half of X1's 16 h).
- **X2 — website side done.** `visibleFrom` hides classes, events and team
  until the build passes it. Daily rebuild is a GitHub Actions schedule
  (00:17 America/New_York, DST-safe) POSTing a Vercel deploy hook — chosen
  over a Vercel Cron endpoint, reasons in `docs/ARCHITECTURE.md` §6.
  **Open:** Chris creates the deploy hook and the `VERCEL_DEPLOY_HOOK_URL`
  repo secret (setup steps in §6), merges to `main`, runs it once by hand;
  Studio ONE writes `visibleFrom` (the WBS's `publishAt`) on publish.

**Merged state (Dec 17, 2026, website branch `admin-80`, not pushed).**
`two-person-release`, `sections-scheduling` and `copy-seo-failloud` are merged
on top of `admin-control-docs`; the per-branch notes above describe what each
brought. Together:

- **Sections, slots and SEO apply on the same pages.** ProgramMain pages run
  `programCopyFrom` before `programSectionsFrom`, so a section slot finds its
  section by catalog key (`CopySlot.sectionKey`: `/classes` `private`,
  `/events` `host`, `/membership` `apply`) and follows it through a reorder;
  `/clay-camp` and `/after-school-program` (no section catalog) keep the
  heading lookup. A hidden section takes its slots with it.
- **Nav follows hidden sections (X1).** Sub-menu links into a hidden section
  (`/about#story,#team,#amenities,#services,#faq`, `/cafe#coffee,#tea,#bites`)
  are dropped; a CTA keeps its page without the fragment; a branch whose
  sub-menu empties becomes a plain link (`hiddenAnchors` → `resolveNav`).
- **N5 readback reachable before launch.** GET/HEAD of exactly
  `/content-snapshot.json` passes the admin gate in both modes (shape in
  `docs/API.md`); path tricks stay gated (unit tests + a live `next start` probe).
- **Catalogs for Studio ONE** are committed, generated, in
  `documents/admin-control/catalogs/` (41 section keys with anchors; 29 copy
  slots, 12 SEO pages). CI fails if they drift.
- `/about`'s built-in SEO description shortened to 158 characters so every
  built-in fits the contract's 160.
- **Verified:** full CI sequence (incl. `check:slots`, catalogs current, a
  combined v1.2 fixture build asserting sections + slots + SEO + visibleFrom
  + nav + readback together — `eval/check_combined.py`); `VERCEL=1` build;
  fail-loud build exits 1 on an unreachable URL; no-snapshot export vs
  `admin-control-docs`: identical visible text, intended markup differences
  only (content-snapshot meta, `/content-snapshot.json`, class Details
  toggle, `/about` description); nav-rail canary on `/`, `/classes/`,
  `/about/`, `/membership/`, `/cafe/`, `/team/` (built-in and combined
  fixture); `eval/run-e2e.sh` 37/37 against Studio ONE `website-review-fixes`
  (s1-fix) and `website-80` (now with migration v1.2).
- **Studio ONE halves exist** in Studio ONE PR #17 (branch `website-80`,
  head `240166f`): sections editor, slot/SEO panel, live readback, `visibleFrom`
  on publish, rendered preview (private preview store), writing help,
  two-person publish on the latest edit. The harness exercises them
  (E2E-38 … 60, 62).
- **Still open (Dec 17, after review 3):** Chris's setup — deploy-hook secret
  for the daily rebuild; the preview environment (branch `preview`:
  `CONTENT_SNAPSHOT_URL`, `CONTENT_SNAPSHOT_TOKEN`, `CONTENT_ALLOW_PREVIEW=1`)
  and preview deploy hook; `ADMIN_USERS` `github=`/`perms=`; the tokens-repo
  install (GitHub App, `release-approval` environment, two rulesets —
  `documents/admin-control/tokens-repo/README.md`); branch protection; one
  real Blob publish (N6). Legacy signpost pages (`/our-story`, `/amenities`, …)
  still point at their fragment; with that section hidden they land at the
  top of `/about`.

### Review 3 fixes (Dec 17, website `admin-80`)

| Defect (review 3) | Fix | Evidence |
|---|---|---|
| tokens-repo two-person check swappable by the PR (medium) | Evaluator runs only from the default branch (`pull_request_target`, `workflow_run`, `schedule`) and posts the commit status `release-approval` with a GitHub App whose key is in a `main`-only environment; ruleset pins the App as the status source; review listener has no permissions; requesters read from every commit; pushers excluded; force-pushed PRs fail; `release/*` ruleset (no force-push or deletion, pushes by the release bot only) | `tests/release-approval.test.ts` (45 tests); `tokens-repo/README.md` |
| Origin check behind a proxy / 127.0.0.1 vs localhost (low) | `src/lib/origin.ts`: URL origin, browser Host, `X-Forwarded-Host` only with `VERCEL=1`, `ADMIN_ALLOWED_ORIGINS`; never cross-site | `tests/origin.test.ts` |
| Vercel project `framework: null` (question) | Not a defect: `vercel.json` pins `nextjs` and overrides it; production build log shows the Next builder and the proxy; `/admin/` answers with the sign-in page | `tests/vercel-config.test.ts`; docs/DEPLOYING.md |
| Harness: E2E-24 scanned one snapshot; no changed-nav-order check; no piggyback check | E2E-24 scans every snapshot file of the run; E2E-61 (all checkouts) and E2E-62 (v1.2) appended — totals 38 and 62 | `eval/run-e2e.sh`, `eval/seed-nav.mts`, `eval/seed-v12.mts`, `eval/checks.md` |
| Stale docs | EVAL §3, SPEC §2–§6, this WBS, PRD status, link counts in CLAUDE.md / SITEMAP / docs/WBS | — |
| Preview needs a private store (from Studio ONE `240166f`) | `CONTENT_SNAPSHOT_TOKEN`: Bearer to the snapshot origin only, https only, never logged | `tests/content/private-token.test.ts` |

## 4. Verification after each step

| ID | Task | Hours |
|---|---|---|
| V1 | Run `eval/run-e2e.sh`; update the sheet | 0.5 |
| V2 | Independent reviewer re-scores against [EVAL](EVAL.md) | 3 |

## 5. Path to 100 (agreed Dec 17)

From the reviewed 73.5. Part 1 is what the current rubric still withholds;
Part 2 is the Step 3 rubric (EVAL §2, rows Y1–Y17). Live status is the sheet
tab "Path to 100".

### Part 1 — 73.5 → 80 (+6.5)

| # | Task | Pts | Hours | Owner | Rubric |
|---|---|---|---|---|---|
| 1 | Push `admin-80`, open PR into `main` | — | 0.25 | Chris | — |
| 2 | Review and merge Studio ONE #9 → #10/#11 → #12 → #17 | — | 2 | Chris | — |
| 3 | Merge the website PR into `main` | — | 0.25 | Chris | — |
| 4 | Ruleset on clayspace-website | 1 | 0.25 | Chris | S3 |
| 5 | Ruleset on clayspace-studio-one | 1 | 0.25 | Chris | S3 |
| 6 | Ruleset on clayspace-tokens | 1 | 0.25 | Chris | S3 |
| 7 | Release bot account + `GITHUB_TOKEN` | — | 0.5 | Chris | D4 |
| 8 | Tokens repo: GitHub App + `main`-only environment | — | 0.5 | Chris | D4 |
| 9 | Tokens repo: workflows, CODEOWNERS, `release-pushers`, rulesets | — | 0.75 | Chris | D4 |
| 10 | `ADMIN_USERS` `github=`/`perms=`; tokens README step 7 | 1 | 0.5 | Chris | D4 |
| 11 | Public Blob store; `WEBSITE_BLOB_TOKEN` | — | 0.25 | Chris | D5/U2 |
| 12 | Publish deploy hook; production `CONTENT_SNAPSHOT_URL` | — | 0.25 | Chris | D5 |
| 13 | Migrations, setup SQL, passwords, import content | — | 0.75 | Chris | — |
| 14 | One real upload and publish, checked live | 1 | 0.5 | Chris + Claude | D5, U2 |
| 15 | Private preview store, preview hook, `preview` branch, 3 env vars | — | 0.75 | Chris | U4 |
| 16 | One real preview, confirmed private | 1 | 0.5 | Chris + Claude | U4 |
| 17 | `VERCEL_DEPLOY_HOOK_URL` secret; run daily rebuild once | 0.5 | 0.25 | Chris | X2 |
| 18 | Independent review 4 | — | 3 | Agents | all |
| | **Part 1** | **6.5** | **11.75** | | |

### Part 2 — 80 → 100 (+20)

Status as of Dec 18, from independent review 4 (Dec 17: Step 3 scored
**10 / 20**, overall 83.5) plus the review-4 fixes on website `web-fix-90`.
*Built* = code, tests and docs on a branch (Studio ONE `website-90`, website
`admin-90` / `web-fix-90`), not merged or live. Review 4's points in brackets.

| # | Task | Pts | Hours | Owner | Rubric | Status |
|---|---|---|---|---|---|---|
| 19 | Launch on clayspacebk.com, `SITE_PUBLIC=1`, retire shared password | 2 | 2 | Chris + agents | Y1 | **Open** — needs DNS and Vercel env [0] |
| 20 | Studio ONE backups + tested restore | 1 | 4 | Agents | Y2 | **Built** — backup → restore-test drill tested (`ops.test.ts`), RUNBOOK-ops §1. Left: schedule it nightly, off the machine (Chris) [0.5] |
| 21 | Playwright tests of Studio ONE screens in CI | 2 | 10 | Agents | Y3 | **Built** — 34 tests (create, edit, upload, footer, approve + publish, broken link, rollback, restore, access), `ui-tests` job on the PR. Left: drive "Preview on site" [1.5] |
| 22 | Accessibility audit + fixes (WCAG AA) | 1 | 6 | Agents | Y4 | **Done** — axe on every screen and dialog, keyboard-only edit → approve → publish; `ACCESSIBILITY.md` [1] |
| 23 | Approve button for two-person publish | 1 | 4 | Agents | Y5 | **Done** — unit + UI tests; harness E2E-63 end to end [1] |
| 24 | Staff accounts; hand over roles | 1 | 1 | Chris | Y6 | **Open** — live [0] |
| 25 | Staff guide + 30-minute training | 1 | 5 | Agents + Chris | Y7 | **In progress** — guide drafted outside the repos; no staff change made yet [0.5] |
| 26 | One-click publish rollback | 1 | 5 | Agents | Y8 | **Done** — tests incl. deploy hook and undo; harness E2E-64 [1] |
| 27 | Media library: replace, where-used, unused, strip EXIF | 1 | 6 | Agents | Y9 | **Done** [1]. Review-4 D2 (media registered by URL from any host bypasses the pipeline) open in Studio ONE |
| 28 | Events from Sawyer | 2 | 10 | Agents | Y10 | **Blocked** — Sawyer API docs [0] |
| 29 | Classes from Sawyer | 1 | 8 | Agents | Y11 | **Blocked** — as 28 [0] |
| 30 | Vercel firewall rate limit on sign-in | — | 0.5 | Chris | — | **Open** |
| 31 | Deploy and stale-site alerts | 1 | 4 | Agents | Y12 | **Built** — forced failures alert (mocked). Left: `ALERT_WEBHOOK_URL`, schedule `check-live` (Chris) [0.5] |
| 32 | Pre-publish link check | 1 | 4 | Agents | Y13 | **Partly** — dead internal links block publish (harness E2E-67), owner override audited. Left (review-4 D3): booking/ticket links only warn; image URLs not checked [0.5] |
| 33 | Responsive image sizes on upload | 1 | 6 | Agents | Y14 | **Built** — upload variants → snapshot → `srcset` (harness E2E-66); the home page's own images responsive and lazy, image weight measured before/after (EVAL §3, Dec 18: 2.56 → 0.83 MB phone, 2.85 → 1.10 MB desktop) [0.5 before the home-page work] |
| 34 | Footer and secondary nav editable | 1 | 5 | Agents | Y15 | **Done** — contract v1.3 both sides; harness E2E-65 [1] |
| 35 | Audit log export + retention | 1 | 2 | Agents | Y17 | **Done** — harness E2E-68 (owner CSV, editor 403). Retention runs by hand; review-4 D5 (GUC) open [1] |
| 36 | Cross-repo CI runs the eval | 1 | 6 | Agents | Y16 | **Built, not live** — see below [0] |
| | **Part 2** | **20** | **88.5** | | | |

**Task 36 status (Dec 18).** Built: `.github/workflows/e2e.yml` in both
repos runs `eval/run-e2e.sh` on every PR and push to `main` (Postgres service
container, both repos side by side, no secrets on the Studio ONE side); the
harness takes `--s1/--web/--db/--out` and has no absolute paths
([eval/README.md](eval/README.md), "CI"). Review-4 D1 fixed on the website
side: a missing `STUDIO_ONE_READ_TOKEN` (except on a fork PR) or a Studio ONE
ref without the website module now **fails** the job instead of passing with
a notice. Studio ONE's own `e2e.yml` still skips with a warning when the
website ref lacks the harness — the same change is needed there. Left for
Chris, 0.5 h: (a) website repo secret **`STUDIO_ONE_READ_TOKEN`** —
fine-grained token, only `cmangun/clayspace-studio-one`, Contents: Read-only;
(b) until tasks 2–3 land, repository variables `WEBSITE_REF` (Studio ONE) and
`STUDIO_ONE_REF=website-90` (website), deleted after the merges — without
them the website job now fails, by design; (c) push this branch (it can't be
pushed from the agents' sandbox); (d) add the `e2e` check to the rulesets in
tasks 4–5 so it gates merges (Y16 "must pass").

Blockers: Part 1 is almost all Chris's accounts. Tasks 28–29 need Sawyer's
API documentation (the client's endpoints are still placeholders). Tasks
19 and 24 need DNS access and the staff's emails.

## Totals

| Block | Hours |
|---|---|
| Chris setup (C1–C8) | 4.75 |
| Step 1 agent work (N2–N6) | 26 |
| Step 2 agent work (X1–X5) | 36 |
| Verification (×2) | 7 |
| **All, to 80 (original plan)** | **≈ 74** |
| Path to 100, Part 1 (§5) | 11.75 |
| Path to 100, Part 2 (§5) | 88.5 |

Critical path to 72: C3 (0.5 h) + C6 → N2 (10 h) → V2. N3–N5 run in parallel.
