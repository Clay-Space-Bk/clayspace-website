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

## 2. Content contract (v1.3)

`website-content.schema.json`, JSON Schema 2020-12, additive changes only
(`schemaVersion` stays `1`; v1.1, v1.2 and v1.3 added optional fields).

| Collection | Key fields | Notes |
|---|---|---|
| `classes` | id, slug, title, audience, category, summary, body, priceLabel, durationLabel, bookingUrl, image, order | `bookingUrl` must be https (Sawyer); price is display text only |
| `events` | id, slug, title, startsAt, endsAt, whenLabel, location, summary, body, ticketUrl, image | `startsAt` required (next occurrence for recurring); `whenLabel` shown instead of date |
| `team` | id, name, role, group, pronouns, bio, photo, order | |
| `nav` | id, label, href, order, children | href may end in `#fragment` |
| `pages` | path, blocks{key → text}, sections[{key, visible, order}], seo{title, description, image} | Only keys the site renders are used. `sections` (v1.2) reorders/hides sections the page component already renders; `seo` (v1.2) feeds `<head>` with length limits |
| scheduling (v1.2) | `visibleFrom` on classes, events, team | Item hidden until the first build after that time (daily rebuild) |
| image | url (https), alt (≥3 visible chars), width, height, `variants` (v1.3: ≤8 × {url https, width}) | Variants are the same picture resized; the site emits `srcset` + `sizes` from them (§4) |
| `footer` (v1.3) | navItem groups (≤12) whose children are the links | Optional. Empty or absent → the built-in footer |
| envelope | schemaVersion 1, snapshotId, publishedAt, publishedBy (display name, never an email), `kind` (v1.2: `published` — the default — or `preview`) | A `preview` snapshot carries drafts; the site refuses it unless `CONTENT_ALLOW_PREVIEW=1` |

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

| `previews` (v1.2) | One row per rendered-preview request: snapshot, where it was written, preview deploy-hook result |
| `settings` (v1.2) | Studio-wide switches, e.g. `require_second_person` (two-person publish); every change audited |

