# 0005. Release by publishing a build to the gh-pages branch

Status: accepted (2026-12-14)

## Decision

- The repository has no CI. Checks run locally (`pnpm check`, `pnpm test:e2e`) before merging and
  before a release.
- `pnpm deploy:pages` (`scripts/deploy-pages.sh`) builds with `BASE_PATH=/<repo>/` (`/` for a
  `<user>.github.io` repository or with `public/CNAME`; `BASE_PATH` overrides it), then commits
  `dist/` (with `404.html` fallback and `.nojekyll`) to the `gh-pages` branch through a temporary
  git worktree and pushes it. The branch keeps a normal, non-force-pushed history.
- The build writes an HTML entry per known route (`rules/10.html`, plus `rules/index.html` for a
  route that is also a folder) with that page's title and description, so GitHub Pages answers
  deep links with 200 instead of serving `404.html` with status 404 (search engines skip 404
  pages). `404.html` still serves every other address.
- GitHub Pages serves the `gh-pages` branch root. Enabling that is a one-time repository setting.
- Another static host works with the same `dist/`; build with `BASE_PATH=/` when served from a
  domain root.

## Why

Publishing a built branch needs only git, so releases work from any machine with push access and
no CI minutes.
