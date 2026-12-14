/** Daily goal presets offered in onboarding and settings (`settings.dailyGoalXp`). */
export const DAILY_GOAL_OPTIONS = [
  { xp: 20, minutes: 5, name: 'Легко' },
  { xp: 50, minutes: 10, name: 'Звичайно' },
  { xp: 100, minutes: 20, name: 'Серйозно' },
] as const;

export function goalLabel(option: { xp: number; minutes: number }): string {
  return `${String(option.minutes)} хв · ${String(option.xp)} XP`;
}
