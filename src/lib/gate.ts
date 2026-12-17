/* --------------------------------------------------------------------------
   Which requests the admin gate (src/proxy.ts) lets through without a
   session. Pure functions, so the decision can be tested without Next.

   SITE_PUBLIC (server env, never NEXT_PUBLIC_) picks the mode:
     unset / 0 / false   pre-launch: every page needs the admin session.
     1 / true / yes      launched: the site is public; only /admin/* (designer
                         mode, its agent and its release endpoint) needs it.
   /admin-login/ and /admin-logout/ are handled before this is asked.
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

/** Whether a request to `pathname` needs a signed-in admin. */
export function access(pathname: string, sitePublic: boolean): Access {
    if (!sitePublic) return "session";
    return isAdminPath(pathname) ? "session" : "public";
}
