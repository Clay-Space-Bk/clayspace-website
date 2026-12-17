# SPEC — Admin control over the Clay Space website

Implements [PRD](PRD.md) requirements R1–R18. Detailed module docs stay where
the code is; this file is the single map across both repos.

| Area | Detailed doc |
|---|---|
| Content contract | `docs/contracts/website-content.schema.json` (same file in both repos) |
| Website loader | `docs/ARCHITECTURE.md` §6 |
| Website admin, gate, release | `CLAUDE.md` (gate trap), `README.md` ("Admin accounts", "Releasing design changes"), `docs/API.md` |
| Studio ONE website module | `clayspace-studio-one/docs/website-module/README.md` |
| Studio ONE staff sign-in | `clayspace-studio-one/docs/staff-auth/README.md` |

## 1. System overview

```
 Studio ONE (local only, staff machine)            Vercel                       GitHub
 ┌────────────────────────────────────┐   PUT   ┌──────────────┐
 │ Staff UI  /studio/website/*        │ ──────► │ Vercel Blob  │
 │ API       /api/studio/website/*    │ snapshot│ website/     │
 │ Postgres  website.*  staff  auth   │         │ snapshot.json│
 │ publish ─ validate ─ upload ─ hook │ ──POST─►│ deploy hook  │──► build ──► clayspace-website
 └────────────────────────────────────┘         └──────────────┘    reads snapshot at build
                                                                    (fallback: built-in content)
 Website /admin/* (on Vercel, named accounts)
   designer mode ──► POST /admin/design/release/ ─────────────────────────► PR in clayspace-tokens
```

Trust boundary: the website holds **no database credentials and no Studio ONE
secret**. The only thing crossing from Studio ONE to the site is the published
snapshot, validated on both sides against the contract.

## 2. Content contract (v1.1)

`website-content.schema.json`, JSON Schema 2020-12, additive changes only.

| Collection | Key fields | Notes |
|---|---|---|
| `classes` | id, slug, title, audience, category, summary, body, priceLabel, durationLabel, bookingUrl, image, order | `bookingUrl` must be https (Sawyer); price is display text only |
| `events` | id, slug, title, startsAt, endsAt, whenLabel, location, summary, body, ticketUrl, image | `startsAt` required (next occurrence for recurring); `whenLabel` shown instead of date |
| `team` | id, name, role, group, pronouns, bio, photo, order | |
| `nav` | id, label, href, order, children | href may end in `#fragment` |
| `pages` | path, blocks{key → text} | Only keys the site renders are used |
| image | url (https), alt (≥3 visible chars), width, height | |
| envelope | schemaVersion 1, snapshotId, publishedAt, publishedBy (display name, never an email) | |

Published `id` values are Studio ONE **keys** (stable slugs), not row UUIDs.

## 3. Studio ONE — website module (R4–R9)

### Data (`website` schema)

| Table | Purpose |
|---|---|
| `classes`, `events`, `team_members`, `nav_items`, `page_copy` | `draft jsonb`, `published jsonb`, `draft_rev`, `published_rev`, generated `status` (draft / published / changed / pending_removal / deleted), `key`, `sort_order`, soft delete |
| `media` | https URL, alt (DB check on visible length ≥ 3), width, height |
| `versions` | Every saved state; append-only by trigger; restore writes a new version |
| `audit_log` | Actor, action, entity, before/after; append-only; one row per write in the same transaction |
| `publishes` | One row per publish: exact snapshot sent, deploy-hook result |
| `staff_roles` | (email, role, display name); roles `editor`, `approver`, `designer` |

Migrations: `website_v1.up.sql`, `website_v1_1.up.sql` (keys, visible-alt
check), `staff_auth_v1.up.sql`. Each has a down file.

### Access (R2, R5)

| Who | Can |
|---|---|
| Any website role | Read lists, versions, audit, preview, publish history |
| editor | Create, edit, soft-delete drafts; upload images; reorder |
| approver | Everything an editor can, plus publish and restore |
| designer | Reserved (no website-content routes) |
| owner (`STUDIO_OWNER_EMAILS`) | Grant and revoke roles in Website → Access; can't change own roles |

Every check runs on the server (`requireWebsiteRole`, `requireOwner` in
`src/lib/apiAuth.ts`) and re-checks `staff.active` on each request.

Staff sign-in: accounts only from the `staff` table; no self sign-up;
scrypt hashes in `staff_auth`; 5 failures → 15-minute lock; Google only for a
verified email matching exactly one active staff row. Passwords are set with
`npm run staff:set-password -- <email>`.

### Publish (R7, R8)

1. Advisory lock (one publish at a time).
2. Build each live draft into its contract object; validate each, then the
   whole snapshot. Any problem → 422 with entity, id, label, field path.
   Preview-only images (local upload route, local/private hosts) are problems.
3. Copy drafts → published; deleted items leave the site.
4. Rebuild the snapshot from published rows; validate again.
5. Upload to Blob (`WEBSITE_BLOB_TOKEN`) or, in dry run, write
   `WEBSITE_SNAPSHOT_DIR/snapshot.json`. Upload failure → roll back.
6. Commit. If the commit fails after upload, re-upload the previous snapshot
   (or delete), audit `publish_rollback`, return 502.
