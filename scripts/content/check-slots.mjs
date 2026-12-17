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

   Text is compared on the visible HTML: scripts (flight data) removed, tags
   stripped (<br> → line break), entities decoded, whitespace collapsed.
   -------------------------------------------------------------------------- */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { COPY_SLOTS, SEO_PAGES } from "../../src/lib/content/slots.ts";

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
