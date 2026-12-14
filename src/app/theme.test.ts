import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setThemePreference, THEME_STORAGE_KEY, useThemePreference } from './theme';

const applyTheme = vi.fn();

beforeEach(() => {
  localStorage.clear();
  window.__pdrApplyTheme = applyTheme;
});

afterEach(() => {
  vi.restoreAllMocks();
  applyTheme.mockReset();
  setThemePreference('system');
  delete window.__pdrApplyTheme;
});

describe('theme preference', () => {
  it('stores the choice and applies it', () => {
    const { result } = renderHook(() => useThemePreference());
    expect(result.current).toBe('system');
    act(() => {
      setThemePreference('dark');
    });
    expect(result.current).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(applyTheme).toHaveBeenLastCalledWith('dark');
    act(() => {
      setThemePreference('system');
    });
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('still switches the theme when the browser refuses to store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const { result } = renderHook(() => useThemePreference());
    act(() => {
      setThemePreference('light');
    });
    expect(result.current).toBe('light');
    expect(applyTheme).toHaveBeenLastCalledWith('light');
  });
});
