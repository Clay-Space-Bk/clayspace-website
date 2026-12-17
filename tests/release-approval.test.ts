import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CONTEXT, check, evaluate, latestDecisions, openPulls, postStatus, requestersIn, run as runRound, statusLine, summary, targets } from "../documents/admin-control/tokens-repo/.github/scripts/release-approval.mjs";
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

describe("evaluate: every commit, every pusher, no rewritten history", () => {
    const c = (sha: string, tokens: unknown, author: unknown = BOT, committer: unknown = { login: "web-flow", type: "User" }) => ({ sha, tokens, author, committer }) as never;
    const run = (reviews: ReturnType<typeof review>[], commits: never[], o: { forcePushed?: boolean; truncated?: boolean; author?: { login: string; type: string }; fork?: boolean } = {}) =>
        evaluate({
            pr: { ...pr(o.author), head: { sha: HEAD, repo: { full_name: o.fork ? "someone/clayspace-tokens" : "Clay-Space-Bk/clayspace-tokens" } }, base: { repo: { full_name: "Clay-Space-Bk/clayspace-tokens" } } },
            reviews, headTokens: REL, commits, forcePushed: o.forcePushed, truncated: o.truncated,
        });

    test("a requester recorded only in a middle commit still can't approve", () => {
        const mid = releaseTokens("middle-gh");
        const r = run([review("middle-gh", "APPROVED")], [c("a1", REL), c("a2", mid), c(HEAD, REL)]);
        assert.equal(r.ok, false);
        assert.ok(r.requesters.includes("middle-gh"));
        assert.equal(run([review("chris-gh", "APPROVED")], [c("a1", REL), c("a2", mid), c(HEAD, REL)]).ok, true);
    });
    test("someone who pushed a commit (e.g. the dist/ build) can't be the approval that counts", () => {
        const commits = [c("a1", REL), c(HEAD, REL, user("builder-gh"), user("builder-gh"))];
        const r = run([review("builder-gh", "APPROVED")], commits);
        assert.equal(r.ok, false);
        assert.match(r.ignored.join(), /builder-gh \(pushed to this PR\)/);
        assert.deepEqual(r.pushers, ["builder-gh"]);
        assert.equal(run([review("builder-gh", "APPROVED"), review("chris-gh", "APPROVED")], commits).ok, true);
    });
    test("a committer other than the author counts as a pusher too; web-flow and bots don't", () => {
        assert.equal(run([review("rebaser-gh", "APPROVED")], [c(HEAD, REL, BOT, user("rebaser-gh"))]).ok, false);
        assert.deepEqual(run([], [c(HEAD, REL, BOT, { login: "web-flow", type: "User" })]).pushers, []);
        assert.deepEqual(run([], [c(HEAD, REL, { login: "helper[bot]", type: "Bot" })]).pushers, []);
    });
    test("a release commit whose author isn't a GitHub account fails closed", () => {
        const r = run([review("chris-gh", "APPROVED")], [c(HEAD, REL, null, null)]);
        assert.equal(r.ok, false);
        assert.match(r.reasons.join(), /isn't a GitHub account/);
    });
    test("a force-pushed branch fails closed, even when approved", () => {
        const r = run([review("chris-gh", "APPROVED")], [c(HEAD, REL)], { forcePushed: true });
        assert.equal(r.ok, false);
        assert.match(r.reasons.join(), /force-pushed/);
    });
    test("too many commits to list, or a release from a fork: fails closed", () => {
        assert.equal(run([review("chris-gh", "APPROVED")], [c(HEAD, REL)], { truncated: true }).ok, false);
        assert.match(run([review("chris-gh", "APPROVED")], [c(HEAD, REL)], { fork: true }).reasons.join(), /fork/);
    });
    test("statusLine fits a commit status and has no markdown", () => {
        const r = run([], [c(HEAD, REL)]);
        assert.doesNotMatch(statusLine(r), /`/);
        assert.match(statusLine(run([review("chris-gh", "APPROVED")], [c(HEAD, REL)])), /Approved by chris-gh/);
    });
});

/* ---- the API side, with fetch mocked ------------------------------------- */

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8").toString("base64");
const REPO = "Clay-Space-Bk/clayspace-tokens";

type Api = { reviews?: unknown[]; head?: unknown; first?: unknown; author?: unknown; status?: Record<string, number>; manyReviews?: number; timeline?: unknown[]; commits?: unknown[]; open?: number[] };

function fakeApi(o: Api = {}) {
    const calls: string[] = [];
    const posts: { url: string; body: Record<string, unknown> }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
        calls.push(url);
        assert.equal((init.headers as Record<string, string>).authorization, "Bearer gh-test-token");
        const u = new URL(url);
        const path = u.pathname.replace(`/repos/${REPO}`, "");
        const method = init.method ?? "GET";
        if (method !== "GET") {
            assert.equal(method, "POST");
            assert.match(path, /^\/statuses\/[0-9a-z]+$/, "the only write is a commit status");
            posts.push({ url, body: JSON.parse(String(init.body)) });
            return new Response("{}", { status: o.status?.["/statuses"] ?? 201 });
        }
        const page = Number(u.searchParams.get("page") ?? 1);
        const status = o.status?.[path];
        const reply = (code: number, data: unknown) => new Response(JSON.stringify(data), { status: status ?? code });
        if (path === "") return reply(200, { default_branch: "main" });
        if (path === "/pulls") return reply(200, page === 1 ? (o.open ?? [12]).map((number) => ({ number })) : []);
        if (path === "/pulls/12") return reply(200, { number: 12, user: o.author ?? BOT, head: { sha: HEAD, repo: { full_name: REPO } }, base: { repo: { full_name: REPO } } });
        if (path === "/pulls/12/reviews") {
            const all = o.manyReviews ? Array.from({ length: o.manyReviews }, (_, i) => review(`r${i}`, "COMMENTED")).concat(o.reviews as never[] ?? []) : (o.reviews ?? []);
            return reply(200, all.slice((page - 1) * 100, page * 100));
        }
        if (path === "/pulls/12/commits") return reply(200, page === 1 ? (o.commits ?? [{ sha: FIRST, author: BOT, committer: BOT }, { sha: HEAD, author: BOT, committer: BOT }]) : []);
        if (path === "/issues/12/timeline") return reply(200, page === 1 ? (o.timeline ?? [{ event: "reviewed" }]) : []);
        if (path === "/contents/tokens.json") {
            const ref = u.searchParams.get("ref");
            const v = ref === HEAD ? ("head" in o ? o.head : REL) : ("first" in o ? o.first : REL);
            return v === null ? reply(404, { message: "Not Found" }) : reply(200, { content: typeof v === "string" ? Buffer.from(v).toString("base64") : b64(v) });
        }
        return reply(404, { message: "Not Found" });
    }) as unknown as typeof fetch;
    return { calls, posts, fetchImpl };
}

const ARGS = { token: "gh-test-token", repo: REPO, number: 12 };

describe("check (GitHub mocked)", () => {
    test("reads the PR, reviews, commits, timeline and tokens.json at every commit — only GETs", async () => {
        const api = fakeApi({ reviews: [review("chris-gh", "APPROVED")] });
        const r = await check({ ...ARGS, fetchImpl: api.fetchImpl });
        assert.equal(r.ok, true);
        assert.equal(r.sha, HEAD);
        assert.ok(api.calls.some((c) => c.includes(`ref=${HEAD}`)) && api.calls.some((c) => c.includes(`ref=${FIRST}`)));
        assert.ok(api.calls.some((c) => c.includes("/issues/12/timeline")));
        assert.ok(api.calls.every((c) => c.startsWith(`https://api.github.com/repos/${REPO}/`)));
        assert.equal(api.posts.length, 0);
    });
    test("the requester's own approval: fails", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ reviews: [review("ops-gh", "APPROVED")] }).fetchImpl });
        assert.equal(r.ok, false);
    });
    test("a force-push in the timeline: fails", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ reviews: [review("chris-gh", "APPROVED")], timeline: [{ event: "head_ref_force_pushed" }] }).fetchImpl });
        assert.equal(r.ok, false);
        assert.match(r.reasons.join(), /force-pushed/);
    });
    test("a requester in the first commit that a later commit rewrote: still a requester", async () => {
        const r = await check({ ...ARGS, fetchImpl: fakeApi({ reviews: [review("ops-gh", "APPROVED")], head: releaseTokens("someone-else") }).fetchImpl });
        assert.equal(r.ok, false);
        assert.deepEqual([...r.requesters].sort(), ["ops-gh", "someone-else"]);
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
    test("API errors and a broken tokens.json throw (fails closed)", async () => {
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ status: { "/pulls/12/reviews": 500 } }).fetchImpl }), /500/);
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ status: { "/issues/12/timeline": 403 } }).fetchImpl }), /403/);
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ head: "{not json" }).fetchImpl }), /valid JSON/);
        await assert.rejects(check({ ...ARGS, fetchImpl: fakeApi({ status: { "/contents/tokens.json": 403 } }).fetchImpl }), /403/);
    });
});

