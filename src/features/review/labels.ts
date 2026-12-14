const pluralRules = new Intl.PluralRules('uk');

/** `count` with the Ukrainian plural form: `[one, few, many]`, e.g. картка / картки / карток. */
export function plural(count: number, [one, few, many]: readonly [string, string, string]): string {
  const rule = pluralRules.select(count);
  return `${String(count)} ${rule === 'one' ? one : rule === 'few' ? few : many}`;
}

export const CARD_FORMS = ['картка', 'картки', 'карток'] as const;
const DAY_FORMS = ['день', 'дні', 'днів'] as const;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Human label of the time until the next review: «знову сьогодні», «через 3 дні». */
export function intervalLabel(milliseconds: number): string {
  if (milliseconds < DAY_MS) return 'знову сьогодні';
  const days = Math.round(milliseconds / DAY_MS);
  if (days < 31) return `через ${plural(days, DAY_FORMS)}`;
  const months = Math.round(days / 30);
  if (months < 12) return `через ${String(months)} міс.`;
  return `через ${String(Math.round(days / 365))} р.`;
}

/** Rough session length at ≈ 20 s per card, in whole minutes (at least 1). */
export function minutesFor(cards: number): number {
  return Math.max(1, Math.round((cards * 20) / 60));
}

const WEEKDAY = new Intl.DateTimeFormat('uk', { weekday: 'short' });

/** Labels of the next `days` days: «завтра», then short weekday names. */
export function upcomingDayLabels(now: Date, days: number): string[] {
  return Array.from({ length: days }, (_, index) => {
    if (index === 0) return 'завтра';
    const date = new Date(now);
    date.setDate(date.getDate() + index + 1);
    return WEEKDAY.format(date);
  });
}
