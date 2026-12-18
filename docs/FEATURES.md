# Features

What the website does, area by area. Each line names where it lives. For how
it is built see [ARCHITECTURE.md](ARCHITECTURE.md); for every route see
[SITEMAP.md](SITEMAP.md).

---

## Navigation

- **Desktop mega menu** (900px and up) — a cream bar of seven branches with
  drop-down panels, plus sign-in, search and cart. `src/components/clayspace/ClayMegaMenu.tsx`
- **Mobile icon rail** (under 900px) — a 56px taupe strip of icons on the right
  edge that slides out to full names and sub-menus on hover or tap.
  `src/components/clayspace/ClayNavRail.tsx`
- Both read one information architecture: `src/components/clayspace/navData.ts`.
- **Search** overlay across pages. `src/components/search-area/SearchArea.tsx`
- **Footer** — link groups over the mailing-list signup. From the published
  snapshot's `footer` (contract v1.3) when it has one, else the built-in four
  groups (Studio, Learn, Shop, Help). Paths may carry `#fragment`; https links
  open in a new tab; links into hidden sections are dropped.
  `src/layouts/footers/ShopModernFooter.tsx`, `src/lib/content/footer.ts`

## Bookings — handed to Sawyer

- Classes, camps, TryDays, TryNight, private lessons, parties and programs gift
  cards book on Sawyer. Pages either link out or embed Sawyer's own widget.
- Ids live in `src/lib/integrations/sawyer.json`, shared with `scripts/sawyer/`.
- Classes never go in the site cart.

## Forms

- Contact, firing, commissions, Buddy Pass, materials and order requests submit
  through `submitForm()` (`src/lib/integrations/submitForm.ts`): a JSON POST to
  `NEXT_PUBLIC_FORM_ENDPOINT[_X]` when set, otherwise a pre-filled email to
  info@clayspacebk.com. A person receives it either way.
- Most request forms are one component: `ClayFormMain`.

## Membership application

- `/membership/apply` — one question per screen, with branching, a saved draft
  in the browser and work-sample uploads.
- With `NEXT_PUBLIC_MEMBERSHIP_SUBMIT_URL` set it uses its full HTTP contract
  (uploads, drafts, field errors); otherwise it falls back to email, and the
  applicant attaches samples themselves.
  `src/components/clayspace/membership/`

## Shop and café

- A cart for goods only: ceramics, clay, firing, café and merch.
  `src/provider/AppProvider.tsx`
- Checkout never takes card details: a Shopify cart permalink when
  `NEXT_PUBLIC_SHOPIFY_DOMAIN` and variant ids are set, otherwise an order
  request paid at pickup.
- Café menu with line-drawn item icons until the café is photographed.

## Sign-in

- No accounts of its own. The sign-in panel routes people to Sawyer (students
  and families), the member portal or the firing portal.
  `src/components/clayspace/ClayAuthPanel.tsx`

## Content pages

- Most pages are `ProgramMain` compositions; the studio map, team, FAQ, rules,
  journal and contact have their own components in `src/components/clayspace/`.
- The contact page shows a clay-toned map with an orange "Get directions" button.
- **Responsive published images** — a class, event or team photo published
  with `image.variants` (contract v1.3) renders with `srcset` (variants plus
  the original) and a `sizes` for its slot, so phones fetch a smaller copy.
  Without variants the `<img>` is unchanged. `src/lib/content/media.ts`

## Search engines

- Site-wide JSON-LD for the business (`src/lib/structured-data.ts`), generated
  `/robots.txt` and `/sitemap.xml`, per-page metadata.
- 67 legacy clayspacebk.com URLs survive as `noindex` signpost pages that send
  visitors to the new page.

## Design system

- Every colour, size, weight and corner comes from `@clayspace/tokens`, vendored
  in `vendor/clayspace-tokens`. CI (`scripts/check-tokens.sh`) fails on a
  hard-coded value.
- `/style-guide` shows the package as installed.

## Admin

- **Gate** — every page sits behind one admin sign-in until launch
  (`src/proxy.ts`). With `SITE_PUBLIC=1` the site is public and only
  `/admin/*` stays behind the sign-in.
- **Chooser** — after sign-in, `/admin/` offers designer mode or the live site.
- **Designer mode** — `/admin/design/`: the style guide, this sitemap and
  README, a page preview, and a prompt bar. The design agent edits colours,
  type and corners in a working copy that previews across the site for the
  designer only; the version button opens a release PR in clayspace-tokens
  (or downloads `tokens.json` to open one by hand).
  See [API.md](API.md).

## Analytics

- Plausible (`NEXT_PUBLIC_PLAUSIBLE_DOMAIN`) or GA4 (`NEXT_PUBLIC_GA`), off
  unless set. GA4 needs a consent banner and a `/privacy` update first.
