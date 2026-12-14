import { describe, expect, it } from 'vitest';
import { refHref } from './paths';

describe('refHref', () => {
  it.each([
    ['p:10.3', '/rules/10#p10.3'],
    ['p:8.7.3', '/rules/8#p8.7.3'],
    ['sec:33', '/rules/33'],
    ['sign:5.38.1', '/signs/5.38.1'],
    ['mark:1.1', '/markings/1.1'],
    ['term:doroha', '/glossary#doroha'],
    ['light:vehicle-red', '/signals#light-vehicle-red'],
  ] as const)('%s → %s', (ref, href) => {
    expect(refHref(ref)).toBe(href);
  });
});
