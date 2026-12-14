import { create } from 'zustand';
import { showToast } from '../../components/Toast/toastStore';
import type { Progress } from '../../progress/schema';
import { useProgressStore } from '../../progress/store';
import { newlyUnlocked, unlockAchievements } from './achievements';
import { achievementContext } from './achievementContext';
import { dailyGoal } from './streak';

interface CelebrationState {
  /** Achievements unlocked in this session and not celebrated yet. */
  pending: string[];
  dismiss: () => void;
}

export const useCelebrations = create<CelebrationState>()((set) => ({
  pending: [],
  dismiss: () => {
    set({ pending: [] });
  },
}));

function unlockReached(progress: Progress): void {
  const ids = newlyUnlocked(progress, achievementContext());
  if (ids.length === 0) return;
  useProgressStore.getState().update((current, now) => unlockAchievements(current, ids, now));
  useCelebrations.setState(({ pending }) => ({
    pending: [...pending, ...ids.filter((id) => !pending.includes(id))],
  }));
}

function announceGoal(progress: Progress, previous: Progress): void {
  const now = new Date();
  if (dailyGoal(progress, now).done && !dailyGoal(previous, now).done) {
    showToast('Щоденну мету виконано!');
  }
}

/**
 * Unlocks achievements as soon as their condition holds (each once: the unlock time is stored)
 * and announces the daily goal when today's XP reaches it. Returns the unsubscribe function.
 */
export function trackAchievements(): () => void {
  unlockReached(useProgressStore.getState().progress);
  return useProgressStore.subscribe((state, previous) => {
    if (state.progress === previous.progress) return;
    unlockReached(state.progress);
    if (state.progress.settings === previous.progress.settings) {
      announceGoal(state.progress, previous.progress);
    }
  });
}
