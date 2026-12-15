# PDR — learn the Ukrainian traffic rules from scratch

Static web app (no backend) that teaches the Ukrainian Rules of the Road (ПДР) step by step:
a guided course of modules with micro-lessons, flashcards with spaced repetition, sign/marking/
signal trainers, topic tests, an exam simulation and a full rules reader. UI language is
Ukrainian; code, comments, commits and docs are English.

Rule source: https://pdr.infotech.gov.ua/theory/rules/N (N = 1…35) and `/theory/road-signs`,
`/theory/road-markings`, `/theory/regulator`, `/theory/traffic-light`.

## Commands

```bash
pnpm install
pnpm dev                 # dev server
pnpm build               # typecheck + production build into dist/ (+ 404.html fallback)
pnpm check               # typecheck, lint, format check, content validation, unit tests
pnpm test                # unit tests (Vitest, jsdom)
pnpm test:e2e            # Playwright against a production preview (chromium + mobile)
E2E_BROWSERS=all pnpm test:e2e  # also Firefox, WebKit and an iPhone (playwright install firefox webkit)
pnpm content:validate    # schema + cross-reference checks of src/content/data
pnpm content:coverage    # same, plus per-module coverage of rule points / signs / terms
pnpm content:check-images  # network: every Commons image of attributions.json exists, size/license match
pnpm content:import-rules  # re-import rules 1–35 + glossary from the source (--offline: from snapshot)
pnpm format              # Prettier
pnpm media:optimize      # SVGO over src/content/data/media (run after adding/editing SVGs)
pnpm deploy:pages        # release: build and publish dist/ to the gh-pages branch
```

There is no CI: run `pnpm check` (and `pnpm test:e2e` for UI changes) before every merge.
Install the e2e browser once with `pnpm exec playwright install chromium`.

## Layout

```text
src/
  main.tsx                 entry: router, global styles
  app/                     shell: routes.tsx (route table), paths.ts (all URLs), layout/, theme.ts
  features/<feature>/      one folder per feature (course, reader, search, lessons, review,
                           trainers, exam, mistakes, stats, settings); each exports its route pages
  pages/                   generic pages (not found, route errors)
  components/              shared UI: Button, Icon, MediaImage, Modal, Popover (sheet < 768 px), ProgressBar,
                           RichText (refs, sign/term popovers, glossary highlighting), Toast,
                           Quiz (question renderers, grading, feedback, practice runner, useQuizKeys),
                           RuleLinks (chips of the `p:`/`sec:` refs)
  content/
    schema/                Zod schemas = content types (refs, rich text, rules, catalog, learning)
    richText.ts            rich-text parser shared by the renderer and the validator
    load.ts                runtime loaders (eager course/outline/catalog index, lazy sections, modules,
                           catalog texts, media URLs)
    contentIndex.ts        build-time ids: cards/questions/exam questions per module, glossary terms
    glossary.ts            the glossary (its own chunk)
    validation/            validator and coverage report (pure, unit-tested)
    data/                  THE CONTENT (see below)
  progress/                schema, migrations, storage, store (Zustand), pure updates, export/import
  styles/                  tokens.css (design tokens), global.css
scripts/                   validate-content.ts, content-plugin.ts (Vite), deploy-pages.sh,
                           spa-fallback.ts + static-pages.ts (post-build HTML per route),
                           pages-server.ts (serves dist/ like GitHub Pages)
e2e/                       Playwright specs
docs/decisions/            ADRs; docs/design-system.md — UI rules
```

## Conventions

- TypeScript strict; no `any`. ESLint (typescript-eslint strict-type-checked) and Prettier must pass.
- Build every in-app URL with `paths` / `refHref` from `src/app/paths.ts`; never hand-write routes.
- A feature registers its pages in `src/app/routes.tsx`, preferably lazily
  (`lazy: () => import('../features/<feature>/route')`); keep feature code inside its folder and
  move something to `components/` only when a second feature needs it.
- Styles: CSS Modules per component, values only from `src/styles/tokens.css`. Read
  `docs/design-system.md` before any UI work (tokens, theming, breakpoints, accessibility).
