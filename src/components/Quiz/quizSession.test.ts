import { describe, expect, it } from 'vitest';
import {
  advanceQuiz,
  currentQuestion,
  isQuizFinished,
  pickTestQuestions,
  quizScore,
  recordQuizAnswer,
  skipQuestion,
  startQuiz,
} from './quizSession';

describe('quiz session', () => {
  it('scores one answer per question', () => {
    let session = startQuiz(['a', 'b']);
    session = advanceQuiz(recordQuizAnswer(session, true));
    session = advanceQuiz(recordQuizAnswer(session, false));
    expect(isQuizFinished(session)).toBe(true);
    expect(quizScore(session)).toEqual({ correct: 1, total: 2, share: 0.5 });
  });

  it('moves a skipped question to the end, except the last one', () => {
    let session = skipQuestion(startQuiz(['a', 'b', 'c']));
    expect(session.queue).toEqual(['b', 'c', 'a']);
    expect(currentQuestion(session)).toBe('b');
    session = advanceQuiz(advanceQuiz(session));
    expect(skipQuestion(session)).toBe(session);
  });

  it('picks at most the requested number of distinct questions', () => {
    const ids = Array.from({ length: 30 }, (_, index) => `m.q${String(index)}`);
    const picked = pickTestQuestions(ids, 10);
    expect(picked).toHaveLength(10);
    expect(new Set(picked).size).toBe(10);
    expect(pickTestQuestions(['x', 'y'], 10)).toHaveLength(2);
  });
});
