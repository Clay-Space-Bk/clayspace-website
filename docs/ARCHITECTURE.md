# Architecture

Why the site is shaped the way it is, and what you are allowed to change.

---

## 1 · Static export is the load-bearing decision

`next.config.ts`:

```ts
output: "export",
trailingSlash: true,
images: { unoptimized: true },
```

`npm run build` compiles every route to HTML in `out/`. There is no Node
process in production — the site is a directory of files behind a CDN.

That makes hosting trivial and the site very hard to break in production. In
exchange, four Next features are unavailable, and the build **fails** rather
than degrading quietly if you add one:

| Not available | Why | If you really need it |
|---|---|---|
| Dynamic segments `[slug]` | Nothing exists at request time to resolve them | `generateStaticParams` prerenders a known set. That works — it is how a product detail route would be built |
| Route handlers `route.ts` | They are server endpoints | Call the Studio ONE API from the client instead |
| Server actions | Same | Same |
| `next/headers`, `cookies()`, `draftMode()` | There is no request | Read from the client after hydration |

`images: { unoptimized: true }` is not optional: `next/image` optimisation
needs a server, and the export fails without it. `trailingSlash: true` means
`/about` is emitted as `out/about/index.html`, which is what a plain file
server wants.

**If you decide the site needs a server**, that is a real architecture change —
new hosting, new deploy pipeline, new security surface. It is a conversation,
not a config edit.

## 2 · Routing

App Router. One directory per URL under `src/app/`, each with a `page.tsx`.

Directories in parentheses are **route groups** — they organise files without
appearing in the URL:

```
src/app/(shops)/classes/page.tsx   →   /classes
src/app/(contacts)/contact/page.tsx →  /contact
src/app/page.tsx                    →  /
```

There are two groups, `(shops)` and `(contacts)`. The names are historical and
mean nothing semantically; `(shops)` holds most of the site. Don't read intent
into them, and don't reorganise them for tidiness — the churn buys nothing.

`src/app/robots.ts` and `src/app/sitemap.ts` generate `/robots.txt` and
`/sitemap.xml`. Both carry `export const dynamic = "force-static"`, which
`output: "export"` requires. The sitemap lists 27 content routes — the four
redirect stubs and the utility pages are deliberately excluded.

## 3 · Composition

Pages are thin. A route's `page.tsx` sets metadata and renders a composition:

```
page.tsx  →  a *Main component in src/components/clayspace/
```

Two components do most of the work across the site:

- **`ProgramMain`** drives most content pages — classes, workshops, camps,
  membership, ceramics. Pass it a config object of sections and cards. Pass
  `href` on an item to make a card that links out instead of adding to cart.
- **`ClayFormMain`** drives the request forms — membership application, firing
  inquiry, commissions, contact.

The home page is the exception: `src/components/pages/ClaySpaceHome.tsx`
composes about a dozen section components in order. If you are changing the
home page, that file is the map.

## 4 · Styling, in three layers

Order matters, because the layers are equally specific and the later one wins.

1. **`public/assets/scss/`** — the base Sass layer. ~89 partials, forwarded
   through `main.scss`. Grid, typography scale, component skeletons.
2. **`src/app/clayspace-brand.scss`** — the brand layer. It `@use`s
   `@clayspace/tokens` for the palette, declares this site's `@font-face`
   blocks, and re-points the base layer's custom properties under `.cs-brand`.

   **The palette is not defined here.** `@clayspace/tokens` is a separate,
   public repository shared with the admin app: one `tokens.json`, generated
   into CSS, Sass and TypeScript. It exists because the palette used to live in
   three places across two repositories and had already drifted — the same
   typeface was registered under two family names, so the admin was silently
   falling back to Helvetica. Change a colour there, not here.

   Two mechanical traps. The `@use` must sit above every other rule in the file,
   including the `@font-face` blocks, because Sass requires it. And Sass
   resolves bare specifiers against its load paths and ignores a package's
   `exports` map, so `next.config.ts` puts `node_modules` on
   `sassOptions.loadPaths` — without it the import fails no matter how the
   package is written.
3. **`src/app/globals.scss`** — global styles, plus branded components that
   render *outside* the `.cs-brand` scope (cart drawer, footer, mailing list),
   which is why they can't live in layer 2.

