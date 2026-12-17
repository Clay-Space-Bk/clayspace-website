import { NextResponse, type NextRequest } from "next/server";
import { designAgent } from "@/lib/design/agent";
import { designRelease } from "@/lib/design/release";
import { access, isAdminPath, isSitePublic, normalisePath } from "@/lib/gate";
import { SHARED_PERMS, failedSignInLine, gateConfig, issueSession, readSession, timing, verifyLogin, type GateConfig, type Perm } from "@/lib/admin-auth";
import { safeNextPath } from "@/lib/safe-next";
import { isSameSiteOrigin } from "@/lib/origin";

/* --------------------------------------------------------------------------
   The admin gate. Before launch: an admin login in front of the whole site.
   After launch (SITE_PUBLIC=1): the site is public and only /admin/* —
   designer mode and its endpoints — still needs the login. See src/lib/gate.ts.

   Runs only where the app is served by Next (Vercel, and `next dev`), on the
   Node.js runtime. The static export ignores proxies, so builds made with
   `output: "export"` are NOT gated — see next.config.ts.

   Who can sign in comes from the environment, never the repo
   (src/lib/admin-auth.ts has the details):
     ADMIN_USERS           named accounts, `username:hash` per person, with
                           optional `;github=<login>;perms=design+release`.
                           When set, each session names its person and the
                           shared password is refused.
     ADMIN_SESSION_SECRET  required with ADMIN_USERS; ≥ 32 characters.
     ADMIN_PASSWORD        the shared login, used only while ADMIN_USERS is
                           unset. Unset too = everything stays locked.
     ADMIN_USERNAME        the shared login's name, default "admin".
     SITE_PUBLIC           optional. 1 = launched: gate /admin/* only. Unset =
                           gate everything. Never NEXT_PUBLIC_.
   Anything missing or malformed fails closed.

   Signing in lands on /admin/, which offers designer mode or the live site.
   GET /admin/session/ tells designer mode who is signed in. Designer mode's
   agent (POST /admin/design/agent/) is answered here too, for a signed-in
   admin only — see src/lib/design/agent.ts. So is its release button
   (POST /admin/design/release/, src/lib/design/release.ts), which opens a PR
   in clayspace-tokens recording who asked for it. The name always comes from
   the verified session cookie, never from the request body.

   Permissions (src/lib/admin-auth.ts, PERMS) are checked here, per request:
   /admin/design/* and its agent need `design`; the release endpoint needs
   `release` (and release.ts also needs the account's GitHub login). The
   shared login has `design` only. A missing permission is a 403.
   -------------------------------------------------------------------------- */

const LOGIN = "/admin-login/";
const LOGOUT = "/admin-logout/";
const HOME = "/admin/";
const AGENT = "/admin/design/agent/";
const RELEASE = "/admin/design/release/";
const SESSION = "/admin/session/";
const COOKIE = "cs_admin";
const DESIGN = "/admin/design";

/** /admin/design and everything under it, however the path is spelt. */
const isDesignPath = (pathname: string) => {
    const p = normalisePath(pathname);
    return p === DESIGN || p.startsWith(`${DESIGN}/`) || p.startsWith(`${DESIGN}.`);
};
const SESSION_DAYS = 30;

const enc = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
    return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compare two strings without leaking where they differ: HMAC both, then compare digests. */
async function same(a: string, b: string, secret: string): Promise<boolean> {
    const [x, y] = await Promise.all([hmac(secret, a), hmac(secret, b)]);
    let diff = x.length ^ y.length;
    for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return diff === 0;
}

async function validSession(value: string | undefined, secret: string): Promise<boolean> {
    if (!value) return false;
    const [exp, sig] = value.split(".");
    if (!exp || !sig || Number(exp) < Date.now()) return false;
    return same(sig, await hmac(secret, `admin.${exp}`), secret);
}

type Who = { username: string; named: boolean; perms: ReadonlySet<Perm>; github?: string };

/**
 * Who the request's session cookie belongs to, or null. Named accounts read a
 * v2 cookie, and their permissions come from ADMIN_USERS as it is now; the
 * shared login keeps its v1 cookie, is its ADMIN_USERNAME, and has SHARED_PERMS.
 */
async function sessionUser(config: GateConfig, value: string | undefined): Promise<Who | null> {
    if (config.mode === "users") {
        const u = readSession(config, value);
        return u ? { username: u.username, named: true, perms: u.perms, github: u.github } : null;
    }
    if (config.mode === "shared") return (await validSession(value, `clayspace-admin:${config.password}`)) ? { username: config.username, named: false, perms: SHARED_PERMS } : null;
    return null;
}

const sleepUntil = (t: number) => new Promise((r) => setTimeout(r, Math.max(0, t - Date.now())));

/** Only same-site paths, resolved as a browser would (src/lib/safe-next.ts); never back to the login. */
const safeNext = (req: NextRequest, raw: FormDataEntryValue | string | null) => safeNextPath(raw, req.nextUrl.origin, [LOGIN]);

/**
 * A sign-in POST must come from this site's own form. Browsers send Origin on
 * every POST and Sec-Fetch-Site on most; either one saying "another site"
 * refuses it, so a page elsewhere can't sign a visitor in to an account of its
 * choosing. A client that sends neither (curl) isn't a browser to protect.
 * "This site" is src/lib/origin.ts#siteOrigins — robust to proxies and to
 * 127.0.0.1 vs localhost, and never a cross-site origin.
 */
