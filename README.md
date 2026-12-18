# Clay Space — website

Marketing and commerce site for **Clay Space**, a community ceramic center at
275 Calyer Street, Greenpoint, Brooklyn. Classes, workshops, camps, studio
memberships, outside firing, a shop and a café.

Next.js 16 · React 19 · TypeScript · Sass · **static export**.

| | |
|---|---|
| **Code** | [github.com/Clay-Space-Bk/clayspace-website](https://github.com/Clay-Space-Bk/clayspace-website) |
| **Hosting** | [Vercel — clayspace-website](https://vercel.com/cmanguns-projects/clayspace-website) · preview at [clayspace-website.vercel.app](https://clayspace-website.vercel.app) (behind the admin gate). *Temporary: moving to Google Cloud (GCP).* |

---

## Quickstart

```bash
npm install
npm run dev
```

Open **http://localhost:3007**. That's it — no database, no API keys, no
`.env` file. Every page renders from data committed to this repo.

| | |
|---|---|
| **Node** | 22 or newer (CI runs 22) |
| **Port** | 3007. `:3000` is reserved for Studio ONE, the admin app |
| **Env vars** | None required. One optional: `PAGES_BASE_PATH` (see [docs/DEPLOYING.md](docs/DEPLOYING.md)) |

```bash
npm run build      # static export into out/
npm start          # serve out/ on :3008 — `next start` will not work, see below
npm run typecheck  # tsc --noEmit
npm run lint
```

> **Stop the dev server before you build.** `next dev` and `next build` share
> `.next/`, and running both corrupts it. This has cost real time — see
> [Traps](docs/DEVELOPING.md#traps-that-have-already-cost-time).

---

## The one thing to know first

**This site is a static export.** `next.config.ts` sets `output: "export"`, so
the whole site compiles to plain HTML in `out/` and is served from a bucket or
GitHub Pages with no Node process behind it.

That buys simple, cheap hosting. It costs you four Next features, and adding any
of them **fails the build**:

- no dynamic route segments (`[slug]`) without `generateStaticParams`
- no route handlers (`app/**/route.ts`)
- no server actions
- no `next/headers`, `cookies()` or `draftMode()`

If you need any of those, that is a deliberate architecture change, not a
convenience — read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.

**Nothing on the site transacts.** Every form shows a confirmation and posts
nowhere. That is the launch gate, not a bug you found. The backend is Studio
ONE, a separate app; see [docs/WBS.md](docs/WBS.md) §6.

---

## Where things live

| Path | What's there |
|---|---|
| `src/app/` | Routes — one directory per URL. Parenthesised groups (`(shops)`, `(contacts)`) organise files without appearing in the URL |
| `src/app/layout.tsx` | Root layout, site metadata, site-wide JSON-LD |
| `src/app/clayspace-brand.scss` | **Brand layer** — `@font-face`, the `.cs-brand` scope, and the `--tp-*` re-pointing. The palette itself comes from `@clayspace/tokens` |
| `src/app/globals.scss` | Global styles, and branded components that render outside `.cs-brand` |
| `src/app/robots.ts` · `sitemap.ts` | Generate `/robots.txt` and `/sitemap.xml` |
| `src/components/clayspace/` | Every Clay Space component. Start here |
| `src/components/pages/ClaySpaceHome.tsx` | The composition rendered at `/` |
| `src/lib/structured-data.ts` | The business as schema.org data |
| `src/data/` | Content arrays — products, journal, workshops, testimonials |
| `src/layouts/` | Header and footer |
| `src/provider/AppProvider.tsx` | Cart state |
| `public/assets/scss/` | The Sass layer everything else builds on |
| `public/assets/img/clayspace/` | Clay Space photography and illustration |
| `public/assets/fonts/` | Apfel Grotezk, 4 weights, SIL OFL |

41 routes, every one of them a Clay Space page. Everything under `src/` is
reachable from a route — there is no dead code to ignore.

---

## Documentation

| Read this | When |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the site is put together, and the static-export contract |
| [docs/DEVELOPING.md](docs/DEVELOPING.md) | **Recipes** — add a page, add a section, style it, and the traps that bite |
| [docs/DEPLOYING.md](docs/DEPLOYING.md) | Building, the two deploy targets, CI |
| [docs/SITEMAP.md](docs/SITEMAP.md) | Every route, its title, and the navigation hierarchy |
| [docs/WBS.md](docs/WBS.md) | Work breakdown — what is done, what is left, and the dependency order to launch |
| [STYLE-GUIDE.md](STYLE-GUIDE.md) | Brand tokens and component patterns. Renders live at `/style-guide` |
| [ATTRIBUTION.md](ATTRIBUTION.md) | Font licences — all resolved, nothing bundled is unlicensed |
| [LICENSE](LICENSE) | Proprietary. Shared for Clay Space work only, not open source |
| [CLAUDE.md](CLAUDE.md) | The same ground, condensed for coding agents |

---

## Brand, in one table

Full detail in [STYLE-GUIDE.md](STYLE-GUIDE.md); these are the ones people get
wrong.

| Rule | Value |
|---|---|
| Orange | `#EE552B` — **not** `#F95C20`, which litters older references |
| Ink, dark grounds | `#5D1509` oxblood |
| Ground | `#FAF1E0` cream |
| Nav rail | taupe `#6B5D54`, `min(100vw, 460px)` |
| Typeface | Apfel Grotezk — 400 / 500 / 700. There is no 600 cut |
| Cards | 18px radius; interactive elements square |
| Organic blobs | brand marks only — the logo and the hero CTA |

Prefer `var(--cs-*)` over a hex value. The palette is defined once, in
[`@clayspace/tokens`](https://github.com/Clay-Space-Bk/clayspace-tokens) —
shared with the admin app, so a colour change lands in both. Edit `tokens.json`
there and rebuild; adding a `--cs-*` to this repo is how the two drifted apart
before.

---

## Releasing design changes from Admin — policy

Designer mode (`/admin/design/`) edits a **preview only**. Nothing changed
there — by hand or by the Claude / Codex agent — reaches the live site until it
has been versioned, written up and approved. No exceptions for "small" changes.

1. **Version up.** Every release gets a new `@clayspace/tokens` version. The
   version button stamps the next patch (`0.4.0` → `0.4.1`) — right for value
   changes. Adding or removing a token is a minor bump; renaming one is a major
   bump: edit `meta.version` before opening the PR.
2. **Notes on the changes.** The release PR and the download are both refused
   until the designer writes release notes: *what* changed and *why*. They
   land in `meta.release` with the generated `token: from → to` list, the date
   and `"status": "awaiting approval"`.
3. **Approval in clayspace-tokens.** **Open release PR** in the release panel
   does this step's paperwork: it creates `release/vX.Y.Z` from the tokens
   repo's default branch, commits `tokens.json` and the `package.json`
   version, and opens a PR carrying the notes, the change list and **who
   requested it** — the signed-in account and its GitHub login, taken from
   the session and `ADMIN_USERS`, also stored as `meta.release.requestedBy`
   and `meta.release.requestedByGithub`. Only an account with the `release`
   permission and a `github=` login can use it (see "Admin accounts"). It refuses
   a version not above the repo's, and a token that has moved in the repo
   since the site's install. It never merges, approves or tags. Without
   `GITHUB_TOKEN` on the host, download the file and open the PR by hand,
   pasting the notes. `dist/` is rebuilt in a follow-up PR after the release
   merges — release branches accept pushes from the release bot only — or
   committed on the branch by a member of `release-pushers`, whose approval
   then doesn't count (the PR's checklist says so).
   A second person — the studio owner or their named reviewer, never the
   person who made the change — approves it after checking the preview.
   "Requested by" says who asked; it is not an approval, and the requester
   never approves their own PR — once clayspace-tokens has the
   `release-approval` check required (`documents/admin-control/tokens-repo/`),
   GitHub enforces this: the check fails until someone other than
   `requestedByGithub` approves the latest commit. A hand-opened PR from the
   download counts its author as the requester. Only
   then merge, set `meta.release.status` to `"approved"`, and tag `vX.Y.Z`.
4. **Approval here.** Run `npm run tokens:sync -- vX.Y.Z` on a branch and open
   a PR to this repo quoting the same notes. It needs the same approval before
   merging, because **merging to `main` deploys production on Vercel**.

Never push token changes straight to `main` in either repo, and never approve
your own release. In clayspace-tokens the `release-approval` check enforces
it once Chris installs it and makes it required
(`documents/admin-control/tokens-repo/README.md`; the tokens repo's plan must
allow rulesets). Until then, and for this repo's sync PR, this policy is the control.

---

## Admin accounts

`/admin-login/` takes **named accounts** from `ADMIN_USERS` in Vercel, so every
sign-in and every release PR is tied to a person. Today there are four:
`dev-engineer`, `operations-manager`, `product-owner`, `super-admin`.

**Permissions and GitHub logins.** Each entry may add attributes after the
hash, separated by `;` (a character a hash never contains):

```
username:scrypt$…                                        designer mode only
username:scrypt$…;github=<login>;perms=design+release    explicit
```

| Permission | Allows |
|---|---|
| `design` | designer mode (`/admin/design/`) and its agent |
| `release` | **Open release PR** (`POST /admin/design/release/`) — also needs `github=` |

`perms=` is `+`-joined (a `,` would start a new entry). **No `perms=` means
`design` only**, except `super-admin`, which keeps both so an `ADMIN_USERS` set
before permissions existed still has one account that can release. `github=`
is the person's GitHub login: it goes into the release PR as
`meta.release.requestedByGithub`, and clayspace-tokens' `release-approval`
check refuses that login's approval. A login can belong to only one account.
The proxy checks permissions on every request (403 without them), so changing
an entry takes effect on the next request. The shared login gets `design`
only: it names no person, so it can never open a release PR. Anything
malformed — an unknown key or permission, a repeated one, a bad login — fails
closed like a bad hash.

**Migrating the existing four** (the hash part of each line stays exactly as
it is; only the suffix is new):

```
dev-engineer:scrypt$…;github=<their-login>
operations-manager:scrypt$…;github=<their-login>
product-owner:scrypt$…;github=<their-login>;perms=design+release
super-admin:scrypt$…;github=<chris-login>;perms=design+release
```

Give `release` to whoever should *ask* for releases; anyone who should
*approve* them needs to be a reviewer on clayspace-tokens instead (see
`documents/admin-control/tokens-repo/README.md`). Until an entry gets
`github=`, that person can still design and download, not open release PRs.
(Requested as "operations-manger" and "super0admin"; read as typos. A username
is whatever its `ADMIN_USERS` entry says, so renaming one is a new entry and a
redeploy.)

- **Add someone:** `npm run admin:hash-password -- <username>` asks for the
  password twice (at least 14 characters, never echoed, never an argument) and
  prints `username:scrypt$…`. Add that line to `ADMIN_USERS` in Vercel and
  redeploy. Only the hash leaves the machine.
- **Remove someone:** delete their line and redeploy. Their session stops
  working on the next request. A new hash for someone (a password change)
  signs them out the same way.
- **Sign everyone out:** change `ADMIN_SESSION_SECRET`.
- **Fails closed:** with `ADMIN_USERS` set but malformed, or without a
  32-character `ADMIN_SESSION_SECRET`, nobody can sign in and the logs carry
  one `[admin-gate]` line saying which setting is wrong (never its value).
- **No lockout.** Vercel gives the proxy no storage to count attempts, so a
  failed sign-in just answers no sooner than about a second, the same for
  unknown usernames. Long random passwords are the real control. Each failed
  named sign-in logs `[admin-gate] failed sign-in for <username> … (N for
  <username>, failure M on this instance)` — the username only if it is a
  listed account, never the password; counters reset on a cold start. If
  guessing shows up there, put Vercel's firewall rate limit on
  `POST /admin-login/`.
- **Only this site's form can sign in.** `POST /admin-login/` with another
  site's `Origin` or a cross-site `Sec-Fetch-Site` gets 403, and `next=` only
  ever returns to a path on this site.
- **Before `ADMIN_USERS` is set**, the old shared login (`ADMIN_PASSWORD`,
  `ADMIN_USERNAME`) still signs in and can use designer mode and the
  download, but **cannot open release PRs** (it names no one, so nobody could
  check the approver is someone else). Once named accounts work, remove
  `ADMIN_PASSWORD`.

These are the website's own sign-in settings, not Studio ONE credentials:
nothing here reaches Studio ONE's database.

---

## Known placeholders

These are deliberate and tracked. Don't "fix" them without the real asset.

- **Phone number** reads `XXX-XXX-XXXX` on `/contact`, pending a studio line. It
  is deliberately absent from the structured data — that is machine-read, and a
  fake number there is worse than none.
- **Café photography** is one brand placeholder standing in until the café is
  shot. The menu copy is real.
- **The home page video** carries a placeholder YouTube id.

---

## Related systems

- **Studio ONE** (`clayspace-admin`) — the studio's admin app and system of
  record: 44 Postgres tables covering members, sessions, enrollments,
  memberships, support tickets, firings, waivers and a general ledger. It runs
  locally on `:3000`.
- This website will call Studio ONE over a **narrow HTTPS API**. It never
  receives database credentials or auth secrets, and it never deploys alongside
  it. Keep that boundary.
- **Studio ONE's member login is not yet real authentication** — it issues a
  30-day session on an email address alone. That has to be fixed before this
  site can call it. See
  [WBS §6.1](docs/WBS.md#61--real-member-authentication--do-this-first).
