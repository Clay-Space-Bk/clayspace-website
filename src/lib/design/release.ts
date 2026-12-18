import { NOTES_MAX, NOTES_MIN, PACKAGE_SOURCE, clone, compareSemver, diff, leaves, parseSemver, safeValue, setToken, withRelease, type TokenSource } from "./tokens";

/* --------------------------------------------------------------------------
   Designer mode's "Open release PR". Server side only: imported by
   src/proxy.ts, which answers POST /admin/design/release/ for a signed-in,
   same-origin admin. It never runs in the static export.

   It does by API what the README's release policy asks a person to do by
   hand, and no more: on the tokens repo it creates `release/vX.Y.Z` from the
   default branch, commits tokens.json (with meta.release "awaiting approval",
   the notes and the from → to list) and package.json's version, and opens a
   PR. It never merges, approves, tags or touches the default branch — a
   second person still approves the PR. See README, "Releasing design changes
   from Admin".

   Settings (server env, never NEXT_PUBLIC_):
     GITHUB_TOKEN   required. A fine-grained token with Contents: read/write
                    and Pull requests: read/write on TOKENS_REPO only. Unset =
                    503, and designer mode offers the download instead.
     TOKENS_REPO    optional, default Clay-Space-Bk/clayspace-tokens.
   The token is sent only to api.github.com and never logged or echoed.

   Who asked: the proxy passes the signed-in admin from the verified session
   cookie, with their GitHub login and permissions from ADMIN_USERS. Both
   names go into the PR body ("Requested by"), the commit message and
   meta.release.requestedBy / requestedByGithub. Anything the request body
   says about who is asking is ignored.

   Two people: only a named account with the `release` permission and a
   GitHub login (`;github=` in ADMIN_USERS) may open a release PR. The shared
   login names no one, so it is refused. clayspace-tokens' required
   `release-approval` check (documents/admin-control/tokens-repo/) then fails
   until someone other than requestedByGithub approves the PR.
   -------------------------------------------------------------------------- */

export const DEFAULT_TOKENS_REPO = "Clay-Space-Bk/clayspace-tokens";
/** tokens.json is ~10 KB; anything near this is not a token set. */
export const MAX_BODY_BYTES = 256 * 1024;
const API = "https://api.github.com";

type Change = { path: string; from: string; to: string };
/**
 * The signed-in admin. `named`: a person from ADMIN_USERS, not the shared
 * login. `github` and `perms` come from their ADMIN_USERS entry.
 */
export type Requester = { username: string; named: boolean; github?: string; perms?: readonly string[] };
export type ReleaseInput = { notes: string; tokens: TokenSource; version: string; changes: Change[] };
type Fail = { ok: false; status: number; error: string };
type Result<T> = { ok: true; value: T } | Fail;

const fail = (status: number, error: string): Fail => ({ ok: false, status, error });
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Check what the browser sent: notes long enough, plain semver, and a token
 * set with exactly the installed package's token paths, every value a string,
 * at least one change, and every changed value one `safeValue` accepts.
 * Returns the changes against the installed package — the designer's edits.
 */
export function validateRelease(raw: unknown, installed: TokenSource = PACKAGE_SOURCE): Result<ReleaseInput> {
    if (!isObj(raw)) return fail(400, "Bad request.");
    const notes = typeof raw.notes === "string" ? raw.notes.trim() : "";
    if (notes.length < NOTES_MIN) return fail(400, `Write release notes — at least ${NOTES_MIN} characters on what changed and why.`);
    if (notes.length > NOTES_MAX) return fail(400, `Release notes are limited to ${NOTES_MAX} characters.`);
    const version = typeof raw.version === "string" ? raw.version.trim() : "";
    if (!parseSemver(version)) return fail(400, "The version must look like 1.2.3.");

    const t = raw.tokens;
    if (!isObj(t) || !isObj(t.meta) || !isObj(t.color) || !isObj(t.semantic) || !isObj(t.font) || !isObj(t.shape)) return fail(400, "The token set is incomplete.");
    for (const g of Object.values(t.color)) if (!isObj(g)) return fail(400, "The token set is malformed.");
    const groups = [...Object.values(t.color), t.semantic, t.font, t.shape] as Record<string, unknown>[];
    for (const g of groups) for (const tok of Object.values(g)) if (!isObj(tok) || typeof tok.value !== "string") return fail(400, "Every token needs a string value.");

    const tokens = t as unknown as TokenSource;
    const sent = leaves(tokens);
    const known = new Set(leaves(installed).map(([p]) => p));
    if (sent.length !== known.size || sent.some(([p]) => !known.has(p))) {
        return fail(400, "The token set doesn't match the installed package: tokens can't be added, removed or renamed from designer mode.");
    }
    // Unchanged values are the package's own (aliases like {color.primary.orange}
    // included); every changed one must be one setToken would accept.
    const changes = diff(installed, tokens);
    if (!changes.length) return fail(400, "There are no changes to release.");
    const bad = changes.find((c) => !safeValue(c.to));
    if (bad) return fail(400, `${bad.path} has a value a stylesheet can't hold.`);
    return { ok: true, value: { notes, tokens, version, changes } };
}

