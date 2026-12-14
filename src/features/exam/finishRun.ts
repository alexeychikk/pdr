import type { Question } from '../../content/schema';
import { flushProgress, useProgressStore } from '../../progress/store';
import { recordExamAttempt } from './examProgress';
import { attemptId, type ExamRun, finishExam } from './examSession';
import { clearExamRun } from './runStorage';

/** Ends the run: stores the attempt in the progress, drops the run and returns the attempt id. */
export function storeFinishedRun(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
  timedOut: boolean,
): string {
  const attempt = finishExam(run, questions, new Date(), timedOut);
  useProgressStore
    .getState()
    .update((progress, at) => recordExamAttempt(progress, attempt, questions, at));
  flushProgress();
  clearExamRun();
  return attemptId(attempt);
}
