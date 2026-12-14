import { describe, expect, it } from 'vitest';
import { questionSchema, type Question } from '../../content/schema';
import { createEmptyProgress } from '../../progress/schema';
import { recordExamAttempt, EXAM_HISTORY_LIMIT } from './examProgress';
import {
  answerExamQuestion,
  attemptId,
  EXAM_DURATION_MS,
  EXAM_QUESTION_COUNT,
  examOutcome,
  examPool,
  finishExam,
  goToNextOpen,
  isTimedOut,
  pickExamQuestions,
  hasTooManyMistakes,
  nextOpenIndex,
  remainingMs,
  skipExamQuestion,
  startExam,
} from './examSession';

function booleanQuestion(id: string, exam = true): Question {
  return questionSchema.parse({
    id,
    type: 'boolean',
    prompt: 'Q',
    answer: true,
    exam,
    explanation: 'E',
    refs: ['p:1.1'],
  });
}

const ids = Array.from({ length: 25 }, (_, index) => `m.q${String(index)}`);
const questions = new Map(ids.map((id) => [id, booleanQuestion(id)]));
const start = new Date('2026-12-14T10:00:00.000Z');

describe('exam pool', () => {
  it('takes exam questions of completed modules or of the whole course', () => {
    const modules = [
      { moduleId: 'a', examQuestions: ['a.q1', 'a.q3'] },
      { moduleId: 'b', examQuestions: ['b.q1'] },
    ];
    expect(examPool(modules, 'completed', new Set(['a']))).toEqual(['a.q1', 'a.q3']);
    expect(examPool(modules, 'all', new Set())).toEqual(['a.q1', 'a.q3', 'b.q1']);
  });

  it('draws 20 distinct questions', () => {
    const run = startExam(ids, start, false);
    expect(run.questionIds).toHaveLength(EXAM_QUESTION_COUNT);
    expect(new Set(run.questionIds).size).toBe(EXAM_QUESTION_COUNT);
  });

  it('spreads the questions over the topics', () => {
    const topics = Array.from({ length: 23 }, (_, topic) =>
      Array.from(
        { length: topic === 0 ? 200 : 5 },
        (_, index) => `t${String(topic)}.q${String(index)}`,
      ),
    );
    const picked = pickExamQuestions(topics.flat());
    expect(new Set(picked.map((id) => id.split('.')[0])).size).toBe(EXAM_QUESTION_COUNT);

    const few = pickExamQuestions(
      ['a', 'b', 'c'].flatMap((topic) => topics[0]?.map((id) => `${topic}${id}`) ?? []),
    );
    const perTopic = ['a', 'b', 'c'].map(
      (topic) => few.filter((id) => id.startsWith(topic)).length,
    );
    expect(perTopic.sort()).toEqual([6, 7, 7]);
  });

  it('never repeats a question, even when the pool lists it twice', () => {
    const picked = pickExamQuestions([...ids.slice(0, 15), ...ids.slice(0, 15)]);
    expect(picked).toHaveLength(15);
    expect(new Set(picked).size).toBe(15);
  });
});

