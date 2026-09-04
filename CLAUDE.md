# Clay Space — website (`clayspace-web`)

Marketing and commerce site for Clay Space Ceramic Center, 275 Calyer Street,
Greenpoint, Brooklyn. Next.js 16 App Router. Runs on **port 3007**.

```bash
npm run dev -- --port 3007
```

## Origin

Built on a purchased Next.js theme. The theme's demo pages have been removed and
its branding stripped — **the project is Clay Space's, and nothing user-facing
should reference the theme by name.** If you find a stray reference in a title,
class, comment or copyright line, remove it rather than working around it.

The theme's unreachable components were removed in September 2026: 558 modules,
719 source files down to 162. Everything remaining is reachable from a route.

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

`ClayNavRail.tsx` is the site's real information architecture: five branches
(Membership, Classes, Shop, Events, About) plus Login / Search / Home and a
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
- **Nothing can be bought, booked or submitted.** Every form shows a
  confirmation and posts nowhere. This is the launch gate, not a bug to find.
- **Font licences are resolved.** Font Awesome, Platform, Mango Grotesque,
  Clash Display and Dirtyline were removed — 96 font files and a 456 KB
  stylesheet. Only **Apfel Grotezk** is self-hosted (SIL OFL, licence text
  alongside); everything else is Google Fonts via `next/font`. Every removed
  family now resolves to **Space Grotesk** through the `$font-family` map in
  `public/assets/scss/utils/_typography.scss`.
  The site rendered exactly **three** Font Awesome icons; they are now inline
  SVG in `src/components/clayspace/Icons.tsx`. Do not reintroduce an icon font
  for a handful of glyphs.
- **Café photography is a placeholder.** The menu copy is real; the pictures are
  one brand placeholder standing in until the café is shot.
- **The phone number is a placeholder** — `XXX-XXX-XXXX` on the contact page,
  pending a real studio line. It is deliberately **not** in the structured data:
  that is machine-read, and a fake number there is worse than none. Add
  `telephone` to `structured-data.ts` when the real number exists.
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
