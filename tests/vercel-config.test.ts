import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* The admin gate (src/proxy.ts) only runs when Vercel builds this project
   with its Next.js builder. The project's own setting reads `framework: null`
   ("Other") in Vercel's API; vercel.json overrides it. Keep it pinned. */
test("vercel.json pins the Next.js framework preset (the proxy depends on it)", () => {
    const cfg = JSON.parse(readFileSync("vercel.json", "utf8"));
    assert.equal(cfg.framework, "nextjs");
    assert.equal(cfg.outputDirectory, undefined, "an output directory would serve files without the proxy");
    assert.equal(cfg.buildCommand, undefined, "the build must stay `npm run build` with VERCEL=1 (no export)");
});
