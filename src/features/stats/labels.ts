import { plural } from '../review/labels';

export const DAY_FORMS = ['день', 'дні', 'днів'] as const;
export const QUESTION_FORMS = ['питання', 'питання', 'питань'] as const;
export const ANSWER_FORMS = ['відповідь', 'відповіді', 'відповідей'] as const;

const WEEKDAY = new Intl.DateTimeFormat('uk', { weekday: 'short' });
const SHORT_DATE = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'short' });
const LONG_DATE = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'long', year: 'numeric' });

export function weekdayLabel(date: Date): string {
  return WEEKDAY.format(date);
}

export function shortDate(date: Date): string {
  return SHORT_DATE.format(date);
}

export function longDate(iso: string): string {
  return LONG_DATE.format(new Date(iso));
}

export function percent(share: number): string {
  return `${String(Math.round(share * 100))}%`;
}

export function streakLabel(days: number): string {
  return `${plural(days, DAY_FORMS)} поспіль`;
}

export function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 5) return 'Доброї ночі!';
  if (hour < 12) return 'Доброго ранку!';
  if (hour < 18) return 'Добрий день!';
  return 'Добрий вечір!';
}

export { plural };
