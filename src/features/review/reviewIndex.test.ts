import { describe, expect, it } from 'vitest';
import { loadAllModuleContent, loadCatalogTexts } from '../../content/load';
import { reviewIndex } from './reviewIndex';
import { buildReviewCatalog } from './reviewItems';

describe('reviewIndex', () => {
  it('matches the keys and decks of the catalog built from the module content', async () => {
    const catalog = buildReviewCatalog(await loadAllModuleContent(), await loadCatalogTexts());
    expect(reviewIndex.keys).toEqual([...catalog.cards.keys()]);
    expect(reviewIndex.decks).toEqual(catalog.decks);
    expect(reviewIndex.moduleKeys).toEqual(catalog.moduleKeys);
  });
});
