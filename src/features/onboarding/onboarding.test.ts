import { beforeEach, describe, expect, it } from 'vitest';
import { readDeviceValue, writeDeviceValue } from '../../app/deviceStorage';
import { createEmptyProgress } from '../../progress/schema';
import { addXp, toggleBookmark, updateSettings } from '../../progress/updates';
import {
  hasLearningProgress,
  markOnboardingSeen,
  ONBOARDING_SEEN_KEY,
  shouldShowOnboarding,
} from './onboarding';

const now = new Date('2026-12-14T10:00:00.000Z');

describe('onboarding', () => {
  beforeEach(() => {
    writeDeviceValue(ONBOARDING_SEEN_KEY, null);
  });

  it('shows on the first launch with empty progress', () => {
    expect(shouldShowOnboarding(createEmptyProgress(now), null)).toBe(true);
  });

  it('ignores settings but not learning activity', () => {
    const empty = createEmptyProgress(now);
    expect(hasLearningProgress(updateSettings(empty, { dailyGoalXp: 20 }, now))).toBe(false);
    expect(hasLearningProgress(toggleBookmark(empty, 'p:10.1', now))).toBe(true);
    expect(hasLearningProgress(addXp(empty, 10, now))).toBe(true);
    expect(shouldShowOnboarding(addXp(empty, 10, now), null)).toBe(false);
  });

  it('is shown only until it was seen once', () => {
    markOnboardingSeen(now);
    const seen = readDeviceValue(ONBOARDING_SEEN_KEY);
    expect(seen).toBe(now.toISOString());
    markOnboardingSeen(new Date('2027-01-01T00:00:00.000Z'));
    expect(readDeviceValue(ONBOARDING_SEEN_KEY)).toBe(seen);
    expect(shouldShowOnboarding(createEmptyProgress(now), seen)).toBe(false);
  });
});