describe("which PRs a run evaluates", () => {
    test("pull_request_target: that PR; workflow_run and schedule: every open PR; others: nothing", () => {
        assert.deepEqual(targets("pull_request_target", { pull_request: { number: 12 } }), [12]);
        assert.equal(targets("workflow_run", { workflow_run: { pull_requests: [{ number: 99 }] } }), "open");
        assert.equal(targets("schedule", {}), "open");
        assert.deepEqual(targets("workflow_dispatch", { inputs: { pr: "12" } }), [12]);
        assert.equal(targets("workflow_dispatch", { inputs: { pr: "" } }), "open");
        for (const e of ["pull_request", "pull_request_review", "push", ""]) assert.equal(targets(e, { pull_request: { number: 12 } }), null, e);
    });
    test("openPulls lists open PRs into the default branch", async () => {
        const api = fakeApi({ open: [12, 13] });
        assert.deepEqual(await openPulls({ token: ARGS.token, repo: REPO, fetchImpl: api.fetchImpl }), [12, 13]);
        assert.ok(api.calls.some((c) => c.includes("/pulls?state=open&base=main")));
    });
});

describe("the round: evaluate, then post the commit status", () => {
    const go = (api: ReturnType<typeof fakeApi>, eventName = "pull_request_target", event: unknown = { pull_request: { number: 12 } }) =>
        runRound({ token: ARGS.token, repo: REPO, eventName, event, runUrl: "https://github.com/x/runs/1", fetchImpl: api.fetchImpl, log: () => {} });

    test("approved by someone else: success on the head commit, context release-approval", async () => {
        const api = fakeApi({ reviews: [review("chris-gh", "APPROVED")] });
        assert.equal(await go(api), 0);
        assert.equal(api.posts.length, 1);
        assert.match(api.posts[0].url, new RegExp(`/statuses/${HEAD}$`));
        assert.equal(api.posts[0].body.context, CONTEXT);
        assert.equal(api.posts[0].body.state, "success");
    });
    test("self-approved: failure status, and the job still exits 0 (the status is the gate)", async () => {
        const api = fakeApi({ reviews: [review("ops-gh", "APPROVED")] });
        assert.equal(await go(api), 0);
        assert.equal(api.posts[0].body.state, "failure");
        assert.ok(String(api.posts[0].body.description).length <= 140);
    });
    test("a workflow_run (a review changed) re-evaluates every open PR, ignoring the run's PR list", async () => {
        const api = fakeApi({ reviews: [review("chris-gh", "APPROVED")] });
        assert.equal(await go(api, "workflow_run", { workflow_run: { pull_requests: [{ number: 777 }] } }), 0);
        assert.ok(!api.calls.some((c) => c.includes("/pulls/777")));
        assert.equal(api.posts.length, 1);
    });
    test("an API error: no success is posted, the job fails", async () => {
        const api = fakeApi({ status: { "/issues/12/timeline": 500 } });
        assert.equal(await go(api), 1);
        assert.ok(api.posts.every((p) => p.body.state !== "success"));
    });
    test("a refused status write fails the job", async () => {
        const api = fakeApi({ reviews: [review("chris-gh", "APPROVED")], status: { "/statuses": 403 } });
        assert.equal(await go(api), 1);
    });
    test("an event it doesn't handle (a PR's own pull_request run): exits 1, posts nothing", async () => {
        const api = fakeApi();
        assert.equal(await go(api, "pull_request"), 1);
        assert.equal(api.posts.length, 0);
    });
    test("postStatus truncates to GitHub's 140 characters", async () => {
        const api = fakeApi();
        await postStatus({ token: ARGS.token, repo: REPO, fetchImpl: api.fetchImpl }, { sha: HEAD, state: "failure", description: "x".repeat(300) });
        assert.equal(String(api.posts[0].body.description).length, 140);
    });
});

