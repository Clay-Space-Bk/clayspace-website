# Clay Space — website

Marketing and commerce site for Clay Space, a ceramic center at 275 Calyer Street,
Greenpoint, Brooklyn. Originally built on a purchased Next.js theme, since stripped back to Clay Space
content, brand and components. **No third-party theme or author references remain
anywhere in this repo** — see the de-branding commit.

---

## Where things live

```
Clay-Space-Platform/
├── clayspace-website/
│   ├── clayspace-web/            ← this project
│   ├── homev3.png                 hero illustration (source)
│   ├── home3.png                  storefront photo (source)
│   ├── Clay Space Website Content.pdf      live-site content export, 243pp
│   └── Clay Space Brand Exploration R3.pdf brand deck, direction locked
├── clayspace-admin/               separate app, runs on :3000
└── data-private/
```

Inside `clayspace-web/`:

| Path | What's there |
|---|---|
| `src/app/page.tsx` | Home page |
| `src/app/(shops)/` | All Clay Space routes |
| `src/app/clayspace-brand.scss` | **Brand layer** — palette, type, `.cs-brand` scope |
| `src/components/clayspace/` | All Clay Space components |
| `src/pages/homes/startup-agency/` | Home page composition |
| `public/assets/img/clayspace/` | Photography, illustrations, icons |
| `public/assets/fonts/` | Apfel Grotezk (4 weights, SIL OFL) |
| `STYLE-GUIDE.md` | Brand and component reference |

All 42 remaining pages are Clay Space pages. The theme's 75 demo routes were
deleted; some of its unreferenced *components* still sit in `src/components`,
`src/layouts` and `src/pages` — see "Remaining".

## Version control

This is the first repo for this site. `git init` on 3 Sep 2026; the initial
commit captures the inherited state before any cleanup, so anything removed
since is recoverable.

## Running it

```bash
npm install
npm run dev
```

Serves on **:3007** (`:3000` is taken by `clayspace-admin`). `.claude/launch.json`
at the repo root points the preview here.

> **Note:** `AGENTS.md` warns this is a newer Next.js than most references assume.
> Check `node_modules/next/dist/docs/` before relying on remembered APIs.

---

## Work breakdown

### ✅ Complete

**1 · Foundation**
- 1.1 Template audited, home page identified and rebuilt
- 1.2 Dev server on :3007, preview config
- 1.3 Content sourced from the 243-page live-site export

**2 · Brand system** — *Brand Exploration R3, direction locked*
- 2.1 Palette extracted from the deck (15 colours sampled from artwork — the deck carries no hex list)
- 2.2 Apfel Grotezk installed, 4 weights, licence included
- 2.3 `.cs-brand` scope layer re-pointing the template's own custom properties
- 2.4 Serif removed site-wide; one grotesk throughout
- 2.5 `ClayCutout` — SVG-mask vessel windows over photography
- 2.6 Icon set recoloured from the existing ceramic line-art

**3 · Home page**
- 3.1 Hero: illustration background at 25% strength, H1, CTA
- 3.2 Quote / video section
- 3.3 `ClayClassCards` — four pinned, stacking cards with cutouts
- 3.4 Gallery, testimonials, workshops, amenities, counters, journal, CTA
- 3.5 Promoted to `/`, old showcase redirected, animations re-keyed

**4 · Site chrome**
- 4.1 `ClayNavRail` — right rail, five top-level items, cart
- 4.2 `ClayAuthPanel` — sign in / sign up drawer, federated options
- 4.3 Cart drawer matched to the same 460px geometry
- 4.4 Footer: address, hours, inboxes, Instagram, mailing list

**5 · Content pages**
- 5.1 Adults: classes, workshops
- 5.2 Kids: camps hub + after-school, clay camp, trydays, clay date, private lessons
- 5.3 Membership rebuilt on the shared card pattern with a real path to purchase
- 5.4 About, team, FAQ (24), careers, contact, journal, events
- 5.5 Centered in Equity
- 5.6 Forms: membership application, firing inquiry, commissions