`clayspace-brand.scss` is `@use`d by `globals.scss`, which `layout.tsx` imports.

The root `<html>` carries the class **`clayspace-light`**, which
`public/assets/scss/layout/pages/_light.scss` keys off. **Rename it in both
places or neither.** They must match or the light theme silently stops
applying.

Some overrides need `!important`. That is not laziness: the base rules are
forwarded first from `main.scss` and are equally specific, so specificity alone
cannot win.

## 5 · Fonts

One self-hosted family — **Apfel Grotezk**, four weights, SIL Open Font
License, licence text alongside in `public/assets/fonts/`. Everything else is
Google Fonts fetched by `next/font`, subset at build time.

The Sass `$font-family` map in `public/assets/scss/utils/_typography.scss` is
emitted as `--tp-ff-*` custom properties by an `@each` loop in `_root.scss`.
Several families that the base layer names — `mango-*`, `clash-*`, `platform`,
`dirtyline` — were removed for licensing and now all resolve to **Space
Grotesk**, the closest Google-hosted match to Apfel Grotezk. Adding a new name
to that map is how you introduce a face; there is no second place to register
it.

There is **no icon font**. The site rendered exactly three Font Awesome icons
for a 456 KB stylesheet and an unresolved Pro licence; they are now inline SVG
in `src/components/clayspace/Icons.tsx`. Don't reintroduce one for a handful of
glyphs. Full history in [../ATTRIBUTION.md](../ATTRIBUTION.md).

## 6 · Data

`src/data/` holds plain TypeScript arrays — products, journal posts,
testimonials. Editing a file and rebuilding is the publishing workflow.
Classes, the team, the nav labels and some page copy can instead be published
from Studio ONE — see "Published content" below.

**Every array is selected by `id`, never by array position.** This is load
bearing. These files previously used `slice(19, 22)` and friends, so deleting
any earlier entry silently changed which items the home page displayed. If you
add a selector, select by id and say so in a comment, as the existing ones do.

### Published content from Studio ONE

Classes, workshops, camps, events, the team, the nav's labels and a few
blocks of page copy can come from a **published snapshot** that Studio ONE
writes. The shape is the contract in
[`contracts/website-content.schema.json`](contracts/website-content.schema.json)
(JSON Schema 2020-12, v1.3), shared with Studio ONE — change it there, by
agreement, never here alone. Published content only: no drafts, no member
data, no credentials.

**When it is read.** At build time, once per build process, by
`src/lib/content/load.ts`. Nothing is fetched in the browser; the export is
still a directory of files, and a published change goes live with the next
build. Two server-only settings (never `NEXT_PUBLIC_`):

| Variable | Meaning |
|---|---|
| `CONTENT_SNAPSHOT_URL` | https URL of the published snapshot JSON |
| `CONTENT_SNAPSHOT_FILE` | a local snapshot file, for dev and tests. Wins if both are set |
| `CONTENT_SNAPSHOT_TOKEN` | **preview deploy only**: bearer token for Studio ONE's **private** Blob store. Sent as `Authorization: Bearer …` on the snapshot GET, and on a redirect only to the same origin — never to another host; https only (loopback allowed for tests); never logged. Without it a private store answers 403, which fails the build like any non-200 |
| `CONTENT_STRICT` | `1`: a bad `CONTENT_SNAPSHOT_FILE` fails the build too (dev/CI) |
| `CONTENT_ALLOW_PREVIEW` | `1` on the **preview deploy only**: accept a `kind: "preview"` snapshot |
| `CONTENT_ALLOW_FALLBACK` | **emergency override**: `1` builds from the built-in content when the snapshot fails, instead of failing. Remove it afterwards |

**Fail loud when a URL is set (WBS N5).** `resolveContent()` never throws:
no setting, a network error, a non-200, a body that isn't JSON, or one that
fails the schema each resolve to the built-in content
(`src/lib/content/fallback.ts`) with a reason. `loadContent()` then applies
the policy in `src/lib/content/policy.ts`:

