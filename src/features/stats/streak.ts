import { localDayKey } from '../../progress/exportImport';
import type { DailyActivity, Progress } from '../../progress/schema';

/** Noon of the local calendar day `days` away from `date`; noon keeps DST shifts off the day key. */
export function shiftDay(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

/** Local noon of a `YYYY-MM-DD` day key. */
export function parseDayKey(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

/** A day counts for the streak once at least 1 XP was earned (design §4). */
export function isActiveDay(day: DailyActivity | undefined): boolean {
  return (day?.xp ?? 0) > 0;
}

/**
 * Consecutive active days ending today, or ending yesterday while today has no XP yet (the
 * streak is not lost before the day is over).
 */
export function currentStreak(daily: Progress['daily'], now: Date): number {
  let cursor = isActiveDay(daily[localDayKey(now)]) ? now : shiftDay(now, -1);
  let count = 0;
  while (isActiveDay(daily[localDayKey(cursor)])) {
    count += 1;
    cursor = shiftDay(cursor, -1);
  }
  return count;
}

/** The streak survives only if the learner earns XP today. */
export function isStreakAtRisk(daily: Progress['daily'], now: Date): boolean {
  return !isActiveDay(daily[localDayKey(now)]) && currentStreak(daily, now) > 0;
}

/** Longest run of consecutive active days in the whole history. */
export function longestStreak(daily: Progress['daily']): number {
  const days = Object.keys(daily)
    .filter((key) => isActiveDay(daily[key]))
    .sort();
  let longest = 0;
  let run = 0;
  let previous: string | undefined;
  for (const key of days) {
    run =
      previous !== undefined && localDayKey(shiftDay(parseDayKey(previous), 1)) === key
        ? run + 1
        : 1;
    longest = Math.max(longest, run);
    previous = key;
  }
  return longest;
}

export interface DayActivity {
  key: string;
  date: Date;
  xp: number;
  answered: number;
  correct: number;
  reviews: number;
}

/** The last `count` local days, oldest first, today last. */
export function recentDays(daily: Progress['daily'], now: Date, count: number): DayActivity[] {
  return Array.from({ length: count }, (_, index) => {
    const date = shiftDay(now, index - count + 1);
    const key = localDayKey(date);
    const day = daily[key];
    return {
      key,
      date,
      xp: day?.xp ?? 0,
      answered: day?.answered ?? 0,
      correct: day?.correct ?? 0,
      reviews: day?.reviews ?? 0,
    };
  });
}

export interface DailyGoal {
  xp: number;
  goal: number;
  remaining: number;
  done: boolean;
  /** 0..1 */
  share: number;
}

/** Today's XP against the daily goal of the settings. */
export function dailyGoal(progress: Pick<Progress, 'daily' | 'settings'>, now: Date): DailyGoal {
  const xp = progress.daily[localDayKey(now)]?.xp ?? 0;
  const goal = progress.settings.dailyGoalXp;
  return {
    xp,
    goal,
    remaining: Math.max(0, goal - xp),
    done: xp >= goal,
    share: Math.min(1, xp / goal),
  };
}
