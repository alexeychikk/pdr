import { loadQuestionBank } from '../course/courseData';

export async function loader() {
  return { bank: await loadQuestionBank() };
}
