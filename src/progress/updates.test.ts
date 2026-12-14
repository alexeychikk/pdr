import { describe, expect, it } from 'vitest';
import { createEmptyProgress } from './schema';
import * as updates from './updates';

const now = new Date('2026-12-14T10:00:00Z');
const empty = createEmptyProgress(new Date('2026-12-01T00:00:00Z'));

describe('progress updates', () => {
  it('toggles bookmarks, newest first', () => {
    const once = updates.toggleBookmark(updates.toggleBookmark(empty, 'p:1.1', now), 'p:2.1', now);
    expect(once.bookmarks).toEqual(['p:2.1', 'p:1.1']);
    expect(updates.toggleBookmark(once, 'p:1.1', now).bookmarks).toEqual(['p:2.1']);
    expect(once.updatedAt).toBe(now.toISOString());
  });

  it('marks and unmarks sections as read', () => {
    const read = updates.setSectionRead(empty, 10, true, now);
    expect(read.readSections).toEqual({ '10': now.toISOString() });
    expect(updates.setSectionRead(read, 10, false, now).readSections).toEqual({});
  });

  it('completes lessons once and starts the module', () => {
    const done = updates.completeLesson(empty, 'basics.one', 'basics', now);
    expect(done.lessons['basics.one']).toBe(now.toISOString());
    expect(done.modules.basics?.startedAt).toBe(now.toISOString());
    expect(updates.completeLesson(done, 'basics.one', 'basics', new Date())).toBe(done);
  });

  it('keeps the best module test and completes on the learning-model thresholds', () => {
    const failed = updates.recordModuleTest(empty, 'basics', 0.7, true, now);
    expect(failed.modules.basics).toMatchObject({ bestTestScore: 0.7 });
    expect(failed.modules.basics?.completedAt).toBeUndefined();
    expect(
      updates.recordModuleTest(failed, 'basics', 0.8, false, now).modules.basics?.completedAt,
    ).toBeUndefined();
    const passed = updates.recordModuleTest(failed, 'basics', 0.8, true, now);
    expect(passed.modules.basics?.completedAt).toBe(now.toISOString());
    expect(
      updates.recordModuleTest(passed, 'basics', 0.5, true, now).modules.basics?.bestTestScore,
    ).toBe(0.8);
    expect(
      updates.recordModuleTest(empty, 'x', 0.9, false, now).modules.x?.completedAt,
    ).toBeDefined();
  });

  it('records answers, daily counters and the mistakes queue', () => {
    const wrong = updates.recordAnswer(empty, 'q.a', false, now);
    expect(wrong.questions['q.a']).toMatchObject({ attempts: 1, correct: 0, lastCorrect: false });
    expect(wrong.mistakes['q.a']).toEqual({ addedAt: now.toISOString(), streak: 0 });
    expect(wrong.daily['2026-12-14']).toMatchObject({ answered: 1, correct: 0 });

    const correctOutside = updates.recordAnswer(wrong, 'q.a', true, now);
    expect(correctOutside.mistakes['q.a']?.streak).toBe(0);
    const once = updates.recordAnswer(wrong, 'q.a', true, now, { mistakesMode: true });
    expect(once.mistakes['q.a']?.streak).toBe(1);
    const twice = updates.recordAnswer(once, 'q.a', true, now, { mistakesMode: true });
    expect(twice.mistakes['q.a']).toBeUndefined();
    expect(twice.questions['q.a']).toMatchObject({ attempts: 3, correct: 2 });
  });

  it('adds XP to the local day and updates settings', () => {
    const xp = updates.addXp(updates.addXp(empty, 10, now), 5, now);
    expect(xp.daily['2026-12-14']?.xp).toBe(15);
    expect(updates.updateSettings(empty, { dailyGoalXp: 100 }, now).settings).toEqual({
      dailyGoalXp: 100,
      newCardsPerDay: 20,
    });
  });
});
