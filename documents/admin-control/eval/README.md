# End-to-end eval harness — admin control over the website

One command that drives the whole content path on a throwaway database and
real website builds (two; seven with the v1.2 checks):

```
staff + roles ─► import today's site ─► edits through Studio ONE's store
   ─► role / alt / preview-only / restore checks ─► dry-run publish (approver)
   ─► website check:content ─► build ×2 (built-in, snapshot) ─► page differ
   ─► nav-icon check ×5 ─► the edits are on the pages
   ─► (v1.2) sections, slots, SEO, scheduling, writing help (model mocked),
      dry-run preview, two-person publish ─► second publish ─► build ×5
      (v1.2 snapshot; preview refused / allowed; bad snapshot refused /
      emergency fallback, both over a local HTTP server) ─► live readback
      against the served exports (match / builtin / behind)
   ─► (Step 3, per feature) approve button, rollback, footer + image
      variants published ─► build ×1 ─► footer and srcset on the pages;
      dead-link publish refused; audit export (owner CSV, editor 403)
```

**68** numbered checks (`E2E-01` … `E2E-68`) when the Studio ONE checkout has
the v1.2 work and every Step 3 feature (`website-90`); **62** with the v1.2
work only (`website-80` on: `website_v1_2.up.sql` and
`src/lib/website/{preview,live,settings,assist,catalog}.ts`); **38** against
older checkouts (`website-review-fixes`): E2E-01 … 37 and E2E-61, with
E2E-38 … 60 and 62 skipped and the harness saying so. The Step 3 checks
E2E-63 … 68 are counted one by one, each only where the checkout has its
feature (the harness prints which: `Step 3 features: …`), detected by
migration and module presence:

| Check | Feature | Needs in Studio ONE (and the website) |
|---|---|---|
| E2E-63 | Approve button (Y5) | `website_v1_4.up.sql`, `src/lib/website/approvals.ts` |
| E2E-64 | Rollback (Y8) | `website_v1_4.up.sql`, `src/lib/website/rollback.ts` |
| E2E-65 | Footer (Y15) | `website_v1_5.up.sql` (website: `src/lib/content/footer.ts`) |
| E2E-66 | Image variants (Y14) | `website_v1_3.up.sql`, `src/lib/website/images.ts` (website: `src/lib/content/media.ts`) |
| E2E-67 | Link check (Y13) | `src/lib/website/links.ts`, and the footer (the dead link is a footer link) |
| E2E-68 | Audit export (Y17) | `website_v1_4.up.sql`, `src/lib/website/auditExport.ts`, `ownerGate` in `staffGate.ts` |

(Before Dec 17, 2026 the totals were 60 and 37; E2E-61 and 62 were appended
without renumbering, and on Dec 18 E2E-63 … 68 after them.) What each proves and which checklist row it evidences is
in [checks.md](checks.md). [EVAL.md](../EVAL.md) cites them.

| File | |
|---|---|
| `run-e2e.sh` | The harness. Bash, `set -euo pipefail` |
| `seed.mts` | Studio ONE driver (E2E-08 … 22). Runs with Studio ONE's `tsx` and imports its library by absolute path from `S1_DIR`, so it lives here |
| `seed-v12.mts` | Studio ONE driver for v1.2: `edit` phase E2E-38 … 47 (sections, slots, SEO, scheduling, writing help, preview, two-person publish, second publish), `live` phase E2E-58 … 60 (live readback), `piggyback` phase E2E-62 (two-person publish: the approver's edit after an editor's save is refused) |
| `seed-step3.mts` | Studio ONE driver for Step 3 (after E2E-62, before E2E-61): footer and variant edits, E2E-63 approve, the Step 3 publish, E2E-64 rollback, E2E-67 dead link, E2E-68 audit export; writes `snapshot-step3/expected.json` for the website half of E2E-65/66 |
| `seed-nav.mts` | Studio ONE half of E2E-61 (every checkout, runs last): editor reorders the top-level nav, approver publishes, editor reorders back; the harness builds the site from that snapshot and checks the menu order |
| `check_v12.py` | The v1.2 build's pages (E2E-49 … 53): sections, nav anchors, slots, `<head>` SEO, `visibleFrom` |
| `check_combined.py` | Same kinds of assertion on the website's own `valid-v12-combined.json` fixture build (CI); not run by the harness |
| `compare_exports.py` | Page-by-page differ for two static exports (`--expect` the routes that should differ) |
| `checks.md` | Every check id, what it proves, its checklist row |

