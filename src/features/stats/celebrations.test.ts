import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PENDING_CELEBRATIONS_KEY } from './celebrations';

async function freshStore() {
  vi.resetModules();
  const { useCelebrations } = await import('./celebrations');
  return useCelebrations;
}

describe('celebrations', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps uncelebrated achievements across page loads until dismissed', async () => {
    const before = await freshStore();
    before.getState().celebrate(['first-lesson']);
    before.getState().celebrate(['first-lesson', 'first-module']);
    expect(localStorage.getItem(PENDING_CELEBRATIONS_KEY)).toBe(
      JSON.stringify(['first-lesson', 'first-module']),
    );

    const after = await freshStore();
    expect(after.getState().pending).toEqual(['first-lesson', 'first-module']);
    after.getState().dismiss();
    expect(localStorage.getItem(PENDING_CELEBRATIONS_KEY)).toBeNull();
    expect((await freshStore()).getState().pending).toEqual([]);
  });

  it('ignores a malformed stored value', async () => {
    localStorage.setItem(PENDING_CELEBRATIONS_KEY, '{oops');
    expect((await freshStore()).getState().pending).toEqual([]);
    localStorage.setItem(PENDING_CELEBRATIONS_KEY, JSON.stringify(['a', 3, null]));
    expect((await freshStore()).getState().pending).toEqual(['a']);
  });
});
