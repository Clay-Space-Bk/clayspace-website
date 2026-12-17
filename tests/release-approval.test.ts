import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, evaluate, latestDecisions, requestersIn, summary } from "../documents/admin-control/tokens-repo/.github/scripts/release-approval.mjs";
import { planRelease, validateRelease } from "../src/lib/design/release";
import { PACKAGE_SOURCE, clone, leaves, setToken } from "../src/lib/design/tokens";

/* clayspace-tokens' release-approval check (documents/admin-control/tokens-repo/),
   tested here because the tokens repo has no test runner of its own. GitHub's
   API is mocked; nothing touches the network. */

const SCRIPT = "documents/admin-control/tokens-repo/.github/scripts/release-approval.mjs";
const HEAD = "headsha000";
const FIRST = "firstsha00";
const BOT = { login: "clayspace-release[bot]", type: "Bot" };
const user = (login: string) => ({ login, type: "User" });
const pr = (author: { login: string; type: string } = BOT) => ({ number: 12, user: author, head: { sha: HEAD } });

/** A real release candidate, as the website writes it, requested by `github`. */
function releaseTokens(github?: string) {
    const t = clone(PACKAGE_SOURCE);
    const [path, tok] = leaves(t).find(([, x]) => /^#[0-9a-f]{6}$/i.test(x.value))!;
    setToken(t, path, tok.value.toUpperCase() === "#123456" ? "#654321" : "#123456");
    const input = validateRelease({ notes: "Warmer orange for spring.", tokens: t, version: "9.9.9" });
    assert.ok(input.ok);
    const plan = planRelease(input.value, clone(PACKAGE_SOURCE), "0.4.0", { username: "operations-manager", named: true, github, perms: ["design", "release"] });
    assert.ok(plan.ok);
    return plan.value.tokens;
}

let id = 0;
const review = (login: string, state: string, commit = HEAD, at = `2026-12-17T10:${String(++id).padStart(2, "0")}:00Z`) =>
    ({ id, state, commit_id: commit, submitted_at: at, user: login.endsWith("[bot]") ? { login, type: "Bot" } : user(login) });

const REL = releaseTokens("Ops-GH");

describe("requestersIn", () => {
    test("reads meta.release.requestedByGithub from a website release, lowercased", () => {
        assert.deepEqual(requestersIn(REL), { release: true, logins: ["ops-gh"] });
    });
    test("not a pending release: approved, absent, or no tokens.json", () => {
        const done = clone(REL);
        done.meta.release!.status = "approved";
        for (const t of [done, clone(PACKAGE_SOURCE), null, "x", 1]) assert.deepEqual(requestersIn(t), { release: false, logins: [] });
    });
    test("malformed login is an error, not a pass", () => {
        for (const bad of ["@ops", "a b", "-x", 5, "a".repeat(40)]) {
            const t = clone(REL) as unknown as { meta: { release: Record<string, unknown> } };
            t.meta.release.requestedByGithub = bad;
            assert.ok(requestersIn(t).error, String(bad));
        }
    });
});

describe("latestDecisions", () => {
    test("comments don't change a decision; a later approval or dismissal does", () => {
        const d = latestDecisions([review("ann", "APPROVED"), review("ann", "COMMENTED"), review("bob", "APPROVED"), review("bob", "DISMISSED"), review("cy", "CHANGES_REQUESTED"), review("cy", "APPROVED")]);
        assert.equal(d.get("ann")!.state, "APPROVED");
        assert.equal(d.get("bob")!.state, "DISMISSED");
        assert.equal(d.get("cy")!.state, "APPROVED");
    });
});

describe("evaluate: the two-person rule", () => {
    const run = (reviews: ReturnType<typeof review>[], o: { head?: unknown; first?: unknown; author?: { login: string; type: string } } = {}) =>
        evaluate({ pr: pr(o.author), reviews, headTokens: o.head === undefined ? REL : o.head, firstTokens: o.first === undefined ? REL : o.first });

    test("no reviews: fails, naming the requester", () => {
        const r = run([]);
        assert.equal(r.ok, false);
        assert.deepEqual(r.requesters, ["ops-gh"]);
        assert.match(r.reasons.join(" "), /someone other than `ops-gh`/);
    });
    test("the requester approving their own release: fails, whatever the case of the login", () => {
        for (const login of ["ops-gh", "OPS-GH", "Ops-Gh"]) {
            const r = run([review(login, "APPROVED")]);
            assert.equal(r.ok, false, login);
            assert.match(r.ignored.join(), /requested this release/);
        }
    });
    test("someone else approving the head commit: passes", () => {
        const r = run([review("ops-gh", "APPROVED"), review("chris-gh", "APPROVED")]);
        assert.equal(r.ok, true);
        assert.deepEqual(r.approvers, ["chris-gh"]);
    });
    test("an approval of an earlier commit doesn't count", () => {
        assert.equal(run([review("chris-gh", "APPROVED", "oldsha")]).ok, false);
        assert.equal(run([review("chris-gh", "APPROVED", "oldsha"), review("chris-gh", "APPROVED")]).ok, true);
    });
    test("a dismissed or overturned approval doesn't count", () => {
        assert.equal(run([review("chris-gh", "APPROVED"), review("chris-gh", "DISMISSED")]).ok, false);
        assert.equal(run([review("chris-gh", "APPROVED"), review("chris-gh", "CHANGES_REQUESTED")]).ok, false);
    });
    test("bots and the PR's author don't count", () => {
        assert.equal(run([review("helper[bot]", "APPROVED")]).ok, false);
        assert.equal(run([review("token-owner", "APPROVED")], { author: user("token-owner") }).ok, false);
        assert.equal(run([review("token-owner", "APPROVED"), review("chris-gh", "APPROVED")], { author: user("token-owner") }).ok, true);
    });
    test("editing requestedByGithub after opening adds a requester, it doesn't replace one", () => {
        const moved = releaseTokens("someone-else");
        const r = run([review("ops-gh", "APPROVED")], { head: moved, first: REL });
        assert.equal(r.ok, false);
        assert.deepEqual(r.requesters.sort(), ["ops-gh", "someone-else"]);
        assert.equal(run([review("someone-else", "APPROVED")], { head: moved, first: REL }).ok, false);
        assert.equal(run([review("chris-gh", "APPROVED")], { head: moved, first: REL }).ok, true);
    });
    test("removing requestedByGithub at the head doesn't remove the requester", () => {
        const stripped = clone(REL);
        delete stripped.meta.release!.requestedByGithub;
        assert.equal(run([review("ops-gh", "APPROVED")], { head: stripped, first: REL, author: user("someone-human") }).ok, false);
    });
    test("a hand-opened release (the download) with no requestedByGithub: the human author is the requester", () => {
        const manual = releaseTokens(undefined);
        const r = run([review("designer-gh", "APPROVED")], { head: manual, first: manual, author: user("designer-gh") });
        assert.equal(r.ok, false);
        assert.deepEqual(r.requesters, ["designer-gh"]);
        assert.equal(run([review("chris-gh", "APPROVED")], { head: manual, first: manual, author: user("designer-gh") }).ok, true);
    });
    test("a release with no requestedByGithub opened by a bot: fails closed, even when approved", () => {
        const manual = releaseTokens(undefined);
        const r = run([review("chris-gh", "APPROVED")], { head: manual, first: manual, author: BOT });
        assert.equal(r.ok, false);
        assert.match(r.reasons.join(), /doesn't record who asked/);
    });
    test("a malformed requestedByGithub fails closed, even when approved", () => {
        const bad = clone(REL) as unknown as { meta: { release: Record<string, unknown> } };
        bad.meta.release.requestedByGithub = "not a login";
        assert.equal(run([review("chris-gh", "APPROVED")], { head: bad }).ok, false);
    });
    test("not a release (e.g. the dist/ build or a tooling PR): any approval but the author's", () => {
        const plain = clone(PACKAGE_SOURCE);
        assert.equal(run([], { head: plain, first: plain, author: user("dev-gh") }).ok, false);
        assert.equal(run([review("dev-gh", "APPROVED")], { head: plain, first: plain, author: user("dev-gh") }).ok, false);
        assert.equal(run([review("chris-gh", "APPROVED")], { head: null, first: null, author: user("dev-gh") }).ok, true);
    });
    test("summary says what counted and why not", () => {
        const text = summary(run([review("ops-gh", "APPROVED")]), 12);
        assert.match(text, /not yet/);
        assert.match(text, /requested by: `ops-gh`/);
        assert.match(text, /ops-gh \(requested this release\)/);
    });
});

/* ---- the API side, with fetch mocked ------------------------------------- */

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8").toString("base64");

function fakeApi(o: { reviews?: unknown[]; head?: unknown; first?: unknown; author?: unknown; status?: Record<string, number>; manyReviews?: number } = {}) {
    const calls: string[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
        calls.push(url);
        assert.equal((init.headers as Record<string, string>).authorization, "Bearer gh-test-token");
        assert.equal(init.method ?? "GET", "GET", "read-only");
        const u = new URL(url);
        const path = u.pathname.replace("/repos/Clay-Space-Bk/clayspace-tokens", "");
        const page = Number(u.searchParams.get("page") ?? 1);
        const status = o.status?.[path];
        const reply = (code: number, data: unknown) => new Response(JSON.stringify(data), { status: status ?? code });
        if (path === "/pulls/12") return reply(200, { number: 12, user: o.author ?? BOT, head: { sha: HEAD } });
        if (path === "/pulls/12/reviews") {
            const all = o.manyReviews ? Array.from({ length: o.manyReviews }, (_, i) => review(`r${i}`, "COMMENTED")).concat(o.reviews as never[] ?? []) : (o.reviews ?? []);
            return reply(200, all.slice((page - 1) * 100, page * 100));
        }
        if (path === "/pulls/12/commits") return reply(200, page === 1 ? [{ sha: FIRST }, { sha: HEAD }] : []);
        if (path === "/contents/tokens.json") {
            const ref = u.searchParams.get("ref");
            const v = ref === HEAD ? ("head" in o ? o.head : REL) : ("first" in o ? o.first : REL);
            return v === null ? reply(404, { message: "Not Found" }) : reply(200, { content: typeof v === "string" ? Buffer.from(v).toString("base64") : b64(v) });
        }
        return reply(404, { message: "Not Found" });
    }) as unknown as typeof fetch;
    return { calls, fetchImpl };
}

const ARGS = { token: "gh-test-token", repo: "Clay-Space-Bk/clayspace-tokens", number: 12 };

describe("check (GitHub mocked)", () => {
    test("reads the PR, its reviews and commits, and tokens.json at the head and the first commit — only GETs", async () => {
        const api = fakeApi({ reviews: [review("chris-gh", "APPROVED")] });
        const r = await check({ ...ARGS, fetchImpl: api.fetchImpl });
        assert.equal(r.ok, true);
        assert.ok(api.calls.some((c) => c.includes(`ref=${HEAD}`)) && api.calls.some((c) => c.includes(`ref=${FIRST}`)));
        assert.ok(api.calls.every((c) => c.startsWith("https://api.github.com/repos/Clay-Space-Bk/clayspace-tokens/")));
    });
    test("the requester's own approval: fails", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ reviews: [review("ops-gh", "APPROVED")] }).fetchImpl });
        assert.equal(r.ok, false);
    });
    test("pages through more than 100 reviews", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ manyReviews: 150, reviews: [review("chris-gh", "APPROVED")] }).fetchImpl });
        assert.equal(r.ok, true);
    });
    test("tokens.json absent: treated as not a release", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ head: null, first: null, author: user("dev-gh"), reviews: [review("chris-gh", "APPROVED")] }).fetchImpl });
        assert.equal(r.ok, true);
        assert.equal(r.release, false);
    });
    test("API errors and a broken tokens.json throw (the job fails closed)", async () => {
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ status: { "/pulls/12/reviews": 500 } }).fetchImpl }), /500/);
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ head: "{not json" }).fetchImpl }), /valid JSON/);
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ status: { "/contents/tokens.json": 403 } }).fetchImpl }), /403/);
    });
});

