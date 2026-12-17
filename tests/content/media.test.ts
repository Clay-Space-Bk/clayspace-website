// Responsive snapshot images (contract v1.3 image.variants). Run with `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { IMAGE_SIZES, encodeImageUrl, encodeSrcSetUrl, imageSrcSet, responsiveAttrs } from "@/lib/content/media";
import { classOffering, eventOffering, photoOf, teamGroups } from "@/lib/content/select";
import { validateSnapshot } from "@/lib/content/validate";
import type { ContentImage, ContentSnapshot } from "@/lib/content/types";

const v13 = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/content/valid-v13.json"), "utf8")) as ContentSnapshot;
const base: ContentImage = { url: "https://m.example.com/a.jpg", alt: "A pot", width: 1600, height: 1200 };

test("no variants → no srcset, and photoOf is exactly as before v1.3", () => {
    assert.equal(imageSrcSet(base), undefined);
    assert.equal(imageSrcSet({ ...base, variants: [] }), undefined);
    assert.deepEqual(responsiveAttrs(base, "tile"), {});
    const photo = photoOf(base);
    assert.deepEqual(Object.keys(photo), ["src", "alt", "width", "height"]);
    assert.deepEqual(photo, { src: base.url, alt: "A pot", width: 1600, height: 1200 });
});

test("variants plus the original, ascending by width", () => {
    const image = { ...base, variants: [{ url: "https://m.example.com/a-960.jpg", width: 960 }, { url: "https://m.example.com/a-320.jpg", width: 320 }] };
    assert.equal(imageSrcSet(image), "https://m.example.com/a-320.jpg 320w, https://m.example.com/a-960.jpg 960w, https://m.example.com/a.jpg 1600w");
    assert.deepEqual(responsiveAttrs(image, "tile"), { srcSet: imageSrcSet(image), sizes: IMAGE_SIZES.tile });
    assert.deepEqual(responsiveAttrs(image, "teamPhoto").sizes, "96px");
    assert.equal(photoOf(image).srcSet, imageSrcSet(image));
    assert.equal(photoOf(image).src, base.url);
});

test("original width unknown → described as the largest; the original wins a tie", () => {
    const image = { url: base.url, width: 0, variants: [{ url: "https://m.example.com/a-640.jpg", width: 640 }, { url: "https://m.example.com/a-1280.jpg", width: 1280 }] };
    assert.equal(imageSrcSet(image), "https://m.example.com/a-640.jpg 640w, https://m.example.com/a.jpg 1280w");
    const noWidth = { url: base.url, width: undefined as unknown as number, variants: [{ url: "https://m.example.com/a-640.jpg", width: 640 }] };
    assert.equal(imageSrcSet(noWidth), "https://m.example.com/a.jpg 640w");
});

test("duplicate widths keep the first; bad widths are skipped", () => {
    const image = { ...base, variants: [
        { url: "https://m.example.com/x.jpg", width: 640 },
        { url: "https://m.example.com/y.jpg", width: 640 },
        { url: "https://m.example.com/z.jpg", width: 1600 },
        { url: "https://m.example.com/bad.jpg", width: 0 },
        { url: "https://m.example.com/bad2.jpg", width: 12.5 },
    ] };
    assert.equal(imageSrcSet(image), "https://m.example.com/x.jpg 640w, https://m.example.com/a.jpg 1600w");
    assert.equal(imageSrcSet({ ...base, variants: [{ url: "https://m.example.com/bad.jpg", width: -1 }] }), undefined);
});

test("URLs are made safe for srcset: whitespace and a trailing comma are encoded", () => {
    assert.equal(encodeImageUrl("https://m.example.com/a b\t.jpg"), "https://m.example.com/a%20b%09.jpg");
    assert.equal(encodeImageUrl("https://m.example.com/a,b,"), "https://m.example.com/a,b,", "src keeps commas, as before v1.3");
    assert.equal(encodeSrcSetUrl("https://m.example.com/a,b,,"), "https://m.example.com/a,b%2C%2C");
    const image = { ...base, url: "https://m.example.com/my pot.jpg", variants: [{ url: "https://m.example.com/my pot-320.jpg", width: 320 }] };
    assert.equal(imageSrcSet(image), "https://m.example.com/my%20pot-320.jpg 320w, https://m.example.com/my%20pot.jpg 1600w");
    assert.equal(photoOf(image).src, "https://m.example.com/my%20pot.jpg");
});

test("sizes are one per render slot and parse as a sizes list", () => {
    assert.deepEqual(Object.keys(IMAGE_SIZES).sort(), ["teamPhoto", "tile"]);
    for (const s of Object.values(IMAGE_SIZES)) {
        const parts = s.split(",").map((p) => p.trim());
        // every entry but the last has a media condition; the last is a bare length
        parts.slice(0, -1).forEach((p) => assert.match(p, /^\(max-width: \d+px\) \d+(vw|px)$/));
        assert.match(parts.at(-1)!, /^\d+(px|vw)$/);
    }
});

test("v1.3 fixture: classes, events and team carry srcSet only where published", () => {
    assert.ok(validateSnapshot(v13).ok);
    const [wheel, handbuilding] = v13.classes.map((c) => classOffering(c, { ctaLabel: "Book" }));
    assert.equal(wheel.photo?.srcSet,
        "https://media.example.com/website/classes/wheel-320.jpg 320w, https://media.example.com/website/classes/wheel-640.jpg 640w, " +
        "https://media.example.com/website/classes/wheel-960.jpg 960w, https://media.example.com/website/classes/wheel-1600.jpg 1600w");
    assert.equal(handbuilding.photo?.srcSet, undefined);
    assert.ok(!("srcSet" in handbuilding.photo!));
    assert.match(eventOffering(v13.events[0]).photo!.srcSet!, /market-640\.jpg 640w, .*market-1280\.jpg 1280w, .*market\.jpg 2000w$/);
    const janine = teamGroups(v13).flatMap((g) => g.people)[0];
    assert.equal(janine[3]?.photo?.srcSet, "https://media.example.com/website/team/janine-192.jpg 192w, https://media.example.com/website/team/janine-320.jpg 320w, https://media.example.com/website/team/janine.jpg 800w");
});

test("the contract caps variants at 8 and requires https", () => {
    const many = { ...v13, classes: [{ ...v13.classes[0], image: { ...v13.classes[0].image!, variants: Array.from({ length: 9 }, (_, i) => ({ url: `https://m.example.com/${i}.jpg`, width: 100 + i })) } }] };
    assert.equal(validateSnapshot(many).ok, false);
    const http = { ...v13, classes: [{ ...v13.classes[0], image: { ...v13.classes[0].image!, variants: [{ url: "http://m.example.com/a.jpg", width: 100 }] } }] };
    assert.equal(validateSnapshot(http).ok, false);
    const extra = { ...v13, classes: [{ ...v13.classes[0], image: { ...v13.classes[0].image!, variants: [{ url: "https://m.example.com/a.jpg", width: 100, height: 75 }] } }] };
    assert.equal(validateSnapshot(extra).ok, false);
});
