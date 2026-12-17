// Page sections and scheduled publishing (contract v1.2, WBS X1/X2):
// src/lib/content/sections.ts and isVisible in select.ts. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
    SECTION_CATALOG, SECTION_PAGES, builtinKeys, planSections, programSectionsFrom, sectionOrder, type ProgramPage, type SectionPath,
} from "@/lib/content/sections";
import { classOfferings, classesFor, isVisible, teamGroups, upcomingEvents } from "@/lib/content/select";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { validateSnapshot } from "@/lib/content/validate";
import type { ContentSection, ContentSnapshot } from "@/lib/content/types";

const FIXTURE = join(process.cwd(), "tests/fixtures/content/valid-v12-sections.json");
const v12 = JSON.parse(readFileSync(FIXTURE, "utf8")) as ContentSnapshot;
const quiet = <T>(fn: () => T): T => {
    const warn = console.warn;
    console.warn = () => {};
    try { return fn(); } finally { console.warn = warn; }
};
const withSections = (path: string, sections: ContentSection[]): ContentSnapshot =>
    ({ ...fallbackSnapshot, pages: [{ path, blocks: {}, sections }] });

/* ---- the catalog ---------------------------------------------------------- */

test("v1.2 fixture validates against the contract", () => {
    const r = validateSnapshot(v12);
    assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
});

