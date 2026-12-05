# Clay Space website — outstanding work

As of December 5, 2026. Tick items off as they land.

## Needs the studio (content and decisions)

- [ ] Real studio phone number → set `NEXT_PUBLIC_STUDIO_PHONE` and add `telephone` to `src/lib/structured-data.ts`
- [ ] Firing rate: membership intake says 3¢/cu in (bisque and glaze), classes page says 7¢/cu in — pick one (`STUDIO.firingRate` in `ClaySpaceMembershipIntake.tsx`)
- [ ] Open-studio hours: Rules page says 10am–10pm Mon–Sat, everywhere else says 10am–9:30pm
- [ ] Annex 03 tier size: 60″ version used; the live site is ambiguous
- [ ] Community Agreements content (the intake and the Rules page both point to it)
- [ ] Centered in Equity page content
- [ ] Studio Map: the floor plan says **273** Calyer St, the rest of the site says **275** — which is right? Also review the room descriptions in `src/components/clayspace/StudioMap.tsx`
- [ ] Members' studio map: room positions in `src/components/clayspace/MembersMap.tsx` are a placeholder layout — supply a plan for that half (as was done for the first floor)
- [ ] Review the draft `/privacy` and `/terms` pages
- [ ] Café photography (icons stand in until then)
- [ ] Shop product photos: bowl and mug use studio shots; tote uses a logo tile
- [ ] Sawyer kids private-lesson appointments: confirm which id is which group size (`sawyer.json`)
- [ ] Clay Date booking: Sawyer link or keep the contact form?
- [ ] Member portal and firing portal URLs → `NEXT_PUBLIC_MEMBER_PORTAL_URL`, `NEXT_PUBLIC_FIRING_PORTAL_URL`
- [ ] Shop checkout provider (Shopify domain and variant ids), or keep "order request, pay at pickup"
- [ ] Form endpoint (Formspree, Basin, a webhook…), or keep the email fallback
- [ ] Membership application backend, if wanted (uploads, drafts, duplicate checks)
- [ ] Analytics: Plausible (no banner) or GA4 (needs a consent banner and a privacy update)

## Sawyer API / MCP

- [ ] Request API access from Sawyer and get their docs
- [ ] Fix `ENDPOINTS`, `SAWYER_API_BASE` and the auth header in `scripts/sawyer/client.mjs`
- [ ] Create `.mcp.json` at the repo root to register the server (the sandbox blocked it — see the snippet in chat / CLAUDE.md)
- [ ] Put `SAWYER_API_KEY` in the environment (never `NEXT_PUBLIC_`)

## Integration testing (deferred until the bulk of the work is done)

- [ ] Sawyer widgets: classes, Clay Camp, TryDays — book a test registration through each
- [ ] Sawyer links: TryNight, workshops, after-school, gift cards, kids lessons and the three party types
- [ ] Every site form, with the endpoint and with the email fallback: contact, firing, commissions, Buddy Pass, materials, order request, membership
- [ ] Membership intake: branching (not-yet ending), file uploads, saved drafts, mobile keyboard
- [ ] EmailOctopus sign-up (footer and contact page)
- [ ] Typeform careers link
- [ ] Shop and café cart → checkout (Shopify link if configured)
- [ ] Sign-in panel: every option opens the right place
- [ ] The 67 legacy-URL redirect pages
- [ ] Analytics fires once switched on

## Launch

- [ ] Commit the work (nothing is committed yet; leave `.claude/launch.json` out)
- [ ] Decide how to push to Clay-Space-Bk (recommended: a new branch — the org repo has unrelated history)
- [ ] Choose a host; real 301 redirects if the host supports them
- [ ] Point www.clayspacebk.com DNS away from Squarespace
- [ ] After cutover: submit the sitemap, check old links and the Google Business profile

## Nice to have

- [ ] Product detail pages (`/shop/[slug]` with `generateStaticParams`)
- [ ] Redraw the Adults wheel shape (reads as a blob)
