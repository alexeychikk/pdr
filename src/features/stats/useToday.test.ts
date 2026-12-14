import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localDayKey } from '../../progress/exportImport';
import { msUntilNextDay, useToday } from './useToday';

describe('msUntilNextDay', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilNextDay(new Date(2026, 5, 10, 23, 58))).toBe(2 * 60_000);
    expect(msUntilNextDay(new Date(2026, 5, 10, 0, 0))).toBe(24 * 60 * 60_000);
  });
});

describe('useToday', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 10, 23, 58));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('turns to the new day at local midnight while the page stays open', () => {
    const { result } = renderHook(() => useToday());
    expect(localDayKey(result.current)).toBe('2026-06-10');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(localDayKey(result.current)).toBe('2026-06-10');
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    expect(localDayKey(result.current)).toBe('2026-06-11');
    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60_000);
    });
    expect(localDayKey(result.current)).toBe('2026-06-12');
  });

  it('catches up when the page becomes visible on a later day', () => {
    const { result } = renderHook(() => useToday());
    vi.setSystemTime(new Date(2026, 5, 12, 9, 0));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(localDayKey(result.current)).toBe('2026-06-12');
  });
});
