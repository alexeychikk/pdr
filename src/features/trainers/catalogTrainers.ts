import { paths } from '../../app/paths';
import { isLearned } from '../../progress/srs';
import type { Progress } from '../../progress/schema';
import type { CatalogEntry, CatalogKind, CatalogQuizMode } from './catalogQuiz';

/** Trainer ids of `/trainers/:trainer`. */
export const CATALOG_TRAINER_PREFIX: Record<CatalogKind, string> = {
  sign: 'signs',
  mark: 'markings',
};

export const CATALOG_QUIZ_MODES: { mode: CatalogQuizMode; title: string; subtitle: string }[] = [
  { mode: 'meaning', title: 'Що означає?', subtitle: 'Впізнайте за зображенням' },
  { mode: 'find', title: 'Знайдіть', subtitle: 'Оберіть потрібне серед схожих' },
  { mode: 'group', title: 'Яка група?', subtitle: 'Розкладіть за групами' },
];

export const CATALOG_NOUN: Record<
  CatalogKind,
  { title: string; one: string; detail: (id: string) => string; list: (group?: string) => string }
> = {
  sign: { title: 'Дорожні знаки', one: 'Знак', detail: paths.sign, list: paths.signs },
  mark: { title: 'Дорожня розмітка', one: 'Розмітка', detail: paths.marking, list: paths.markings },
};

export function catalogTrainerId(kind: CatalogKind, mode: CatalogQuizMode): string {
  return `${CATALOG_TRAINER_PREFIX[kind]}-${mode}`;
}

/** Parses `signs-meaning` → `{ kind: 'sign', mode: 'meaning' }`. */
export function parseCatalogTrainer(
  trainer: string,
): { kind: CatalogKind; mode: CatalogQuizMode } | undefined {
  for (const kind of ['sign', 'mark'] as const) {
    for (const { mode } of CATALOG_QUIZ_MODES) {
      if (trainer === catalogTrainerId(kind, mode)) return { kind, mode };
    }
  }
  return undefined;
}

export type Mastery = 'new' | 'learning' | 'learned';

export const MASTERY_LABEL: Record<Mastery, string> = {
  new: 'ще не вивчали',
  learning: 'вивчаєте',
  learned: 'засвоєно',
};

export function masteryOf(
  progress: Pick<Progress, 'srs' | 'questions'>,
  entry: CatalogEntry,
): Mastery {
  const state = progress.srs[entry.ref];
  if (isLearned(state)) return 'learned';
  return state || progress.questions[entry.ref] ? 'learning' : 'new';
}