function sameSiteForm(req: NextRequest): boolean {
    const origin = req.headers.get("origin");
    const site = req.headers.get("sec-fetch-site");
    // Any Origin at all must be this site (src/lib/origin.ts: the URL, the Host
    // the browser sent, Vercel's forwarded host, ADMIN_ALLOWED_ORIGINS).
    if (origin !== null && !isSameSiteOrigin(origin, req)) return false;
    if (site !== null && site !== "same-origin" && site !== "none") return false;
    return true;
}

const forbidden = (message: string) => noindex(new NextResponse(message, { status: 403, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } }));

function toLogin(req: NextRequest, params: Record<string, string>) {
    const url = new URL(LOGIN, req.url);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return NextResponse.redirect(url, 303);
}

/** The chooser after sign-in; `next` is where "Live site" goes. */
function toHome(req: NextRequest, next: string) {
    const url = new URL(HOME, req.url);
    if (next !== "/") url.searchParams.set("next", next);
    return url;
}

function noindex<T extends Response>(res: T): T {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
}

export async function proxy(req: NextRequest) {
    const { pathname } = req.nextUrl;
    const gate = gateConfig();

    if (pathname === LOGOUT) {
        const res = NextResponse.redirect(new URL(LOGIN, req.url), 303);
        res.cookies.delete(COOKIE);
        return noindex(res);
    }

    if (pathname === LOGIN && req.method === "POST") {
        if (!sameSiteForm(req)) return forbidden("Sign in from this site's own sign-in page.");
        const started = Date.now();
        const form = await req.formData();
        const next = safeNext(req, form.get("next"));
        if (gate.mode === "locked") return noindex(toLogin(req, { error: "setup" }));
        const user = String(form.get("username") ?? "").trim().toLowerCase();
        const pass = String(form.get("password") ?? "");
        const exp = Date.now() + SESSION_DAYS * 864e5;
        let value: string | null = null;
        if (gate.mode === "users") {
            const account = await verifyLogin(gate, user, pass);
            if (account) value = issueSession(gate.secret, account, exp);
        } else {
            const secret = `clayspace-admin:${gate.password}`;
            const ok = (await same(user, gate.username, secret)) && (await same(pass, gate.password, secret));
            if (ok) value = `${exp}.${await hmac(secret, `admin.${exp}`)}`;
        }
        if (!value) {
            // No storage on Vercel, so no lockout: a failed named sign-in answers
            // no sooner than timing.failDelayMs after it arrived.
            if (gate.mode === "users") {
                console.warn(failedSignInLine(gate, user));
                await sleepUntil(started + timing.failDelayMs);
            }
            return noindex(toLogin(req, { error: "1", next }));
        }
        const res = NextResponse.redirect(toHome(req, next), 303);
        res.cookies.set(COOKIE, value, {
            httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
        });
        return noindex(res);
    }

    const who = await sessionUser(gate, req.cookies.get(COOKIE)?.value);
    const signedIn = who !== null;

    if (pathname === LOGIN) {
        if (signedIn) return noindex(NextResponse.redirect(toHome(req, safeNext(req, req.nextUrl.searchParams.get("next"))), 303));
        return noindex(NextResponse.next());
    }

    // Who is signed in, for designer mode's header. Never cached.
    if (pathname === SESSION) {
        if (!who) return noindex(new NextResponse(null, { status: 401 }));
        if (req.method !== "GET") return noindex(new NextResponse(null, { status: 405 }));
        return noindex(NextResponse.json({ username: who.username, named: who.named, perms: [...who.perms], github: who.github ?? null }, { headers: { "cache-control": "no-store" } }));
    }

    // Designer mode's endpoints: signed-in, same-origin POSTs only, in either mode,
    // and only for an account with the permission.
    if (pathname === AGENT || pathname === RELEASE) {
        const sameOrigin = isSameSiteOrigin(req.headers.get("origin"), req);
        if (!who || req.method !== "POST" || !sameOrigin) return noindex(new NextResponse(null, { status: who ? 405 : 401 }));
        const need: Perm = pathname === AGENT ? "design" : "release";
        if (!who.perms.has(need)) return noindex(NextResponse.json({ error: need === "release" ? `${who.username} can't open release PRs. Ask someone with the release permission, or use the download.` : `${who.username} can't use designer mode.` }, { status: 403 }));
        return noindex(await (pathname === AGENT ? designAgent(req, who.username) : designRelease(req, process.env, undefined, { username: who.username, named: who.named, github: who.github, perms: [...who.perms] })));
    }

    // Designer mode itself needs `design`.
    if (who && isDesignPath(pathname) && !who.perms.has("design")) return forbidden(`${who.username} can't use designer mode. Ask for the design permission.`);

    // Launched (SITE_PUBLIC=1): everything outside /admin/* is the public site.
    // In either mode, GET/HEAD /content-snapshot.json is public (src/lib/gate.ts).
    if (access(pathname, isSitePublic(), req.method) === "public") return NextResponse.next();

    if (!signedIn) {
        // An unknown /admin/* POST gets a status, not a sign-in page.
        if (req.method !== "GET" && req.method !== "HEAD" && isAdminPath(pathname)) return noindex(new NextResponse(null, { status: 401 }));
        return noindex(toLogin(req, gate.mode === "locked" ? { error: "setup" } : { next: pathname + req.nextUrl.search }));
    }
    return noindex(NextResponse.next());
}

export const config = {
    // Everything except build assets and the files the sign-in page itself needs.
    matcher: ["/((?!_next/static|_next/image|assets/|favicon.ico|icon.svg).*)"],
};
