/* --------------------------------------------------------------------------
   Page sections (contract v1.2, `pages[].sections`): the sections each page
   already renders, by key, and how a snapshot may reorder or hide them.

   SECTION_PAGES is the catalog — the only keys Studio ONE should offer.
   `npm run content:sections` prints it as JSON ({path, key, label, locked}).
   Its order per page is the built-in order: with no snapshot (or no
   `sections` for a page) every page renders exactly as before.

   Rules (sectionPlan):
     - Unknown keys are ignored, as the contract says.
     - Locked sections are always shown, in their built-in place. A page's
       hero holds its only <h1>, so it is locked everywhere; so is /classes'
       "book" schedule, the target of every class card's "#book" link.
     - Listed sections are sorted by `order` (ties: built-in order) and fill
       the places the listed sections held; sections the snapshot does not
       list keep their built-in position.
     - visible: false removes the section.

   Pure and client-safe (types only), so a client component can type its
   section map against the catalog: `Record<SectionKey<"/about">, ReactNode>`
   fails to compile if a key is missing or extra.
   -------------------------------------------------------------------------- */

import type { ProgramData, ProgramSection } from "@/components/clayspace/ProgramMain";
import type { ContentSection, ContentSnapshot } from "./types";

export interface SectionDef {
    key: string;
    label: string;
    locked: boolean;
    /** Why it is locked, or what to know before hiding it. For the Studio ONE editor. */
    note?: string;
    /** The section's element id on the page — what a `#fragment` link targets (e.g. the nav's /about#team). */
    anchor?: string;
}

const HERO = { key: "hero", label: "Hero — page heading", locked: true, note: "Holds the page's only <h1>; always shown, always first." } as const;
const HERO_LEDE = { ...HERO, label: "Hero — page heading and intro" } as const;

export const SECTION_PAGES = {
    "/": [
        HERO,
        { key: "quote", label: "Founder quote and studio video", locked: false },
        { key: "programs", label: "Classes & Memberships cards", locked: false },
        { key: "work", label: "Made by our members & students", locked: false },
        { key: "workshops", label: "Workshops & events", locked: false },
        { key: "amenities", label: "Amenities & perks", locked: false },
        { key: "numbers", label: "The studio in numbers", locked: false },
        { key: "news", label: "From the studio", locked: false },
        { key: "cta", label: "Come make something", locked: false },
    ],
    "/classes": [
        HERO_LEDE,
        { key: "classes", label: "Semester classes", locked: false },
        { key: "book", label: "Book a class — live Sawyer schedule", locked: true, anchor: "book", note: "Every class card without its own booking link points at #book." },
        { key: "try", label: "Try it first", locked: false },
        { key: "private", label: "Private lessons", locked: false },
        { key: "notes", label: "Fees, bench time and hours", locked: false },
    ],
    "/about": [
        HERO,
        { key: "story", label: "Our story", locked: false, anchor: "story", note: "Nav links to /about#story; hidden, the nav drops that link." },
        { key: "values", label: "Our values", locked: false },
        { key: "team", label: "A team effort", locked: false, anchor: "team", note: "Nav links to /about#team; hidden, the nav drops that link." },
        { key: "amenities", label: "Amenities & perks", locked: false, anchor: "amenities", note: "Nav links to /about#amenities; hidden, the nav drops that link." },
        { key: "studio-map", label: "Studio map callout", locked: false, anchor: "studio-map" },
        { key: "services", label: "Services", locked: false, anchor: "services", note: "Nav links to /about#services; hidden, the nav drops that link." },
        { key: "equity", label: "Residency program", locked: false, anchor: "equity" },
        { key: "faq", label: "Frequently asked questions", locked: false, anchor: "faq", note: "Nav links to /about#faq; hidden, the nav drops that link." },
    ],
    "/membership": [
        HERO_LEDE,
        { key: "levels", label: "Levels & pricing", locked: false },
        { key: "communal", label: "Communal · work-table", locked: false },
        { key: "semi-private", label: "Semi-Private · work-space", locked: false },
        { key: "annex", label: "Annex · work-annex", locked: false },
        { key: "private", label: "Private · work-studio", locked: false },
        { key: "includes", label: "Every level includes", locked: false },
        { key: "how", label: "How it works", locked: false },
        { key: "apply", label: "Before you apply", locked: false },
    ],
    "/events": [
        HERO_LEDE,
        { key: "upcoming", label: "Upcoming (dated events; shown only when there are some)", locked: false },
        { key: "recurring", label: "Annual & recurring", locked: false },
        { key: "host", label: "Host with us", locked: false },
    ],
    "/cafe": [
        HERO,
        { key: "coffee", label: "Coffee", locked: false, anchor: "coffee", note: "Nav links to /cafe#coffee; hidden, the nav drops that link." },
        { key: "tea", label: "Tea & more", locked: false, anchor: "tea", note: "Nav links to /cafe#tea; hidden, the nav drops that link." },
        { key: "bites", label: "Pastries & bites", locked: false, anchor: "bites", note: "Nav links to /cafe#bites; hidden, the nav drops that link." },
    ],
} as const satisfies Record<string, readonly SectionDef[]>;

export type SectionPath = keyof typeof SECTION_PAGES;
export type SectionKey<P extends SectionPath> = (typeof SECTION_PAGES)[P][number]["key"];

/** The catalog, flat — what `npm run content:sections` prints for Studio ONE. */
export const SECTION_CATALOG: { path: SectionPath; key: string; label: string; locked: boolean; anchor?: string; note?: string }[] =
    (Object.keys(SECTION_PAGES) as SectionPath[]).flatMap((path) =>
        (SECTION_PAGES[path] as readonly SectionDef[]).map((d) => ({ path, key: d.key, label: d.label, locked: d.locked, ...(d.anchor ? { anchor: d.anchor } : {}), ...(d.note ? { note: d.note } : {}) })));