## Prerequisites

- **Postgres 16** reachable, with a role that may create and drop databases.
  Locally: `pg_ctlcluster 16 main start`.
- **Studio ONE** checkout (`cmangun/clayspace-studio-one`) with the website
  module — branch `website-review-fixes` or anything after it — and
  `npm ci` done there.
- **This website** checkout (the default `WEB_DIR` is this repo). If it has no
  `node_modules`, the harness runs `npm ci` first.
- `psql`, `python3`, Node 20+.
- **No `next dev` running in `WEB_DIR`**: the harness runs `next build`, which
  shares `.next/` with the dev server. It leaves the last successful build in
  `WEB_DIR/out` (the E2E-61 nav build, in either mode); every kept export is
  copied to `OUT_DIR`.
- A free local port on 127.0.0.1 (the v1.2 checks start `python3 -m
  http.server` on `OUT_DIR` and stop it on exit), and `curl`.
- No `CONTENT_SNAPSHOT_URL` in a `.env*` file in `WEB_DIR` (Next would load
  it; E2E-25 would then fail, correctly).

## Run

```bash
S1_DIR=~/code/clayspace-studio-one \
EVAL_DB_URL=postgresql://user:pass@localhost:5432/eval_harness_test \
documents/admin-control/eval/run-e2e.sh
```

or with arguments, which override the environment:

```bash
PGUSER=user PGPASSWORD=pass documents/admin-control/eval/run-e2e.sh \
  --s1 ../clayspace-studio-one --db postgresql://localhost:5432/eval_harness_test --out /tmp/eval-out
```

| Argument | Env | Default | |
|---|---|---|---|
| `--s1` | `S1_DIR` | `../clayspace-studio-one` (a sibling of the website checkout) | Studio ONE checkout, `npm ci` done. Missing → exit 2 |
| `--web` | `WEB_DIR` | this repo's root | website checkout |
| `--db` | `EVAL_DB_URL` | `postgresql://localhost:5432/eval_harness_test` | **must end in `_test`** — anything else is refused before any connection. The database is dropped and recreated. With no user or password in the URL, `psql` and node-postgres take them from `PGUSER` / `PGPASSWORD`. Use your own name when other runs share the server |
| `--out` | `OUT_DIR` | `./eval-out` | logs, `snapshot/snapshot.json`, `out-builtin/`, `out-snapshot/`, `compare.log`, `eval.log`; with v1.2 also `snapshot-v12/` (second publish + `preview/`), `out-v12/`, `out-preview/`, `out-fallback/`, `bad/snapshot.json`, `build-{v12,preview-refused,preview,bad,fallback}.log` |
| | `KEEP_DB=1` | unset | keep the database afterwards for inspection (default: dropped on exit) |

No path in the harness is absolute; `--help` prints the header.

Output: one line per check, then the summary line `EVAL <passed>/<total>`,
followed by `failed: E2E-nn …` when any failed. Exit 0 only if all pass; 1 if
any check failed or did not run; 2 on bad usage (no Studio ONE checkout, a
database name not ending in `_test`). Under GitHub Actions each FAIL is also an
`::error::` annotation and the result is written to the job summary.

```
PASS E2E-01 EVAL_DB_URL names a *_test database (eval_harness_test)
…
PASS E2E-27 exports differ only where content was edited: 117 pages, differences exactly on /, /about, /classes, /events, /team
…
PASS E2E-62 two-person publish: an approver who edits after an editor's save is refused 409 (…)
PASS E2E-63 approve button: … (refused first (1 item), approved by Kiln (audit v3), published …)
…
PASS E2E-66 an upload's image variants are in the published snapshot and the built page's <img> carries them as srcset + sizes (…)
PASS E2E-61 a reordered top-level nav (…) renders in that order on the built site (menu About > Membership > …)
PASS E2E-24 every snapshot the run produced (5 files: …) contains no '@' (…)
EVAL 68/68  (125s)
```

