import { redirect } from 'react-router';
import { readDeviceValue, writeDeviceValue } from '../../app/deviceStorage';
import { paths } from '../../app/paths';
import type { Progress } from '../../progress/schema';
import { useProgressStore } from '../../progress/store';

export const ONBOARDING_SEEN_KEY = 'pdr.onboardingSeen';

/** True once the learner has done anything that the progress records (settings aside). */
export function hasLearningProgress(progress: Progress): boolean {
  return (
    [
      progress.modules,
      progress.lessons,
      progress.readSections,
      progress.srs,
      progress.questions,
      progress.mistakes,
      progress.daily,
      progress.achievements,
    ].some((record) => Object.keys(record).length > 0) ||
    progress.bookmarks.length > 0 ||
    progress.exams.length > 0
  );
}

/** The welcome screen is shown once, on the first launch with empty progress. */
export function shouldShowOnboarding(progress: Progress, seen: string | null): boolean {
  return seen === null && !hasLearningProgress(progress);
}

export function onboardingSeenAt(): string | null {
  return readDeviceValue(ONBOARDING_SEEN_KEY);
}

export function markOnboardingSeen(now: Date = new Date()): void {
  if (readDeviceValue(ONBOARDING_SEEN_KEY) === null) {
    writeDeviceValue(ONBOARDING_SEEN_KEY, now.toISOString());
  }
}

/**
 * Loader of the home page: sends a first launch to the welcome screen. It lives apart from the
 * course map so the redirect does not wait for the course map chunk.
 */
export function welcomeRedirect(): null {
  if (shouldShowOnboarding(useProgressStore.getState().progress, onboardingSeenAt())) {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router follows a thrown redirect
    throw redirect(paths.welcome());
  }
  return null;
}
