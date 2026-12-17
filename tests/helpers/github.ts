import { PACKAGE_SOURCE, clone, type TokenSource } from "../../src/lib/design/tokens";

/* A stand-in for the GitHub REST API calls src/lib/design/release.ts makes,
   recording each call. Shared by the release and gate tests; never touches
   the network. */

export const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
export const unb64 = (s: string) => Buffer.from(s, "base64").toString("utf8");
export type Call = { method: string; url: string; body: Record<string, unknown> | null; auth: string | null };

export function fakeGitHub(opts: { repoTokens?: TokenSource; pkgVersion?: string; refExists?: boolean; openPr?: boolean; status?: Record<string, number> } = {}) {
    const calls: Call[] = [];
    const tokensRaw = JSON.stringify(opts.repoTokens ?? { ...clone(PACKAGE_SOURCE), meta: { ...PACKAGE_SOURCE.meta, version: "0.1.0" } }, null, 2) + "\n";
    const pkgRaw = `{\n  "name": "@clayspace/tokens",\n  "version": "${opts.pkgVersion ?? "0.4.0"}",\n  "description": "x \\u2014 y"\n}\n`;
    const fetchImpl = (async (url: string, init: RequestInit) => {
        const method = init.method ?? "GET";
        const headers = init.headers as Record<string, string>;
        calls.push({ method, url, body: init.body ? JSON.parse(String(init.body)) : null, auth: headers.authorization ?? null });
        const path = url.replace("https://api.github.com/repos/Clay-Space-Bk/clayspace-tokens", "");
        const key = `${method} ${path.split("?")[0]}`;
        const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status: opts.status?.[key] ?? status });
        switch (key) {
            case "GET ": return reply(200, { default_branch: "main" });
            case "GET /git/ref/heads/main": return reply(200, { object: { sha: "basesha" } });
            case "GET /contents/tokens.json": return reply(200, { content: b64(tokensRaw), sha: "tokblob" });
            case "GET /contents/package.json": return reply(200, { content: b64(pkgRaw), sha: "pkgblob" });
            case "POST /git/refs": return reply(opts.refExists ? 422 : 201, {});
            case "GET /pulls": return reply(200, opts.openPr ? [{ html_url: "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/7" }] : []);
            case "PUT /contents/tokens.json": return reply(201, {});
            case "PUT /contents/package.json": return reply(201, {});
            case "POST /pulls": return reply(201, { html_url: "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/8" });
        }
        return reply(404, { message: "Not Found" });
    }) as unknown as typeof fetch;
    return { calls, fetchImpl };
}

