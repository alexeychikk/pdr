import { scheduleAnswer } from '../../progress/srs';
import type { Progress } from '../../progress/schema';
import { touch, withDaily } from '../../progress/updates';

/** XP for a correct trainer answer (same as a quiz answer). */
export const TRAINER_ANSWER_XP = 2;

/**
 * Records a trainer answer about a catalog entry (`sign:2.1`, `light:vehicle-red`): answer
 * statistics under its ref, today's counters and XP, and its spaced-repetition schedule, so a
 * mistake brings the entry back in today's review.
 */
export function recordDrill(
  progress: Progress,
  ref: string,
  correct: boolean,
  now: Date,
): Progress {
  const stats = progress.questions[ref];
  const questions = {
    ...progress.questions,
    [ref]: {
      attempts: (stats?.attempts ?? 0) + 1,
      correct: (stats?.correct ?? 0) + (correct ? 1 : 0),
      lastAnsweredAt: now.toISOString(),
      lastCorrect: correct,
    },
  };
  const daily = withDaily(progress, now, (day) => ({
    ...day,
    answered: day.answered + 1,
    correct: day.correct + (correct ? 1 : 0),
    xp: day.xp + (correct ? TRAINER_ANSWER_XP : 0),
  }));
  return scheduleAnswer(touch({ ...progress, questions, daily }, now), ref, correct, now);
}

/** Share of correct answers over the given refs; undefined when none was answered yet. */
export function accuracy(
  questions: Progress['questions'],
  refs: readonly string[],
): { correct: number; attempts: number } {
  let correct = 0;
  let attempts = 0;
  for (const ref of refs) {
    const stats = questions[ref];
    if (!stats) continue;
    correct += stats.correct;
    attempts += stats.attempts;
  }
  return { correct, attempts };
}
