# ПДР з нуля

A free web app for learning the Ukrainian Rules of the Road (ПДР) from scratch: a guided course of
23 modules with micro-lessons, flashcards with spaced repetition, sign / marking / signal
trainers, topic tests, an exam simulation and the full text of the rules with search. The
interface is in Ukrainian.

**Live site:** <https://alexeychikk.github.io/pdr/>

It is a static site with no backend: progress stays in the browser (export / import in the
settings), and after the first visit the whole app works offline and can be installed as an app
(PWA).

## Run it locally

You need Node.js 24 (declared in `mise.toml`) and pnpm (`corepack enable` picks the pinned
version).

```bash
pnpm install
pnpm dev
```

Open the address it prints (http://localhost:5173). To try the production build:

```bash
pnpm build
pnpm preview
```

Before merging any change, run the checks (there is no CI):

```bash
pnpm check
pnpm test:e2e
```

`pnpm test:e2e` needs the browser once: `pnpm exec playwright install chromium`.

## Update the content when the rules change

The rules text comes from the official source https://pdr.infotech.gov.ua/theory/rules.

1. Refresh the snapshot of the source and regenerate `src/content/data/rules/*.json` and
   `glossary.json`:

   ```bash
   pnpm content:import-rules
   ```

   Never edit those generated files by hand; fix the converter in `scripts/rules-import/` instead.

2. Review the diff of `src/content/data/rules/`. Changed points usually need their lessons, cards
   and questions updated in `src/content/data/course/modules/<module>.json`; new or changed signs
   and markings go to `src/content/data/catalog/` (images to `src/content/data/media/`, then
   `pnpm media:optimize`).
3. Check that everything is still valid and covered:

   ```bash
   pnpm content:validate
   pnpm content:coverage
   ```

   Validation must report zero errors, and coverage must list no rule point without a lesson or
   a card / question.

`CLAUDE.md` describes the content format, ids and conventions in detail.

## Publish

The site is published to GitHub Pages from the `gh-pages` branch:

```bash
pnpm deploy:pages
```

It runs the checks, builds the site and pushes the build as a new commit to `gh-pages`. The base
path is guessed from the repository name: `/<repo>/` for a project site, `/` for a
`<user>.github.io` repository or when `public/CNAME` exists. Set `BASE_PATH` to override it, e.g.
`BASE_PATH=/ pnpm deploy:pages`. Any other static host works with the same `dist/` folder (it
includes a `404.html` fallback for deep links).

The site is online at <https://alexeychikk.github.io/pdr/> (repository `alexeychikk/pdr`,
**Settings → Pages → Source: Deploy from a branch**, branch `gh-pages`, folder `/ (root)`). To
republish after changes, run `pnpm deploy:pages` from an up-to-date `main`.

## If the address changes

Every asset URL, the PWA manifest and the service worker scope are built for one base path, so
rebuild for the new address and publish again:

- **Repository renamed or transferred**: run `pnpm deploy:pages` (the base becomes
  `/<new-name>/`); on a fork or a new owner, enable Pages from the `gh-pages` branch as above.
- **Custom domain**: add a `public/CNAME` file with the domain, commit it, run
  `pnpm deploy:pages` (the base becomes `/`), then enter the domain under **Settings → Pages →
  Custom domain**.
- **`<owner>.github.io` repository**: run `pnpm deploy:pages` (the base becomes `/`).
