import { migrateProgress, ProgressFormatError } from './migrations';
import type { Progress } from './schema';

export const EXPORT_APP_ID = 'zin-pdr';

export interface ProgressExport {
  app: typeof EXPORT_APP_ID;
  exportedAt: string;
  progress: Progress;
}

export interface ParsedImport {
  exportedAt: string;
  progress: Progress;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local calendar day `YYYY-MM-DD`. */
export function localDayKey(date: Date): string {
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function exportFileName(now: Date = new Date()): string {
  return `pdr-progress-${localDayKey(now)}.json`;
}

export function createExport(progress: Progress, now: Date = new Date()): ProgressExport {
  return { app: EXPORT_APP_ID, exportedAt: now.toISOString(), progress };
}

/** Validates and migrates an exported file; throws ProgressFormatError for anything else. */
export function parseProgressExport(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ProgressFormatError('Not JSON');
  }
  if (typeof data !== 'object' || data === null) throw new ProgressFormatError('Not an export');
  const { app, exportedAt, progress } = data as Record<string, unknown>;
  if (
    app !== EXPORT_APP_ID ||
    typeof exportedAt !== 'string' ||
    Number.isNaN(Date.parse(exportedAt))
  ) {
    throw new ProgressFormatError('Not a PDR progress export');
  }
  return { exportedAt, progress: migrateProgress(progress) };
}

/** Saves the progress as a JSON file through a temporary download link. */
export function downloadProgressExport(progress: Progress, now: Date = new Date()): void {
  const blob = new Blob([JSON.stringify(createExport(progress, now), null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(now);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
