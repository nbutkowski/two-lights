#!/bin/bash
# Publishes this folder to Cloudflare Pages as the project lantern-ship (https://lantern-ship.pages.dev opens the game).
# First run: logs you in to Cloudflare and creates the project (--force keeps it on classic Pages, like the Stair Design site). Later runs: just redeploy. GitHub Pages is untouched.
# GitHub runs this after every merge to main, once the checks pass. By hand it publishes the same thing or nothing: exactly what is on main.
set -e
cd "$(dirname "$0")"
PROJECT="lantern-ship"
MAIN=$(git ls-remote https://github.com/ccstair/two-lights.git refs/heads/main | cut -f1)
[ -n "$MAIN" ] && [ "$(git rev-parse HEAD)" = "$MAIN" ] || { echo "Not published: this is not the newest main of ccstair/two-lights." >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Not published: there are changes here that are not on main." >&2; exit 1; }
if [ -n "$CI" ] && { [ -z "$CLOUDFLARE_API_TOKEN" ] || [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; }; then echo "Not published: CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are not set in the production environment." >&2; exit 1; fi
# the version in deploy/package-lock.json, and nothing newer
npm ci --prefix deploy --silent
W="deploy/node_modules/.bin/wrangler"
# with a token there is nobody to log in, and the project is there already
if [ -z "$CLOUDFLARE_API_TOKEN" ]; then
$W whoami 2>/dev/null | grep -q "associated with" || $W login
$W pages project list 2>/dev/null | grep -q " $PROJECT " || $W pages project create "$PROJECT" --production-branch main --force
fi
OUT=$(mktemp -d)
rsync -a --exclude .git --exclude .wrangler --exclude .gitignore --exclude '*.sh' --exclude '.env*' --exclude '.dev.vars*' --exclude screenshot.jpg --exclude .DS_Store \
  --exclude /acceptance --exclude /docs --exclude /.github --exclude /AGENTS.md --exclude /CLAUDE.md --exclude /GEMINI.md --exclude /GLOSSARY.md --exclude /deploy --exclude /examples --exclude node_modules --exclude /vendor/README.md --exclude /vendor/SHA256SUMS ./ "$OUT/"
$W pages deploy "$OUT" --project-name "$PROJECT" --branch main --commit-dirty=true --force
rm -rf "$OUT"
