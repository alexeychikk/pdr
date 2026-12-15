# Design system

Durable UI rules for the PDR learning app. Tokens live in `src/styles/tokens.css`; per-screen
specifications live on the design ticket, not here.

## Tokens

- Components read only CSS variables from `tokens.css` — no raw hex, px font sizes or ad-hoc
  shadows in component styles. Add a token before adding a one-off value.
- Theme: `<html data-theme="light|dark">` is always set. The user setting is `system | light | dark`
  (default `system`); an inline script in `index.html` resolves it via
  `matchMedia('(prefers-color-scheme: dark)')` before first paint and listens for changes.
- Breakpoints (CSS variables cannot be used in media queries, so these are the canonical values):
  `sm 480px`, `md 768px`, `lg 1024px`, `xl 1280px`. Mobile-first: base styles target < 480px.
- Spacing is a 4 px grid (`--space-*`). Screen padding: `--space-4` mobile, `--space-6` ≥ md,
  `--space-8` ≥ lg.

## Colour usage

| Purpose                                | Token                                                               |
| -------------------------------------- | ------------------------------------------------------------------- |
| Page background / cards / inset areas  | `--color-bg` / `--color-surface` / `--color-surface-2`              |
| Decorative dividers only               | `--color-border` (below 3:1 — never the only boundary of a control) |
| Input, option and checkbox boundaries  | `--color-border-strong` (≥ 3:1)                                     |
| Primary action, current item, progress | `--color-primary` + `--color-on-primary`                            |
| Correct / wrong / caution feedback     | `--color-success*` / `--color-danger*` / `--color-warning*`         |
| XP, streak, achievements only          | `--color-accent` + `--color-on-accent`                              |
| Traffic light / regulator simulators   | `--color-signal-*` (same in both themes)                            |

- Text on a `*-soft` background always uses the matching `--color-on-*-soft`.
- Never convey state by colour alone: correct/wrong answers also carry an icon (✓ / ✕) and a text
  label ("Правильно" / "Неправильно"); locked modules carry a lock icon and the word "Заблоковано".
- All pairs above are WCAG AA (normal text ≥ 4.5:1, UI boundaries and focus ≥ 3:1) in both themes;
  re-check contrast when changing a colour token.

## Typography

- System font stack (`--font-sans`, full Cyrillic coverage, no web-font download, works offline).
- Body 16 px (`--font-size-md`); question text and rule reader 18 px (`--font-size-lg`) with
  `--line-height-reading`, max width `--measure-reading`.
- Use `font-variant-numeric: tabular-nums` for timers, counters, scores and rule numbers.
- Rule references are written as `п. 10.3` (clause) and `знак 2.1` (sign), with a non-breaking space.

## Components and interaction

- Minimum touch target `--size-touch-target` (44 px) for every interactive element, including
  glossary terms (expand the hit area with padding, not the text size).
- Focus: `:focus-visible { outline: none; box-shadow: var(--focus-ring); }` on every interactive
  element. Never remove focus without this replacement.
- Fixed bars must not hide what is scrolled into view or focused: `html` reserves the bottom
  navigation with `scroll-padding-bottom` (< md); content anchors offset the sticky top bar with
  `scroll-margin-top`.
- Action docks (the sticky «Відповісти» / «Перевірити» / «Далі» bar and the feedback panel) carry
  `data-dock`; in focus mode the layout pins them to the bottom of the window even under a short
  question, so toasts, which float just above the dock height, never cover their buttons.
- Buttons: `primary` (filled), `secondary` (surface + strong border), `ghost` (text only),
  `danger` (filled danger). Sizes `sm 36px`, `md 44px`, `lg 52px` (lesson/exam CTA). Disabled:
  opacity 0.5, `cursor: not-allowed`, still focusable via `aria-disabled` when a reason tooltip
  is shown.
- Answer options are full-width rows (min height 52 px) with a leading marker (radio, checkbox,
  letter key А/Б/В/Г) and support number keys 1–9 as shortcuts on desktop.
- Popovers (glossary, sign cards): hover with 300 ms delay on pointer devices, tap on touch,
  focus + Enter on keyboard; on < md they open as a bottom sheet. Escape closes and returns focus.
- Modals and bottom sheets trap focus, close on Escape and overlay click (except the exam-finish
  confirmation, which needs an explicit choice).
- Live regions: answer feedback and timer warnings are announced via `aria-live="polite"`;
  the "1 minute left" exam warning uses `assertive`.

## Motion

- Durations and easings come from `--duration-*` / `--ease-*`; under `prefers-reduced-motion`
  all durations become 0, so animations must be built so that the end state is correct with 0 ms.
- Standard patterns: screen enter = fade + 8 px slide up (`--duration-base`, `--ease-enter`);
  correct answer = option scale 1 → 1.02 → 1 (`--duration-fast`); wrong answer = horizontal
  shake 3 × 4 px (`--duration-slow`); card flip = 3D `rotateY` 180° (`--duration-slow`, falls
  back to crossfade with reduced motion); XP gain = "+10 XP" chip floats up and fades
  (`--duration-celebrate`); progress bars animate width (`--duration-slow`).
- No looping animation except loading skeleton shimmer and the active traffic-light blink.

## Content tone

- Ukrainian, polite "ви" form for instructions ("Оберіть відповідь", "Перевірте себе"); buttons
  use infinitive verbs ("Перевірити", "Далі", "Почати іспит"). Never "ти".
- Feedback is encouraging and short; the explanation always ends with a rule link (`п. 16.11`).
