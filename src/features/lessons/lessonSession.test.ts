import { describe, expect, it } from 'vitest';
import { lessonSchema } from '../../content/schema';
import {
  advanceLesson,
  answerCheck,
  currentItem,
  isLessonFinished,
  lessonAccuracy,
  startLesson,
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

describe('lesson session', () => {
  it('walks the steps and finishes after the last one', () => {
    let session = startLesson(lesson);
    expect(currentItem(session)?.step.type).toBe('thesis');
    session = advanceLesson(session);
    session = advanceLesson(answerCheck(session, true));
    session = advanceLesson(answerCheck(session, true));
    expect(isLessonFinished(session)).toBe(true);
    expect(lessonAccuracy(session)).toEqual({ correct: 2, total: 2 });
  });

  it('repeats a wrongly answered check at the end until it is answered correctly', () => {
    let session = advanceLesson(startLesson(lesson));
    session = advanceLesson(answerCheck(session, false));
    expect(session.items).toHaveLength(4);
    session = advanceLesson(answerCheck(session, true));
    expect(currentItem(session)).toMatchObject({ retry: true, step: { question: 'm.q1' } });
    session = answerCheck(session, false);
    expect(session.items).toHaveLength(5);
    session = advanceLesson(session);
    session = advanceLesson(answerCheck(session, true));
    expect(isLessonFinished(session)).toBe(true);
    expect(lessonAccuracy(session)).toEqual({ correct: 1, total: 2 });
    expect(session.correctAnswers).toBe(2);
  });

  it('ignores answers on non-check steps', () => {
    const session = startLesson(lesson);
    expect(answerCheck(session, false)).toBe(session);
  });
});
