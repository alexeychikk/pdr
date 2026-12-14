import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  forgetSearch,
  parseRecentSearches,
  rememberSearch,
  useRecentSearches,
  withoutRecentSearch,
  withRecentSearch,
} from './recentSearches';

afterEach(() => {
  localStorage.clear();
});

describe('recent searches', () => {
  it('keeps the newest five without duplicates', () => {
    let recent: string[] = [];
    for (const query of ['a1', 'b2', 'c3', 'd4', 'e5', 'f6'])
      recent = withRecentSearch(recent, query);
    expect(recent).toEqual(['f6', 'e5', 'd4', 'c3', 'b2']);
    expect(withRecentSearch(recent, ' C3 ')).toEqual(['C3', 'f6', 'e5', 'd4', 'b2']);
    expect(withRecentSearch(recent, '  ')).toEqual(recent);
  });

  it('removes a search case-insensitively', () => {
    expect(withoutRecentSearch(['Обгін', 'зупинка'], 'обгін')).toEqual(['зупинка']);
  });

  it('tolerates corrupted storage', () => {
    expect(parseRecentSearches('not json')).toEqual([]);
    expect(parseRecentSearches('{"a":1}')).toEqual([]);
    expect(parseRecentSearches('["обгін", 3, ""]')).toEqual(['обгін']);
  });

  it('stores searches on the device', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => {
      rememberSearch('обгін');
      rememberSearch('2.1');
    });
    expect(result.current).toEqual(['2.1', 'обгін']);
    act(() => {
      forgetSearch('2.1');
      forgetSearch('обгін');
    });
    expect(result.current).toEqual([]);
    expect(localStorage.getItem('pdr.recentSearches')).toBeNull();
  });
});
