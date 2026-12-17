#!/usr/bin/env node
/* --------------------------------------------------------------------------
   release-approval — clayspace-tokens' two-person check.

   A design release opened from the website's designer mode records who asked
   for it in tokens.json: meta.release.requestedBy (their website account) and
   meta.release.requestedByGithub (their GitHub login, from the website's
   ADMIN_USERS — never from the browser). This check passes only when the PR
   has at least one APPROVED review, on its current head commit, from a
   GitHub user who is none of:

     - a requester: requestedByGithub as it is in EVERY commit of the PR (so
       editing the field later doesn't move the requester, it adds one);
     - the PR's author (the token that opened it — a person or a bot);
     - anyone who authored or committed a commit in the PR (a pusher);
     - a bot.

   It also fails closed when:
     - the PR's branch was ever force-pushed (the history the requester is
       read from was rewritten) — open a fresh PR instead;
     - a release PR comes from a fork, or has a commit whose author isn't a
       GitHub account (nobody can tell who pushed it).

   A release PR (meta.release.status "awaiting approval") with no
   requestedByGithub — the website's download, opened by hand — takes the
   PR's author as the requester; if that author is a bot, nobody can tell who
   asked, and the check fails. A PR that isn't a release still needs an
   approval from someone other than its author and its pushers.

   WHERE IT RUNS (see release-approval.yml): only from the default branch —
   pull_request_target, workflow_run, schedule — in the `release-approval`
   environment, whose deployment-branch rule admits the default branch only.
   It reports a commit status `release-approval` on the PR's head commit
   with a GitHub App's token held in that environment, and the ruleset pins
   that App as the status's only accepted source. So nothing a PR contains —
   a rewritten workflow, another job called release-approval, a status posted
   with the workflow token — can produce the status the ruleset requires.

   It reads everything through the GitHub API and never runs the PR's code.
   No dependencies; Node 20+. Tested in the website repo:
   tests/release-approval.test.ts.
   -------------------------------------------------------------------------- */

import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** A GitHub login: 1–39 letters, digits or single hyphens, not starting or ending with one. */
export const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
export const AWAITING = "awaiting approval";
/** The commit status the ruleset requires (source: the App). */
export const CONTEXT = "release-approval";
/** Commits GitHub lists for a PR: it stops at 250. More than that, and we can't see them all. */
export const MAX_COMMITS = 250;
/** GitHub's own committer for web and API edits; never a person. */
const WEB_FLOW = "web-flow";

const lower = (s) => String(s).toLowerCase();
/** @param {{ login?: string, type?: string } | null | undefined} u */
export const isBot = (u) => !u || u.type === "Bot" || /\[bot\]$/i.test(u.login ?? "");

/**
 * Each reviewer's latest decisive review. COMMENTED reviews never change a
 * decision; APPROVED, CHANGES_REQUESTED and DISMISSED do.
 * @param {Array<{ id: number, state: string, commit_id?: string, submitted_at?: string, user?: { login?: string, type?: string } | null }>} reviews
 */
