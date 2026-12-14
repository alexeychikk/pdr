import { describe, expect, it } from 'vitest';
import {
  buildCatalogQuestion,
  catalogEntries,
  catalogGroups,
  FIND_OPTIONS,
  MEANING_OPTIONS,
  pickTargets,
  reviewPriority,
  type CatalogKind,
} from './catalogQuiz';
import { nextSrsState } from '../../progress/srs';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe.each<CatalogKind>(['sign', 'mark'])('catalog quiz (%s)', (kind) => {
  const pool = catalogEntries(kind);
  const groups = catalogGroups(kind);

  it('asks about every catalog entry with plausible, unambiguous options', () => {
    const random = seeded(7);
    for (const target of pool) {
      const groupNames = new Set(
        pool.filter((entry) => entry.group === target.group).map((entry) => entry.name),
      );
      for (const [mode, size] of [
        ['meaning', MEANING_OPTIONS],
        ['find', FIND_OPTIONS],
      ] as const) {
        const question = buildCatalogQuestion(mode, target, pool, groups, random);
        const names = question.options.map((option) => option.label);
        expect(question.options).toHaveLength(size);
        expect(new Set(names).size).toBe(size);
        expect(question.options.filter((option) => option.id === question.correct)).toHaveLength(1);
        const sameGroup = question.options.filter((option) => option.entry?.group === target.group);
        expect(sameGroup.length).toBe(Math.min(size, groupNames.size));
      }
    }
  });

  it('offers every group in the group question', () => {
    const [target] = pool;
    if (!target) throw new Error('empty catalog');
    const question = buildCatalogQuestion('group', target, pool, groups);
    expect(question.options.map((option) => option.id)).toEqual(groups.map((group) => group.id));
    expect(question.correct).toBe(target.group);
  });

  it('picks higher-priority targets first', () => {
    const favourite = pool[3];
    const picked = pickTargets(pool, 5, (entry) => (entry === favourite ? 1 : 0), seeded(3));
    expect(picked).toHaveLength(5);
    expect(picked[0]).toBe(favourite);
  });
});

describe('review priority', () => {
  it('ranks due items first, unseen next and items scheduled later last', () => {
    const now = new Date('2026-12-14T10:00:00');
    const priority = reviewPriority(
      {
        'light:due': nextSrsState(undefined, 'again', now),
        'light:later': nextSrsState(undefined, 'good', now),
      },
      now,
    );
    expect(['light:later', 'light:new', 'light:due'].map(priority)).toEqual([0, 1, 2]);
  });
});
