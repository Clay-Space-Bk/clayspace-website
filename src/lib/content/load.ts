/* --------------------------------------------------------------------------
   Build-time content loader. Server-only: page and layout server components
   await loadContent(); client components get plain props from them.

   Where the snapshot comes from (server/build-time env, never NEXT_PUBLIC_):
     CONTENT_SNAPSHOT_FILE  a local JSON file — dev and tests. Wins if both set.
     CONTENT_SNAPSHOT_URL   an https URL Studio ONE publishes to.
   Neither set → the built-in content (fallback.ts).

   resolveContent() never throws. A missing setting, network error, non-200,
   bad JSON or a schema failure all resolve to the built-in content with the
   reason. loadContent() then applies the fail-loud policy (policy.ts): when
   CONTENT_SNAPSHOT_URL is set, any of those failures — or a kind:"preview"
   snapshot without CONTENT_ALLOW_PREVIEW=1 — STOPS THE BUILD with a clear
   message, unless CONTENT_ALLOW_FALLBACK=1. With only CONTENT_SNAPSHOT_FILE
   (dev) it falls back with a warning unless CONTENT_STRICT=1. Either way the
   build log gets one `[content]` line saying what was used and why. The result is memoised,
   so each build process fetches once (Next may use several workers for static
   generation; each fetches once and logs once).

   A valid snapshot with an empty classes, team or nav list gets the built-in
   list for that collection (EMPTY_MEANS_BUILTIN below) and one more
   `[content]` line naming them. Empty events stay empty.

   The URL is fetched with `?build=<ms timestamp>` appended (cacheBustedUrl):
   Studio ONE overwrites one fixed Blob pathname and fires the deploy hook at
   once, and Blob's CDN can serve the previous copy for up to ~60 s.

   CONTENT_SNAPSHOT_TOKEN (server-only, optional) is sent as
   `Authorization: Bearer <token>` — the preview deploy reads Studio ONE's
   PRIVATE Blob store (https://<store>.private.blob.vercel-storage.com/…),
   which refuses requests without it. The token goes only to the URL's own
   origin: it is sent on a redirect only when the target has the same scheme,
   host and port, and never over plain http except to a loopback host (tests).
   It is never logged — messages name the URL's origin only. A private blob
   URL is a plain URL, not a signed query, so the ?build= rule still applies.
   -------------------------------------------------------------------------- */

import { readFile } from "node:fs/promises";
import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import { fallbackSnapshot } from "./fallback";
import { applyPolicy, liveSnapshot, type LiveSnapshot } from "./policy";
import type { ContentSnapshot } from "./types";
import { validateSnapshot } from "./validate";

export type ContentSource = "file" | "url" | "fallback";

export interface LoadedContent {
    snapshot: ContentSnapshot;
    source: ContentSource;
    /** Present when the fallback was used: why. */
    reason?: string;
    /** Empty collections of a valid snapshot that were filled with the built-in ones. */
    filled?: BuiltinWhenEmpty[];
}

export interface LoaderEnv {
    CONTENT_SNAPSHOT_FILE?: string;
    CONTENT_SNAPSHOT_URL?: string;
    /** Bearer token for a private snapshot URL (Vercel Blob private store). Never logged. */
    CONTENT_SNAPSHOT_TOKEN?: string;
}