| Configured | Snapshot can't be used | Why |
|---|---|---|
| nothing | built-in content, one `[content]` line | dev, CI, forks: exactly the site before snapshots |
| `CONTENT_SNAPSHOT_URL` (production) | **the build fails** (non-zero exit, red Vercel deploy) | a site that silently went back to old content is worse than a failed deploy: the last good deploy stays live |
| `CONTENT_SNAPSHOT_FILE` (dev) | built-in content with a warning; **fails** with `CONTENT_STRICT=1` | local work shouldn't be blocked by a broken file |
| any + `CONTENT_ALLOW_FALLBACK=1` | built-in content and a loud warning | emergency only — e.g. Blob is down and a code fix must ship |

A snapshot with `kind: "preview"` (contract v1.2) carries drafts. It is
refused — treated as unusable, so it fails a URL build — unless
`CONTENT_ALLOW_PREVIEW=1`, which only the preview deploy sets. The build log
says what happened:

```
[content] Using snapshot 2027-spring-01 from CONTENT_SNAPSHOT_URL, published … by ….
[content] Build stopped: CONTENT_SNAPSHOT_URL (https://…) answered HTTP 404.
[content] CONTENT_SNAPSHOT_URL is set, so a snapshot that cannot be used fails the build … set CONTENT_ALLOW_FALLBACK=1 …
```

The error rejects `loadContent()`, so every page that awaits it fails to
prerender and `next build` exits 1.

**The preview deploy (WBS N2).** Studio ONE writes the preview snapshot to a
separate **private** Vercel Blob store and fires the preview deploy hook. The
preview build fetches
`https://<store>.private.blob.vercel-storage.com/website/preview/latest.json`
with the store's token (Vercel's private storage takes
`Authorization: Bearer <BLOB_READ_WRITE_TOKEN>`). A private blob URL is a plain
URL, not a signed query, so `?build=<ms>` is still appended. Setup in Vercel →
clayspace-website → Settings → Environment Variables:

| Variable | Environment | Value |
|---|---|---|
| `CONTENT_SNAPSHOT_URL` | **Preview**, branch **`preview`** only | the private store's `…/website/preview/latest.json` |
| `CONTENT_SNAPSHOT_TOKEN` | **Preview**, branch **`preview`** only (sensitive) | the private store's read-write token |
| `CONTENT_ALLOW_PREVIEW` | **Preview**, branch **`preview`** only | `1` |

**None of the three in Production** — production reads the public published
store's URL without a token, and refuses `kind: "preview"`. The preview deploy
hook must target branch `preview`. Tests: `tests/content/private-token.test.ts`
(token sent when set, absent when unset, kept on a same-origin redirect,
dropped on a cross-host one, 403 fails the build).

