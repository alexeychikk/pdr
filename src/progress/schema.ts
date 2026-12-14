import { z } from 'zod/mini';

/**
 * Learner progress, stored in the browser and exported to a file. This is the contract every
 * feature writes through the progress store; bump PROGRESS_SCHEMA_VERSION and add a migration
 * for any change that old documents would not satisfy.
 */
export const PROGRESS_SCHEMA_VERSION = 1;
export const PROGRESS_STORAGE_KEY = 'pdr.progress';

const isoDate = z.iso.datetime();
const dayKey = z.iso.date();

/** FSRS memory state of one reviewable item (ts-fsrs `Card` with dates as ISO strings). */
export const srsStateSchema = z.object({
  due: isoDate,
  stability: z.number(),
  difficulty: z.number(),
  elapsedDays: z.number(),
  scheduledDays: z.number(),
  learningSteps: z.int(),
  reps: z.int(),
  lapses: z.int(),
  /** 0 New, 1 Learning, 2 Review, 3 Relearning (ts-fsrs `State`). */
  state: z.int().check(z.minimum(0), z.maximum(3)),
  lastReview: z.optional(isoDate),
});

export const moduleProgressSchema = z.object({
  startedAt: z.optional(isoDate),
  /** Best module-test score, share of correct answers 0..1. */
  bestTestScore: z.optional(z.number().check(z.minimum(0), z.maximum(1))),
  completedAt: z.optional(isoDate),
});

export const questionStatsSchema = z.object({
  attempts: z.int(),
  correct: z.int(),
  lastAnsweredAt: isoDate,
  lastCorrect: z.boolean(),
});

export const examAttemptSchema = z.object({
  startedAt: isoDate,
  finishedAt: isoDate,
  questionIds: z.array(z.string()),
  /** Question id → chosen answer as the renderer serialises it; absent = unanswered. */
  answers: z.record(z.string(), z.unknown()),
  mistakes: z.int(),
  passed: z.boolean(),
  reason: z.enum(['finished', 'too-many-mistakes', 'timeout']),
});

export const dailyActivitySchema = z.object({
  xp: z.int(),
  answered: z.int(),
  correct: z.int(),
  reviews: z.int(),
  /** New spaced-repetition items introduced that day (capped by `settings.newCardsPerDay`). */
  newItems: z.optional(z.int()),
});

export const progressSchema = z.object({
  schemaVersion: z.literal(PROGRESS_SCHEMA_VERSION),
  createdAt: isoDate,
  updatedAt: isoDate,
  /** Course module id → state. Lock/unlock is derived from this and `course.json`, never stored. */
  modules: z.record(z.string(), moduleProgressSchema),
  /** Lesson id → completion time. */
  lessons: z.record(z.string(), isoDate),
  /** Rules section number → time the learner marked it read. */
  readSections: z.record(z.string(), isoDate),
  /** Bookmarked content refs (`p:10.3`, `sign:2.1`), newest first. */
  bookmarks: z.array(z.string()),
  /** SRS key → memory state. Keys: `card:<id>`, `q:<id>`, or a catalog ref like `sign:2.1`. */
  srs: z.record(z.string(), srsStateSchema),
  /**
   * Question id → answer statistics across lessons, tests, exams and reviews. Trainer drills of a
   * catalog entry are keyed by its ref (`sign:2.1`, `light:vehicle-red`).
   */
  questions: z.record(z.string(), questionStatsSchema),
  /** Mistakes queue: question id → consecutive correct answers since the last mistake. */
  mistakes: z.record(z.string(), z.object({ addedAt: isoDate, streak: z.int() })),
  /** Newest last, capped at 50 attempts. */
  exams: z.array(examAttemptSchema),
  /** Local calendar day (`YYYY-MM-DD`) → activity, for goals, streaks and statistics. */
  daily: z.record(dayKey, dailyActivitySchema),
  /** Achievement id → unlock time. */
  achievements: z.record(z.string(), isoDate),
  settings: z.object({
    dailyGoalXp: z.int().check(z.positive()),
    newCardsPerDay: z.int().check(z.nonnegative()),
  }),
});

export type SrsState = z.infer<typeof srsStateSchema>;
export type ModuleProgress = z.infer<typeof moduleProgressSchema>;
export type QuestionStats = z.infer<typeof questionStatsSchema>;
export type ExamAttempt = z.infer<typeof examAttemptSchema>;
export type DailyActivity = z.infer<typeof dailyActivitySchema>;
export type Progress = z.infer<typeof progressSchema>;

export function createEmptyProgress(now: Date = new Date()): Progress {
  const timestamp = now.toISOString();
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
    modules: {},
    lessons: {},
    readSections: {},
    bookmarks: [],
    srs: {},
    questions: {},
    mistakes: {},
    exams: [],
    daily: {},
    achievements: {},
    settings: { dailyGoalXp: 50, newCardsPerDay: 20 },
  };
}
