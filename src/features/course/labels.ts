import { TEST_OUT_SCORE, TEST_PASS_SCORE } from '../../progress/moduleCompletion';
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

function percentLabel(share: number): string {
  return `${String(Math.round(share * 100))}%`;
}

/** Caption under the module-test link: best score, pass threshold or when it opens. */
export function moduleTestCaption(
  state: Pick<ModuleState, 'status' | 'bestTestScore'>,
  allLessonsDone: boolean,
): string {
  if (state.bestTestScore !== undefined) {
    return `Найкращий результат: ${percentLabel(state.bestTestScore)}`;
  }
  if (state.status === 'locked') return `Тест наперед — поріг ${percentLabel(TEST_OUT_SCORE)}`;
  if (allLessonsDone) return `Поріг — ${percentLabel(TEST_PASS_SCORE)} правильних`;
  return 'Відкриється після всіх уроків';
}
