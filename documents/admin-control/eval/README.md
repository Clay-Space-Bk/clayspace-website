# End-to-end eval harness — admin control over the website

One command that drives the whole content path on a throwaway database and
two real website builds:

```
staff + roles ─► import today's site ─► edits through Studio ONE's store
   ─► role / alt / preview-only / restore checks ─► dry-run publish (approver)
   ─► website check:content ─► build ×2 (built-in, snapshot) ─► page differ
   ─► nav-icon check ×5 ─► the edits are on the pages
```

37 numbered checks (`E2E-01` … `E2E-37`); what each proves and which
checklist row it evidences is in [checks.md](checks.md). [EVAL.md](../EVAL.md)
cites them.

| File | |
|---|---|
| `run-e2e.sh` | The harness. Bash, `set -euo pipefail` |
| `seed.mts` | Studio ONE driver (E2E-08 … 22). Runs with Studio ONE's `tsx` and imports its library by absolute path from `S1_DIR`, so it lives here |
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
  shares `.next/` with the dev server. It leaves the last build (the snapshot
  one) in `WEB_DIR/out`; both exports are copied to `OUT_DIR`.
- No `CONTENT_SNAPSHOT_URL` in a `.env*` file in `WEB_DIR` (Next would load
  it; E2E-25 would then fail, correctly).

## Run

```bash
S1_DIR=~/code/clayspace-studio-one \
EVAL_DB_URL=postgresql://user:pass@localhost:5432/eval_harness_test \
documents/admin-control/eval/run-e2e.sh
```

| Env | Default | |
|---|---|---|
| `S1_DIR` | required | Studio ONE checkout |
| `WEB_DIR` | this repo's root | website checkout |
| `EVAL_DB_URL` | required | **must end in `_test`** — anything else is refused before any connection. The database is dropped and recreated |
| `OUT_DIR` | `./eval-out` | logs, `snapshot/snapshot.json`, `out-builtin/`, `out-snapshot/`, `compare.log`, `eval.log` |
| `KEEP_DB=1` | unset | keep the database afterwards for inspection (default: dropped on exit) |

Output: one line per check, then the summary; exit 0 only if all pass.

```
PASS E2E-01 EVAL_DB_URL names a *_test database (eval_harness_test)
…
PASS E2E-27 exports differ only where content was edited: 117 pages, differences exactly on /, /about, /classes, /events, /team
…
EVAL 37/37  (34s)
```

A failure reads `FAIL E2E-nn description: detail`, and the step's own log is
in `OUT_DIR` (`import*.log`, `seed.stderr`, `build-*.log`, `compare.log`,
`nav-icons-*.log`). If the harness stops early, every check it didn't reach is
printed as `FAIL … did not run` and counts against the total.

**Runtime:** about 35 s end to end with `.next/` and `out/` deleted first
(measured Dec 17, 2026; the two production builds are most of it), about 20 s
on a warm build cache. Allow a minute or two on a slower machine.

The database work uses Studio ONE's library functions directly (the same ones
the API routes call, with the same `assertCan` role checks) and its real
`npm run website:import` script, so no Studio ONE server is started. No
network is used: publish runs in dry-run mode and image URLs are on
`example.test`.

## What it does NOT cover

These have their own tests; run them as well.

| Not covered here | Where it is tested |
|---|---|
| **Live Vercel Blob** upload, overwrite and rollback; the **deploy hook** | Studio ONE `npm run test:website` (stubbed Blob + hook, Blob failure rollback, restore-after-commit-failure) in `tests/website/website.test.ts`, `review-fixes.test.ts`. A real Blob store and hook still need one manual publish (WBS) |
| **Real GitHub** release PRs for design tokens | Website `npm test` — `tests/` release endpoint with `fetch` mocked |
| **Browser UI** (Studio ONE Website screens, nav drag-and-drop, upload form, publish confirmation; website nav rail hydration) | Not automated. Studio ONE `tests/website/fields.test.ts` and `snapshotDiff.test.ts` cover the form rules and diff logic; the nav rail needs a manual open/close after a build (CLAUDE.md, "hydration canary") |
| **Vercel admin gate**, named website accounts, `SITE_PUBLIC=1` | Website `npm test` — gate per path in both modes, v2 sessions, fail-closed config |
| **Studio ONE HTTP routes** (`requireWebsiteRole`, 401/403/409/422 mapping), owner access screen, uploads route | Studio ONE `npm run test:website` and `npm run test:auth` (staff sign-in, lockout, deactivation) |
| `CONTENT_SNAPSHOT_URL` fetch, cache-busting, redirects, invalid-snapshot fallback | Website `npm test` (content loader suite) |
| Real staff data / Studio ONE's production `staff` table | Uses a stand-in `staff` table on a fresh database (created only if none exists) |
