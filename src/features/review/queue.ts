import { course } from '../../content/load';
import { endOfDay, isDueToday, isLearned, newItemsLeftToday } from '../../progress/srs';
import type { Progress } from '../../progress/schema';
import type { ReviewIndex } from './reviewIndex';

export interface ReviewQueue {
  /** Scheduled items due by the end of today, most overdue first. */
  due: string[];
  /** Items never reviewed, in course order, within today's new-item allowance. */
  fresh: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function unique(keys: Iterable<string>): string[] {
  return [...new Set(keys)];
}

export function buildQueue(
  srs: Progress['srs'],
  dueCandidates: readonly string[],
  newCandidates: readonly string[],
  newLimit: number,
  now: Date,
): ReviewQueue {
  const due = unique(dueCandidates)
    .filter((key) => {
      const state = srs[key];
      return state !== undefined && isDueToday(state, now);
    })
    .sort((a, b) => (srs[a]?.due ?? '').localeCompare(srs[b]?.due ?? ''));
  const fresh = unique(newCandidates)
    .filter((key) => srs[key] === undefined)
    .slice(0, Math.max(0, newLimit));
  return { due, fresh };
}

/** Modules the learner has started; their cards and catalog entries feed the daily new items. */
export function startedModuleIds(progress: Progress): string[] {
  return course.modules
    .filter(
      (module) =>
        progress.modules[module.id]?.startedAt ?? progress.modules[module.id]?.completedAt,
    )
    .map((module) => module.id);
}

/**
 * Today's queue: everything due plus new items from started modules, or — for one deck — that
 * deck's due and new items.
 */
export function todayQueue(
  catalog: ReviewIndex,
  progress: Progress,
  now: Date,
  deckId?: string,
): ReviewQueue {
  const newLimit = newItemsLeftToday(progress, now);
  const deck = deckId === undefined ? undefined : catalog.decks.find((item) => item.id === deckId);
  if (deck) return buildQueue(progress.srs, deck.keys, deck.keys, newLimit, now);
  const fresh = startedModuleIds(progress).flatMap((id) => catalog.moduleKeys[id] ?? []);
  return buildQueue(progress.srs, catalog.keys, fresh, newLimit, now);
}

/** Number of items falling due on each of the next `days` days (tomorrow first). */
export function dueForecast(
  srs: Progress['srs'],
  keys: Iterable<string>,
  now: Date,
  days = 7,
): number[] {
  const counts = Array.from({ length: days }, () => 0);
  const today = endOfDay(now).getTime();
  for (const key of keys) {
    const state = srs[key];
    if (!state) continue;
    const offset = Math.ceil((new Date(state.due).getTime() - today) / DAY_MS) - 1;
    if (offset >= 0 && offset < days) counts[offset] = (counts[offset] ?? 0) + 1;
  }
  return counts;
}

/** The first of the next `days` days with items due: its offset (0 = tomorrow) and item count. */
export function nextReviewDay(
  srs: Progress['srs'],
  keys: Iterable<string>,
  now: Date,
  days = 7,
): { offset: number; count: number } | undefined {
  const forecast = dueForecast(srs, keys, now, days);
  const offset = forecast.findIndex((count) => count > 0);
  return offset === -1 ? undefined : { offset, count: forecast[offset] ?? 0 };
}

export function learnedShare(srs: Progress['srs'], keys: readonly string[]): number {
  if (keys.length === 0) return 0;
  return keys.filter((key) => isLearned(srs[key])).length / keys.length;
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

/** Session order: due items first, then new ones, each group shuffled. */
export function sessionOrder(queue: ReviewQueue, random: () => number = Math.random): string[] {
  return [...shuffle(queue.due, random), ...shuffle(queue.fresh, random)];
}
