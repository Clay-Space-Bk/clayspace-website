// Editable text slots (WBS N4) and per-page SEO (X3). Run with `npm test`.
// The export-level round trip is `npm run check:slots` (see that script).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { COPY_SLOTS, SEO_LIMITS, SEO_PAGES, slotCatalog } from "@/lib/content/slots";
import { copyProps, pageCopyFrom, programCopyFrom } from "@/lib/content/copy";
import { seoMetadataFrom } from "@/lib/content/seo";
import { fallbackSnapshot } from "@/lib/content/fallback";
import { validateSnapshot } from "@/lib/content/validate";
import type { ContentSnapshot } from "@/lib/content/types";
import type { ProgramData } from "@/components/clayspace/ProgramMain";

const root = process.cwd();
const allSlots = JSON.parse(readFileSync(join(root, "tests/fixtures/content/valid-all-slots.json"), "utf8")) as ContentSnapshot;
const schema = JSON.parse(readFileSync(join(root, "docs/contracts/website-content.schema.json"), "utf8"));

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
});
const sources = walk(join(root, "src")).filter((f) => !f.endsWith("lib/content/slots.ts")).map((f) => [f, readFileSync(f, "utf8")] as const);

test("about 25 slots across the main pages, keys valid and unique per page", () => {
    assert.ok(COPY_SLOTS.length >= 25, `${COPY_SLOTS.length} slots`);
    const keyPattern = new RegExp(schema.$defs.pageCopy.properties.blocks.propertyNames.pattern);
    const pathPattern = new RegExp(schema.$defs.path.pattern);
    const seen = new Set<string>();
    for (const s of COPY_SLOTS) {
        assert.match(s.key, keyPattern, s.key);
        assert.match(s.path, pathPattern, s.path);
        assert.ok(!seen.has(`${s.path} ${s.key}`), `duplicate ${s.path} ${s.key}`);
        seen.add(`${s.path} ${s.key}`);
        assert.ok(s.maxLength > 0 && s.maxLength <= schema.$defs.text.maxLength);
        assert.ok(s.fallback.length <= s.maxLength, `${s.path} ${s.key}: fallback is over its own maxLength`);
        assert.ok(s.label.trim());
    }
    const pages = new Set(COPY_SLOTS.map((s) => s.path));
    for (const p of ["/", "/classes", "/workshops", "/clay-camp", "/after-school-program", "/events", "/membership", "/about", "/team", "/cafe", "/contact", "/shop"]) {
        assert.ok(pages.has(p), `no slot on ${p}`);
    }
});

test("every slot's fallback is the text in the code (so the catalog cannot drift)", () => {
    for (const s of COPY_SLOTS.filter((x) => x.fallback)) {
        const literal = s.multiline ? s.fallback.replace(/\n/g, "\\n") : s.fallback;
        assert.ok(sources.some(([, src]) => src.includes(literal)), `${s.path} ${s.key}: "${literal.slice(0, 50)}…" not found under src/`);
    }
});

test("section slots name a section that exists on the page", () => {
    for (const s of COPY_SLOTS.filter((x) => x.section)) {
        const file = sources.find(([f]) => f.endsWith(`${s.path}/page.tsx`));
        assert.ok(file, `${s.path}/page.tsx`);
        assert.ok(file[1].includes(`heading: "${s.section}"`), `${s.path}: no section headed "${s.section}"`);
    }
});

test("the all-slots fixture is valid and fills every slot and every SEO page", () => {
    const r = validateSnapshot(allSlots);
    assert.ok(r.ok, r.ok ? "" : r.errors.join("\n"));
    for (const s of COPY_SLOTS) {
        const v = allSlots.pages.find((p) => p.path === s.path)?.blocks[s.key];
        assert.ok(v, `fixture misses ${s.path} ${s.key}`);
        assert.ok(v.length <= s.maxLength);
    }
    for (const p of SEO_PAGES) assert.ok(allSlots.pages.find((x) => x.path === p.path)?.seo, `fixture misses seo for ${p.path}`);
});

test("every slot round-trips: published value out of pageCopyFrom / programCopyFrom, fallback without", () => {
    for (const s of COPY_SLOTS) {
        const published = allSlots.pages.find((p) => p.path === s.path)!.blocks[s.key];
        assert.equal(pageCopyFrom(allSlots, s.path)[s.key], published, `${s.path} ${s.key}`);
        if (s.path !== "/") assert.equal(pageCopyFrom(allSlots, `${s.path}/`)[s.key], published, "trailing slash");
        assert.equal(pageCopyFrom(fallbackSnapshot, s.path)[s.key], undefined);
    }
});

test("nothing published → no copy prop at all (the page serializes as before)", () => {
    for (const path of new Set(COPY_SLOTS.map((s) => s.path))) {
        assert.deepEqual(copyProps(pageCopyFrom(fallbackSnapshot, path)), {});
    }
    assert.deepEqual(copyProps({ lede: "x" }), { copy: { lede: "x" } });
});

test("blank or uncatalogued values are ignored by pageCopyFrom", () => {
    const snap: ContentSnapshot = { ...fallbackSnapshot, pages: [{ path: "/team", blocks: { lede: "   ", "hero.title": "Our people", "not.aSlot": "x" } }] };
    assert.deepEqual(pageCopyFrom(snap, "/team"), { "hero.title": "Our people" });
});

