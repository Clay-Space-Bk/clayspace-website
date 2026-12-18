# E2E checks — what each one proves

Run by [`run-e2e.sh`](run-e2e.sh); E2E-08 … E2E-22 run inside
[`seed.mts`](seed.mts) against Studio ONE's own library, E2E-38 … 47,
58 … 60 and 62 inside [`seed-v12.mts`](seed-v12.mts), E2E-49 … 53 in
[`check_v12.py`](check_v12.py), and the Studio ONE half of E2E-61 in
[`seed-nav.mts`](seed-nav.mts); E2E-63, 64, 67, 68 and the Studio ONE half
of E2E-65/66 in [`seed-step3.mts`](seed-step3.mts). Ids are stable:
[EVAL.md](../EVAL.md) cites them. A check id that never prints (the harness
stopped early) counts as failed in the `EVAL n/<total>` line. The total is
**62** (E2E-01 … 62) when the Studio ONE checkout has the v1.2 work
(`website_v1_2.up.sql` and `src/lib/website/{preview,live,settings,assist,catalog}.ts`,
i.e. `website-80` and later) and the website has `src/lib/content/policy.ts`;
otherwise E2E-38 … 60 and 62 are skipped and the total is **38** (E2E-01 … 37
and 61). On top of the 62, each Step 3 check E2E-63 … 68 counts only where
the checkout has its feature (README, "Step 3"): **68** against `website-90`.
Until December 17, 2026 the totals were 60 and 37: E2E-61 and 62 were
appended, nothing was renumbered; E2E-63 … 68 were appended on December 18.

## Checklist rows

The last column maps each check to the row of the scoring checklist in
[EVAL.md](../EVAL.md) it evidences:

