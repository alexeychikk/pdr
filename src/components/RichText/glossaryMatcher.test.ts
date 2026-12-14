import { describe, expect, it } from 'vitest';
import type { GlossaryTerm } from '../../content/schema';
import { createGlossaryMatcher, splitByTerms } from './glossaryMatcher';

const terms: GlossaryTerm[] = [
  {
    id: 'doroha',
    term: 'Дорога',
    forms: ['дорога', 'дороги', 'дорогу'],
    definition: 'x',
    ref: 'p:1.10',
  },
  {
    id: 'holovna-doroha',
    term: 'Головна дорога',
    forms: ['головна дорога', 'головній дорозі'],
    definition: 'x',
    ref: 'p:1.10',
  },
  { id: 'obiekt', term: "Об'єкт", forms: ['об’єкт'], definition: 'x', ref: 'p:1.10' },
];
const matcher = createGlossaryMatcher(terms);

describe('glossary matcher', () => {
  it('marks whole-word forms case-insensitively, once per term', () => {
    const segments = splitByTerms('Дорога і ще дорогу, бездорожжя', matcher, new Set());
    expect(segments).toEqual([
      { text: 'Дорога', termId: 'doroha' },
      { text: ' і ще дорогу, бездорожжя' },
    ]);
  });

  it('prefers the longest form', () => {
    const segments = splitByTerms('по головній дорозі', matcher, new Set());
    expect(segments[1]).toEqual({ text: 'головній дорозі', termId: 'holovna-doroha' });
  });

  it('skips terms already seen in the point and accepts any apostrophe', () => {
    const seen = new Set(['doroha']);
    const segments = splitByTerms("дорога та об'єкт", matcher, seen);
    expect(segments).toEqual([{ text: 'дорога та ' }, { text: "об'єкт", termId: 'obiekt' }]);
    expect(seen.has('obiekt')).toBe(true);
  });
});
