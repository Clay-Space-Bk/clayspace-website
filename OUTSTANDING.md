# Clay Space website — launch punchlist

As of December 6, 2026. The site is built, deployed to Vercel from
`Clay-Space-Bk/clayspace-website` `main`, and behind the admin gate at
https://clayspace-website.vercel.app. Tick items off as they land.

**Owner key:** **Studio** = Demitri / Janine · **Dev** = whoever is building ·
**Both** = a studio decision, then a dev change.

---

## 1 · Decide first

- [ ] **Both** — Launch on Sawyer + email fallbacks, or wait for Studio ONE?
  `docs/WBS.md` treats the Studio ONE integration (member auth, deploy, API,
  payment) as the launch gate, but the site already works without it:
  bookings go to Sawyer, and forms and orders reach info@clayspacebk.com.
  **Recommended:** launch without it; add Studio ONE after.
- [ ] **Studio** — Who controls clayspacebk.com DNS (registrar / Squarespace
  login)? Needed for cutover.

## 2 · Blockers — must be done before go-live

### Content and facts (Studio)
- [ ] Address: Studio Map floor plan says **273** Calyer, the site says **275**. Squarespace's business settings also say 273. Confirm which, fix everywhere.
- [ ] Firing rate: intake says 3¢/cu in, Classes page says 7¢/cu in — pick one.
- [ ] Open-studio hours: Rules page says 10am–10pm Mon–Sat; elsewhere 10am–9:30pm.
- [ ] Membership pricing and tiers, incl. Annex 03 size (60″ assumed).
- [ ] Review the draft `/privacy` and `/terms`.
- [ ] Community Agreements content (intake and Rules page link to it).
- [ ] Centered in Equity page content.
- [ ] Phone number — or confirm launching without one (the row stays hidden).
- [ ] Member portal and firing portal URLs.
- [ ] Sawyer: confirm the kids private-lesson ids (which group size is which) and whether Clay Date books on Sawyer or via the form.

### Wiring (Dev, after the studio answers)
- [ ] Set `NEXT_PUBLIC_MEMBER_PORTAL_URL`, `NEXT_PUBLIC_FIRING_PORTAL_URL` (and `NEXT_PUBLIC_STUDIO_PHONE` + `telephone` in `structured-data.ts` if there is a number) in Vercel.
- [ ] Forms: pick a form endpoint (Formspree, Basin, webhook) or accept the email fallback. Note the membership application can't carry work samples by email.
- [ ] Shop: Shopify checkout (domain + variant ids) or keep "order request, pay at pickup".
- [ ] Replace the placeholder YouTube video id `VCPGMjCW0is`.

### End-to-end testing (Dev, with a studio account where needed)
- [ ] Sawyer widgets: classes, Clay Camp, TryDays — book a test registration through each.
- [ ] Sawyer links: TryNight, workshops, after-school, gift cards, kids lessons, the three party types.
- [ ] Every form, with the endpoint and the email fallback: contact, firing, commissions, Buddy Pass, materials, order request, membership.
- [ ] Membership application: branching, uploads, saved drafts, mobile keyboard.
- [ ] EmailOctopus sign-up lands on the real list.
- [ ] Typeform careers link.
- [ ] Shop and café cart → checkout.
- [ ] Sign-in panel: every option opens the right place.
- [ ] The 67 legacy-URL pages send people to the right new page.

### Quality (Dev)
- [ ] Cross-browser and real-device pass — Safari (iOS and Mac), Chrome, Firefox. None run yet.
- [ ] Accessibility pass — focus states, contrast, keyboard use of the rail, mega menu and drawers.
- [ ] Metadata and share images (OG) per page.

## 3 · Cutover (Dev, on launch day)

- [ ] Open the site: set **`SITE_PUBLIC=1`** in Vercel (Production) and redeploy. Do **not** delete `src/proxy.ts`, the `output` conditional in `next.config.ts`, `/admin-login` or the admin sign-in settings (`ADMIN_USERS` + `ADMIN_SESSION_SECRET`, or `ADMIN_PASSWORD` until those are set).
  With `SITE_PUBLIC=1` every page is public and indexable except `/admin/*` — the chooser, designer mode, its agent (`POST /admin/design/agent/`) and its release PR endpoint (`POST /admin/design/release/`) — which still need the admin sign-in and send `noindex`. `/admin-login/` and `/admin-logout/` keep working. Missing or malformed sign-in settings still lock `/admin/*` (fails closed). Check after the deploy: `/` loads signed out; `/admin/` redirects to `/admin-login/`.
  **Static-export caveat:** the gate is the proxy, and a static export (`npm run build` without `VERCEL`) has no proxy — it serves `/admin/` and `/admin/design/` to anyone. Production must stay on Vercel's server build (`VERCEL=1`, as now). If a static export is ever deployed (GitHub Pages, GCP bucket, any CDN), delete `out/admin/` before uploading, or move designer mode to Studio ONE first. The endpoints don't exist in an export at all.
