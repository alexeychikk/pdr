import { z } from 'zod/mini';
import type { ExamRun } from './examSession';

/**
 * The exam in progress lives in session storage, not in the learner progress: it is transient,
 * survives a reload of the tab (with the same timer) and is dropped when the tab closes.
 */
export const EXAM_RUN_STORAGE_KEY = 'pdr.exam.run';

const answerSchema = z.union([z.string(), z.array(z.string()), z.boolean()]);

const runSchema = z.object({
  startedAt: z.iso.datetime(),
  questionIds: z.array(z.string()).check(z.minLength(1)),
  answers: z.record(z.string(), answerSchema),
  skipped: z.array(z.string()),
  current: z.int().check(z.nonnegative()),
  practice: z.boolean(),
});

export function loadExamRun(): ExamRun | undefined {
  try {
    const raw = sessionStorage.getItem(EXAM_RUN_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = runSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function saveExamRun(run: ExamRun): void {
  try {
    sessionStorage.setItem(EXAM_RUN_STORAGE_KEY, JSON.stringify(run));
  } catch {
    // Without session storage the exam still works; it just cannot survive a reload.
  }
}

export function clearExamRun(): void {
  try {
    sessionStorage.removeItem(EXAM_RUN_STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
}
