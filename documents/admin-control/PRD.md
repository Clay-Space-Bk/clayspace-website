# PRD — Admin control over the Clay Space website

| | |
|---|---|
| Owner | Chris Mangun (technical lead) |
| Approver | Janine Sopp (Clay Space) |
| Status | Phases 1–2 and Step 2 built on branches and draft PRs (website `admin-80`, Studio ONE PR #17); not merged. Independent score **73.5 / 100** (review 3, Dec 17, 2026; review 2 was 64). Review 3 defects fixed on the branches — see [EVAL §3](EVAL.md#3-results-so-far) |
| Targets | **72** (finish the original checklist), then **80** (new capability) |
| Repos | `Clay-Space-Bk/clayspace-website` (this repo), `cmangun/clayspace-studio-one` |
| Companion docs | [SPEC](SPEC.md) · [WBS](WBS.md) · [EVAL](EVAL.md) · [eval harness](eval/README.md) |

## 1. Problem

On Dec 16, 2026 the website's admin area scored about **20 / 100** for "control over
the site to make edits":

- Every word, class, event, team member and image lived in code. Changing a
  class listing meant a developer, a git commit and a deploy.
- The admin area could only preview design-token changes. Releasing one took
  a downloaded file and two pull requests across two repos.
- One shared admin password; no named people, no roles, no audit trail.
- No approval rule was enforced anywhere; the release policy was honour-system.

The studio changes classes and events every week. Staff who are not
developers (Janine, Olive, Gabrielle) need to make those edits themselves,
safely, with a record of who did what and a way back.

## 2. Users

| Who | Today | Needs |
|---|---|---|
| **Chris** (technical lead) | Edits everything in code | Stop being the bottleneck; own access and setup |
| **Janine** (owner, approver) | Asks Chris | Approve and publish; see what changed before it goes live |
| **Olive, Gabrielle** (programs) | Ask Chris | Edit classes, camps, events and copy as drafts |
| **Raphael** (designer) | Sends files | Adjust brand tokens; release through review |
| **Website accounts** `dev-engineer`, `operations-manager`, `product-owner`, `super-admin` | One shared password | Named sign-in to designer mode; releases record who asked |

Until the staff accounts exist, **Chris's own sign-in email holds every Studio ONE role**
(approver, editor, designer) and is the owner (`STUDIO_OWNER_EMAILS`).
See `studio-one-setup-cmangun.sql` (delivered separately; not committed).

## 3. Goals and measures

| Goal | Measure |
|---|---|
| Staff edit content without a developer | Classes, events, team, nav and page text editable in Studio ONE; reach the live site on publish |
| Nothing goes live unchecked | Drafts are separate from published; only approvers publish; contract validation blocks bad content |
| Every change is attributable and reversible | Named logins; audit row per write; version history with restore; failed publish rolls back |
| The live site never breaks from bad content | Snapshot validated at publish and at build; built-in content is the fallback |
| Design changes go through review | Release opens a PR; a second person approves; branch protection enforces it |
| Score | Independent review against the rubric in [EVAL](EVAL.md): **72**, then **80** |

## 4. Scope

### In scope (built, phase 1–2)

- Admin gate on `/admin/*` only after launch (`SITE_PUBLIC=1`).
- Four named website admin accounts; release PRs record the requester.
- Design-token releases open a PR in `clayspace-tokens` instead of a download.
- Studio ONE "Website" area: drafts, publish, versions, restore, audit, roles
  (editor / approver / designer), owner-managed access, image uploads with
  required alt text, nav reordering, publish diff and preview download.
- Staff accounts in Studio ONE: no self sign-up, scrypt passwords, lockout,
  deactivation cuts access.
- Published content snapshot (JSON, contract v1.1) uploaded to Vercel Blob; the
  website reads it at build time and falls back to built-in content.
- Import of today's site content into Studio ONE.

### In scope (next — see [WBS](WBS.md))

- Step 1 → 72: branch protection, rendered preview, two-person design
  releases, more editable text, fail-loud builds, live Blob test.
- Step 2 → 80: page sections (reorder/show/hide), scheduled publishing,
  SEO panel, draft-only writing help, optional two-person content publishing.

### Out of scope

- A free-form page builder. Layouts stay in code so the brand can't be broken
  from the admin.
- Bookings, payments, member data. Bookings stay in Sawyer; Studio ONE's member
  data never enters the website snapshot.
- Deploying Studio ONE. It stays local-only (its CLAUDE.md); the website never
  receives database credentials.
- Translations.

## 5. Requirements

Numbered so SPEC, WBS and EVAL can trace to them.

| ID | Requirement | Priority |
|---|---|---|
| R1 | Public site goes public at launch while `/admin/*` stays behind sign-in | Must |
| R2 | Website admin sign-in is per named account; shared password retired | Must |
| R3 | Design releases open a PR, record the requester, and need a second approver | Must |
| R4 | Classes, events, team, nav and page text are editable by staff as drafts | Must |
| R5 | Only approvers publish; editors can't; nobody grants themselves a role | Must |
| R6 | Every write is versioned and audited; any version can be restored | Must |
| R7 | Publish validates against the shared contract and blocks with item-level errors | Must |
| R8 | A failed publish leaves the live site on the previous content | Must |
| R9 | Images need visible alt text, and the alt text reaches visitors | Must |
| R10 | With no published content the site renders exactly as today | Must |
| R11 | Staff can see the real pages with their drafts before publishing | Should (Step 1) |
| R12 | A broken published file fails the build loudly instead of silently falling back | Should (Step 1) |
| R13 | `main` on every repo requires a reviewed PR and passing CI | Must (Step 1, Chris) |
| R14 | Page sections can be reordered, shown or hidden | Could (Step 2) |
| R15 | Items can be scheduled to publish at a time | Could (Step 2) |
| R16 | Per-page SEO title, description and sharing image | Could (Step 2) |
| R17 | Writing help that only ever saves drafts | Could (Step 2) |
| R18 | Optional rule: you can't publish your own edits | Could (Step 2) |

## 6. Decisions on record

| Date | Decision | By |
|---|---|---|
| Dec 16 | Content lives in Studio ONE's Postgres, not a separate CMS | Chris |
| Dec 16 | Agents work on branches and draft PRs only; humans merge | Chris |
| Dec 16 | Agents may set branch protection (blocked: no org admin access) | Chris |
| Dec 16 | Empty class / team / nav list falls back to built-in content (`EMPTY_MEANS_BUILTIN`) | Claude, pending Chris |
| Dec 17 | Four named website accounts: dev-engineer, operations-manager, product-owner, super-admin ("operations-manger", "super0admin" read as typos) | Chris |
| Dec 17 | All four Studio ONE roles use Chris's email for now | Chris |

## 7. Risks

| Risk | Mitigation |
|---|---|
| Approval rules are honour-system until branch protection is on | R13; Chris's first step |
| Release PRs are authored by the bot token, so a requester could self-approve | Step 1 item: map accounts to GitHub users, require a different approver |
| Studio ONE is local-only: scheduled publishing needs the machine on | Step 2 design publishes ahead; the site's daily rebuild reveals items |
| Publishing one class hides all built-in classes | Import today's content first (`npm run website:import`) |
| One person holds every role during setup, so no second check on content | Temporary; grant staff their roles from Website → Access |
| Website sign-in has no lockout (no storage on Vercel) | ~1 s delay per failure; add Vercel firewall rate limit on `POST /admin-login/` |

## 8. Release plan

1. Chris pushes the website branch and the Studio ONE PRs are reviewed and merged
   (stack: #9 → #10, #11 → `s1-integrated` → #12).
2. Chris runs migrations, `studio-one-setup-cmangun.sql`, sets passwords and env.
3. `npm run website:import` with `npm run content:fallback` output.
4. Create Vercel Blob store and deploy hook (P1); GitHub token (P2).
5. Website accounts: `ADMIN_USERS`, `ADMIN_SESSION_SECRET`; remove `ADMIN_PASSWORD`.
6. Branch protection on all repos.
7. First real publish; run the [eval](eval/README.md); launch with `SITE_PUBLIC=1`.