export function latestDecisions(reviews) {
    const byUser = new Map();
    const ordered = [...reviews].sort((a, b) => String(a.submitted_at ?? "").localeCompare(String(b.submitted_at ?? "")) || a.id - b.id);
    for (const r of ordered) {
        if (!r.user?.login || !["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state)) continue;
        byUser.set(lower(r.user.login), r);
    }
    return byUser;
}

/**
 * The requester's GitHub login(s) recorded in a tokens.json, or an error.
 * @param {unknown} tokens parsed tokens.json, or null if the file isn't there
 * @returns {{ release: boolean, logins: string[], error?: string }}
 */
export function requestersIn(tokens) {
    const release = tokens && typeof tokens === "object" ? /** @type {any} */ (tokens).meta?.release : undefined;
    if (!release || typeof release !== "object" || release.status !== AWAITING) return { release: false, logins: [] };
    const gh = release.requestedByGithub;
    if (gh === undefined || gh === null || gh === "") return { release: true, logins: [] };
    if (typeof gh !== "string" || !LOGIN_RE.test(gh)) return { release: true, logins: [], error: "meta.release.requestedByGithub isn't a GitHub login." };
    return { release: true, logins: [lower(gh)] };
}

/**
 * @typedef {{ login?: string, type?: string } | null | undefined} GhUser
 * @typedef {{ sha: string, tokens?: unknown, author?: GhUser, committer?: GhUser }} PrCommit
 */

/**
 * The decision, from data alone — no network. Exported for the tests.
 * @param {{
 *   pr: { number: number, user: { login: string, type?: string }, head: { sha: string, repo?: { full_name?: string } | null }, base?: { repo?: { full_name?: string } | null } },
 *   reviews: Parameters<typeof latestDecisions>[0],
 *   headTokens: unknown,       // tokens.json at the head, parsed; null if absent
 *   commits?: PrCommit[],      // every commit of the PR, oldest first, each with its tokens.json
 *   firstTokens?: unknown,     // older callers: tokens.json at the first commit only
 *   forcePushed?: boolean,     // the PR's timeline has a head_ref_force_pushed event
 *   truncated?: boolean,       // more commits than GitHub lists
 * }} input
 * @returns {{ ok: boolean, requesters: string[], excluded: string[], pushers: string[], approvers: string[], ignored: string[], reasons: string[], release: boolean }}
 */
export function evaluate({ pr, reviews, headTokens, commits = [], firstTokens, forcePushed = false, truncated = false }) {
    const reasons = [];
    const author = pr.user;
    const authorLogin = author?.login ? lower(author.login) : "";

    // Requesters: requestedByGithub at the head and in every commit.
    const seen = [{ where: "At the head", r: requestersIn(headTokens) }];
    if (firstTokens !== undefined) seen.push({ where: "In the first commit", r: requestersIn(firstTokens) });
    for (const c of commits) if ("tokens" in c) seen.push({ where: `In commit ${String(c.sha).slice(0, 7)}`, r: requestersIn(c.tokens) });
    for (const { where, r } of seen) if (r.error) reasons.push(`${where}: ${r.error}`);
    const release = seen.some(({ r }) => r.release);
    const requesters = [...new Set(seen.flatMap(({ r }) => r.logins))];
    if (release && !requesters.length) {
        if (isBot(author)) reasons.push(`This release PR doesn't record who asked for it (meta.release.requestedByGithub), and it was opened by ${author?.login ?? "an unknown account"}, a bot. Re-open it from a named website account with a GitHub login.`);
        else requesters.push(authorLogin);
    }

    // Pushers: everyone who authored or committed a commit, other than the PR's author.
    const pushers = new Set();
    for (const c of commits) {
        for (const [role, u] of /** @type {const} */ ([["author", c.author], ["committer", c.committer]])) {
            if (u?.login) {
                const l = lower(u.login);
                if (l !== WEB_FLOW && l !== authorLogin && !isBot(u)) pushers.add(l);
            } else if (release && !(role === "committer" && c.author?.login)) {
                reasons.push(`Commit ${String(c.sha).slice(0, 7)}'s ${role} isn't a GitHub account, so nobody can tell who pushed it. Commit with the email on your GitHub account.`);
            }
        }
    }

    if (forcePushed) reasons.push("This PR's branch was force-pushed, so its history — and who asked for the release — can't be trusted. Close it and open a fresh PR.");
    if (truncated) reasons.push(`This PR has more than ${MAX_COMMITS} commits; GitHub won't list them all, so the check can't read who pushed them.`);
    const headRepo = pr.head?.repo?.full_name, baseRepo = pr.base?.repo?.full_name;
    if (release && headRepo && baseRepo && lower(headRepo) !== lower(baseRepo)) reasons.push("A design release can't come from a fork.");

    const excluded = new Set([...requesters, ...(authorLogin ? [authorLogin] : []), ...pushers]);
    const approvers = [];
    const ignored = [];
    for (const [login, r] of latestDecisions(reviews)) {
        if (r.state !== "APPROVED") continue;
        if (isBot(r.user)) ignored.push(`${login} (a bot)`);
        else if (requesters.includes(login)) ignored.push(`${login} (requested this release)`);
        else if (login === authorLogin) ignored.push(`${login} (opened this PR)`);
        else if (pushers.has(login)) ignored.push(`${login} (pushed to this PR)`);
        else if (r.commit_id !== pr.head.sha) ignored.push(`${login} (approved an earlier commit; approve again)`);
        else approvers.push(login);
    }
    if (!approvers.length && !reasons.length) {
        const others = excluded.size > requesters.length ? " and the PR's author and pushers" : "";
        reasons.push(requesters.length
            ? `Needs an approval on the latest commit from someone other than ${requesters.map((l) => `\`${l}\``).join(" and ")}${others}.`
            : "Needs an approval on the latest commit from someone other than the PR's author and pushers.");
    }
    return { ok: !reasons.length && approvers.length > 0, requesters, excluded: [...excluded], pushers: [...pushers], approvers, ignored, reasons, release };
}

/* ---- GitHub ------------------------------------------------------------- */

/** @param {{ token: string, repo: string, fetchImpl?: typeof fetch, api?: string }} o */
function client({ token, repo, fetchImpl = fetch, api = "https://api.github.com" }) {
    const headers = { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28", "user-agent": "clayspace-release-approval" };
    const gh = async (path, init = {}) => {
        const res = await fetchImpl(`${api}/repos/${repo}${path}`, { ...init, headers: { ...headers, ...(init.body ? { "content-type": "application/json" } : {}) } });
        return { status: res.status, data: await res.json().catch(() => null) };
    };
    const must = async (path, what) => {
        const r = await gh(path);
        if (r.status !== 200) throw new Error(`GitHub answered ${r.status} reading ${what}.`);
        return r.data;
    };
    const pages = async (path, what, max = 10) => {
        const all = [];
        for (let page = 1; page <= max; page++) {
            const batch = await must(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`, what);
            if (!Array.isArray(batch)) throw new Error(`GitHub sent something unexpected for ${what}.`);
            all.push(...batch);
            if (batch.length < 100) break;
        }
        return all;
    };
    return { gh, must, pages };
}

