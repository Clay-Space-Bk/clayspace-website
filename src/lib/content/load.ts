/* --------------------------------------------------------------------------
   Build-time content loader. Server-only: page and layout server components
   await loadContent(); client components get plain props from them.

   Where the snapshot comes from (server/build-time env, never NEXT_PUBLIC_):
     CONTENT_SNAPSHOT_FILE  a local JSON file — dev and tests. Wins if both set.
     CONTENT_SNAPSHOT_URL   an https URL Studio ONE publishes to.
   Neither set → the built-in content (fallback.ts).

   The loader never throws. A missing setting, network error, non-200, bad
   JSON or a schema failure all fall back to the built-in content and print
   one `[content]` line in the build log saying why. The result is memoised,
   so each build process fetches once (Next may use several workers for static
   generation; each fetches once and logs once).
   -------------------------------------------------------------------------- */

import { readFile } from "node:fs/promises";
import { fallbackSnapshot } from "./fallback";
import type { ContentSnapshot } from "./types";
import { validateSnapshot } from "./validate";

export type ContentSource = "file" | "url" | "fallback";

export interface LoadedContent {
    snapshot: ContentSnapshot;
    source: ContentSource;
    /** Present when the fallback was used: why. */
    reason?: string;
}

export interface LoaderEnv {
    CONTENT_SNAPSHOT_FILE?: string;
    CONTENT_SNAPSHOT_URL?: string;
}

export interface LoaderDeps {
    fetch: (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
    readFile: (path: string) => Promise<string>;
    timeoutMs: number;
}

const defaultDeps: LoaderDeps = {
    fetch: (url, init) => fetch(url, init),
    readFile: (path) => readFile(path, "utf8"),
    timeoutMs: 15_000,
};

const clean = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

/** The URL's origin only: a signed URL's query string must not reach a build log. */
const where = (url: string) => {
    try { return new URL(url).origin; } catch { return "an invalid URL"; }
};

const fallback = (reason: string): LoadedContent => ({ snapshot: fallbackSnapshot, source: "fallback", reason });

function parse(text: string, from: string, source: ContentSource): LoadedContent {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch (err) {
        return fallback(`${from} is not valid JSON (${(err as Error).message})`);
    }
    const result = validateSnapshot(data);
    if (!result.ok) {
        const shown = result.errors.slice(0, 5).join("; ");
        const more = result.errors.length > 5 ? ` (+${result.errors.length - 5} more)` : "";
        return fallback(`${from} does not match docs/contracts/website-content.schema.json: ${shown}${more}`);
    }
    return { snapshot: result.snapshot, source };
}

/** Resolve the snapshot once. Pure apart from `deps`; never throws. */
export async function resolveContent(env: LoaderEnv, deps: LoaderDeps = defaultDeps): Promise<LoadedContent> {
    try {
        const file = clean(env.CONTENT_SNAPSHOT_FILE);
        if (file) {
            let text: string;
            try {
                text = await deps.readFile(file);
            } catch (err) {
                return fallback(`CONTENT_SNAPSHOT_FILE ${file} could not be read (${(err as NodeJS.ErrnoException).code ?? (err as Error).message})`);
            }
            return parse(text, `CONTENT_SNAPSHOT_FILE ${file}`, "file");
        }

        const url = clean(env.CONTENT_SNAPSHOT_URL);
        if (!url) return fallback("CONTENT_SNAPSHOT_URL is not set");
        if (!/^https?:\/\//.test(url)) return fallback("CONTENT_SNAPSHOT_URL is not an http(s) URL");

        let res: Awaited<ReturnType<LoaderDeps["fetch"]>>;
        try {
            res = await deps.fetch(url, { signal: AbortSignal.timeout(deps.timeoutMs), headers: { accept: "application/json" } });
        } catch (err) {
            return fallback(`CONTENT_SNAPSHOT_URL (${where(url)}) could not be fetched (${(err as Error).message})`);
        }
        if (!res.ok) return fallback(`CONTENT_SNAPSHOT_URL (${where(url)}) answered HTTP ${res.status}`);
        let text: string;
        try {
            text = await res.text();
        } catch (err) {
            return fallback(`CONTENT_SNAPSHOT_URL (${where(url)}) body could not be read (${(err as Error).message})`);
        }
        return parse(text, `CONTENT_SNAPSHOT_URL (${where(url)})`, "url");
    } catch (err) {
        return fallback(`the loader failed unexpectedly (${(err as Error).message})`);
    }
}

/** The one build-log line. */
export function describe(c: LoadedContent): string {
    if (c.source === "fallback") return `[content] Using built-in content: ${c.reason}.`;
    const s = c.snapshot;
    return `[content] Using snapshot ${s.snapshotId} from ${c.source === "file" ? "CONTENT_SNAPSHOT_FILE" : "CONTENT_SNAPSHOT_URL"}, published ${s.publishedAt} by ${s.publishedBy}.`;
}

let pending: Promise<LoadedContent> | undefined;

/** The snapshot for this build: fetched and validated once per process. */
export function loadContent(): Promise<LoadedContent> {
    if (!pending) {
        pending = resolveContent({
            CONTENT_SNAPSHOT_FILE: process.env.CONTENT_SNAPSHOT_FILE,
            CONTENT_SNAPSHOT_URL: process.env.CONTENT_SNAPSHOT_URL,
        }).then((c) => {
            (c.source === "fallback" && c.reason !== "CONTENT_SNAPSHOT_URL is not set" ? console.warn : console.log)(describe(c));
            return c;
        });
    }
    return pending;
}

/** Shorthand for pages: the snapshot itself. */
export const getSnapshot = async (): Promise<ContentSnapshot> => (await loadContent()).snapshot;
