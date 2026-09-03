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

Some theme components remain in `src/components`, `src/layouts` and `src/pages`
that no page imports. See *Known state* below.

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

## Traps

**Never rewrite paths inside `self.__next_f.push(...)`.** That inline flight data
carries absolute `/_next/` URLs. Rewriting them silently kills hydration: the
page still renders, the console stays clean, and interactive components such as
the nav rail simply stop responding. This has already cost a rebuild once.

**`next build` and `next dev` share `.next`.** Stop the dev server before
building or the directory is corrupted.

**Static export needs `images.unoptimized: true`.** `next/image` optimisation
requires a server and the export fails without it.

## Known state

- **`next.config.ts` has an `eslint` key this Next version rejects** — two
  warnings on every boot. Harmless, worth removing.
- **~500 source files are not reachable from any page** — leftovers from the
  removed theme demos. A first pass at automated orphan detection produced false
  positives (it flagged `HomeMain`, `CartMain`, `CheckoutMain` as unused when
  they are not), so **do not bulk-delete based on a reachability script.** Purge
  in small batches, building after each.
- **Three CTAs point at deleted theme routes** and now 404: "Browse the shop" and
  "Tools & Clay" → `/shop-with-slider-light`; six product links → `/shop-details`;
  "Outside Firing" and "Register" → `/services`. These need real destinations.
- **No product detail route.** Six named products all linked to one template page.
- **Font licences unresolved** — the stylesheets declare Font Awesome *Pro* and
  Duotone families, and `Platform` is a Commercial Type face. Neither is cleared
  for redistribution. See `docs/ATTRIBUTION.md` in the exported snapshot.
- **Assets optimised 3 Sep 2026: 185 MB -> 70 MB.** Removed `cs-legecy-img/`
  (33 MB of unreferenced duplicates of `img/classes/`) and both `.mov` files
  (47 MB; the `.mp4` versions are the ones referenced). Large JPEGs were capped
  at 2400px and re-encoded at q82 — two were untouched camera originals at
  6000x4000. Five photographic PNGs carrying no real alpha became JPEGs, with
  their references rewritten across `.tsx`/`.scss`.
  **Keep new photography under ~2400px and use JPEG for photographs — a
  photograph stored as PNG cost 3.9 MB where 0.35 MB was indistinguishable.**
  The lossless masters (`clayspace-website/home3.png`, `homev3.png`) sit outside
  this repo and stay PNG deliberately.
