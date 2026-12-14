import { describe, expect, it } from 'vitest';
import { courseSchema } from '../../content/schema';
import { createEmptyProgress, type Progress } from '../../progress/schema';
import { computeModuleStates, summarizeCourse } from './moduleStatus';

const course = courseSchema.parse({
  modules: [
    { id: 'a', title: 'A', summary: 'a', covers: {} },
    { id: 'b', title: 'B', summary: 'b', covers: {} },
    { id: 'c', title: 'C', summary: 'c', covers: {}, requires: ['a'] },
    { id: 'd', title: 'D', summary: 'd', covers: {} },
  ],
});
const lessons = { a: ['a.one', 'a.two'], b: ['b.one'], c: ['c.one'] };
const at = '2026-12-14T10:00:00.000Z';

function progress(change: Partial<Progress> = {}): Progress {
  return { ...createEmptyProgress(new Date(at)), ...change };
}

function statuses(p: Progress) {
  return computeModuleStates(course, lessons, p).map((state) => state.status);
}

describe('computeModuleStates', () => {
  it('opens only the first module of a fresh course', () => {
    expect(statuses(progress())).toEqual(['available', 'locked', 'locked', 'locked']);
    expect(computeModuleStates(course, lessons, progress())[1]?.waitingFor).toEqual(['a']);
  });

  it('marks a started module as in progress with its lesson share', () => {
    const states = computeModuleStates(course, lessons, progress({ lessons: { 'a.one': at } }));
    expect(states[0]).toMatchObject({
      status: 'in_progress',
      completedLessons: 1,
      percent: 50,
      nextLessonId: 'a.two',
    });
  });

  it('completes a module with all lessons and a passed test and unlocks dependants', () => {
    const p = progress({
      lessons: { 'a.one': at, 'a.two': at },
      modules: { a: { bestTestScore: 0.8 } },
    });
    expect(statuses(p)).toEqual(['completed', 'available', 'available', 'locked']);
  });

  it('does not complete a module on 80 % before the lessons are done', () => {
    expect(statuses(progress({ modules: { a: { bestTestScore: 0.8 } } }))[0]).toBe('in_progress');
  });

  it('lets a learner test out with 90 %, even on a locked module', () => {
    expect(statuses(progress({ modules: { b: { bestTestScore: 0.9 } } }))).toEqual([
      'available',
      'completed',
      'locked',
      'locked',
    ]);
  });

  it('treats an unlocked module without lessons as satisfied for unlocking', () => {
    const p = progress({ modules: { a: { completedAt: at }, b: { completedAt: at } } });
    const states = computeModuleStates(course, lessons, p);
    expect(states[2]?.status).toBe('available');
    const withEmpty = computeModuleStates(
      course,
      { a: ['a.one'] },
      progress({ modules: { a: { completedAt: at } } }),
    );
    expect(withEmpty.map((state) => state.status)).toEqual([
      'completed',
      'available',
      'available',
      'available',
    ]);
    expect(withEmpty[1]).toMatchObject({ empty: true, satisfied: true });
  });

  it('summarises the course', () => {
    const states = computeModuleStates(
      course,
      lessons,
      progress({ lessons: { 'a.one': at }, modules: { a: { completedAt: at } } }),
    );
    expect(summarizeCourse(states)).toEqual({
      totalLessons: 4,
      completedLessons: 1,
      completedModules: 1,
      percent: 25,
    });
  });
});
