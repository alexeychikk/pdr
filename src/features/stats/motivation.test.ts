import { describe, expect, it } from 'vitest';
import type { ModuleState } from '../course/moduleStatus';
import { createEmptyProgress, type ExamAttempt, type Progress } from '../../progress/schema';
import { addXp, completeLesson, recordModuleTest } from '../../progress/updates';
import {
  ACHIEVEMENTS,
  newlyUnlocked,
  recentAchievements,
  unlockAchievements,
  type AchievementContext,
} from './achievements';
import { levelFor, totalXp } from './level';
import { nextStep } from './nextStep';
import { examCorrect, examReadiness } from './readiness';
import { topicAccuracies, weakTopics } from './topics';

const now = new Date('2026-12-14T10:00:00Z');
const empty = createEmptyProgress(new Date('2026-12-01T00:00:00Z'));
const context: AchievementContext = {
  moduleIds: ['a', 'b', 'c'],
  signGroups: [{ id: '2', title: 'Пріоритет', refs: ['sign:2.1', 'sign:2.2'] }],
};

function exam(
  wrong: number,
  passed = wrong <= 2,
  { answered = 20, timedOut = false } = {},
): ExamAttempt {
  const questionIds = Array.from({ length: 20 }, (_, index) => `q${String(index)}`);
  const finished = passed && !timedOut;
  return {
    startedAt: now.toISOString(),
    finishedAt: now.toISOString(),
    questionIds,
    answers: Object.fromEntries(questionIds.slice(0, answered).map((id) => [id, 'a'])),
    mistakes: wrong + questionIds.length - answered,
    passed: finished,
    reason: timedOut ? 'timeout' : finished ? 'finished' : 'too-many-mistakes',
  };
}

describe('XP and levels', () => {
  it('sums XP over days and levels up every 250 XP', () => {
    const progress = addXp(addXp(empty, 200, now), 70, new Date('2026-12-15T10:00:00Z'));
    expect(totalXp(progress.daily)).toBe(270);
    expect(levelFor(270)).toEqual({ level: 2, intoLevel: 20, toNext: 230 });
    expect(levelFor(0)).toEqual({ level: 1, intoLevel: 0, toNext: 250 });
  });
});

describe('achievements', () => {
  it('have unique ids', () => {
    const ids = ACHIEVEMENTS.map((achievement) => achievement.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('unlock once and keep the first unlock time', () => {
    const lesson = completeLesson(empty, 'a.one', 'a', now);
    expect(newlyUnlocked(lesson, context)).toEqual(['first-lesson']);
    const unlocked = unlockAchievements(lesson, ['first-lesson'], now);
    expect(unlocked.achievements).toEqual({ 'first-lesson': now.toISOString() });
    expect(newlyUnlocked(unlocked, context)).toEqual([]);
    expect(unlockAchievements(unlocked, ['first-lesson'], new Date())).toBe(unlocked);
  });

  it('unlock module, perfect-test and exam achievements from real progress', () => {
    const progress: Progress = {
      ...recordModuleTest(empty, 'a', 1, true, now),
      exams: [exam(3, false), exam(0)],
    };
    expect(newlyUnlocked(progress, context)).toEqual([
      'first-module',
      'perfect-test',
      'exam-passed',
      'exam-perfect',
    ]);
  });

  it('unlock streak achievements from the longest streak', () => {
    let progress = empty;
    for (let day = 1; day <= 7; day += 1) {
      progress = addXp(progress, 5, new Date(2026, 11, day, 12));
    }
    expect(newlyUnlocked(progress, context)).toEqual(['streak-3', 'streak-7']);
  });

  it('lists unlocked achievements newest first', () => {
    const progress = {
      ...empty,
      achievements: {
        'first-lesson': '2026-12-01T00:00:00.000Z',
        'streak-3': '2026-12-05T00:00:00.000Z',
      },
    };
    expect(recentAchievements(progress).map((item) => item.id)).toEqual([
      'streak-3',
      'first-lesson',
    ]);
  });
});

describe('weak topics', () => {
  const topics = [
    { id: 'a', kind: 'module' as const, title: 'A', keys: ['a.1', 'a.2'] },
    { id: 'b', kind: 'module' as const, title: 'B', keys: ['b.1'] },
    { id: '2', kind: 'signs' as const, title: 'Знаки 2', keys: ['sign:2.1'] },
    { id: 'c', kind: 'module' as const, title: 'C', keys: ['c.1'] },
  ];
  const stat = (attempts: number, correct: number) => ({
    attempts,
    correct,
    lastAnsweredAt: now.toISOString(),
    lastCorrect: true,
  });

  it('come from real mistakes with enough answers, weakest first', () => {
    const accuracies = topicAccuracies(topics, {
      'a.1': stat(3, 2),
      'a.2': stat(3, 1),
      'b.1': stat(4, 0),
      'sign:2.1': stat(10, 8),
      'c.1': stat(6, 6),
    });
    expect(accuracies.find((topic) => topic.id === 'a')).toMatchObject({ attempts: 6, correct: 3 });
    expect(weakTopics(accuracies).map((topic) => topic.id)).toEqual(['a', '2']);
  });
});

describe('exam readiness', () => {
  it('is unknown before the first exam and weighs the last three exams with coverage', () => {
    expect(examReadiness([], 1, 2)).toEqual({ coverage: 0.5 });
    const readiness = examReadiness([exam(20, false), exam(2), exam(0), exam(4, false)], 1, 2);
    expect(readiness.examScore).toBeCloseTo((18 + 20 + 16) / 60);
    expect(readiness.percent).toBe(Math.round((0.7 * (54 / 60) + 0.3 * 0.5) * 100));
  });

  it('counts unanswered questions of a stopped exam as wrong', () => {
    const stopped = exam(3, false, { answered: 3 });
    expect(examCorrect(stopped)).toBe(0);
    expect(examCorrect(exam(1, false, { answered: 15, timedOut: true }))).toBe(14);
    expect(examReadiness([stopped], 0, 2).examScore).toBe(0);
  });
});

describe('next step', () => {
  const state = (id: string, overrides: Partial<ModuleState>): ModuleState => ({
    id,
    number: 1,
    status: 'available',
    satisfied: false,
    empty: false,
    totalLessons: 2,
    completedLessons: 0,
    percent: 0,
    waitingFor: [],
    ...overrides,
  });

  it('continues the current module: next lesson, then its test', () => {
    const modules = [
      state('a', { status: 'completed' }),
      state('b', { status: 'in_progress', completedLessons: 1, nextLessonId: 'b.2' }),
      state('c', { status: 'locked' }),
    ];
    expect(nextStep({ modules, reviewCount: 5, mistakesCount: 1 })).toEqual({
      kind: 'lesson',
      moduleId: 'b',
      lessonId: 'b.2',
      started: true,
    });
    const tested = [state('b', { status: 'in_progress', completedLessons: 2 })];
    expect(nextStep({ modules: tested, reviewCount: 0, mistakesCount: 0 })).toEqual({
      kind: 'module-test',
      moduleId: 'b',
    });
  });

  it('after the course: mistakes, then review, then the exam', () => {
    const modules = [state('a', { status: 'completed' }), state('e', { empty: true })];
    expect(nextStep({ modules, reviewCount: 3, mistakesCount: 2 })).toEqual({
      kind: 'mistakes',
      count: 2,
    });
    expect(nextStep({ modules, reviewCount: 3, mistakesCount: 0 })).toEqual({
      kind: 'review',
      count: 3,
    });
    expect(nextStep({ modules, reviewCount: 0, mistakesCount: 0 })).toEqual({ kind: 'exam' });
  });
});
