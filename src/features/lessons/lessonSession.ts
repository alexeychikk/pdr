import { z } from 'zod/mini';
import type { Answer } from '../../components/Quiz/grading';
import type { Lesson, LessonStep } from '../../content/schema';

export interface LessonItem {
  step: LessonStep;
  /** A check repeated at the end because it was answered wrongly. */
  retry: boolean;
}

/** The answer given to a check item; it is shown again (revealed) when the learner steps back. */
export interface LessonAnswer {
  answer: Answer;
  correct: boolean;
}

/**
 * Progress through one lesson: steps in order, failed checks re-queued at the end. The learner
 * may step back to `position < furthest` to look at earlier steps; answered checks stay answered.
 */
export interface LessonSession {
  items: LessonItem[];
  /** The item on screen. */
  position: number;
  /** The item the learner has reached (the next one to work on). */
  furthest: number;
  /** Item index → the answer given to that check item. */
  answers: Record<number, LessonAnswer>;
  /** Check question id → correct on the first attempt. */
  firstTry: Record<string, boolean>;
  /** Correct answers given in this session (first tries and retries). */
  correctAnswers: number;
  /** Epoch milliseconds. */
  startedAt: number;
}

export function startLesson(lesson: Lesson, now = Date.now()): LessonSession {
  return {
    items: lesson.steps.map((step) => ({ step, retry: false })),
    position: 0,
    furthest: 0,
    answers: {},
    firstTry: {},
    correctAnswers: 0,
    startedAt: now,
  };
}

export function currentItem(session: LessonSession): LessonItem | undefined {
  return session.items[session.position];
}

/** The answer already given to the item on screen, if it is an answered check. */
export function currentAnswer(session: LessonSession): LessonAnswer | undefined {
  return session.answers[session.position];
}

export function isLessonFinished(session: LessonSession): boolean {
  return session.position >= session.items.length;
}

/** The learner did something worth resuming. */
export function isLessonStarted(session: LessonSession): boolean {
  return session.furthest > 0 || Object.keys(session.answers).length > 0;
}

export function advanceLesson(session: LessonSession): LessonSession {
  const position = Math.min(session.position + 1, session.items.length);
  return { ...session, position, furthest: Math.max(session.furthest, position) };
}

export function canStepBack(session: LessonSession): boolean {
  return session.position > 0 && !isLessonFinished(session);
}

export function stepBack(session: LessonSession): LessonSession {
  if (!canStepBack(session)) return session;
  return { ...session, position: session.position - 1 };
}

/**
 * Records the answer to the current check. A wrong answer re-queues the check at the end of the
 * lesson, so the lesson completes only once every check was eventually answered correctly. A
 * check that already has an answer keeps it.
 */
export function answerCheck(
  session: LessonSession,
  correct: boolean,
  answer: Answer,
): LessonSession {
  const item = currentItem(session);
  if (item?.step.type !== 'check' || currentAnswer(session)) return session;
  const questionId = item.step.question;
  const firstTry =
    questionId in session.firstTry
      ? session.firstTry
      : { ...session.firstTry, [questionId]: correct };
  return {
    ...session,
    answers: { ...session.answers, [session.position]: { answer, correct } },
    firstTry,
    correctAnswers: session.correctAnswers + (correct ? 1 : 0),
    items: correct ? session.items : [...session.items, { step: item.step, retry: true }],
  };
}

export function lessonAccuracy(session: LessonSession): { correct: number; total: number } {
  const results = Object.values(session.firstTry);
  return { correct: results.filter(Boolean).length, total: results.length };
}

/** Identity of the lesson's step sequence: a saved session only fits the same sequence. */
function lessonShape(lesson: Lesson): string {
  return lesson.steps
    .map((step) =>
      step.type === 'check'
        ? `check:${step.question}`
        : step.type === 'mnemonic'
          ? `mnemonic:${step.mnemonic}`
          : step.type,
    )
    .join('|');
}

const answerSchema = z.union([z.string(), z.array(z.string()), z.boolean()]);

const savedLessonSchema = z.object({
  lesson: z.string(),
  shape: z.string(),
  /** Lesson step index of each item, negative (`-1 - index`) for a retry. */
  items: z.array(z.int()),
  position: z.int(),
  furthest: z.int(),
  answers: z.record(z.string(), z.object({ answer: answerSchema, correct: z.boolean() })),
  firstTry: z.record(z.string(), z.boolean()),
  correctAnswers: z.int(),
  startedAt: z.number(),
});

export type SavedLesson = z.infer<typeof savedLessonSchema>;

export function serializeLesson(lesson: Lesson, session: LessonSession): SavedLesson {
  return {
    lesson: lesson.id,
    shape: lessonShape(lesson),
    items: session.items.map((item) => {
      const index = lesson.steps.indexOf(item.step);
      return item.retry ? -1 - index : index;
    }),
    position: session.position,
    furthest: session.furthest,
    answers: session.answers,
    firstTry: session.firstTry,
    correctAnswers: session.correctAnswers,
    startedAt: session.startedAt,
  };
}

/**
 * Rebuilds an unfinished session saved by `serializeLesson`. Returns `undefined` for anything that
 * does not fit the lesson as it is now (other content, a finished or corrupt session), so the
 * lesson silently starts over.
 */
export function restoreLesson(lesson: Lesson, saved: unknown): LessonSession | undefined {
  const parsed = savedLessonSchema.safeParse(saved);
  if (!parsed.success) return undefined;
  const data = parsed.data;
  if (data.lesson !== lesson.id || data.shape !== lessonShape(lesson)) return undefined;
  const items: LessonItem[] = [];
  for (const [index, code] of data.items.entries()) {
    const retry = code < 0;
    const step = lesson.steps[retry ? -1 - code : code];
    if (!step || (retry && step.type !== 'check')) return undefined;
    if (index < lesson.steps.length ? retry || code !== index : !retry) return undefined;
    items.push({ step, retry });
  }
  const { position, furthest } = data;
  if (items.length < lesson.steps.length) return undefined;
  if (position < 0 || position > furthest || furthest >= items.length) return undefined;
  const answers: Record<number, LessonAnswer> = {};
  for (const [key, answer] of Object.entries(data.answers)) {
    const index = Number(key);
    if (!Number.isInteger(index) || index > furthest || items[index]?.step.type !== 'check') {
      return undefined;
    }
    answers[index] = answer;
  }
  return {
    items,
    position,
    furthest,
    answers,
    firstTry: data.firstTry,
    correctAnswers: data.correctAnswers,
    startedAt: data.startedAt,
  };
}
