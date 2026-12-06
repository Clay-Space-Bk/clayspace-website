import { NextResponse, type NextRequest } from "next/server";
import { designAgent } from "@/lib/design/agent";

/* --------------------------------------------------------------------------
   Pre-launch gate: one admin login in front of the whole site.

   Runs only where the app is served by Next (Vercel, and `next dev`). The
   static export ignores proxies, so builds made with `output: "export"` are
   NOT gated — see next.config.ts.

   Credentials come from the environment, never the repo:
     ADMIN_PASSWORD   required. Unset = everything stays locked (fails closed).
     ADMIN_USERNAME   optional, default "admin".
   A session is a signed cookie keyed on the password, so changing
   ADMIN_PASSWORD signs everyone out.

   Signing in lands on /admin/, which offers designer mode or the live site.
   Designer mode's agent (POST /admin/design/agent/) is answered here too,
   for a signed-in admin only — see src/lib/design/agent.ts.
   -------------------------------------------------------------------------- */

const LOGIN = "/admin-login/";
const LOGOUT = "/admin-logout/";
const HOME = "/admin/";
const AGENT = "/admin/design/agent/";
const COOKIE = "cs_admin";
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

/** Only same-site paths; never `//host` or a full URL. */
function safeNext(raw: FormDataEntryValue | string | null): string {
    const v = typeof raw === "string" ? raw : "";
    return v.startsWith("/") && !v.startsWith("//") && !v.startsWith(LOGIN) ? v : "/";
}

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
    const password = process.env.ADMIN_PASSWORD ?? "";
    const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
    const secret = `clayspace-admin:${password}`;

    if (pathname === LOGOUT) {
        const res = NextResponse.redirect(new URL(LOGIN, req.url), 303);
        res.cookies.delete(COOKIE);
        return noindex(res);
    }

    if (pathname === LOGIN && req.method === "POST") {
        const form = await req.formData();
        const next = safeNext(form.get("next"));
        if (!password) return noindex(toLogin(req, { error: "setup" }));
        const user = String(form.get("username") ?? "").trim().toLowerCase();
        const pass = String(form.get("password") ?? "");
        const ok = (await same(user, username, secret)) && (await same(pass, password, secret));
        if (!ok) return noindex(toLogin(req, { error: "1", next }));
        const exp = Date.now() + SESSION_DAYS * 864e5;
        const res = NextResponse.redirect(toHome(req, next), 303);
        res.cookies.set(COOKIE, `${exp}.${await hmac(secret, `admin.${exp}`)}`, {
            httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
        });
        return noindex(res);
    }

    const signedIn = !!password && (await validSession(req.cookies.get(COOKIE)?.value, secret));

    if (pathname === LOGIN) {
        if (signedIn) return noindex(NextResponse.redirect(toHome(req, safeNext(req.nextUrl.searchParams.get("next"))), 303));
        return noindex(NextResponse.next());
    }

    if (pathname === AGENT) {
        const sameOrigin = req.headers.get("origin") === req.nextUrl.origin;
        if (!signedIn || req.method !== "POST" || !sameOrigin) return noindex(new NextResponse(null, { status: signedIn ? 405 : 401 }));
        return noindex(await designAgent(req));
    }

    if (!signedIn) {
        return noindex(toLogin(req, password ? { next: pathname + req.nextUrl.search } : { error: "setup" }));
    }
    return noindex(NextResponse.next());
}

export const config = {
    // Everything except build assets and the files the sign-in page itself needs.
    matcher: ["/((?!_next/static|_next/image|assets/|favicon.ico|icon.svg).*)"],
};