export interface LoaderDeps {
    fetch: (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
    readFile: (path: string) => Promise<string>;
    timeoutMs: number;
    /** Clock for the cache-busting parameter; defaults to Date.now. */
    now?: () => number;
}

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * A plain Node GET. Deliberately not `fetch`: Next patches the global fetch
 * and keeps build-time responses in .next/cache/fetch-cache, which survives
 * between builds (and Vercel restores it), so a rebuild would serve the old
 * snapshot. Opting out with `cache: "no-store"` would make every page dynamic
 * and break the static export. Follows up to 3 redirects, carrying a numeric
 * `build` parameter to the target (cacheBustedUrl); caps the body. An
 * Authorization header is carried only to a target with the same origin —
 * never to another host, port or scheme.
 */
function nodeGet(url: string, init: { signal: AbortSignal; headers: Record<string, string> }, redirects = 3): ReturnType<LoaderDeps["fetch"]> {
    return new Promise((resolve, reject) => {
        const get = url.startsWith("https:") ? httpsGet : httpGet;
        const req = get(url, { headers: init.headers, signal: init.signal }, (res) => {
            const status = res.statusCode ?? 0;
            if (status >= 300 && status < 400 && res.headers.location && redirects > 0) {
                res.resume();
                // Carry the cache-busting parameter to the target, under the same rules.
                const build = new URL(url).searchParams.get("build");
                const next = new URL(res.headers.location, url).toString();
                const sameOrigin = new URL(next).origin === new URL(url).origin;
                const headers = sameOrigin ? init.headers : withoutAuthorization(init.headers);
                resolve(nodeGet(build && /^\d+$/.test(build) ? cacheBustedUrl(next, Number(build)) : next, { ...init, headers }, redirects - 1));
                return;
            }
            const chunks: Buffer[] = [];
            let size = 0;
            res.on("data", (c: Buffer) => {
                size += c.length;
                if (size > MAX_BYTES) { req.destroy(new Error(`response is over ${MAX_BYTES} bytes`)); return; }
                chunks.push(c);
            });
            res.on("end", () => {
                const body = Buffer.concat(chunks).toString("utf8");
                resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(body) });
            });
            res.on("error", reject);
        });
        req.on("error", reject);
    });
}

/** The headers minus any Authorization, whatever its case. */
export function withoutAuthorization(headers: Record<string, string>): Record<string, string> {
    return Object.fromEntries(Object.entries(headers).filter(([k]) => k.toLowerCase() !== "authorization"));
}

/** Plain http is acceptable for a bearer token only on this machine (tests, local dev). */
const LOOPBACK = /^(127\.\d+\.\d+\.\d+|localhost|\[::1\])$/i;

const defaultDeps: LoaderDeps = {
    fetch: nodeGet,
    readFile: (path) => readFile(path, "utf8"),
    timeoutMs: 15_000,
};

const clean = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

/** The URL's origin only: a signed URL's query string must not reach a build log. */
const where = (url: string) => {
    try { return new URL(url).origin; } catch { return "an invalid URL"; }
};

const fallback = (reason: string): LoadedContent => ({ snapshot: fallbackSnapshot, source: "fallback", reason });

/* --------------------------------------------------------------------------
   The empty-collection rule. Decided by the coordinator, pending Chris's
   confirmation — to flip it, edit this one list:
     listed     → an empty array in a valid snapshot means "use the built-in
                  ones" (an editor cannot publish a site with no classes,
                  no team or no nav by accident).
     not listed → an empty array means "none": the page renders no cards.
   events is deliberately not listed: no events just means no "Upcoming"
   section on /events. nav also falls back in resolveNav() (navData.ts)
   whatever this says, because a site with no nav cannot be navigated, and
   footer (v1.3, optional) likewise in resolveFooter() (footer.ts), where an
   absent footer means the built-in one too.
   -------------------------------------------------------------------------- */
export const EMPTY_MEANS_BUILTIN = ["classes", "team", "nav", "footer"] as const;
export type BuiltinWhenEmpty = (typeof EMPTY_MEANS_BUILTIN)[number];

/**
 * Apply EMPTY_MEANS_BUILTIN: the snapshot with its empty listed collections
 * filled, and which. `footer` (v1.3) is optional: an absent footer is left
 * absent (every pre-v1.3 snapshot lacks one) and means the built-in footer
 * just the same — resolveFooter (footer.ts) treats absent and empty alike.
 */
export function fillEmptyCollections(snapshot: ContentSnapshot): { snapshot: ContentSnapshot; filled: BuiltinWhenEmpty[] } {
    const filled = EMPTY_MEANS_BUILTIN.filter((key) => snapshot[key]?.length === 0);
    if (!filled.length) return { snapshot, filled };
    const out = { ...snapshot };
    for (const key of filled) (out[key] as unknown) = fallbackSnapshot[key];
    return { snapshot: out, filled };
}

/** Query parameters that mean the URL is signed or otherwise must not change. */
const CONFLICTING_PARAM = /^(build|expires|x-amz-.*|x-goog-.*|.*(sig|token|credential).*)$/i;

/**
 * The snapshot URL with `build=<ms>` appended, so a CDN edge cannot answer
 * with the copy it cached before Studio ONE overwrote the blob. Left alone
 * when it already has a `build` parameter or looks signed (an extra parameter
 * can invalidate a signature, or the owner chose the query on purpose).
 */
