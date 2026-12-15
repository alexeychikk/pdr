# 0001. Static SPA: Vite, React, TypeScript, React Router

Status: accepted (2026-12-14)

## Decision

- The app is a static single-page application with no backend: Vite 8, React 19, TypeScript
  (strict, `noUncheckedIndexedAccess`), React Router in data-router mode (`createBrowserRouter`).
- pnpm is the package manager (pinned in `packageManager`), Node 24 via `mise.toml`.
- Browser-history URLs (`/rules/10#p10.3`), not hash URLs: rule-point anchors need the hash, and
  shareable links read naturally. The router `basename` is Vite's `BASE_URL`, set at build time
  from `BASE_PATH` (`/<repo>/` for GitHub Pages project sites, e.g. `/pdr/`, `/` elsewhere).
- Static hosting fallback: the build copies `index.html` to `404.html` so deep links load the app on
  GitHub Pages; the PWA service worker serves `index.html` for navigations once installed.
- Styling: global design tokens (`src/styles/tokens.css`) and CSS Modules per component; no CSS
  framework. Rules for tokens and theming are in `docs/design-system.md`.
- Offline: `vite-plugin-pwa` (`registerType: 'prompt'`) precaches every built asset, including
  content chunks and media; the service worker is our own `src/sw/sw.ts` (ADR 0010).
- State: progress lives in one store (see ADR 0004); other UI state stays in components or the URL.

## Why

Static hosting is free and the product has no server-side needs. Vite + React + TS is the most
widely known stack for the developers working in parallel; React Router's route objects let each
feature lazy-load its own chunk.
