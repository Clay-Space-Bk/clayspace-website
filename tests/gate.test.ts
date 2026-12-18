import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { access, isAdminPath, isAlwaysPublic, isSitePublic } from "../src/lib/gate";
import { proxy } from "../src/proxy";
import { hashPassword, timing } from "../src/lib/admin-auth";
import { PACKAGE_SOURCE, clone, leaves, setToken, type TokenSource } from "../src/lib/design/tokens";
import { fakeGitHub, unb64 } from "./helpers/github";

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

describe("/content-snapshot.json is public in both modes (Studio ONE readback)", () => {
    const TRICKS = [
        "/content-snapshot.json/../admin/", "/content-snapshot.json/%2e%2e/admin/", "/content-snapshot.json%2f..%2fadmin%2f",
        "/content-snapshot.json%252f..%252fadmin", "/content-snapshot.json/", "/content-snapshot.json/x", "/content-snapshot.json.bak",
        "/content-snapshot.jsonx", "/x/content-snapshot.json", "/admin/content-snapshot.json", "/content-snapshot.json?/../admin/",
        "/content-snapshot.json;/admin/", "/content-snapshot.json%00", "/CONTENT-SNAPSHOT.JSON", "/Content-Snapshot.json", "/content-snapshot.json%", "/content-snapshot.json\\..\\admin",
    ];
    test("exactly the file, GET and HEAD, in both modes", () => {
        for (const mode of [false, true]) {
            for (const p of ["/content-snapshot.json", "//content-snapshot.json", "/%63ontent-snapshot.json"]) {
                assert.equal(access(p, mode, "GET"), "public", `${p} ${mode}`);
                assert.equal(access(p, mode, "HEAD"), "public", `${p} HEAD ${mode}`);
            }
        }
    });
    test("other methods are not the exception", () => {
        for (const m of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
            assert.equal(isAlwaysPublic("/content-snapshot.json", m), false, m);
            assert.equal(access("/content-snapshot.json", false, m), "session", m);
        }
    });
    test("path tricks stay gated pre-launch, and admin-looking ones stay gated after launch", () => {
        for (const p of TRICKS) {
            assert.equal(isAlwaysPublic(p), false, p);
            assert.equal(access(p, false), "session", p);
        }
        for (const p of ["/admin/content-snapshot.json", "/%61dmin/content-snapshot.json"]) assert.equal(access(p, true), "session", p);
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

async function signIn(username = "admin", password = "pw-for-tests"): Promise<string> {
    const res = await proxy(req("/admin-login/", { method: "POST", body: new URLSearchParams({ username, password, next: "/" }) }));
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

    test("pre-launch: GET/HEAD /content-snapshot.json passes signed out; POST and tricks do not", async () => {
        for (const mode of [undefined, "1"]) {
            env({ SITE_PUBLIC: mode });
            assert.ok(passes(await proxy(req("/content-snapshot.json"))), `GET ${mode}`);
            assert.ok(passes(await proxy(req("/content-snapshot.json", { method: "HEAD" }))), `HEAD ${mode}`);
        }
        env({ SITE_PUBLIC: undefined });
        assert.ok(!passes(await proxy(req("/content-snapshot.json", { method: "POST", body: "{}" }))), "POST");
        // URL parsing resolves dot segments before the proxy sees them: these are /admin/.
        for (const p of ["/content-snapshot.json/../admin/", "/content-snapshot.json/%2e%2e/admin/"]) assert.ok(toLogin(await proxy(req(p))), p);
        for (const p of ["/content-snapshot.json%2f..%2fadmin%2f", "/content-snapshot.json/", "/x/content-snapshot.json"]) assert.ok(toLogin(await proxy(req(p))), p);
        env({ SITE_PUBLIC: "1" });
        for (const p of ["/content-snapshot.json/../admin/", "/content-snapshot.json/%2e%2e/admin/design/"]) assert.ok(toLogin(await proxy(req(p))), `public mode ${p}`);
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

    test("the shared login may use designer mode but not open release PRs (403, even without GITHUB_TOKEN)", async () => {
        const cookie = await signIn();
        assert.ok(passes(await proxy(req("/admin/design/", { cookie }))));
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: "{}" }));
        assert.equal(res.status, 403);
        assert.match((await res.json()).error, /release/);
    });
});

/* ---- named accounts (ADMIN_USERS) ---------------------------------------- */

const NAMED = { "dev-engineer": "dev-engineer-test-pw", "operations-manager": "ops-manager-test-pw", "product-owner": "product-owner-test-pw", "super-admin": "super-admin-test-pw" };
type Name = keyof typeof NAMED;
const SESSION_SECRET = "session-secret-for-tests-0123456789";
let LINES: Record<Name, string>;
/* What each test account may do: dev-engineer is a legacy entry (design only);
   super-admin has no perms= and so gets everything; operations-manager is
   given release explicitly. */
const ATTRS: Record<Name, string> = { "dev-engineer": "", "operations-manager": ";github=ops-gh;perms=design+release", "product-owner": ";github=po-gh", "super-admin": ";github=Chris-GH" };
const usersEnv = (names: Name[] = Object.keys(NAMED) as Name[], attrs: Partial<Record<Name, string>> = {}) => names.map((n) => LINES[n] + (attrs[n] ?? ATTRS[n])).join("\n");

const login = (username: string, password: string) =>
    proxy(req("/admin-login/", { method: "POST", body: new URLSearchParams({ username, password, next: "/" }) }));
const failed = (res: Response) => res.status === 303 && /error=1/.test(res.headers.get("location") ?? "") && !res.headers.get("set-cookie");
const whoAmI = async (cookie?: string) => {
    const res = await proxy(req("/admin/session/", { cookie }));
    return res.status === 200 ? (await res.json()) as { username: string; named: boolean; perms: string[]; github: string | null } : res.status;
};

describe("proxy with ADMIN_USERS", () => {
    const delay = timing.failDelayMs;
    beforeEach(async () => {
        LINES ??= Object.fromEntries(await Promise.all(Object.entries(NAMED).map(async ([n, pw]) => [n, `${n}:${await hashPassword(pw, { N: 1 << 14, r: 8, p: 1 })}`]))) as Record<Name, string>;
        timing.failDelayMs = 0;
        env({ ADMIN_USERS: usersEnv(), ADMIN_SESSION_SECRET: SESSION_SECRET, ADMIN_PASSWORD: "pw-for-tests", ADMIN_USERNAME: undefined, SITE_PUBLIC: undefined, GITHUB_TOKEN: undefined });
    });
    afterEach(() => { process.env = { ...saved }; timing.failDelayMs = delay; });

    test("each named account signs in, gets a v2 cookie naming it, and passes the gate", async () => {
        for (const mode of [undefined, "1"]) {
            env({ SITE_PUBLIC: mode });
            for (const [name, pw] of Object.entries(NAMED)) {
                const cookie = await signIn(name, pw);
                assert.match(cookie, new RegExp(`^cs_admin=v2\\.${name}\\.\\d+\\.[A-Za-z0-9_-]+$`));
                assert.ok(passes(await proxy(req("/admin/design/", { cookie }))), name);
                const me = await whoAmI(cookie);
                assert.ok(typeof me === "object");
                assert.equal(me.username, name);
                assert.equal(me.named, true);
            }
        }
    });

    test("the shared ADMIN_PASSWORD is refused, under any username", async () => {
        for (const u of ["admin", "dev-engineer", "super-admin"]) assert.ok(failed(await login(u, "pw-for-tests")), u);
    });

    test("wrong password, someone else's password, unknown user: refused", async () => {
        assert.ok(failed(await login("dev-engineer", NAMED["product-owner"])));
        assert.ok(failed(await login("dev-engineer", "")));
        assert.ok(failed(await login("nobody", NAMED["dev-engineer"])));
        assert.ok(failed(await login("operations-manger", NAMED["operations-manager"])), "the typo is not an account");
    });

    test("a failed sign-in answers no sooner than the fixed delay", async () => {
        timing.failDelayMs = 300;
        for (const [u, p] of [["dev-engineer", "wrong-password-123"], ["nobody", "wrong-password-123"]]) {
            const t0 = Date.now();
            assert.ok(failed(await login(u, p)));
            assert.ok(Date.now() - t0 >= 290, `${u}: ${Date.now() - t0}ms`);
        }
        const t0 = Date.now();
        await signIn("dev-engineer", NAMED["dev-engineer"]);
        assert.ok(Date.now() - t0 < 300, "a good sign-in isn't delayed");
    });

    test("an old shared-login (v1) cookie stops working once ADMIN_USERS is set", async () => {
        env({ ADMIN_USERS: undefined });
        const v1 = await signIn();
        assert.ok(passes(await proxy(req("/admin/design/", { cookie: v1 }))), "valid before");
        env({ ADMIN_USERS: usersEnv() });
        assert.ok(toLogin(await proxy(req("/admin/design/", { cookie: v1 }))));
        assert.equal(await whoAmI(v1), 401);
    });

    test("removing someone from ADMIN_USERS ends their session on the next request", async () => {
        const po = await signIn("product-owner", NAMED["product-owner"]);
        const dev = await signIn("dev-engineer", NAMED["dev-engineer"]);
        env({ ADMIN_USERS: usersEnv(["dev-engineer", "operations-manager", "super-admin"]) });
        assert.ok(toLogin(await proxy(req("/admin/design/", { cookie: po }))));
        assert.equal((await proxy(req("/admin/design/release/", { method: "POST", cookie: po, origin: ORIGIN, body: "{}" }))).status, 401);
        assert.ok(passes(await proxy(req("/admin/design/", { cookie: dev }))), "the others stay signed in");
    });

    test("a forged v2 cookie is refused", async () => {
        const real = await signIn("dev-engineer", NAMED["dev-engineer"]);
        const [, , exp, mac] = real.split("=")[1].split(".");
        for (const v of [`v2.super-admin.${exp}.${mac}`, `v2.dev-engineer.${Number(exp) + 1}.${mac}`, `v2.dev-engineer.${exp}.${mac.slice(1)}`]) {
            assert.ok(toLogin(await proxy(req("/admin/design/", { cookie: `cs_admin=${v}` }))), v);
        }
    });

    test("fails closed: no secret, a short secret or a bad list locks everyone out, shared password included", async () => {
        for (const vars of [{ ADMIN_SESSION_SECRET: undefined }, { ADMIN_SESSION_SECRET: "too-short" }, { ADMIN_USERS: "dev-engineer:nope" }]) {
            env({ ADMIN_USERS: usersEnv(), ADMIN_SESSION_SECRET: SESSION_SECRET, ...vars });
            const named = await login("dev-engineer", NAMED["dev-engineer"]);
            assert.match(named.headers.get("location") ?? "", /error=setup/, JSON.stringify(vars));
            assert.equal(named.headers.get("set-cookie"), null);
            assert.match((await login("admin", "pw-for-tests")).headers.get("location") ?? "", /error=setup/);
            assert.match((await proxy(req("/"))).headers.get("location") ?? "", /error=setup/);
        }
    });

    test("/admin/session/: 401 signed out, 405 for anything but GET", async () => {
        assert.equal(await whoAmI(), 401);
        const cookie = await signIn("super-admin", NAMED["super-admin"]);
        assert.equal((await proxy(req("/admin/session/", { method: "POST", cookie, origin: ORIGIN }))).status, 405);
    });

    test("release PR records the signed-in user; a name in the body is ignored", async (t) => {
        env({ GITHUB_TOKEN: "ghp_test" });
        const gh = fakeGitHub();
        t.mock.method(globalThis, "fetch", gh.fetchImpl);
        const cookie = await signIn("operations-manager", NAMED["operations-manager"]);
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody({ requestedBy: "mallory", username: "mallory" })) }));
        assert.equal(res.status, 201);
        const pr = gh.calls.find((c) => c.method === "POST" && c.url.endsWith("/pulls"))!;
        assert.match(String(pr.body!.body), /^Requested by: `operations-manager` \(GitHub `ops-gh`\)$/m);
        const tok = gh.calls.find((c) => c.method === "PUT" && c.url.endsWith("/contents/tokens.json"))!;
        assert.equal((JSON.parse(unb64(String(tok.body!.content))) as TokenSource).meta.release!.requestedBy, "operations-manager");
        assert.ok(!JSON.stringify(gh.calls).includes("mallory"));
    });

    test("legacy mode: the shared login can't open a release PR — it names no one to keep from approving", async (t) => {
        env({ ADMIN_USERS: undefined, GITHUB_TOKEN: "ghp_test" });
        const gh = fakeGitHub();
        t.mock.method(globalThis, "fetch", gh.fetchImpl);
        const cookie = await signIn();
        assert.deepEqual(await whoAmI(cookie), { username: "admin", named: false, perms: ["design"], github: null });
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody({ requestedBy: "dev-engineer" })) }));
        assert.equal(res.status, 403);
        assert.equal(gh.calls.length, 0);
    });

    /* ---- permissions ---- */

    test("/admin/session/ reports perms and GitHub login from ADMIN_USERS", async () => {
        const expect: Record<Name, [string[], string | null]> = {
            "dev-engineer": [["design"], null], "operations-manager": [["design", "release"], "ops-gh"],
            "product-owner": [["design"], "po-gh"], "super-admin": [["design", "release"], "chris-gh"],
        };
        for (const [name, [perms, github]] of Object.entries(expect)) {
            assert.deepEqual(await whoAmI(await signIn(name, NAMED[name as Name])), { username: name, named: true, perms, github }, name);
        }
    });

    test("a design-only account gets 403 on release, before GitHub is called; release accounts get through", async (t) => {
        env({ GITHUB_TOKEN: "ghp_test" });
        const gh = fakeGitHub();
        t.mock.method(globalThis, "fetch", gh.fetchImpl);
        for (const name of ["dev-engineer", "product-owner"] as Name[]) {
            const cookie = await signIn(name, NAMED[name]);
            const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody()) }));
            assert.equal(res.status, 403, name);
            assert.match((await res.json()).error, /can't open release PRs/);
            assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
            assert.ok(passes(await proxy(req("/admin/design/", { cookie }))), `${name} still has designer mode`);
        }
        assert.equal(gh.calls.length, 0);
        const cookie = await signIn("super-admin", NAMED["super-admin"]);
        const ok = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody()) }));
        assert.equal(ok.status, 201);
        const tok = gh.calls.find((c) => c.method === "PUT" && c.url.endsWith("/contents/tokens.json"))!;
        const rel = (JSON.parse(unb64(String(tok.body!.content))) as TokenSource).meta.release!;
        assert.deepEqual([rel.requestedBy, rel.requestedByGithub], ["super-admin", "chris-gh"]);
    });

    test("super-admin without GITHUB_TOKEN: 503 asking for the download", async () => {
        const cookie = await signIn("super-admin", NAMED["super-admin"]);
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: "{}" }));
        assert.equal(res.status, 503);
        const body = await res.json();
        assert.equal(body.fallback, "download");
        assert.match(body.error, /GITHUB_TOKEN/);
    });

    test("release permission without a GitHub login: 403 naming the fix", async (t) => {
        env({ ADMIN_USERS: usersEnv(undefined, { "dev-engineer": ";perms=design+release" }), GITHUB_TOKEN: "ghp_test" });
        const gh = fakeGitHub();
        t.mock.method(globalThis, "fetch", gh.fetchImpl);
        const cookie = await signIn("dev-engineer", NAMED["dev-engineer"]);
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody()) }));
        assert.equal(res.status, 403);
        assert.match((await res.json()).error, /;github=/);
        assert.equal(gh.calls.length, 0);
    });

    test("an account without design is kept out of designer mode and its agent, in both modes", async () => {
        for (const mode of [undefined, "1"]) {
            env({ SITE_PUBLIC: mode, ADMIN_USERS: usersEnv(undefined, { "product-owner": ";github=po-gh;perms=release" }) });
            const cookie = await signIn("product-owner", NAMED["product-owner"]);
            for (const p of ["/admin/design/", "/admin/design", "/ADMIN/DESIGN/", "/%61dmin/design/", "/admin/design/anything"]) {
                const res = await proxy(req(p, { cookie }));
                assert.equal(res.status, 403, p);
                assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
            }
            assert.equal((await proxy(req("/admin/design/agent/", { method: "POST", cookie, origin: ORIGIN, body: "{}" }))).status, 403);
            assert.ok(passes(await proxy(req("/admin/", { cookie }))), "the chooser still opens");
        }
    });

    test("permissions are read per request: taking release away works at once, without signing out", async (t) => {
        env({ GITHUB_TOKEN: "ghp_test" });
        t.mock.method(globalThis, "fetch", fakeGitHub().fetchImpl);
        const cookie = await signIn("operations-manager", NAMED["operations-manager"]);
        env({ ADMIN_USERS: usersEnv(undefined, { "operations-manager": ";github=ops-gh;perms=design" }) });
        const res = await proxy(req("/admin/design/release/", { method: "POST", cookie, origin: ORIGIN, body: JSON.stringify(releaseBody()) }));
        assert.equal(res.status, 403);
        assert.ok(passes(await proxy(req("/admin/design/", { cookie }))), "still signed in");
    });

    /* ---- sign-in hardening ---- */

    test("a sign-in POST from another site is refused, before the password is checked", async () => {
        const refused: Record<string, string>[] = [{ origin: "https://evil.test" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" },
            { origin: ORIGIN, "sec-fetch-site": "cross-site" }];
        for (const headers of refused) {
            const res = await proxy(new NextRequest(`${ORIGIN}/admin-login/`, { method: "POST", headers, body: new URLSearchParams({ username: "super-admin", password: NAMED["super-admin"], next: "/" }) }));
            assert.equal(res.status, 403, JSON.stringify(headers));
            assert.equal(res.headers.get("set-cookie"), null);
        }
        const allowed: Record<string, string>[] = [{ origin: ORIGIN }, { origin: ORIGIN, "sec-fetch-site": "same-origin" }, { "sec-fetch-site": "same-origin" }, {}];
        for (const headers of allowed) {
            const res = await proxy(new NextRequest(`${ORIGIN}/admin-login/`, { method: "POST", headers, body: new URLSearchParams({ username: "super-admin", password: NAMED["super-admin"], next: "/" }) }));
            assert.equal(res.status, 303, JSON.stringify(headers));
            assert.match(res.headers.get("set-cookie") ?? "", /cs_admin=v2\./);
        }
    });

    test("next= can't leave the site: /\\evil, //evil, tabs and absolute URLs become /", async () => {
        const after = async (next: string) => {
            const res = await proxy(req("/admin-login/", { method: "POST", origin: ORIGIN, body: new URLSearchParams({ username: "super-admin", password: NAMED["super-admin"], next }) }));
            assert.equal(res.status, 303);
            return new URL(res.headers.get("location")!).searchParams.get("next") ?? "/";
        };
        for (const bad of ["/\\evil.test", "/\\/evil.test", "//evil.test", "/\t/evil.test", "https://evil.test/", "/.//evil.test", "/admin-login/", "evil"]) {
            assert.equal(await after(bad), "/", bad);
        }
        assert.equal(await after("/classes/?a=1#b"), "/classes/?a=1#b");
        const cookie = await signIn("super-admin", NAMED["super-admin"]);
        const res = await proxy(req("/admin-login/?next=%2F%5Cevil.test", { cookie }));
        assert.equal(new URL(res.headers.get("location")!).searchParams.get("next"), null);
    });

    test("failed named sign-ins are logged by listed username with a counter; never the password or an unlisted name", async (t) => {
        const lines: string[] = [];
        t.mock.method(console, "warn", (m: string) => { lines.push(m); });
        await login("dev-engineer", "wrong-password-one");
        await login("dev-engineer", "wrong-password-two");
        await login("my-secret-password-typed-here", "x");
        assert.equal(lines.length, 3);
        assert.match(lines[0], /^\[admin-gate\] failed sign-in for dev-engineer: wrong password \((\d+) for dev-engineer, failure \d+ on this instance\)$/);
        const n = (l: string) => Number(/\((\d+) for/.exec(l)![1]);
        assert.equal(n(lines[1]), n(lines[0]) + 1);
        assert.match(lines[2], /unknown username/);
        for (const l of lines) for (const s of ["wrong-password-one", "wrong-password-two", "my-secret-password-typed-here"]) assert.ok(!l.includes(s), l);
        await signIn("dev-engineer", NAMED["dev-engineer"]);
        assert.equal(lines.length, 3, "a good sign-in logs nothing");
    });
});

function releaseBody(extra: Record<string, unknown> = {}) {
    const tokens = clone(PACKAGE_SOURCE);
    const [path, tok] = leaves(tokens).find(([, t]) => /^#[0-9a-f]{6}$/i.test(t.value))!;
    assert.ok(setToken(tokens, path, tok.value.toUpperCase() === "#123456" ? "#654321" : "#123456"));
    return { notes: "Warmer orange for the spring campaign.", tokens, version: "0.4.1", ...extra };
}
