#!/usr/bin/env node
/* --------------------------------------------------------------------------
   Checks a built export against the slot catalog (src/lib/content/slots.ts).

     npm run check:slots -- out
         Built with no snapshot: every slot's `fallback` is the text the page
         shows, every SEO page's built-in title and description are in its
         <head>, and the build says it serves "builtin" (meta tag and
         out/content-snapshot.json). CI runs this after the build.

     npm run check:slots -- out --snapshot tests/fixtures/content/valid-all-slots.json
         Built with CONTENT_SNAPSHOT_FILE=<that file>: every published slot
         value is on its page, every published seo title/description/image
         (with alt) is in that page's <head>, and the build serves that
         snapshot id. This is the round trip for every slot.

   Both modes also check (contract v1.3):
     footer  — the footer on /, /classes and /about is exactly the resolved
               groups (resolveFooter: published, else built-in), in order,
               with each link's href (trailing slash allowed on paths) and
               external links opening in a new tab.
     images  — every <img> of a snapshot image anywhere in the export carries
               srcset = imageSrcSet(image) and a known sizes when the image
               has variants, and neither when it has none.

   Text is compared on the visible HTML: scripts (flight data) removed, tags
   stripped (<br> → line break), entities decoded, whitespace collapsed.
   -------------------------------------------------------------------------- */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { COPY_SLOTS, SEO_PAGES } from "../../src/lib/content/slots.ts";
import { resolveFooter } from "../../src/lib/content/footer.ts";
import { hiddenAnchors } from "../../src/lib/content/sections.ts";
import { IMAGE_SIZES, encodeImageUrl, imageSrcSet } from "../../src/lib/content/media.ts";

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) ?? "out";
const si = args.indexOf("--snapshot");
const snapshot = si >= 0 ? JSON.parse(readFileSync(args[si + 1], "utf8")) : null;

const decode = (s) => s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&");
const squash = (s) => s.replace(/\s+/g, " ").trim();