describe("the script as the workflow runs it", () => {
    test("bad environment: exits 1 without calling GitHub", () => {
        const dir = mkdtempSync(join(tmpdir(), "release-approval-"));
        const eventPath = join(dir, "event.json");
        writeFileSync(eventPath, JSON.stringify({ pull_request: { number: 12 } }));
        let code = 0;
        try {
            execFileSync(process.execPath, [SCRIPT], { env: { PATH: process.env.PATH, GITHUB_EVENT_PATH: eventPath, GITHUB_REPOSITORY: "Clay-Space-Bk/clayspace-tokens" } as unknown as NodeJS.ProcessEnv, stdio: "pipe" });
        } catch (e) {
            code = (e as { status: number }).status;
        }
        assert.equal(code, 1);
    });
    test("the workflow never checks out or runs the PR's code, and its token is read-only", () => {
        const yml = readFileSync("documents/admin-control/tokens-repo/.github/workflows/release-approval.yml", "utf8");
        assert.match(yml, /pull_request_target:/);
        assert.match(yml, /pull_request_review:/);
        assert.match(yml, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
        assert.match(yml, /contents: read\n\s+pull-requests: read/);
        assert.doesNotMatch(yml, /write/);
        assert.doesNotMatch(yml, /head\.sha|head\.ref|npm (ci|install)/);
        assert.match(yml, /^\s+name: release-approval$/m, "the job name is the required check's name");
    });
});