A failure reads `FAIL E2E-nn description: detail`, and the step's own log is
in `OUT_DIR` (`import*.log`, `seed.stderr`, `build-*.log`, `compare.log`,
`nav-icons-*.log`). If the harness stops early, every check it didn't reach is
printed as `FAIL … did not run` and counts against the total.

**Runtime** (measured Dec 17, 2026; the production builds are most of it):
68 checks (Dec 18, `website-90`) — about 125 s (nine `next build` runs, two
of them expected to fail); 62 checks — about 60–110 s; 38 checks (older
Studio ONE) — about 28 s warm. E2E-24
and E2E-61 print last: E2E-24 waits for every publish of the run. Allow a few
minutes on a slower machine.

The database work uses Studio ONE's library functions directly (the same ones
the API routes call, with the same `assertCan` role checks) and its real
`npm run website:import` script, so no Studio ONE server is started. No
network is used: publish, preview and rollback run in dry-run mode, image
URLs are on `example.test` (the E2E-66 upload goes through Studio ONE's real
`storeUpload` — sharp re-encode and variants — with Blob's `put` mocked), writing help gets a mocked `fetch` (the global `fetch` throws
while it runs), and the snapshot URL and the live readback go to a
`127.0.0.1` server the harness starts and stops.

## CI

Both repos run this harness on every pull request and on pushes to `main`,
in a workflow named **`e2e`** (`.github/workflows/e2e.yml` in each). Each job
starts a Postgres 16 service container, checks out both repos side by side
(`website/`, `studio-one/`), runs `npm ci` in each, then

```bash
bash website/documents/admin-control/eval/run-e2e.sh \
  --s1 studio-one --web website --db "$EVAL_DB_URL" --out eval-out
```

