import { markings, signs } from '../../content/load';
import type { Ref } from '../../content/schema';
import { isDueToday } from '../../progress/srs';
import type { Progress } from '../../progress/schema';

export type CatalogKind = 'sign' | 'mark';
export type CatalogQuizMode = 'meaning' | 'find' | 'group';

/** A sign or marking as the trainers see it. */
export interface CatalogEntry {
  ref: Ref;
  kind: CatalogKind;
  id: string;
  group: string;
  name: string;
  image: string;
  description: string;
  explanation?: string | undefined;
  rules: Ref[];
  related: Ref[];
}

export interface CatalogGroup {
  id: string;
  title: string;
}

export interface CatalogQuestion {
  mode: CatalogQuizMode;
  target: CatalogEntry;
  /** Answer choices: entries (meaning / find) or groups (group); exactly one is `correct`. */
  options: { id: string; label: string; entry?: CatalogEntry }[];
  correct: string;
}

export const MEANING_OPTIONS = 4;
export const FIND_OPTIONS = 6;

export function catalogEntries(kind: CatalogKind): CatalogEntry[] {
  if (kind === 'sign') {
    return signs.signs.map((sign) => ({
      ...sign,
      ref: `sign:${sign.id}` as Ref,
      kind,
      group: String(sign.group),
    }));
  }
  return markings.markings.map((marking) => ({
    ...marking,
    ref: `mark:${marking.id}` as Ref,
    kind,
  }));
}

/** The sign or marking with the given code. */
export function findCatalogEntry(
  kind: CatalogKind,
  id: string | undefined,
): CatalogEntry | undefined {
  return catalogEntries(kind).find((entry) => entry.id === id);
}

export function catalogGroups(kind: CatalogKind): CatalogGroup[] {
  return kind === 'sign'
    ? signs.groups.map((group) => ({ id: String(group.id), title: group.title }))
    : markings.groups.map((group) => ({ id: group.id, title: group.title }));
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }
  return result;
}

function codeDistance(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const difference = Math.abs((left[index] ?? 0) - (right[index] ?? 0));
    if (difference !== 0) return index === 0 ? 1000 * difference : difference / 10 ** (index - 1);
  }
  return 0;
}

/**
 * Plausible wrong answers: other entries of the same group with a different name, preferring codes
 * close to the target's (neighbouring signs look alike), then any other entry.
 */
export function distractors(
  target: CatalogEntry,
  pool: readonly CatalogEntry[],
  count: number,
  random: () => number,
): CatalogEntry[] {
  const names = new Set([target.name]);
  const sameGroup = pool.filter((entry) => entry.group === target.group);
  const others = pool.filter((entry) => entry.group !== target.group);
  const ranked = [
    ...shuffled(sameGroup, random)
      .map((entry) => ({ entry, score: codeDistance(entry.id, target.id) + random() * 3 }))
      .sort((a, b) => a.score - b.score)
      .map(({ entry }) => entry),
    ...shuffled(others, random),
  ];
  const chosen: CatalogEntry[] = [];
  for (const entry of ranked) {
    if (chosen.length === count) break;
    if (names.has(entry.name)) continue;
    names.add(entry.name);
    chosen.push(entry);
  }
  return chosen;
}

export function buildCatalogQuestion(
  mode: CatalogQuizMode,
  target: CatalogEntry,
  pool: readonly CatalogEntry[],
  groups: readonly CatalogGroup[],
  random: () => number = Math.random,
): CatalogQuestion {
  if (mode === 'group') {
    return {
      mode,
      target,
      options: groups.map((group) => ({ id: group.id, label: group.title })),
      correct: target.group,
    };
  }
  const size = mode === 'meaning' ? MEANING_OPTIONS : FIND_OPTIONS;
  const entries = shuffled([target, ...distractors(target, pool, size - 1, random)], random);
  return {
    mode,
    target,
    options: entries.map((entry) => ({ id: entry.id, label: entry.name, entry })),
    correct: target.id,
  };
}

/** Ranks a drilled item by its review state: due today first, then unseen, then scheduled later. */
export function reviewPriority(srs: Progress['srs'], now: Date): (ref: string) => number {
  return (ref) => {
    const state = srs[ref];
    if (!state) return 1;
    return isDueToday(state, now) ? 2 : 0;
  };
}

/** Picks `count` targets, highest priority first, ties at random. */
export function pickTargets<T>(
  pool: readonly T[],
  count: number,
  priority: (item: T) => number,
  random: () => number = Math.random,
): T[] {
  return shuffled(pool, random)
    .map((entry) => ({ entry, rank: priority(entry) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, count)
    .map(({ entry }) => entry);
}
