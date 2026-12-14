import type { LoaderFunctionArgs } from 'react-router';
import { course } from '../../content/load';
import type { Lesson, ModuleContent, Question } from '../../content/schema';
import { loadCourseData } from '../course/courseData';

function notFound(): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  throw new Response('Not found', { status: 404 });
}

/** Loader data of the module screens of this feature: the module, its content and the lesson index. */
export async function loadModuleRoute({ params }: LoaderFunctionArgs) {
  const module = course.modules.find((candidate) => candidate.id === params.moduleId);
  if (!module) notFound();
  const data = await loadCourseData();
  const content = data.contents[module.id];
  if (!content) notFound();
  return { module, content, lessons: data.lessons };
}

export async function loadLessonRoute(args: LoaderFunctionArgs) {
  const data = await loadModuleRoute(args);
  const lessonIndex = data.content.lessons.findIndex(
    (lesson) => lesson.id === args.params.lessonId,
  );
  const lesson = data.content.lessons[lessonIndex];
  if (!lesson) notFound();
  return { ...data, lesson, lessonIndex };
}

export function questionById(content: ModuleContent, id: string): Question | undefined {
  return content.questions.find((question) => question.id === id);
}

/** Lessons whose checks use any of the given questions, in lesson order. */
export function lessonsUsing(content: ModuleContent, questionIds: readonly string[]): Lesson[] {
  return content.lessons.filter((lesson) =>
    lesson.steps.some((step) => step.type === 'check' && questionIds.includes(step.question)),
  );
}