- Theme: `<html data-theme>` is set by the inline script in `index.html` from
  `localStorage['pdr.theme']`; read it with `useThemePreference` and change it only via
  `setThemePreference` (`src/app/theme.ts`), which also works when storage is refused.
- Learner progress is read and written only through the progress store (`src/progress/`), never
  via localStorage directly: read with `useProgress(selector)`, write with the actions of
  `useProgressStore` (`completeLesson`, `recordModuleTest`, `recordAnswer`, `addXp`, …). A feature
  with its own transitions writes them as pure `(progress, now) => progress` functions (like
  `progress/updates.ts`) and applies them with `update(recipe)`. Changing the `Progress` shape
  means bumping `PROGRESS_SCHEMA_VERSION` and adding an entry to `MIGRATIONS` (ADR 0004).
- Spaced repetition lives in `progress/srs.ts` (ts-fsrs 5, the FSRS-6 card shape the progress
  schema stores): `reviewItem` for self-rated flashcards, `scheduleAnswer` for answered items,
  `addToReview`. Flashcards are built by `features/review/reviewItems.ts` from module `cards`
  plus the glossary and the sign, marking, traffic-light and regulator catalogs, so new content is picked up automatically;
  their keys and decks alone (`reviewIndex`, `features/review/reviewIndex.ts`) come from the
  content index and serve every screen that only counts cards;
  the daily queue (`features/review/queue.ts`) is everything due today plus new items from
  started modules, capped by `settings.newCardsPerDay` (`daily[day].newItems`). Trainers record
  answers with `recordDrill` under the catalog ref (`sign:2.1`, `light:<id>`, `reg:<id>`); a
  wrong answer brings the item back in today's review, and quizzes pick due items first
  (`reviewPriority` + `pickTargets` in `trainers/catalogQuiz.ts`). Signal verdicts and regulator directions
  are curated in `features/trainers/signals.ts` (a test keeps them complete for section 8).
- Device preferences that are not learner progress (reader text size `pdr.readerTextSize`, last
  read point `pdr.lastReadPoint`, recent searches `pdr.recentSearches`, onboarding seen
  `pdr.onboardingSeen`, unfinished lessons `pdr.lessonRun.<lessonId>`, achievements awaiting their
  celebration `pdr.pendingCelebrations`) go through
  `src/app/deviceStorage.ts` (`useDeviceValue` / `writeDeviceValue`); they are not exported with
  the progress.
- Module lock state and percentages are derived by `features/course/moduleStatus.ts`; never store
  them. Render content text with `components/RichText/RichText`; to underline glossary terms once
  per block, pass each text its `highlightTerms` from `planTermHighlights` (`RichText/termHighlights.ts`).
- A lazy route module exports `Component` and, when it needs data, `loader`; loaders throw a 404
  `Response` for unknown ids so `RouteErrorPage` shows the not-found screen.
- Static hosting: after `vite build`, `scripts/spa-fallback.ts` writes `404.html` plus one HTML
  copy of `index.html` per known route (`static-pages.ts`: fixed screens, rules sections, signs,
  markings, modules, lessons) with its own title and description, so GitHub Pages answers deep
  links with 200. A new route or content kind with its own URL gets an entry there. The copies
  are written after the service worker, so they stay out of the precache.
- PWA: `vite-plugin-pwa` (`registerType: 'prompt'`, `injectManifest`) builds our service worker
  `src/sw/sw.ts` (own `tsconfig.sw.json`), which precaches every asset with parallel requests
  (ADR 0011), so the whole app works offline seconds after the first visit, and caches viewed
  Commons images at runtime (`commons-images`, ADR 0010);
  `app/pwa/PwaStatus.tsx` shows the offline banner and the update toast (only on a page a service
  worker serves). Toasts sit above the bottom bar and the docks (`data-dock`, pinned to the
  window bottom in focus mode); one without an action lets taps through. Tests alias `virtual:pwa-register/react` to `src/test/stubs/`; `e2e/pwa.spec.ts`
  publishes a "new deployment" into a copy of `dist/`.
