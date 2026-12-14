import { useMemo } from 'react';
import { readDeviceValue, useDeviceValue, writeDeviceValue } from '../../app/deviceStorage';

export const MAX_RECENT_SEARCHES = 5;

const RECENT_SEARCHES_KEY = 'pdr.recentSearches';

export function parseRecentSearches(value: string | null): string[] {
  if (value === null) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function sameQuery(a: string, b: string): boolean {
  return a.toLocaleLowerCase('uk') === b.toLocaleLowerCase('uk');
}

/** `recent` with `query` moved to the front, without case-insensitive duplicates. */
export function withRecentSearch(recent: readonly string[], query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return [...recent];
  return [trimmed, ...recent.filter((item) => !sameQuery(item, trimmed))].slice(
    0,
    MAX_RECENT_SEARCHES,
  );
}

export function withoutRecentSearch(recent: readonly string[], query: string): string[] {
  return recent.filter((item) => !sameQuery(item, query));
}

function update(recipe: (recent: string[]) => string[]): void {
  const next = recipe(parseRecentSearches(readDeviceValue(RECENT_SEARCHES_KEY)));
  writeDeviceValue(RECENT_SEARCHES_KEY, next.length ? JSON.stringify(next) : null);
}

/** The last searches on this device, newest first. */
export function useRecentSearches(): string[] {
  const raw = useDeviceValue(RECENT_SEARCHES_KEY);
  return useMemo(() => parseRecentSearches(raw), [raw]);
}

export function rememberSearch(query: string): void {
  update((recent) => withRecentSearch(recent, query));
}

export function forgetSearch(query: string): void {
  update((recent) => withoutRecentSearch(recent, query));
}