/** The highest semver among the candidates, or null. */
function highest(...vs: (string | undefined)[]): string | null {
    const ok = vs.filter((v): v is string => typeof v === "string" && !!parseSemver(v));
    return ok.length ? ok.reduce((a, b) => (compareSemver(a, b) >= 0 ? a : b)) : null;
}

/**
 * Apply the designer's changes to the tokens repo's current tokens.json, so
 * anything released there since the site's install is kept. A token that
 * moved there since (its value is no longer the designer's `from`) is a
 * conflict, not an overwrite. The version must be above the repo's.
 */
export function planRelease(input: ReleaseInput, repoTokens: TokenSource, repoVersion: string, requestedBy?: Requester): Result<{ tokens: TokenSource; changes: Change[] }> {
    if (compareSemver(input.version, repoVersion) <= 0) {
        return fail(409, `v${input.version} isn't newer than clayspace-tokens' current v${repoVersion}. Sync the site to v${repoVersion} first, then release a higher version.`);
    }
    const edited = clone(repoTokens);
    const current = new Map(leaves(repoTokens).map(([p, t]) => [p, t.value]));
    const moved: string[] = [];
    for (const c of input.changes) {
        const now = current.get(c.path);
        if (now === c.to) continue;
        if (now !== c.from) { moved.push(c.path); continue; }
        if (!setToken(edited, c.path, c.to)) return fail(400, `${c.path} couldn't be set.`);
    }
    if (moved.length) {
        return fail(409, `clayspace-tokens has changed ${moved.join(", ")} since this site's version. Sync the site to v${repoVersion} first, then redo the edit.`);
    }
    const changes = diff(repoTokens, edited);
    if (!changes.length) return fail(409, `clayspace-tokens v${repoVersion} already has these values.`);
    const tokens = withRelease(repoTokens, edited, input.version, repoVersion, input.notes);
    if (requestedBy) {
        tokens.meta.release!.requestedBy = requestedBy.username;
        if (requestedBy.github) tokens.meta.release!.requestedByGithub = requestedBy.github;
    }
    return { ok: true, value: { tokens, changes } };
}

/* ---- serialisation ------------------------------------------------------ */

const toBase64 = (s: string) => {
    const bytes = new TextEncoder().encode(s);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
};
const fromBase64 = (b: string) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

/** JSON the way the repo writes it: 2 spaces, a final newline, and \u escapes if the original used them. */
export function serialise(value: unknown, original = ""): string {
    const out = JSON.stringify(value, null, 2) + "\n";
    return /\\u[0-9a-f]{4}/i.test(original) ? out.replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`) : out;
}

/** package.json with only its version field changed, so the PR diff is one line. */
export function bumpPackageVersion(raw: string, version: string): string {
    return raw.replace(/("version"\s*:\s*")[^"]*(")/, `$1${version}$2`);
}

/** No backticks inside a markdown code span. */
const code = (s: string) => `\`${s.replace(/`/g, "'")}\``;

/** "Requested by" as the PR and commit show it. The shared login says it isn't a person. */
export const requestedByLine = (r: Requester) =>
    `Requested by: ${code(r.username)}${r.github ? ` (GitHub ${code(r.github)})` : ""}${r.named ? "" : " (the shared admin login, not a named person)"}`;

