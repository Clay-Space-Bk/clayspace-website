# API & MCP

Every interface the website exposes or calls. The site is a static export, so
it has **no API of its own in production** except what `src/proxy.ts` answers
for a signed-in admin — the design agent and the release PR — and one static
file, `/content-snapshot.json`. Both stay gated
after launch (`SITE_PUBLIC=1` opens everything else), and neither exists in a
static export.

---

## Design agent — `POST /admin/design/agent/`

Designer mode's prompt bar. Answered by `src/proxy.ts`, implemented in
`src/lib/design/agent.ts`.

| | |
| --- | --- |
| **Who** | A signed-in admin with the `design` permission (gate cookie), same origin only; 403 without it. The proxy passes the username from the cookie; the agent logs it with the provider and key source per request — never prompts or keys |
| **Where** | Vercel and `next dev`. Not in a static export |
| **Agents** | `claude` (default): Claude Opus 5.5 through the Anthropic SDK, structured JSON output, server-side fallback on a refusal. `codex`: OpenAI's Responses API with a strict JSON schema, model `OPENAI_MODEL` (default `gpt-5.3-codex`) |
| **Keys** | The key typed into the prompt bar's **+** panel, sent as the `x-agent-key` header for that request only; otherwise `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` in the host's environment. Never `NEXT_PUBLIC_` |

The **+** panel toggles the agent and takes a key per agent. Typed keys live in
the tab's memory only — not localStorage — so a reload clears them, and the
server uses them for the one call without storing them.

Request:

```json
{ "prompt": "make the orange warmer", "provider": "claude", "tokens": { "…": "the working tokens.json" }, "history": [{ "role": "user", "content": "…" }] }
```

Response:

```json
{ "reply": "Warmed the orange slightly.", "changes": [{ "token": "color.primary.orange", "value": "#F04A1E" }], "dropped": 0, "provider": "claude" }
```

`changes` only ever names existing token paths with stylesheet-safe values;
anything else is dropped and counted. The agent changes nothing itself — the
browser applies the edits as a preview. **The version button** opens the
release panel: it lists the changes, requires written notes, and downloads
`tokens.json` with the next patch version and a `meta.release` block marked
`awaiting approval`. Going live needs an approved PR in clayspace-tokens, a
tag, and an approved `npm run tokens:sync -- <tag>` PR here — see the
README's release policy.

Errors come back as `{ "error": "…" }` with 400 (bad request), 401 (not
signed in), 429 (rate limited), 502 (the model failed or rejected the key) or
503 (no key typed and none on the host). A Codex 4xx carries OpenAI's own
message — "model not found" means `OPENAI_MODEL` needs the current name.

## Release PR — `POST /admin/design/release/`

The release panel's **Open release PR**. Answered by `src/proxy.ts`,
implemented in `src/lib/design/release.ts`.

| | |
| --- | --- |
| **Who** | A signed-in **named** account with the `release` permission and a `github=` login in `ADMIN_USERS`; same origin only, POST only. The requester is the cookie's account — never anything in the body. The shared login, a design-only account, or one without `github=` gets 403 before GitHub is called |
| **Where** | Vercel and `next dev`. Not in a static export |
| **Settings** | `GITHUB_TOKEN` (required; fine-grained, clayspace-tokens only, Contents + Pull requests read/write) and `TOKENS_REPO` (default `Clay-Space-Bk/clayspace-tokens`). Never `NEXT_PUBLIC_`; the token is never logged or returned |

Request — the working token set, the designer's notes and the next version:

```json
{ "notes": "Warmer orange for the spring campaign.", "version": "0.4.1", "tokens": { "…": "the working tokens.json" } }
```

