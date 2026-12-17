// CONTENT_SNAPSHOT_TOKEN: the preview deploy reads Studio ONE's PRIVATE Vercel
// Blob store, which needs `Authorization: Bearer <token>`. Against local HTTP
// servers; no outside network.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";

import { cacheBustedUrl, resolveContent, withoutAuthorization } from "@/lib/content/load";
import { applyPolicy, ContentSnapshotError, type PolicyEnv } from "@/lib/content/policy";

const TOKEN = "vercel_blob_rw_TESTTOKEN_abc123";
const validText = readFileSync(join(process.cwd(), "tests/fixtures/content/valid-snapshot.json"), "utf8");

type Seen = { path: string; auth: string | undefined; query: string };
let blob: Server, other: Server;
let blobBase = "", otherBase = "";
const seen: Seen[] = [];
const otherSeen: Seen[] = [];

const record = (into: Seen[], req: IncomingMessage) => {
    const u = new URL(req.url ?? "/", "http://x");
    into.push({ path: u.pathname, auth: req.headers.authorization, query: u.search });
    return u.pathname;
};

before(async () => {
    // The "private store": 403 without the right bearer token, like Vercel Blob.
    blob = createServer((req, res) => {
        const path = record(seen, req);
        if (path === "/to-other") { res.writeHead(302, { location: `${otherBase}/snapshot.json` }); res.end(); return; }
        if (path === "/to-self") { res.writeHead(302, { location: "/website/preview/latest.json" }); res.end(); return; }
        if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.writeHead(403, { "content-type": "application/json" }); res.end('{"error":"forbidden"}'); return; }
        if (path === "/website/preview/latest.json") { res.writeHead(200, { "content-type": "application/json" }); res.end(validText); return; }
        res.writeHead(404); res.end("{}");
    });
    // Another host: serves the snapshot to anyone, and records what it was sent.
    other = createServer((req, res) => {
        record(otherSeen, req);
        res.writeHead(200, { "content-type": "application/json" });
        res.end(validText);
    });
    await new Promise<void>((r) => blob.listen(0, "127.0.0.1", r));
    await new Promise<void>((r) => other.listen(0, "127.0.0.1", r));
    blobBase = `http://127.0.0.1:${(blob.address() as AddressInfo).port}`;
    // "localhost" vs "127.0.0.1" and a different port: a different origin.
    otherBase = `http://localhost:${(other.address() as AddressInfo).port}`;
});
after(async () => {
    await new Promise<void>((r) => blob.close(() => r()));
    await new Promise<void>((r) => other.close(() => r()));
});

const run = async (env: PolicyEnv & { CONTENT_SNAPSHOT_TOKEN?: string }) => applyPolicy(await resolveContent(env), env);

test("token set: sent as Authorization: Bearer on the GET, and the snapshot loads", async () => {
    seen.length = 0;
    const r = await resolveContent({ CONTENT_SNAPSHOT_URL: `${blobBase}/website/preview/latest.json`, CONTENT_SNAPSHOT_TOKEN: TOKEN });
    assert.equal(r.source, "url", r.reason);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].auth, `Bearer ${TOKEN}`);
    assert.match(seen[0].query, /^\?build=\d+$/, "the ?build= cache-buster still applies to a private blob URL");
});

test("token unset: no Authorization header is sent", async () => {
    seen.length = 0;
    const r = await resolveContent({ CONTENT_SNAPSHOT_URL: `${blobBase}/website/preview/latest.json` });
    assert.equal(r.source, "fallback");
    assert.equal(seen[0].auth, undefined);
    assert.match(r.reason ?? "", /answered HTTP 403 — a private Blob store needs CONTENT_SNAPSHOT_TOKEN/);
});

test("403 without the token fails loudly under CONTENT_SNAPSHOT_URL", async () => {
    await assert.rejects(run({ CONTENT_SNAPSHOT_URL: `${blobBase}/website/preview/latest.json` }), (err: Error) => {
        assert.ok(err instanceof ContentSnapshotError);
        assert.match(err.message, /^\[content\] Build stopped: .*answered HTTP 403/);
        return true;
    });
});

test("a wrong token also fails loudly, and the token never reaches the message", async () => {
    await assert.rejects(run({ CONTENT_SNAPSHOT_URL: `${blobBase}/website/preview/latest.json`, CONTENT_SNAPSHOT_TOKEN: "wrong-secret-xyz" }), (err: Error) => {
        assert.match(err.message, /answered HTTP 403 — check CONTENT_SNAPSHOT_TOKEN/);
        assert.doesNotMatch(err.message, /wrong-secret-xyz/);
        return true;
    });
});

test("a same-origin redirect keeps the token", async () => {
    seen.length = 0;
    const r = await resolveContent({ CONTENT_SNAPSHOT_URL: `${blobBase}/to-self`, CONTENT_SNAPSHOT_TOKEN: TOKEN });
    assert.equal(r.source, "url", r.reason);
    assert.deepEqual(seen.map((s) => s.auth), [`Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
});

test("a cross-host redirect never forwards the token", async () => {
    seen.length = 0;
    otherSeen.length = 0;
    const r = await resolveContent({ CONTENT_SNAPSHOT_URL: `${blobBase}/to-other`, CONTENT_SNAPSHOT_TOKEN: TOKEN });
    assert.equal(seen[0].auth, `Bearer ${TOKEN}`, "the first host gets it");
    assert.equal(otherSeen.length, 1, "the redirect was followed");
    assert.equal(otherSeen[0].auth, undefined, "the other host does not");
    assert.equal(r.source, "url");
});

test("a token is refused over plain http to anything but loopback", async () => {
    const r = await resolveContent({ CONTENT_SNAPSHOT_URL: "http://store.example/website/preview/latest.json", CONTENT_SNAPSHOT_TOKEN: TOKEN });
    assert.equal(r.source, "fallback");
    assert.match(r.reason ?? "", /must be https/);
    assert.doesNotMatch(r.reason ?? "", new RegExp(TOKEN));
});

test("a private blob URL has no signed query, so cacheBustedUrl adds build=", () => {
    const u = "https://abcd1234.private.blob.vercel-storage.com/website/preview/latest.json";
    assert.equal(cacheBustedUrl(u, 42), `${u}?build=42`);
});

test("withoutAuthorization drops the header whatever its case", () => {
    assert.deepEqual(withoutAuthorization({ accept: "application/json", Authorization: "x", authorization: "y" }), { accept: "application/json" });
});
