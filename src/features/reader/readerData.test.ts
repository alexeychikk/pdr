import { describe, expect, it } from 'vitest';
import { loadSectionTopicTests } from './readerData';

describe('loadSectionTopicTests', () => {
  it('returns the course module whose test covers the section', async () => {
    expect(await loadSectionTopicTests(10)).toEqual([
      { moduleId: 'maneuvering', title: expect.any(String) as string },
    ]);
  });

  it('returns nothing for a section no module covers', async () => {
    expect(await loadSectionTopicTests(99)).toEqual([]);
  });
});