Checked on the server before GitHub is called: body ≤ 256 KB; notes 10–2000
characters after trimming (the client's `NOTES_MIN`); `version` plain
`X.Y.Z`; the token set has exactly the installed package's token paths, string
values, at least one change, and every changed value passes `safeValue`.

Then, on `TOKENS_REPO`: read the default branch's `tokens.json` and
`package.json`; refuse (409) if `version` isn't above the repo's highest
version or a changed token has moved there since the site's install; create
`release/vX.Y.Z`; commit `tokens.json` — the repo's file with only the
designer's changes applied, `meta.version` set and `meta.release`
`awaiting approval` — and the `package.json` version; open a PR whose body
carries "Requested by: `<username>` (GitHub `<login>`)", the notes, the change
list and the approval checklist. Both are also in the commit message and in
`meta.release.requestedBy` / `meta.release.requestedByGithub`. Nothing is
merged, approved or tagged. In clayspace-tokens the required `release-approval`
check fails until someone other than `requestedByGithub` (and other than the
PR's author or a bot) approves the latest commit —
`documents/admin-control/tokens-repo/`.

Response `201`:

```json
{ "url": "https://github.com/Clay-Space-Bk/clayspace-tokens/pull/8", "branch": "release/v0.4.1", "version": "0.4.1" }
```

Errors are `{ "error": "…" }`: 400 (validation), 401 (not signed in), 403
(shared login, no `release` permission, or no GitHub login on record), 405
(wrong method or origin), 409 (version not newer, token moved, or the branch
exists — with `url` if its PR is open), 413 (too large), 502 (GitHub refused
or failed), 503 (`GITHUB_TOKEN` unset — `"fallback": "download"`; the panel
keeps the download).

## Who is signed in — `GET /admin/session/`

Answered by `src/proxy.ts` from the verified session cookie, for designer
mode's "Signed in as" line and what it offers.
`200 { "username": "dev-engineer", "named": true, "perms": ["design"], "github": null }`
(`named: false` and `perms: ["design"]` for the shared login), 401 signed out,
405 for anything but GET. Display only: no endpoint takes a username or a
permission from the browser; the proxy checks `perms` itself on every request.

## Which content is live — `GET /content-snapshot.json`

A static file the build writes (`src/app/content-snapshot.json/route.ts`,
`force-static`, prerendered to `out/content-snapshot.json`). Studio ONE's live
readback fetches it to show which published snapshot the site is serving.

```json
{ "snapshotId": "2027-spring-01", "publishedAt": "2027-01-04T17:02:11.000Z", "kind": "published" }
```

| Field | |
|---|---|
| `snapshotId` | the snapshot's id, or `"builtin"` when the build used the built-in content |
| `publishedAt` | the snapshot's `publishedAt`; `null` for built-in |
| `kind` | `"published"`, `"preview"` (the preview deploy only, `CONTENT_ALLOW_PREVIEW=1`) or `"builtin"` |

The **build's** outbound request for the snapshot is a plain GET of
`CONTENT_SNAPSHOT_URL?build=<ms>`. On the preview deploy the URL is Studio
ONE's private Blob store and the request carries
`Authorization: Bearer $CONTENT_SNAPSHOT_TOKEN` — to that origin only (a
redirect to another host goes without it), https only, never logged.
ARCHITECTURE §6, "The preview deploy".

Built-in content — no `CONTENT_SNAPSHOT_URL`, or `CONTENT_ALLOW_FALLBACK=1`
after a failure — is exactly
`{"snapshotId":"builtin","publishedAt":null,"kind":"builtin"}`. Studio ONE
treats `kind: "builtin"` (and its own `snapshotId: "builtin-fallback"`) as
"the site is not serving a snapshot". The same id and kind are on every page
as `<meta name="content-snapshot">` and `<meta name="content-snapshot-kind">`.

**Not gated.** It holds no secrets, so GET and HEAD of exactly
`/content-snapshot.json` pass the admin gate in both modes — before launch
too, when every other path needs the session (`ALWAYS_PUBLIC_FILES` in
`src/lib/gate.ts`). The match is on the exact normalised path:
`/content-snapshot.json/../admin/`, encoded variants and other methods are
not the exception (`tests/gate.test.ts`).

## Sawyer — API client and MCP server

Bookings live on Sawyer. `scripts/sawyer/` talks to its API from the server
side and is **never imported from `src/`**.

| | |
| --- | --- |
| `client.mjs` | Zero-dependency API client. `SAWYER_API_KEY` (required), `SAWYER_API_BASE`, `SAWYER_AUTH_HEADER` |
| `mcp-server.mjs` | MCP server over stdio for Claude or any MCP client, registered in `.mcp.json` |

The base URL and endpoint paths are **placeholders** until Sawyer's docs
confirm them — fix only the `ENDPOINTS` table in `client.mjs`.

MCP tools — read-only unless the server runs with `SAWYER_ALLOW_WRITES=1`:

| Tool | Does |
| --- | --- |
| `sawyer_links` | Public links the site uses: storefront, gift cards, widgets, booking pages. No key needed |
| `sawyer_status` | Whether the key is set, the base URL and the endpoint table |
| `sawyer_list_activities` | The studio's activities — classes, camps, workshops |
| `sawyer_list_schedules` | The studio's schedules |
| `sawyer_list_sessions` | Sessions for one schedule: dates, capacity, spots left |
| `sawyer_list_registrations` | Registrations — personal data, summarise |
| `sawyer_get_registration` | One registration by id |
| `sawyer_list_customers` | Customers — personal data |
| `sawyer_request` | Any Sawyer path; GET only unless writes are allowed |

Check it by hand:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node scripts/sawyer/mcp-server.mjs
```

## Outbound hand-offs from the browser

Public ids only, all in `src/lib/integrations/`. Each is off until its
variable is set — see `.env.example`.

| Integration | Settings |
| --- | --- |
| Form endpoints | `NEXT_PUBLIC_FORM_ENDPOINT`, `…_CONTACT`, `…_FIRING`, `…_COMMISSIONS`, `…_BUDDY_PASS`, `…_MATERIALS`, `…_ORDERS`, `…_MEMBERSHIP` |
| Membership application | `NEXT_PUBLIC_MEMBERSHIP_SUBMIT_URL`, `…_UPLOAD_URL`, `…_DRAFT_URL`, `…_CHECK_URL` |
| Checkout | `NEXT_PUBLIC_CHECKOUT_PROVIDER`, `NEXT_PUBLIC_SHOPIFY_DOMAIN`, `NEXT_PUBLIC_SHOPIFY_VARIANTS` |
| Portals | `NEXT_PUBLIC_MEMBER_PORTAL_URL`, `NEXT_PUBLIC_FIRING_PORTAL_URL` |
| Analytics | `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`, `NEXT_PUBLIC_GA` |
| Contact | `NEXT_PUBLIC_STUDIO_PHONE` |

## Studio ONE — planned

Studio ONE (the admin app) is the system of record. The site will call it over
a narrow HTTPS API, holding no credentials. Three things come first: real
member authentication, deploying Studio ONE, and origins/CORS. See
[WBS.md §6](WBS.md#6--studio-one-integration--the-launch-gate).
