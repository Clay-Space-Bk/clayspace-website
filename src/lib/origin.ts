/* --------------------------------------------------------------------------
   Which browser Origins count as "this site" for the admin's POSTs (sign-in,
   designer mode's agent and release endpoints). Used by src/proxy.ts.

   The request's own URL is not enough on its own: behind Vercel's edge or
   another proxy, or in `next dev` reached as 127.0.0.1 while Next thinks it
   is localhost, `req.nextUrl.origin` can differ from what the browser shows,
   and a genuine same-site form would be refused. So "this site" is any of:

     - the request URL's own origin;
     - the Host header the browser sent, with the request's scheme. A browser
       always sends the Host of the site it is talking to, so a page on
       another site can't make Host match its own Origin;
     - on Vercel only (VERCEL=1), X-Forwarded-Host / X-Forwarded-Proto, which
       Vercel's edge sets and overwrites. Elsewhere they are client-supplied
       and ignored;
     - ADMIN_ALLOWED_ORIGINS: an optional comma-separated list of exact
       origins (e.g. https://www.clayspacebk.com), for a custom domain or a
       proxy in front. Entries that aren't plain http(s) origins are ignored.

   Comparison is on normalised origins (scheme + host + non-default port). An
   Origin of "null", or anything that isn't one of the above, is cross-site.
   -------------------------------------------------------------------------- */

type Env = Record<string, string | undefined>;

/** A plain http(s) origin, normalised, or null. Rejects paths, credentials, queries. */
export function normaliseOrigin(raw: string | null | undefined): string | null {
    if (!raw || raw === "null") return null;
    const s = raw.trim();
    if (!/^https?:\/\/[^/?#@\s]+\/?$/i.test(s)) return null;
    try {
        const u = new URL(s);
        return u.origin === "null" ? null : u.origin.toLowerCase();
    } catch {
        return null;
    }
}

/** scheme + host header → origin, or null if the host isn't a plain host[:port]. */
function fromHost(proto: string, host: string | null): string | null {
    if (!host) return null;
    const h = host.split(",")[0].trim();
    if (!/^[a-z0-9.\-[\]:]+$/i.test(h)) return null;
    const scheme = proto.replace(/:$/, "").toLowerCase();
    if (scheme !== "http" && scheme !== "https") return null;
    return normaliseOrigin(`${scheme}://${h}`);
}

/** Every origin this request's site answers as. */
export function siteOrigins(req: { url: string; headers: Headers }, env: Env = process.env): Set<string> {
    const out = new Set<string>();
    const add = (o: string | null) => o && out.add(o);
    const url = new URL(req.url);
    add(normaliseOrigin(url.origin));
    add(fromHost(url.protocol, req.headers.get("host")));
    if (env.VERCEL === "1") {
        const proto = (req.headers.get("x-forwarded-proto") ?? "https").split(",")[0].trim();
        add(fromHost(proto, req.headers.get("x-forwarded-host")));
    }
    for (const entry of (env.ADMIN_ALLOWED_ORIGINS ?? "").split(",")) add(normaliseOrigin(entry));
    return out;
}

/** True only when the Origin header is present and is this site. */
export function isSameSiteOrigin(origin: string | null, req: { url: string; headers: Headers }, env: Env = process.env): boolean {
    const o = normaliseOrigin(origin);
    return o !== null && siteOrigins(req, env).has(o);
}
