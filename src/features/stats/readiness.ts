import type { ExamAttempt } from '../../progress/schema';

/** Recent exams that count for the readiness estimate. */
export const READINESS_EXAMS = 3;
const EXAM_WEIGHT = 0.7;

/** Correct answers of an attempt; questions left unanswered (stopped exam, timeout) count as wrong. */
export function examCorrect(attempt: ExamAttempt): number {
  const answered = attempt.questionIds.filter((id) => attempt.answers[id] !== undefined).length;
  return Math.max(0, answered - attempt.mistakes);
}

export interface ExamReadiness {
  /** 0..100, undefined until the first exam. */
  percent?: number;
  /** 0..1 share of correct answers in the recent exams. */
  examScore?: number;
  /** 0..1 share of completed course modules. */
  coverage: number;
  lastAttempt?: ExamAttempt;
}

/**
 * Readiness = 70 % the share of correct answers in the last 3 exams + 30 % the share of completed
 * course modules (ADR 0007).
 */
export function examReadiness(
  exams: readonly ExamAttempt[],
  completedModules: number,
  totalModules: number,
): ExamReadiness {
  const coverage = totalModules === 0 ? 0 : completedModules / totalModules;
  const recent = exams.slice(-READINESS_EXAMS).filter((exam) => exam.questionIds.length > 0);
  const lastAttempt = exams.at(-1);
  const base = { coverage, ...(lastAttempt ? { lastAttempt } : {}) };
  if (recent.length === 0) return base;
  const examScore =
    recent.reduce((sum, exam) => sum + examCorrect(exam) / exam.questionIds.length, 0) /
    recent.length;
  return {
    ...base,
    examScore,
    percent: Math.round((EXAM_WEIGHT * examScore + (1 - EXAM_WEIGHT) * coverage) * 100),
  };
}
