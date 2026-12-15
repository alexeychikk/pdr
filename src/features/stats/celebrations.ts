import { create } from 'zustand';
import { readDeviceValue, writeDeviceValue } from '../../app/deviceStorage';

/** Device storage key of the unlocked achievements still waiting for their celebration. */
export const PENDING_CELEBRATIONS_KEY = 'pdr.pendingCelebrations';

interface CelebrationState {
  /** Unlocked achievements not celebrated yet; kept on the device until the dialog is closed. */
  pending: string[];
  celebrate: (ids: readonly string[]) => void;
  dismiss: () => void;
}

function readPending(): string[] {
  const raw = readDeviceValue(PENDING_CELEBRATIONS_KEY);
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writePending(pending: readonly string[]): void {
  writeDeviceValue(PENDING_CELEBRATIONS_KEY, pending.length > 0 ? JSON.stringify(pending) : null);
}

export const useCelebrations = create<CelebrationState>()((set) => ({
  pending: readPending(),
  celebrate: (ids) => {
    set(({ pending }) => ({
      pending: [...pending, ...ids.filter((id) => !pending.includes(id))],
    }));
  },
  dismiss: () => {
    set({ pending: [] });
  },
}));

useCelebrations.subscribe((state, previous) => {
  if (state.pending !== previous.pending) writePending(state.pending);
});
