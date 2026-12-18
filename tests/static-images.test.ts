/* Responsive copies of the site's static images (scripts/images/responsive.mjs, Y14).
   No sharp here: JPEG sizes are read from the file headers. */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import manifest from "../src/data/responsive-images.json";
import { imageStem, staticSrcSet } from "../src/lib/staticImages";

const ROOT = join(__dirname, "..");
const pub = (p: string) => join(ROOT, "public", p);

/** Width and height from a JPEG's SOF marker. */
function jpegSize(file: string): { width: number; height: number } {
    const b = readFileSync(file);
    let i = 2;
    while (i < b.length) {
        if (b[i] !== 0xff) throw new Error(`${file}: bad marker at ${i}`);
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
            return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
        i += 2 + len;
    }
    throw new Error(`${file}: no SOF`);
}

const entries = Object.entries(manifest as Record<string, { src: string; width: number; height: number; variants: { width: number; src: string }[] }>);

describe("responsive-images.json", () => {
    test("every original and copy exists, at the recorded size, named <stem>-<w>w", () => {
        assert.ok(entries.length > 0);
        for (const [stem, e] of entries) {
            assert.equal(imageStem(e.src), stem);
            assert.ok(!e.src.includes("/ceramic-icons/"), "ceramic-icons are never resized");
            assert.deepEqual(jpegSize(pub(e.src)), { width: e.width, height: e.height }, e.src);
            for (const v of e.variants) {
                assert.ok(v.width < e.width, `${v.src} is not smaller than its original`);
                assert.equal(v.src, e.src.replace(/\.jpg$/, `-${v.width}w.jpg`));
                const got = jpegSize(pub(v.src));
                assert.equal(got.width, v.width, v.src);
                assert.equal(got.height, Math.round((e.height * v.width) / e.width), v.src);
                assert.ok(statSync(pub(v.src)).size < statSync(pub(e.src)).size, `${v.src} is not lighter than the original`);
            }
        }
    });

    test("staticSrcSet: copies plus the original, ascending; nothing for unknown images", () => {
        const set = staticSrcSet({ src: "/_next/static/media/product-01.1fnlxwgpg79fi.jpg", width: 850, height: 566 });
        assert.equal(
            set,
            "/assets/img/clayspace/products/product-01-480w.jpg 480w, /assets/img/clayspace/products/product-01-640w.jpg 640w, /_next/static/media/product-01.1fnlxwgpg79fi.jpg 850w",
        );
        assert.equal(staticSrcSet("/assets/img/clayspace/products/not-there.jpg"), undefined);
        // A same-named import of a different size is a different picture: no srcset.
        assert.equal(staticSrcSet({ src: "/_next/static/media/product-01.abc.jpg", width: 10, height: 10 }), undefined);
    });

    test("every responsive copy the stylesheets name exists", () => {
        const scss = readFileSync(join(ROOT, "src/app/clayspace-brand.scss"), "utf8");
        const named = [...scss.matchAll(/url\("([^"]+)-#\{\$w\}w\.jpg"\)/g)].map((m) => m[1]);
        const widths = [...scss.matchAll(/cs-hero-photo\((\d+)\)/g)].map((m) => Number(m[1]));
        assert.ok(named.length && widths.length);
        for (const base of new Set(named)) for (const w of widths) assert.ok(existsSync(pub(`${base}-${w}w.jpg`)), `${base}-${w}w.jpg`);
    });
});