/**
 * Fetch what evaluate needs, then evaluate. `fetchImpl` is injectable for tests.
 * Only GETs. Returns the head sha it evaluated, for the status.
 * @param {{ token: string, repo: string, number: number, fetchImpl?: typeof fetch, api?: string }} o
 */
export async function check(o) {
    const { gh, must, pages } = client(o);
    const { number } = o;
    /** tokens.json at a commit: parsed, null if absent, or throws if it isn't JSON. */
    const cache = new Map();
    const tokensAt = async (sha) => {
        if (cache.has(sha)) return cache.get(sha);
        const r = await gh(`/contents/tokens.json?ref=${encodeURIComponent(sha)}`);
        let v;
        if (r.status === 404) v = null;
        else if (r.status !== 200 || typeof r.data?.content !== "string") throw new Error(`GitHub answered ${r.status} reading tokens.json at ${sha.slice(0, 7)}.`);
        else {
            try {
                v = JSON.parse(Buffer.from(r.data.content, "base64").toString("utf8"));
            } catch {
                throw new Error(`tokens.json at ${sha.slice(0, 7)} isn't valid JSON.`);
            }
        }
        cache.set(sha, v);
        return v;
    };

    // Always the PR as it is now, not as the event saw it: the head may have moved.
    const pr = await must(`/pulls/${number}`, `PR #${number}`);
    const reviews = await pages(`/pulls/${number}/reviews`, "the reviews");
    const listed = await pages(`/pulls/${number}/commits`, "the commits", 3);
    const timeline = await pages(`/issues/${number}/timeline`, "the timeline");
    const headTokens = await tokensAt(pr.head.sha);
    const commits = [];
    for (const c of listed) commits.push({ sha: c.sha, author: c.author, committer: c.committer, tokens: await tokensAt(c.sha) });
    const forcePushed = timeline.some((e) => e?.event === "head_ref_force_pushed");
    const truncated = listed.length >= MAX_COMMITS || (typeof pr.commits === "number" && pr.commits > listed.length);
    return { ...evaluate({ pr, reviews, headTokens, commits, forcePushed, truncated }), sha: pr.head.sha, number };
}

/**
 * The open PRs into the default branch — what a workflow_run or schedule re-evaluates.
 * @param {{ token: string, repo: string, fetchImpl?: typeof fetch, api?: string }} o
 */
export async function openPulls(o) {
    const { must, pages } = client(o);
    const repo = await must("", "the repository");
    const base = String(repo?.default_branch || "main");
    return (await pages(`/pulls?state=open&base=${encodeURIComponent(base)}`, "the open PRs")).map((p) => p.number).filter(Number.isInteger);
}

/**
 * Report the result as the commit status the ruleset requires.
 * @param {{ token: string, repo: string, fetchImpl?: typeof fetch, api?: string }} o
 * @param {{ sha: string, state: "success" | "failure" | "error", description: string, targetUrl?: string }} s
 */
export async function postStatus(o, { sha, state, description, targetUrl }) {
    const { gh } = client(o);
    const body = { state, context: CONTEXT, description: description.length > 140 ? `${description.slice(0, 139)}…` : description, ...(targetUrl ? { target_url: targetUrl } : {}) };
    const r = await gh(`/statuses/${encodeURIComponent(sha)}`, { method: "POST", body: JSON.stringify(body) });
    if (r.status !== 201) throw new Error(`GitHub answered ${r.status} setting the ${CONTEXT} status on ${sha.slice(0, 7)}.`);
}

