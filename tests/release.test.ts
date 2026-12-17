import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { designRelease, openReleasePr, planRelease, prBody, serialise, validateRelease, MAX_BODY_BYTES, type ReleaseInput } from "../src/lib/design/release";
import { NOTES_MIN, PACKAGE_SOURCE, clone, leaves, setToken, type TokenSource } from "../src/lib/design/tokens";
import { fakeGitHub, unb64 } from "./helpers/github";

const [PATH, TOKEN] = leaves(PACKAGE_SOURCE).find(([, t]) => /^#[0-9a-f]{6}$/i.test(t.value))!;
const NEW = TOKEN.value.toUpperCase() === "#123456" ? "#654321" : "#123456";
const NOTES = "Warmer orange for the spring campaign.";

function edited(): TokenSource {
    const t = clone(PACKAGE_SOURCE);
    assert.ok(setToken(t, PATH, NEW));
    return t;
}
const body = (over: Record<string, unknown> = {}) => ({ notes: NOTES, tokens: edited(), version: "0.4.1", ...over });

describe("validateRelease", () => {
    test("accepts a real edit and reports it", () => {
        const r = validateRelease(body());
        assert.ok(r.ok);
        assert.deepEqual(r.value.changes, [{ path: PATH, from: TOKEN.value, to: NEW }]);
    });
    test("notes: at least NOTES_MIN after trimming, at most 2000", () => {
        const short = validateRelease(body({ notes: `  ${"x".repeat(NOTES_MIN - 1)}  ` }));
        assert.ok(!short.ok && short.status === 400 && /release notes/i.test(short.error));
        assert.ok(validateRelease(body({ notes: "x".repeat(NOTES_MIN) })).ok);
        assert.ok(!validateRelease(body({ notes: "x".repeat(2001) })).ok);
        assert.ok(!validateRelease(body({ notes: 42 })).ok);
    });
    test("version must be plain semver", () => {
        for (const v of ["0.4", "v0.4.1", "0.4.1-beta", "01.2.3", "", 1]) assert.ok(!validateRelease(body({ version: v })).ok, String(v));
    });
    test("values must pass safeValue", () => {
        for (const v of ["red; background:url(x)", "url(https://x)", "</style>", "a{b}", "x".repeat(121)]) {
            const t = clone(PACKAGE_SOURCE);
            leaves(t).find(([p]) => p === PATH)![1].value = v;
            const r = validateRelease(body({ tokens: t }));
            assert.ok(!r.ok && /stylesheet/.test(r.error), v);
        }
    });
    test("no added, removed or non-string tokens", () => {
        const added = edited();
        added.font["made-up"] = { value: "1rem" };
        assert.ok(!validateRelease(body({ tokens: added })).ok);
        const removed = edited();
        delete removed.font[Object.keys(removed.font)[0]];
        assert.ok(!validateRelease(body({ tokens: removed })).ok);
        const typed = edited() as unknown as { font: Record<string, { value: unknown }> };
        typed.font[Object.keys(typed.font)[0]].value = 12;
        assert.ok(!validateRelease(body({ tokens: typed })).ok);
        assert.ok(!validateRelease(body({ tokens: { meta: {} } })).ok);
        assert.ok(!validateRelease(null).ok);
    });
    test("nothing changed is refused", () => {
        assert.ok(!validateRelease(body({ tokens: clone(PACKAGE_SOURCE) })).ok);
    });
});

function input(): ReleaseInput {
    const r = validateRelease(body());
    assert.ok(r.ok);
    return r.value;
}

describe("planRelease", () => {
    test("applies the edit to the repo's tokens and stamps meta.release", () => {
        const r = planRelease(input(), clone(PACKAGE_SOURCE), "0.4.0");
        assert.ok(r.ok);
        const rel = r.value.tokens.meta.release!;
        assert.equal(r.value.tokens.meta.version, "0.4.1");
        assert.equal(rel.status, "awaiting approval");
        assert.equal(rel.previous, "0.4.0");
        assert.equal(rel.notes, NOTES);
        assert.deepEqual(rel.changes, [`${PATH}: ${TOKEN.value} → ${NEW}`]);
    });
    test("version must be greater than the repo's", () => {
        for (const repoVersion of ["0.4.1", "0.5.0", "1.0.0"]) {
            const r = planRelease(input(), clone(PACKAGE_SOURCE), repoVersion);
            assert.ok(!r.ok && r.status === 409, repoVersion);
        }
    });
    test("a token that moved in the repo since the install is a conflict", () => {
        const repo = clone(PACKAGE_SOURCE);
        setToken(repo, PATH, "#abcdef");
        const r = planRelease(input(), repo, "0.4.0");
        assert.ok(!r.ok && r.status === 409 && r.error.includes(PATH));
    });
    test("other repo changes since the install are kept", () => {
        const repo = clone(PACKAGE_SOURCE);
        const [other] = leaves(repo).find(([p]) => p.startsWith("shape."))!;
        setToken(repo, other, "3px");
        const r = planRelease(input(), repo, "0.4.0");
        assert.ok(r.ok);
        assert.equal(leaves(r.value.tokens).find(([p]) => p === other)![1].value, "3px");
    });
});

describe("serialisation", () => {
    test("keeps \\u escapes when the original used them", () => {
        assert.equal(serialise({ a: "—" }, '{"x":"\\u2014"}'), '{\n  "a": "\\u2014"\n}\n');
        assert.equal(serialise({ a: "—" }, '{"x":"—"}'), '{\n  "a": "—"\n}\n');
    });
    test("PR body carries notes, changes and the approval checklist", () => {
        const md = prBody("0.4.1", "0.4.0", "Line one\nLine two", [{ path: PATH, from: "#000000", to: "#111111" }]);
        assert.match(md, /> Line one\n> Line two/);
        assert.match(md, new RegExp(`\`${PATH.replace(/\./g, "\\.")}\`: \`#000000\` → \`#111111\``));
        assert.match(md, /someone other than the person who made the change/);
        assert.match(md, /tokens:sync -- v0\.4\.1/);
    });
});

/* ---- GitHub, with fetch mocked --------------------------------------------- */

const OPTS = { token: "ghp_SECRET_TEST_TOKEN", repo: "Clay-Space-Bk/clayspace-tokens" };

describe("openReleasePr", () => {
    test("branches from the default branch, commits both files, opens the PR", async () => {
        const gh = fakeGitHub();
        const out = await openReleasePr(input(), { ...OPTS, fetchImpl: gh.fetchImpl });
        assert.equal(out.status, 201);
        assert.equal(out.body.url, "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/8");
        assert.equal(out.body.branch, "release/v0.4.1");

        assert.ok(gh.calls.every((c) => c.url.startsWith("https://api.github.com/") && c.auth === `Bearer ${OPTS.token}`));
        const ref = gh.calls.find((c) => c.method === "POST" && c.url.endsWith("/git/refs"))!;
        assert.deepEqual(ref.body, { ref: "refs/heads/release/v0.4.1", sha: "basesha" });

        const tok = gh.calls.find((c) => c.method === "PUT" && c.url.endsWith("/contents/tokens.json"))!;
        assert.equal(tok.body!.branch, "release/v0.4.1");
        assert.equal(tok.body!.sha, "tokblob");
        const committed = JSON.parse(unb64(String(tok.body!.content))) as TokenSource;
        assert.equal(committed.meta.version, "0.4.1");
        assert.equal(committed.meta.release!.status, "awaiting approval");
        assert.equal(committed.meta.release!.previous, "0.4.0", "previous is the repo's highest version");
        assert.equal(leaves(committed).find(([p]) => p === PATH)![1].value, NEW);

        const pkg = gh.calls.find((c) => c.method === "PUT" && c.url.endsWith("/contents/package.json"))!;
        const pkgText = unb64(String(pkg.body!.content));
        assert.match(pkgText, /"version": "0\.4\.1"/);
        assert.match(pkgText, /\\u2014/, "the rest of package.json is untouched");

        const pr = gh.calls.find((c) => c.method === "POST" && c.url.endsWith("/pulls"))!;
        assert.equal(pr.body!.head, "release/v0.4.1");
        assert.equal(pr.body!.base, "main");
        assert.match(String(pr.body!.body), new RegExp(NOTES));
        assert.ok(!gh.calls.some((c) => /merge|reviews|\/git\/tags/.test(c.url)), "never merges, approves or tags");
        assert.ok(!gh.calls.some((c) => c.method !== "GET" && c.body && JSON.stringify(c.body).includes("refs/heads/main")), "never writes main");
    });

    test("version not above the repo's: 409, nothing written", async () => {
        const gh = fakeGitHub({ pkgVersion: "0.4.1" });
        const out = await openReleasePr(input(), { ...OPTS, fetchImpl: gh.fetchImpl });
        assert.equal(out.status, 409);
        assert.ok(gh.calls.every((c) => c.method === "GET"));
    });

    test("existing release branch with an open PR: 409 with its URL", async () => {
        const gh = fakeGitHub({ refExists: true, openPr: true });
        const out = await openReleasePr(input(), { ...OPTS, fetchImpl: gh.fetchImpl });
        assert.equal(out.status, 409);
        assert.equal(out.body.url, "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/7");
        assert.ok(!gh.calls.some((c) => c.method === "PUT"));
    });

    test("token refused: 502 that names neither the token nor its value", async () => {
        const gh = fakeGitHub({ status: { "GET ": 401 } });
        const out = await openReleasePr(input(), { ...OPTS, fetchImpl: gh.fetchImpl });
        assert.equal(out.status, 502);
        assert.match(out.body.error!, /refused access/);
        assert.ok(!JSON.stringify(out).includes(OPTS.token));
    });

    test("network failure: 502", async () => {
        const out = await openReleasePr(input(), { ...OPTS, fetchImpl: (async () => { throw new Error(OPTS.token); }) as unknown as typeof fetch });
        assert.equal(out.status, 502);
        assert.ok(!JSON.stringify(out).includes(OPTS.token));
    });
});

const DEV = { username: "dev-engineer", named: true, github: "dev-gh", perms: ["design", "release"] };

describe("designRelease", () => {
    const post = (b: string, headers: Record<string, string> = {}) =>
        new Request("https://clayspace.test/admin/design/release/", { method: "POST", body: b, headers: { "content-type": "application/json", ...headers } });

    test("no GITHUB_TOKEN: 503 with the download fallback", async () => {
        const res = await designRelease(post(JSON.stringify(body())), {}, undefined, DEV);
        assert.equal(res.status, 503);
        assert.equal((await res.json()).fallback, "download");
    });
    test("oversized body: 413", async () => {
        const res = await designRelease(post("x".repeat(MAX_BODY_BYTES + 1)), { GITHUB_TOKEN: "t" }, undefined, DEV);
        assert.equal(res.status, 413);
    });
    test("bad TOKENS_REPO: 500", async () => {
        const res = await designRelease(post(JSON.stringify(body())), { GITHUB_TOKEN: "t", TOKENS_REPO: "https://evil.test/x" }, undefined, DEV);
        assert.equal(res.status, 500);
    });
    test("invalid payload: 400 before GitHub is called", async () => {
        let called = false;
        const res = await designRelease(post(JSON.stringify(body({ notes: "short" }))), { GITHUB_TOKEN: "t" }, (async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch, DEV);
        assert.equal(res.status, 400);
        assert.equal(called, false);
    });
    test("happy path returns the PR URL, default repo", async () => {
        const gh = fakeGitHub();
        const res = await designRelease(post(JSON.stringify(body())), { GITHUB_TOKEN: "t" }, gh.fetchImpl, DEV);
        assert.equal(res.status, 201);
        assert.equal((await res.json()).url, "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/8");
    });
});

/* ---- who asked: from the session, never the body ---------------------------- */

describe("requested by", () => {
    const post = (b: string) => new Request("https://clayspace.test/admin/design/release/", { method: "POST", body: b, headers: { "content-type": "application/json" } });
    const OPS = { username: "operations-manager", named: true, github: "ops-gh", perms: ["design", "release"] };

    test("planRelease stamps meta.release.requestedBy and requestedByGithub", () => {
        const r = planRelease(input(), clone(PACKAGE_SOURCE), "0.4.0", OPS);
        assert.ok(r.ok);
        assert.equal(r.value.tokens.meta.release!.requestedBy, "operations-manager");
        assert.equal(r.value.tokens.meta.release!.requestedByGithub, "ops-gh");
        const noGh = planRelease(input(), clone(PACKAGE_SOURCE), "0.4.0", { username: "x-y", named: true });
        assert.ok(noGh.ok && !("requestedByGithub" in noGh.value.tokens.meta.release!));
    });

    test("PR body names a named requester; the shared login says it isn't a person", () => {
        assert.match(prBody("0.4.1", "0.4.0", NOTES, [], OPS), /^Requested by: `operations-manager` \(GitHub `ops-gh`\)$/m);
        assert.match(prBody("0.4.1", "0.4.0", NOTES, [], OPS), /someone other than the person who made the change \(`ops-gh`\)/);
        assert.doesNotMatch(prBody("0.4.1", "0.4.0", NOTES, [], OPS), /@ops-gh/, "no @mention: it would notify");
        assert.match(prBody("0.4.1", "0.4.0", NOTES, [], { username: "admin", named: false }), /Requested by: `admin` \(the shared admin login, not a named person\)/);
        assert.doesNotMatch(prBody("0.4.1", "0.4.0", NOTES, []), /Requested by/);
    });

    test("PR body, commit and tokens.json carry the requester passed in; body-supplied names are ignored", async () => {
        const gh = fakeGitHub();
        const spoof = { ...body(), requestedBy: "mallory", requestedByGithub: "mallory", github: "mallory", username: "mallory", user: "mallory" };
        const res = await designRelease(post(JSON.stringify(spoof)), { GITHUB_TOKEN: "t" }, gh.fetchImpl, OPS);
        assert.equal(res.status, 201);
        const pr = gh.calls.find((c) => c.method === "POST" && c.url.endsWith("/pulls"))!;
        assert.match(String(pr.body!.body), /Requested by: `operations-manager` \(GitHub `ops-gh`\)/);
        const tok = gh.calls.find((c) => c.method === "PUT" && c.url.endsWith("/contents/tokens.json"))!;
        assert.match(String(tok.body!.message), /Requested by: operations-manager \(GitHub ops-gh\)/);
        const rel = (JSON.parse(unb64(String(tok.body!.content))) as TokenSource).meta.release!;
        assert.equal(rel.requestedBy, "operations-manager");
        assert.equal(rel.requestedByGithub, "ops-gh");
        assert.ok(!gh.calls.some((c) => JSON.stringify(c.body ?? {}).includes("mallory")), "the body's name goes nowhere");
    });

    test("no requester: 401 before GitHub is called", async () => {
        let called = false;
        const res = await designRelease(post(JSON.stringify(body())), { GITHUB_TOKEN: "t" }, (async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch, null);
        assert.equal(res.status, 401);
        assert.equal(called, false);
    });
});

describe("two-person rule at the endpoint", () => {
    const post = () => new Request("https://clayspace.test/admin/design/release/", { method: "POST", body: JSON.stringify(body()), headers: { "content-type": "application/json" } });
    const never = (() => { throw new Error("GitHub must not be called"); }) as unknown as typeof fetch;

    for (const [why, who, pattern] of [
        ["the shared login", { username: "admin", named: false, perms: ["design", "release"] }, /shared admin login/],
        ["no release permission", { username: "dev-engineer", named: true, github: "dev-gh", perms: ["design"] }, /release permission/],
        ["no permissions passed", { username: "dev-engineer", named: true, github: "dev-gh" }, /release permission/],
        ["no GitHub login", { username: "dev-engineer", named: true, perms: ["design", "release"] }, /GitHub login/],
    ] as const) {
        test(`${why}: 403 before GitHub is called, even without GITHUB_TOKEN`, async () => {
            for (const envv of [{ GITHUB_TOKEN: "t" }, {}]) {
                const res = await designRelease(post(), envv, never, who);
                assert.equal(res.status, 403, why);
                assert.match((await res.json()).error, pattern);
            }
        });
    }
});
