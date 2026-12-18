#!/usr/bin/env node
/*
 * Responsive copies of the home page's static images (EVAL Y14, admin-control WBS task 33).
 *
 *     npm run images:responsive            write missing / stale copies + the manifest
 *     npm run images:responsive -- --check exit 1 if anything is missing or stale (writes nothing)
 *
 * For every source in SOURCES below, writes a resized copy per width NEXT TO
 * the original, named `<stem>-<width>w.<ext>` (e.g. product-01-480w.jpg), and
 * records them in src/data/responsive-images.json, which
 * src/lib/responsiveImages.ts reads to emit `srcset`. A width at or above the
 * original's is skipped: the original is always the largest candidate.
 *
 * The copies and the manifest are COMMITTED, not generated at build time:
 * the build and CI never need sharp, and the bytes that ship are the bytes that
 * were reviewed. Re-run after replacing a source image or editing SOURCES.
 * Idempotent: a copy is rewritten only when it is missing, older than its
 * source, or the wrong size; the manifest only when its content changes.
 *
 * sharp is the one Next itself installs (next → sharp); no extra dependency.
 * Never point this at public/assets/img/ceramic-icons/ (SVGs, built into nav
 * icon URLs at runtime).
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PUBLIC = join(ROOT, "public");
const MANIFEST = join(ROOT, "src", "data", "responsive-images.json");

/** Public path → widths. Widths are what the slots need at 1x and 2x (docs/DEVELOPING.md, "Responsive images"). */
const PRODUCT = [480, 640];
const SOURCES = {
    // Home hero, a CSS background (clayspace-brand.scss picks by media query).
    "/assets/img/clayspace/studio/studio-two-potters-throwing.jpg": [1200, 1600],
    // Home "quote" section, full-bleed.
    "/assets/img/clayspace/studio/studio-wheel-room.jpg": [640, 960, 1600],
    // Home gallery, workshops and news tiles; product-02 is also the 54px quote avatar.
    "/assets/img/clayspace/products/product-01.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-02.jpg": [160, ...PRODUCT],
    "/assets/img/clayspace/products/product-04.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-06.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-07.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-08.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-09.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-10.jpg": PRODUCT,
    "/assets/img/clayspace/products/product-12.jpg": PRODUCT,
};

const check = process.argv.includes("--check");
const mtime = (p) => stat(p).then((s) => s.mtimeMs, () => null);
const problems = [];
const manifest = {};

for (const [src, widths] of Object.entries(SOURCES)) {
    if (src.includes("/ceramic-icons/")) throw new Error(`${src}: ceramic-icons are never resized`);
    const file = join(PUBLIC, src);
    const ext = extname(src);
    const stem = basename(src, ext);
    if (manifest[stem]) throw new Error(`two sources share the stem "${stem}"; the manifest is keyed by it`);
    const meta = await sharp(file).metadata();
    const srcTime = await mtime(file);
    const variants = [];

    for (const w of [...widths].sort((a, b) => a - b)) {
        if (w >= meta.width) continue;
        const h = Math.round((meta.height * w) / meta.width);
        const outPath = src.replace(new RegExp(`${ext.replace(".", "\\.")}$`), `-${w}w${ext}`);
        const out = join(PUBLIC, outPath);
        const t = await mtime(out);
        let fresh = t !== null && t >= srcTime;
        if (fresh) {
            const m = await sharp(out).metadata();
            fresh = m.width === w && m.height === h;
        }
        if (!fresh) {
            if (check) problems.push(`${outPath} is ${t === null ? "missing" : "stale"}`);
            else {
                await sharp(file)
                    .resize({ width: w, height: h, fit: "fill", kernel: "lanczos3" })
                    .jpeg({ quality: 80, mozjpeg: true })
                    .toFile(out);
                console.log(`wrote ${outPath} (${w}×${h})`);
            }
        }
        variants.push({ width: w, src: outPath });
    }
    manifest[stem] = { src, width: meta.width, height: meta.height, variants };
}

const body = `${JSON.stringify(manifest, null, 2)}\n`;
const current = await readFile(MANIFEST, "utf8").catch(() => null);
if (current !== body) {
    if (check) problems.push("src/data/responsive-images.json is out of date");
    else {
        await writeFile(MANIFEST, body);
        console.log("wrote src/data/responsive-images.json");
    }
}

if (problems.length) {
    console.error(`images:responsive --check:\n  ${problems.join("\n  ")}\nRun npm run images:responsive and commit the result.`);
    process.exit(1);
}
console.log(`${Object.keys(manifest).length} images, ${Object.values(manifest).reduce((n, m) => n + m.variants.length, 0)} copies${check ? " — all current" : ""}`);
