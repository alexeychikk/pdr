import { course, loadAllModuleContent, moduleOutline } from '../../content/load';
import type { ModuleContent, Question } from '../../content/schema';
import type { LessonIndex } from './moduleStatus';

export interface CourseData {
  contents: Readonly<Record<string, ModuleContent>>;
  lessons: LessonIndex;
}

/** Lesson ids of every module, known without loading the module content. */
export const lessonIndex: LessonIndex = Object.fromEntries(
  course.modules.map((module) => [module.id, moduleOutline(module.id).map((lesson) => lesson.id)]),
);

let cached: Promise<CourseData> | undefined;

/** Learning content of every module, loaded once per session. */
export function loadCourseData(): Promise<CourseData> {
  cached ??= loadAllModuleContent().then((list) => ({
    contents: Object.fromEntries(list.map((content) => [content.module, content])),
    lessons: lessonIndex,
  }));
  return cached;
}

export function moduleTitle(moduleId: string): string {
  return course.modules.find((module) => module.id === moduleId)?.title ?? moduleId;
}

export function moduleNumber(moduleId: string): number {
  return course.modules.findIndex((module) => module.id === moduleId) + 1;
}

export interface BankQuestion {
  question: Question;
  moduleId: string;
}

/** Every question of the course by id, with the module it belongs to. */
export async function loadQuestionBank(): Promise<ReadonlyMap<string, BankQuestion>> {
  const { contents } = await loadCourseData();
  return new Map(
    course.modules.flatMap((module) =>
      (contents[module.id]?.questions ?? []).map(
        (question) => [question.id, { question, moduleId: module.id }] as const,
      ),
    ),
  );
}
