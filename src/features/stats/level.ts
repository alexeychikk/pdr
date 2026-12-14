import type { Progress } from '../../progress/schema';

/** XP needed for each level (design §12). */
export const XP_PER_LEVEL = 250;

export function totalXp(daily: Progress['daily']): number {
  return Object.values(daily).reduce((sum, day) => sum + day.xp, 0);
}

export interface Level {
  level: number;
  /** XP earned inside the current level. */
  intoLevel: number;
  /** XP still missing for the next level. */
  toNext: number;
}

export function levelFor(xp: number): Level {
  const intoLevel = xp % XP_PER_LEVEL;
  return {
    level: Math.floor(xp / XP_PER_LEVEL) + 1,
    intoLevel,
    toNext: XP_PER_LEVEL - intoLevel,
  };
}
