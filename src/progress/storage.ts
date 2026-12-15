import { migrateProgress, ProgressVersionTooNewError } from './migrations';
import { createEmptyProgress, PROGRESS_STORAGE_KEY, type Progress } from './schema';

export interface LoadedProgress {
  progress: Progress;
  /** Key the unreadable stored document was moved to, if it could not be read. */
  corruptBackupKey?: string;
  /** Set when a newer version of the app wrote the stored document; it is left untouched. */
  newerVersionStored?: true;
}

export type StoredProgress =
  | { kind: 'missing' }
  | { kind: 'ok'; progress: Progress }
  | { kind: 'newer' }
  | { kind: 'unreadable'; raw: string };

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

/** Reads the stored document without changing anything in storage. */
export function readStoredProgress(): StoredProgress {
  const raw = getStorage()?.getItem(PROGRESS_STORAGE_KEY);
  if (raw === null || raw === undefined) return { kind: 'missing' };
  try {
    return { kind: 'ok', progress: migrateProgress(JSON.parse(raw)) };
  } catch (error) {
    if (error instanceof ProgressVersionTooNewError) return { kind: 'newer' };
    return { kind: 'unreadable', raw };
  }
}

/**
 * Reads the stored document; an unreadable one is set aside and a fresh document returned.
 * A document of a newer schema version is left in place.
 */
export function loadStoredProgress(now: Date = new Date()): LoadedProgress {
  const stored = readStoredProgress();
  switch (stored.kind) {
    case 'ok':
      return { progress: stored.progress };
    case 'missing':
      return { progress: createEmptyProgress(now) };
    case 'newer':
      return { progress: createEmptyProgress(now), newerVersionStored: true };
    case 'unreadable':
      return { progress: createEmptyProgress(now), ...setAside(stored.raw, now) };
  }
}

function setAside(raw: string, now: Date): Pick<LoadedProgress, 'corruptBackupKey'> {
  const storage = getStorage();
  if (!storage) return {};
  const corruptBackupKey = `${PROGRESS_STORAGE_KEY}.corrupt-${String(now.getTime())}`;
  try {
    storage.setItem(corruptBackupKey, raw);
    storage.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    return {};
  }
  return { corruptBackupKey };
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