/** One line for the status description. */
export function statusLine(result) {
    if (result.ok) return `Approved by ${result.approvers.join(", ")}.`;
    return (result.reasons[0] ?? "Not approved yet.").replace(/`/g, "");
}

/** The job summary, in markdown. */
export function summary(result, number) {
    const lines = [`## release-approval — PR #${number}: ${result.ok ? "passed" : "not yet"}`, ""];
    if (result.release) lines.push(`Design release requested by: ${result.requesters.map((l) => `\`${l}\``).join(", ") || "unknown"}`);
    if (result.pushers?.length) lines.push(`Pushed to by: ${result.pushers.map((l) => `\`${l}\``).join(", ")}`);
    lines.push(`Counted approvals: ${result.approvers.map((l) => `\`${l}\``).join(", ") || "none"}`);
    if (result.ignored.length) lines.push(`Not counted: ${result.ignored.join("; ")}`);
    for (const r of result.reasons) lines.push("", `- ${r}`);
    return lines.join("\n") + "\n";
}

/**
 * Which PRs this run evaluates. Only the PR number is ever taken from the
 * event, and only as a hint: everything about it is re-read from the API.
 * workflow_run and schedule re-evaluate every open PR — the triggering run
 * belongs to a PR and is not trusted for anything.
 */
/** @param {string} eventName @param {any} event @returns {number[] | "open" | null} */
export function targets(eventName, event) {
    if (eventName === "pull_request_target") return Number.isInteger(event?.pull_request?.number) ? [event.pull_request.number] : null;
    if (eventName === "workflow_dispatch") {
        const n = Number(event?.inputs?.pr ?? "");
        return event?.inputs?.pr && Number.isInteger(n) && n > 0 ? [n] : "open";
    }
    if (eventName === "workflow_run" || eventName === "schedule") return "open";
    return null;
}

/**
 * Runs one evaluation round. Exported for the tests. Returns the exit code.
 * @param {{ token: string, repo: string, eventName: string, event: any, runUrl?: string, fetchImpl?: typeof fetch, api?: string, log?: (s: string) => void, write?: (s: string) => void }} o
 */
export async function run({ token, repo, eventName, event, runUrl, fetchImpl, api, log = console.log, write = () => {} }) {
    const o = { token, repo, fetchImpl, api };
    const which = targets(eventName, event);
    if (which === null) {
        log(`release-approval: nothing to do for ${eventName || "this event"}.`);
        return 1;
    }
    const numbers = which === "open" ? await openPulls(o) : which;
    let failed = 0;
    for (const number of numbers) {
        let sha;
        try {
            const result = await check({ ...o, number });
            sha = result.sha;
            const text = summary(result, number);
            log(text);
            write(text);
            await postStatus(o, { sha, state: result.ok ? "success" : "failure", description: statusLine(result), targetUrl: runUrl });
        } catch (e) {
            failed++;
            const msg = `${e instanceof Error ? e.message : "failed"} Failing closed.`;
            log(`release-approval: PR #${number}: ${msg}`);
            if (sha) await postStatus(o, { sha, state: "error", description: msg, targetUrl: runUrl }).catch(() => {});
        }
    }
    return failed ? 1 : 0;
}

async function main() {
    const token = process.env.GITHUB_TOKEN ?? "";
    const repo = process.env.GITHUB_REPOSITORY ?? "";
    const eventName = process.env.GITHUB_EVENT_NAME ?? "";
    const ref = process.env.GITHUB_REF ?? "";
    const defaultRef = `refs/heads/${process.env.DEFAULT_BRANCH || "main"}`;
    let event = null;
    try {
        event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? "", "utf8"));
    } catch {
        /* checked below */
    }
    if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo) || !event) {
        console.error("release-approval: needs GITHUB_TOKEN, GITHUB_REPOSITORY and the event.");
        process.exit(1);
    }
    // Belt and braces: the environment's branch rule already refuses any other ref.
    if (ref !== defaultRef) {
        console.error(`release-approval: runs only from ${defaultRef}, not ${ref || "an unknown ref"}.`);
        process.exit(1);
    }
    const server = process.env.GITHUB_SERVER_URL ?? "https://github.com";
    const runUrl = process.env.GITHUB_RUN_ID ? `${server}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}` : undefined;
    const write = (t) => process.env.GITHUB_STEP_SUMMARY && appendFileSync(process.env.GITHUB_STEP_SUMMARY, t);
    try {
        process.exit(await run({ token, repo, eventName, event, runUrl, write }));
    } catch (e) {
        console.error(`release-approval: ${e instanceof Error ? e.message : "failed"} Failing closed.`);
        process.exit(1);
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
