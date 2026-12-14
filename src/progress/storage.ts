import { migrateProgress } from './migrations';
import { createEmptyProgress, PROGRESS_STORAGE_KEY, type Progress } from './schema';

export interface LoadedProgress {
  progress: Progress;
  /** Key the unreadable stored document was moved to, if it could not be read. */
  corruptBackupKey?: string;
}

function getStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Whether the browser lets the app persist data (false in some private modes or when full). */
export function isStorageAvailable(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  const probe = `${PROGRESS_STORAGE_KEY}.probe`;
  try {
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** Reads the stored document; an unreadable one is set aside and a fresh document returned. */
export function loadStoredProgress(now: Date = new Date()): LoadedProgress {
  const storage = getStorage();
  const raw = storage?.getItem(PROGRESS_STORAGE_KEY);
  if (!storage || raw === null || raw === undefined) return { progress: createEmptyProgress(now) };
  try {
    return { progress: migrateProgress(JSON.parse(raw)) };
  } catch {
    const corruptBackupKey = `${PROGRESS_STORAGE_KEY}.corrupt-${String(now.getTime())}`;
    try {
      storage.setItem(corruptBackupKey, raw);
      storage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      return { progress: createEmptyProgress(now) };
    }
    return { progress: createEmptyProgress(now), corruptBackupKey };
  }
}

/** Persists the document; returns false when the browser refused to store it. */
export function saveStoredProgress(progress: Progress): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredProgress(): void {
  try {
    getStorage()?.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
