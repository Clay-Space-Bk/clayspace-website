# clayspace-tokens — two-person release enforcement (WBS N3, PRD R3)

These files go into **Clay-Space-Bk/clayspace-tokens**. The website repo can't
push there, so they live here until Chris adds them. Their logic is tested in
the website repo: `tests/release-approval.test.ts` (`npm test`).

| File | Goes to |
|---|---|
| `.github/workflows/release-approval.yml` | same path in clayspace-tokens (the **evaluator**) |
| `.github/workflows/release-approval-review.yml` | same path (the **review listener**) |
| `.github/scripts/release-approval.mjs` | same path in clayspace-tokens |
| `.github/CODEOWNERS` | same path, **after** replacing its placeholders |

## What it enforces

Designer mode's **Open release PR** writes `meta.release.requestedBy` (the
website account) and `meta.release.requestedByGithub` (that account's GitHub
login, from `ADMIN_USERS` on Vercel — never from the browser) into the PR's
`tokens.json`. The required status `release-approval` is green only when the
PR has an **APPROVED review on its latest commit** from someone who is not:

- a requester — `requestedByGithub` in **every** commit of the PR and at its
  head, so editing the field later adds a requester rather than replacing one;
- the PR's author (whoever owns the token that opened it);
- anyone who authored or committed a commit on the PR (a *pusher* — e.g.
  whoever committed `dist/`);
- a bot.

It also fails closed when the PR's branch was ever **force-pushed** (its
timeline has `head_ref_force_pushed`: the history the requester is read from
was rewritten), when a release commit's author isn't a GitHub account, when a
release comes from a fork, or when the PR has more commits than GitHub lists
(250).

A release PR opened by hand from the download (no `requestedByGithub`) treats
its human author as the requester. One with no `requestedByGithub` opened by a
bot fails: nobody can tell who asked. PRs that aren't releases (a `dist/`
build, tooling) still need an approval from someone other than their author
and pushers.

## Why it is built this way — nothing in a PR can produce the green status

The first version ran as a job called `release-approval` on
`pull_request_target` **and** `pull_request_review`. GitHub runs a
`pull_request_review` workflow from the PR's merge ref
(`GITHUB_REF=refs/pull/N/merge`), i.e. the PR's own copy of the workflow, and
any job named `release-approval` in any workflow satisfies a required check of
that name. A writer could therefore rewrite the workflow in the PR (or add a
second workflow with a job of that name), and could force-push the release
branch to rewrite the first commit's `requestedByGithub`. Now:

| Piece | Runs from | Trusted for |
|---|---|---|
| `release-approval-evaluator` (`release-approval.yml`) on `pull_request_target`, `workflow_run`, `schedule`, `workflow_dispatch` | the **default branch** (GitHub runs these events from the default branch; a dispatch on another ref is refused by the environment) | everything: it reads the PR from the API and posts the **commit status** `release-approval` with a **GitHub App** token |
| `release-approval-review` (`release-approval-review.yml`) on `pull_request_review` | the PR's own copy | nothing — no permissions, no secrets; finishing it just fires the evaluator via `workflow_run` |
| The App's private key | environment `release-approval`, deployment branches: **`main` only** | only jobs whose ref is `main` can read it; a PR's `pull_request`/`pull_request_review` run (ref `refs/pull/N/merge`) or a push to `release/*` can't |
| The ruleset's required status | **source pinned to the App** | a status of the same name posted by anyone else — a workflow's `GITHUB_TOKEN` (source GitHub Actions), a person's token — doesn't satisfy it, and GitHub blocks the merge |

If a PR deletes or edits the listener, the evaluator's schedule (every 15
minutes) still re-reads every open PR, so the status is at most 15 minutes
late — it can't be made green early. *Dismiss stale approvals* and the
ruleset's own approval count are enforced by GitHub regardless.

**Considered and not used:** the ruleset rule **"Require workflows to pass
before merging"** pins a workflow from a source repo and would be simpler, but
it is configured at the organization (or enterprise) level, supports only the
`pull_request`, `pull_request_target` and `merge_group` triggers — so it never
re-runs when a review is submitted — and GitHub's free/Team docs for
repository rulesets don't list it. The App-sourced commit status works on the
Team plan with repository rulesets alone.

