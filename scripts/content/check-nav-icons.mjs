#!/usr/bin/env node
/* --------------------------------------------------------------------------
   Compare the nav icons in an exported page against a reference export.

     npm run check:nav-icons -- out/index.html ../reference/out/index.html

   Lists every /assets/img/ceramic-icons/*.svg the HTML references, in order
   (the rail, the mega menu and the flight data), and fails if the two lists
   differ. Use it after building with CONTENT_SNAPSHOT_FILE set to a Studio ONE
   snapshot, against a build of `main` (or one with no snapshot): a published
   nav whose items do not match navData shows up as extra about.svg entries.
   docs/ARCHITECTURE.md §6, "Checking a snapshot".
   -------------------------------------------------------------------------- */

import { readFileSync } from "node:fs";

const [page, reference] = process.argv.slice(2);
if (!page || !reference) {
    console.error("usage: check-nav-icons.mjs <page.html> <reference.html>");
    process.exit(2);
}

const icons = (file) => [...readFileSync(file, "utf8").matchAll(/ceramic-icons\/([a-z0-9-]+)\.svg/g)].map((m) => m[1]);
const count = (list) => list.reduce((acc, i) => ({ ...acc, [i]: (acc[i] ?? 0) + 1 }), {});

const got = icons(page);
const want = icons(reference);
const same = got.length === want.length && got.every((icon, i) => icon === want[i]);

console.log(`${page}: ${JSON.stringify(count(got))}`);
if (!same) {
    console.error(`FAIL: nav icons differ from ${reference}: ${JSON.stringify(count(want))}`);
    process.exit(1);
}
console.log(`ok   same ${got.length} icons, in the same order, as ${reference}`);
