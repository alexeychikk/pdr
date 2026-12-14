import { Link, useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { course } from '../../content/load';
import { useProgress } from '../../progress/store';
import { loadCourseData } from '../course/courseData';
import { MODULE_TEST_SIZE } from '../../components/Quiz/quizSession';
import { topicAccuracy } from './topicAccuracy';
import styles from './lessons.module.css';

export async function loader() {
  const { contents } = await loadCourseData();
  return {
    topics: course.modules.map((module) => ({
      id: module.id,
      title: module.title,
      questionIds: (contents[module.id]?.questions ?? []).map((question) => question.id),
    })),
  };
}

/** «Тести за темами»: every course module as a topic test, with the learner's accuracy. */
export function TopicTestsPage() {
  const { topics } = useLoaderData<typeof loader>();
  const stats = useProgress((progress) => progress.questions);
  return (
    <section className={styles.page}>
      <h1>Тести за темами</h1>
      <p className={styles.meta}>
        До {MODULE_TEST_SIZE} випадкових питань теми з поясненням після кожної відповіді.
      </p>
      <ul className={styles.list}>
        {topics
          .filter((topic) => topic.questionIds.length > 0)
          .map((topic, index) => {
            const accuracy = topicAccuracy(topic.questionIds, stats);
            return (
              <li key={topic.id} className={styles.row}>
                <Link to={paths.moduleTest(topic.id)}>
                  {index + 1}. {topic.title}
                </Link>
                <span className={styles.meta}>
                  {accuracy === undefined
                    ? `${String(topic.questionIds.length)} пит.`
                    : `точність ${String(Math.round(accuracy * 100))}%`}
                </span>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

export { TopicTestsPage as Component };
