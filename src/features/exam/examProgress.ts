import { isCorrect } from '../../components/Quiz/grading';
import type { Question } from '../../content/schema';
import type { ExamAttempt, Progress } from '../../progress/schema';
import { addXp, recordAnswer } from '../../progress/updates';
import { XP } from '../../progress/xp';

/** Attempts kept in the history (oldest dropped first). */
export const EXAM_HISTORY_LIMIT = 50;

/**
 * Stores a finished attempt: appends it to the history, records every given answer (wrong ones
 * enter the mistakes queue) and awards XP for a pass.
 */
export function recordExamAttempt(
  progress: Progress,
  attempt: ExamAttempt,
  questions: ReadonlyMap<string, Question>,
  now: Date,
): Progress {
  let next: Progress = {
    ...progress,
    exams: [...progress.exams, attempt].slice(-EXAM_HISTORY_LIMIT),
  };
  for (const id of attempt.questionIds) {
    const question = questions.get(id);
    const answer = attempt.answers[id];
    if (!question || answer === undefined) continue;
    next = recordAnswer(next, id, isCorrect(question, answer), now);
  }
  return addXp(next, attempt.passed ? XP.examPassed : 0, now);
}
