import { useSyncExternalStore } from 'react';

type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();
/** Values the browser refused to store (private mode, full quota): kept for this page's life. */
const unsaved = new Map<string, string | null>();

/** Raw value of a device-level setting (not part of the exported learner progress). */
export function readDeviceValue(key: string): string | null {
  if (unsaved.has(key)) return unsaved.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Stores (or removes, with `null`) a device-level setting and notifies its subscribers. */
export function writeDeviceValue(key: string, value: string | null): void {
  if (persist(key, value)) unsaved.delete(key);
  else unsaved.set(key, value);
  notify(key);
}

function notify(key: string): void {
  listeners.get(key)?.forEach((listener) => {
    listener();
  });
}

function persist(key: string, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function subscribe(key: string, listener: Listener): () => void {
  const keyListeners = listeners.get(key) ?? new Set<Listener>();
  listeners.set(key, keyListeners);
  keyListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    unsaved.delete(key);
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    keyListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Subscribes a component to a device-level setting, including changes from other tabs. */
export function useDeviceValue(key: string): string | null {
  return useSyncExternalStore(
    (listener) => subscribe(key, listener),
    () => readDeviceValue(key),
    () => null,
  );
}