- `pnpm deploy:pages` also writes `sitemap.xml` (`SITE_URL`, derived from the remote or
  `public/CNAME`) listing `/` and every static page, and adds its `Sitemap:` line to `robots.txt`.
- Components and features never import JSON from `content/data` directly — use `content/load.ts`.
  Content is parsed at build time by `scripts/content-plugin.ts` (ADR 0008), so `load.ts` never
  imports the content schemas at runtime; import `parseRef` & co. from `content/schema/refs`, not
  the schema barrel, in code on the first-load path. `signs` / `markings` hold no
  `description` / `explanation`: load them with `loadCatalogTexts()` (in a loader) or
  `useCatalogText(ref)` (`content/useCatalogText.ts`). Lesson ids and titles of every module are
  available without loading modules: `moduleOutline(moduleId)` and `lessonIndex`
  (`features/course/courseData.ts`); card, question and exam-question ids of every module and the
  glossary term ids are in `content/contentIndex.ts` (`moduleItems`, `glossaryTermIds`). Load all
  modules (`loadCourseData`) only where a screen shows their texts — never on `/`, `/review`,
  `/exam` or `/stats`. Import `glossary` from `content/glossary.ts` (its own chunk).
- First load (ADR 0009): the entry chunk holds only the shell — `vendor` / `shell` groups in
  `vite.config.ts` (extend `ENTRY_SHELL` when the layout starts using another shared module).
  Keep `content/load.ts`, the content index and classic Zod out of it: the progress schemas use
  `zod/mini`, content field schemas live in `content/schema/fields.ts`, and the layout imports
  content-dependent code lazily. Check the entry's `modulepreload` links in `dist/index.html` after
  such changes.
- Unit tests sit next to the code (`*.test.ts(x)`); user journeys go to `e2e/`. Timers in e2e
  use `page.clock`, never real waits. Long click-through journeys that do not test the PWA or motion
  run with `test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' })` (as
  `e2e/trainers.spec.ts`): entry animations make every click wait for stability, and the
  first-visit precache competes for CPU under parallel workers. Seed learner progress with the builders of `e2e/progress.ts`
  (`emptyProgress`, `completedCourse`, `openWithProgress`). Browser code in specs must not need DOM types (the e2e
  tsconfig has none): use `globalThis` or a string script.
- Keyboard in quizzes and trainers goes through `useQuizKeys` (digits pick, Enter checks /
  continues). A control that unmounts on its own action (flip, «Далі», rating) hands focus to the
  next thing to read or press, so Tab never falls back to the top of the page.
- Navigation: 5 items (Курс `/`, Практика `/review`, Правила, Знаки, Іспит) plus search and
  settings in the top bar; bottom bar < 768 px, rail 768–1023 px, sidebar ≥ 1024 px. Routes follow
  `paths.ts` (the architecture's URLs), not the design ticket's draft route list. The highlighted
  item of a nested screen comes from `app/layout/navSection.ts`; a new top-level URL goes there.
- Questions: render with `components/Quiz` — `QuestionView` (every type, `revealed`/`locked`
  states), `CheckStep` (practice: «Перевірити» → `FeedbackPanel`), `QuizRunner` (a practice
  session over a question list). Answers are `string | string[] | boolean` and graded only by
  `grading.ts` (`isCorrect`). Every frame carries `data-question-id` (e2e helpers in `e2e/quiz.ts`
  answer from the content JSON by it). XP amounts live in `progress/xp.ts`.
- Focus mode (lessons, tests, exam, mistakes session): give the route `handle: { focus: true }` in
  `routes.tsx`; `AppLayout` then hides the navigation and narrows the column.
- Links: in-app links from content (rule points, signs, markings, terms — in text, explanations,
  popovers, the rule dialog) go through `ContentLink` / `useContentLinkProps`
  (`components/ContentLink/`); external links always use `ExternalLink` (new tab, icon, screen
  reader note). On focus-mode routes and routes with `handle: { newTabLinks: true }` (review
  session) `AppLayout` provides `NewTabLinksContext`, so content links open in a new tab and the
  session keeps its place; session controls («Далі», «Назад», «Вийти») stay in the tab.
- An unfinished lesson is saved per lesson in device storage (`pdr.lessonRun.<lessonId>`,
  `features/lessons/lessonRunStorage.ts`) on every step and cleared on completion or «Почати
  спочатку»; `lessonSession.ts` serializes it (`serializeLesson` / `restoreLesson`) and drops it
  silently when the lesson's step sequence changed. The session keeps `position` (on screen) and
  `furthest` (reached): «Назад» revisits steps, answered checks show revealed and cannot earn XP
  again.
- Motivation (ADR 0007) lives in `features/stats`: streak, daily goal, levels, exam readiness,
  weak topics and the dashboard's next step are pure functions of the progress (`streak.ts`,
  `level.ts`, `readiness.ts`, `topics.ts`, `nextStep.ts`); never store them. Screens that show
  today's numbers take the time from `useToday` (`app/useToday.ts`), which turns to
  the new day at local midnight while the page stays open. The home page `/`
  renders `Dashboard` above the course map. Add an achievement to `ACHIEVEMENTS` with a `measure`;
  `trackAchievements` unlocks it once and the celebration dialog shows outside focus mode; the
  queue (`stats/celebrations.ts`) survives reloads until the dialog is closed.
