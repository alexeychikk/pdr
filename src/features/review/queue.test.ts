import { describe, expect, it } from 'vitest';
import { course, glossary, loadAllModuleContent, markings, signs } from '../../content/load';
import { nextSrsState, reviewItem } from '../../progress/srs';
import { createEmptyProgress } from '../../progress/schema';
import { startModule } from '../../progress/updates';
import { buildQueue, dueForecast, sessionOrder, todayQueue } from './queue';
import { buildReviewCatalog, SIGNS_DECK } from './reviewItems';

const now = new Date('2026-12-14T10:00:00');
const tomorrow = new Date('2026-12-15T10:00:00');

describe('review queue', () => {
  it('takes due items most overdue first and new items up to the allowance', () => {
    const srs = {
      a: nextSrsState(undefined, 'again', new Date('2026-12-14T08:00:00')),
      b: nextSrsState(undefined, 'again', new Date('2026-12-14T07:00:00')),
      c: nextSrsState(undefined, 'good', now),
    };
    const queue = buildQueue(srs, ['a', 'b', 'c'], ['a', 'x', 'y', 'z'], 2, now);
    expect(queue.due).toEqual(['b', 'a']);
    expect(queue.fresh).toEqual(['x', 'y']);
    expect(sessionOrder(queue).slice(0, 2).sort()).toEqual(['a', 'b']);
  });

  it('builds cards for every module card, term, sign and marking', async () => {
    const catalog = buildReviewCatalog(await loadAllModuleContent());
    const moduleCards = (await loadAllModuleContent()).reduce(
      (sum, content) => sum + content.cards.length,
      0,
    );
    expect(catalog.cards.size).toBe(
      moduleCards + glossary.terms.length + signs.signs.length + markings.markings.length,
    );
    expect(catalog.decks.find((deck) => deck.id === SIGNS_DECK)?.keys).toHaveLength(
      signs.signs.length,
    );
  });

  it('offers new items only from started modules unless a deck is chosen', async () => {
    const catalog = buildReviewCatalog(await loadAllModuleContent());
    const empty = createEmptyProgress(now);
    expect(todayQueue(catalog, empty, now).fresh).toEqual([]);
    expect(todayQueue(catalog, empty, now, SIGNS_DECK).fresh).toHaveLength(
      empty.settings.newCardsPerDay,
    );
    const first = course.modules[0]?.id ?? '';
    const started = startModule(empty, first, now);
    const queue = todayQueue(catalog, started, now);
    expect(queue.fresh.length).toBe(started.settings.newCardsPerDay);
    expect(queue.fresh.every((key) => catalog.moduleKeys[first]?.includes(key))).toBe(true);
  });

  it('persists answers: a failed card returns today, a known one is due later', async () => {
    const catalog = buildReviewCatalog(await loadAllModuleContent());
    const [known = '', failed = ''] = catalog.decks[0]?.keys ?? [];
    let progress = reviewItem(createEmptyProgress(now), known, 'good', now);
    progress = reviewItem(progress, failed, 'again', now);
    const queue = todayQueue(catalog, progress, now);
    expect(queue.due).toEqual([failed]);
    expect(todayQueue(catalog, progress, tomorrow).due).toContain(failed);
    expect(dueForecast(progress.srs, catalog.cards.keys(), now).reduce((a, b) => a + b)).toBe(1);
  });
});
