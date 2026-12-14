import type { Lesson, LessonStep } from '../../content/schema';

export interface LessonItem {
  step: LessonStep;
  /** A check repeated at the end because it was answered wrongly. */
  retry: boolean;
}

/** Progress through one lesson: steps in order, failed checks re-queued at the end. */
export interface LessonSession {
  items: LessonItem[];
  position: number;
  /** Check question id → correct on the first attempt. */
  firstTry: Record<string, boolean>;
  /** Correct answers given in this session (first tries and retries). */
  correctAnswers: number;
}

export function startLesson(lesson: Lesson): LessonSession {
  return {
    items: lesson.steps.map((step) => ({ step, retry: false })),
    position: 0,
    firstTry: {},
    correctAnswers: 0,
  };
}

export function currentItem(session: LessonSession): LessonItem | undefined {
  return session.items[session.position];
}

export function isLessonFinished(session: LessonSession): boolean {
  return session.position >= session.items.length;
}

export function advanceLesson(session: LessonSession): LessonSession {
  return { ...session, position: Math.min(session.position + 1, session.items.length) };
}

/**
 * Records the answer to the current check. A wrong answer re-queues the check at the end of the
 * lesson, so the lesson completes only once every check was eventually answered correctly.
 */
export function answerCheck(session: LessonSession, correct: boolean): LessonSession {
  const item = currentItem(session);
  if (item?.step.type !== 'check') return session;
  const questionId = item.step.question;
  const firstTry =
    questionId in session.firstTry
      ? session.firstTry
      : { ...session.firstTry, [questionId]: correct };
  return {
    ...session,
    firstTry,
    correctAnswers: session.correctAnswers + (correct ? 1 : 0),
    items: correct ? session.items : [...session.items, { step: item.step, retry: true }],
  };
}

export function lessonAccuracy(session: LessonSession): { correct: number; total: number } {
  const results = Object.values(session.firstTry);
  return { correct: results.filter(Boolean).length, total: results.length };
}
