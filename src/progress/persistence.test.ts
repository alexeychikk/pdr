import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createExport, exportFileName, parseProgressExport } from './exportImport';
import { migrateProgress, ProgressFormatError, runMigrations } from './migrations';
import { createEmptyProgress, PROGRESS_SCHEMA_VERSION, PROGRESS_STORAGE_KEY } from './schema';
import { loadStoredProgress, saveStoredProgress } from './storage';
import { flushProgress, useProgressStore } from './store';

const now = new Date('2026-12-14T10:00:00Z');

beforeEach(() => {
  localStorage.clear();
  useProgressStore.setState({
    progress: createEmptyProgress(now),
    storageAvailable: true,
    newerVersionStored: false,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const newerDocument = JSON.stringify({
  ...createEmptyProgress(now),
  schemaVersion: PROGRESS_SCHEMA_VERSION + 1,
  bookmarks: ['p:2.1'],
});

function writeFromOtherTab(value: string | null): void {
  if (value === null) localStorage.removeItem(PROGRESS_STORAGE_KEY);
  else localStorage.setItem(PROGRESS_STORAGE_KEY, value);
  window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_STORAGE_KEY, newValue: value }));
}

function blockStorage(): void {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Access denied', 'SecurityError');
  });
}

describe('migrations', () => {
  it('runs migrations in order up to the target version', () => {
    const v1 = { ...createEmptyProgress(now), schemaVersion: 1 };
    const migrated = runMigrations(
      v1,
      { 1: (doc) => ({ ...doc, bookmarks: ['p:1.1'] }), 2: (doc) => ({ ...doc, extra: true }) },
      3,
    );
    expect(migrated).toMatchObject({ schemaVersion: 3, bookmarks: ['p:1.1'], extra: true });
    expect(() => runMigrations(v1, {}, 2)).toThrow(ProgressFormatError);
  });

  it('rejects documents that are invalid, too new or not migratable', () => {
    expect(() => migrateProgress('x')).toThrow(ProgressFormatError);
    expect(() => migrateProgress({ schemaVersion: 99 })).toThrow(ProgressFormatError);
    expect(() => migrateProgress({ ...createEmptyProgress(now), bookmarks: 'no' })).toThrow(
      ProgressFormatError,
    );
  });
});

describe('storage', () => {
  it('round-trips the document', () => {
    const progress = { ...createEmptyProgress(now), bookmarks: ['p:10.3'] };
    expect(saveStoredProgress(progress)).toBe(true);
    expect(loadStoredProgress(now).progress).toEqual(progress);
  });

  it('reports a failed save when the browser blocks storage', () => {
    blockStorage();
    expect(saveStoredProgress(createEmptyProgress(now))).toBe(false);
  });

  it('sets an unreadable document aside and starts fresh', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, '{broken');
    const loaded = loadStoredProgress(now);
    expect(loaded.progress.bookmarks).toEqual([]);
    expect(loaded.corruptBackupKey).toBe(`pdr.progress.corrupt-${String(now.getTime())}`);
    expect(localStorage.getItem(loaded.corruptBackupKey ?? '')).toBe('{broken');
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('leaves a document of a newer schema version in place', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, newerDocument);
    const loaded = loadStoredProgress(now);
    expect(loaded.newerVersionStored).toBe(true);
    expect(loaded.corruptBackupKey).toBeUndefined();
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe(newerDocument);
    expect(Object.keys(localStorage)).toEqual([PROGRESS_STORAGE_KEY]);
  });
});

describe('export and import', () => {
  it('names the file by the local day and round-trips progress', () => {
    expect(exportFileName(new Date(2026, 11, 4))).toBe('pdr-progress-2026-12-04.json');
    const progress = { ...createEmptyProgress(now), lessons: { 'basics.one': now.toISOString() } };
    const parsed = parseProgressExport(JSON.stringify(createExport(progress, now)));
    expect(parsed).toEqual({ exportedAt: now.toISOString(), progress });
  });

  it('rejects files that are not a PDR export', () => {
    expect(() => parseProgressExport('nope')).toThrow(ProgressFormatError);
    expect(() =>
      parseProgressExport('{"app":"other","exportedAt":"2026-12-14T10:00:00Z"}'),
    ).toThrow(ProgressFormatError);
    const bad = { ...createExport(createEmptyProgress(now), now), progress: { schemaVersion: 1 } };
    expect(() => parseProgressExport(JSON.stringify(bad))).toThrow(ProgressFormatError);
  });
});

describe('progress store', () => {
  it('persists changes after a flush and restores them on reload', () => {
    useProgressStore.getState().toggleBookmark('p:10.3');
    useProgressStore.getState().setSectionRead(10, true);
    flushProgress();
    const reloaded = loadStoredProgress().progress;
    expect(reloaded.bookmarks).toEqual(['p:10.3']);
    expect(reloaded.readSections['10']).toBeDefined();
  });

  it('keeps reporting storage as unavailable after a write the browser blocks', () => {
    useProgressStore.setState({ storageAvailable: false });
    blockStorage();
    useProgressStore.getState().toggleBookmark('p:1.1');
    flushProgress();
    expect(useProgressStore.getState().storageAvailable).toBe(false);
  });

  it('takes over progress another tab of the same version saved', () => {
    writeFromOtherTab(JSON.stringify({ ...createEmptyProgress(now), bookmarks: ['p:3.1'] }));
    expect(useProgressStore.getState().progress.bookmarks).toEqual(['p:3.1']);
    writeFromOtherTab(null);
    expect(useProgressStore.getState().progress.bookmarks).toEqual([]);
  });

  it('never deletes or overwrites a newer document another tab saved', () => {
    const store = useProgressStore.getState();
    store.toggleBookmark('p:1.1');
    writeFromOtherTab(newerDocument);

    expect(useProgressStore.getState().newerVersionStored).toBe(true);
    expect(useProgressStore.getState().progress.bookmarks).toEqual(['p:1.1']);
    store.toggleBookmark('p:1.2');
    flushProgress();
    store.resetProgress();
    store.replaceProgress(createEmptyProgress(now));
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBe(newerDocument);
    expect(Object.keys(localStorage)).toEqual([PROGRESS_STORAGE_KEY]);
  });

  it('leaves an unreadable document another tab saved where it is', () => {
    useProgressStore.getState().toggleBookmark('p:1.1');
    flushProgress();
    writeFromOtherTab('{broken');
    expect(useProgressStore.getState().progress.bookmarks).toEqual(['p:1.1']);
    expect(Object.keys(localStorage)).toEqual([PROGRESS_STORAGE_KEY]);
  });

  it('export → reset → import restores the state', () => {
    const store = useProgressStore.getState();
    store.toggleBookmark('p:1.1');
    store.completeLesson('basics.one', 'basics');
    const file = JSON.stringify(createExport(useProgressStore.getState().progress, now));
    const before = useProgressStore.getState().progress;

    store.resetProgress();
    expect(useProgressStore.getState().progress.bookmarks).toEqual([]);
    expect(loadStoredProgress().progress.lessons).toEqual({});

    store.replaceProgress(parseProgressExport(file).progress);
    expect(useProgressStore.getState().progress).toEqual(before);
    expect(loadStoredProgress().progress).toEqual(before);
  });
});
