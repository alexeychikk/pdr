import { describe, expect, it } from 'vitest';
import { glossary } from './glossary';
import { course, loadModuleContent } from './load';
import { glossaryTermIds, moduleItems } from './contentIndex';

describe('contentIndex', () => {
  it('lists the card, question and exam-question ids of every module', async () => {
    for (const { id } of course.modules) {
      const content = await loadModuleContent(id);
      expect(moduleItems(id)).toEqual({
        cards: content.cards.map((card) => card.id),
        questions: content.questions.map((question) => question.id),
        examQuestions: content.questions.filter((q) => q.exam).map((q) => q.id),
      });
    }
  });

  it('lists the glossary term ids', () => {
    expect(glossaryTermIds).toEqual(glossary.terms.map((term) => term.id));
  });

  it('is empty for a module without content', () => {
    expect(moduleItems('no-such-module')).toEqual({ cards: [], questions: [], examQuestions: [] });
  });
});
