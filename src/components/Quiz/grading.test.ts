import { describe, expect, it } from 'vitest';
import { questionSchema, type Question } from '../../content/schema';
import {
  answerForKey,
  correctAnswerText,
  initialOrder,
  isAnswer,
  isCorrect,
  moveItem,
  partialHits,
  rulePointIds,
} from './grading';

const base = { explanation: 'Див. [п. 1.2](p:1.2)', refs: ['p:1.2'] };
const single = questionSchema.parse({
  ...base,
  id: 'm.single',
  type: 'single',
  prompt: 'Q',
  options: [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' },
  ],
  answer: 'b',
});
const multiple = questionSchema.parse({
  ...base,
  id: 'm.multiple',
  type: 'multiple',
  prompt: 'Q',
  options: [
    { id: 'a', text: 'A' },
    { id: 'b', text: 'B' },
    { id: 'c', text: 'C' },
  ],
  answers: ['a', 'c'],
});
const yesNo = questionSchema.parse({
  ...base,
  id: 'm.bool',
  type: 'boolean',
  prompt: 'Q',
  answer: false,
});
const order = questionSchema.parse({
  ...base,
  id: 'm.order',
  type: 'order',
  prompt: 'Q',
  items: [
    { id: 'a', text: 'Перший' },
    { id: 'b', text: 'Другий' },
    { id: 'c', text: 'Третій' },
  ],
}) as Extract<Question, { type: 'order' }>;

describe('isCorrect', () => {
  it('grades every question type', () => {
    expect(isCorrect(single, 'b')).toBe(true);
    expect(isCorrect(single, 'a')).toBe(false);
    expect(isCorrect(multiple, ['c', 'a'])).toBe(true);
    expect(isCorrect(multiple, ['a'])).toBe(false);
    expect(isCorrect(multiple, ['a', 'b', 'c'])).toBe(false);
    expect(isCorrect(yesNo, false)).toBe(true);
    expect(isCorrect(yesNo, true)).toBe(false);
    expect(isCorrect(order, ['a', 'b', 'c'])).toBe(true);
    expect(isCorrect(order, ['b', 'a', 'c'])).toBe(false);
  });

  it('treats missing or malformed answers as wrong', () => {
    expect(isCorrect(single, undefined)).toBe(false);
    expect(isCorrect(single, 'z')).toBe(false);
    expect(isCorrect(multiple, [])).toBe(false);
    expect(isCorrect(yesNo, 'false')).toBe(false);
    expect(isCorrect(order, ['a', 'b'])).toBe(false);
    expect(isAnswer(order, ['a', 'b', 'c'])).toBe(true);
  });
});

describe('feedback helpers', () => {
  it('reports partial hits of a multiple-choice answer', () => {
    expect(partialHits(multiple, ['a', 'b'])).toEqual({ hits: 1, total: 2 });
    expect(partialHits(single, 'a')).toBeUndefined();
  });

  it('describes the correct answer', () => {
    expect(correctAnswerText(single)).toBe('B');
    expect(correctAnswerText(multiple)).toBe('A; C');
    expect(correctAnswerText(yesNo)).toBe('Ні');
    expect(correctAnswerText(order)).toBe('1. Перший → 2. Другий → 3. Третій');
  });

  it('lists the rule points among refs once', () => {
    expect(rulePointIds(['p:1.2', 'term:x', 'p:1.2', 'p:8.7.3'])).toEqual(['1.2', '8.7.3']);
  });
});

describe('answer input', () => {
  it('maps number keys to answers', () => {
    expect(answerForKey(single, undefined, 0)).toBe('a');
    expect(answerForKey(single, undefined, 5)).toBeUndefined();
    expect(answerForKey(multiple, ['a'], 2)).toEqual(['a', 'c']);
    expect(answerForKey(multiple, ['a', 'c'], 0)).toEqual(['c']);
    expect(answerForKey(yesNo, undefined, 0)).toBe(true);
    expect(answerForKey(yesNo, undefined, 1)).toBe(false);
    expect(answerForKey(order, undefined, 0)).toBeUndefined();
  });

  it('never starts an order question already solved', () => {
    expect(initialOrder(order, () => 0.999)).not.toEqual(['a', 'b', 'c']);
    for (let seed = 0; seed < 20; seed += 1) {
      const result = initialOrder(order, () => (seed % 10) / 10);
      expect(result).toHaveLength(3);
      expect(isCorrect(order, result)).toBe(false);
    }
  });

  it('moves an item within the order', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 5)).toEqual(['a', 'b', 'c']);
  });
});
