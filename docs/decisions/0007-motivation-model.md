# 0007. Motivation model: streak, daily goal, levels, readiness, achievements

Status: accepted (2026-12-14)

## Decision

- Everything is derived from the progress document (ADR 0004); only achievement unlock times are
  stored (`progress.achievements`). No schema change was needed.
- **Days** are local calendar days (`localDayKey`). A day is active once it has ≥ 1 XP. The
  **streak** counts consecutive active days ending today, or ending yesterday while today has no
  XP yet (then the dashboard warns that the streak is at risk). Day arithmetic uses local noon so
  daylight-saving changes never skip or repeat a day. Screens showing today's goal and
  streak turn to the new day at local midnight while they stay open (`useToday`).
- **Daily goal** = today's XP against `settings.dailyGoalXp` (20 / 50 / 100 XP ↔ 5 / 10 / 20 min).
- **Levels**: one level per 250 XP of total XP (sum of `daily[*].xp`).
- **Exam readiness** = 70 % the share of correct answers in the last 3 exam attempts + 30 % the
  share of completed course modules; unknown until the first exam. Shown on the dashboard and on «Статистика».
- **Weak topics**: course modules (their questions) and sign groups (trainer drills of their
  signs) with ≥ 5 answers and at least one wrong answer, lowest accuracy first. «Тренувати» opens
  the module's topic test or the sign quiz of the group.
- **Next step** on the dashboard: the current module's next lesson, else its test; once every
  module is completed — the mistakes queue, then today's review, then the exam.
- **Achievements** are defined in `features/stats/achievements.ts` with a measurable condition
  (`current / target`). `trackAchievements` (started by `AppLayout`) checks them on every progress
  change and stores each unlock once; the «Нове досягнення!» dialog waits until the learner
  leaves focus mode. Achievement ids are permanent, like content ids.

## Why

Deriving instead of storing keeps export/import, reset and migrations trivial and makes past
activity count retroactively. Checking achievements on progress changes, rather than inside each
feature, keeps features unaware of the motivation layer.
