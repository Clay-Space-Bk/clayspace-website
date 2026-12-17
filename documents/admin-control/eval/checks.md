# E2E checks — what each one proves

Run by [`run-e2e.sh`](run-e2e.sh); E2E-08 … E2E-22 run inside
[`seed.mts`](seed.mts) against Studio ONE's own library. Ids are stable:
[EVAL.md](../EVAL.md) cites them. A check id that never prints (the harness
stopped early) counts as failed in the `EVAL n/37` line.

## Checklist rows

The last column maps each check to the checklist row it evidences. Rows, as
used here (EVAL.md is the authority if its wording differs):

| Row | Area |
|---|---|
| **S1** | Setup: a fresh database, migrations, staff + roles, import of today's site — repeatable from one command |
| **W1** | Website reads the published snapshot at build time and says which source it used |
| **W2** | With no snapshot the site builds from built-in content, exactly as today (R10) |
| **W3** | Published edits reach the rendered pages — and only the pages they belong to |
| **W4** | Nav from Studio ONE matches `navData.ts`: same ids, order and icons |
| **D1** | Drafts are separate from published; edits create versions |
| **D2** | Every write is audited under a named actor; append-only history |
| **D3** | Restore writes a new version and never rewrites history |
| **D4** | Publish validates against the shared contract and blocks bad content with item-level problems, writing nothing |
| **D5** | The snapshot carries only public content: no emails, display names only |
| **U1** | Roles: editors edit but can't publish or restore; designers can't edit; only approvers publish |
| **U2** | Deactivated staff lose access even with a role grant |
| **U3** | Images need visible alt text (app and database), and it reaches visitors as `<img alt>` (R9) |
| **U4** | Staff can stage page text, events, team bios/photos and nav order without a developer |

## Checks

