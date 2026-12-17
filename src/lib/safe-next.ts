/* --------------------------------------------------------------------------
   Where to send someone after signing in: the `next` parameter, made safe.
   Pure and browser-safe — used by src/proxy.ts and the /admin chooser.

   Only a path on this site survives. The value is resolved the way a browser
   would resolve it (new URL against the site's origin), so `//evil.test`,
   `/\evil.test`, `/\t/evil.test` and the like, which browsers read as another
   host, fail the same-origin test instead of slipping past a prefix check.
   Anything else becomes "/".
   -------------------------------------------------------------------------- */

const FALLBACK = "/";

export function safeNextPath(raw: unknown, origin: string, refuse: string[] = []): string {
    if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 2048) return FALLBACK;
    let url: URL;
    try {
        url = new URL(raw, origin);
    } catch {
        return FALLBACK;
    }
    if (url.origin !== new URL(origin).origin) return FALLBACK;
    const path = url.pathname + url.search + url.hash;
    // The resolved path must itself start with exactly one '/': "//x" in an href is another host.
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return FALLBACK;
    if (refuse.some((p) => url.pathname.startsWith(p))) return FALLBACK;
    return path;
}
