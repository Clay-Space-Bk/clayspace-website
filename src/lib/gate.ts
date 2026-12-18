/* --------------------------------------------------------------------------
   Which requests the admin gate (src/proxy.ts) lets through without a
   session. Pure functions, so the decision can be tested without Next.

   SITE_PUBLIC (server env, never NEXT_PUBLIC_) picks the mode:
     unset / 0 / false   pre-launch: every page needs the admin session.
     1 / true / yes      launched: the site is public; only /admin/* (designer
                         mode, its agent and its release endpoint) needs it.
   /admin-login/ and /admin-logout/ are handled before this is asked.

   One file is public in BOTH modes: /content-snapshot.json, read with GET or
   HEAD. It is {snapshotId, publishedAt, kind} — which published snapshot the
   build used — and holds no secrets. Studio ONE's live readback fetches it
   before launch, when everything else is behind the gate. The match is exact
   (and case-sensitive) on the decoded path with slashes collapsed, so `/content-snapshot.json/../admin/` and encoded
   variants are not it and stay gated.
   -------------------------------------------------------------------------- */

export type Access = "public" | "session";

/** SITE_PUBLIC as a boolean. Anything but an explicit yes keeps the site gated. */
export function isSitePublic(value: string | undefined = process.env.SITE_PUBLIC): boolean {
    return /^(1|true|yes|on)$/i.test((value ?? "").trim());
}

/**
 * Normalise a pathname before matching it, so `/%61dmin/`, `/ADMIN/` or
 * `//admin/` can't step around the /admin check. Undecodable input is
 * returned lowercased as-is, which still matches conservatively.
 */
export function normalisePath(pathname: string): string {
    let p = pathname;
    try {
        p = decodeURIComponent(pathname);
    } catch {
        /* keep the raw value */
    }
    p = p.replace(/\\/g, "/").replace(/\/{2,}/g, "/").toLowerCase();
    return p.startsWith("/") ? p : `/${p}`;
}

/** /admin, /admin/ and everything under it — designer mode and its endpoints. Not /admin-login/. */
export function isAdminPath(pathname: string): boolean {
    const p = normalisePath(pathname);
    return p === "/admin" || p.startsWith("/admin/") || /^\/admin\.[^/]*$/.test(p);
}

/** Files public in both modes. Exact normalised paths; GET and HEAD only. */
export const ALWAYS_PUBLIC_FILES: readonly string[] = ["/content-snapshot.json"];

/** Whether this request reads a file that is public even before launch. */
export function isAlwaysPublic(pathname: string, method = "GET"): boolean {
    const m = method.toUpperCase();
    if (m !== "GET" && m !== "HEAD") return false;
    // Case-sensitive, unlike the /admin check: the route itself is, so
    // /CONTENT-SNAPSHOT.JSON is not this file and gets no exception.
    let p = pathname;
    try { p = decodeURIComponent(pathname); } catch { return false; }
    p = p.replace(/\\/g, "/").replace(/\/{2,}/g, "/");
    return ALWAYS_PUBLIC_FILES.includes(p);
}

/** Whether a request to `pathname` needs a signed-in admin. */
export function access(pathname: string, sitePublic: boolean, method = "GET"): Access {
    if (isAlwaysPublic(pathname, method)) return "public";
    if (!sitePublic) return "session";
    return isAdminPath(pathname) ? "session" : "public";
}
