#!/usr/bin/env bash
# Refresh vendor/clayspace-tokens from a tag of Clay-Space-Bk/clayspace-tokens.
# Uses your own GitHub access; CI and Vercel never fetch the private repo.
set -euo pipefail
tag="${1:?usage: npm run tokens:sync -- <tag, e.g. v0.3.3>}"
dest="vendor/clayspace-tokens"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone --quiet --depth 1 --branch "$tag" https://github.com/Clay-Space-Bk/clayspace-tokens.git "$tmp/src"
sha=$(git -C "$tmp/src" rev-parse --short HEAD)
rm -rf "$dest/dist"
cp -R "$tmp/src/dist" "$tmp/src/tokens.json" "$tmp/src/build.mjs" "$tmp/src/package.json" "$tmp/src/README.md" "$dest/"
sed -i.bak -E "s/at \*\*v[^*]+\*\* \(\`[0-9a-f]+\`\)/at **$tag** (\`$sha\`)/" "$dest/VENDORED.md" && rm "$dest/VENDORED.md.bak"
npm install --no-audit --no-fund
echo "tokens: vendored $tag ($sha). Run npm run check:tokens, then commit."
