import { describe, expect, it } from 'vitest';
import { createEmptyProgress, progressSchema } from './schema';

describe('progress schema', () => {
  it('accepts an empty document', () => {
    expect(
      progressSchema.safeParse(createEmptyProgress(new Date('2026-12-14T10:00:00Z'))).success,
    ).toBe(true);
  });

  it('rejects a document of another version', () => {
    expect(progressSchema.safeParse({ ...createEmptyProgress(), schemaVersion: 2 }).success).toBe(
      false,
    );
  });
});
