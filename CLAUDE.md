# Clay Space — website

Marketing and commerce site for Clay Space Ceramic Center, 275 Calyer Street,
Greenpoint, Brooklyn. Next.js 16 App Router, **static export**. Runs on
**:3007**.

```bash
npm install && npm run dev
```

This file is the condensed version for coding agents. The full docs are the
source of truth and are worth opening before non-trivial work:

| | |
|---|---|
| [README.md](README.md) | Orientation and quickstart |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it is built, and the static-export contract |
| [docs/DEVELOPING.md](docs/DEVELOPING.md) | Recipes, conventions, traps |
| [docs/DEPLOYING.md](docs/DEPLOYING.md) | Build, branches, CI |
| [docs/SITEMAP.md](docs/SITEMAP.md) | Every route and how search treats it |
| [docs/FEATURES.md](docs/FEATURES.md) | What the site does, area by area |
| [docs/API.md](docs/API.md) | The design agent endpoint, Sawyer API + MCP, outbound integrations |
| [docs/WBS.md](docs/WBS.md) | Work breakdown — what is left, in dependency order |
| [STYLE-GUIDE.md](STYLE-GUIDE.md) | Brand tokens; renders live at `/style-guide` |
| [documents/](documents/README.md) | Project PRD / SPEC / WBS / EVAL, e.g. admin control over the site, with its end-to-end eval harness |

---

## Hard constraints

- **`output: "export"`.** No dynamic segments without `generateStaticParams`,
  no route handlers, no server actions, no `next/headers`. Adding one fails the
  build — that is the point. (One exception: `src/app/content-snapshot.json/`
  is a `force-static` GET handler, prerendered to a file like `robots.ts`.)
- **`images: { unoptimized: true }`** is required; the export fails without it.
- **Never commit `.env`.** The website receives no database credentials and no
  auth secret, ever. Studio ONE holds those and stays local.
- **Never force-push `main`.** It is the only copy of the project history.
- **Brand orange is `#EE552B`**, not `#F95C20`. Prefer `var(--cs-*)` over hex.

## Traps that have already cost time