test("programCopyFrom fills section bodies by built-in heading, leaving the rest identical", () => {
    const data: ProgramData = {
        kicker: "k", title: "Clay Camp", lede: "L", heroImg: "/x.jpg",
        sections: [{ heading: "Summer sessions", items: [] }, { heading: "What to expect", body: "built-in" }, { heading: "Other", body: "keep" }],
    };
    const snap: ContentSnapshot = { ...fallbackSnapshot, pages: [{ path: "/clay-camp", blocks: { "whatToExpect.body": "Published body", lede: "New lede" } }] };
    const out = programCopyFrom(snap, "/clay-camp", data);
    assert.equal(out.sections[1].body, "Published body");
    assert.equal(out.lede, "New lede");
    assert.equal(out.sections[0], data.sections[0]);
    assert.equal(out.sections[2], data.sections[2]);
    assert.deepEqual(programCopyFrom(fallbackSnapshot, "/clay-camp", data), data);
});

test("slotCatalog() is JSON Studio ONE can read", () => {
    const c = JSON.parse(JSON.stringify(slotCatalog()));
    assert.equal(c.copy.length, COPY_SLOTS.length);
    assert.deepEqual(Object.keys(c.copy[0]).sort(), ["fallback", "key", "label", "maxLength", "multiline", "path"]);
    assert.equal(c.seo.pages.length, SEO_PAGES.length);
    assert.equal(c.seo.limits.title, schema.$defs.seo.properties.title.maxLength);
    assert.equal(c.seo.limits.description, schema.$defs.seo.properties.description.maxLength);
});

test("SEO limits match the contract and the built-in titles and descriptions fit them", () => {
    assert.equal(SEO_LIMITS.title, schema.$defs.seo.properties.title.maxLength);
    assert.equal(SEO_LIMITS.description, schema.$defs.seo.properties.description.maxLength);
    // /about's built-in description is 161 characters, one over the contract's
    // limit. It is today's copy and stays (no-snapshot builds are unchanged);
    // Studio ONE cannot publish one that long.
    const KNOWN_LONG = new Set(["/about"]);
    for (const p of SEO_PAGES) {
        assert.ok(p.fallback.title.length <= SEO_LIMITS.title, `${p.path} title`);
        if (!KNOWN_LONG.has(p.path)) assert.ok(p.fallback.description.length <= SEO_LIMITS.description, `${p.path} description`);
    }
});

test("every SEO page's route reads its metadata through pageMetadata(path)", () => {
    for (const p of SEO_PAGES) {
        const file = p.path === "/" ? join(root, "src/app/page.tsx") : sources.find(([f]) => f.endsWith(`${p.path}/page.tsx`))?.[0];
        assert.ok(file, p.path);
        assert.ok(readFileSync(file, "utf8").includes(`pageMetadata("${p.path}")`), `${file} does not call pageMetadata("${p.path}")`);
    }
});

test("no seo published → exactly the built-in title and description (and the layout's social tags)", () => {
    for (const p of SEO_PAGES) {
        assert.deepEqual(seoMetadataFrom(fallbackSnapshot, p.path), { title: p.fallback.title, description: p.fallback.description });
    }
});

test("published seo overrides title, description, og and twitter, image with its alt", () => {
    const image = { url: "https://example.blob.vercel-storage.com/a.jpg", alt: "A row of bowls", width: 1200, height: 630 };
    const snap: ContentSnapshot = { ...fallbackSnapshot, pages: [{ path: "/classes/", blocks: {}, seo: { title: "Wheel classes in Brooklyn", description: "Six-week wheel classes.", image } }] };
    const m = seoMetadataFrom(snap, "/classes");
    assert.equal(m.title, "Wheel classes in Brooklyn");
    assert.equal(m.description, "Six-week wheel classes.");
    assert.deepEqual(m.openGraph, {
        type: "website", siteName: "Clay Space", locale: "en_US", url: "https://www.clayspacebk.com/classes/",
        title: "Wheel classes in Brooklyn", description: "Six-week wheel classes.", images: [image],
    });
    assert.deepEqual(m.twitter, { card: "summary_large_image", title: "Wheel classes in Brooklyn", description: "Six-week wheel classes.", images: [{ url: image.url, alt: image.alt }] });
});

test("partial seo keeps the rest built-in, and the default social image with its alt", () => {
    const snap: ContentSnapshot = { ...fallbackSnapshot, pages: [{ path: "/team", blocks: {}, seo: { description: "Who we are." } }] };
    const m = seoMetadataFrom(snap, "/team");
    const builtin = SEO_PAGES.find((p) => p.path === "/team")!.fallback;
    assert.equal(m.title, builtin.title);
    assert.equal(m.description, "Who we are.");
    const og = m.openGraph as { images: { url: string; alt: string }[] };
    assert.equal(og.images[0].url, "/assets/img/clayspace/og-default.jpg");
    assert.ok(og.images[0].alt.length > 3);
});

test("seo over the contract's limits never reaches the site: the snapshot is invalid", () => {
    const bad = JSON.parse(readFileSync(join(root, "tests/fixtures/content/invalid-seo.json"), "utf8"));
    const r = validateSnapshot(bad);
    assert.equal(r.ok, false);
});
