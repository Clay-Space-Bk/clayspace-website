#!/usr/bin/env bash
# Let `npm ci` fetch @clayspace/tokens, a private repo the lockfile pins over SSH.
#
# CI and Vercel have no SSH key, so: rewrite github.com SSH URLs to HTTPS and send
# CLAY (a fine-grained token, read-only Contents on clayspace-tokens) as a header.
# A header, not a token in the URL: a stray newline from pasting the secret makes
# git reject the URL as malformed. Whitespace is stripped for the same reason.
set -euo pipefail

token=$(printf '%s' "${CLAY:-}" | tr -d '[:space:]')
if [ -z "$token" ]; then
  echo "git-auth: CLAY is not set — cannot read Clay-Space-Bk/clayspace-tokens" >&2
  exit 1
fi

# Report the token's shape (never its value) so a wrong paste is easy to spot.
case "$token" in
  github_pat_*) kind="fine-grained token" ;;
  ghp_*)        kind="classic token" ;;
  *)            kind="NOT a GitHub token (expected it to start with github_pat_)" ;;
esac
echo "git-auth: CLAY is a ${kind}, ${#token} characters"

basic=$(printf 'x-access-token:%s' "$token" | base64 | tr -d '\n')
git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"
git config --global http.https://github.com/.extraheader "AUTHORIZATION: basic $basic"
echo "git-auth: github.com fetches authenticated with CLAY"
