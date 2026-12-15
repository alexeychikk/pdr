import type { Page } from './fixtures';

/** A local daytime for specs that count today's items. */
export const DAYTIME = new Date('2026-03-02T10:00:00');

/**
 * Fixes the page's `Date` at `time` (timers keep running), so answers recorded during a spec
 * never fall on two calendar days when the run crosses midnight.
 */
export async function fixDaytime(page: Page, time: Date = DAYTIME): Promise<void> {
  await page.clock.setFixedTime(time);
}