- **The site is behind an admin gate on Vercel.** `src/proxy.ts` sends every
  request to `/admin-login/` until an admin signs in (signed cookie, 30 days;
  `/admin-logout/` signs out). Credentials are Vercel env vars, read by
  `src/lib/admin-auth.ts`. **Named accounts:** `ADMIN_USERS` (`username:hash`
  per person, from `npm run admin:hash-password -- <username>`) plus
  `ADMIN_SESSION_SECRET` (≥ 32 chars); the cookie is
  `v2.<username>.<exp>.<hmac>`, re-checked against the list on every request,
  so removing an entry signs that person out. With `ADMIN_USERS` set the shared
  password and old v1 cookies are refused; set but malformed, or without the
  secret, **nobody** signs in (fails closed). Unset, the old shared login works
  unchanged: `ADMIN_PASSWORD` (unset locks everything) and `ADMIN_USERNAME`
  (default `admin`). Failed named sign-ins wait ~1 s; there is no lockout
  (no storage on Vercel). The username reaches designer mode through
  `GET /admin/session/` (display only) and the endpoints from the proxy —
  **never take it from a request body**.
  The proxy only runs where Next serves the app, so `next.config.ts` drops
  `output: "export"` on Vercel and in `next dev`. **Static exports are not
  gated** — not even `/admin/`. Launch is **`SITE_PUBLIC=1`**, not deleting
  the proxy: the site goes public and only `/admin/*` stays gated
  (`src/lib/gate.ts`). Keep the proxy and the conditional. One file is
  public in both modes: GET/HEAD of exactly `/content-snapshot.json`
  (`ALWAYS_PUBLIC_FILES`, no secrets; Studio ONE's live readback). Add
  nothing to that list that isn't equally harmless.
  Signing in lands on **`/admin/`**: designer mode or the live site.
  **Designer mode** (`/admin/design/`) is the style guide on a working copy
  of the tokens, with a prompt bar. The proxy answers its agent at
  `POST /admin/design/agent/` (`src/lib/design/agent.ts`). The prompt bar's
  **+** toggles Claude or Codex and takes a per-tab API key (memory only,
  sent as `x-agent-key`); blank falls back to `ANTHROPIC_API_KEY` /
  `OPENAI_API_KEY` (+ `OPENAI_MODEL`) on Vercel. **Permissions:** `ADMIN_USERS`
  entries are `username:scrypt$…[;github=<login>][;perms=design+release]`
  (`src/lib/admin-auth.ts`); no `perms=` = `design` only, except
  `super-admin` = all; the shared login = `design` only. The proxy enforces
  them per request: `/admin/design/*` + agent need `design`, release needs
  `release`, and `release.ts` also needs `github=` (it becomes
  `meta.release.requestedByGithub`, which clayspace-tokens' `release-approval`
  check refuses as an approver — `documents/admin-control/tokens-repo/`).
  `next=` goes through `src/lib/safe-next.ts`; login POSTs check
  Origin/Sec-Fetch-Site, and the design endpoints need an Origin — "this site"
  is `src/lib/origin.ts` (URL, Host, `X-Forwarded-Host` only with `VERCEL=1`,
  `ADMIN_ALLOWED_ORIGINS`), never a cross-site origin. Edits are a browser-only preview applied
  as `--cs-*` overrides; the **version button** (installed package version)
  opens the release panel: **Open release PR** (`POST /admin/design/release/`,
  `src/lib/design/release.ts`, needs `GITHUB_TOKEN`) branches, commits and
  opens a PR in clayspace-tokens recording who requested it
  (`meta.release.requestedBy`, "Requested by" in the PR); the download is the manual fallback. Its nav also renders README, SITEMAP, FEATURES and API
  markdown at build time (`src/app/admin/design/page.tsx`). `src/lib/design/tokens.ts#toVars` mirrors the
  package's `build.mjs` — keep them in step.

- **Admin design changes need a version up and approval.** Designer mode
  is preview-only. A release is: next version, written change notes
  (the download is refused without them; they land in `meta.release`),
  an approved PR in clayspace-tokens, a tag, then an approved sync PR here —
  merging `main` deploys production. Never self-approve, never push tokens
  straight to `main`. Policy in README, "Releasing design changes from Admin".

- **The token package is vendored.** `@clayspace/tokens` installs from
  `vendor/clayspace-tokens` (`file:`), so CI and Vercel need no access to the
  private tokens repo. Never edit it there: release a tag in clayspace-tokens,
  then `npm run tokens:sync -- <tag>`. The admin app should pin the same tag.

- **Tests are `npm test`** — `node --import tsx --test` on
  `tests/**/*.test.ts`; `tsx` (a devDependency) handles the TypeScript, the
  `@/` alias, extensionless imports and JSON. They cover the content loader
  and nav (including Studio ONE's real dry-run snapshot, whose ids are UUIDs),
  the gate per path in both modes, and the release endpoint with `fetch`
  mocked; they never call the network.
- **`next build` and `next dev` share `.next/`.** Stop the dev server before
  building or the directory is corrupted.
- **The nav rail is the hydration canary.** After any change to the export or
  its paths, open and close it. Nothing else fails as quietly — the page still
  renders, the console stays clean, and interactivity is simply gone.
- **Never rewrite paths inside `self.__next_f.push(...)`.** That inline flight
  data carries absolute `/_next/` URLs; rewriting them kills hydration silently.
- **Five nav icons are built at runtime** from `/assets/img/ceramic-icons/${slug}.svg`.
  No static analysis sees them. Exclude `ceramic-icons/` from any unused-asset
  sweep.
- **`next-env.d.ts` is generated by the build** and declares the module types
  for image imports. `tsc` before a build fails with TS2307 on every image in
  `src/data`. CI builds first for this reason.
- **`next start` does not work** with a static export. `npm start` serves
  `out/` on `:3008`.
- **Module reachability does not prove data is live.** `animationConfig.ts`
  keyed 41 routes when 3 exist; `blogData` held 43 entries for the 3 that
  render. Check what *selects* the data, not just what imports the file.
- **A root-relative build and a `PAGES_BASE_PATH` build are different**, each
  broken in the other's context. `basePath` does not rewrite hardcoded
  `/assets/` strings — those need a post-build pass.
- **`clayspace-light` on `<html>` and the selector in `_light.scss` must
  match.** Rename both or neither.

- **A bad snapshot fails the production build.** With `CONTENT_SNAPSHOT_URL`
  set, an unreachable, non-200, non-JSON, off-contract or `kind:"preview"`
  snapshot stops `next build` (`src/lib/content/policy.ts`); a red deploy
  beats a site that silently reverted. `CONTENT_ALLOW_FALLBACK=1` is the
  emergency override, `CONTENT_ALLOW_PREVIEW=1` is for the preview deploy
  only. With no URL nothing changes. Every page carries
  `<meta name="content-snapshot">`; `/content-snapshot.json` says the same.
- **Editable text is catalogued.** Page copy Studio ONE can change lives in
  `COPY_SLOTS` (`src/lib/content/slots.ts`, `npm run content:slots`); SEO
  pages in `SEO_PAGES`, read via `generateMetadata = () => pageMetadata(path)`.
  Change page text that is a slot in both places — `npm test` and
  `npm run check:slots -- out` (CI) fail when they drift. Pass a client
  component published copy only via `copyProps()` so an unpublished build's
  flight data is unchanged.

## Where things live

| Path | What's there |
| --- | --- |
| `src/app/` | Routes. One directory per URL; groups in parentheses do not appear in the URL |
| `src/app/layout.tsx` | Root layout, site metadata, site-wide JSON-LD |
| `@clayspace/tokens` | **The palette.** Shared with the admin app; edit `tokens.json` there, then `npm run tokens:sync`. Vendored in `vendor/clayspace-tokens` |
| `src/app/clayspace-brand.scss` | `@font-face`, the `.cs-brand` scope, the site-wide `--tp-*` re-pointing and corner overrides |
| `src/app/globals.scss` | Globals + branded components that render outside `.cs-brand` |
| `src/app/robots.ts` · `sitemap.ts` | Generated `/robots.txt` and `/sitemap.xml`. Keep them in step |
| `src/components/clayspace/` | Clay Space page and section components |
| `src/components/pages/` | Whole-page compositions — `ClaySpaceHome` is `/` |
| `src/components/seo/JsonLd.tsx` | Renders a schema.org block |
| `src/lib/structured-data.ts` | The business as machine-readable data |
| `src/lib/integrations/` | Every third-party hand-off: Sawyer, Typeform, EmailOctopus, form endpoints, portals, checkout, analytics. Public ids only |
| `src/lib/integrations/sawyer.json` | Sawyer embed / appointment / party ids — shared by the site and `scripts/sawyer/` |
| `src/components/clayspace/membership/` | The one-question-per-screen membership application (`/membership/apply`) |
| `scripts/sawyer/` | Server-side Sawyer API client and MCP server. Never imported from `src/` |
| `.env.example` | Every setting the build reads, with what happens when it's unset |
| `src/layouts/` | Header and footer |
| `src/provider/AppProvider.tsx` | Cart state |
| `src/data/` | Content arrays. **Selected by `id`, never by position** |
| `src/lib/content/` | Build-time loader for Studio ONE's published snapshot (`CONTENT_SNAPSHOT_URL`), validated against `docs/contracts/website-content.schema.json`; built-in classes and team in `builtin/` are the fallback. ARCHITECTURE §6 |
| `public/assets/scss/` | Base Sass layer, forwarded through `main.scss` |
| `public/assets/fonts/` | Apfel Grotezk only — SIL OFL, licence alongside |

Two components carry most pages: **`ProgramMain`** for content pages,
**`ClayFormMain`** for request forms.

Source of truth is the R3 style guide at
`~/Desktop/clay-space-agent/clayspace-style-guide.html`.

Colour values come from `@clayspace/tokens` (`var(--cs-*)`); the hexes below
are for reference.

| Rule | Value |
| --- | --- |
| Orange | `#EE552B` — not `#F95C20` |
| Ink / dark grounds | `#5D1509` oxblood |
| Ground | `#FAF1E0` cream |
| Nav rail | taupe `#6B5D54`; mobile: 56px icon strip, opens on hover/tap to `min(100vw - 48px, 460px)` |
| Typeface | Apfel Grotezk — 400 / 500 / 700, no 600 cut |
| Cards | 18px radius; interactive elements square |
| Organic blobs | brand marks only — logo and hero CTA |

**Normalized December 2026:**
- **Type:** One family everywhere. `clayspace-brand.scss` re-points every inherited `--tp-ff-*` variable to Apfel on `:root`. Before that, every page except home rendered in Inter. No `next/font` Google fonts remain.
- **Weights:** only 400/500/700 are used. 800 rendered as the 900 Satt cut.
- **Colours:** inline greys and near-black are oxblood at 1, .86 or .62 opacity. Rules are oxblood at .18. Tints are `#E9E0D6`. Form fields are `#FFFCF6`.
- **Corners:** cards and image tiles are 18px. Buttons, inputs, chips and selects are 0. The theme's leftover radii are overridden at the bottom of `clayspace-brand.scss`. Run a computed-style audit across pages before adding new ones.

`navData.ts` is the site's real information architecture — rendered by both
`ClayNavRail.tsx` (mobile) and `ClayMegaMenu.tsx` (desktop): seven branches
(Membership, Classes, Kid Camps, Shop, Events, Café, About) plus Login / Search / Home and a
pinned cart row. Studio ONE's admin nav is deliberately matched to its 460px
width — change one and consider the other.

## Known state

Verified clean as of the September 2026 handoff:

- **No dead code — modules or data.** Every module under `src/` is reachable
  from a route entry point, computed from an import graph rather than a name
  heuristic. Data arrays are trimmed to what renders.
- **No type errors.** `typescript.ignoreBuildErrors` is absent from
  `next.config.ts`, so type failures break the build. Keep it that way.
- **No dead internal links.** Checked against `out/`, so runtime-built `href`
  values are covered. September 2026: 82 links across 41 pages. December 17,
  2026 (fresh export): 49 distinct internal `href`s across 118 HTML files (47
  pages + 71 signposts) all resolve, except `/admin-logout/`, which only the
  proxy serves. docs/SITEMAP.md §4.
- **Font licences resolved.** One self-hosted family, everything else Google
  Fonts. No icon font. See [ATTRIBUTION.md](ATTRIBUTION.md).

## Open, and deliberate — do not "fix" these

- **No product detail route.** Six named products all link to `/shop`. Building
  `/shop/[slug]` would need a dynamic segment, which `output: "export"` cannot
  prerender without `generateStaticParams` — feasible, but it is real work.
- **Integrations are wired; none is tested end-to-end yet.** That testing is
  deliberately deferred until the bulk of the site work is done.
  - **Bookings go to Sawyer** — classes, camps, TryDays, TryNight, private
    lessons, parties and programs gift cards. Pages either link out
    (`sawyerUrl.*`) or render Sawyer's own widget (`ProgramSection.embed`).
    Never put a class back in the site cart.
  - **Forms submit** through `submitForm()`: a JSON POST to
    `NEXT_PUBLIC_FORM_ENDPOINT[_X]` if set, else a pre-filled email to
    info@clayspacebk.com. Either way a person receives it.
  - **The membership application** is its own intake component. With
    `NEXT_PUBLIC_MEMBERSHIP_SUBMIT_URL` set it uses its full HTTP contract
    (uploads, drafts, field errors); otherwise it falls back like the other
    forms — and work samples can't travel by email, so the applicant attaches
    them. It renders client-only (`ssr: false`) because it restores a draft
    from localStorage on first render.
  - **The shop cart sells goods only** (ceramics, clay, firing, café, merch).
    Checkout never takes card details: a Shopify cart permalink if configured,
    otherwise an order request paid at pickup.
  - **Sign-in has no accounts of its own.** It routes people to Sawyer
    (students and families), the member portal, or the firing portal.
  - **Sawyer API:** `scripts/sawyer/client.mjs` and `mcp-server.mjs`. The API
    base URL and paths are **placeholders** until Sawyer's docs confirm them —
    fix the `ENDPOINTS` table only. The MCP server is read-only unless
    `SAWYER_ALLOW_WRITES=1`. Key lives in `SAWYER_API_KEY`, never `NEXT_PUBLIC_`.
- **`/privacy` and `/terms` are drafts** for the studio to review. Update
  `/privacy` whenever an integration is switched on (GA4 especially — it sets
  cookies and would need a consent banner).
- **Legacy URLs are signpost pages.** 67 old clayspacebk.com paths exist as
  `noindex` redirect pages under `src/app/(shops)/` so saved links survive the
  switch. A static export can't send real 301s; if the host can, prefer those.
- **Font licences are resolved.** Font Awesome, Platform, Mango Grotesque,
  Clash Display and Dirtyline were removed — 96 font files and a 456 KB
  stylesheet. Only **Apfel Grotezk** is self-hosted (SIL OFL, licence text
  alongside); everything else is Google Fonts via `next/font`. Every removed
  family now resolves to **Space Grotesk** through the `$font-family` map in
  `public/assets/scss/utils/_typography.scss`.
  The site rendered exactly **three** Font Awesome icons; they became inline
  SVG in `src/components/clayspace/Icons.tsx` (only the close cross is still
  used). Do not reintroduce an icon font
  for a handful of glyphs.
- **Café photography is not shot yet.** The menu copy is real; each item shows
  a line-drawn icon of itself (`src/components/clayspace/CafeIcons.tsx`) until
  the café is photographed.
- **There is no phone number yet.** The contact page hides its phone row while
  `STUDIO_PHONE` (`NEXT_PUBLIC_STUDIO_PHONE`) is unset. It is deliberately
  **not** in the structured data: that is machine-read, and a fake number there
  is worse than none. When the real line exists, set the variable and add
  `telephone` to `structured-data.ts`.
- **Bench time is 3 hours/week** (owner-confirmed). Stated once, on `/classes/`.

## The Studio ONE boundary

Studio ONE (`clayspace-admin`) is the system of record — 44 Postgres tables
covering members, enrollments, memberships, tickets, firings and a ledger. This
website will call it over a narrow HTTPS API. It never holds credentials, and
the two never deploy together. That boundary is the security model.

Three things stand between here and that integration, in order: Studio ONE's
member login issues a 30-day session on **an email address alone** and needs
real authentication first; Studio ONE is local-only and has to be deployed; and
its cookie auth is same-origin, with no CORS on any of its 128 routes. All of it
is written up in
[docs/WBS.md §6](docs/WBS.md#6--studio-one-integration--the-launch-gate).
