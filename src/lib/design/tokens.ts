/* The token source as data, for the style guide and designer mode.

   `toVars` is the same flattening that @clayspace/tokens' build.mjs does:
   every colour, status colour, font and shape token becomes --cs-<name>, and
   the alpha table generates --cs-<name>-aNN from its base colour. Designer
   mode writes those onto <html> so an edit restyles every page at once,
   exactly as a release of the package would. Keep the two in step. */

import pkg from "@clayspace/tokens/json";

export type Token = { value: string; use?: string };
export type Group = Record<string, Token>;
/** A release candidate from designer mode. See README, "Releasing design changes from Admin". */
export type Release = {
    version: string;
    previous: string;
    date: string;
    status: "awaiting approval" | "approved";
    notes: string;
    changes: string[];
    /** Who opened the release PR from designer mode: the signed-in admin, from their session. */
    requestedBy?: string;
    /**
     * The requester's GitHub login, from their ADMIN_USERS entry. clayspace-tokens'
     * release-approval check refuses an approval from this login.
     */
    requestedByGithub?: string;
};
export type TokenSource = {
    meta: { name?: string; source: string; version?: string; release?: Release };
    color: Record<string, Group>;
    semantic: Group;
    semanticDark?: Group;
    alpha: Record<string, number[] | string>;
    font: Group;
    shape: Group;
};

export const PACKAGE_SOURCE = pkg as unknown as TokenSource;

export const clone = (s: TokenSource): TokenSource => JSON.parse(JSON.stringify(s));

/** Resolve a `{color.primary.orange}` alias against the source tree. */
export function deref(src: TokenSource, v: string): string {
    if (!v.startsWith("{")) return v;
    const t = v.slice(1, -1).split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], src) as Token | undefined;
    return t?.value ?? v;
}

/** Every editable token as `path -> Token`, e.g. `color.primary.orange`. */
export function leaves(src: TokenSource): [string, Token][] {
    const out: [string, Token][] = [];
    for (const [g, group] of Object.entries(src.color)) for (const [n, t] of Object.entries(group)) out.push([`color.${g}.${n}`, t]);
    for (const [n, t] of Object.entries(src.semantic)) out.push([`semantic.${n}`, t]);
    for (const [n, t] of Object.entries(src.font)) out.push([`font.${n}`, t]);
    for (const [n, t] of Object.entries(src.shape)) out.push([`shape.${n}`, t]);
    return out;
}

const hexToRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** The --cs-* custom properties the package would emit for this source. */
export function toVars(src: TokenSource): Record<string, string> {
    const vars: Record<string, string> = {};
    for (const [path, t] of leaves(src)) vars[`--cs-${path.split(".").pop()}`] = deref(src, t.value);
    for (const [name, alphas] of Object.entries(src.alpha)) {
        if (name.startsWith("_") || !Array.isArray(alphas)) continue;
        const base = vars[`--cs-${name}`];
        if (!base || !/^#[0-9a-f]{6}$/i.test(base)) continue;
        const [r, g, b] = hexToRgb(base);
        for (const a of alphas) vars[`--cs-${name}-a${String(a).replace("0.", "").padEnd(2, "0")}`] = `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return vars;
}

/** Only values a stylesheet could hold: no declarations, blocks, markup or URLs. */
export const safeValue = (v: string) => v.length <= 120 && !/[;{}<>\\]|url\(|expression\(/i.test(v);

/** Set `path` (one of `leaves`) to `value`. Returns false if the path isn't a token. */
export function setToken(src: TokenSource, path: string, value: string): boolean {
    const t = leaves(src).find(([p]) => p === path)?.[1];
    if (!t || !safeValue(value)) return false;
    t.value = value;
    return true;
}

/** Tokens whose value differs between two sources. */
export function diff(base: TokenSource, edited: TokenSource): { path: string; from: string; to: string }[] {
    const before = new Map(leaves(base).map(([p, t]) => [p, t.value]));
    return leaves(edited)
        .filter(([p, t]) => before.get(p) !== t.value)
        .map(([p, t]) => ({ path: p, from: before.get(p) ?? "", to: t.value }));
}

/** Release notes must say what changed and why: the designer can't download or open a PR with less. */
export const NOTES_MIN = 10;
export const NOTES_MAX = 2000;

/** `0.4.0` → `0.4.1`. */
export const nextPatch = (v: string) => v.replace(/(\d+)$/, (n) => String(Number(n) + 1));

/** `X.Y.Z` as numbers, or null if it isn't plain semver. */
export function parseSemver(v: string): [number, number, number] | null {
    const m = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.exec(v);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Negative if a < b, 0 if equal, positive if a > b. Both must be semver. */
export function compareSemver(a: string, b: string): number {
    const x = parseSemver(a), y = parseSemver(b);
    if (!x || !y) throw new Error("not semver");
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/**
 * A release candidate: `edited` stamped with `version` and a meta.release
 * block marked "awaiting approval", carrying the notes and the `path: from → to`
 * list against `base`. Used by the download and by the release PR alike.
 */
export function withRelease(base: TokenSource, edited: TokenSource, version: string, previous: string, notes: string, date = new Date()): TokenSource {
    const out = clone(edited);
    out.meta.version = version;
    out.meta.release = {
        version,
        previous,
        date: date.toISOString().slice(0, 10),
        status: "awaiting approval",
        notes,
        changes: diff(base, edited).map((c) => `${c.path}: ${c.from} → ${c.to}`),
    };
    return out;
}
