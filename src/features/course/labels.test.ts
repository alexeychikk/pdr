import { describe, expect, it } from 'vitest';
import { moduleTestCaption } from './labels';

describe('moduleTestCaption', () => {
  it('shows the best score once the test was taken', () => {
    expect(moduleTestCaption({ status: 'locked', bestTestScore: 0.75 }, false)).toBe(
      'Найкращий результат: 75%',
    );
  });

  it('offers the test-out threshold on a locked module', () => {
    expect(moduleTestCaption({ status: 'locked' }, false)).toBe('Тест наперед — поріг 90%');
  });

  it('shows the pass threshold after all lessons and waits for them otherwise', () => {
    expect(moduleTestCaption({ status: 'in_progress' }, true)).toBe('Поріг — 80% правильних');
    expect(moduleTestCaption({ status: 'in_progress' }, false)).toBe(
      'Відкриється після всіх уроків',
    );
  });
});
