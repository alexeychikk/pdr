import { regulator, trafficLights } from '../../content/load';
import type { RegulatorSignal, TrafficLightSignal } from '../../content/schema';

/** What a traffic-light signal means for the one it addresses. */
export type SignalVerdict = 'go' | 'caution' | 'stop' | 'info';

export const SIGNAL_VERDICT: Readonly<Record<string, SignalVerdict>> = {
  'vehicle-red': 'stop',
  'vehicle-red-flashing': 'stop',
  'vehicle-red-yellow': 'stop',
  'vehicle-yellow': 'stop',
  'vehicle-yellow-flashing': 'caution',
  'vehicle-green': 'go',
  'vehicle-green-flashing': 'caution',
  'vehicle-green-arrow': 'go',
  'vehicle-green-contour-arrow': 'go',
  'vehicle-contour-arrows-red-yellow': 'stop',
  'section-arrow-with-green': 'go',
  'section-arrow-with-red': 'caution',
  'section-off': 'stop',
  'green-arrow-plate': 'caution',
  'vehicle-horizontal': 'info',
  'two-yellow-flashing': 'caution',
  'two-red-flashing': 'stop',
  'reversible-red-x': 'stop',
  'reversible-green-arrow': 'go',
  'reversible-yellow-arrow': 'stop',
  'reversible-off': 'stop',
  'tram-left': 'go',
  'tram-straight': 'go',
  'tram-right': 'go',
  'tram-stop': 'stop',
  'railway-red-flashing': 'stop',
  'railway-white-flashing': 'caution',
  'pedestrian-red': 'stop',
  'pedestrian-green': 'go',
};

export const VERDICT_LABEL: Record<SignalVerdict, string> = {
  go: '✓ Рух дозволено',
  caution: '! Дозволено, але з умовою',
  stop: '✕ Рух заборонено',
  info: 'ℹ Довідка',
};

/** Answer choices of the traffic-light quiz (the info-only signals are not asked). */
export const VERDICT_ANSWERS: { verdict: Exclude<SignalVerdict, 'info'>; label: string }[] = [
  { verdict: 'go', label: 'Так, рух дозволено' },
  { verdict: 'caution', label: 'Так, але з обережністю або поступившись дорогою' },
  { verdict: 'stop', label: 'Ні, рух заборонено' },
];

export const LIGHT_CATEGORY_LABEL: Readonly<Record<string, string>> = {
  vehicle: 'Транспортний',
  'arrow-section': 'Додаткова секція',
  'arrow-plate': 'Табличка зі стрілкою',
  reversible: 'Реверсивний',
  tram: 'Трамвайний',
  railway: 'Залізничний переїзд',
  pedestrian: 'Пішохідний',
};

export function verdictOf(signal: TrafficLightSignal): SignalVerdict {
  return SIGNAL_VERDICT[signal.id] ?? 'info';
}

export function isFlashing(signal: TrafficLightSignal): boolean {
  return signal.id.includes('flashing');
}

export function lightCategories(): { id: string; label: string; signals: TrafficLightSignal[] }[] {
  const ids = [...new Set(trafficLights.signals.map((signal) => signal.category))];
  return ids.map((id) => ({
    id,
    label: LIGHT_CATEGORY_LABEL[id] ?? id,
    signals: trafficLights.signals.filter((signal) => signal.category === id),
  }));
}

export type RegulatorSide = 'left' | 'front' | 'right' | 'back';
export type Direction = 'left' | 'straight' | 'right' | 'u-turn';

export const SIDES: { side: RegulatorSide; label: string }[] = [
  { side: 'left', label: 'З лівого боку' },
  { side: 'front', label: 'Перед грудьми' },
  { side: 'right', label: 'З правого боку' },
  { side: 'back', label: 'За спиною' },
];

export const DIRECTIONS: { direction: Direction; label: string; arrow: string }[] = [
  { direction: 'left', label: 'Ліворуч', arrow: '↰' },
  { direction: 'straight', label: 'Прямо', arrow: '↑' },
  { direction: 'right', label: 'Праворуч', arrow: '↱' },
  { direction: 'u-turn', label: 'Розворот', arrow: '↶' },
];

const SIDEWAYS: Record<RegulatorSide, Direction[]> = {
  left: ['straight', 'right'],
  right: ['straight', 'right'],
  front: [],
  back: [],
};

/**
 * Directions open to non-rail vehicles approaching from each side of the regulator (point 8.8).
 * Signals without sides (the stop request of 8.9) are not part of the intersection trainer.
 */
export const REGULATOR_DIRECTIONS: Readonly<Record<string, Record<RegulatorSide, Direction[]>>> = {
  'arms-sideways': SIDEWAYS,
  'arms-lowered': SIDEWAYS,
  'right-arm-bent': SIDEWAYS,
  'right-arm-forward': {
    left: ['left', 'straight', 'right', 'u-turn'],
    front: ['right'],
    right: [],
    back: [],
  },
  'arm-raised': { left: [], front: [], right: [], back: [] },
};

export function intersectionSignals(): RegulatorSignal[] {
  return regulator.signals.filter((signal) => signal.sides.length > 0);
}

export function allowedDirections(signalId: string, side: RegulatorSide): Direction[] {
  return REGULATOR_DIRECTIONS[signalId]?.[side] ?? [];
}

export function sameDirections(a: readonly Direction[], b: readonly Direction[]): boolean {
  return a.length === b.length && a.every((direction) => b.includes(direction));
}
