import { create } from 'zustand';
import { createEmptyProgress, PROGRESS_STORAGE_KEY, type Progress } from './schema';
import {
  clearStoredProgress,
  isStorageAvailable,
  loadStoredProgress,
  saveStoredProgress,
} from './storage';
import * as updates from './updates';

export const PERSIST_DEBOUNCE_MS = 300;

export interface ProgressState {
  progress: Progress;
  /** False when the browser does not let the app persist anything. */
  storageAvailable: boolean;
  /** Set when the stored document was unreadable and set aside under this key. */
  corruptBackupKey?: string;

  /** Low-level escape hatch for features with their own pure transitions (SRS, exams…). */
  update: (recipe: (progress: Progress, now: Date) => Progress) => void;
  toggleBookmark: (ref: string) => void;
  setSectionRead: (section: number, read: boolean) => void;
  startModule: (moduleId: string) => void;
  completeLesson: (lessonId: string, moduleId: string) => void;
  completeModule: (moduleId: string) => void;
  recordModuleTest: (moduleId: string, score: number, allLessonsCompleted: boolean) => void;
  recordAnswer: (questionId: string, correct: boolean, options?: updates.AnswerOptions) => void;
  addXp: (amount: number) => void;
  updateSettings: (settings: Partial<Progress['settings']>) => void;
  /** Replaces everything with an imported document (already validated and migrated). */
  replaceProgress: (progress: Progress) => void;
  resetProgress: () => void;
  dismissCorruptNotice: () => void;
}

let persistTimer: ReturnType<typeof setTimeout> | undefined;

function schedulePersist(): void {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(flushProgress, PERSIST_DEBOUNCE_MS);
}

/** Writes pending changes now (called on page hide and in tests). */
export function flushProgress(): void {
  clearTimeout(persistTimer);
  persistTimer = undefined;
  const { progress } = useProgressStore.getState();
  const saved = saveStoredProgress(progress);
  if (saved !== useProgressStore.getState().storageAvailable) {
    useProgressStore.setState({ storageAvailable: saved });
  }
}

function initialState(): Pick<ProgressState, 'progress' | 'storageAvailable' | 'corruptBackupKey'> {
  if (typeof window === 'undefined') {
    return { progress: createEmptyProgress(), storageAvailable: false };
  }
  const loaded = loadStoredProgress();
  return {
    progress: loaded.progress,
    storageAvailable: isStorageAvailable(),
    ...(loaded.corruptBackupKey ? { corruptBackupKey: loaded.corruptBackupKey } : {}),
  };
}

export const useProgressStore = create<ProgressState>()((set, get) => {
  const apply = (recipe: (progress: Progress, now: Date) => Progress) => {
    const current = get().progress;
    const next = recipe(current, new Date());
    if (next === current) return;
    set({ progress: next });
    schedulePersist();
  };
  return {
    ...initialState(),
    update: apply,
    toggleBookmark: (ref) => {
      apply((p, now) => updates.toggleBookmark(p, ref, now));
    },
    setSectionRead: (section, read) => {
      apply((p, now) => updates.setSectionRead(p, section, read, now));
    },
    startModule: (moduleId) => {
      apply((p, now) => updates.startModule(p, moduleId, now));
    },
    completeLesson: (lessonId, moduleId) => {
      apply((p, now) => updates.completeLesson(p, lessonId, moduleId, now));
    },
    completeModule: (moduleId) => {
      apply((p, now) => updates.completeModule(p, moduleId, now));
    },
    recordModuleTest: (moduleId, score, allLessonsCompleted) => {
      apply((p, now) => updates.recordModuleTest(p, moduleId, score, allLessonsCompleted, now));
    },
    recordAnswer: (questionId, correct, options) => {
      apply((p, now) => updates.recordAnswer(p, questionId, correct, now, options));
    },
    addXp: (amount) => {
      apply((p, now) => updates.addXp(p, amount, now));
    },
    updateSettings: (settings) => {
      apply((p, now) => updates.updateSettings(p, settings, now));
    },
    replaceProgress: (progress) => {
      set({ progress });
      flushProgress();
    },
    resetProgress: () => {
      clearTimeout(persistTimer);
      clearStoredProgress();
      set({ progress: createEmptyProgress() });
      flushProgress();
    },
    dismissCorruptNotice: () => {
      set({ corruptBackupKey: undefined });
    },
  };
});

/** Selects a slice of the learner progress and re-renders only when it changes. */
export function useProgress<T>(selector: (progress: Progress) => T): T {
  return useProgressStore((state) => selector(state.progress));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (persistTimer !== undefined) flushProgress();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && persistTimer !== undefined) flushProgress();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== PROGRESS_STORAGE_KEY) return;
    clearTimeout(persistTimer);
    persistTimer = undefined;
    useProgressStore.setState({ progress: loadStoredProgress().progress });
  });
}
