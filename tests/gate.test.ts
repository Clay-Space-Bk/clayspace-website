import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { access, isAdminPath, isSitePublic } from "../src/lib/gate";
import { proxy } from "../src/proxy";

const ORIGIN = "https://clayspace.test";
const PUBLIC_PATHS = ["/", "/classes/", "/membership/apply/", "/style-guide/", "/administrator/", "/admin-login/", "/robots.txt"];
const ADMIN_PATHS = ["/admin", "/admin/", "/admin/design/", "/admin/design/agent/", "/admin/design/release/", "/admin/anything/new/",
    "/ADMIN/", "/%61dmin/", "//admin/design/", "/admin/index.txt", "/admin.txt"];

describe("isSitePublic", () => {
    test("only an explicit yes opens the site", () => {
        for (const v of ["1", "true", "TRUE", "yes", " on "]) assert.equal(isSitePublic(v), true, v);
        for (const v of [undefined, "", "0", "false", "no", "public", "2"]) assert.equal(isSitePublic(v), false, String(v));
    });
});

describe("access", () => {
    test("pre-launch: every path needs the session", () => {
        for (const p of [...PUBLIC_PATHS, ...ADMIN_PATHS]) assert.equal(access(p, false), "session", p);
    });
    test("SITE_PUBLIC: only /admin/* needs the session", () => {
        for (const p of PUBLIC_PATHS) assert.equal(access(p, true), "public", p);
        for (const p of ADMIN_PATHS) assert.equal(access(p, true), "session", p);
    });
    test("/admin-login and look-alikes are not admin paths", () => {
        for (const p of ["/admin-login/", "/admin-logout/", "/administrator/", "/adminx"]) assert.equal(isAdminPath(p), false, p);
    });
});

/* ---- the proxy itself ---------------------------------------------------- */

const saved = { ...process.env };
function env(vars: Record<string, string | undefined>) {
    for (const [k, v] of Object.entries(vars)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
}

const req = (path: string, init: { method?: string; cookie?: string; origin?: string; body?: BodyInit } = {}) =>
    new NextRequest(`${ORIGIN}${path}`, {
        method: init.method ?? "GET",
        headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.origin ? { origin: init.origin } : {}) },
        body: init.body,
    });

async function signIn(): Promise<string> {
    const res = await proxy(req("/admin-login/", { method: "POST", body: new URLSearchParams({ username: "admin", password: "pw-for-tests", next: "/" }) }));
    assert.equal(res.status, 303);
    const set = res.headers.get("set-cookie") ?? "";
    const cookie = /cs_admin=[^;]+/.exec(set)?.[0];
    assert.ok(cookie, "sign-in sets the session cookie");
    return cookie;
}

const passes = (res: Response) => res.headers.get("x-middleware-next") === "1";
const toLogin = (res: Response) => res.status === 303 && (res.headers.get("location") ?? "").includes("/admin-login/");

describe("proxy", () => {
    beforeEach(() => env({ ADMIN_PASSWORD: "pw-for-tests", ADMIN_USERNAME: undefined, SITE_PUBLIC: undefined, GITHUB_TOKEN: undefined }));
    afterEach(() => { process.env = { ...saved }; });

    test("pre-launch: signed out, every page goes to the login", async () => {
        for (const p of ["/", "/classes/", "/admin/", "/admin/design/"]) assert.ok(toLogin(await proxy(req(p))), p);
    });

    test("pre-launch: signed in, pages pass with noindex", async () => {
        const cookie = await signIn();
        const res = await proxy(req("/classes/", { cookie }));
        assert.ok(passes(res));
        assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
    });

    test("SITE_PUBLIC=1: public pages pass signed out, indexable", async () => {
        env({ SITE_PUBLIC: "1" });
        for (const p of ["/", "/classes/", "/shop/"]) {
            const res = await proxy(req(p));
            assert.ok(passes(res), p);
            assert.equal(res.headers.get("x-robots-tag"), null, p);
        }
    });

    test("SITE_PUBLIC=1: /admin/* still needs the session and sends noindex", async () => {
        env({ SITE_PUBLIC: "1" });
        for (const p of ["/admin/", "/admin/design/", "/%61dmin/design/", "/ADMIN/"]) {
            const res = await proxy(req(p));
            assert.ok(toLogin(res), p);
            assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow", p);
        }
        const cookie = await signIn();
        const ok = await proxy(req("/admin/design/", { cookie }));
        assert.ok(passes(ok));
        assert.equal(ok.headers.get("x-robots-tag"), "noindex, nofollow");
    });

    test("SITE_PUBLIC=1: login and logout keep working", async () => {
        env({ SITE_PUBLIC: "1" });
        assert.ok(passes(await proxy(req("/admin-login/"))));
        const out = await proxy(req("/admin-logout/"));
        assert.equal(out.status, 303);
        assert.match(out.headers.get("set-cookie") ?? "", /cs_admin=;/);
    });

    test("fails closed without ADMIN_PASSWORD: admin locked in both modes, a forged cookie is useless", async () => {
        for (const mode of [undefined, "1"]) {
            env({ ADMIN_PASSWORD: undefined, SITE_PUBLIC: mode });
            const res = await proxy(req("/admin/design/", { cookie: `cs_admin=${Date.now() + 1e9}.deadbeef` }));
            assert.ok(toLogin(res), String(mode));
            assert.match(res.headers.get("location") ?? "", /error=setup/);
            const api = await proxy(req("/admin/design/release/", { method: "POST", origin: ORIGIN, body: "{}" }));
            assert.equal(api.status, 401);
        }
        env({ ADMIN_PASSWORD: undefined, SITE_PUBLIC: undefined });
        assert.ok(toLogin(await proxy(req("/"))), "pre-launch, the whole site stays locked");
    });

    test("endpoints: 401 signed out, 405 cross-origin or GET, in both modes", async () => {
        for (const mode of [undefined, "1"]) {
            env({ SITE_PUBLIC: mode });
            const cookie = await signIn();
            for (const p of ["/admin/design/agent/", "/admin/design/release/"]) {
                assert.equal((await proxy(req(p, { method: "POST", origin: ORIGIN, body: "{}" }))).status, 401, `${p} signed out`);
                assert.equal((await proxy(req(p, { method: "POST", cookie, origin: "https://evil.test", body: "{}" }))).status, 405, `${p} cross-origin`);
                assert.equal((await proxy(req(p, { method: "POST", cookie, body: "{}" }))).status, 405, `${p} no origin`);
                assert.equal((await proxy(req(p, { cookie, origin: ORIGIN }))).status, 405, `${p} GET`);
            }
        }
    });

    test("release endpoint without GITHUB_TOKEN: 503 asking for the download", async () => {
        const cookie = await signIn();
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: "{}" }));
        assert.equal(res.status, 503);
        const body = await res.json();
        assert.equal(body.fallback, "download");
        assert.match(body.error, /GITHUB_TOKEN/);
    });
});
