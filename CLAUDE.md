# Clay Space — website (`clayspace-web`)

Marketing and commerce site for Clay Space Ceramic Center, 275 Calyer Street,
Greenpoint, Brooklyn. Next.js 16 App Router. Runs on **port 3007**.

```bash
npm run dev -- --port 3007
```

## Architecture

- **App Router**, route groups in parentheses: `(homes)`, `(shops)`, `(contacts)`.
  A group organises files without appearing in the URL — `(shops)/shop/page.tsx`
  serves at `/shop`.
- **No dynamic route segments, no `next/headers`, no route handlers, no server
  actions.** This is what makes static export work. Adding any of them breaks it —
  see `docs/BUILD.md` in the exported snapshot.
- Styles: Sass under `public/assets/scss`, plus the brand layer at
  `src/app/clayspace-brand.scss`.
- The root `<html>` carries `clayspace-light`, which `public/assets/scss/layout/pages/_light.scss`
  keys off. **Rename it in both places or neither** — they must match.

### Where things live

| Path | What's there |
| --- | --- |
| `src/app/` | Routes. One directory per URL; groups in parentheses do not appear in the URL |
| `src/app/layout.tsx` | Root layout, site metadata, site-wide JSON-LD |
| `src/app/robots.ts` · `sitemap.ts` | Generated `/robots.txt` and `/sitemap.xml` |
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
| `src/data/` | Product and content arrays |
| `public/assets/` | Images, fonts, Sass |

## Brand

Source of truth is the R3 style guide at
`~/Desktop/clay-space-agent/clayspace-style-guide.html`.

| Rule | Value |
| --- | --- |
| Orange | `#EE552B` — not `#F95C20` |
| Ink / dark grounds | `#5D1509` oxblood |
| Ground | `#FAF1E0` cream |
| Nav rail | taupe `#6B5D54`, `min(100vw, 460px)` |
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

- **No dead code.** Every module under `src/` is reachable from a route entry
  point. Reachability was computed from an import graph rooted at `page.tsx`,
  `layout.tsx`, `robots.ts` and `sitemap.ts` — not a name heuristic, which
  produced false positives on an earlier attempt.
- **No type errors.** `typescript.ignoreBuildErrors` has been removed from
  `next.config.ts`, so type failures now break the build. Keep it that way.
- **No dead internal links.** The three CTAs that used to 404
  (`/shop-with-slider-light`, `/shop-details`, `/services`) are repointed.

### Open, and deliberate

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

## Traps that have already cost time

- **Never rewrite paths inside `self.__next_f.push(...)`.** That inline flight
  data carries absolute `/_next/` URLs. Rewriting them silently kills hydration:
  the page still renders, the console stays clean, and interactive components
  such as the nav rail simply stop responding.
- **The nav rail is the hydration canary.** After any change to the export or
  its paths, open and close it. Nothing else fails as quietly.
- **Five nav icons are built at runtime** from a template literal,
  `/assets/img/ceramic-icons/${slug}.svg`. No static analysis sees them. Exclude
  `ceramic-icons/` from any unused-asset sweep or they get deleted.
- **`next build` and `next dev` share `.next`.** Stop the dev server before
  building or the directory is corrupted.
- **Static export needs `images.unoptimized: true`.** `next/image` optimisation
  requires a server, and the export fails without it.
- **`main` and `gh-pages` are different builds.** `main` is root-relative for
  `www.clayspacebk.com`; `gh-pages` is prefixed `/clayspace-website/` for the
  Pages preview. Each is broken in the other's context. `basePath` does not
  rewrite hardcoded `/assets/` strings — those are prefixed in a post-build pass.
