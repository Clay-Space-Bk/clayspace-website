/* --------------------------------------------------------------------------
   The fallback snapshot: the site's built-in content, shaped like a published
   snapshot so pages have one code path. Used whenever no snapshot is
   configured or the configured one cannot be fetched, parsed or validated.
   Rendering from it must look exactly like the site did before snapshots.

   It validates against the contract (tests/content/fallback.test.ts), so it
   can also seed Studio ONE: `npm run content:fallback` prints it as JSON.

   What is deliberately empty, and why:
     events — today's /events lists recurring events with no dates, and the
              contract requires `startsAt`. They stay in the page as copy;
              dated snapshot events render above them in "Upcoming".
     nav    — empty means "use navData.ts as is". The built-in nav also links
              to in-page anchors (/about#team), which the contract's `path`
              pattern does not allow.
     pages  — the built-in copy lives at each copy() call site, next to the
              markup it fills.
   -------------------------------------------------------------------------- */

import { builtinClasses } from "./builtin/classes";
import { builtinTeam } from "./builtin/team";
import type { ContentSnapshot } from "./types";

export const FALLBACK_SNAPSHOT_ID = "builtin-fallback";

export const fallbackSnapshot: ContentSnapshot = {
    schemaVersion: 1,
    snapshotId: FALLBACK_SNAPSHOT_ID,
    publishedAt: "2026-12-17T00:00:00Z",
    publishedBy: "Built-in content",
    classes: builtinClasses,
    events: [],
    team: builtinTeam,
    nav: [],
    pages: [],
};
