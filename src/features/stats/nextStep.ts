import type { ModuleState } from '../course/moduleStatus';

export type NextStep =
  | { kind: 'lesson'; moduleId: string; lessonId: string; started: boolean }
  | { kind: 'module-test'; moduleId: string }
  | { kind: 'mistakes'; count: number }
  | { kind: 'review'; count: number }
  | { kind: 'exam' };

export interface NextStepInput {
  modules: readonly ModuleState[];
  /** Cards due or new in today's review queue. */
  reviewCount: number;
  mistakesCount: number;
}

/**
 * The most useful thing to do next: the current module's next lesson or its test (modules
 * without lessons yet are skipped); once no module is open any more — fix mistakes, then review, then the exam.
 */
export function nextStep({ modules, reviewCount, mistakesCount }: NextStepInput): NextStep {
  const current = modules.find(
    (state) => state.status !== 'completed' && state.status !== 'locked' && !state.empty,
  );
  if (current) {
    if (current.nextLessonId !== undefined) {
      return {
        kind: 'lesson',
        moduleId: current.id,
        lessonId: current.nextLessonId,
        started: current.completedLessons > 0,
      };
    }
    return { kind: 'module-test', moduleId: current.id };
  }
  if (mistakesCount > 0) return { kind: 'mistakes', count: mistakesCount };
  if (reviewCount > 0) return { kind: 'review', count: reviewCount };
  return { kind: 'exam' };
}