Migrations: `website_v1.up.sql`, `website_v1_1.up.sql` (keys, visible-alt
check), `website_v1_2.up.sql` (`previews`, `settings`; sections, SEO and
`visibleFrom` live in the drafts' jsonb), `staff_auth_v1.up.sql`. Each has a
down file. The eval harness applies `website_v1_2` when the checkout has it.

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

**Two-person publish (R18, v1.2).** With `require_second_person` on, a publish
is refused (409, `SecondPersonRequired`, naming the items) when the publisher
wrote the **latest version** of any item the publish would change — so an
approver can't publish their own edit, nor edit after an editor's save and
publish that ("piggyback"); someone else must save after the approver's last
edit (Studio ONE PR #17, `240166f`; eval E2E-46, 47, 62).

**Rendered preview (R11, v1.2).** Preview writes `website/preview/<id>.json`
and `website/preview/latest.json` (`kind: "preview"`) to a separate **private**
Blob store and calls the preview deploy hook (branch `preview`). Nothing
published changes. The preview build reads `latest.json` with
`CONTENT_SNAPSHOT_TOKEN` (§4).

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
- Static exports are not gated; production must stay on Vercel's server build
  (`vercel.json` pins `"framework": "nextjs"`; the project setting reads
  `null`/"Other", which the file overrides — docs/DEPLOYING.md).
- Sign-in and design-endpoint POSTs must come from this site: the Origin must
  equal the request URL's origin, the browser's Host, Vercel's forwarded host
  (only with `VERCEL=1`) or an `ADMIN_ALLOWED_ORIGINS` entry
  (`src/lib/origin.ts`); never a cross-site origin. `next=` is same-site only
  (`src/lib/safe-next.ts`).

### Design release (`src/lib/design/release.ts`)

`POST /admin/design/release/` (signed-in, same-origin): validates notes,
semver, token values; creates `release/vX.Y.Z` in `clayspace-tokens`, commits
`tokens.json` + `package.json`, opens a PR with notes and "Requested by"
(from the cookie only) and `meta.release.requestedByGithub`. Never merges or
tags. No `GITHUB_TOKEN` → 503 and the download fallback. In clayspace-tokens the
required commit status `release-approval` — posted only by a GitHub App from a
default-branch-only workflow, never by anything a PR contains — refuses the
requester, the PR's author and anyone who pushed to it
(`documents/admin-control/tokens-repo/`).

### Content loader (`src/lib/content/`)

- `CONTENT_SNAPSHOT_FILE` wins over `CONTENT_SNAPSHOT_URL`; URL fetched once per
  build process with plain `node:http(s)` (not Next's cached fetch), 5 MB cap,
  15 s timeout, `?build=<ms>` cache-buster unless the URL looks signed.
- Validated with ajv against the contract file. **Fail loud (R12, implemented):**
  with `CONTENT_SNAPSHOT_URL` set, any failure — or a `kind: "preview"`
  snapshot without `CONTENT_ALLOW_PREVIEW=1` — stops `next build`
  (`src/lib/content/policy.ts`); `CONTENT_ALLOW_FALLBACK=1` is the emergency
  override. With only `CONTENT_SNAPSHOT_FILE` (dev) it falls back with a
  warning unless `CONTENT_STRICT=1`. Every page carries
  `<meta name="content-snapshot">`, and `/content-snapshot.json` says the same
  for Studio ONE's live readback.
- `CONTENT_SNAPSHOT_TOKEN` (preview deploy only): `Authorization: Bearer` for
  the private preview store, same origin only, https only, never logged.
- `EMPTY_MEANS_BUILTIN = ["classes","team","nav","footer"]`: an empty list uses
  built-in; `footer` is optional and absent means built-in too (`resolveFooter`).
- **Responsive images (v1.3, task 33):** `src/lib/content/media.ts`. Every
  snapshot image rendered as an `<img>` (class and event tiles in
  `ProgramMain`, team photos in `TeamExtras`) gets `srcset` = variants + the
  original (its `width`, else the largest variant's), one candidate per
  width, ascending, and `sizes` per slot (`IMAGE_SIZES`: tile, teamPhoto).
  `images.unoptimized` stays. No variants → `src` alone, byte-identical to
  before. `pages[].seo.image` stays a single `og:image`.
- **The site's own images (Y14, Dec 18):** the home page's static photos get
  the same treatment. `npm run images:responsive`
  (`scripts/images/responsive.mjs`, sharp from Next's install) writes
  `<stem>-<w>w.jpg` copies next to the originals and
  `src/data/responsive-images.json`; both are **committed**, so the build and
  CI never resize anything (`npm run check:images` says whether they are
  current; `tests/static-images.test.ts` checks sizes and names).
  `StaticImage` (`src/components/clayspace/StaticImage.tsx`) renders what
  next/image would (`getImageProps`) plus `srcset` and a per-slot `sizes`
  (`STATIC_SIZES` in `src/lib/staticImages.ts`), keeping the original's
  aspect ratio; the hero is a CSS background, so `clayspace-brand.scss` picks
  a copy by media query with `image-set()` (originals at 2x). Every home image
  below the hero is `loading="lazy"` (the wheel-room photo lost `priority`).
  Measured: EVAL §3 (Dec 18).
- **Footer (v1.3, task 34):** `src/lib/content/footer.ts` resolves the
  snapshot's groups by the nav's rules — sorted by `order`, paths (with
  `#fragment`) via `next/link`, https URLs in a new tab, links into hidden
  sections dropped (a footer left empty → built-in), a childless group is a
  heading with one link to itself, deeper levels ignored. The root layout
  adds `FooterProvider` only when the result differs from the built-in, so an
  unpublished export is unchanged. `content:slots` publishes `footer`
  (limits + built-in groups) and `images` (variant limit, suggested widths
  320/640/960/1280, sizes); `check:slots` asserts the rendered footer and
  every snapshot `<img>`'s `srcset`/`sizes`. Fixture:
  `tests/fixtures/content/valid-v13.json`.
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
| | `CONTENT_SNAPSHOT_URL` | Published snapshot (Production); preview `latest.json` (Preview, branch `preview`) |
| | `CONTENT_SNAPSHOT_TOKEN`, `CONTENT_ALLOW_PREVIEW` | Preview, branch `preview` only: private store token; accept `kind: "preview"` |
| | `CONTENT_ALLOW_FALLBACK` | Emergency only |
| | `ADMIN_ALLOWED_ORIGINS` | Optional extra origins for the admin POSTs (custom domain, proxy) |
| | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Design agent |
| Studio ONE `.env.local` | `STUDIOONE_DATABASE_URL` | Postgres |
| | `STUDIO_OWNER_EMAILS` | Owners (Chris's email for now) |
| | `WEBSITE_BLOB_TOKEN`, `WEBSITE_DEPLOY_HOOK_URL` | Live publish |
| | `WEBSITE_SNAPSHOT_DIR`, `WEBSITE_MEDIA_DIR` | Dry run, local uploads |
| | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_DEBUG` | Sign-in |

## 6. Design notes (WBS Step 1–2) — as designed; status Dec 17, 2026

Built on `admin-80` / Studio ONE PR #17 unless noted: rendered preview (live
store and hook still to be set up), fail loud, two-person design release (to
install in clayspace-tokens), page sections, scheduling (a GitHub Actions
daily rebuild rather than a Vercel cron), SEO, writing help, two-person
publish. Branch protection is Chris's (needs admin). Where the build differs
from the note below, §2–§4 above describe what was built.

| Item | Design |
|---|---|
| Rendered preview (R11) | Preview writes `website/preview/<id>.json` to Blob and calls a second deploy hook on a `preview` branch whose `CONTENT_SNAPSHOT_URL` points at it; Studio ONE shows the preview URL (behind Vercel sign-in) |
| Fail loud (R12) | When `CONTENT_SNAPSHOT_URL` is set and the fetch or validation fails, the build exits non-zero; the site renders `<meta name="content-snapshot" content="<id>">` and Studio ONE reads it back to show which snapshot is live |
| Two-person design release (R3) | `ADMIN_USERS` entries gain `github=<login>` and permissions; CODEOWNERS on clayspace-tokens; a check fails when the approver equals `meta.release.requestedBy`'s GitHub login |
| Branch protection (R13) | Rulesets on all three repos: PR required, 1 approval, required CI checks, no force-push or deletion |
| Cross-repo eval in CI (Y16) | `e2e` workflow in both repos: Postgres 16 service container, both checkouts side by side, `eval/run-e2e.sh --s1 studio-one --web website --db … --out eval-out`; the website job reads private Studio ONE with `STUDIO_ONE_READ_TOKEN` (fine-grained, Contents: Read-only) on `pull_request` only. A missing token (except on a pull request from a fork, which skips with a notice) or a Studio ONE ref without the website module **fails** the job, so a green `e2e` always means the eval ran (review 4, D1); the other repo's ref is `main` unless the `WEBSITE_REF` / `STUDIO_ONE_REF` variable says otherwise. Required check via the R13 rulesets. `eval/README.md`, "CI" |
| Page sections (R14) | Contract v1.2 adds optional `pages[].sections[{key, visible, order}]`; keys are the sections each page component already renders |
| Scheduling (R15) | `publishAt` on items; Studio ONE publishes future items early marked hidden-until; the site filters by build time; a Vercel cron redeploys daily |
| SEO (R16) | `pages[].seo{title, description, image}`; length checks in Studio ONE; site `generateMetadata` reads it |
| Writing help (R17) | Studio ONE route calls the model with the field and brand voice notes; result is saved only as a draft and audited as `assist` |
| Two-person publish (R18) | Setting blocks publish when the only editor of a changed item is the publisher; off while one account holds all roles |