### ⬜ Remaining

**6 · Backend — blocks launch**
- 6.1 Wire the 3 request forms to an endpoint or inbox
- 6.2 Mailing list → EmailOctopus (what the live site uses)
- 6.3 Auth: sign in / sign up / password reset. Google, Apple and Facebook buttons are UI only
- 6.4 Checkout → payment processor
- 6.5 Class registration — live site uses Sawyer for kids' programmes
- 6.6 Contact form delivery

**7 · Content gaps**
- 7.1 Events: 8 built vs 20 live
- 7.2 Member Gallery (20 images) on Our Story
- 7.3 COVID-19 protocols page — in the live global footer
- 7.4 Team: verify 43 entries against the live page
- 7.5 Resolve bench-time contradiction — live site says 3 hrs/week on Amenities, 4 hrs/week on Classes

**8 · Template cleanup** — *mostly done*
- ✅ 8.1 75 theme demo routes deleted; 117 pages → 42
- ✅ 8.2 `/shop-details` removed; `/shop`, `/wishlist`, `/my-account` retitled and kept
- ✅ 8.3 `/home-2` removed
- ⬜ 8.4 Decide: `/outside-firing-portal` vs `/firing-inquiry` — both still exist
- ⬜ 8.5 Four redirect stubs remain, currently anchors into other pages:
  `/amenities` → `/about#amenities`, `/our-story` → `/about#story`,
  `/trynight` → `/classes`, `/private-lessons-events` → `/events`.
  Promote to real pages or keep as-is. (`/services` was a theme route, now deleted.)
- ⬜ 8.6 **~500 theme components in `src/components`, `src/layouts`, `src/pages` are
  unreachable from any page.** Do not bulk-delete from a reachability script — a
  first attempt produced false positives (`HomeMain`, `CartMain`, `CheckoutMain`).
  Purge in small batches, building after each.
- ⬜ 8.7 Three CTAs now point at deleted routes and 404: "Browse the shop" and
  "Tools & Clay" → `/shop-with-slider-light`; six product links → `/shop-details`;
  "Outside Firing" and "Register" → `/services`. They need real destinations.
- ⬜ 8.8 **No product detail route** — six named products shared one template page.

**9 · Pre-launch**
- 9.1 Replace placeholder YouTube ID `VCPGMjCW0is` in the video section
- 9.2 Fix `next.config.ts` — deprecated `eslint` key, rejected by Next 16.3
- 9.3 Pre-existing type errors in `CeramicsMain.tsx` and `MainMobileMenu.tsx`
- 9.4 Accessibility pass: focus states, contrast, keyboard nav on all three drawers
- 9.5 Real metadata and OG images per route
- 9.6 Analytics
- 9.7 Cross-browser and device testing
- 9.8 Confirm social handles beyond Instagram (`@clayspace_bk` is the only verified one)

---

## Before launch — the short list

**Font licences are unresolved and block distribution.** The stylesheets declare
Font Awesome *Pro* and Duotone families, and `Platform` is a Commercial Type
face. Both arrived with the theme; neither is cleared for redistribution.
See `docs/ATTRIBUTION.md` in the exported snapshot.

Nothing on the site can currently be **bought, booked or submitted**. Every form
shows a confirmation and posts nowhere. That's item 6 and it's the whole gate.

After that: the content gaps (7), then the polish in 9. Template cleanup (8) is
largely done.

---

## Conventions

- **Brand tokens** live in `clayspace-brand.scss` under `.cs-brand`. Prefer
  `var(--cs-*)` over hex.
- **Global-but-branded** styles (cart drawer, footer, mailing list) live in
  `globals.scss` deliberately outside `.cs-brand` — those components render on
  pages that don't carry the scope class.
- Some overrides need `!important`. The template's rules load from `main.scss`,
  forwarded first, and are equally specific.
- `ProgramMain` drives most content pages. Pass `href` on an item for a card that
  links out instead of adding to cart.
- `ClayFormMain` drives request forms.
