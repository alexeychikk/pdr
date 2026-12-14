import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readDeviceValue, useDeviceValue, writeDeviceValue } from './deviceStorage';

const KEY = 'pdr.test';

function refuseWrites(): void {
  const refuse = () => {
    throw new DOMException('full', 'QuotaExceededError');
  };
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(refuse);
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  writeDeviceValue(KEY, null);
});

describe('device storage', () => {
  it('stores values in localStorage', () => {
    writeDeviceValue(KEY, 'a');
    expect(localStorage.getItem(KEY)).toBe('a');
    expect(readDeviceValue(KEY)).toBe('a');
  });

  it('keeps a value the browser refused to store for the rest of the visit', () => {
    localStorage.setItem(KEY, 'old');
    refuseWrites();
    writeDeviceValue(KEY, 'new');
    expect(readDeviceValue(KEY)).toBe('new');
    writeDeviceValue(KEY, null);
    expect(readDeviceValue(KEY)).toBeNull();
  });

  it('works when localStorage cannot be read at all', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    refuseWrites();
    expect(readDeviceValue(KEY)).toBeNull();
    writeDeviceValue(KEY, 'b');
    expect(readDeviceValue(KEY)).toBe('b');
  });

  it('follows changes made in another tab', () => {
    const { result } = renderHook(() => useDeviceValue(KEY));
    expect(result.current).toBeNull();
    act(() => {
      localStorage.setItem(KEY, 'other-tab');
      window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: 'other-tab' }));
    });
    expect(result.current).toBe('other-tab');
  });
});
