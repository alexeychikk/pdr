import { useMemo } from 'react';
import { readDeviceValue, useDeviceValue, writeDeviceValue } from '../../app/deviceStorage';
import type { Lesson } from '../../content/schema';
import {
  isLessonFinished,
  isLessonStarted,
  restoreLesson,
  serializeLesson,
  type LessonSession,
} from './lessonSession';

/**
 * Unfinished lessons are device state like the exam in progress, not learner progress: a lesson
 * either completes into the progress or is resumed on the same device, so it stays out of the
 * exported progress and needs no progress schema migration.
 */
const lessonRunKey = (lessonId: string) => `pdr.lessonRun.${lessonId}`;

function parse(lesson: Lesson, raw: string | null): LessonSession | undefined {
  if (raw === null) return undefined;
  try {
    return restoreLesson(lesson, JSON.parse(raw));
  } catch {
    return undefined;
  }
}

/** The unfinished session of a lesson, if one is saved and still fits the lesson. */
export function readLessonRun(lesson: Lesson): LessonSession | undefined {
  return parse(lesson, readDeviceValue(lessonRunKey(lesson.id)));
}

export function useLessonRun(lesson: Lesson): LessonSession | undefined {
  const raw = useDeviceValue(lessonRunKey(lesson.id));
  return useMemo(() => parse(lesson, raw), [lesson, raw]);
}

/** Saves a session worth resuming; a finished or untouched one clears the saved state. */
export function saveLessonRun(lesson: Lesson, session: LessonSession): void {
  const keep = isLessonStarted(session) && !isLessonFinished(session);
  writeDeviceValue(
    lessonRunKey(lesson.id),
    keep ? JSON.stringify(serializeLesson(lesson, session)) : null,
  );
}

export function clearLessonRun(lessonId: string): void {
  writeDeviceValue(lessonRunKey(lessonId), null);
}
