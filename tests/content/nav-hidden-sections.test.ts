// The nav never links into a section the snapshot hides (hiddenAnchors in
// src/lib/content/sections.ts, applied by resolveNav in navData.ts), and copy
// slots inside keyed sections find their section by key. Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { nav, resolveNav } from "@/components/clayspace/navData";
import { toContentNav } from "@/lib/content/builtin/nav";
import { SECTION_PAGES, hiddenAnchors, programSectionsFrom, type ProgramPage } from "@/lib/content/sections";
import { programCopyFrom } from "@/lib/content/copy";
import { COPY_SLOTS } from "@/lib/content/slots";
import { fallbackSnapshot } from "@/lib/content/fallback";
import type { ContentSection, ContentSnapshot } from "@/lib/content/types";

const quiet = <T>(fn: () => T): T => {
    const warn = console.warn;
    console.warn = () => {};
    try { return fn(); } finally { console.warn = warn; }
};
const snap = (pages: { path: string; sections?: ContentSection[]; blocks?: Record<string, string> }[]): ContentSnapshot =>
    ({ ...fallbackSnapshot, pages: pages.map((p) => ({ path: p.path, blocks: p.blocks ?? {}, ...(p.sections ? { sections: p.sections } : {}) })) });
const hide = (...keys: string[]): ContentSection[] => keys.map((key, order) => ({ key, visible: false, order }));
const hrefs = (items = nav) => items.flatMap((n) => [n.href, n.cta?.href, ...(n.children ?? []).map((c) => c.href)]).filter(Boolean) as string[];

test("nothing hidden → no anchors, and resolveNav returns the built-in nav itself", () => {
    assert.equal(hiddenAnchors(fallbackSnapshot).size, 0);
    assert.equal(resolveNav(undefined, nav, hiddenAnchors(fallbackSnapshot)), nav);
    // reordering without hiding hides nothing
    const reordered = snap([{ path: "/about", sections: [{ key: "faq", visible: true, order: 0 }, { key: "story", visible: true, order: 1 }] }]);
    assert.equal(quiet(() => hiddenAnchors(reordered)).size, 0);
});

test("hiddenAnchors lists /path#anchor for hidden sections with an anchor; locked ones cannot be hidden", () => {
    const s = snap([
        { path: "/about", sections: hide("team", "faq", "values") }, // values has no anchor
        { path: "/cafe/", sections: hide("tea") },
        { path: "/classes", sections: hide("book") }, // locked: ignored
    ]);
    assert.deepEqual([...quiet(() => hiddenAnchors(s))].sort(), ["/about#faq", "/about#team", "/cafe#tea"]);
});

test("every nav #fragment into a catalogued page names a catalogued anchor", () => {
    const anchors = new Set(Object.entries(SECTION_PAGES).flatMap(([path, defs]) =>
        (defs as readonly { anchor?: string }[]).flatMap((d) => (d.anchor ? [`${path}#${d.anchor}`] : []))));
    for (const h of hrefs()) {
        const [path, frag] = h.split("#");
        if (frag && path in SECTION_PAGES) assert.ok(anchors.has(`${path.replace(/\/+$/, "") || "/"}#${frag}`), h);
    }
});

test("built-in nav: hidden /about sections drop their sub-menu links; the About CTA keeps its page", () => {
    const hidden = quiet(() => hiddenAnchors(snap([{ path: "/about", sections: hide("story", "team", "amenities") }])));
    const out = resolveNav(undefined, nav, hidden);
    const about = out.find((n) => n.id === "about")!;
    assert.deepEqual(about.children!.map((c) => c.href), ["/studio-map", "/about#services", "/centered-in-equity", "/about#faq", "/rules-policies", "/careers", "/contact"]);
    assert.equal(about.cta!.href, "/about", "CTA /about#story → /about");
    const membership = out.find((n) => n.id === "membership")!;
    assert.ok(!membership.children!.some((c) => c.href === "/about#amenities"), "Amenities & Perks dropped from Membership");
    for (const h of hrefs(out)) assert.ok(!hidden.has(h.replace(/\/(?=#|$)/, "")), `still links to hidden ${h}`);
    // the rest of the nav is untouched
    for (const id of ["classes", "kid-camps", "shop", "events", "cafe"]) {
        const a = out.find((n) => n.id === id), b = nav.find((n) => n.id === id);
        if (b) assert.deepEqual(a, b, id);
    }
});

test("every café section hidden → the Café branch becomes a plain link to /cafe", () => {
    const hidden = quiet(() => hiddenAnchors(snap([{ path: "/cafe", sections: hide("coffee", "tea", "bites") }])));
    const cafe = resolveNav(undefined, nav, hidden).find((n) => n.id === "cafe")!;
    assert.equal(cafe.children, undefined);
    assert.equal(cafe.href, "/cafe");
    assert.equal(cafe.cta!.href, "/cafe");
});

test("published nav: links to hidden sections are dropped too (matched by normalised href)", () => {
    const published = toContentNav(nav).map((n) => n.id === "about"
        ? { ...n, children: [...(n.children ?? []), { id: "faq-again", label: "Questions", href: "/about/#faq", order: 99 }] }
        : n);
    const hidden = quiet(() => hiddenAnchors(snap([{ path: "/about", sections: hide("faq") }])));
    const about = resolveNav(published, nav, hidden).find((n) => n.label === "About")!;
    assert.ok(!about.children!.some((c) => c.href.includes("#faq")), JSON.stringify(about.children));
    assert.ok(about.children!.some((c) => c.href === "/about#team"));
});

test("section slots on keyed pages use the section key, and it exists in the catalog", () => {
    for (const s of COPY_SLOTS) {
        const defs = SECTION_PAGES[s.path as keyof typeof SECTION_PAGES] as readonly { key: string }[] | undefined;
        if (s.sectionKey) assert.ok(defs?.some((d) => d.key === s.sectionKey), `${s.path} ${s.key} → ${s.sectionKey}`);
        if (s.section) assert.equal(defs, undefined, `${s.path} ${s.key}: has a section catalog, use sectionKey`);
    }
});

test("a section slot follows its section by key through reorder, and survives a renamed heading", () => {
    type P = ProgramPage<"/membership">;
    const data: P = {
        kicker: "k", title: "Membership", lede: "l", heroImg: "/x.jpg",
        sections: [
            { key: "levels", heading: "Levels", items: [] },
            { key: "how", heading: "How it works", items: [] },
            { key: "apply", heading: "Renamed heading", body: "built-in body" },
        ] as P["sections"],
    };
    const s = snap([{ path: "/membership", blocks: { "beforeYouApply.body": "Published body" }, sections: [{ key: "apply", visible: true, order: 0 }, { key: "levels", visible: true, order: 1 }] }]);
    const out = quiet(() => programSectionsFrom(s, "/membership", programCopyFrom(s, "/membership", data)));
    // listed sections swap into each other's places; "how" keeps its own
    assert.deepEqual(out.sections.map((x) => x.heading), ["Renamed heading", "How it works", "Levels"]);
    assert.equal(out.sections[0].body, "Published body");
    assert.ok(!("key" in out.sections[0]), "keys are stripped before the page sees them");
});
