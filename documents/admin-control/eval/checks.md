# E2E checks — what each one proves

Run by [`run-e2e.sh`](run-e2e.sh); E2E-08 … E2E-22 run inside
[`seed.mts`](seed.mts) against Studio ONE's own library. Ids are stable:
[EVAL.md](../EVAL.md) cites them. A check id that never prints (the harness
stopped early) counts as failed in the `EVAL n/37` line.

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
| U3 | Nav reorder | 12 (transactional reorder, audit, stale refusal). The order is put back before publish so the export diff stays exact, so "order reaches site" is shown only as "published nav = navData order" (22, 28–32), not for a changed order |
| U4 | Preview | 20 (preview snapshot is publishable, saves nothing). Rendered draft preview is not covered |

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
| E2E-24 | Greps the snapshot for `@` | No staff or member email reaches the public file | D5 |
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
