import { describe, expect, it } from 'vitest';
import { lessonSchema, type Lesson } from '../../content/schema';
import {
  advanceLesson,
  answerCheck,
  canStepBack,
  currentAnswer,
  currentItem,
  isLessonFinished,
  isLessonStarted,
  lessonAccuracy,
  restoreLesson,
  serializeLesson,
  startLesson,
  stepBack,
} from './lessonSession';

const lesson = lessonSchema.parse({
  id: 'm.lesson',
  title: 'Урок',
  steps: [
    { type: 'thesis', text: 'Теза', refs: ['p:1.1'] },
    { type: 'check', question: 'm.q1' },
    { type: 'check', question: 'm.q2' },
  ],
});

const roundTrip = (target: Lesson, session: ReturnType<typeof startLesson>) =>
  restoreLesson(target, JSON.parse(JSON.stringify(serializeLesson(lesson, session))));

describe('lesson session', () => {
  it('walks the steps and finishes after the last one', () => {
    let session = startLesson(lesson);
    expect(currentItem(session)?.step.type).toBe('thesis');
    session = advanceLesson(session);
    session = advanceLesson(answerCheck(session, true, 'a'));
    session = advanceLesson(answerCheck(session, true, true));
    expect(isLessonFinished(session)).toBe(true);
    expect(lessonAccuracy(session)).toEqual({ correct: 2, total: 2 });
  });

  it('repeats a wrongly answered check at the end until it is answered correctly', () => {
    let session = advanceLesson(startLesson(lesson));
    session = advanceLesson(answerCheck(session, false, 'b'));
    expect(session.items).toHaveLength(4);
    session = advanceLesson(answerCheck(session, true, true));
    expect(currentItem(session)).toMatchObject({ retry: true, step: { question: 'm.q1' } });
    session = answerCheck(session, false, 'c');
    expect(session.items).toHaveLength(5);
    session = advanceLesson(session);
    session = advanceLesson(answerCheck(session, true, 'a'));
    expect(isLessonFinished(session)).toBe(true);
    expect(lessonAccuracy(session)).toEqual({ correct: 1, total: 2 });
    expect(session.correctAnswers).toBe(2);
  });

  it('ignores answers on non-check steps', () => {
    const session = startLesson(lesson);
    expect(answerCheck(session, false, 'a')).toBe(session);
  });

  it('steps back to answered checks without letting them be answered again', () => {
    let session = advanceLesson(startLesson(lesson));
    expect(canStepBack(session)).toBe(true);
    session = advanceLesson(answerCheck(session, false, 'b'));
    expect(session).toMatchObject({ position: 2, furthest: 2 });

    session = stepBack(session);
    expect(session).toMatchObject({ position: 1, furthest: 2 });
    expect(currentAnswer(session)).toEqual({ answer: 'b', correct: false });
    expect(answerCheck(session, true, 'a')).toBe(session);

    session = stepBack(session);
    expect(canStepBack(session)).toBe(false);
    expect(stepBack(session)).toBe(session);

    session = advanceLesson(advanceLesson(session));
    expect(session).toMatchObject({ position: 2, furthest: 2 });
    expect(currentAnswer(session)).toBeUndefined();
    expect(session.items).toHaveLength(4);
    expect(session.correctAnswers).toBe(0);
  });

  it('counts as started once the learner moved or answered', () => {
    const session = startLesson(lesson);
    expect(isLessonStarted(session)).toBe(false);
    expect(isLessonStarted(advanceLesson(session))).toBe(true);
    expect(isLessonStarted(stepBack(advanceLesson(session)))).toBe(true);
  });
});

describe('saved lesson session', () => {
  it('restores position, retries, answers and counters', () => {
    let session = advanceLesson(startLesson(lesson, 1000));
    session = advanceLesson(answerCheck(session, false, ['a', 'c']));
    session = answerCheck(session, true, true);
    session = stepBack(session);

    const restored = roundTrip(lesson, session);
    expect(restored).toEqual(session);
    expect(restored?.items[3]).toEqual({ step: lesson.steps[1], retry: true });
    expect(restored?.items[0]?.step).toBe(lesson.steps[0]);
  });

  it('rejects a session saved for other content', () => {
    const session = advanceLesson(startLesson(lesson));
    const reordered = { ...lesson, steps: [lesson.steps[0], lesson.steps[2], lesson.steps[1]] };
    expect(roundTrip(reordered as Lesson, session)).toBeUndefined();
    const shorter = { ...lesson, steps: lesson.steps.slice(0, 2) };
    expect(roundTrip(shorter, session)).toBeUndefined();
    expect(roundTrip({ ...lesson, id: 'm.other' }, session)).toBeUndefined();
  });

  it('keeps a session when only step texts changed', () => {
    const session = advanceLesson(startLesson(lesson));
    const edited = {
      ...lesson,
      steps: [{ ...lesson.steps[0], text: 'Нова теза' }, ...lesson.steps.slice(1)],
    } as Lesson;
    expect(roundTrip(edited, session)).toMatchObject({ position: 1, furthest: 1 });
  });

  it('rejects finished, corrupt and inconsistent sessions', () => {
    let finished = advanceLesson(startLesson(lesson));
    finished = advanceLesson(answerCheck(finished, true, 'a'));
    finished = advanceLesson(answerCheck(finished, true, true));
    expect(roundTrip(lesson, finished)).toBeUndefined();

    const saved = serializeLesson(lesson, advanceLesson(startLesson(lesson)));
    expect(restoreLesson(lesson, null)).toBeUndefined();
    expect(restoreLesson(lesson, { ...saved, position: 2 })).toBeUndefined();
    expect(restoreLesson(lesson, { ...saved, items: [0, 2, 1] })).toBeUndefined();
    expect(restoreLesson(lesson, { ...saved, items: [0, 1, 2, -1] })).toBeUndefined();
    expect(
      restoreLesson(lesson, { ...saved, answers: { 0: { answer: 'a', correct: true } } }),
    ).toBeUndefined();
  });
});
