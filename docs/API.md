# API & MCP

Every interface the website exposes or calls. The site is a static export, so
it has **no API of its own in production** except what `src/proxy.ts` answers
while the pre-launch gate is in place.

---

## Design agent — `POST /admin/design/agent/`

Designer mode's prompt bar. Answered by `src/proxy.ts`, implemented in
`src/lib/design/agent.ts`.

| | |
| --- | --- |
| **Who** | A signed-in admin only (gate cookie), same origin only |
| **Where** | Vercel and `next dev`. Not in a static export |
| **Model** | Claude Opus 5.5 through the Anthropic SDK, structured JSON output, server-side fallback on a refusal |
| **Needs** | `ANTHROPIC_API_KEY` in the host's environment, never `NEXT_PUBLIC_` |

Request:

```json
{ "prompt": "make the orange warmer", "tokens": { "…": "the working tokens.json" }, "history": [{ "role": "user", "content": "…" }] }
```

Response:

```json
{ "reply": "Warmed the orange slightly.", "changes": [{ "token": "color.primary.orange", "value": "#F04A1E" }], "dropped": 0 }
```

`changes` only ever names existing token paths with stylesheet-safe values;
anything else is dropped and counted. The agent changes nothing itself — the
browser applies the edits as a preview, and **the version button** downloads
`tokens.json` (with the next patch version) to release through
clayspace-tokens: replace `tokens.json` there, tag, then
`npm run tokens:sync -- <tag>` here.

Errors come back as `{ "error": "…" }` with 400 (bad request), 401 (not
signed in), 429 (rate limited), 502 (the model failed) or 503 (no key).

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