7. POST the deploy hook (`WEBSITE_DEPLOY_HOOK_URL`); record the result.

Live mode needs both settings; one without the other is refused.

### Staff UI (`/studio/website`)

Overview · Classes · Events · Team · Page text · Nav (drag or arrows, one
reorder call) · Media (upload, alt required, ≤10 MB, PNG/JPEG/WebP/GIF/AVIF by
magic bytes, SVG refused) · Publish (diff vs live, blocking problems, approver
button, history, preview JSON download) · History (versions, restore, audit) ·
Access (owners).

### Import

`npm run website:import -- <snapshot.json> --actor <email>` seeds drafts through
the store, so every row is versioned and audited. Idempotent; ids become keys.

## 4. Website (R1–R3, R9, R10)

### Admin gate (`src/proxy.ts`, `src/lib/gate.ts`, `src/lib/admin-auth.ts`)

- Before launch: whole site gated. `SITE_PUBLIC=1`: only `/admin/*` (and the
  design endpoints) gated; paths normalised against encoding/case/slash tricks.
- Named accounts: `ADMIN_USERS` (`username:scrypt$…`), `ADMIN_SESSION_SECRET`.
  Cookie `v2.<username>.<exp>.<hmac>`, re-checked against the list each request.
  Malformed config fails closed. Unset → legacy shared login.
- Static exports are not gated; production must stay on Vercel's server build.

### Design release (`src/lib/design/release.ts`)

`POST /admin/design/release/` (signed-in, same-origin): validates notes,
semver, token values; creates `release/vX.Y.Z` in `clayspace-tokens`, commits
`tokens.json` + `package.json`, opens a PR with notes and "Requested by"
(from the cookie only). Never merges or tags. No `GITHUB_TOKEN` → 503 and the
download fallback.

### Content loader (`src/lib/content/`)

- `CONTENT_SNAPSHOT_FILE` wins over `CONTENT_SNAPSHOT_URL`; URL fetched once per
  build process with plain `node:http(s)` (not Next's cached fetch), 5 MB cap,
  15 s timeout, `?build=<ms>` cache-buster unless the URL looks signed.
- Validated with ajv against the contract file; any failure → built-in content
  and one `[content]` log line (R12 will make this fail the build when a URL is set).
- `EMPTY_MEANS_BUILTIN = ["classes","team","nav"]`: an empty list uses built-in.
- Nav and team metadata match by id, then href, then label slug, so Studio ONE
  keys or UUIDs both resolve.
- Images render as `<img alt>`; bios, photos and event bodies render where the
  pages have a slot. With no snapshot the export is identical to before.

## 5. Environment

| Where | Setting | Purpose |
|---|---|---|
| Vercel (website) | `SITE_PUBLIC` | Launch switch |
| | `ADMIN_USERS`, `ADMIN_SESSION_SECRET` | Named admin accounts |
| | `ADMIN_PASSWORD`, `ADMIN_USERNAME` | Legacy; remove after cutover |
| | `GITHUB_TOKEN`, `TOKENS_REPO` | Release PR button |
| | `CONTENT_SNAPSHOT_URL` | Published snapshot |
| | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Design agent |
| Studio ONE `.env.local` | `STUDIOONE_DATABASE_URL` | Postgres |
| | `STUDIO_OWNER_EMAILS` | Owners (Chris's email for now) |
| | `WEBSITE_BLOB_TOKEN`, `WEBSITE_DEPLOY_HOOK_URL` | Live publish |
| | `WEBSITE_SNAPSHOT_DIR`, `WEBSITE_MEDIA_DIR` | Dry run, local uploads |
| | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_DEBUG` | Sign-in |

## 6. Next steps — design notes (WBS Step 1–2)

| Item | Design |
|---|---|
| Rendered preview (R11) | Preview writes `website/preview/<id>.json` to Blob and calls a second deploy hook on a `preview` branch whose `CONTENT_SNAPSHOT_URL` points at it; Studio ONE shows the preview URL (behind Vercel sign-in) |
| Fail loud (R12) | When `CONTENT_SNAPSHOT_URL` is set and the fetch or validation fails, the build exits non-zero; the site renders `<meta name="content-snapshot" content="<id>">` and Studio ONE reads it back to show which snapshot is live |
| Two-person design release (R3) | `ADMIN_USERS` entries gain `github=<login>` and permissions; CODEOWNERS on clayspace-tokens; a check fails when the approver equals `meta.release.requestedBy`'s GitHub login |
| Branch protection (R13) | Rulesets on all three repos: PR required, 1 approval, required CI checks, no force-push or deletion |
| Page sections (R14) | Contract v1.2 adds optional `pages[].sections[{key, visible, order}]`; keys are the sections each page component already renders |
| Scheduling (R15) | `publishAt` on items; Studio ONE publishes future items early marked hidden-until; the site filters by build time; a Vercel cron redeploys daily |
| SEO (R16) | `pages[].seo{title, description, image}`; length checks in Studio ONE; site `generateMetadata` reads it |
| Writing help (R17) | Studio ONE route calls the model with the field and brand voice notes; result is saved only as a draft and audited as `assist` |
| Two-person publish (R18) | Setting blocks publish when the only editor of a changed item is the publisher; off while one account holds all roles |