/** Built-in order of a page's keys. */
export const builtinKeys = <P extends SectionPath>(path: P): SectionKey<P>[] =>
    (SECTION_PAGES[path] as readonly SectionDef[]).map((d) => d.key as SectionKey<P>);

export interface SectionPlan<K extends string = string> {
    /** Keys to render, in order. Hidden sections are absent. */
    keys: K[];
    /** Snapshot entries the site did not apply, with why. */
    ignored: { key: string; why: "unknown" | "locked" | "duplicate" }[];
}

/** Apply a page's `sections` to its built-in list. Pure. */
export function planSections<K extends string>(builtin: readonly { key: K; locked: boolean }[], entries: readonly ContentSection[] | undefined): SectionPlan<K> {
    const ignored: SectionPlan["ignored"] = [];
    const defs = new Map(builtin.map((d) => [d.key as string, d]));
    const listed = new Map<string, ContentSection>();
    for (const e of entries ?? []) {
        const d = defs.get(e.key);
        if (!d) ignored.push({ key: e.key, why: "unknown" });
        else if (listed.has(e.key)) ignored.push({ key: e.key, why: "duplicate" });
        else if (d.locked) { if (!e.visible) ignored.push({ key: e.key, why: "locked" }); }
        else listed.set(e.key, e);
    }
    const keys = builtin.map((d) => d.key);
    const slots = keys.flatMap((k, i) => (listed.has(k) ? [i] : []));
    const moved = slots.map((i) => keys[i]).sort((a, b) => listed.get(a)!.order - listed.get(b)!.order); // stable: ties keep built-in order
    slots.forEach((slot, n) => { keys[slot] = moved[n]; });
    return { keys: keys.filter((k) => listed.get(k)?.visible !== false), ignored };
}

const normalise = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
const logged = new Set<string>();

/**
 * The plan for one page from the snapshot, or undefined when the snapshot
 * says nothing about it (or nothing that changes it) — callers then render
 * exactly as before. Ignored entries print one `[content]` line per build process.
 */
export function sectionOrder<P extends SectionPath>(snapshot: ContentSnapshot, path: P): SectionKey<P>[] | undefined {
    const page = snapshot.pages.find((p) => normalise(p.path) === path);
    if (!page?.sections?.length) return undefined;
    const builtin = SECTION_PAGES[path] as readonly { key: SectionKey<P>; locked: boolean }[];
    const plan = planSections(builtin, page.sections);
    for (const { key, why } of plan.ignored) {
        const line = `[content] ${path}: section "${key}" ignored (${why === "unknown" ? "not a section this page renders — see npm run content:sections" : why === "locked" ? "locked: it cannot be hidden" : "listed twice; the first entry wins"}).`;
        if (!logged.has(line)) { logged.add(line); console.warn(line); }
    }
    const same = plan.keys.length === builtin.length && plan.keys.every((k, i) => k === builtin[i].key);
    return same ? undefined : plan.keys;
}

/** A ProgramMain section with its catalog key. The key never reaches the page. */
export type KeyedSection<P extends SectionPath> = ProgramSection & { key: SectionKey<P> };
/** A ProgramMain page's data before programSectionsFrom: every section carries its key. */
export type ProgramPage<P extends SectionPath> = Omit<ProgramData, "sections"> & { sections: KeyedSection<P>[] };

/**
 * A ProgramMain page's sections in snapshot order, without their keys. With
 * no plan the sections come back as they were (keys stripped), so the page's
 * props — and its HTML — are unchanged. A moved section carries `imgIndex`,
 * its built-in position, so its cards keep their studio photos.
 * Throws at build if a page uses a key that is not in the catalog.
 */
export function programSectionsFrom<P extends SectionPath>(
    snapshot: ContentSnapshot, path: P, data: ProgramPage<P>,
): ProgramData {
    const known = new Set<string>(builtinKeys(path));
    const seen = new Set<string>();
    for (const s of data.sections) {
        if (!known.has(s.key) || seen.has(s.key)) throw new Error(`${path}: section key "${s.key}" is ${seen.has(s.key) ? "used twice" : "not in SECTION_PAGES (src/lib/content/sections.ts)"}`);
        seen.add(s.key);
    }
    const strip = ({ key: _key, ...s }: KeyedSection<P>): ProgramSection => s;
    const order = sectionOrder(snapshot, path);
    if (!order) return { ...data, sections: data.sections.map(strip) };
    const index = new Map(data.sections.map((s, i) => [s.key as string, i]));
    const sections = order.flatMap((k) => {
        const i = index.get(k);
        return i === undefined ? [] : [{ i, s: data.sections[i] }];
    }).map(({ i, s }, at) => (i === at ? strip(s) : { ...strip(s), imgIndex: i }));
    return { ...data, sections };
}

/**
 * In-page link targets the snapshot hides: "/about#team" for every section
 * with an `anchor` that sectionOrder leaves out. Empty when nothing is hidden.
 * The nav drops links to these (resolveNav in navData.ts), so a hidden
 * section never leaves a menu item that lands nowhere.
 */
export function hiddenAnchors(snapshot: ContentSnapshot): Set<string> {
    const out = new Set<string>();
    for (const path of Object.keys(SECTION_PAGES) as SectionPath[]) {
        const order = sectionOrder(snapshot, path) as readonly string[] | undefined;
        if (!order) continue;
        for (const d of SECTION_PAGES[path] as readonly SectionDef[]) {
            if (d.anchor && !order.includes(d.key)) out.add(`${path}#${d.anchor}`);
        }
    }
    return out;
}
