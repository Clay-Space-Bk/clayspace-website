/* --------------------------------------------------------------------------
   Editable page copy: `pages[].blocks` in the snapshot.

       const title = await copy("/", "hero.title", "Built-in heading");

   Returns the published block for that page and key, or `fallback` when the
   snapshot has none (or it is blank). Unknown paths and keys are ignored, as
   the contract says. Server components only — pass the string down as a prop.

   Wired slots (path · key):
     /                       hero.title   home hero H1; "\n" marks a line break
     /classes, /workshops,   hero.title   ProgramMain H1     (via programCopy)
     /events, /clay-camp,    lede         ProgramMain intro paragraph
     /after-school-program

   Adding a slot: pick a key matching ^[a-z][a-zA-Z0-9.]{0,60}$, call copy()
   in the page's server component with today's text as the fallback, pass the
   result down, and add the slot to the list above and to docs/ARCHITECTURE.md
   so Studio ONE knows it exists.
   -------------------------------------------------------------------------- */

import type { ProgramData } from "@/components/clayspace/ProgramMain";
import { getSnapshot } from "./load";
import type { ContentSnapshot } from "./types";

const normalise = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** Synchronous form, for code that already holds a snapshot (and for tests). */
export function copyFrom(snapshot: ContentSnapshot, path: string, key: string, fallback: string): string {
    const want = normalise(path);
    const page = snapshot.pages.find((p) => normalise(p.path) === want);
    const value = page?.blocks[key];
    return typeof value === "string" && value.trim() ? value : fallback;
}

export async function copy(path: string, key: string, fallback: string): Promise<string> {
    return copyFrom(await getSnapshot(), path, key, fallback);
}

/** A ProgramMain page's H1 and lede, overridable per page. */
export function programCopyFrom(snapshot: ContentSnapshot, path: string, data: ProgramData): ProgramData {
    return {
        ...data,
        title: copyFrom(snapshot, path, "hero.title", data.title),
        lede: copyFrom(snapshot, path, "lede", data.lede),
    };
}