- [ ] Turn the 67 legacy signpost pages into real 301 redirects in `vercel.json` (Vercel can; the static export couldn't). Map the seven Squarespace URLs that would otherwise 404.
- [ ] Add `www.clayspacebk.com` to the Vercel project; apex 301 → `www`.
- [ ] Point DNS from Squarespace to Vercel.
- [ ] Check `robots.txt` allows indexing on the live domain and `sitemap.xml` lists `www.clayspacebk.com` URLs.
- [ ] Smoke test on the real domain: nav rail and mega menu, a form, a Sawyer booking, cart.

## 4 · After launch

- [ ] Submit the sitemap to Google Search Console; watch for 404s.
- [ ] Update the Google Business profile (address, site link).
- [ ] Analytics: Plausible (no banner) or GA4 (needs a consent banner and a `/privacy` update).
- [ ] Café photography (line-drawn icons stand in).
- [ ] Shop product photos (bowl and mug use studio shots; tote is a logo tile).
- [ ] Content gaps: Events (8 built vs 20 on the old site), Member Gallery, COVID-19 page, verify the Team list.
- [ ] Confirm social handles beyond Instagram (`@clayspace_bk`).

## 5 · Housekeeping (anytime)

- [ ] **Named admin accounts** (replaces the shared password; the code is in, nothing changes until these are set). Chris:
  1. On your machine, in this repo: `npm run admin:hash-password -- dev-engineer`, then the same for `operations-manager`, `product-owner` and `super-admin`. Each asks for that person's password twice (14+ characters; a password manager's random one is best) and prints one `username:scrypt$…` line. (You typed "operations-manger" and "super0admin"; these use the spelling above. For other names, hash those names instead — the username is whatever the entry says.)
     Then append each person's GitHub login and permissions to their line: `;github=<login>` on everyone who has one, and `;perms=design+release` on whoever may *request* releases, e.g. `super-admin:scrypt$…;github=<your-login>;perms=design+release`. Without `perms=` an account gets designer mode only (super-admin gets both); without `github=` it can't open release PRs. Syntax and the migration lines: README, "Admin accounts".
  2. Vercel → clayspace-website → Settings → Environment Variables (Production, and Preview if previews are gated the same): add **`ADMIN_USERS`** with the four lines, one per line (or comma-separated), and **`ADMIN_SESSION_SECRET`** with the output of `openssl rand -base64 48`. Mark both Sensitive.
  3. Redeploy. Sign in as each of the four at `/admin-login/`; the old `admin` password should now be refused. Designer mode shows "Signed in as …".
  4. Then delete **`ADMIN_PASSWORD`** and `ADMIN_USERNAME` from Vercel and redeploy. (While `ADMIN_USERS` is set they're ignored; removing them means a later mistake with `ADMIN_USERS` locks everyone out instead of quietly reopening the shared login.)
  5. Give each person their password out of band. Removing someone later = delete their line, redeploy. No lockout after failed attempts (no storage on Vercel) — see README, "Admin accounts".
- [ ] Release PRs from designer mode: create a fine-grained GitHub token scoped to `Clay-Space-Bk/clayspace-tokens` only (Contents + Pull requests: read/write) and set it as `GITHUB_TOKEN` in Vercel. Create it from a **separate release account**, not your own: GitHub never lets a PR's author approve it, so a token of yours would stop you approving every website release. Unset, the "Open release PR" button answers 503 and the download is the way.
- [ ] Preview deploy (WBS N2): in Vercel, Preview environment, branch `preview` only — `CONTENT_SNAPSHOT_URL` (Studio ONE's private store `…/website/preview/latest.json`), `CONTENT_SNAPSHOT_TOKEN` (that store's read-write token, sensitive), `CONTENT_ALLOW_PREVIEW=1`. None of them in Production. Preview deploy hook on branch `preview`. docs/ARCHITECTURE.md §6, "The preview deploy".
- [ ] Two-person release enforcement in clayspace-tokens (WBS N3): create the `clayspace-release-approval` GitHub App and the `release-approval` environment (deployment branch `main` only, App key as its secret); add `release-approval.yml`, `release-approval-review.yml`, the script and `CODEOWNERS` from `documents/admin-control/tokens-repo/`; then two rulesets — `main` (required status `release-approval` **sourced from the App**, Code Owner review, approval of the most recent push, dismiss stale approvals, empty bypass list) and `release/*` (no force-push, no deletion, creations/updates only by the `release-pushers` team = the release bot). Exact steps and the verification: `documents/admin-control/tokens-repo/README.md`. Needs GitHub Team (rulesets and environments on a private repo).
- [ ] Delete the unused GitHub secrets `CLAY` and `CLAY2` on Clay-Space-Bk/clayspace-website.
- [ ] Narrow the Vercel GitHub app from "all repositories" to just `clayspace-website`.
- [ ] Sawyer API: request access and docs, fix `ENDPOINTS` / base URL in `scripts/sawyer/client.mjs`, set `SAWYER_API_KEY` locally.

## Later — Studio ONE and nice-to-haves

- [ ] Studio ONE integration, in order: real member auth → deploy → origins and CORS → the site's API layer → payment (`docs/WBS.md` §6).
- [ ] Product detail pages (`/shop/[slug]`).
- [ ] Redraw the Adults wheel shape.
- [ ] Studio ONE adopts `@clayspace/tokens` instead of its own palette copy.
