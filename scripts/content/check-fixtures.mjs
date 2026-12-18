#!/usr/bin/env node
/* --------------------------------------------------------------------------
   CI: validate the content fixtures against the shared contract.

     tests/fixtures/content/valid-*.json       must pass
     tests/fixtures/content/studio-one-*.json  must pass (real Studio ONE output)
     tests/fixtures/content/invalid-*.json     must fail

   Plain Node + ajv, independent of the site's TypeScript, so a fixture that
   drifts from docs/contracts/website-content.schema.json fails here even if
   the loader code is wrong too. Usage: npm run check:content [-- file.json ...]
   Extra files given on the command line must pass (e.g. a snapshot from
   Studio ONE you want to check before publishing).
   -------------------------------------------------------------------------- */

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const schema = JSON.parse(readFileSync(join(root, "docs/contracts/website-content.schema.json"), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

const dir = join(root, "tests/fixtures/content");
const fixtures = readdirSync(dir).filter((f) => /^(valid|invalid|studio-one)-.*\.json$/.test(f)).map((f) => join(dir, f));
const extra = process.argv.slice(2);

let failed = 0;
for (const file of [...fixtures, ...extra]) {
    const expectValid = extra.includes(file) || !basename(file).startsWith("invalid-");
    let ok, why = "";
    try {
        ok = validate(JSON.parse(readFileSync(file, "utf8")));
        if (!ok) why = validate.errors.slice(0, 5).map((e) => `${e.instancePath || "/"} ${e.message}`).join("; ");
    } catch (err) {
        ok = false;
        why = err.message;
    }
    const pass = ok === expectValid;
    if (!pass) failed++;
    console.log(`${pass ? "ok  " : "FAIL"} ${file.replace(root + "/", "")} — expected ${expectValid ? "valid" : "invalid"}, ${ok ? "valid" : `invalid: ${why}`}`);
}

if (fixtures.length === 0) { console.error("no fixtures found in tests/fixtures/content"); process.exit(1); }
process.exit(failed ? 1 : 0);
