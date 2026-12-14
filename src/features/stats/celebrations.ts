import { create } from 'zustand';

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
