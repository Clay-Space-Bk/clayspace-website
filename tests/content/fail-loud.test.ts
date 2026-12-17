// Fail loud (WBS N5): src/lib/content/policy.ts with the real loader, against
// a local HTTP server. Run with `npm test`. No outside network.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import type { AddressInfo } from "node:net";

import { resolveContent } from "@/lib/content/load";
import { applyPolicy, ContentSnapshotError, isStrict, liveSnapshot, type PolicyEnv } from "@/lib/content/policy";
import { fallbackSnapshot } from "@/lib/content/fallback";

const FIXTURES = join(process.cwd(), "tests/fixtures/content");
const VALID = join(FIXTURES, "valid-snapshot.json");
const PREVIEW = join(FIXTURES, "valid-preview-snapshot.json");
const INVALID = join(FIXTURES, "invalid-snapshot.json");
const validText = readFileSync(VALID, "utf8");

let server: Server;
let base = "";
let closedPort = "";

before(async () => {
    server = createServer((req, res) => {
        const path = new URL(req.url ?? "/", "http://x").pathname;
        const send = (status: number, body: string) => { res.writeHead(status, { "content-type": "application/json" }); res.end(body); };
        if (path === "/ok.json") return send(200, validText);
        if (path === "/preview.json") return send(200, readFileSync(PREVIEW, "utf8"));
        if (path === "/500.json") return send(500, "{}");
        if (path === "/bad.json") return send(200, "{ not json");
        if (path === "/invalid.json") return send(200, readFileSync(INVALID, "utf8"));
        return send(404, "{}");
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // A port nobody listens on: open one, note it, close it.
    const tmp = createServer();
    await new Promise<void>((r) => tmp.listen(0, "127.0.0.1", r));
    closedPort = String((tmp.address() as AddressInfo).port);
    await new Promise<void>((r) => tmp.close(() => r()));
});
after(() => new Promise<void>((r) => server.close(() => r())));

/** resolveContent + applyPolicy, as loadContent does. */
const run = async (env: PolicyEnv) => applyPolicy(await resolveContent(env), env);

const FAILURES: [string, () => string, RegExp][] = [
    ["non-200", () => `${base}/500.json`, /answered HTTP 500/],
    ["404", () => `${base}/missing.json`, /answered HTTP 404/],
    ["bad JSON", () => `${base}/bad.json`, /is not valid JSON/],
    ["schema failure", () => `${base}/invalid.json`, /does not match docs\/contracts\/website-content\.schema\.json/],
    ["unreachable", () => `http://127.0.0.1:${closedPort}/x.json`, /could not be fetched/],
    ["not an http URL", () => "ftp://example.com/x.json", /not an http\(s\) URL/],
];

for (const [name, url, why] of FAILURES) {
    test(`URL set, ${name} → the build fails with a clear message`, async () => {
        await assert.rejects(run({ CONTENT_SNAPSHOT_URL: url() }), (err: Error) => {
            assert.ok(err instanceof ContentSnapshotError);
            assert.match(err.message, /^\[content\] Build stopped: /);
            assert.match(err.message, why);
            assert.match(err.message, /CONTENT_ALLOW_FALLBACK=1/);
            return true;
        });
    });
}

test("URL set, the snapshot's query string never reaches the message", async () => {
    await assert.rejects(run({ CONTENT_SNAPSHOT_URL: `${base}/500.json?token=secret123` }), (err: Error) => !err.message.includes("secret123"));
});

test("URL set and valid → that snapshot, no failure", async () => {
    const { content } = await run({ CONTENT_SNAPSHOT_URL: `${base}/ok.json` });
    assert.equal(content.source, "url");
    assert.equal(content.snapshot.snapshotId, "fixture-valid-0001");
    assert.deepEqual(liveSnapshot(content), { snapshotId: "fixture-valid-0001", publishedAt: content.snapshot.publishedAt, kind: "published" });
});

test("CONTENT_ALLOW_FALLBACK=1 → a failure builds from the built-in content, flagged", async () => {
    const r = await run({ CONTENT_SNAPSHOT_URL: `${base}/500.json`, CONTENT_ALLOW_FALLBACK: "1" });
    assert.equal(r.content.source, "fallback");
    assert.equal(r.content.snapshot, fallbackSnapshot);
    assert.match(r.overridden ?? "", /HTTP 500/);
});

test("no settings → built-in content, never a failure (even with CONTENT_STRICT=1)", async () => {
    for (const env of [{}, { CONTENT_STRICT: "1" }]) {
        const r = await run(env);
        assert.equal(r.content.source, "fallback");
        assert.equal(r.overridden, undefined);
        assert.deepEqual(liveSnapshot(r.content), { snapshotId: "builtin", publishedAt: null, kind: "builtin" });
    }
});

test("file set (dev) → failures fall back unless CONTENT_STRICT=1", async () => {
    const missing = join(FIXTURES, "does-not-exist.json");
    const loose = await run({ CONTENT_SNAPSHOT_FILE: missing });
    assert.equal(loose.content.source, "fallback");
    assert.match(loose.content.reason ?? "", /could not be read/);
    await assert.rejects(run({ CONTENT_SNAPSHOT_FILE: missing, CONTENT_STRICT: "1" }), /CONTENT_SNAPSHOT_FILE is set with CONTENT_STRICT=1/);
    await assert.rejects(run({ CONTENT_SNAPSHOT_FILE: INVALID, CONTENT_STRICT: "true" }), ContentSnapshotError);
    const overridden = await run({ CONTENT_SNAPSHOT_FILE: INVALID, CONTENT_STRICT: "1", CONTENT_ALLOW_FALLBACK: "1" });
    assert.equal(overridden.content.source, "fallback");
});

test("file wins over URL, so a dev file is not strict even if a URL is also set", () => {
    assert.equal(isStrict({ CONTENT_SNAPSHOT_FILE: "x.json", CONTENT_SNAPSHOT_URL: "https://x" }), false);
    assert.equal(isStrict({ CONTENT_SNAPSHOT_URL: "https://x" }), true);
    assert.equal(isStrict({ CONTENT_SNAPSHOT_URL: "  " }), false);
});

test("a preview snapshot is refused without CONTENT_ALLOW_PREVIEW — and fails the build when strict", async () => {
    await assert.rejects(run({ CONTENT_SNAPSHOT_URL: `${base}/preview.json` }), (err: Error) => {
        assert.match(err.message, /fixture-preview-0001 is a preview/);
        assert.match(err.message, /CONTENT_ALLOW_PREVIEW/);
        return true;
    });
    const dev = await run({ CONTENT_SNAPSHOT_FILE: PREVIEW });
    assert.equal(dev.content.source, "fallback");
    assert.match(dev.content.reason ?? "", /is a preview/);
});

test("CONTENT_ALLOW_PREVIEW=1 (the preview deploy) → the preview snapshot is used and labelled", async () => {
    const { content } = await run({ CONTENT_SNAPSHOT_URL: `${base}/preview.json`, CONTENT_ALLOW_PREVIEW: "1" });
    assert.equal(content.source, "url");
    assert.equal(liveSnapshot(content).kind, "preview");
    assert.equal(liveSnapshot(content).snapshotId, "fixture-preview-0001");
});

test("loadContent() in a real process: a bad URL exits non-zero with the message on stderr", () => {
    const script = "import('./src/lib/content/load.ts').then((m) => m.loadContent()).then(() => process.exit(0))";
    // spawnSync blocks this process, so the local server could not answer the
    // child: use a URL that fails without one (a closed port).
    const env = { ...process.env, CONTENT_SNAPSHOT_FILE: "", CONTENT_SNAPSHOT_URL: `http://127.0.0.1:${closedPort}/x.json` };
    const r = spawnSync(process.execPath, ["--import", "tsx", "-e", script], { env, encoding: "utf8", timeout: 60_000 });
    assert.notEqual(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stderr, /\[content\] Build stopped: CONTENT_SNAPSHOT_URL \(http:\/\/127\.0\.0\.1:\d+\) could not be fetched/);

    const ok = spawnSync(process.execPath, ["--import", "tsx", "-e", script], { env: { ...env, CONTENT_ALLOW_FALLBACK: "1" }, encoding: "utf8", timeout: 60_000 });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stderr, /CONTENT_ALLOW_FALLBACK=1: building from the built-in content/);
});
