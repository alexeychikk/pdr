import { PROGRESS_SCHEMA_VERSION, progressSchema, type Progress } from './schema';

type Migration = (document: Record<string, unknown>) => Record<string, unknown>;

/**
 * `MIGRATIONS[n]` upgrades a version-n document to version n + 1. Add one entry with every bump
 * of PROGRESS_SCHEMA_VERSION; never edit a released migration.
 */
export const MIGRATIONS: Readonly<Record<number, Migration>> = {};

export class ProgressFormatError extends Error {
  override name = 'ProgressFormatError';
}

/** The document was written by a newer version of the app; it is valid there, not corrupt. */
export class ProgressVersionTooNewError extends ProgressFormatError {
  override name = 'ProgressVersionTooNewError';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Applies migrations until the document reaches `targetVersion` (no validation). */
export function runMigrations(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>>,
  targetVersion: number,
): Record<string, unknown> {
  if (!isRecord(raw)) throw new ProgressFormatError('Progress is not an object');
  let document = raw;
  let version = document.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ProgressFormatError('Progress has no valid schemaVersion');
  }
  if (version > targetVersion) {
    throw new ProgressVersionTooNewError(`Progress version ${version} is newer than this app`);
  }
  while (version < targetVersion) {
    const migrate = migrations[version];
    if (!migrate) throw new ProgressFormatError(`No migration from version ${version}`);
    document = { ...migrate(document), schemaVersion: version + 1 };
    version += 1;
  }
  return document;
}

/** Upgrades a stored or imported document to the current version and validates it. */
export function migrateProgress(raw: unknown): Progress {
  const document = runMigrations(raw, MIGRATIONS, PROGRESS_SCHEMA_VERSION);
  const parsed = progressSchema.safeParse(document);
  if (!parsed.success) throw new ProgressFormatError(parsed.error.message);
  return parsed.data;
}
