import { describe, expect, it } from 'vitest';
import { glossary } from '../../content/glossary';
import { buildReviewCatalog } from './reviewItems';

describe('glossary flashcards', () => {
  it('show the term image with the answer, and none for a term without one', () => {
    const { cards } = buildReviewCatalog([], {});
    const illustrated = glossary.terms.find((term) => term.image);
    const plain = glossary.terms.find((term) => !term.image);
    if (!illustrated?.image || !plain) throw new Error('Expected both kinds of terms');

    expect(cards.get(`term:${illustrated.id}`)?.answerMedia).toMatchObject({
      alt: illustrated.image.alt,
      external: true,
    });
    expect(cards.get(`term:${plain.id}`)?.answerMedia).toBeUndefined();
  });
});
