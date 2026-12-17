# clayspace-tokens — two-person release enforcement (WBS N3, PRD R3)

These files go into **Clay-Space-Bk/clayspace-tokens**. The website repo can't
push there, so they live here until Chris adds them. Their logic is tested in
the website repo: `tests/release-approval.test.ts` (`npm test`).

| File | Goes to |
|---|---|
| `.github/workflows/release-approval.yml` | same path in clayspace-tokens |
| `.github/scripts/release-approval.mjs` | same path in clayspace-tokens |
| `.github/CODEOWNERS` | same path, **after** replacing its placeholders |

## What it enforces

Designer mode's **Open release PR** writes `meta.release.requestedBy` (the
website account) and `meta.release.requestedByGithub` (that account's GitHub
login, from `ADMIN_USERS` on Vercel — never from the browser) into the PR's
`tokens.json`. The required check `release-approval` passes only when the PR
has an **APPROVED review on its latest commit** from someone who is not:

- the requester — `requestedByGithub` at the PR's head **and** in its first
  commit, so editing the field later adds a requester rather than replacing one;
- the PR's author (whoever owns the token that opened it);
- a bot.

A release PR opened by hand from the download (no `requestedByGithub`) treats
its human author as the requester. One with no `requestedByGithub` opened by a
bot fails: nobody can tell who asked. PRs that aren't releases (a `dist/`
build, tooling) still need an approval from someone other than their author.

The workflow runs on `pull_request_target` (the base branch's copy of the
workflow) and `pull_request_review`, checks out the script from the **base
commit**, uses a read-only token, and never runs the PR's code.

## Install — Chris, about 30 minutes

**0. Plan check.** Rulesets and branch protection on a *private* repo need
GitHub Team for the organization (or the repo made public). The website's
README notes protection is "unavailable on the tokens repo's current plan" —
upgrade the Clay-Space-Bk org to Team first, or none of the steps below is
enforced.

**1. A release account that isn't a reviewer.** The website's `GITHUB_TOKEN`
opens release PRs as its owner, and GitHub never lets a PR's author approve it.
If the token is Chris's own, Chris can never approve a website release. Create
a separate GitHub user (e.g. `clayspace-release-bot`) with **write** access to
clayspace-tokens only, create the fine-grained token from that account
(Contents + Pull requests: read/write, clayspace-tokens only), and set it as
`GITHUB_TOKEN` in Vercel. (A GitHub App works too; its PRs count as a bot.)

**2. Approvers.** Create the team `Clay-Space-Bk/design-approvers` with at
least **two** people (e.g. Chris and the studio owner), each with write access
to clayspace-tokens — or replace the team in `CODEOWNERS` with their logins.
Replace `@REPLACE-WITH-OWNER-LOGIN` with the repo owner's login.

**3. Add the files** on a branch and merge them to `main` (before the ruleset
exists, so nothing blocks this PR):

```bash
git clone git@github.com:Clay-Space-Bk/clayspace-tokens.git && cd clayspace-tokens
git switch -c add-release-approval
mkdir -p .github/workflows .github/scripts
cp <website>/documents/admin-control/tokens-repo/.github/workflows/release-approval.yml .github/workflows/
cp <website>/documents/admin-control/tokens-repo/.github/scripts/release-approval.mjs   .github/scripts/
cp <website>/documents/admin-control/tokens-repo/.github/CODEOWNERS                     .github/   # placeholders replaced
git add .github && git commit -m "Two-person release check (release-approval) and CODEOWNERS"
git push -u origin add-release-approval     # open the PR, merge it
```

**4. Actions settings** (Settings → Actions → General):
- Workflow permissions: **Read repository contents and packages permissions**.
- Leave "Allow GitHub Actions to create and approve pull requests" **off**.
- Fork pull request workflows: require approval for all outside collaborators.

**5. Make the check appear once.** Open any small PR (or a release from
designer mode). The `release-approval` check runs and fails — that is what makes
it selectable in the ruleset. Leave it open for step 7.

**6. Ruleset** (Settings → Rules → Rulesets → New branch ruleset):
- Name `main`; Enforcement **Active**; Target: **Include default branch**.
- **Bypass list: empty.** (Anyone on it can merge their own release.)
- Restrict deletions; Block force pushes.
- **Require a pull request before merging:**
  - Required approvals: **1**
  - **Dismiss stale pull request approvals when new commits are pushed**
  - **Require review from Code Owners**
  - **Require approval of the most recent reviewable push** — whoever pushed
    last can't be the approval that counts, which also covers a PR that edits
    the workflow itself (a `pull_request_review` run uses the PR's copy of the
    workflow file)
  - Require conversation resolution before merging (optional)
- **Require status checks to pass:** add **`release-approval`**, source
  **GitHub Actions**. Tick "Require branches to be up to date" if you like.

**7. Verify** with the PR from step 5, or a fresh release from designer mode
signed in as an account with `perms=design+release` and `github=<login>`:
1. Approve it **as the requester's GitHub login** → `release-approval` stays
   red, its summary says "requested this release"; Merge stays blocked.
2. Approve it as another approver → green; Merge is allowed.
3. Push one more commit → the approval is dismissed and the check goes red
   again until someone re-approves.

## Residual risks (written down, not hidden)

- **Collusion** between two approvers is out of scope: this is a two-*person*
  rule, not a quorum.
- **Someone with admin rights** can edit the ruleset or the bypass list. Keep
  admins to the repo owner; ruleset changes appear in the org audit log.
- **`pull_request_review` runs the PR's own copy of the workflow.** A PR that
  rewrites `.github/` needs the code owner of `/.github/` to approve it and, with
  "most recent reviewable push", someone other than its last pusher. Don't
  approve a release PR that touches `.github/`.
- The website's `ADMIN_USERS` is the source of truth for who maps to which
  GitHub login. Whoever can edit Vercel environment variables can change it —
  keep that to the owner.