export function prBody(version: string, previous: string, notes: string, changes: Change[], requestedBy?: Requester): string {
    return [
        `## Release v${version} — awaiting approval`,
        "",
        `From v${previous}. Opened from designer mode on the website (\`/admin/design/\`).`,
        ...(requestedBy ? ["", requestedByLine(requestedBy)] : []),
        "",
        "### Notes",
        "",
        notes.split(/\r?\n/).map((l) => `> ${l}`).join("\n"),
        "",
        "### Changes",
        "",
        ...changes.map((c) => `- ${code(c.path)}: ${code(c.from)} → ${code(c.to)}`),
        "",
        "### Before merging — README, \"Releasing design changes from Admin\"",
        "",
        `- [ ] Approved by someone other than the person who made the change${requestedBy?.github ? ` (${code(requestedBy.github)})` : ""}, after checking the preview — the \`release-approval\` check enforces this`,
        "- [ ] `dist/` rebuilt (`npm run build`, `npm run check` passes): in a follow-up PR to the default branch after this merges, or committed here by a member of `release-pushers` — whose approval then no longer counts",
        `- [ ] After merging: set \`meta.release.status\` to \`"approved"\` and tag \`v${version}\``,
        `- [ ] Then on the website: \`npm run tokens:sync -- v${version}\` in a PR quoting these notes`,
        "",
    ].join("\n");
}

/* ---- GitHub ------------------------------------------------------------- */

type Fetch = typeof fetch;
type Gh = { status: number; data: Record<string, unknown> | Record<string, unknown>[] | null };

export type OpenResult = { status: number; body: { url?: string; branch?: string; version?: string; error?: string } };

/**
 * Create the branch, commit, open the PR. `fetchImpl` is injectable for tests.
 * Every GitHub failure becomes a plain message; the token never appears in one.
 */
