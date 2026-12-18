/* --------------------------------------------------------------------------
   Validates a snapshot against the shared contract,
   docs/contracts/website-content.schema.json (JSON Schema 2020-12).

   Ajv is the reference validator for that draft, and validating against the
   schema file itself means the site and Studio ONE cannot drift apart the way
   a hand-written checker would. It runs only at build time, on the server:
   nothing here reaches a visitor's browser.
   -------------------------------------------------------------------------- */

import Ajv2020, { type ValidateFunction } from "ajv/dist/2020";
import addFormats from "ajv-formats";
import schema from "../../../docs/contracts/website-content.schema.json";
import type { ContentSnapshot } from "./types";

let compiled: ValidateFunction | undefined;

function validator(): ValidateFunction {
    if (!compiled) {
        const ajv = new Ajv2020({ allErrors: true, strict: false });
        addFormats(ajv);
        compiled = ajv.compile(schema);
    }
    return compiled;
}

export type Validation =
    | { ok: true; snapshot: ContentSnapshot }
    | { ok: false; errors: string[] };

/** Never throws. `errors` are short, human-readable lines for the build log. */
export function validateSnapshot(data: unknown): Validation {
    try {
        const validate = validator();
        if (validate(data)) return { ok: true, snapshot: data as ContentSnapshot };
        const errors = (validate.errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message ?? "is invalid"}`);
        return { ok: false, errors: errors.length ? errors : ["does not match the schema"] };
    } catch (err) {
        return { ok: false, errors: [`validator failed: ${(err as Error).message}`] };
    }
}
