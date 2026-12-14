import { useDeviceValue, writeDeviceValue } from '../../app/deviceStorage';

export const TEXT_SIZES = [16, 18, 20, 22] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const DEFAULT_TEXT_SIZE: TextSize = 18;

const TEXT_SIZE_KEY = 'pdr.readerTextSize';
const LAST_READ_KEY = 'pdr.lastReadPoint';
const POINT_ID = /^\d+(\.\d+)+$/;

export function parseTextSize(value: string | null): TextSize {
  return TEXT_SIZES.find((size) => String(size) === value) ?? DEFAULT_TEXT_SIZE;
}

/** The next text size in `direction`, clamped to the supported range. */
export function stepTextSize(size: TextSize, direction: 1 | -1): TextSize {
  const index = TEXT_SIZES.indexOf(size) + direction;
  return TEXT_SIZES[Math.min(Math.max(index, 0), TEXT_SIZES.length - 1)] ?? size;
}

export function useReaderTextSize(): TextSize {
  return parseTextSize(useDeviceValue(TEXT_SIZE_KEY));
}

export function setReaderTextSize(size: TextSize): void {
  writeDeviceValue(TEXT_SIZE_KEY, size === DEFAULT_TEXT_SIZE ? null : String(size));
}

export function parsePointId(value: string | null): string | undefined {
  return value !== null && POINT_ID.test(value) ? value : undefined;
}

/** The rule point the learner last had at the top of the reader on this device. */
export function useLastReadPoint(): string | undefined {
  return parsePointId(useDeviceValue(LAST_READ_KEY));
}

export function setLastReadPoint(pointId: string): void {
  writeDeviceValue(LAST_READ_KEY, pointId);
}
