#!/usr/bin/env node
/* --------------------------------------------------------------------------
   release-approval — clayspace-tokens' two-person check.

   A design release opened from the website's designer mode records who asked
   for it in tokens.json: meta.release.requestedBy (their website account) and
   meta.release.requestedByGithub (their GitHub login, from the website's
   ADMIN_USERS — never from the browser). This check passes only when the PR
   has at least one APPROVED review, on its current head commit, from a
   GitHub user who is none of:

     - the requester: requestedByGithub as it is at the PR's head AND as it
       was in the PR's first commit (so editing the field later doesn't move
       the requester, it adds one);
     - the PR's author (the token that opened it — a person or a bot);
     - a bot.

   A release PR (meta.release.status "awaiting approval") with no
   requestedByGithub — the website's download, opened by hand — takes the
   PR's author as the requester; if that author is a bot, nobody can tell who
   asked, and the check fails. A PR that isn't a release still needs an
   approval from someone other than its author.

   It reads everything through the GitHub API with the workflow's read-only
   token and never runs the PR's code. No dependencies; Node 20+.

   Installed by .github/workflows/release-approval.yml. Its logic is tested
   in the website repo: tests/release-approval.test.ts.
   -------------------------------------------------------------------------- */

import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** A GitHub login: 1–39 letters, digits or single hyphens, not starting or ending with one. */
export const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
export const AWAITING = "awaiting approval";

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
 * The decision, from data alone — no network. Exported for the tests.
 * @param {{
 *   pr: { number: number, user: { login: string, type?: string }, head: { sha: string } },
 *   reviews: Parameters<typeof latestDecisions>[0],
 *   headTokens: unknown,     // tokens.json at the head, parsed; null if absent
 *   firstTokens: unknown,    // tokens.json at the PR's first commit, parsed; null if absent
 * }} input
 * @returns {{ ok: boolean, requesters: string[], excluded: string[], approvers: string[], ignored: string[], reasons: string[], release: boolean }}
 */
export function evaluate({ pr, reviews, headTokens, firstTokens }) {
    const reasons = [];
    const author = pr.user;
    const head = requestersIn(headTokens);
    const first = requestersIn(firstTokens);
    if (head.error) reasons.push(`At the head: ${head.error}`);
    if (first.error) reasons.push(`In the first commit: ${first.error}`);
    const release = head.release || first.release;
    const requesters = [...new Set([...first.logins, ...head.logins])];
    if (release && !requesters.length) {
        if (isBot(author)) reasons.push(`This release PR doesn't record who asked for it (meta.release.requestedByGithub), and it was opened by ${author?.login ?? "an unknown account"}, a bot. Re-open it from a named website account with a GitHub login.`);
        else requesters.push(lower(author.login));
    }

    const excluded = new Set([...requesters, ...(author?.login ? [lower(author.login)] : [])]);
    const approvers = [];
    const ignored = [];
    for (const [login, r] of latestDecisions(reviews)) {
        if (r.state !== "APPROVED") continue;
        if (isBot(r.user)) ignored.push(`${login} (a bot)`);
        else if (requesters.includes(login)) ignored.push(`${login} (requested this release)`);
        else if (excluded.has(login)) ignored.push(`${login} (opened this PR)`);
        else if (r.commit_id !== pr.head.sha) ignored.push(`${login} (approved an earlier commit; approve again)`);
        else approvers.push(login);
    }
    if (!approvers.length && !reasons.length) {
        reasons.push(requesters.length
            ? `Needs an approval on the latest commit from someone other than ${requesters.map((l) => `\`${l}\``).join(" and ")}${excluded.size > requesters.length ? ` and the PR's author` : ""}.`
            : "Needs an approval on the latest commit from someone other than the PR's author.");
    }
    return { ok: !reasons.length && approvers.length > 0, requesters, excluded: [...excluded], approvers, ignored, reasons, release };
}

/* ---- GitHub ------------------------------------------------------------- */

/**
 * Fetch what evaluate needs, then evaluate. `fetchImpl` is injectable for tests.
 * @param {{ token: string, repo: string, number: number, fetchImpl?: typeof fetch, api?: string }} o
 */
export async function check({ token, repo, number, fetchImpl = fetch, api = "https://api.github.com" }) {
    const gh = async (path) => {
        const res = await fetchImpl(`${api}/repos/${repo}${path}`, {
            headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28", "user-agent": "clayspace-release-approval" },
        });
        return { status: res.status, data: await res.json().catch(() => null) };
    };
    const must = async (path, what) => {
        const r = await gh(path);
        if (r.status !== 200) throw new Error(`GitHub answered ${r.status} reading ${what}.`);
        return r.data;
    };
    const pages = async (path, what) => {
        const all = [];
        for (let page = 1; page <= 10; page++) {
            const batch = await must(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`, what);
            if (!Array.isArray(batch)) throw new Error(`GitHub sent something unexpected for ${what}.`);
            all.push(...batch);
            if (batch.length < 100) break;
        }
        return all;
    };
    /** tokens.json at a commit: parsed, null if absent, or throws if it isn't JSON. */
    const tokensAt = async (sha) => {
        const r = await gh(`/contents/tokens.json?ref=${encodeURIComponent(sha)}`);
        if (r.status === 404) return null;
        if (r.status !== 200 || typeof r.data?.content !== "string") throw new Error(`GitHub answered ${r.status} reading tokens.json at ${sha.slice(0, 7)}.`);
        try {
            return JSON.parse(Buffer.from(r.data.content, "base64").toString("utf8"));
        } catch {
            throw new Error(`tokens.json at ${sha.slice(0, 7)} isn't valid JSON.`);
        }
    };

    // Always the PR as it is now, not as the event saw it: the head may have moved.
    const pr = await must(`/pulls/${number}`, `PR #${number}`);
    const reviews = await pages(`/pulls/${number}/reviews`, "the reviews");
    const commits = await pages(`/pulls/${number}/commits`, "the commits");
    const headTokens = await tokensAt(pr.head.sha);
    const firstSha = commits[0]?.sha;
    const firstTokens = firstSha && firstSha !== pr.head.sha ? await tokensAt(firstSha) : headTokens;
    return evaluate({ pr, reviews, headTokens, firstTokens });
}

/** The job summary, in markdown. */
export function summary(result, number) {
    const lines = [`## release-approval — PR #${number}: ${result.ok ? "passed" : "not yet"}`, ""];
    if (result.release) lines.push(`Design release requested by: ${result.requesters.map((l) => `\`${l}\``).join(", ") || "unknown"}`);
    lines.push(`Counted approvals: ${result.approvers.map((l) => `\`${l}\``).join(", ") || "none"}`);
    if (result.ignored.length) lines.push(`Not counted: ${result.ignored.join("; ")}`);
    for (const r of result.reasons) lines.push("", `- ${r}`);
    return lines.join("\n") + "\n";
}

async function main() {
    const token = process.env.GITHUB_TOKEN ?? "";
    const repo = process.env.GITHUB_REPOSITORY ?? "";
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? "", "utf8"));
    const number = event.pull_request?.number;
    if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isInteger(number)) {
        console.error("release-approval: needs GITHUB_TOKEN, GITHUB_REPOSITORY and a pull_request event.");
        process.exit(1);
    }
    let result;
    try {
        result = await check({ token, repo, number });
    } catch (e) {
        console.error(`release-approval: ${e instanceof Error ? e.message : "failed"} Failing closed.`);
        process.exit(1);
    }
    const text = summary(result, number);
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
    process.exit(result.ok ? 0 : 1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
