import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { isSameSiteOrigin, normaliseOrigin, siteOrigins } from "../src/lib/origin";
import { proxy } from "../src/proxy";

/* Which Origins the admin POSTs accept (src/lib/origin.ts). No network. */

const r = (url: string, headers: Record<string, string> = {}) => ({ url, headers: new Headers(headers) });

describe("normaliseOrigin", () => {
    test("plain http(s) origins, lowercased, default ports dropped", () => {
        assert.equal(normaliseOrigin("https://Example.COM"), "https://example.com");
        assert.equal(normaliseOrigin("https://example.com:443"), "https://example.com");
        assert.equal(normaliseOrigin("http://127.0.0.1:3007"), "http://127.0.0.1:3007");
        assert.equal(normaliseOrigin("https://example.com/"), "https://example.com");
    });
    test("anything else is null", () => {
        for (const bad of [null, "", "null", "javascript:alert(1)", "file:///x", "https://a@b.com", "https://b.com/path", "https://b.com?x", "//b.com", "b.com", "ftp://b.com"])
            assert.equal(normaliseOrigin(bad), null, String(bad));
    });
});

describe("siteOrigins / isSameSiteOrigin", () => {
    test("the request URL's origin and the browser's Host both count (127.0.0.1 vs localhost)", () => {
        const req = r("http://localhost:3007/admin-login/", { host: "127.0.0.1:3007" });
        assert.ok(isSameSiteOrigin("http://127.0.0.1:3007", req, {}));
        assert.ok(isSameSiteOrigin("http://localhost:3007", req, {}));
        assert.ok(!isSameSiteOrigin("http://localhost:3008", req, {}));
    });
    test("X-Forwarded-Host counts only on Vercel (VERCEL=1), with X-Forwarded-Proto", () => {
        const req = r("http://internal:3000/admin-login/", { host: "internal:3000", "x-forwarded-host": "clayspace-website.vercel.app", "x-forwarded-proto": "https" });
        assert.ok(isSameSiteOrigin("https://clayspace-website.vercel.app", req, { VERCEL: "1" }));
        assert.ok(!isSameSiteOrigin("https://clayspace-website.vercel.app", req, {}), "client-supplied elsewhere");
        assert.ok(!isSameSiteOrigin("http://clayspace-website.vercel.app", req, { VERCEL: "1" }), "scheme must match");
    });
    test("ADMIN_ALLOWED_ORIGINS adds exact origins; junk entries are ignored", () => {
        const req = r("https://clayspace-website.vercel.app/x");
        const env = { ADMIN_ALLOWED_ORIGINS: " https://www.clayspacebk.com , not-an-origin, https://x.com/path, null" };
        assert.ok(isSameSiteOrigin("https://www.clayspacebk.com", req, env));
        assert.deepEqual([...siteOrigins(req, env)].sort(), ["https://clayspace-website.vercel.app", "https://www.clayspacebk.com"]);
        assert.ok(!isSameSiteOrigin("https://clayspacebk.com", req, env), "exact, not a suffix");
    });
    test("never a cross-site origin, a null origin, or a missing one", () => {
        const req = r("https://clayspace-website.vercel.app/admin-login/", { host: "clayspace-website.vercel.app", "x-forwarded-host": "clayspace-website.vercel.app" });
        for (const o of ["https://evil.test", "https://clayspace-website.vercel.app.evil.test", "https://evil.test/clayspace-website.vercel.app", "null", "", null])
            assert.ok(!isSameSiteOrigin(o, req, { VERCEL: "1", ADMIN_ALLOWED_ORIGINS: "https://www.clayspacebk.com" }), String(o));
    });
    test("a malformed Host or forwarded host adds nothing", () => {
        const req = r("https://a.example/x", { host: "evil.test/../", "x-forwarded-host": "evil.test@x" });
        assert.deepEqual([...siteOrigins(req, { VERCEL: "1" })], ["https://a.example"]);
    });
});

describe("the proxy uses it for the sign-in POST", () => {
    test("a sign-in from 127.0.0.1 when Next sees localhost isn't refused as cross-site; evil still is", async () => {
        const saved = { ...process.env };
        try {
            process.env.ADMIN_PASSWORD = "pw-for-tests";
            delete process.env.ADMIN_USERS;
            const post = (origin: string) => proxy(new NextRequest("http://localhost:3007/admin-login/", { method: "POST", headers: { origin, host: "127.0.0.1:3007" }, body: new URLSearchParams({ username: "admin", password: "pw-for-tests", next: "/" }) }));
            assert.equal((await post("http://127.0.0.1:3007")).status, 303);
            assert.equal((await post("https://evil.test")).status, 403);
        } finally {
            for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
            Object.assign(process.env, saved);
        }
    });
});
