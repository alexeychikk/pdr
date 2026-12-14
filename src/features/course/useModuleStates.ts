import { useMemo } from 'react';
import { course } from '../../content/load';
import { useProgress } from '../../progress/store';
import { computeModuleStates, type LessonIndex } from './moduleStatus';

export function useModuleStates(lessons: LessonIndex) {
  const modules = useProgress((progress) => progress.modules);
  const completedLessons = useProgress((progress) => progress.lessons);
  return useMemo(
    () => computeModuleStates(course, lessons, { modules, lessons: completedLessons }),
    [lessons, modules, completedLessons],
  );
}
