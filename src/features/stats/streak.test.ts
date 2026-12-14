import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createEmptyProgress, type Progress } from '../../progress/schema';
import { addXp, recordAnswer } from '../../progress/updates';
import {
  currentStreak,
  dailyGoal,
  isStreakAtRisk,
  longestStreak,
  recentDays,
  shiftDay,
} from './streak';

beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Kyiv');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

function earn(progress: Progress, iso: string, xp = 10): Progress {
  return addXp(progress, xp, new Date(iso));
}

const empty = () => createEmptyProgress(new Date('2026-01-01T00:00:00Z'));

describe('day boundaries in the local time zone', () => {
  it('splits activity at local midnight, not at UTC midnight', () => {
    let progress = earn(empty(), '2026-12-13T21:59:00Z');
    progress = earn(progress, '2026-12-13T22:01:00Z');
    expect(Object.keys(progress.daily).sort()).toEqual(['2026-12-13', '2026-12-14']);
    expect(currentStreak(progress.daily, new Date('2026-12-13T22:30:00Z'))).toBe(2);
  });

  it('counts XP earned just before local midnight for that day’s goal', () => {
    const progress = earn(empty(), '2026-12-14T21:58:00Z', 50);
    expect(dailyGoal(progress, new Date('2026-12-14T21:59:59Z')).done).toBe(true);
    const nextDay = dailyGoal(progress, new Date('2026-12-14T22:00:01Z'));
    expect(nextDay).toMatchObject({ xp: 0, remaining: 50, done: false });
  });

  it('keeps the streak across a daylight-saving change', () => {
    let progress = earn(empty(), '2026-03-28T20:00:00Z');
    progress = earn(progress, '2026-03-29T20:00:00Z');
    progress = earn(progress, '2026-03-30T20:00:00Z');
    expect(currentStreak(progress.daily, new Date('2026-03-30T20:30:00Z'))).toBe(3);
    expect(longestStreak(progress.daily)).toBe(3);
  });

  it('shifts calendar days at noon so the key never repeats or skips', () => {
    const start = new Date('2026-10-24T21:30:00Z');
    const keys = [0, 1, 2].map((offset) => shiftDay(start, offset).getDate());
    expect(keys).toEqual([25, 26, 27]);
  });
});

describe('streak', () => {
  it('is not lost before the day ends, but at risk', () => {
    const progress = earn(earn(empty(), '2026-12-12T10:00:00Z'), '2026-12-13T10:00:00Z');
    const today = new Date('2026-12-14T10:00:00Z');
    expect(currentStreak(progress.daily, today)).toBe(2);
    expect(isStreakAtRisk(progress.daily, today)).toBe(true);
    expect(isStreakAtRisk(earn(progress, '2026-12-14T09:00:00Z').daily, today)).toBe(false);
  });

  it('resets after a missed day and keeps the longest run', () => {
    let progress = empty();
    for (const day of ['10', '11', '12']) progress = earn(progress, `2026-12-${day}T10:00:00Z`);
    progress = earn(progress, '2026-12-14T10:00:00Z');
    expect(currentStreak(progress.daily, new Date('2026-12-14T12:00:00Z'))).toBe(1);
    expect(currentStreak(progress.daily, new Date('2026-12-16T12:00:00Z'))).toBe(0);
    expect(longestStreak(progress.daily)).toBe(3);
  });

  it('needs XP, not only answers', () => {
    const progress = recordAnswer(empty(), 'q', false, new Date('2026-12-14T10:00:00Z'));
    expect(currentStreak(progress.daily, new Date('2026-12-14T11:00:00Z'))).toBe(0);
  });
});

describe('recent days', () => {
  it('lists the last days oldest first with today last', () => {
    const progress = earn(empty(), '2026-12-14T10:00:00Z', 7);
    const days = recentDays(progress.daily, new Date('2026-12-14T23:30:00+02:00'), 3);
    expect(days.map((day) => day.key)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
    expect(days.at(-1)?.xp).toBe(7);
  });
});
