import type { Progress } from '../../progress/schema';

/** Questions in one mistakes session at most. */
export const MISTAKES_SESSION_SIZE = 20;

export interface QueuedMistake {
  questionId: string;
  moduleId: string;
  addedAt: string;
  streak: number;
}

/**
 * The mistakes queue, oldest first, limited to questions that still exist in the content
 * (and to one module when given).
 */
export function mistakesQueue(
  mistakes: Progress['mistakes'],
  moduleOf: (questionId: string) => string | undefined,
  moduleId?: string,
): QueuedMistake[] {
  return Object.entries(mistakes)
    .flatMap(([questionId, entry]) => {
      const owner = moduleOf(questionId);
      if (owner === undefined || (moduleId !== undefined && owner !== moduleId)) return [];
      return [{ questionId, moduleId: owner, addedAt: entry.addedAt, streak: entry.streak }];
    })
    .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.questionId.localeCompare(b.questionId));
}

/** Queue entries grouped by module, in the order of `moduleOrder`. */
export function groupByModule(
  queue: readonly QueuedMistake[],
  moduleOrder: readonly string[],
): { moduleId: string; items: QueuedMistake[] }[] {
  return moduleOrder
    .map((moduleId) => ({ moduleId, items: queue.filter((item) => item.moduleId === moduleId) }))
    .filter((group) => group.items.length > 0);
}
