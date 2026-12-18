// Published content from Studio ONE, with the built-in content as fallback.
// See load.ts for where it comes from and docs/ARCHITECTURE.md §6 for the flow.
export { loadContent, getSnapshot } from "./load";
export { copy, copyFrom, copyProps, pageCopy, pageCopyFrom, programCopyFrom } from "./copy";
export { pageMetadata } from "./seo";
export { classOfferings, upcomingEvents, eventOffering, teamGroups } from "./select";
export type { TeamExtra, TeamGroup, TeamRow } from "./select";
export type { ContentSnapshot } from "./types";
export { hiddenAnchors, programSectionsFrom, sectionOrder, SECTION_CATALOG } from "./sections";
export type { KeyedSection, ProgramPage, SectionKey, SectionPath } from "./sections";