| Row | EVAL.md item | Harness evidence |
|---|---|---|
| S1 | Gate `/admin/*` only | none — website `npm test` (`tests/gate.test.ts`) |
| W1 | Loader with fallback | 23, 25, 26, 27 |
| W2 | Classes/events/team render | 27, 33, 34, 35, 36, 37 |
| W3 | Nav + page text | 06, 11, 22, 28–32, 37 |
| W4 | Release opens PR | none — website `npm test` (`tests/release.test.ts`) |
| D1 | Draft/published tables | 08, 09, 10, 21 |
| D2 | Versions + restore | 08, 17, 18 |
| D3 | Audit | 05, 07, 08, 12, 15, 17, 21 |
| D4 | Named logins + roles | 03, 04, 15, 16, 18 (Studio ONE roles only; website accounts are `npm test`) |
| D5 | Publish | 15, 19, 20, 21, 23, 24 (dry run; live Blob + hook not covered) |
| U1 | Edit forms reach site | 08–11, 22, 27, 33–37 |
| U2 | Image upload + alt | 13, 14, 19, 33 (local upload only; live Blob not covered) |
| U3 | Nav reorder | 12 (transactional reorder, audit, stale refusal); 61 (a changed top-level order, published, renders in that order in the built site's menu) |
| U4 | Preview | 20 (preview snapshot is publishable, saves nothing); 45, 54, 55 (N2 dry run: preview file written, nothing published, a preview snapshot builds only with `CONTENT_ALLOW_PREVIEW=1` and says so). A real Vercel preview deployment is not covered |
| D5 (N5) | Fail loud + readback | 54, 56, 57 (bad or preview snapshot at `CONTENT_SNAPSHOT_URL` stops the build; emergency override); 58–60 (Studio ONE live readback: match / builtin / behind) |
| D4 (N3) | Two-person design release | none — website `npm test` and the tokens repo `release-approval` check |
| U1 (N4) | Text slots | 40, 51 (catalog slots incl. a section slot on a reordered page; `maxLength` enforced at publish) |
| X1 | Page sections | 38, 39, 47, 49, 50 |
| X2 | Scheduling | 42 (New York ↔ UTC incl. DST), 47, 53 |
| X3 | SEO panel | 41, 47, 52 |
| X4 | Writing help | 43, 44 |
| X5 | Two-person publish | 46, 47, 62 |
| Y5 | Approve button | 63 |
| Y8 | Roll back a publish | 64 (dry run; the rebuild hook and live Blob are not covered) |
| Y13 | Link check | 67 (internal links; external link checks are Studio ONE `test:website`) |
| Y14 | Image sizes | 66 (upload → variants → snapshot → `srcset`); the home page's own images: `npm test` (`tests/static-images.test.ts`) and the page-weight measurement in EVAL.md |
| Y15 | Footer | 65 |
| Y17 | Audit export | 68 (export and gate; retention is Studio ONE `test:website`) |

E2E-01 and E2E-02 are harness integrity (safe database, clean migrations)
rather than a scored row.

## Checks

| Id | What it does | What it proves | Row |
|---|---|---|---|
| E2E-01 | Parses `EVAL_DB_URL`; refuses (exit 2) unless the database name ends in `_test` | The harness can't be pointed at `studioone` or any real database | — |
| E2E-02 | Drops and recreates the database; creates a stand-in `staff` table only if none exists; applies `staff_auth_v1`, `website_v1`, `website_v1_1`, and `website_v1_2` when the Studio ONE checkout has it (`website-80` on) | Migrations apply cleanly on an empty database: 10 `website` tables (12 with v1.2: `previews`, `settings`), `key` on classes/events/team/nav (`settings` is keyed by `key` too but is not content and is not counted) | — |
| E2E-03 | Seeds four staff (approver Janine, editor Olive, designer Raphael, **inactive** editor Gabrielle) and their roles; tries a display name containing `@` | Role grants as documented; the DB refuses an email-like display name (it becomes `publishedBy`) | D4, D5 |
| E2E-04 | `npm run website:import -- fallback.json --actor <inactive editor>` | The import script goes through the staff gate: an inactive person with a role is refused and nothing is written | D4 |
| E2E-05 | Imports the website's `npm run content:fallback` as the editor | Today's site (30 classes, 43 people, 7 + 33 nav items) lands as drafts; every row has a `create` audit row under "Olive" | D3 |
| E2E-06 | Compares the imported nav tree (keys, by `sort_order`, children under parents) with `navData.ts` ids (`navSlug(label)` for children) | Keys equal navData ids, so the site matches nav items by id, not by guesswork | W3 |
| E2E-07 | Runs the same import again | Idempotent: no new versions or audit rows, `created 0, updated 0` | D3 |
| E2E-08 | Editor changes a class title (`expectedRev`), tries a stale save, then makes an "accidental" edit | Each save is a new version with one audit row under the editor; the stale save is refused and writes nothing | D1, D2, D3, U1 |
| E2E-09 | Creates a media item (https URL + alt) and an event with `whenLabel`, `body`, `ticketUrl` and `imageId` | Events with v1.1 fields and images are editable as drafts; key is suggested from the slug | D1, U1 |
| E2E-10 | Sets a team member's `photoId` and `bio` | Team photos and bios are editable | D1, U1 |
| E2E-11 | Creates page copy for `/` `hero.title` and `/classes` `lede`; tries a second row on `/` | Page text slots are editable; paths are unique | W3, U1 |
| E2E-12 | Swaps the first two nav branches with one `reorderItems` call, retries with stale revs, then reorders back | One transaction; one version + one `reorder: true` audit row per item that moved; a stale reorder writes nothing. Reordering back keeps the published nav identical to navData (E2E-22, E2E-28…32) | U3, D3 |
| E2E-13 | Creates / updates media with alt text made only of zero-width or invisible characters | The app rejects them (visible-length rule) | U2 |
| E2E-14 | Inserts the same alt text straight into `website.media` with SQL | The database rejects it too (`media_alt_check`, 23514) and the constraint is validated | U2 |
| E2E-15 | `publishWebsite` as the editor | Refused; no `publishes` row, no publish audit row, no snapshot file | D4, D5 |
| E2E-16 | Designer creates/updates content; inactive staff through `websiteGate` | Designer can't edit; the inactive editor is refused (403) although the role row exists | D4 |
| E2E-17 | Approver restores the class to the version before the accidental edit | Restore adds exactly one version (`action = restore`, `restored_from` set), the title comes back, earlier versions are byte-identical, `UPDATE` on `versions` is refused | D2, D3 |
| E2E-18 | `restoreVersion` as the editor | Refused | D2, D4 |
| E2E-19 | Uploads a PNG with no Blob token (local "preview only" storage), points the team photo at it, publishes as approver; then repoints | Publish is blocked with a problem at `/photo/url`; nothing is published, no publish row, no file | D5, U2 |
| E2E-20 | `previewSnapshot` | Drafts assemble into a publishable snapshot; preview saves nothing | D5, U4 |
| E2E-21 | Dry-run publish as the approver (`WEBSITE_SNAPSHOT_DIR`) | Writes `snapshot.json`; one `publishes` row; one publish audit row; `publishedBy` is the display name; every live item is now `published` | D1, D3, D5 |
| E2E-22 | Reads the snapshot back | It carries the class title, event (whenLabel, body, image alt), team bio + photo alt, both page slots; nav ids and order equal navData | W3, U1 |
| E2E-23 | `npm run check:content -- snapshot.json` in the website | The website's own contract validator accepts Studio ONE's output (v1.1) | W1, D5 |
| E2E-24 | Greps **every** JSON file Studio ONE wrote during the run for `@` — the first publish, and where they exist the v1.2 publish, the dry-run preview (`preview/latest.json` and its kept copy) and the nav publish (E2E-61). Scored at the end of the run; the PASS line lists the files | No staff or member email reaches any public or preview file | D5 |
| E2E-25 | `npm run build` with no snapshot variables | Builds; the log says it used built-in content and `/content-snapshot.json` is `{"snapshotId":"builtin","publishedAt":null,"kind":"builtin"}` | W1 |
| E2E-26 | `npm run build` with `CONTENT_SNAPSHOT_FILE` | Builds; the log names the snapshot id and "Janine"; every page's `<meta name="content-snapshot">` and `/content-snapshot.json` carry that id with `kind: "published"` (N5 readback) | W1, D5 |
| E2E-27 | [`compare_exports.py`](compare_exports.py) on the two exports (visible HTML; scripts, links, hashes and the content-snapshot meta values normalised — E2E-26 checks those) | Same page set; differences on exactly `/`, `/classes`, `/events`, `/team`, `/about` — every edit shows, and nothing else moved (the round-tripped import renders like today's site) | W1, W2, U1 |
| E2E-28 | `check:nav-icons` on `/` | Nav icons identical to the built-in build (no `about.svg` fallbacks from unmatched items) | W3 |
| E2E-29 | `check:nav-icons` on `/classes` | as above | W3 |
| E2E-30 | `check:nav-icons` on `/events` | as above | W3 |
| E2E-31 | `check:nav-icons` on `/team` | as above | W3 |
| E2E-32 | `check:nav-icons` on `/about` | as above | W3 |
| E2E-33 | Finds `<img alt="…">` with the event image's and team photo's alt text in the snapshot build (and not in the built-in one) | Alt text reaches visitors | W2, U1, U2 |
| E2E-34 | Team bio on `/team` and `/about` | Team edits render in both places | W2, U1 |
| E2E-35 | Event body on `/events` | Event details render | W2, U1 |
| E2E-36 | `whenLabel` on `/events` | v1.1 `whenLabel` renders | W2, U1 |
| E2E-37 | Class title on `/classes`, hero on `/`, lede on `/classes` | Class and page-copy edits render | W2, W3, U1 |
| E2E-38 | Editor saves `/`, `/about` and `/cafe` arrangements built the way the Page sections form builds them (`sectionRows` → move/hide → `toSections`, real catalog keys): `/` cta to second, quote to last, numbers hidden; `/about` faq after hero, team hidden; `/cafe` bites before coffee, tea hidden | Sections are stored as drafts, one version per save, authored by the editor | X1 |
| E2E-39 | Saves `/about` with `hero` hidden; creates `/membership` with `hero` hidden | Refused at save (locked section holds the H1); no version, no audit row, no page | X1 |
| E2E-40 | Slots from the slot catalog: `/` `amenities.body`, `/about` `story.heading` (a section-key slot on the reordered page), `/cafe` `hero.title` at `maxLength + 1`; dry-run publish; then fixed | The over-limit draft saves but carries an issue; publish is blocked with a `pages` problem at `/blocks/hero.title` and writes nothing | U1 (N4), X1 |
| E2E-41 | `/cafe` SEO (title, description, sharing image from the media library); a 71-character `/about` title; SEO on `/gift-cards` (not an SEO page); publish; then fixed | Publish blocked with `/seo` (non-SEO page) and `/seo/title` (> 70) problems, the valid `/cafe` SEO not flagged, nothing written | X3 |
| E2E-42 | `zoneInputToIso` / `isoToZoneInput` on four New York times (EST, EDT, the skipped 2:30 of Mar 14 2027, the ambiguous 1:30 of Nov 7 2027); `visibleFrom` 2099 on class `coil-and-slab`, team `michael-gundlach` and a new event, 2026-01-05 on class `handbuilding-tableware`, team `janine-sopp` and another event | The form's conversion round-trips across DST; future `visibleFrom` is an ordinary draft field and does not block publish | X2 |
| E2E-43 | `suggestWriting` (tighten a class summary) with the model's `fetch` mocked and the global `fetch` made to throw | One model call to the Anthropic URL only; the suggestion comes back; draft, versions and publishes unchanged; one `assist` audit row with `promptSha256` / `responseSha256` and no text | X4 |
| E2E-44 | The mocked model answers with "$95" | 422, suggestion refused (`reason: number`), audited, nothing saved | X4 |
| E2E-45 | `previewOnSite` as the editor, dry run | `preview/<id>.json` and `preview/latest.json` written with `kind: "preview"` and the drafts; `website.published*`, `publishes`, publish audit and the live `snapshot.json` untouched; one `previews` row and one `preview` audit row | U4 (N2) |
| E2E-46 | Owner turns two-person publish on (`setSecondPersonSetting`); the approver alone creates `/contact`; the approver publishes | Setting audited (`setting`, before `{on:false}`, after `{on:true}`); publish refused with `SecondPersonRequired` (409) naming exactly `/contact`; nothing written | X5 |
| E2E-47 | The editor saves a real change to `/contact`; the approver publishes; the setting is turned off | Publish succeeds; the snapshot carries the sections, slots, SEO (image + alt) and `visibleFrom`; turning the setting off is audited too | X1–X3, X5 |
| E2E-48 | `check:content` on the v1.2 snapshot and on the preview | The website's contract validator accepts both | X1–X3, U4 |
| E2E-49 | Build from the v1.2 snapshot; section markers in `<main>` in order, checked against the built-in order first | Order and hiding reach the site on `/`, `/about`, `/cafe` | X1 |
| E2E-50 | Every exported page, markup and flight data | No link to `/about#team` or `/cafe#tea` (which the built-in build has); `/about#faq`, `/cafe#coffee` still linked | X1 |
| E2E-51 | Slot text on the pages | The accepted slots render (and not in the built-in build); `story.heading` sits inside the moved story section; the refused over-limit text never appears | U1 (N4), X1 |
| E2E-52 | `/cafe` and `/about` `<head>` | `<title>`, description, `og:title/description/image/image:alt`, `twitter:title/description/image/image:alt` from Studio ONE | X3 |
| E2E-53 | `/classes`, `/events`, `/team`, `/about` | 2099 items absent (whole page, flight data included); past-dated items shown | X2 |
| E2E-54 | Build with `CONTENT_SNAPSHOT_URL` = the preview's `latest.json` on a local HTTP server, no `CONTENT_ALLOW_PREVIEW` | Non-zero exit; log says "Build stopped … CONTENT_ALLOW_PREVIEW is not set" | U4 (N2), D5 (N5) |
| E2E-55 | Same with `CONTENT_ALLOW_PREVIEW=1` | Builds; `/content-snapshot.json` and every page's meta say the preview id and `kind: preview`; `/cafe` shows the draft | U4 (N2) |
| E2E-56 | `CONTENT_SNAPSHOT_URL` = an off-contract copy of the v1.2 snapshot (bad id, http booking URL) on the local server | Non-zero exit; "Build stopped … does not match" | D5 (N5), W1 |
| E2E-57 | Same with `CONTENT_ALLOW_FALLBACK=1` | Builds the built-in content with the override warning; `/content-snapshot.json` is the builtin shape | D5 (N5), W1 |
| E2E-58 | `liveStatus` with `WEBSITE_PUBLIC_URL` = the served v1.2 export | `match` on the latest publish | D5 (N5) |
| E2E-59 | … = the served built-in export | `builtin` | D5 (N5) |
| E2E-60 | … = the served export of the first publish | `behind` (a snapshot this Studio ONE published, not the latest) | D5 (N5) |
| E2E-61 | **Every checkout**, last (it publishes): the editor moves the last top-level nav branch to the front (`reorderItems`), the approver publishes (dry run), the editor reorders back (drafts only); the site is built from that snapshot with `CONTENT_STRICT=1` | The published `nav` is in the new order, and the built `/`'s main menu (`nav.clay-top-nav`) shows the branches in that order, which differs from the built-in order | U3 |
| E2E-62 | v1.2 only, after E2E-60: two-person publish on; the editor saves a class title, then the approver edits the same class; the approver publishes; then the editor saves again | The approver's publish is refused with `SecondPersonRequired` (409) naming the class, nothing written ("piggybacking" on the editor's earlier save doesn't count as a second person); after the editor's later save the class is no longer counted as the approver's solo edit; setting turned off again | X5 |
| E2E-63 | Step 3 `approve`: two-person publish on; approver Janine edits class `coil-and-slab` alone and publishes; Janine tries to approve her own edit; a second approver (Kiln, added by the driver) approves every item the refusal named; Janine publishes (dry run) | Refused first (`SecondPersonRequired`, 409, naming the class); own approval refused (`ApprovalForbidden`, 403); the approval writes no version, leaves the draft alone and adds one `approve` audit row per item under Kiln; then the publish succeeds and the snapshot carries the approved summary | Y5, X5 |
| E2E-64 | Step 3 `rollback`: `rollbackTo` the first publish (E2E-21) as the approver, dry run; then as the editor | A NEW `publishes` row with `rollback_of` = the first publish, now the latest; its snapshot's classes, events, team, nav, footer and pages equal the first publish's (no Step 3 footer group); published copies re-pointed (the class title is the first publish's again); drafts unchanged; one `rollback` audit row; the editor is refused (`RollbackForbidden`) | Y8 |
| E2E-65 | Step 3 `footer`: the editor adds a footer group with two links; the Step 3 publish; `check:content` on it; the site built from it with `CONTENT_STRICT=1` | The snapshot's `footer` has the group and links in order; the `<footer>` of `/`, `/classes` and `/about` shows the group and each link as `<a href>`; the built-in build doesn't | Y15 |
| E2E-66 | Step 3 `variants`: a 1000×667 PNG through Studio ONE's `storeUpload` (sharp re-encode, variants; Blob `put` mocked, https URLs), a media item with its variants as a team photo; the Step 3 publish and build | The upload made variants narrower than the original; the snapshot's team photo carries them (https, same widths); `/team`'s `<img>` with that alt has `srcset` = the variants plus the original, by width, ascending, and a `sizes` | Y14, U2 |
| E2E-67 | Step 3 `links`: the editor adds a footer link to `/e2e-no-such-page-6305`; the approver publishes; the link is pointed at `/events`; publishes again | `LinksBlocked` (422) naming the href, with a problem on that footer item; no `publishes` row, no publish audit row, no snapshot file; after the fix the publish goes through | Y13 |
| E2E-68 | Step 3 `export`: with `STUDIO_OWNER_EMAILS` = the approver, `ownerGate` (what the export route calls) then `exportAudit` for yesterday … tomorrow as CSV; `ownerGate` for the editor | CSV content type and filename; header = `CSV_COLUMNS`; one row per audit row in the range, including `publish`, `approve` and `rollback`; the export is audited (`audit_export`); the editor gets 403 | Y17 |