describe("the script and workflows as GitHub runs them", () => {
    const runScript = (env: Record<string, string>) => {
        const dir = mkdtempSync(join(tmpdir(), "release-approval-"));
        const eventPath = join(dir, "event.json");
        writeFileSync(eventPath, JSON.stringify({ pull_request: { number: 12 } }));
        try {
            execFileSync(process.execPath, [SCRIPT], { env: { PATH: process.env.PATH, GITHUB_EVENT_PATH: eventPath, GITHUB_REPOSITORY: REPO, ...env } as unknown as NodeJS.ProcessEnv, stdio: "pipe" });
            return 0;
        } catch (e) {
            return (e as { status: number }).status;
        }
    };
    test("no token: exits 1 without calling GitHub", () => {
        assert.equal(runScript({ GITHUB_EVENT_NAME: "pull_request_target", GITHUB_REF: "refs/heads/main" }), 1);
    });
    test("any ref but the default branch: exits 1 without calling GitHub", () => {
        assert.equal(runScript({ GITHUB_TOKEN: "x", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/release/v9.9.9" }), 1);
    });

    const evaluator = readFileSync("documents/admin-control/tokens-repo/.github/workflows/release-approval.yml", "utf8");
    const listener = readFileSync("documents/admin-control/tokens-repo/.github/workflows/release-approval-review.yml", "utf8");
    test("the evaluator runs only default-branch triggers, never pull_request or pull_request_review itself", () => {
        assert.match(evaluator, /^\s+pull_request_target:/m);
        assert.match(evaluator, /^\s+workflow_run:\n\s+workflows: \[release-approval-review\]/m);
        assert.match(evaluator, /^\s+schedule:/m);
        assert.doesNotMatch(evaluator, /^\s+pull_request:/m);
        assert.doesNotMatch(evaluator, /^\s+pull_request_review:/m);
    });
    test("the evaluator never checks out or runs the PR's code; the App key lives in the default-branch-only environment", () => {
        assert.match(evaluator, /ref: \$\{\{ github\.sha \}\}/);
        assert.doesNotMatch(evaluator, /head\.sha|head\.ref|pull_request\.head|npm (ci|install)/);
        assert.match(evaluator, /environment: release-approval/);
        assert.match(evaluator, /if: github\.ref == 'refs\/heads\/main'/);
        assert.match(evaluator, /secrets\.RELEASE_APPROVAL_APP_KEY/);
        assert.match(evaluator, /permission-statuses: write/);
        assert.match(evaluator, /^permissions:\n\s+contents: read\n\n/m, "the workflow token is read-only");
        assert.doesNotMatch(evaluator, /^\s+name: release-approval$/m, "no job may be named like the required status");
    });
    test("the listener has no permissions, no secrets and runs nothing from the repo", () => {
        assert.match(listener, /^\s+pull_request_review:/m);
        assert.match(listener, /^permissions: \{\}$/m);
        assert.doesNotMatch(listener, /secrets\.|checkout|node |npm /);
        assert.match(listener, /^name: release-approval-review$/m, "the evaluator's workflow_run filter names it");
    });
});
