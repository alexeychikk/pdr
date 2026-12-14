import type { Location } from 'react-router';

const INITIAL_ENTRY_KEY = 'default';

/**
 * Key under which `ScrollRestoration` saves a position. Every document load in a tab starts on
 * the same `default` key, so that entry is keyed by its URL instead: otherwise a deep link like
 * `/rules/10#p10.6` would be scrolled to the position saved for the previously loaded page.
 */
export function scrollRestorationKey(location: Location): string {
  return location.key === INITIAL_ENTRY_KEY
    ? `${location.pathname}${location.search}${location.hash}`
    : location.key;
}