| Id | What it does | What it proves | Row |
|---|---|---|---|
| E2E-01 | Parses `EVAL_DB_URL`; refuses (exit 2) unless the database name ends in `_test` | The harness can't be pointed at `studioone` or any real database | S1 |
| E2E-02 | Drops and recreates the database; creates a stand-in `staff` table only if none exists; applies `staff_auth_v1`, `website_v1`, `website_v1_1` | Migrations apply cleanly on an empty database: 10 `website` tables, `key` on classes/events/team/nav | S1 |
| E2E-03 | Seeds four staff (approver Janine, editor Olive, designer Raphael, **inactive** editor Gabrielle) and their roles; tries a display name containing `@` | Role grants as documented; the DB refuses an email-like display name (it becomes `publishedBy`) | S1, D5 |
| E2E-04 | `npm run website:import -- fallback.json --actor <inactive editor>` | The import script goes through the staff gate: an inactive person with a role is refused and nothing is written | U2 |
| E2E-05 | Imports the website's `npm run content:fallback` as the editor | Today's site (30 classes, 43 people, 7 + 33 nav items) lands as drafts; every row has a `create` audit row under "Olive" | S1, D2 |
| E2E-06 | Compares the imported nav tree (keys, by `sort_order`, children under parents) with `navData.ts` ids (`navSlug(label)` for children) | Keys equal navData ids, so the site matches nav items by id, not by guesswork | W4 |
| E2E-07 | Runs the same import again | Idempotent: no new versions or audit rows, `created 0, updated 0` | S1 |
| E2E-08 | Editor changes a class title (`expectedRev`), tries a stale save, then makes an "accidental" edit | Each save is a new version with one audit row under the editor; the stale save is refused and writes nothing | D1, D2, U4 |
| E2E-09 | Creates a media item (https URL + alt) and an event with `whenLabel`, `body`, `ticketUrl` and `imageId` | Events with v1.1 fields and images are editable as drafts; key is suggested from the slug | U4 |
| E2E-10 | Sets a team member's `photoId` and `bio` | Team photos and bios are editable | U4 |
| E2E-11 | Creates page copy for `/` `hero.title` and `/classes` `lede`; tries a second row on `/` | Page text slots are editable; paths are unique | U4 |
| E2E-12 | Swaps the first two nav branches with one `reorderItems` call, retries with stale revs, then reorders back | One transaction; one version + one `reorder: true` audit row per item that moved; a stale reorder writes nothing. Reordering back keeps the published nav identical to navData (E2E-22, E2E-28…32) | U4, D2 |
| E2E-13 | Creates / updates media with alt text made only of zero-width or invisible characters | The app rejects them (visible-length rule) | U3 |
| E2E-14 | Inserts the same alt text straight into `website.media` with SQL | The database rejects it too (`media_alt_check`, 23514) and the constraint is validated | U3 |
| E2E-15 | `publishWebsite` as the editor | Refused; no `publishes` row, no publish audit row, no snapshot file | U1 |
| E2E-16 | Designer creates/updates content; inactive staff through `websiteGate` | Designer can't edit; the inactive editor is refused (403) although the role row exists | U1, U2 |
| E2E-17 | Approver restores the class to the version before the accidental edit | Restore adds exactly one version (`action = restore`, `restored_from` set), the title comes back, earlier versions are byte-identical, `UPDATE` on `versions` is refused | D3 |
| E2E-18 | `restoreVersion` as the editor | Refused | U1 |
| E2E-19 | Uploads a PNG with no Blob token (local "preview only" storage), points the team photo at it, publishes as approver; then repoints | Publish is blocked with a problem at `/photo/url`; nothing is published, no publish row, no file | D4 |
| E2E-20 | `previewSnapshot` | Drafts assemble into a publishable snapshot; preview saves nothing | D4 |
| E2E-21 | Dry-run publish as the approver (`WEBSITE_SNAPSHOT_DIR`) | Writes `snapshot.json`; one `publishes` row; one publish audit row; `publishedBy` is the display name; every live item is now `published` | D1, D2 |
| E2E-22 | Reads the snapshot back | It carries the class title, event (whenLabel, body, image alt), team bio + photo alt, both page slots; nav ids and order equal navData | D1, W4 |
| E2E-23 | `npm run check:content -- snapshot.json` in the website | The website's own contract validator accepts Studio ONE's output (v1.1) | D4, W1 |
| E2E-24 | Greps the snapshot for `@` | No staff or member email reaches the public file | D5 |
| E2E-25 | `npm run build` with no snapshot variables | Builds; the log says it used built-in content | W2 |
| E2E-26 | `npm run build` with `CONTENT_SNAPSHOT_FILE` | Builds; the log names the snapshot id and "Janine" | W1 |
| E2E-27 | [`compare_exports.py`](compare_exports.py) on the two exports (visible HTML; scripts, links and hashes normalised) | Same page set; differences on exactly `/`, `/classes`, `/events`, `/team`, `/about` — every edit shows, and nothing else moved (the round-tripped import renders like today's site) | W2, W3 |
| E2E-28 | `check:nav-icons` on `/` | Nav icons identical to the built-in build (no `about.svg` fallbacks from unmatched items) | W4 |
| E2E-29 | `check:nav-icons` on `/classes` | as above | W4 |
| E2E-30 | `check:nav-icons` on `/events` | as above | W4 |
| E2E-31 | `check:nav-icons` on `/team` | as above | W4 |
| E2E-32 | `check:nav-icons` on `/about` | as above | W4 |
| E2E-33 | Finds `<img alt="…">` with the event image's and team photo's alt text in the snapshot build (and not in the built-in one) | Alt text reaches visitors | U3, W3 |
| E2E-34 | Team bio on `/team` and `/about` | Team edits render in both places | W3 |
| E2E-35 | Event body on `/events` | Event details render | W3 |
| E2E-36 | `whenLabel` on `/events` | v1.1 `whenLabel` renders | W3 |
| E2E-37 | Class title on `/classes`, hero on `/`, lede on `/classes` | Class and page-copy edits render | W3 |

## Row coverage

| Row | Checks |
|---|---|
| S1 | 01, 02, 03, 05, 07 |
| W1 | 23, 26 |
| W2 | 25, 27 |
| W3 | 27, 33, 34, 35, 36, 37 |
| W4 | 06, 22, 28–32 |
| D1 | 08, 21, 22 |
| D2 | 05, 08, 12, 21 |
| D3 | 17 |
| D4 | 19, 20, 23 |
| D5 | 03, 24 |
| U1 | 15, 16, 18 |
| U2 | 04, 16 |
| U3 | 13, 14, 33 |
| U4 | 08–12 |
