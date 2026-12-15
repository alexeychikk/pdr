import { readFileSync } from 'node:fs';
import type { Page } from './fixtures';

interface Day {
  xp: number;
  answered: number;
  correct: number;
  reviews: number;
  newItems?: number;
}

export interface SeedProgress {
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  modules: Record<string, { startedAt?: string; bestTestScore?: number; completedAt?: string }>;
  lessons: Record<string, string>;
  readSections: Record<string, string>;
  bookmarks: string[];
  srs: Record<string, unknown>;
  questions: Record<
    string,
    { attempts: number; correct: number; lastAnsweredAt: string; lastCorrect: boolean }
  >;
  mistakes: Record<string, { addedAt: string; streak: number }>;
  exams: {
    startedAt: string;
    finishedAt: string;
    questionIds: string[];
    answers: Record<string, unknown>;
    mistakes: number;
    passed: boolean;
    reason: 'finished' | 'too-many-mistakes' | 'timeout';
  }[];
  daily: Record<string, Day>;
  achievements: Record<string, string>;
  settings: { dailyGoalXp: number; newCardsPerDay: number };
}

const course = JSON.parse(
  readFileSync(new URL('../src/content/data/course/course.json', import.meta.url), 'utf8'),
) as { modules: { id: string }[] };

/** Every course module id, in course order. */
export const moduleIds: readonly string[] = course.modules.map((module) => module.id);

/** Lesson ids of a module, in lesson order. */
export function lessonIds(moduleId: string): string[] {
  const content = JSON.parse(
    readFileSync(
      new URL(`../src/content/data/course/modules/${moduleId}.json`, import.meta.url),
      'utf8',
    ),
  ) as { lessons: { id: string }[] };
  return content.lessons.map((lesson) => lesson.id);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `YYYY-MM-DD` of the local day `offset` days away from `date`. */
export function dayKey(date: Date, offset = 0): string {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
  return `${String(day.getFullYear())}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function activity(xp: number, answered = 0, correct = 0, reviews = 0): Day {
  return { xp, answered, correct, reviews };
}

export function emptyProgress(at: Date = new Date()): SeedProgress {
  const timestamp = at.toISOString();
  return {
    schemaVersion: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    modules: {},
    lessons: {},
    readSections: {},
    bookmarks: [],
    srs: {},
    questions: {},
    mistakes: {},
    exams: [],
    daily: {},
    achievements: {},
    settings: { dailyGoalXp: 50, newCardsPerDay: 20 },
  };
}

/** Progress with every module and lesson of the course completed. */
export function completedCourse(at: Date = new Date()): SeedProgress {
  const progress = emptyProgress(at);
  const timestamp = at.toISOString();
  for (const moduleId of moduleIds) {
    progress.modules[moduleId] = {
      startedAt: timestamp,
      bestTestScore: 1,
      completedAt: timestamp,
    };
    for (const lessonId of lessonIds(moduleId)) progress.lessons[lessonId] = timestamp;
  }
  return progress;
}

/** Stores the progress for the app; call before the page loads it (then navigate or reload). */
export async function storeProgress(page: Page, progress: SeedProgress): Promise<void> {
  await page.evaluate((value) => {
    localStorage.setItem('pdr.progress', value);
  }, JSON.stringify(progress));
}

/** Opens `path` with the given progress stored. */
export async function openWithProgress(
  page: Page,
  path: string,
  progress: SeedProgress,
): Promise<void> {
  await page.goto('/sources');
  await storeProgress(page, progress);
  await page.goto(path);
}