## Install — Chris, about 45 minutes

**0. Plan check.** Rulesets on a *private* repo, and environments with
deployment-branch rules on a private repo, need GitHub **Team** (or Pro) for
the organization — or the repo made public. Upgrade the Clay-Space-Bk org to
Team first, or none of the steps below is enforced.

**1. A release account that isn't a reviewer.** The website's `GITHUB_TOKEN`
opens release PRs as its owner, and GitHub never lets a PR's author approve it.
If the token is Chris's own, Chris can never approve a website release. Create
a separate GitHub user (e.g. `clayspace-release-bot`) with **write** access to
clayspace-tokens only, create the fine-grained token from that account
(Contents + Pull requests: read/write, clayspace-tokens only), and set it as
`GITHUB_TOKEN` in Vercel. Put that user alone in a team
`Clay-Space-Bk/release-pushers` (rulesets bypass teams, roles and Apps — not
individual users).

**2. Approvers.** Create the team `Clay-Space-Bk/design-approvers` with at
least **two** people (e.g. Chris and the studio owner), each with write access
to clayspace-tokens — or replace the team in `CODEOWNERS` with their logins.
Replace `@REPLACE-WITH-OWNER-LOGIN` with the repo owner's login.

**3. The release-approval GitHub App** (Org settings → Developer settings →
GitHub Apps → New): name `clayspace-release-approval`; no webhook (untick
Active); repository permissions **Commit statuses: Read and write**, **Pull
requests: Read-only**, **Contents: Read-only** (Metadata read is automatic);
"Only on this account". Create it, note its **App ID**, generate a **private
key** (.pem), then *Install App* → only clayspace-tokens.

