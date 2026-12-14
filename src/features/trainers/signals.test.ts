import { describe, expect, it } from 'vitest';
import { regulator, trafficLights } from '../../content/load';
import {
  intersectionSignals,
  LIGHT_CATEGORY_LABEL,
  REGULATOR_DIRECTIONS,
  SIDES,
  SIGNAL_VERDICT,
} from './signals';

describe('signal trainers cover section 8', () => {
  it('knows the verdict and category of every traffic-light signal', () => {
    for (const signal of trafficLights.signals) {
      expect(SIGNAL_VERDICT[signal.id], signal.id).toBeDefined();
      expect(LIGHT_CATEGORY_LABEL[signal.category], signal.category).toBeDefined();
    }
    expect(Object.keys(SIGNAL_VERDICT).sort()).toEqual(
      trafficLights.signals.map((signal) => signal.id).sort(),
    );
  });

  it('agrees with the official meaning on prohibitions', () => {
    for (const signal of trafficLights.signals) {
      if (SIGNAL_VERDICT[signal.id] === 'go') expect(signal.meaning).not.toMatch(/забороняє рух/);
    }
  });

  it('knows the directions of every regulator position for each side', () => {
    const withSides = intersectionSignals();
    expect(withSides.length).toBeGreaterThan(0);
    for (const signal of withSides) {
      const directions = REGULATOR_DIRECTIONS[signal.id];
      expect(directions, signal.id).toBeDefined();
      for (const { side } of SIDES) {
        const official = signal.sides.find((entry) => entry.side === side);
        expect(official, `${signal.id} ${side}`).toBeDefined();
        const allowed = directions?.[side] ?? [];
        expect(/заборонено/.test(official?.vehicles ?? '')).toBe(allowed.length === 0);
      }
    }
    for (const signal of regulator.signals.filter((entry) => entry.sides.length === 0)) {
      expect(REGULATOR_DIRECTIONS[signal.id]).toBeUndefined();
    }
  });
});
