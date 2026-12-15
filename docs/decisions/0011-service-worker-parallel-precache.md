# 0011. Own service worker with parallel precaching

Status: accepted (2026-12-14); supersedes the `generateSW` part of ADR 0001

## Decision

- `vite-plugin-pwa` builds `src/sw/sw.ts` with the `injectManifest` strategy instead of generating
  the worker. The worker keeps Workbox's precache cache, routes and cleanup (`PrecacheController`,
  `PrecacheRoute`, a `NavigationRoute` to `index.html`, `cleanupOutdatedCaches`) and the
  `prompt` update flow (`SKIP_WAITING` message from `workbox-window`). Runtime caches are
  registered there too (Commons images, ADR 0010); `injectManifest` ignores `runtimeCaching` in
  `vite.config.ts`.
- Only the install step is our own: it precaches the manifest entries with
  `PRECACHE_CONCURRENCY` requests in flight (`runConcurrently`), through the Workbox precache
  strategy, so cache keys, response checks and skipping already cached entries stay Workbox's.
- On activation the worker claims open pages (`clients.claim()`), so the tab of the first visit
  keeps working offline once «Застосунок доступний без інтернету» shows. Updates are unaffected:
  a new worker only activates after `SKIP_WAITING`, and the page then reloads.
- The worker has its own TypeScript project (`tsconfig.sw.json`, `WebWorker` lib); the app project
  excludes `src/sw/sw.ts`.

## Why

The app precaches every asset (~650 files: code, content chunks, sign and marking images) so
every screen works offline. Workbox precaches one file at a time; on the published site that took
about 84 s after the first visit before the app worked offline, and minutes on a slow mobile
connection. Eight parallel requests bring it to a few seconds without changing what is cached
or how updates work.