- Onboarding (`features/onboarding`): the loader of `/` (`welcomeRedirect`, lazy apart from the
  course map) redirects to `/welcome` while the progress
  holds no learning activity and `pdr.onboardingSeen` is unset; the welcome screen sets it on
  mount, so it shows once. Playwright's default `storageState` sets it, so specs start on `/`;
  `e2e/onboarding.spec.ts` clears it. Unit route tests call `markOnboardingSeen()` likewise.
- The exam in progress is kept in `sessionStorage['pdr.exam.run']` (`features/exam/runStorage.ts`)
  so a reload resumes it with the same timer; only the finished attempt goes into the progress
  (`recordExamAttempt`). The exam ends at the third mistake, on timeout or when finished.
  `pickExamQuestions` spreads the 20 questions over the topics (the module prefix of the id);
  time running out fails a run only while questions are still open, and an attempt never
  lasts longer than 20 minutes.
- Accessibility is part of done: keyboard operable, labelled controls, visible focus, alt text.
  Check it in e2e with axe (`@axe-core/playwright`, WCAG 2.1 AA): `e2e/course-a11y.spec.ts`
  covers the learning screens in both themes (extend it when a screen joins the learning path),
  `e2e/practice.spec.ts` the practice and trainer screens, `e2e/exam.spec.ts` the exam and
  mistakes screens, `e2e/motivation.spec.ts` the dashboard, statistics and achievements, `e2e/shell.spec.ts` the shell, settings, sources and not-found screens.

## Content

Everything lives in `src/content/data/` as JSON validated by the schemas in
`src/content/schema/` (ADR 0002):

| File                                                    | Content                                                                                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `rules/NN.json`                                         | one rules section (`01`…`35`), generated: points `{ id, text, items?, tail?, note?, images? }`                                     |
| `glossary.json`                                         | terms of point 1.10: `{ id, term, forms[], definition, ref: "p:1.10" }`                                                            |
| `catalog/signs.json`                                    | sign groups 1–7 and signs `{ id: "2.1", group, name, image, description, rules[] }`                                                |
| `catalog/markings.json`                                 | markings `{ id: "1.1", group: horizontal/vertical, … }`                                                                            |
| `catalog/traffic-lights.json`, `catalog/regulator.json` | signals for the reader and trainers                                                                                                |
| `attributions.json`                                     | sign images that are not public domain, and every Commons illustration (`images`) with author, license, size (shown on `/sources`) |
| `course/course.json`                                    | module order, what each module covers, `requires`                                                                                  |
| `course/modules/<moduleId>.json`                        | lessons, mnemonics, cards, questions of one module                                                                                 |
| `media/{signs,markings,signals,illustrations}/`         | images referenced by `image` / `media.src`                                                                                         |

