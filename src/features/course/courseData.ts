import { course, loadAllModuleContent } from '../../content/load';
import type { ModuleContent, Question } from '../../content/schema';
import type { LessonIndex } from './moduleStatus';

export interface CourseData {
  contents: Readonly<Record<string, ModuleContent>>;
  lessons: LessonIndex;
}

let cached: Promise<CourseData> | undefined;

/** Learning content of every module, loaded once per session. */
export function loadCourseData(): Promise<CourseData> {
  cached ??= loadAllModuleContent().then((list) => {
    const contents = Object.fromEntries(list.map((content) => [content.module, content]));
    const lessons = Object.fromEntries(
      course.modules.map((module) => [
        module.id,
        (contents[module.id]?.lessons ?? []).map((lesson) => lesson.id),
      ]),
    );
    return { contents, lessons };
  });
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
