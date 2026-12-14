# 0008. Parse content at build time and load only what a screen shows

Status: accepted (2026-12-14)

## Decision

- `scripts/content-plugin.ts` (a Vite plugin, also active in Vitest) parses every content JSON
  file with its Zod schema when it is bundled and emits it as `JSON.parse("…")`. An invalid file
  fails the build; the app never runs the content schemas, so they stay out of the main chunk.
- The plugin also serves derived views of the content as virtual modules:
  `virtual:pdr-course-outline` (lesson ids and titles per module), `virtual:pdr-catalog-index`
  (signs and markings without `description` / `explanation`) and `virtual:pdr-catalog-texts`
  (those texts by ref, a lazy chunk loaded with `loadCatalogTexts`).
- Content media are always emitted as files, never inlined as data URLs.
- The home screen renders the course map from the outline and loads the module content for the
  dashboard after the first paint (since 0009 the dashboard needs no module content); module and
  lesson screens load only their own module.

## Why

The first load on a mobile device was dominated by a 1.6 MB main chunk (inlined images, the full
catalogs, runtime schema parsing) and by waiting for every module before the first meaningful
paint. Lighthouse mobile performance on the home screen went from about 70 to about 90.
