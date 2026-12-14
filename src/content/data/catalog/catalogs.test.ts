import { describe, expect, it } from 'vitest';
import {
  markingsCatalogSchema,
  regulatorCatalogSchema,
  signsCatalogSchema,
  trafficLightsCatalogSchema,
} from '../../schema';
import markingsJson from './markings.json';
import regulatorJson from './regulator.json';
import signsJson from './signs.json';
import trafficLightsJson from './traffic-lights.json';

/**
 * Entries per group in sections 33 and 34 of the official rules, as listed on
 * https://pdr.infotech.gov.ua/theory/road-signs and /theory/road-markings.
 */
const OFFICIAL_SIGNS = {
  1: { entries: 58, lastNumber: 41 },
  2: { entries: 6, lastNumber: 6 },
  3: { entries: 45, lastNumber: 45 },
  4: { entries: 26, lastNumber: 24 },
  5: { entries: 132, lastNumber: 96 },
  6: { entries: 29, lastNumber: 23 },
  7: { entries: 73, lastNumber: 30 },
} as const;
const OFFICIAL_MARKINGS = {
  horizontal: { prefix: 1, entries: 51, lastNumber: 39 },
  vertical: { prefix: 2, entries: 15, lastNumber: 6 },
} as const;
const MEDIA_BUDGET_BYTES = 1_000_000;

const signs = signsCatalogSchema.parse(signsJson).signs;
const markings = markingsCatalogSchema.parse(markingsJson).markings;
const trafficLights = trafficLightsCatalogSchema.parse(trafficLightsJson).signals;
const regulator = regulatorCatalogSchema.parse(regulatorJson).signals;

const media = import.meta.glob<string>('../media/**/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function baseNumbers(codes: string[]): number[] {
  return [...new Set(codes.map((code) => Number(code.split('.')[1])))].sort((a, b) => a - b);
}

function range(last: number): number[] {
  return Array.from({ length: last }, (_, i) => i + 1);
}

describe('sign and marking catalogs', () => {
  it.each(Object.entries(OFFICIAL_SIGNS))(
    'has every sign of group %s',
    (group, { entries, lastNumber }) => {
      const codes = signs.filter((sign) => sign.group === Number(group)).map((sign) => sign.id);
      expect(codes).toHaveLength(entries);
      expect(codes.every((code) => code.startsWith(`${group}.`))).toBe(true);
      expect(baseNumbers(codes)).toEqual(range(lastNumber));
    },
  );

  it.each(Object.entries(OFFICIAL_MARKINGS))(
    'has every %s marking',
    (group, { prefix, entries, lastNumber }) => {
      const codes = markings.filter((marking) => marking.group === group).map((m) => m.id);
      expect(codes).toHaveLength(entries);
      expect(codes.every((code) => code.startsWith(`${String(prefix)}.`))).toBe(true);
      expect(baseNumbers(codes)).toEqual(range(lastNumber));
    },
  );

  it('gives every entry its own image', () => {
    const entries = [...signs, ...markings, ...trafficLights, ...regulator];
    const images = entries.map((entry) => entry.image);
    expect(new Set(images).size).toBe(images.length);
    expect(images.filter((image) => !(`../media/${image}` in media))).toEqual([]);
  });

  it('keeps vector media small enough for offline caching', () => {
    const total = Object.values(media).reduce(
      (sum, svg) => sum + new TextEncoder().encode(svg).length,
      0,
    );
    expect(total).toBeLessThan(MEDIA_BUDGET_BYTES);
  });
});

describe('signal catalogs', () => {
  it('covers every kind of traffic light from point 8.7', () => {
    const categories = new Set(trafficLights.map((signal) => signal.category));
    expect([...categories].sort()).toEqual(
      [
        'arrow-plate',
        'arrow-section',
        'pedestrian',
        'railway',
        'reversible',
        'tram',
        'vehicle',
      ].sort(),
    );
  });

  it('describes every side of the regulator for each gesture of point 8.8', () => {
    for (const signal of regulator.filter((entry) => entry.rules.includes('p:8.8'))) {
      expect(signal.sides.map((side) => side.side).sort()).toEqual([
        'back',
        'front',
        'left',
        'right',
      ]);
    }
  });
});
