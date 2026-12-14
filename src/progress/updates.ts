import { localDayKey } from './exportImport';
import { passesModuleTest } from './moduleCompletion';
import type { DailyActivity, Progress } from './schema';

/** Pure progress transitions used by the store; each returns a new document. */

/** Consecutive correct answers in the mistakes mode that take a question out of the queue. */
export const MISTAKE_CLEAR_STREAK = 2;

export function touch(progress: Progress, now: Date): Progress {
  return { ...progress, updatedAt: now.toISOString() };
}

export function withDaily(
  progress: Progress,
  now: Date,
  change: (day: DailyActivity) => DailyActivity,
): Progress['daily'] {
  const key = localDayKey(now);
  const day = progress.daily[key] ?? { xp: 0, answered: 0, correct: 0, reviews: 0 };
  return { ...progress.daily, [key]: change(day) };
}

export function toggleBookmark(progress: Progress, ref: string, now: Date): Progress {
  const bookmarks = progress.bookmarks.includes(ref)
    ? progress.bookmarks.filter((item) => item !== ref)
    : [ref, ...progress.bookmarks];
  return touch({ ...progress, bookmarks }, now);
}

export function setSectionRead(
  progress: Progress,
  section: number,
  read: boolean,
  now: Date,
): Progress {
  const key = String(section);
  const others = Object.fromEntries(
    Object.entries(progress.readSections).filter(([entry]) => entry !== key),
  );
  const readSections = read ? { ...others, [key]: now.toISOString() } : others;
  return touch({ ...progress, readSections }, now);
}

export function startModule(progress: Progress, moduleId: string, now: Date): Progress {
  const current = progress.modules[moduleId] ?? {};
  if (current.startedAt) return progress;
  return touch(
    {
      ...progress,
      modules: { ...progress.modules, [moduleId]: { ...current, startedAt: now.toISOString() } },
    },
    now,
  );
}

export function completeLesson(
  progress: Progress,
  lessonId: string,
  moduleId: string,
  now: Date,
): Progress {
  const started = startModule(progress, moduleId, now);
  if (started.lessons[lessonId]) return started;
  return touch({ ...started, lessons: { ...started.lessons, [lessonId]: now.toISOString() } }, now);
}

/**
 * Records a module-test score (0..1). Completes the module when it passes the threshold of the
 * learning model: ≥ 80 % with every lesson done, or ≥ 90 % to test out early.
 */
export function recordModuleTest(
  progress: Progress,
  moduleId: string,
  score: number,
  allLessonsCompleted: boolean,
  now: Date,
): Progress {
  const started = startModule(progress, moduleId, now);
  const current = started.modules[moduleId] ?? {};
  const bestTestScore = Math.max(current.bestTestScore ?? 0, score);
  const passes = passesModuleTest(score, allLessonsCompleted);
  const completedAt = current.completedAt ?? (passes ? now.toISOString() : undefined);
  return touch(
    {
      ...started,
      modules: {
        ...started.modules,
        [moduleId]: { ...current, bestTestScore, ...(completedAt ? { completedAt } : {}) },
      },
    },
    now,
  );
}

export function completeModule(progress: Progress, moduleId: string, now: Date): Progress {
  const current = progress.modules[moduleId] ?? {};
  if (current.completedAt) return progress;
  return touch(
    {
      ...progress,
      modules: {
        ...progress.modules,
        [moduleId]: {
          ...current,
          startedAt: current.startedAt ?? now.toISOString(),
          completedAt: now.toISOString(),
        },
      },
    },
    now,
  );
}

export interface AnswerOptions {
  /** The answer was given in the mistakes mode, where correct streaks clear the queue. */
  mistakesMode?: boolean;
}

/** Records an answer: question stats, daily counters and the mistakes queue. */
export function recordAnswer(
  progress: Progress,
  questionId: string,
  correct: boolean,
  now: Date,
  { mistakesMode = false }: AnswerOptions = {},
): Progress {
  const timestamp = now.toISOString();
  const stats = progress.questions[questionId];
  const questions = {
    ...progress.questions,
    [questionId]: {
      attempts: (stats?.attempts ?? 0) + 1,
      correct: (stats?.correct ?? 0) + (correct ? 1 : 0),
      lastAnsweredAt: timestamp,
      lastCorrect: correct,
    },
  };
  const queued = progress.mistakes[questionId];
  let mistakes = progress.mistakes;
  if (!correct) {
    mistakes = { ...mistakes, [questionId]: { addedAt: queued?.addedAt ?? timestamp, streak: 0 } };
  } else if (queued && mistakesMode) {
    const streak = queued.streak + 1;
    mistakes =
      streak >= MISTAKE_CLEAR_STREAK
        ? Object.fromEntries(Object.entries(mistakes).filter(([id]) => id !== questionId))
        : { ...mistakes, [questionId]: { ...queued, streak } };
  }
  const daily = withDaily(progress, now, (day) => ({
    ...day,
    answered: day.answered + 1,
    correct: day.correct + (correct ? 1 : 0),
  }));
  return touch({ ...progress, questions, mistakes, daily }, now);
}

export function addXp(progress: Progress, amount: number, now: Date): Progress {
  if (amount === 0) return progress;
  const daily = withDaily(progress, now, (day) => ({ ...day, xp: day.xp + Math.round(amount) }));
  return touch({ ...progress, daily }, now);
}

export function updateSettings(
  progress: Progress,
  settings: Partial<Progress['settings']>,
  now: Date,
): Progress {
  return touch({ ...progress, settings: { ...progress.settings, ...settings } }, now);
}