describe('exam run', () => {
  it('counts down 20 minutes from the start', () => {
    const run = startExam(ids, start, false);
    expect(remainingMs(run, start)).toBe(EXAM_DURATION_MS);
    expect(remainingMs(run, new Date(start.getTime() + 60_000))).toBe(EXAM_DURATION_MS - 60_000);
    expect(remainingMs(run, new Date(start.getTime() + EXAM_DURATION_MS + 5))).toBe(0);
  });

  it('revisits skipped questions after the others', () => {
    let run = startExam(ids.slice(0, 3), start, false);
    run = skipExamQuestion(run);
    expect(run.current).toBe(1);
    run = goToNextOpen(answerExamQuestion(run, true));
    expect(run.current).toBe(2);
    run = goToNextOpen(answerExamQuestion(run, true));
    expect(run.current).toBe(0);
    run = answerExamQuestion(run, true);
    expect(run.skipped).toEqual([]);
    expect(nextOpenIndex(run)).toBeUndefined();
  });

  it('does not change a given answer', () => {
    const run = answerExamQuestion(startExam(ids, start, false), false);
    expect(answerExamQuestion(run, true)).toBe(run);
  });

  it('passes with at most 2 mistakes', () => {
    let run = startExam(ids, start, false);
    run.questionIds.forEach((_, index) => {
      run = answerExamQuestion({ ...run, current: index }, index >= 18 ? false : true);
    });
    const attempt = finishExam(run, questions, new Date(start.getTime() + 600_000), false);
    expect(attempt).toMatchObject({ mistakes: 2, passed: true, reason: 'finished' });
  });

  it('fails at the third mistake', () => {
    let run = startExam(ids, start, false);
    for (let index = 0; index < 3; index += 1) {
      expect(hasTooManyMistakes(run, questions)).toBe(false);
      run = answerExamQuestion({ ...run, current: index }, false);
    }
    expect(hasTooManyMistakes(run, questions)).toBe(true);
    expect(finishExam(run, questions, start, false)).toMatchObject({
      passed: false,
      reason: 'too-many-mistakes',
    });
  });

  it('ends the run on the third mistake before asking to finish when all are answered', () => {
    let run = startExam(ids, start, true);
    run.questionIds.slice(0, 19).forEach((_, index) => {
      run = answerExamQuestion({ ...run, current: index }, index >= 17 ? false : true);
    });
    expect(examOutcome(run, questions)).toBeUndefined();
    const allAnswered = answerExamQuestion({ ...run, current: 19 }, true);
    expect(examOutcome(allAnswered, questions)).toBe('all-answered');
    const tooMany = answerExamQuestion({ ...run, current: 19 }, false);
    expect(examOutcome(tooMany, questions)).toBe('too-many-mistakes');
  });

  it('counts unanswered questions as mistakes and fails on timeout', () => {
    let run = startExam(ids, start, false);
    for (let index = 0; index < 19; index += 1) {
      run = answerExamQuestion({ ...run, current: index }, true);
    }
    expect(finishExam(run, questions, start, false)).toMatchObject({ mistakes: 1, passed: true });
    expect(finishExam(run, questions, start, true)).toMatchObject({
      mistakes: 1,
      passed: false,
      reason: 'timeout',
    });
  });

  it('does not fail a fully answered run on timeout and caps its duration at 20 minutes', () => {
    let run = startExam(ids, start, false);
    run.questionIds.forEach((_, index) => {
      run = answerExamQuestion({ ...run, current: index }, true);
    });
    const late = new Date(start.getTime() + EXAM_DURATION_MS + 3_600_000);
    expect(isTimedOut(run, late)).toBe(false);
    expect(finishExam(run, questions, late, true)).toMatchObject({
      passed: true,
      reason: 'finished',
      finishedAt: new Date(start.getTime() + EXAM_DURATION_MS).toISOString(),
    });
  });

  it('reports the third mistake rather than the timeout when both happened', () => {
    let run = startExam(ids, start, true);
    for (let index = 0; index < 3; index += 1) {
      run = answerExamQuestion({ ...run, current: index }, false);
    }
    const late = new Date(start.getTime() + EXAM_DURATION_MS);
    expect(isTimedOut(run, late)).toBe(true);
    expect(finishExam(run, questions, late, true)).toMatchObject({
      passed: false,
      reason: 'too-many-mistakes',
    });
  });
});

describe('exam history', () => {
  it('stores the attempt, records answers into the mistakes queue and awards XP for a pass', () => {
    let run = startExam(ids, start, false);
    run.questionIds.forEach((_, index) => {
      run = answerExamQuestion({ ...run, current: index }, index !== 0);
    });
    const attempt = finishExam(run, questions, start, false);
    const progress = recordExamAttempt(createEmptyProgress(start), attempt, questions, start);
    expect(progress.exams).toEqual([attempt]);
    const wrongId = run.questionIds[0] ?? '';
    expect(Object.keys(progress.mistakes)).toEqual([wrongId]);
    expect(progress.questions[wrongId]).toMatchObject({ attempts: 1, correct: 0 });
    expect(Object.values(progress.daily)[0]).toMatchObject({ xp: 50, answered: 20, correct: 19 });
    expect(attemptId(attempt)).toBe(String(start.getTime()));
  });

  it(`keeps the last ${String(EXAM_HISTORY_LIMIT)} attempts`, () => {
    let progress = createEmptyProgress(start);
    for (let index = 0; index < EXAM_HISTORY_LIMIT + 2; index += 1) {
      const run = startExam(ids, new Date(start.getTime() + index), false);
      progress = recordExamAttempt(
        progress,
        finishExam(run, questions, start, true),
        questions,
        start,
      );
    }
    expect(progress.exams).toHaveLength(EXAM_HISTORY_LIMIT);
    expect(progress.exams[0]?.startedAt).toBe(new Date(start.getTime() + 2).toISOString());
  });
});