export function cacheBustedUrl(url: string, now: number): string {
    let u: URL;
    try { u = new URL(url); } catch { return url; }
    for (const name of u.searchParams.keys()) if (CONFLICTING_PARAM.test(name)) return url;
    u.searchParams.append("build", String(now));
    return u.toString();
}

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
    const { snapshot, filled } = fillEmptyCollections(result.snapshot);
    return { snapshot, source, ...(filled.length ? { filled } : {}) };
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

        const token = clean(env.CONTENT_SNAPSHOT_TOKEN);
        const headers: Record<string, string> = { accept: "application/json" };
        if (token) {
            const u = new URL(url);
            if (u.protocol !== "https:" && !LOOPBACK.test(u.hostname)) return fallback(`CONTENT_SNAPSHOT_TOKEN is set, so CONTENT_SNAPSHOT_URL (${where(url)}) must be https`);
            if (/[\r\n]/.test(token)) return fallback("CONTENT_SNAPSHOT_TOKEN contains a line break");
            headers.authorization = `Bearer ${token}`;
        }

        let res: Awaited<ReturnType<LoaderDeps["fetch"]>>;
        try {
            res = await deps.fetch(cacheBustedUrl(url, (deps.now ?? Date.now)()), { signal: AbortSignal.timeout(deps.timeoutMs), headers });
        } catch (err) {
            return fallback(`CONTENT_SNAPSHOT_URL (${where(url)}) could not be fetched (${(err as Error).message})`);
        }
        if (!res.ok) {
            const hint = res.status === 401 || res.status === 403 ? (token ? " — check CONTENT_SNAPSHOT_TOKEN is the private store's read-write token" : " — a private Blob store needs CONTENT_SNAPSHOT_TOKEN") : "";
            return fallback(`CONTENT_SNAPSHOT_URL (${where(url)}) answered HTTP ${res.status}${hint}`);
        }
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

/** The second line, when the empty-collection rule filled something; else undefined. */
export function describeFilled(c: LoadedContent): string | undefined {
    if (!c.filled?.length) return undefined;
    return `[content] Snapshot ${c.snapshot.snapshotId} has no ${c.filled.join(", ")}: using the built-in ${c.filled.length > 1 ? "ones" : "list"} (EMPTY_MEANS_BUILTIN).`;
}

let pending: Promise<LoadedContent> | undefined;

/**
 * The snapshot for this build: fetched and validated once per process, then
 * put through the fail-loud policy (policy.ts). Rejects — failing every page
 * that awaits it, and so the build — when the policy says the build must stop.
 */
export function loadContent(): Promise<LoadedContent> {
    if (!pending) {
        const env = {
            CONTENT_SNAPSHOT_FILE: process.env.CONTENT_SNAPSHOT_FILE,
            CONTENT_SNAPSHOT_URL: process.env.CONTENT_SNAPSHOT_URL,
            CONTENT_SNAPSHOT_TOKEN: process.env.CONTENT_SNAPSHOT_TOKEN,
            CONTENT_STRICT: process.env.CONTENT_STRICT,
            CONTENT_ALLOW_FALLBACK: process.env.CONTENT_ALLOW_FALLBACK,
            CONTENT_ALLOW_PREVIEW: process.env.CONTENT_ALLOW_PREVIEW,
        };
        pending = resolveContent(env).then((loaded) => {
            let decided;
            try {
                decided = applyPolicy(loaded, env);
            } catch (err) {
                console.error((err as Error).message);
                throw err;
            }
            const c = decided.content;
            (c.source === "fallback" && c.reason !== "CONTENT_SNAPSHOT_URL is not set" ? console.warn : console.log)(describe(c));
            if (decided.overridden) console.warn("[content] CONTENT_ALLOW_FALLBACK=1: building from the built-in content despite the failure above. Remove the override once the snapshot is fixed.");
            const filled = describeFilled(c);
            if (filled) console.warn(filled);
            return c;
        });
    }
    return pending;
}

/** Shorthand for pages: the snapshot itself. */
export const getSnapshot = async (): Promise<ContentSnapshot> => (await loadContent()).snapshot;

/** Which snapshot this build is serving: the content-snapshot meta tag and /content-snapshot.json. */
export const getLiveSnapshot = async (): Promise<LiveSnapshot> => liveSnapshot(await loadContent());
