import { describe, expect, it } from 'vitest';
import { groupByModule, mistakesQueue } from './mistakesQueue';

const mistakes = {
  'b.q1': { addedAt: '2026-12-14T10:00:02.000Z', streak: 1 },
  'a.q1': { addedAt: '2026-12-14T10:00:01.000Z', streak: 0 },
  'gone.q1': { addedAt: '2026-12-14T10:00:00.000Z', streak: 0 },
};
const moduleOf = (id: string) => (id.startsWith('gone') ? undefined : id.split('.')[0]);

describe('mistakes queue', () => {
  it('lists existing questions oldest first, optionally of one module', () => {
    expect(mistakesQueue(mistakes, moduleOf).map((item) => item.questionId)).toEqual([
      'a.q1',
      'b.q1',
    ]);
    expect(mistakesQueue(mistakes, moduleOf, 'b')).toEqual([
      { questionId: 'b.q1', moduleId: 'b', addedAt: '2026-12-14T10:00:02.000Z', streak: 1 },
    ]);
  });

  it('groups by module in course order', () => {
    const groups = groupByModule(mistakesQueue(mistakes, moduleOf), ['b', 'a', 'c']);
    expect(groups.map((group) => group.moduleId)).toEqual(['b', 'a']);
  });
});
