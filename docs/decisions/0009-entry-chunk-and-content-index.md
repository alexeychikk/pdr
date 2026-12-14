# 0009. Keep the entry small and show screens from a build-time content index

Status: accepted (2026-12-14); amends 0008

## Decision

- `virtual:pdr-content-index` (served by `scripts/content-plugin.ts`, read through
  `src/content/contentIndex.ts`) holds the card, question and exam-question ids of every module
  and the glossary term ids. The home dashboard, «Практика», the exam intro and «Статистика»
  render from it (`reviewIndex` in `features/review/reviewIndex.ts`, `examPool`, `moduleTopics`)
  and never wait for the module content; the review session, the exam run and the tests still
  load the questions and cards they show.
- The entry chunk carries only the shell: React, React Router, the progress store and what the
  layout renders. `vite.config.ts` groups those libraries into `vendor` and the shared app modules
  into `shell`, so the first load is a handful of requests. The progress schemas use `zod/mini`
  (the classic Zod API stays in the content schemas, which only the build and the validator run);
  field schemas live in `content/schema/fields.ts`, so `content/schema/refs.ts` is free of Zod.
- `content/load.ts` and the content index are not imported by the entry (the achievement tracker
  loads after the first render) but are preloaded with it (`scripts/preload-plugin.ts`), so a
  route does not wait for them after its own chunk.
- The glossary (`content/glossary.ts`) is its own chunk, loaded by the pages that render rules
  text or terms.
- The home route loads its onboarding redirect (`welcomeRedirect`) apart from the course map.

## Why

After 0008 the practice and exam screens still waited for all 23 modules (about 200 kB gzip) and
every page evaluated a 700 kB entry chunk (Zod classic, all eager content) before rendering.
Lighthouse mobile on a local preview went from 79–84 to 95–97 on `/review` and `/exam` and from
84–92 to 92–95 on `/`.