test("catalog: keys are contract slugs, unique per page, and every page locks its hero first", () => {
    for (const path of Object.keys(SECTION_PAGES) as SectionPath[]) {
        const keys = builtinKeys(path);
        assert.equal(new Set(keys).size, keys.length, `${path} has a duplicate key`);
        for (const k of keys) assert.match(k, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${path} ${k}`);
        assert.equal(keys[0], "hero", `${path}: hero first`);
        assert.equal(SECTION_PAGES[path][0].locked, true, `${path}: hero locked`);
    }
    assert.deepEqual(Object.keys(SECTION_PAGES), ["/", "/classes", "/about", "/membership", "/events", "/cafe"]);
    assert.equal(SECTION_CATALOG.length, Object.values(SECTION_PAGES).reduce((n, p) => n + p.length, 0));
    assert.deepEqual(SECTION_CATALOG.filter((s) => s.locked).map((s) => `${s.path} ${s.key}`),
        ["/ hero", "/classes hero", "/classes book", "/about hero", "/membership hero", "/events hero", "/cafe hero"]);
});

/* ---- planning ------------------------------------------------------------- */

test("no sections, or nothing that changes the page → undefined (built-in render, unchanged props)", () => {
    assert.equal(sectionOrder(fallbackSnapshot, "/"), undefined);
    assert.equal(sectionOrder(withSections("/about", []), "/about"), undefined);
    const same = builtinKeys("/about").map((key, order) => ({ key, visible: true, order }));
    assert.equal(sectionOrder(withSections("/about", same), "/about"), undefined);
    // another page's sections do not touch this one
    assert.equal(sectionOrder(withSections("/classes", [{ key: "notes", visible: false, order: 0 }]), "/about"), undefined);
});

test("home: reorder and hide; unknown keys ignored; the locked hero stays first and shown", () => {
    const order = quiet(() => sectionOrder(v12, "/"));
    assert.deepEqual(order, ["hero", "cta", "programs", "work", "workshops", "amenities", "quote", "news"]);
});

test("/classes: reorder and hide; the locked #book schedule cannot be hidden", () => {
    const order = quiet(() => sectionOrder(v12, "/classes"));
    assert.deepEqual(order, ["hero", "private", "book", "try", "classes"]);
});

test("/about: reorder and hide", () => {
    assert.deepEqual(sectionOrder(v12, "/about"), ["hero", "faq", "story", "team", "amenities", "studio-map", "services"]);
});

test("sections the snapshot does not list keep their built-in position", () => {
    // Only cta and quote listed: they swap places; everything else stays put.
    const plan = planSections(SECTION_PAGES["/"], [{ key: "cta", visible: true, order: 0 }, { key: "quote", visible: true, order: 1 }]);
    assert.deepEqual(plan.keys, ["hero", "cta", "programs", "work", "workshops", "amenities", "numbers", "news", "quote"]);
    // Ties keep built-in order.
    const tie = planSections(SECTION_PAGES["/cafe"], [{ key: "bites", visible: true, order: 0 }, { key: "coffee", visible: true, order: 0 }]);
    assert.deepEqual(tie.keys, ["hero", "coffee", "tea", "bites"]);
});

test("a locked section cannot be hidden or moved; the attempt is reported", () => {
    const plan = planSections(SECTION_PAGES["/about"], [
        { key: "hero", visible: false, order: 50 },
        { key: "faq", visible: true, order: 0 },
        { key: "faq", visible: false, order: 1 },
        { key: "nope", visible: false, order: 0 },
    ]);
    assert.equal(plan.keys[0], "hero");
    assert.ok(plan.keys.includes("faq"), "first faq entry wins");
    assert.deepEqual(plan.ignored, [{ key: "hero", why: "locked" }, { key: "faq", why: "duplicate" }, { key: "nope", why: "unknown" }]);
    // Hiding every section still leaves the hero (the page's <h1>).
    const all = builtinKeys("/about").map((key, order) => ({ key, visible: false, order }));
    assert.deepEqual(quiet(() => sectionOrder(withSections("/about", all), "/about")), ["hero"]);
    // /classes: hero and book survive hiding everything.
    const cls = builtinKeys("/classes").map((key, order) => ({ key, visible: false, order }));
    assert.deepEqual(quiet(() => sectionOrder(withSections("/classes", cls), "/classes")), ["hero", "book"]);
});

test("ignored entries print one [content] line each, once per process", () => {
    const lines: string[] = [];
    const warn = console.warn;
    console.warn = (l: string) => { lines.push(l); };
    try {
        const s = withSections("/cafe", [{ key: "hero", visible: false, order: 0 }, { key: "pastries", visible: true, order: 1 }]);
        sectionOrder(s, "/cafe");
        sectionOrder(s, "/cafe");
    } finally { console.warn = warn; }
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^\[content\] \/cafe: section "hero" ignored \(locked/);
    assert.match(lines[1], /"pastries" ignored \(not a section/);
});

test("paths match with or without a trailing slash", () => {
    assert.deepEqual(sectionOrder(withSections("/cafe/", [{ key: "bites", visible: true, order: 0 }, { key: "coffee", visible: true, order: 1 }]), "/cafe"),
        ["hero", "bites", "tea", "coffee"]);
});

/* ---- ProgramMain pages ---------------------------------------------------- */

const page: ProgramPage<"/classes"> = {
    kicker: "k", title: "t", lede: "", heroImg: "/x.jpg",
    sections: [
        { key: "classes", items: [] },
        { key: "book", id: "book", heading: "Book" },
        { key: "try", heading: "Try" },
        { key: "private", heading: "Private" },
        { key: "notes", body: "Notes" },
    ],
};

test("programSectionsFrom: no plan → same sections, keys stripped, nothing added (props unchanged)", () => {
    const out = programSectionsFrom(fallbackSnapshot, "/classes", page);
    assert.equal(JSON.stringify(out), JSON.stringify({ ...page, sections: [{ items: [] }, { id: "book", heading: "Book" }, { heading: "Try" }, { heading: "Private" }, { body: "Notes" }] }));
});

test("programSectionsFrom: reorders, hides, and marks moved sections with their built-in index", () => {
    const out = quiet(() => programSectionsFrom(v12, "/classes", page));
    assert.deepEqual(out.sections, [
        { heading: "Private", imgIndex: 3 },
        { id: "book", heading: "Book" },
        { heading: "Try" },
        { items: [], imgIndex: 0 },
    ]);
    assert.ok(out.sections.every((s) => !("key" in s)));
});

test("programSectionsFrom: a key missing from the catalog fails the build", () => {
    const bad = { ...page, sections: [...page.sections, { key: "extra", heading: "x" }] } as unknown as ProgramPage<"/classes">;
    assert.throws(() => programSectionsFrom(fallbackSnapshot, "/classes", bad), /not in SECTION_PAGES/);
    const dup = { ...page, sections: [...page.sections, { key: "try", heading: "again" }] } as ProgramPage<"/classes">;
    assert.throws(() => programSectionsFrom(fallbackSnapshot, "/classes", dup), /used twice/);
});

test("/events: a conditional section absent from the page is skipped, not invented", () => {
    const ev: ProgramPage<"/events"> = { kicker: "", title: "", lede: "", heroImg: "", sections: [{ key: "recurring", heading: "R" }, { key: "host", heading: "H" }] };
    const out = quiet(() => programSectionsFrom(v12, "/events", ev));
    assert.deepEqual(out.sections.map((s) => s.heading), ["H", "R"]);
});

/* ---- scheduling (visibleFrom) -------------------------------------------- */

const NOW = new Date("2026-12-17T17:00:00Z");

test("isVisible: absent, past and exactly-now are shown; future and unparseable are hidden", () => {
    assert.equal(isVisible({}, NOW), true);
    assert.equal(isVisible({ visibleFrom: "2026-12-17T16:59:59Z" }, NOW), true);
    assert.equal(isVisible({ visibleFrom: "2026-12-17T17:00:00Z" }, NOW), true);
    assert.equal(isVisible({ visibleFrom: "2026-12-17T17:00:01Z" }, NOW), false);
    // A New York midnight with an offset: hidden at 23:59 EST the day before, shown at 00:00.
    assert.equal(isVisible({ visibleFrom: "2026-12-18T00:00:00-05:00" }, new Date("2026-12-18T04:59:00Z")), false);
    assert.equal(isVisible({ visibleFrom: "2026-12-18T00:00:00-05:00" }, new Date("2026-12-18T05:00:00Z")), true);
    assert.equal(isVisible({ visibleFrom: "not a date" }, NOW), false);
});

test("classes: a future visibleFrom hides the class; a past one shows it", () => {
    const ids = classesFor(v12, "adult", "class", NOW).map((c) => c.id);
    assert.ok(!ids.includes("next-level"), "scheduled class hidden");
    assert.ok(ids.includes("center-and-throw"), "past visibleFrom shown");
    // ...and once the build runs after the time, it appears.
    assert.ok(classesFor(v12, "adult", "class", new Date("2099-01-01T05:00:00Z")).some((c) => c.id === "next-level"));
    // The default clock is the build's.
    assert.ok(!classOfferings(v12, "adult", "class", { ctaLabel: "Book" }).some((o) => o.title === "Next Level"));
});

test("events: future visibleFrom hidden, past visibleFrom and none shown", () => {
    assert.deepEqual(upcomingEvents(v12, NOW).map((e) => e.id), ["fixture-open-studio", "fixture-announced-show"]);
    assert.deepEqual(upcomingEvents(v12, new Date("2099-11-02T00:00:00Z")).map((e) => e.id), ["fixture-scheduled-market"]);
});

test("team: a future visibleFrom keeps the person off /team and /about until then", () => {
    const names = (at: Date) => teamGroups(v12, at).flatMap((g) => g.people.map((p) => p[0]));
    assert.ok(!names(NOW).includes("Olivia Hock"));
    assert.ok(names(new Date("2099-01-02T00:00:00Z")).includes("Olivia Hock"));
    assert.ok(names(NOW).includes("Janine Sopp"));
});

test("visibleFrom does not trigger the empty-collection fallback: all-scheduled means none shown", () => {
    const all: ContentSnapshot = { ...fallbackSnapshot, classes: fallbackSnapshot.classes.map((c) => ({ ...c, visibleFrom: "2099-01-01T00:00:00Z" })) };
    assert.deepEqual(classesFor(all, "adult", "class", NOW), []);
});