**Which snapshot is live.** Every page carries
`<meta name="content-snapshot" content="<snapshotId>">` and
`<meta name="content-snapshot-kind" content="published|preview|builtin">`
(the root layout's `generateMetadata`; `builtin` for the built-in content),
and the build writes `/content-snapshot.json` —
`{ "snapshotId", "publishedAt", "kind" }`, `publishedAt` null for built-in —
from a `force-static` GET handler (`src/app/content-snapshot.json/route.ts`),
prerendered to `out/content-snapshot.json`. Studio ONE reads either to show
which snapshot the site is serving. Before launch the pages sit behind the
admin gate on Vercel like every other path, but GET/HEAD of exactly
`/content-snapshot.json` is public in both modes (`ALWAYS_PUBLIC_FILES` in
`src/lib/gate.ts`; it holds no secrets), so the readback works pre-launch.
Shape and rules: [API.md](API.md#which-content-is-live--get-content-snapshotjson).

Only the URL's origin is logged, so a signed URL's token stays out of build
logs.

**Stale CDN copies.** Studio ONE overwrites one fixed Vercel Blob pathname and
calls the deploy hook straight away, and Blob's CDN can keep serving the
previous copy for up to about 60 seconds. So the loader requests
`CONTENT_SNAPSHOT_URL` with `?build=<build time in ms>` appended
(`cacheBustedUrl` in `load.ts`), and carries it across redirects. It leaves the
URL as given when it already has a `build` parameter (pinned on purpose) or
looks signed (`sig`, `token`, `credential`, `expires`, `X-Amz-*`, `X-Goog-*`
parameters), since an extra parameter can break a signature. The loader uses a plain `node:https` GET, not `fetch`: Next keeps
build-time `fetch` responses in `.next/cache` across builds, which would
serve an old snapshot, and opting out would make the pages dynamic.

In `next dev` the snapshot is read once per server start — restart it to
pick up a changed file. "Upcoming" events are filtered against the build
time, so a past event stays listed until the next build — the daily rebuild
(below) drops it overnight.

**Empty collections.** A valid snapshot is authoritative for what it carries,
with one rule: an **empty `classes`, `team` or `nav` array means "use the
built-in ones"** for that collection, and the build log says so in one more
line:

```
[content] Snapshot 2027-spring-01 has no classes, team: using the built-in ones (EMPTY_MEANS_BUILTIN).
```

An empty `events` array is just no events: `/events` renders without its
"Upcoming" section. This was decided by the coordinator and is pending
Chris's confirmation; it lives in one list, `EMPTY_MEANS_BUILTIN` in
`src/lib/content/load.ts` (applied by `fillEmptyCollections`). Taking
`classes` or `team` out of the list makes an empty array mean "none" — no
cards, no team. `nav` falls back regardless, in `resolveNav`, because a site
with no nav is never what anyone meant. `footer` (v1.3) is in the list too; it
is optional, and an absent footer also means the built-in one (`resolveFooter`
in `src/lib/content/footer.ts`), without a log line, since every earlier
snapshot lacks it.

The rule is all-or-nothing per collection: only an **empty** list falls back.
Once a snapshot carries even one class, the built-in classes no longer show
anywhere — a snapshot holding only a workshop leaves `/classes`, `/clay-camp`
and `/after-school-program` with no cards. The same goes for one person in
`team` or one item in `nav`. Studio ONE should publish the whole list, which
is why it starts from an import of the built-in content (below).

**Where each kind of content lives now**

| Content | Built-in (fallback) | Rendered by | Selected by |
|---|---|---|---|
| Classes, workshops, camps, after-school | `src/lib/content/builtin/classes.ts` | `/classes`, `/workshops`, `/clay-camp`, `/after-school-program` | `audience` + `category`, sorted by `order` (table in that file). Never by id. A published `image` renders as an `<img>` with its `alt` in the card tile; `body` is the hover detail |
| Team | `src/lib/content/builtin/team.ts` | `/team`, `/about#team` (the "Admin Team" group) | `group` and `pronouns` from the snapshot (v1.1); when absent, code-side from `TEAM_META` via `teamMetaFor` — by person `id`, else name + role, else a name only one built-in person has (Studio ONE's ids are UUIDs). Groups render in the built-in order, then new group names in order of their first person, then a trailing "Team" group for unmatched people with no group. An empty `pronouns` string shows none. A published `photo` (an `<img>` with its `alt`) and `bio` render in the person's cell (`TeamExtras.tsx`) |
| Events | none — see below | `/events` "Upcoming" section, only if an event hasn't ended by build time | sorted and filtered by `startsAt`; the card shows `whenLabel` (v1.1) when it is non-blank, else the formatted `startsAt`. `image` renders as an `<img>` with its `alt`; `body` sits behind a "Details" disclosure |
| Nav | `src/components/clayspace/navData.ts` (as a snapshot: `src/lib/content/builtin/nav.ts`) | `ClayNavRail`, `ClayMegaMenu`, via `NavContext` from `src/app/layout.tsx` | snapshot sets labels, order, links (paths may end in `#fragment`, v1.1); icons, blurbs, photos, CTAs and sub-menu groups stay code-side. A published item finds its built-in one by id, else by normalized href (no trailing slash; top level ignores the `#fragment`, children keep it; only if exactly one built-in item has it), else by the slug of its label (`resolveNav`). Studio ONE's ids are UUIDs, so the id alone is never relied on |
| Page copy | `COPY_SLOTS` in `src/lib/content/slots.ts` (and inline at each use) | see slots below | `pages[].path` + block key |
| Page SEO | `SEO_PAGES` in `src/lib/content/slots.ts` | the page's `<title>`, description, Open Graph, Twitter card | `pages[].path` → `seo` |
| Footer (v1.3) | `src/lib/content/builtin/footer.ts` | `ShopModernFooter` via `FooterContext` (provided by the root layout only when published) | `resolveFooter` (`footer.ts`): groups and links by `order`; nav's href rules; links into hidden sections dropped. Empty or absent → built-in |

The recurring list on `/events` ("Annual & recurring") stays page copy: it
has no dates. Studio ONE can publish a recurring event with `whenLabel`
("Every Friday, 7pm"), but `startsAt` is still required — the next
occurrence — so the site can sort it and drop it once it has passed.

The fallback snapshot carries the full built-in nav (`builtinNav`, derived
from `navData.ts`; a branch's required `href` is its CTA link, children's ids
are their slugged labels) and the team with groups and pronouns. Resolving
that nav gives back `navData.ts` exactly, so a build without a snapshot
renders the same markup as before.

**Page copy slots (WBS N4).** Every editable piece of text is catalogued in
`src/lib/content/slots.ts` (`COPY_SLOTS`: path, key, label, maxLength,
fallback, `multiline`, and for a slot inside a section either `sectionKey` —
its key in the section catalog, on pages that have one — or, on ProgramMain
pages without a catalog (`/clay-camp`, `/after-school-program`), the
built-in `section` heading). `npm run content:slots` prints the catalog as JSON —
copy slots plus the SEO pages and limits — so Studio ONE offers exactly
these. 29 slots on 12 pages:

| Path | Keys |
|---|---|
| `/` | `hero.title` (multiline), `amenities.body` (multiline) |
| `/classes` | `hero.title`, `lede` (empty today: publishing one adds the paragraph), `privateLessons.body` |
| `/workshops` | `hero.title`, `lede` |
| `/clay-camp` | `hero.title`, `lede`, `whatToExpect.body` |
| `/after-school-program` | `hero.title`, `lede`, `semester.body` |
| `/events` | `hero.title`, `lede`, `hostWithUs.body` |
| `/membership` | `hero.title`, `lede`, `beforeYouApply.body` |
| `/about` | `hero.title`, `story.heading`, `story.body` |
| `/team` | `hero.title`, `lede` |
| `/cafe` | `hero.title` |
| `/contact` | `hero.title`, `visit.heading` |
| `/shop` | `hero.title`, `lede` |

Not slots, on purpose: legal and policy text (cancellations, refunds, fees),
prices, booking and ticket links. In a multiline slot `\n` is a line break.
`maxLength` is the editor's limit (Studio ONE enforces it; the site renders
what the contract allows). Blank values count as unset.

How pages read them: `copy(path, key, fallback)` for one string in a server
component; `programCopyFrom()` on ProgramMain pages (H1, lede, section
bodies found by section key, else by built-in heading — called *before*
`programSectionsFrom`, while sections still carry their keys, so a slot
follows its section through a reorder and a hidden section takes its slot
with it); and for client components
`pageCopy(path)` → only the *published* values, passed with
`{...copyProps(values)}` so the prop is absent when nothing is published,
read with `slotText(copy)(key, fallback)` from `slot-text.tsx`. Absent props
keep the HTML and its flight data exactly as before.

To add a slot: choose a key matching `^[a-z][a-zA-Z0-9.]{0,60}$`, add it to
`COPY_SLOTS` with today's text as `fallback`, and read it as above. `npm
test` fails if a fallback isn't found in the code; `npm run check:slots --
out` (in CI, after the build) fails if it isn't what the export shows; with
`--snapshot tests/fixtures/content/valid-all-slots.json` on a build from
that file, it checks every slot and SEO field round-trips to the page.

**Page SEO (WBS X3).** `pages[].seo { title ≤70, description ≤160, image }`
overrides a page's metadata. Each SEO page exports
`generateMetadata = () => pageMetadata("/path")` (`src/lib/content/seo.ts`).
Nothing published → exactly the built-in title and description, with the
root layout's Open Graph and Twitter blocks as before. Published → the
title and description replace `<title>`, `description`, `og:*` and
`twitter:*`; `image` becomes `og:image` and `twitter:image` with its `alt`
(otherwise the site default image and alt); `og:url` is the page's URL.
Static: `generateMetadata` is prerendered. Every built-in title and
description fits the contract's limits (`npm test`); `/about`'s was 161
characters and lost one "and" to fit.

**Page sections (v1.2).** `pages[].sections` — `[{key, visible, order}]` —
reorders and hides the sections a page already renders. The keys are the
catalog in `src/lib/content/sections.ts` (`SECTION_PAGES`);
`npm run content:sections` prints it as JSON (`path`, `key`, `label`,
`locked`, optional `note`) and is what Studio ONE should offer. Pages: `/`,
`/classes`, `/about`, `/membership`, `/events`, `/cafe`.

- Unknown keys are ignored, with one `[content]` line per key and build process.
- **Locked** sections are always shown in their built-in place: every page's
  `hero` (it holds the page's only `<h1>`; on ProgramMain pages it includes
  the lede) and `/classes`' `book` (the Sawyer schedule every class card
  without its own booking link points at, `#book`). Hiding everything else
  still leaves a heading.
- Listed sections are sorted by `order` (ties keep built-in order) into the
  places the listed sections held; sections the snapshot does not list keep
  their built-in position. `visible: false` removes the section.
- A page with no `sections` (or entries that change nothing) gets no new
  props at all, so its HTML is exactly the built-in page.

How it is wired: ProgramMain pages give each section a `key`
(`ProgramPage<"/path">` types it against the catalog) and pass their data
through `programSectionsFrom`, which strips the keys, applies the plan, and
gives a moved section `imgIndex` (its built-in position) so its cards keep
their studio photos; a key missing from the catalog fails the build. Client
pages (`ClaySpaceHome`, `AboutMain`, `CafePageMain`) receive an optional
`sections` key list computed by `sectionOrder` in the page's server component
and render through `<Sections>` (`src/components/clayspace/Sections.tsx`,
fragments only), whose map is typed `Record<SectionKey<"/path">, ReactNode>`
— a missing or extra key does not compile. Adding a section: add it to
`SECTION_PAGES` in built-in order, give it its key in the page, and tell
Studio ONE (`npm run content:sections`).

Sections with an element id carry it as `anchor` in the catalog. Hiding one
removes the nav's links into it: `hiddenAnchors(snapshot)` lists
`/path#anchor` for every hidden anchored section and the root layout passes
it to `resolveNav`, which drops sub-menu items pointing there (built-in or
published, matched by normalised href), points a branch CTA or top-level
link at the page without its `#fragment`, and turns a branch whose sub-menu
empties (all three café sections hidden) into a plain link to its page.
With nothing hidden the nav is returned untouched. Legacy signpost pages
(`/our-story`, `/amenities`, …) still point at the fragment and land at the
top of the page when it is hidden.

Both catalogs are committed as generated JSON in
`documents/admin-control/catalogs/` for Studio ONE; CI fails if they are
out of date.

**Responsive images (v1.3).** A snapshot image may carry `variants`
(≤8 resized copies, https). Wherever a snapshot image renders as an `<img>`
— class and event tiles (`ProgramMain`), team photos (`TeamExtras`) — it
gets `srcset` from the variants plus the original and a `sizes` for its slot
(`src/lib/content/media.ts`, `IMAGE_SIZES`). `images.unoptimized` stays; no
variants → the `<img>` is exactly as before. Tests:
`tests/content/media.test.ts`; `check:slots --snapshot` checks every rendered
snapshot `<img>`.

**Scheduled publishing and the daily rebuild (v1.2).** A class, event or
person with `visibleFrom` later than the build's clock is left out
(`isVisible` in `select.ts`, applied by `classesFor`, `upcomingEvents` and
`teamGroups`). Studio ONE publishes a scheduled item early with its
`visibleFrom`; it appears with the first build after that time. An item
hidden this way does not trigger the empty-collection rule: if every class
is scheduled, none show. Write `visibleFrom` with an offset
(`2027-01-05T00:00:00-05:00`), which is what a New York midnight means.

The site rebuilds itself once a day at **00:17 America/New_York**:
`.github/workflows/daily-rebuild.yml` runs `scripts/cron/daily-rebuild.mjs`,
which POSTs a Vercel deploy hook. GitHub cron is UTC-only, so the workflow has
two schedules (04:17 and 05:17 UTC); the script fires only for the one that
is 00:17 in New York on that date (EDT or EST) — judged from the schedule
GitHub reports, not the clock, so a late-started run still fires and the
other still skips. Manual runs ("Run workflow", optional dry run) always
fire. The hook URL is never printed; 5xx and network errors retry twice, a
4xx fails at once, and a failed run shows red in Actions (GitHub emails the
person who last edited the schedule in the workflow file). `tests/cron.test.ts` checks the
two schedules and `REBUILD_AT` agree for every day of a year.

Why GitHub Actions rather than a Vercel Cron calling an endpoint in
`src/proxy.ts`: the trigger does not depend on the thing it rebuilds (a broken
deploy or proxy cannot stop the next rebuild); there is no new public
endpoint to protect with a `CRON_SECRET`; Vercel Cron does not retry, runs
only against the production deployment, and on the Hobby plan fires
anywhere within the scheduled hour; and a run can be started or dry-run by
hand from the Actions tab, with its log kept. The cost: GitHub may start a
scheduled run late at busy times (the decision does not depend on it), and
schedules run only from `main`.

Setup (once, by the repo/Vercel owner):

1. Vercel → project → Settings → Git → **Deploy Hooks**: create a hook named
   `daily-rebuild` for branch `main`. Keep it separate from Studio ONE's
   publish hook (`WEBSITE_DEPLOY_HOOK_URL`) so either can be revoked alone.
2. GitHub → this repo → Settings → Secrets and variables → Actions → **New
   repository secret** `VERCEL_DEPLOY_HOOK_URL` = that URL.
3. Merge to `main` (schedules only run from the default branch), then
   Actions → daily-rebuild → **Run workflow** once with "dry run" ticked, and
   once without: a new production deployment should appear in Vercel.

To change the time, edit both `cron:` lines and `REBUILD_AT` in the workflow
together; `npm test` fails if they disagree.

**Checking a snapshot.** `npm run check:content -- snapshot.json` validates
any file against the contract. `npm run content:fallback` prints the built-in
content as a full snapshot — classes, team with groups and pronouns, nav —
which validates against the contract. It is the file Studio ONE's import
script is meant to take (`npm run website:import -- <file>` in
clayspace-admin, on its own branch at the time of writing), so the first
publish starts from today's site rather than an empty list; the site itself
writes nothing to Studio ONE. `npm test` covers the loader, and CI runs both.

`tests/fixtures/content/studio-one-dry-run.json` is real output of Studio
ONE's publish code, UUID ids and all. `npm test` resolves it against the
built-in nav, team and classes; to check a whole export, build with
`CONTENT_SNAPSHOT_FILE` pointing at it and compare the nav icons with a build
of `main`:
`npm run check:nav-icons -- out/index.html <main>/out/index.html`.

## 7 · SEO and structured data

`src/lib/structured-data.ts` is the business as machine-readable data:
`LocalBusiness` + `EducationalOrganization` + `WebSite` on every page, plus
`FAQPage` on `/faq`. `src/components/seo/JsonLd.tsx` renders a block.

It deliberately omits `telephone`. The contact page carries a placeholder
number; structured data is machine-read, and a fake number there is worse than
none. Add `telephone` when a real studio line exists.

## 8 · Navigation

`src/components/clayspace/ClayNavRail.tsx` is the site's real information
architecture: five branches — Membership, Classes, Shop, Events, About — plus
Login, Search and Home, and a pinned cart row.

Under 900px it is always on screen as a 56px strip of icons pinned to the
right edge (`--clay-rail-w`; the body keeps a matching right gutter). Hovering
it with a mouse, tapping it, or tapping the floating logo slides it open to
`min(100vw - 48px, 460px)` with labels and sub-menus. That open width is
deliberately matched to Studio ONE's admin nav. Change one and consider the
other.

Five of its icons are built at runtime from a template literal:

```ts
const ic = (name: string) => `/assets/img/ceramic-icons/${name}.svg`;
```

No static analysis can see those paths.

The branches themselves are data: `navData.ts`, which a published content
snapshot can relabel and reorder (§6). Each branch has an `id` that keys its
icon and mega-menu panel. Exclude `ceramic-icons/` from any
unused-asset sweep or they get deleted and the rail loses its icons.

## 9 · The Studio ONE boundary

Studio ONE (`clayspace-admin`) is the system of record — 44 Postgres tables
with members, sessions, enrollments, memberships, support tickets, firings,
waivers and a general ledger.

The website's job is to **call it, not to rebuild it**. When the integration
lands it is a narrow HTTPS API. The website never receives database
credentials or auth secrets, and the two never deploy together. That boundary
is the whole security model — the marketing site is public, and the admin app
holds payroll and ledger data.