export async function openReleasePr(input: ReleaseInput, opts: { token: string; repo: string; requestedBy?: Requester; fetchImpl?: Fetch }): Promise<OpenResult> {
    const { token, repo, requestedBy } = opts;
    const f = opts.fetchImpl ?? fetch;
    const gh = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Gh> => {
        const res = await f(`${API}/repos/${repo}${path}`, {
            method: init.method ?? "GET",
            headers: {
                accept: "application/vnd.github+json",
                authorization: `Bearer ${token}`,
                "x-github-api-version": "2022-11-28",
                "user-agent": "clayspace-designer-mode",
                ...(init.body ? { "content-type": "application/json" } : {}),
            },
            body: init.body ? JSON.stringify(init.body) : undefined,
            cache: "no-store",
        });
        return { status: res.status, data: await res.json().catch(() => null) };
    };
    const err = (status: number, error: string): OpenResult => ({ status, body: { error } });
    const denied = (s: number) => s === 401 || s === 403 || s === 404;
    const access = `GitHub refused access to ${repo}. GITHUB_TOKEN needs Contents and Pull requests read/write on it.`;
    const obj = (d: Gh["data"]) => (isObj(d) ? d : {});

    try {
        const meta = await gh("");
        if (meta.status !== 200) return err(502, denied(meta.status) ? access : `GitHub failed (${meta.status}) reading ${repo}.`);
        const base = String(obj(meta.data).default_branch || "main");

        const ref = await gh(`/git/ref/heads/${encodeURIComponent(base)}`);
        const sha = obj(obj(ref.data).object as Gh["data"]).sha;
        if (ref.status !== 200 || typeof sha !== "string") return err(502, `GitHub failed (${ref.status}) reading ${repo}@${base}.`);

        const tj = await gh(`/contents/tokens.json?ref=${encodeURIComponent(base)}`);
        const tjData = obj(tj.data);
        if (tj.status !== 200 || typeof tjData.content !== "string") return err(502, `Couldn't read tokens.json from ${repo}@${base} (${tj.status}).`);
        const tokensRaw = fromBase64(tjData.content);
        let repoTokens: TokenSource;
        try {
            repoTokens = JSON.parse(tokensRaw);
        } catch {
            return err(502, `tokens.json on ${repo}@${base} isn't valid JSON.`);
        }

        const pj = await gh(`/contents/package.json?ref=${encodeURIComponent(base)}`);
        const pjData = obj(pj.data);
        const pkgRaw = pj.status === 200 && typeof pjData.content === "string" ? fromBase64(pjData.content) : null;
        let pkgVersion: string | undefined;
        try {
            pkgVersion = pkgRaw ? JSON.parse(pkgRaw).version : undefined;
        } catch { /* a broken package.json is reported by the repo's own CI */ }
        const repoVersion = highest(pkgVersion, repoTokens.meta?.version) ?? "0.0.0";

        const plan = planRelease(input, repoTokens, repoVersion, requestedBy);
        if (!plan.ok) return err(plan.status, plan.error);

        const branch = `release/v${input.version}`;
        const made = await gh("/git/refs", { method: "POST", body: { ref: `refs/heads/${branch}`, sha } });
        if (made.status === 422) {
            const owner = repo.split("/")[0];
            const open = await gh(`/pulls?state=open&head=${encodeURIComponent(`${owner}:${branch}`)}`);
            const pr = Array.isArray(open.data) ? open.data[0] : undefined;
            if (pr && typeof pr.html_url === "string") return { status: 409, body: { error: `v${input.version} already has an open release PR.`, url: pr.html_url, branch, version: input.version } };
            return err(409, `${branch} already exists on ${repo} with no open PR. Delete the branch there or release a higher version.`);
        }
        if (made.status !== 201) return err(502, denied(made.status) ? access : `GitHub failed (${made.status}) creating ${branch}.`);

        const title = `Release v${input.version}: ${input.notes.split(/\r?\n/)[0].slice(0, 72)}`;
        const put = await gh("/contents/tokens.json", {
            method: "PUT",
            body: {
                message: `${title}\n\nAwaiting approval. Opened from designer mode.${requestedBy ? `\n${requestedByLine(requestedBy).replace(/`/g, "")}` : ""}\n\n${plan.value.changes.map((c) => `${c.path}: ${c.from} -> ${c.to}`).join("\n")}`,
                content: toBase64(serialise(plan.value.tokens, tokensRaw)),
                sha: tjData.sha,
                branch,
            },
        });
        if (put.status !== 200 && put.status !== 201) return err(502, denied(put.status) ? access : `GitHub failed (${put.status}) committing tokens.json to ${branch}.`);

        if (pkgRaw && pkgVersion !== undefined) {
            const bumped = await gh("/contents/package.json", {
                method: "PUT",
                body: { message: `Version ${input.version}`, content: toBase64(bumpPackageVersion(pkgRaw, input.version)), sha: pjData.sha, branch },
            });
            if (bumped.status !== 200 && bumped.status !== 201) return err(502, `GitHub failed (${bumped.status}) committing package.json to ${branch}.`);
        }

        const pr = await gh("/pulls", {
            method: "POST",
            body: { title, head: branch, base, body: prBody(input.version, repoVersion, input.notes, plan.value.changes, requestedBy), maintainer_can_modify: true },
        });
        const url = obj(pr.data).html_url;
        if (pr.status !== 201 || typeof url !== "string") return err(502, `${branch} is on ${repo}, but GitHub failed (${pr.status}) opening the PR. Open it there by hand.`);
        return { status: 201, body: { url, branch, version: input.version } };
    } catch {
        return err(502, "Couldn't reach GitHub.");
    }
}

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * POST /admin/design/release/ — the proxy has already checked the session and
 * origin, and passes who it belongs to. No requester, no PR.
 */
export async function designRelease(req: Request, env: Record<string, string | undefined> = process.env, fetchImpl?: Fetch, requestedBy?: Requester | null): Promise<Response> {
    if (!requestedBy?.username) return json({ error: "Your session ended. Sign in again." }, 401);
    // Two-person rule: the PR must name a person and their GitHub login, or
    // nothing can check that the approver is someone else.
    if (!requestedBy.named) return json({ error: "The shared admin login can't open release PRs: it names no one, so no one can check the approver is someone else. Sign in with a named account, or use the download." }, 403);
    if (!requestedBy.perms?.includes("release")) return json({ error: `${requestedBy.username} can't open release PRs. Ask someone with the release permission, or use the download.` }, 403);
    if (!requestedBy.github) return json({ error: `${requestedBy.username} has no GitHub login on record (add ;github=<login> to their ADMIN_USERS entry). Without it the tokens repo can't tell the approver from the requester.` }, 403);
    const token = (env.GITHUB_TOKEN ?? "").trim();
    if (!token) return json({ error: "Release PRs aren't set up on this host (GITHUB_TOKEN is unset). Download the file and open the PR by hand.", fallback: "download" }, 503);
    const repo = (env.TOKENS_REPO || DEFAULT_TOKENS_REPO).trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return json({ error: "TOKENS_REPO must look like owner/repo." }, 500);

    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ error: "That request is too large." }, 413);
    const text = await req.text().catch(() => "");
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return json({ error: "That request is too large." }, 413);
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        return json({ error: "Bad request." }, 400);
    }

    const input = validateRelease(raw);
    if (!input.ok) return json({ error: input.error }, input.status);
    const out = await openReleasePr(input.value, { token, repo, requestedBy, fetchImpl });
    return json(out.body, out.status);
}
