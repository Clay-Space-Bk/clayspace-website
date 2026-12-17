import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

/* --------------------------------------------------------------------------
   Who may sign in to the admin gate (src/proxy.ts), and their sessions.
   Server side only: node:crypto, read from the proxy, which runs on Node.

   Two modes, picked by the environment (never NEXT_PUBLIC_):

     ADMIN_USERS set    named accounts. One `username:hash` entry per person,
                        separated by commas or newlines; the hash comes from
                        `npm run admin:hash-password -- <username>`. An entry
                        may add `;github=<login>;perms=design+release` (see
                        parseUsers); without perms= it gets designer mode
                        only, except super-admin, which gets all. Sessions
                        are `v2.<username>.<exp>.<hmac>`, keyed on
                        ADMIN_SESSION_SECRET (required, ≥ 32 characters), and
                        name the person. The shared ADMIN_PASSWORD is refused.
     ADMIN_USERS unset  the shared login, exactly as before: ADMIN_USERNAME
                        (default "admin") + ADMIN_PASSWORD, and a session that
                        is an HMAC of `admin.<exp>` keyed on the password.
                        It may use designer mode but never open a release
                        PR: it names no person, so nobody could check that
                        the approver is someone else (SHARED_PERMS).

   Anything wrong with ADMIN_USERS or ADMIN_SESSION_SECRET locks the gate —
   nobody signs in — and logs one [admin-gate] line saying what, never a value.

   Permissions are read from ADMIN_USERS on every request, so changing them
   takes effect at once. Removing someone from ADMIN_USERS ends their session on their next request;
   changing their hash (a new password) does too. Changing
   ADMIN_SESSION_SECRET signs everyone out.
   -------------------------------------------------------------------------- */

/** Usernames: lowercase letters, digits and hyphens. No dots, so a v2 cookie splits cleanly. */
export const USERNAME_RE = /^[a-z0-9-]{2,40}$/;
export const PASSWORD_MIN = 14;
export const SECRET_MIN = 32;

/* ---- password hashes -------------------------------------------------------
   `scrypt$<N>$<r>$<p>$<salt>$<hash>`, salt and hash base64url. Self-describing,
   so the cost can rise later without breaking hashes already in Vercel. */

