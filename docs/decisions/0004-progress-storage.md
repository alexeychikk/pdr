# 0004. Progress in localStorage as one versioned document

Status: accepted (2026-12-14)

## Decision

- All learner progress is one JSON document (`src/progress/schema.ts`, `Progress`) stored under the
  localStorage key `pdr.progress`. It carries `schemaVersion`; on load the store runs migrations
  `vN → vN+1` in sequence, validates with the Zod schema, and on failure keeps the raw value under
  `pdr.progress.corrupt-<timestamp>` and starts fresh instead of crashing. A document with a
  newer `schemaVersion` (written by an updated app in another tab) is not corrupt: it is left in
  place, the outdated page stops persisting and asks for a reload.
- The store is a Zustand store; every write goes through its actions (no feature touches
  localStorage directly), is persisted debounced, and other tabs are kept in sync through the
  `storage` event, which only reads: it never sets aside or removes a document another tab wrote.
- Derived values (module unlock state, percentages, streaks) are computed from the document and
  `course.json`, never stored.
- Export writes `{ "app": "zin-pdr", "exportedAt": …, "progress": <document> }` to
  `pdr-progress-YYYY-MM-DD.json`; import validates and migrates that file and replaces the current
  progress after confirmation. Reset clears the document after confirmation.
- The theme preference is a device setting under `pdr.theme` (`light` | `dark`, absent = system),
  read by the inline script in `index.html` before first paint; it is not part of the progress
  export.

## Why

The document stays well under 1 MB even with every item scheduled (≈2 000 items × ~200 bytes), so
localStorage's synchronous API is simpler than IndexedDB without a practical cost. One document
makes export, import, reset and migrations trivial.
