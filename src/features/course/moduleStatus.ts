import type { Course } from '../../content/schema';
import type { Progress } from '../../progress/schema';

export type ModuleStatus = 'locked' | 'available' | 'in_progress' | 'completed';

/** Share of the module test needed to complete a module after its lessons. */
export const TEST_PASS_SCORE = 0.8;
/** Share of the module test that completes a module without its lessons (test-out). */
export const TEST_OUT_SCORE = 0.9;

export interface ModuleState {
  id: string;
  /** 1-based position in the course. */
  number: number;
  status: ModuleStatus;
  /** Counts as completed for unlocking dependants (also true for a module without lessons yet). */
  satisfied: boolean;
  /** The module has no lessons yet. */
  empty: boolean;
  totalLessons: number;
  completedLessons: number;
  /** 0..100: lessons done, or 100 for a completed module. */
  percent: number;
  bestTestScore?: number;
  /** Unfinished modules this one waits for (empty unless locked). */
  waitingFor: string[];
  /** First lesson not completed yet, in lesson order. */
  nextLessonId?: string;
}

/** Lesson ids of each module in lesson order; a module missing here has no lessons yet. */
export type LessonIndex = Readonly<Record<string, readonly string[]>>;

export function requiredModules(course: Course, index: number): string[] {
  const module = course.modules[index];
  if (!module) return [];
  if (module.requires) return module.requires;
  const previous = course.modules[index - 1];
  return previous ? [previous.id] : [];
}

/** Derives the state of every module from the stored progress (ADR 0003). */
export function computeModuleStates(
  course: Course,
  lessons: LessonIndex,
  progress: Pick<Progress, 'modules' | 'lessons'>,
): ModuleState[] {
  const byId = new Map<string, ModuleState>();
  const resolve = (index: number): ModuleState => {
    const module = course.modules[index];
    if (!module) throw new Error(`No module at ${String(index)}`);
    const cached = byId.get(module.id);
    if (cached) return cached;

    const lessonIds = lessons[module.id] ?? [];
    const record = progress.modules[module.id];
    const completedLessons = lessonIds.filter((id) => progress.lessons[id] !== undefined).length;
    const allLessonsDone = completedLessons === lessonIds.length;
    const best = record?.bestTestScore;
    const completed =
      record?.completedAt !== undefined ||
      (best !== undefined &&
        (best >= TEST_OUT_SCORE ||
          (allLessonsDone && lessonIds.length > 0 && best >= TEST_PASS_SCORE)));
    const empty = lessonIds.length === 0;
    const nextLessonId = lessonIds.find((id) => progress.lessons[id] === undefined);

    const waitingFor = requiredModules(course, index).filter((requiredId) => {
      const requiredIndex = course.modules.findIndex((candidate) => candidate.id === requiredId);
      return requiredIndex >= 0 && requiredIndex !== index && !resolve(requiredIndex).satisfied;
    });
    const locked = !completed && waitingFor.length > 0;
    const started = record?.startedAt !== undefined || completedLessons > 0 || best !== undefined;

    const status: ModuleStatus = completed
      ? 'completed'
      : locked
        ? 'locked'
        : started
          ? 'in_progress'
          : 'available';
    const state: ModuleState = {
      id: module.id,
      number: index + 1,
      status,
      satisfied: completed || (empty && !locked),
      empty,
      totalLessons: lessonIds.length,
      completedLessons,
      percent: completed
        ? 100
        : empty
          ? 0
          : Math.round((completedLessons / lessonIds.length) * 100),
      ...(best !== undefined ? { bestTestScore: best } : {}),
      waitingFor: locked ? waitingFor : [],
      ...(nextLessonId !== undefined ? { nextLessonId } : {}),
    };
    byId.set(module.id, state);
    return state;
  };
  return course.modules.map((_, index) => resolve(index));
}

export interface CourseSummary {
  totalLessons: number;
  completedLessons: number;
  completedModules: number;
  percent: number;
}

export function summarizeCourse(states: readonly ModuleState[]): CourseSummary {
  const totalLessons = states.reduce((sum, state) => sum + state.totalLessons, 0);
  const completedLessons = states.reduce((sum, state) => sum + state.completedLessons, 0);
  const completedModules = states.filter((state) => state.status === 'completed').length;
  return {
    totalLessons,
    completedLessons,
    completedModules,
    percent: states.length === 0 ? 0 : Math.round((completedModules / states.length) * 100),
  };
}
