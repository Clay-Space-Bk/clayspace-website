/* --------------------------------------------------------------------------
   The fallback snapshot: the site's built-in content, shaped like a published
   snapshot so pages have one code path. Used whenever no snapshot is
   configured or the configured one cannot be fetched, parsed or validated.
   Rendering from it must look exactly like the site did before snapshots.

   It validates against the contract (tests/content/loader.test.ts), so it
   can also seed Studio ONE: `npm run content:fallback` prints it as JSON.

   What is deliberately empty, and why:
     events — today's /events lists recurring events with no dates. They stay
              in the page as copy; dated snapshot events render above them in
              "Upcoming". (v1.1's whenLabel lets Studio ONE publish a
              recurring event, but it still needs a next-occurrence startsAt.)
     pages  — the built-in copy lives at each copy() call site, next to the
              markup it fills.

   nav is navData.ts in contract shape (builtin/nav.ts), possible since v1.1
   allows #fragment paths; it resolves back to navData exactly. team carries
   v1.1 group and pronouns. Rendering is unchanged by either.
   -------------------------------------------------------------------------- */

import { builtinClasses } from "./builtin/classes";
import { builtinNav } from "./builtin/nav";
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
    nav: builtinNav,
    pages: [],
};