const htmlFor = (path) => {
    const file = join(out, path === "/" ? "" : path.replace(/^\//, ""), "index.html");
    if (!existsSync(file)) throw new Error(`${file} is missing — build first`);
    return readFileSync(file, "utf8");
};
const visible = (html) => squash(decode(html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/i, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")));
const head = (html) => html.match(/<head[\s\S]*?<\/head>/i)?.[0] ?? "";
const meta = (h, attr, name) => {
    const re = new RegExp(`<meta[^>]*${attr}="${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`, "gi");
    return [...h.matchAll(re)].map((m) => decode(m[0].match(/content="([^"]*)"/)?.[1] ?? ""));
};
const titleOf = (h) => decode(h.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");

let failed = 0, passed = 0;
const check = (ok, what) => { if (ok) passed++; else { failed++; console.error(`FAIL ${what}`); } };

const pageOf = (path) => snapshot?.pages.find((p) => (p.path.length > 1 ? p.path.replace(/\/+$/, "") : p.path) === path);
const cache = new Map();
const page = (path) => {
    if (!cache.has(path)) { const html = htmlFor(path); cache.set(path, { text: visible(html), head: head(html) }); }
    return cache.get(path);
};

// Copy slots.
for (const slot of COPY_SLOTS) {
    const published = pageOf(slot.path)?.blocks?.[slot.key];
    const want = snapshot ? published : slot.fallback;
    if (snapshot && !published) { check(false, `${slot.path} ${slot.key}: the snapshot does not set it`); continue; }
    if (!want) continue; // an empty built-in slot (e.g. /classes lede) renders nothing
    check(page(slot.path).text.includes(squash(want)), `${slot.path} ${slot.key}: "${squash(want).slice(0, 60)}…" not on the page`);
}

// SEO.
for (const p of SEO_PAGES) {
    const seo = pageOf(p.path)?.seo;
    const h = page(p.path).head;
    const title = seo?.title ?? p.fallback.title;
    const description = seo?.description ?? p.fallback.description;
    check(titleOf(h) === title, `${p.path} <title> is "${titleOf(h)}", want "${title}"`);
    check(meta(h, "name", "description").includes(description), `${p.path} meta description`);
    if (seo) {
        check(meta(h, "property", "og:title").includes(title), `${p.path} og:title`);
        check(meta(h, "property", "og:description").includes(description), `${p.path} og:description`);
        check(meta(h, "name", "twitter:title").includes(title), `${p.path} twitter:title`);
        if (seo.image) {
            check(meta(h, "property", "og:image").includes(seo.image.url), `${p.path} og:image`);
            check(meta(h, "property", "og:image:alt").includes(seo.image.alt), `${p.path} og:image:alt`);
            check(meta(h, "name", "twitter:image").includes(seo.image.url), `${p.path} twitter:image`);
            check(meta(h, "name", "twitter:image:alt").includes(seo.image.alt), `${p.path} twitter:image:alt`);
        }
    }
}

// Footer (v1.3).
const footerHtml = (html) => html.match(/<footer>[\s\S]*?<\/footer>/i)?.[0] ?? "";
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i")); return m ? decode(m[1]) : undefined; };
const groups = resolveFooter(snapshot?.footer, snapshot ? hiddenAnchors(snapshot) : undefined);
for (const path of ["/", "/classes", "/about"]) {
    const f = footerHtml(htmlFor(path));
    const headings = [...f.matchAll(/<h4 class="tp-footer-shop-widget-title">([\s\S]*?)<\/h4>/g)].map((m) => decode(m[1]));
    check(JSON.stringify(headings) === JSON.stringify(groups.map((g) => g.label)), `${path} footer groups are ${JSON.stringify(headings)}, want ${JSON.stringify(groups.map((g) => g.label))}`);
    const anchors = [...f.matchAll(/<a class="tp-line-white"[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0])
        .map((tag) => ({ href: attr(tag, "href"), target: attr(tag, "target"), rel: attr(tag, "rel"), text: squash(decode(tag.replace(/<[^>]+>/g, ""))) }));
    const want = groups.flatMap((g) => g.links);
    check(anchors.length === want.length, `${path} footer has ${anchors.length} links, want ${want.length}`);
    want.forEach((l, i) => {
        const a = anchors[i] ?? {};
        const sameHref = l.external ? a.href === l.href
            : (a.href ?? "").replace(/\/(?=#|$)/, "") === l.href.replace(/\/(?=#|$)/, "") || a.href === l.href;
        check(a.text === l.label && sameHref, `${path} footer link ${i}: ${JSON.stringify(a)}, want ${l.label} → ${l.href}`);
        if (l.external) check(a.target === "_blank" && a.rel === "noopener noreferrer", `${path} footer link ${l.href} should open in a new tab`);
    });
}

// Responsive images (v1.3): every rendered snapshot image.
if (snapshot) {
    const images = [
        ...snapshot.classes.map((c) => c.image), ...snapshot.events.map((e) => e.image), ...snapshot.team.map((p) => p.photo),
    ].filter(Boolean);
    const files = [];
    const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith(".html")) files.push(p); } };
    walk(out);
    const imgs = files.flatMap((file) => [...readFileSync(file, "utf8").replace(/<script[\s\S]*?<\/script>/gi, "").matchAll(/<img\b[^>]*>/gi)].map((m) => ({ file, tag: m[0] })));
    const sizes = new Set(Object.values(IMAGE_SIZES));
    for (const image of images) {
        const src = encodeImageUrl(image.url);
        const found = imgs.filter(({ tag }) => attr(tag, "src") === src);
        if (!found.length) continue; // not rendered (another page's category, a past event…)
        const want = imageSrcSet(image);
        for (const { file, tag } of found) {
            const where = `${file.replace(out + "/", "")} <img src=${src}>`;
            check(attr(tag, "srcset") === want, `${where}: srcset is ${JSON.stringify(attr(tag, "srcset"))}, want ${JSON.stringify(want)}`);
            check(want ? sizes.has(attr(tag, "sizes")) : attr(tag, "sizes") === undefined, `${where}: sizes is ${JSON.stringify(attr(tag, "sizes"))}`);
        }
        passed++; // rendered at least once
    }
}

// Which snapshot is live.
const id = snapshot ? snapshot.snapshotId : "builtin";
const kind = snapshot ? snapshot.kind ?? "published" : "builtin";
for (const path of ["/", "/classes", "/team"]) {
    check(meta(page(path).head, "name", "content-snapshot").join() === id, `${path} <meta name="content-snapshot"> is not "${id}"`);
    check(meta(page(path).head, "name", "content-snapshot-kind").join() === kind, `${path} <meta name="content-snapshot-kind"> is not "${kind}"`);
}
const liveFile = join(out, "content-snapshot.json");
const live = existsSync(liveFile) ? JSON.parse(readFileSync(liveFile, "utf8")) : null;
check(live?.snapshotId === id && live?.kind === kind && live?.publishedAt === (snapshot ? snapshot.publishedAt : null),
    `${liveFile} is ${JSON.stringify(live)}, want snapshotId ${id}, kind ${kind}`);

console.log(`${failed ? "FAILED" : "ok"} — ${passed} passed, ${failed} failed (${snapshot ? `snapshot ${snapshot.snapshotId}` : "built-in content"}, ${COPY_SLOTS.length} copy slots, ${SEO_PAGES.length} SEO pages)`);
process.exit(failed ? 1 : 0);
