#!/usr/bin/env bash
# Builds the site for GitHub Pages and publishes dist/ as a new commit on the gh-pages branch.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree is not clean; commit or stash first." >&2
  exit 1
fi

export BASE_PATH="${BASE_PATH:-/zin_pdr/}"
source_rev="$(git rev-parse --short HEAD)"

pnpm check
pnpm build

worktree="$(mktemp -d)"
trap 'git worktree remove --force "$worktree" >/dev/null 2>&1 || true' EXIT

if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  git fetch origin gh-pages
  git worktree add --detach "$worktree" origin/gh-pages
else
  git worktree add --orphan -b gh-pages "$worktree"
fi

find "$worktree" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R dist/. "$worktree"/
git -C "$worktree" add -A

if git -C "$worktree" diff --cached --quiet; then
  echo "Nothing changed since the last deploy."
  exit 0
fi

git -C "$worktree" commit -m "Deploy ${source_rev}"
git -C "$worktree" push origin HEAD:refs/heads/gh-pages
echo "Published ${source_rev} to gh-pages (base ${BASE_PATH})."
