import type { Question } from '../../content/schema';
import { loadCourseData, loadQuestionBank } from '../course/courseData';

/** Loader data of the exam screens: the question bank and the lesson index (for module states). */
export async function loadExamData() {
  const [bank, { lessons }] = await Promise.all([loadQuestionBank(), loadCourseData()]);
  const questions = new Map<string, Question>(
    [...bank].map(([id, entry]) => [id, entry.question] as const),
  );
  return { bank, questions, lessons };
}
