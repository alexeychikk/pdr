import { describe, expect, it } from 'vitest';
import type { Location } from 'react-router';
import { scrollRestorationKey } from './scrollRestorationKey';

function location(key: string, path: string, hash = ''): Location {
  return { key, pathname: path, search: '', hash, state: null };
}

describe('scrollRestorationKey', () => {
  it('keeps the history key of client-side navigations', () => {
    expect(scrollRestorationKey(location('abc123', '/rules/10', '#p10.6'))).toBe('abc123');
  });

  it('keys the initial entry of a document load by its URL', () => {
    expect(scrollRestorationKey(location('default', '/rules'))).toBe('/rules');
    expect(scrollRestorationKey(location('default', '/rules/10', '#p10.6'))).toBe(
      '/rules/10#p10.6',
    );
  });
});
