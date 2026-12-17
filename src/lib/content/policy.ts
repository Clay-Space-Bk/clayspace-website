/* --------------------------------------------------------------------------
   Fail loud (WBS N5). Decides whether a snapshot that could not be used may
   fall back to the built-in content, or must fail the build.

   resolveContent() (load.ts) never throws: it reports what it found. This
   file turns that report into the build's decision:

     CONTENT_SNAPSHOT_URL set      production. A fetch error, non-200, bad
                                   JSON, schema failure or refused preview
                                   FAILS the build — a red deploy instead of a
                                   site that quietly went back to old content.
     CONTENT_SNAPSHOT_FILE set     dev and tests. Falls back with a warning,
                                   unless CONTENT_STRICT=1 (then fails too).
     neither                       the built-in content. Never fails.

   Overrides (server env, never NEXT_PUBLIC_):
     CONTENT_ALLOW_FALLBACK=1  emergency only: a failure falls back to the
                               built-in content and the build goes on, with a
                               loud warning. Remove it after the emergency.
     CONTENT_ALLOW_PREVIEW=1   accept a snapshot with kind:"preview". Only the
                               preview deploy sets it; without it a preview
                               snapshot is refused (and so fails when strict).
   -------------------------------------------------------------------------- */

import { fallbackSnapshot } from "./fallback";
import type { LoadedContent } from "./load";

export interface PolicyEnv {
    CONTENT_SNAPSHOT_FILE?: string;
    CONTENT_SNAPSHOT_URL?: string;
    CONTENT_STRICT?: string;
    CONTENT_ALLOW_FALLBACK?: string;
    CONTENT_ALLOW_PREVIEW?: string;
}

export const yes = (v: string | undefined) => /^(1|true|yes|on)$/i.test((v ?? "").trim());
const set = (v: string | undefined) => !!(v && v.trim());

/** The build fails on an unusable snapshot: a URL is configured (and no file), or CONTENT_STRICT=1 with a file. */
export function isStrict(env: PolicyEnv): boolean {
    if (set(env.CONTENT_SNAPSHOT_FILE)) return yes(env.CONTENT_STRICT);
    return set(env.CONTENT_SNAPSHOT_URL);
}

/** Thrown when the build must stop. Its message is the build log's explanation. */
export class ContentSnapshotError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ContentSnapshotError";
    }
}

/** What the policy decided, for the build log. */
export interface PolicyResult {
    content: LoadedContent;
    /** Set when CONTENT_ALLOW_FALLBACK let a failure through. */
    overridden?: string;
}

/**
 * Apply the policy to what resolveContent() found. Returns the content to
 * build with, or throws ContentSnapshotError.
 */
export function applyPolicy(loaded: LoadedContent, env: PolicyEnv): PolicyResult {
    let content = loaded;

    // A preview snapshot carries unpublished drafts: never on the public site.
    if (content.source !== "fallback" && content.snapshot.kind === "preview" && !yes(env.CONTENT_ALLOW_PREVIEW)) {
        content = {
            snapshot: fallbackSnapshot,
            source: "fallback",
            reason: `snapshot ${content.snapshot.snapshotId} is a preview (kind: "preview") and CONTENT_ALLOW_PREVIEW is not set — only the preview deploy may build from it`,
        };
    }

    // Nothing configured is not a failure.
    const configured = set(env.CONTENT_SNAPSHOT_FILE) || set(env.CONTENT_SNAPSHOT_URL);
    if (content.source !== "fallback" || !configured || !isStrict(env)) return { content };

    const why = content.reason ?? "the snapshot could not be used";
    if (yes(env.CONTENT_ALLOW_FALLBACK)) return { content, overridden: why };

    const from = set(env.CONTENT_SNAPSHOT_FILE) ? "CONTENT_SNAPSHOT_FILE is set with CONTENT_STRICT=1" : "CONTENT_SNAPSHOT_URL is set";
    throw new ContentSnapshotError(
        `[content] Build stopped: ${why}.\n` +
        `[content] ${from}, so a snapshot that cannot be used fails the build instead of publishing the built-in content. ` +
        `Fix the snapshot (or republish it from Studio ONE) and redeploy. ` +
        `In an emergency, set CONTENT_ALLOW_FALLBACK=1 to build from the built-in content once, then remove it.`,
    );
}

/** The value of `<meta name="content-snapshot">` and of out/content-snapshot.json. */
export interface LiveSnapshot {
    /** The snapshot's id, or "builtin" when the built-in content was used. */
    snapshotId: string;
    /** null for the built-in content. */
    publishedAt: string | null;
    kind: "published" | "preview" | "builtin";
}

export function liveSnapshot(content: LoadedContent): LiveSnapshot {
    if (content.source === "fallback") return { snapshotId: "builtin", publishedAt: null, kind: "builtin" };
    const s = content.snapshot;
    return { snapshotId: s.snapshotId, publishedAt: s.publishedAt, kind: s.kind ?? "published" };
}
