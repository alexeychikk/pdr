import { describe, expect, it } from 'vitest';
import { CARD_FORMS, intervalLabel, minutesFor, plural } from './labels';

describe('review labels', () => {
  it('pluralises cards in Ukrainian', () => {
    expect(plural(1, CARD_FORMS)).toBe('1 картка');
    expect(plural(3, CARD_FORMS)).toBe('3 картки');
    expect(plural(12, CARD_FORMS)).toBe('12 карток');
  });

  it('describes the next interval', () => {
    expect(intervalLabel(10 * 60 * 1000)).toBe('знову сьогодні');
    expect(intervalLabel(3 * 24 * 60 * 60 * 1000)).toBe('через 3 дні');
    expect(intervalLabel(90 * 24 * 60 * 60 * 1000)).toBe('через 3 міс.');
    expect(minutesFor(12)).toBe(4);
  });
});
