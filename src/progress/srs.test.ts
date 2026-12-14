import { describe, expect, it } from 'vitest';
import { localDayKey } from './exportImport';
import { createEmptyProgress } from './schema';
import {
  addToReview,
  isDueToday,
  isLearned,
  newItemsLeftToday,
  nextSrsState,
  reviewItem,
  scheduleAnswer,
} from './srs';

const DAY_MS = 24 * 60 * 60 * 1000;
const start = new Date('2026-12-14T10:00:00');

function days(from: Date, iso: string): number {
  return (new Date(iso).getTime() - from.getTime()) / DAY_MS;
}

describe('spaced repetition', () => {
  it('grows the interval with every correct answer', () => {
    let now = start;
    let state = nextSrsState(undefined, 'good', now);
    const intervals: number[] = [];
    for (let review = 0; review < 4; review += 1) {
      intervals.push(days(now, state.due));
      now = new Date(state.due);
      state = nextSrsState(state, 'good', now);
    }
    expect(intervals[0]).toBeGreaterThanOrEqual(1);
    for (let index = 1; index < intervals.length; index += 1) {
      expect(intervals[index]).toBeGreaterThan(intervals[index - 1] ?? 0);
    }
  });

  it('resets a learned item to the same day after a mistake', () => {
    let now = start;
    let state = nextSrsState(undefined, 'good', now);
    for (let review = 0; review < 3; review += 1) {
      now = new Date(state.due);
      state = nextSrsState(state, 'good', now);
    }
    const learnedInterval = days(now, state.due);
    expect(learnedInterval).toBeGreaterThan(10);
    now = new Date(state.due);
    const lapsed = nextSrsState(state, 'again', now);
    expect(lapsed.lapses).toBe(1);
    expect(isDueToday(lapsed, now)).toBe(true);
    const relearned = nextSrsState(lapsed, 'good', new Date(lapsed.due));
    expect(days(new Date(lapsed.due), relearned.due)).toBeLessThan(learnedInterval);
  });

  it('keeps a new item failed at first sight in today’s queue', () => {
    expect(isDueToday(nextSrsState(undefined, 'again', start), start)).toBe(true);
    expect(isDueToday(nextSrsState(undefined, 'good', start), start)).toBe(false);
  });

  it('marks an item learned only after repeated successful reviews', () => {
    let now = start;
    let state = nextSrsState(undefined, 'good', now);
    expect(isLearned(state)).toBe(false);
    now = new Date(state.due);
    state = nextSrsState(state, 'good', now);
    expect(isLearned(state)).toBe(true);
  });

  it('counts reviews and new items against the daily allowance', () => {
    const empty = createEmptyProgress(start);
    const once = reviewItem(empty, 'card:basics.one', 'good', start);
    const twice = reviewItem(once, 'card:basics.one', 'again', start);
    const day = twice.daily[localDayKey(start)];
    expect(day?.reviews).toBe(2);
    expect(day?.newItems).toBe(1);
    expect(newItemsLeftToday(twice, start)).toBe(empty.settings.newCardsPerDay - 1);
    expect(twice.srs['card:basics.one']?.reps).toBe(2);
  });

  it('schedules answered trainer items without touching the review counters', () => {
    const progress = scheduleAnswer(createEmptyProgress(start), 'sign:2.1', false, start);
    const state = progress.srs['sign:2.1'];
    expect(state && isDueToday(state, start)).toBe(true);
    expect(progress.daily).toEqual({});
  });
});

describe('adding to the review', () => {
  it('schedules an item as due now, once', () => {
    const added = addToReview(createEmptyProgress(start), 'sign:2.1', start);
    const state = added.srs['sign:2.1'];
    expect(state && isDueToday(state, start)).toBe(true);
    expect(state?.reps).toBe(0);
    expect(addToReview(added, 'sign:2.1', start)).toBe(added);
  });
});
