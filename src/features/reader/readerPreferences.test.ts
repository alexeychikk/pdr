import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { resolvePointId } from './readerData';
import {
  DEFAULT_TEXT_SIZE,
  parsePointId,
  parseTextSize,
  setLastReadPoint,
  setReaderTextSize,
  stepTextSize,
  useLastReadPoint,
  useReaderTextSize,
} from './readerPreferences';

afterEach(() => {
  localStorage.clear();
});

describe('reader text size', () => {
  it('accepts only the supported sizes', () => {
    expect(parseTextSize('20')).toBe(20);
    expect(parseTextSize('17')).toBe(DEFAULT_TEXT_SIZE);
    expect(parseTextSize(null)).toBe(DEFAULT_TEXT_SIZE);
  });

  it('steps within 16–22 px', () => {
    expect(stepTextSize(18, 1)).toBe(20);
    expect(stepTextSize(22, 1)).toBe(22);
    expect(stepTextSize(16, -1)).toBe(16);
  });

  it('is stored on the device and shared with subscribers', () => {
    const { result } = renderHook(() => useReaderTextSize());
    expect(result.current).toBe(DEFAULT_TEXT_SIZE);
    act(() => {
      setReaderTextSize(22);
    });
    expect(result.current).toBe(22);
    expect(localStorage.getItem('pdr.readerTextSize')).toBe('22');
    act(() => {
      setReaderTextSize(DEFAULT_TEXT_SIZE);
    });
    expect(localStorage.getItem('pdr.readerTextSize')).toBeNull();
  });
});

describe('last read point', () => {
  it('ignores values that are not point numbers', () => {
    expect(parsePointId('12.10.1.1')).toBe('12.10.1.1');
    expect(parsePointId('10')).toBeUndefined();
    expect(parsePointId('<script>')).toBeUndefined();
  });

  it('remembers the last point', () => {
    const { result } = renderHook(() => useLastReadPoint());
    expect(result.current).toBeUndefined();
    act(() => {
      setLastReadPoint('10.3');
    });
    expect(result.current).toBe('10.3');
  });
});

describe('resolvePointId', () => {
  const ids = ['10.1', '10.2', '10.3', '10.10'];

  it('accepts full and in-section numbers', () => {
    expect(resolvePointId('10.3', 10, ids)).toBe('10.3');
    expect(resolvePointId(' 3 ', 10, ids)).toBe('10.3');
    expect(resolvePointId('10', 10, ids)).toBe('10.10');
    expect(resolvePointId('п. 10,2', 10, ids)).toBe('10.2');
  });

  it('rejects points outside the section and garbage', () => {
    expect(resolvePointId('9.1', 10, ids)).toBeUndefined();
    expect(resolvePointId('abc', 10, ids)).toBeUndefined();
    expect(resolvePointId('', 10, ids)).toBeUndefined();
  });
});
