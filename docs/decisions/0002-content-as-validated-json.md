# 0002. Content as Zod-validated JSON with typed refs

Status: accepted (2026-12-14)

## Decision

- All content (rule text, glossary, sign/marking/signal catalogs, course order, learning content)
  is JSON under `src/content/data/`, one file per rules section and per course module, so content
  tickets edit disjoint files.
- Zod schemas in `src/content/schema/` are the single source of truth: TypeScript types are
  inferred from them, the app parses content through them at load time (defaults applied), and
  `pnpm content:validate` runs them plus cross-file checks.
- Content points at entities with typed refs `<kind>:<id>` — `p:10.3`, `sec:10`, `sign:2.1`,
  `mark:1.1`, `term:<slug>`, `light:<slug>`, `reg:<slug>` — both in `refs` arrays and inline in rich
  text as `[label](kind:id)`. The validator fails on any ref that does not resolve, except that a
  `p:`/`sec:` ref into a rules section not added yet is a warning, so content tickets built in
  parallel can land in any order.
- Rule point ids are their official numbers and are globally unique because they start with the
  section number. Sections 33 (signs) and 34 (markings) keep their official text as points
  (`33.1`…`33.7` per sign group); the individual signs and markings, whose codes clash with point
  numbers (`1.1`), live only in the catalogs.
- Learning item ids are `<moduleId>.<slug>`, globally unique and never reused: learner progress is
  keyed by them.
- Rich text is plain text with `[label](ref)` links, `**emphasis**` and blank-line paragraphs —
  nothing else, so content cannot inject HTML.

## Why

JSON is easy to generate from the source site and to review in diffs; a schema-first approach
keeps app types and validation from drifting. Typed refs make "every question points at a real
rule" mechanically checkable and give the reader cross-links for free.