with `EVAL_DB_URL=postgresql://studio:studio@localhost:5432/studioone_e2e_test`
(the service container's throwaway credentials, not a secret). The job fails
if any check fails; the failed checks appear as annotations on the PR and in
the job summary.

| | Studio ONE (`cmangun/clayspace-studio-one`, private) | Website (`Clay-Space-Bk/clayspace-website`, public) |
|---|---|---|
| Other repo checked out | the website, public — **no secret needed** | Studio ONE, private — needs **`STUDIO_ONE_READ_TOKEN`** |
| Which ref of it | `website_ref` input (manual run) → repository variable `WEBSITE_REF` → `main` | `studio_one_ref` input (manual run) → repository variable `STUDIO_ONE_REF` → `main` |
| If that ref can't run the eval | no `run-e2e.sh` there: **skipped with a warning** (Studio ONE's workflow; fixing it is Studio ONE's D1) | no website module there: **the job fails** with an error naming the fix |
| No token | — | **the job fails** with an error naming the fix — except a pull request **from a fork**, which never gets secrets: skipped with a notice |
| Logs (`eval-out` artifact) | always, 14 days | only when a check failed, 3 days — this repo is public and the logs come partly from private code |

A green `e2e` on the website therefore always means the eval ran against
Studio ONE and passed (review 4, D1/Y16); a fork PR is the only skip, and it
says so. Until both sides are merged into `main`, neither `main` has the
other half (the harness is not on the website's `main`; the website module is
not on Studio ONE's `main`), so with the default refs the website job
**fails** and Studio ONE's skips with a warning. Point the variables at the
working branches meanwhile — `WEBSITE_REF=admin-80`
on Studio ONE, `STUDIO_ONE_REF=website-80` on the website — and delete them
after the merges so both run against `main` (EVAL Y16). To make the eval a
merge gate, add the `e2e` check to each repo's ruleset (WBS tasks 4–5).

### The one setting to add: `STUDIO_ONE_READ_TOKEN` (website repo)

1. GitHub → your avatar → **Settings → Developer settings → Personal access
   tokens → Fine-grained tokens → Generate new token**.
   - **Resource owner:** `cmangun`
   - **Repository access:** *Only select repositories* → `clayspace-studio-one`
   - **Repository permissions:** **Contents → Read-only** (Metadata →
     Read-only is added automatically). Nothing else.
   - **Expiration:** your choice; when it expires the job starts failing
     (checkout refused), so set a reminder.
2. **Clay-Space-Bk/clayspace-website → Settings → Secrets and variables →
   Actions → Repository secrets → New repository secret**, name
   `STUDIO_ONE_READ_TOKEN`, value the token. (A repository secret, not an
   environment secret: the job has no environment.)

How it is kept safe: the workflow triggers on `pull_request`, never
`pull_request_target`, so pull requests from forks run without secrets and
skip; the token is passed only to the Studio ONE checkout step, with
`persist-credentials: false` so it is not left in `.git/config` for later
steps; the workflow's own `GITHUB_TOKEN` is `contents: read`. Dependabot
pull requests get only Dependabot secrets: add `STUDIO_ONE_READ_TOKEN` there
too (Settings → Secrets → Dependabot) if Dependabot is turned on, or their
`e2e` fails. Studio ONE's
workflow needs no setting at all.

## What it does NOT cover

These have their own tests; run them as well.

| Not covered here | Where it is tested |
|---|---|
| **Live Vercel Blob** upload, overwrite and rollback; the **deploy hook** and the **preview deploy hook** (the rendered preview is checked only as a local dry run + `CONTENT_ALLOW_PREVIEW` build, E2E-45/54/55) | Studio ONE `npm run test:website` (stubbed Blob + hook, Blob failure rollback, restore-after-commit-failure) in `tests/website/website.test.ts`, `review-fixes.test.ts`. A real Blob store and hook still need one manual publish (WBS) |
| **Real GitHub** release PRs for design tokens | Website `npm test` — `tests/` release endpoint with `fetch` mocked |
| **Browser UI** (Studio ONE Website screens, nav and section drag-and-drop, upload form, SEO panel counters, Suggest button, publish confirmation, Publish-screen live status; website nav rail hydration) | Not automated. Studio ONE `tests/website/fields.test.ts` and `snapshotDiff.test.ts` cover the form rules and diff logic; the nav rail needs a manual open/close after a build (CLAUDE.md, "hydration canary") |
| **Vercel admin gate**, named website accounts, `SITE_PUBLIC=1` | Website `npm test` — gate per path in both modes, v2 sessions, fail-closed config |
| **Studio ONE HTTP routes** (`requireWebsiteRole`, 401/403/409/422 mapping), owner access screen, uploads route. E2E-68 calls `ownerGate` and `exportAudit` — what `GET /api/studio/website/audit/export` calls after reading the session — not the route itself | Studio ONE `npm run test:website` and `npm run test:auth` (staff sign-in, lockout, deactivation) |
| `CONTENT_SNAPSHOT_URL` cache-busting, redirects, timeouts (the fetch itself and the fail-loud policy are E2E-54 … 57) | Website `npm test` (content loader suite) |
| The **real model** behind writing help; its rate limit and timeout paths | Studio ONE `tests/website/assist.test.ts` (mocked). A real call needs `ANTHROPIC_API_KEY` |
| **Daily rebuild** for scheduled items (Vercel cron) and the 15-minute "rebuilding" grace in the readback | Not automated; the harness builds at a fixed time with 2099 / 2026 dates |
| **Branch protection** on the three repos (EVAL S3) | `gh api repos/<org>/<repo>/branches/main/protection` by hand; needs admin on the org |
| **Two-person design release** (N3: `github=` accounts, CODEOWNERS, `release-approval`) | Website `npm test`; tokens repo CI |
| Real staff data / Studio ONE's production `staff` table | Uses a stand-in `staff` table on a fresh database (created only if none exists) |
