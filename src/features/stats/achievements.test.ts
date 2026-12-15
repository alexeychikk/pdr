import { describe, expect, it } from 'vitest';
import {
  createEmptyProgress,
  type ExamAttempt,
  type Progress,
  type SrsState,
} from '../../progress/schema';
import { addXp, completeLesson } from '../../progress/updates';
import {
  ACHIEVEMENTS,
  newlyUnlocked,
  unlockAchievements,
  type AchievementContext,
} from './achievements';

const now = new Date(2026, 11, 14, 12);
const empty = createEmptyProgress(new Date(2026, 11, 1, 12));
const context: AchievementContext = {
  moduleIds: ['a', 'b', 'c'],
  signGroups: [
    { id: '1', title: 'Попереджувальні', refs: ['sign:1.1'] },
    { id: '2', title: 'Пріоритет', refs: ['sign:2.1', 'sign:2.2'] },
  ],
};

const learned: SrsState = {
  due: now.toISOString(),
  stability: 10,
  difficulty: 5,
  elapsedDays: 3,
  scheduledDays: 10,
  learningSteps: 0,
  reps: 3,
  lapses: 0,
  state: 2,
  lastReview: now.toISOString(),
};

function completedModules(count: number): Progress {
  const modules = Object.fromEntries(
    context.moduleIds.slice(0, count).map((id) => [id, { completedAt: now.toISOString() }]),
  );
  return { ...empty, modules };
}

function activeDays(count: number): Progress {
  let progress = empty;
  for (let day = 1; day <= count; day += 1) {
    progress = addXp(progress, 5, new Date(2026, 11, day, 12));
  }
  return progress;
}

function totals(field: 'reviews' | 'correct', value: number): Progress {
  return {
    ...empty,
    daily: { '2026-12-14': { xp: 10, answered: value, correct: 0, reviews: 0, [field]: value } },
  };
}

function learnedSigns(refs: readonly string[]): Progress {
  return { ...empty, srs: Object.fromEntries(refs.map((ref) => [ref, learned])) };
}

function withExam(mistakes: number, passed: boolean): Progress {
  const questionIds = Array.from({ length: 20 }, (_, index) => `q${String(index)}`);
  const attempt: ExamAttempt = {
    startedAt: now.toISOString(),
    finishedAt: now.toISOString(),
    questionIds,
    answers: Object.fromEntries(questionIds.map((id) => [id, 'a'])),
    mistakes,
    passed,
    reason: passed ? 'finished' : 'too-many-mistakes',
  };
  return { ...empty, exams: [attempt] };
}

/** Progress just short of each achievement's condition, and progress that meets it. */
const CASES: Record<string, { below: Progress; reached: Progress }> = {
  'first-lesson': { below: empty, reached: completeLesson(empty, 'a.one', 'a', now) },
  'first-module': { below: completedModules(0), reached: completedModules(1) },
  'half-course': { below: completedModules(1), reached: completedModules(2) },
  'course-complete': { below: completedModules(2), reached: completedModules(3) },
  'streak-3': { below: activeDays(2), reached: activeDays(3) },
  'streak-7': { below: activeDays(6), reached: activeDays(7) },
  'streak-30': { below: activeDays(29), reached: activeDays(30) },
  'reviews-100': { below: totals('reviews', 99), reached: totals('reviews', 100) },
  'correct-100': { below: totals('correct', 99), reached: totals('correct', 100) },
  'sign-group': {
    below: learnedSigns(['sign:2.1']),
    reached: learnedSigns(['sign:2.1', 'sign:2.2']),
  },
  'all-signs': {
    below: learnedSigns(['sign:2.1', 'sign:2.2']),
    reached: learnedSigns(['sign:1.1', 'sign:2.1', 'sign:2.2']),
  },
  'perfect-test': {
    below: { ...empty, modules: { a: { bestTestScore: 0.95 } } },
    reached: { ...empty, modules: { a: { bestTestScore: 1 } } },
  },
  'exam-passed': { below: withExam(3, false), reached: withExam(2, true) },
  'exam-perfect': { below: withExam(1, true), reached: withExam(0, true) },
};

describe('every achievement', () => {
  it('has a test case', () => {
    expect(Object.keys(CASES).sort()).toEqual(ACHIEVEMENTS.map(({ id }) => id).sort());
  });

  it.each(ACHIEVEMENTS.map(({ id }) => id))('%s unlocks exactly once at its condition', (id) => {
    const testCase = CASES[id];
    if (!testCase) throw new Error(`No case for ${id}`);
    expect(newlyUnlocked(testCase.below, context)).not.toContain(id);
    expect(newlyUnlocked(testCase.reached, context)).toContain(id);

    const unlocked = unlockAchievements(testCase.reached, [id], now);
    expect(unlocked.achievements[id]).toBe(now.toISOString());
    expect(newlyUnlocked(unlocked, context)).not.toContain(id);
    const later = unlockAchievements(unlocked, [id], new Date(2026, 11, 20, 12));
    expect(later.achievements[id]).toBe(now.toISOString());
  });
});