**4. The environment** (clayspace-tokens → Settings → Environments → New
environment `release-approval`):
- Deployment branches and tags: **Selected branches and tags** → add `main`
  only. (This is what keeps the key away from a PR's workflows.)
- Environment secret `RELEASE_APPROVAL_APP_KEY` = the whole .pem.
- Environment variable `RELEASE_APPROVAL_APP_ID` = the App ID.
- Don't store the key anywhere else (no repo or org secret).

**5. Add the files** on a branch and merge them to `main` (before the
rulesets exist, so nothing blocks this PR):

```bash
git clone git@github.com:Clay-Space-Bk/clayspace-tokens.git && cd clayspace-tokens
git switch -c add-release-approval
mkdir -p .github/workflows .github/scripts
W=<website>/documents/admin-control/tokens-repo/.github
cp $W/workflows/release-approval.yml $W/workflows/release-approval-review.yml .github/workflows/
cp $W/scripts/release-approval.mjs .github/scripts/
cp $W/CODEOWNERS .github/   # placeholders replaced
git add .github && git commit -m "Two-person release check (App-sourced release-approval status) and CODEOWNERS"
git push -u origin add-release-approval     # open the PR, merge it
```

If the default branch isn't `main`, change `refs/heads/main` and
`DEFAULT_BRANCH: main` in `release-approval.yml` and the environment's branch.

**6. Actions settings** (Settings → Actions → General):
- Workflow permissions: **Read repository contents and packages permissions**.
- Leave "Allow GitHub Actions to create and approve pull requests" **off**.
- Fork pull request workflows: require approval for all outside collaborators.

**7. Make the status appear once.** Open any small PR (or a release from
designer mode). The evaluator posts `release-approval` (red) from the App —
that is what makes the App selectable as its source. Or run the evaluator by
hand: Actions → release-approval-evaluator → Run workflow (branch `main`).

**8. Ruleset for `main`** (Settings → Rules → Rulesets → New branch ruleset):
- Name `main`; Enforcement **Active**; Target: **Include default branch**.
- **Bypass list: empty.** (Anyone on it can merge their own release.)
- Restrict deletions; Block force pushes.
- **Require a pull request before merging:**
  - Required approvals: **1**
  - **Dismiss stale pull request approvals when new commits are pushed**
  - **Require review from Code Owners**
  - **Require approval of the most recent reviewable push**
  - Require conversation resolution before merging (optional)
- **Require status checks to pass:** add **`release-approval`** and set its
  source to the **clayspace-release-approval** App (not "any source", not
  GitHub Actions). Tick "Require branches to be up to date" if you like.

**9. Ruleset for `release/*`** (New branch ruleset):
- Name `release branches`; Enforcement **Active**; Target: **Include by
  pattern** `release/*`.
- **Block force pushes** and **Restrict deletions** — the requester is read
  from the branch's history; neither may be rewritten.
- **Restrict creations** and **Restrict updates**, with the **bypass list =
  the team `release-pushers`** (the release bot only). Nobody else can create
  or push to a release branch, so a writer can't add a commit that edits
  `requestedByGithub` or the workflow.
- `dist/`: with updates restricted to the bot, build and commit `dist/` in a
  follow-up PR to `main` after the release merges (the check treats it as a
  non-release PR: someone other than its author approves). If you'd rather
  commit `dist/` on the release branch, add the person who builds it to
  `release-pushers` — the check then counts them as a pusher and won't accept
  their approval.
- Merged release branches stay (deletion is restricted). Clean them up as an
  admin with bypass, or leave them: they're history.

**10. Verify** with the PR from step 7, or a fresh release from designer mode
signed in as an account with `perms=design+release` and `github=<login>`:
1. Approve it **as the requester's GitHub login** → `release-approval` stays
   red, its description says it needs someone other than the requester; Merge
   stays blocked.
2. Approve it as another approver → green within a minute; Merge is allowed.
3. Push one more commit (as the bot) → the approval is dismissed and the
   status goes red until someone re-approves.
4. As a writer who isn't in `release-pushers`: `git push` to the release
   branch → refused by the ruleset; `git push --force` → refused.
5. In a test PR, add a workflow with a job named `release-approval` that just
   `exit 0` → its check appears but Merge stays blocked (wrong source).
   Close the PR.

## Residual risks (written down, not hidden)

- **Collusion** between two approvers is out of scope: this is a two-*person*
  rule, not a quorum.
- **Someone with admin rights** can edit the rulesets, the bypass lists, the
  environment, or read the App key. Keep admins to the repo owner; ruleset and
  environment changes appear in the org audit log.
- **A change to the evaluator itself** lands only through `main`, i.e. through
  a PR that the `/.github/` code owner approves and that passes the current
  evaluator. Don't approve a PR that touches `.github/` without reading it.
- **Up to 15 minutes late.** If the listener is removed by a PR, a dismissed
  review is reflected at the next scheduled run. GitHub's own "dismiss stale
  approvals" and required-approval count still apply immediately.
- **Commit authorship is a claim.** Pushers are read from commit metadata,
  which a pusher can forge; that is why pushes to `release/*` are restricted
  to the bot and force-pushes are blocked.
- The website's `ADMIN_USERS` is the source of truth for who maps to which
  GitHub login. Whoever can edit Vercel environment variables can change it —
  keep that to the owner.

## Sources (checked December 2026)

- GitHub Docs, *Events that trigger workflows*: `pull_request_review` runs
  with `GITHUB_REF` = the PR merge branch; `pull_request_target`,
  `workflow_run` and `schedule` run with the default branch; `workflow_run`,
  `schedule` and `workflow_dispatch` only trigger if the file exists on the
  default branch; `workflow_run` chains at most three levels.
- GitHub Docs, *Available rules for rulesets*: a required status check can
  pin "an app as the expected source"; if the status is set by any other
  person or integration, merging is blocked. Restrict updates/creations are
  bypassable by roles, teams or GitHub Apps. "Require workflows to pass
  before merging" is configured at the organization or enterprise level and
  supports only `pull_request`, `pull_request_target` and `merge_group`.
- GitHub Docs, *Deployments and environments*: environment secrets,
  variables and deployment branches are available on private repositories
  with Pro or Team; "Selected branches and tags" admits only refs matching
  the patterns, matched against the run's `GITHUB_REF` (a `pull_request` run
  is `refs/pull/N/merge`). Required reviewers on private repos need
  Enterprise, so they aren't used here.
