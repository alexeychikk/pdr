import index from 'virtual:pdr-content-index';

export interface ModuleItems {
  cards: readonly string[];
  questions: readonly string[];
  /** Questions that may appear in the exam simulation (`exam` is not `false`). */
  examQuestions: readonly string[];
}

const EMPTY: ModuleItems = { cards: [], questions: [], examQuestions: [] };

/** Card and question ids of a module, known without loading its content. */
export function moduleItems(moduleId: string): ModuleItems {
  return index.modules[moduleId] ?? EMPTY;
}

/** Ids of the glossary terms, without their definitions. */
export const glossaryTermIds = index.glossaryTermIds;
