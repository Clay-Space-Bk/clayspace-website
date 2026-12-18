/* --------------------------------------------------------------------------
   Editable page copy: `pages[].blocks` in the snapshot.

       const title = await copy("/", "hero.title", "Built-in heading");

   Returns the published block for that page and key, or `fallback` when the
   snapshot has none (or it is blank). Unknown paths and keys are ignored, as
   the contract says. Server components only — pass the string down as a prop.

   Every slot is listed, with its built-in text, in slots.ts (COPY_SLOTS) —
   the catalog Studio ONE offers (`npm run content:slots`). Pages read them
   three ways:
     copy(path, key, fallback)   one string, in a server component.
     pageCopy(path)              the page's published values only (keys of
                                 COPY_SLOTS that the snapshot fills), for a
                                 client component's `copy` prop; read there
                                 with slotText() from slot-text.tsx. Empty
                                 when nothing is published, and then the
                                 prop is left off, so the page's HTML and
                                 flight data are exactly as before.
     programCopyFrom(...)        a ProgramMain page: hero.title, lede, and
                                 the section slots (by catalog key where the
                                 page has one, else by built-in heading).

   Adding a slot: pick a key matching ^[a-z][a-zA-Z0-9.]{0,60}$, add it to
   COPY_SLOTS with today's text as `fallback`, and read it on the page as
   above. `npm run check:slots -- out` fails if the fallback is not what the
   export shows.
   -------------------------------------------------------------------------- */

import type { ProgramData, ProgramSection } from "@/components/clayspace/ProgramMain";
import { getSnapshot } from "./load";
import { slotsFor } from "./slots";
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

/** The published values of a page's catalogued slots — only those the snapshot fills. */
export function pageCopyFrom(snapshot: ContentSnapshot, path: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const slot of slotsFor(path)) {
        const v = copyFrom(snapshot, path, slot.key, "");
        if (v) out[slot.key] = v;
    }
    return out;
}

export async function pageCopy(path: string): Promise<Record<string, string>> {
    return pageCopyFrom(await getSnapshot(), path);
}

/** `{ copy }` when anything is published, else `{}` — spread into a client component's props. */
export const copyProps = (values: Record<string, string>): { copy?: Record<string, string> } =>
    Object.keys(values).length ? { copy: values } : {};

/**
 * A ProgramMain page's H1, lede and section bodies, overridable per page.
 *
 * Section slots (COPY_SLOTS with `sectionKey` or `section`) find their section:
 *   - by catalog key (`sectionKey`, src/lib/content/sections.ts) on pages that
 *     have one. Call this BEFORE programSectionsFrom, while the sections still
 *     carry their keys — the lookup then survives a reordered page and a
 *     renamed heading, and a hidden section simply takes its slot with it;
 *   - by built-in heading (`section`) on ProgramMain pages with no section
 *     catalog (/clay-camp, /after-school-program).
 * Unchanged values keep the same object shape, so a build with nothing
 * published serializes exactly as before.
 */
export function programCopyFrom<D extends Omit<ProgramData, "sections"> & { sections: (ProgramSection & { key?: string })[] }>(
    snapshot: ContentSnapshot, path: string, data: D,
): D {
    const sectionSlots = slotsFor(path).filter((s) => s.sectionKey || s.section);
    return {
        ...data,
        title: copyFrom(snapshot, path, "hero.title", data.title),
        lede: copyFrom(snapshot, path, "lede", data.lede),
        sections: sectionSlots.length
            ? data.sections.map((sec) => {
                const slot = sectionSlots.find((s) => (s.sectionKey ? s.sectionKey === sec.key : s.section === sec.heading));
                return slot && sec.body !== undefined ? { ...sec, body: copyFrom(snapshot, path, slot.key, sec.body) } : sec;
            })
            : data.sections,
    };
}