- **Refs** link content: `p:10.3`, `sec:10`, `sign:2.1`, `mark:1.1`, `term:<slug>`, `light:<slug>`,
  `reg:<slug>`. In text write `[пункт 10.3](p:10.3)`; `**bold**` and blank-line paragraphs are the
  only other markup.
- **Ids**: rule points use their official number (must start with the section number); signs and
  markings their official code; terms and signals a Latin slug; learning items
  `<moduleId>.<slug>`. Ids are permanent — progress is keyed by them. Never rename or reuse one;
  to retire an item, delete it.
- Every lesson step, card, mnemonic and question needs at least one ref to what it teaches; every
  explanation should link the rule point.
- Question types: `single` (`answer`), `multiple` (`answers`), `boolean` (`answer`), `order`
  (`items` in the correct order). Image questions add `media` (`{ "ref": "sign:2.1" }` or
  `{ "src": "illustrations/x.svg", "alt": "…" }` or a Commons photo `{ "commons": "File title.jpg", "alt": "…" }`);
  situational questions add `situation`.
  `exam: false` keeps a question out of the exam simulation.
- `rules/NN.json` and `glossary.json` are generated by `pnpm content:import-rules` (ADR 0006) from
  the committed snapshot `scripts/rules-import/snapshot.json`; never hand-edit them — fix the
  converter (`scripts/rules-import/convert.ts`) and re-run. Only glossary `forms` and `image` are curated: the
  importer keeps the existing forms and image of a term id. Add only inflections that occur verbatim in
  `rules/*.json` and are used in the term's sense (a data test checks they occur). A point is `text` (before the sub-items), `items`
  (`а)`, `б)` … with `images?` and `note?` — a note printed between sub-items), `tail` (paragraphs
  after the sub-items) and `note` (`{ title: «Примітка» | «Примітки», text }` after the last sub-item).
  Source images that only hold text (the tables of point 22.5) are transcribed by image URL in
  `scripts/rules-import/image-texts.ts` and imported as text instead of the image. Errors of the
  source text (typos, swapped sign names) are corrected per point in
  `scripts/rules-import/source-fixes.ts`; the import warns when a fix no longer matches the source.
- Sections 33 and 34 have `kind: "signs"` / `"markings"`: their points hold the official text per
  sign group / marking kind (`33.1`…`33.7`, `34.1`, `34.2`); per-sign entries with images live in
  the catalogs. A `sign:`/`mark:` ref the rules text uses is accepted with a warning until the
  catalog lists that code; any other unresolved ref is an error, except that a `p:`/`sec:` ref into
  a rules section whose `rules/NN.json` does not exist is only a warning.
- To add content: edit/add the JSON file, add media files (`pnpm media:optimize`), run
  `pnpm content:coverage`, and keep `pnpm content:validate` at zero errors.
- Coverage: every rule point of a module's sections needs a lesson step and a card or question;
  repealed points («Виключено…») are skipped. Signs and markings need a lesson mention only —
  the recognition trainer generates their practice from the catalogs, so don't write
  «name this sign» questions; write situational ones instead.
- Photos (glossary term `image`, lesson/card/question `media.commons`) are shown by URL from
  Wikimedia Commons, never committed (ADR 0010): list each file in `attributions.json` `images`
  (size, author, free license), write a Ukrainian `alt`, render with `components/MediaImage`
  (lazy, no referrer, placeholder when it fails), and run `pnpm content:check-images`. Selection
  rules are in `docs/content-sources.md`. E2e specs import `test` from `e2e/fixtures.ts`, which
  answers Commons requests locally.
- Catalogs (`catalog/*.json`) are complete for sections 33/34 and points 8.7–8.9; sources and
  licenses of texts and images are in `docs/content-sources.md` — update it with every new image
  set. Every image that is not public domain gets an entry in `attributions.json` (the in-app
  «Джерела та ліцензії» page renders it); never list them by hand elsewhere.

## Decisions

See `docs/decisions/`: 0001 stack, 0002 content format, 0003 learning model, 0004 progress
storage, 0005 release without CI, 0006 rules import, 0007 motivation model, 0008 content at
build time, 0009 entry chunk and content index, 0010 Commons images by URL, 0011 service worker
with parallel precache.
