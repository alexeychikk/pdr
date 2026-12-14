import { create } from 'zustand';

export const TOAST_DURATION_MS = 4000;

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastMessage {
  id: number;
  text: string;
  action?: ToastAction;
  /** Keeps the toast until the user acts on it or dismisses it. */
  persistent?: boolean;
}

interface ToastState {
  toast?: ToastMessage;
  show: (text: string, options?: { action?: ToastAction; persistent?: boolean }) => void;
  dismiss: (id?: number) => void;
}

let nextId = 1;

/** One toast at a time: a new one replaces the current one. */
export const useToastStore = create<ToastState>()((set, get) => ({
  show: (text, options = {}) => {
    set({ toast: { id: nextId++, text, ...options } });
  },
  dismiss: (id) => {
    if (id === undefined || get().toast?.id === id) set({ toast: undefined });
  },
}));

export function showToast(text: string, options?: { action?: ToastAction; persistent?: boolean }) {
  useToastStore.getState().show(text, options);
}
