import type { ModuleState } from './moduleStatus';

export const STATUS_LABEL: Record<ModuleState['status'], string> = {
  locked: 'Заблоковано',
  available: 'Доступно',
  in_progress: 'В процесі',
  completed: 'Завершено',
};

export function lessonCountLabel(count: number): string {
  const rule = new Intl.PluralRules('uk').select(count);
  const word = rule === 'one' ? 'урок' : rule === 'few' ? 'уроки' : 'уроків';
  return `${String(count)} ${word}`;
}
