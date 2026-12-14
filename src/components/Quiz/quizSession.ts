import { shuffled } from './grading';

/** A run of practice questions (module test, topic test, mistakes): one answer per question. */
export interface QuizSession {
  queue: string[];
  position: number;
  /** Question id → whether it was answered correctly. */
  results: Record<string, boolean>;
}

export const MODULE_TEST_SIZE = 10;

export function startQuiz(questionIds: readonly string[]): QuizSession {
  return { queue: [...questionIds], position: 0, results: {} };
}

/** Random questions for a module or topic test. */
export function pickTestQuestions(
  questionIds: readonly string[],
  count: number = MODULE_TEST_SIZE,
  random: () => number = Math.random,
): string[] {
  return shuffled(questionIds, random).slice(0, count);
}

export function currentQuestion(session: QuizSession): string | undefined {
  return session.queue[session.position];
}

export function isQuizFinished(session: QuizSession): boolean {
  return session.position >= session.queue.length;
}

export function recordQuizAnswer(session: QuizSession, correct: boolean): QuizSession {
  const id = currentQuestion(session);
  if (id === undefined) return session;
  return { ...session, results: { ...session.results, [id]: correct } };
}

export function advanceQuiz(session: QuizSession): QuizSession {
  return { ...session, position: Math.min(session.position + 1, session.queue.length) };
}

/** Moves the current question to the end of the session (no-op when it is the last one left). */
export function skipQuestion(session: QuizSession): QuizSession {
  const id = currentQuestion(session);
  if (id === undefined || session.position >= session.queue.length - 1) return session;
  const queue = [...session.queue];
  queue.splice(session.position, 1);
  queue.push(id);
  return { ...session, queue };
}

export function quizScore(session: QuizSession): { correct: number; total: number; share: number } {
  const total = session.queue.length;
  const correct = Object.values(session.results).filter(Boolean).length;
  return { correct, total, share: total === 0 ? 0 : correct / total };
}