const COST = { N: 1 << 15, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

export type PasswordHash = { N: number; r: number; p: number; salt: Buffer; hash: Buffer };

const b64url = (b: Buffer) => b.toString("base64url");
const B64URL_RE = /^[A-Za-z0-9_-]+$/;

/** scrypt needs 128·N·r bytes; node's default cap is 32 MiB, so allow what the parameters need. */
function scrypt(password: string, h: Pick<PasswordHash, "N" | "r" | "p" | "salt">, length: number): Promise<Buffer> {
    return new Promise((resolve, reject) =>
        scryptCb(password.normalize("NFC"), h.salt, length, { N: h.N, r: h.r, p: h.p, maxmem: 256 * h.N * h.r + 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));
}

export async function hashPassword(password: string, cost: { N: number; r: number; p: number } = COST): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const hash = await scrypt(password, { ...cost, salt }, KEY_BYTES);
    return `scrypt$${cost.N}$${cost.r}$${cost.p}$${b64url(salt)}$${b64url(hash)}`;
}

/** Parse an encoded hash, or null. Costs are bounded so a bad entry can't stall the proxy. */
export function parseHash(encoded: string): PasswordHash | null {
    const m = /^scrypt\$(\d{1,8})\$(\d{1,3})\$(\d{1,3})\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/.exec(encoded);
    if (!m) return null;
    const [N, r, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (N < 1 << 14 || N > 1 << 20 || (N & (N - 1)) !== 0) return null;
    if (r < 1 || r > 32 || p < 1 || p > 16) return null;
    if (!B64URL_RE.test(m[4]) || !B64URL_RE.test(m[5])) return null;
    const salt = Buffer.from(m[4], "base64url");
    const hash = Buffer.from(m[5], "base64url");
    if (salt.length < 16 || hash.length < 32 || hash.length > 64) return null;
    return { N, r, p, salt, hash };
}

/** Constant-time check of `password` against a parsed hash. */
export async function verifyPassword(password: string, h: PasswordHash): Promise<boolean> {
    if (password.length > 1024) password = password.slice(0, 1024);
    const got = await scrypt(password, h, h.hash.length);
    return timingSafeEqual(got, h.hash);
}

/* ---- the user list ------------------------------------------------------- */

/**
 * What an account may do. Checked server side by the proxy, never in the browser.
 *   design   designer mode: /admin/design/ and its agent
 *   release  open a release PR in clayspace-tokens (POST /admin/design/release/)
 */
export const PERMS = ["design", "release"] as const;
export type Perm = (typeof PERMS)[number];

/**
 * Permissions for an entry with no `perms=`: designer mode only. The one
 * exception is `super-admin`, which keeps everything so a deployment whose
 * ADMIN_USERS predates permissions still has one account that can release.
 * An explicit `perms=` always wins, for super-admin too.
 */
export const DEFAULT_PERMS: readonly Perm[] = ["design"];
export const SUPER_ADMIN = "super-admin";

/** A GitHub login: 1–39 letters, digits or single hyphens, not starting or ending with one. */
export const GITHUB_LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** One named account. `perms` and `github` come from its ADMIN_USERS entry, never from a request. */
export type AdminUser = {
    username: string;
    password: PasswordHash;
    /** sha256 of the encoded hash: binds sessions to this password */
    fingerprint: string;
    perms: ReadonlySet<Perm>;
    /** Their GitHub login, lowercased. Required to open a release PR: the tokens repo's check reads it. */
    github?: string;
};

export type UserList = { ok: true; users: Map<string, AdminUser>; dummy: PasswordHash } | { ok: false; error: string };

/**
 * Parse ADMIN_USERS. Entries are separated by commas or newlines; blank
 * entries are ignored. Each entry is
 *
 *     username:scrypt$…                                    (designer mode only)
 *     username:scrypt$…;github=<login>;perms=design+release
 *
 * Attributes follow the hash after `;` — a character a hash never contains —
 * as `key=value`, each key at most once: `github` (a GitHub login) and
 * `perms` (`+`-separated, from PERMS; `+` because `,` separates entries).
 * Any bad entry fails the whole list — the error says which entry and why,
 * never its contents.
 */
export function parseUsers(raw: string): UserList {
    const entries = raw.split(/[,\r\n]+/).map((e) => e.trim()).filter(Boolean);
    if (!entries.length) return { ok: false, error: "ADMIN_USERS has no entries" };
    const users = new Map<string, AdminUser>();
    const githubs = new Map<string, string>();
    for (const [i, entry] of entries.entries()) {
        const at = entry.indexOf(":");
        const username = at > 0 ? entry.slice(0, at).trim() : "";
        const [encodedRaw, ...attrs] = at > 0 ? entry.slice(at + 1).split(";") : [""];
        const encoded = encodedRaw.trim();
        const where = `ADMIN_USERS entry ${i + 1}`;
        if (!USERNAME_RE.test(username)) return { ok: false, error: `${where}: the username must be 2–40 lowercase letters, digits or hyphens, followed by ':'` };
        const password = parseHash(encoded);
        if (!password) return { ok: false, error: `${where} (${username}): the hash isn't a scrypt$N$r$p$salt$hash value from npm run admin:hash-password` };
        if (users.has(username)) return { ok: false, error: `ADMIN_USERS lists ${username} twice` };

        let perms: Set<Perm> | null = null;
        let github: string | undefined;
        const seen = new Set<string>();
        for (const attr of attrs) {
            const eq = attr.indexOf("=");
            const key = eq > 0 ? attr.slice(0, eq).trim() : "";
            const value = eq > 0 ? attr.slice(eq + 1).trim() : "";
            if (key !== "github" && key !== "perms") return { ok: false, error: `${where} (${username}): after the hash, only ;github=<login> and ;perms=<list> are allowed` };
            if (seen.has(key)) return { ok: false, error: `${where} (${username}): ${key}= appears twice` };
            seen.add(key);
            if (key === "github") {
                if (!GITHUB_LOGIN_RE.test(value)) return { ok: false, error: `${where} (${username}): github= must be a GitHub login (letters, digits, single hyphens; at most 39)` };
                github = value.toLowerCase();
                const other = githubs.get(github);
                if (other) return { ok: false, error: `${where} (${username}): GitHub login already belongs to ${other}; each GitHub account maps to one admin account` };
                githubs.set(github, username);
            } else {
                const list = value.split("+").map((p) => p.trim());
                if (!value || list.some((p) => !(PERMS as readonly string[]).includes(p))) return { ok: false, error: `${where} (${username}): perms= must be one or more of ${PERMS.join(", ")}, joined with '+'` };
                if (new Set(list).size !== list.length) return { ok: false, error: `${where} (${username}): perms= lists a permission twice` };
                perms = new Set(list as Perm[]);
            }
        }
        perms ??= new Set(username === SUPER_ADMIN ? PERMS : DEFAULT_PERMS);
        users.set(username, { username, password, fingerprint: createHash("sha256").update(encoded).digest("base64url"), perms, ...(github ? { github } : {}) });
    }
    // An unknown username is checked against this, so it costs the same as a
    // known one with a wrong password. Same cost as the first listed account;
    // it can never match (see verifyLogin).
    const first = users.values().next().value!.password;
    const dummy = { N: first.N, r: first.r, p: first.p, salt: randomBytes(first.salt.length), hash: randomBytes(first.hash.length) };
    return { ok: true, users, dummy };
}

/** The shared login's permissions: designer mode, no release PRs. */
export const SHARED_PERMS: ReadonlySet<Perm> = new Set<Perm>(["design"]);

/* ---- configuration ------------------------------------------------------- */

export type GateConfig =
    | { mode: "users"; users: Map<string, AdminUser>; dummy: PasswordHash; secret: string }
    | { mode: "shared"; username: string; password: string }
    /** Nobody can sign in. `setup`: nothing configured yet; `invalid`: ADMIN_USERS or its secret is wrong. */
    | { mode: "locked"; reason: "setup" | "invalid" };

type Env = Record<string, string | undefined>;

let cached: { key: string; config: GateConfig } | null = null;
const logged = new Set<string>();

/** The gate's configuration from the environment. Parsed once per distinct value. */
export function gateConfig(env: Env = process.env): GateConfig {
    const rawUsers = (env.ADMIN_USERS ?? "").trim();
    const secret = env.ADMIN_SESSION_SECRET ?? "";
    const password = env.ADMIN_PASSWORD ?? "";
    const username = (env.ADMIN_USERNAME || "admin").toLowerCase();
    const key = JSON.stringify([rawUsers, secret, password, username]);
    if (cached?.key === key) return cached.config;

    let config: GateConfig;
    if (!rawUsers) {
        config = password ? { mode: "shared", username, password } : { mode: "locked", reason: "setup" };
    } else {
        const list = parseUsers(rawUsers);
        let problem = list.ok ? "" : list.error;
        if (list.ok && secret.length < SECRET_MIN) {
            problem = secret ? `ADMIN_SESSION_SECRET is shorter than ${SECRET_MIN} characters` : "ADMIN_SESSION_SECRET is unset";
        }
        if (problem || !list.ok) {
            if (!logged.has(problem)) {
                logged.add(problem);
                console.error(`[admin-gate] ${problem}. Nobody can sign in until it is fixed; ADMIN_PASSWORD is not used while ADMIN_USERS is set.`);
            }
            config = { mode: "locked", reason: "invalid" };
        } else {
            config = { mode: "users", users: list.users, dummy: list.dummy, secret };
        }
    }
    cached = { key, config };
    return config;
}

/* ---- sign-in -------------------------------------------------------------- */

/** Failed sign-ins answer no sooner than this. There is no lockout: see README, "Admin accounts". */
export const timing = { failDelayMs: 1000 };

/**
 * Check a named sign-in. An unknown or malformed username runs the same
 * scrypt against the dummy hash, so timing doesn't say who exists.
 * Returns the account, or null.
 */
export async function verifyLogin(config: Extract<GateConfig, { mode: "users" }>, username: string, password: string): Promise<AdminUser | null> {
    const name = username.trim().toLowerCase();
    const user = USERNAME_RE.test(name) ? config.users.get(name) : undefined;
    const ok = await verifyPassword(password, user?.password ?? config.dummy);
    return ok && user ? user : null;
}

/* ---- sessions ------------------------------------------------------------- */

const sign = (secret: string, message: string) => createHmac("sha256", secret).update(message).digest("base64url");

function sameString(a: string, b: string): boolean {
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
}

/** `v2.<username>.<exp>.<hmac>`; the HMAC also covers the account's password hash. */
export function issueSession(secret: string, user: AdminUser, exp: number): string {
    return `v2.${user.username}.${exp}.${sign(secret, `v2.${user.username}.${exp}.${user.fingerprint}`)}`;
}

/** The signed-in account for a v2 cookie, or null: unsigned, expired, a v1 cookie, or no longer listed. */
export function readSession(config: Extract<GateConfig, { mode: "users" }>, value: string | undefined, now = Date.now()): AdminUser | null {
    if (!value) return null;
    const parts = value.split(".");
    if (parts.length !== 4 || parts[0] !== "v2") return null;
    const [, username, expRaw, mac] = parts;
    if (!USERNAME_RE.test(username) || !/^\d{1,15}$/.test(expRaw) || Number(expRaw) < now) return null;
    const user = config.users.get(username);
    // Unlisted users still pay for an HMAC, so the answer's timing doesn't say who is listed.
    const expected = sign(config.secret, `v2.${username}.${expRaw}.${user?.fingerprint ?? ""}`);
    return sameString(mac, expected) && user ? user : null;
}

/* ---- failed sign-ins ------------------------------------------------------ */

/** Failed named sign-ins seen by this instance: in total and per listed account. Lost on a cold start. */
const failures = { total: 0, byUser: new Map<string, number>() };

/**
 * The [admin-gate] log line for a failed named sign-in, counting it. Names
 * the account only if it is listed — so a password typed into the username
 * box never reaches the logs — and never includes the password.
 */
export function failedSignInLine(config: Extract<GateConfig, { mode: "users" }>, username: string): string {
    const name = username.trim().toLowerCase();
    const listed = USERNAME_RE.test(name) && config.users.has(name);
    failures.total += 1;
    if (!listed) return `[admin-gate] failed sign-in: unknown username (failure ${failures.total} on this instance)`;
    const n = (failures.byUser.get(name) ?? 0) + 1;
    failures.byUser.set(name, n);
    return `[admin-gate] failed sign-in for ${name}: wrong password (${n} for ${name}, failure ${failures.total} on this instance)`;
}
