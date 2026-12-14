import { Link, redirect, useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { course } from '../../content/load';
import { useProgressStore } from '../../progress/store';
import { onboardingSeenAt, shouldShowOnboarding } from '../onboarding/onboarding';
import { loadReviewCatalog } from '../review/reviewData';
import { Dashboard } from '../stats/Dashboard';
import { loadCourseData, moduleNumber } from './courseData';
import styles from './course.module.css';
import { lessonCountLabel, STATUS_LABEL } from './labels';
import { summarizeCourse } from './moduleStatus';
import { useModuleStates } from './useModuleStates';

export async function loader() {
  if (shouldShowOnboarding(useProgressStore.getState().progress, onboardingSeenAt())) {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router follows a thrown redirect
    throw redirect(paths.welcome());
  }
  const [data, catalog] = await Promise.all([loadCourseData(), loadReviewCatalog()]);
  return { ...data, catalog };
}

export function CourseMapPage() {
  const { lessons, contents, catalog } = useLoaderData<typeof loader>();
  const states = useModuleStates(lessons);
  const summary = summarizeCourse(states);
  const current = states.find((state) => state.status !== 'completed' && state.status !== 'locked');

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Карта курсу</h1>
        <p className={styles.meta}>
          Модулів завершено: {summary.completedModules} з {states.length}
          {summary.totalLessons > 0 &&
            ` · уроків пройдено: ${String(summary.completedLessons)} з ${String(summary.totalLessons)}`}
        </p>
        <ProgressBar value={summary.percent} label="Прогрес курсу" />
      </header>
      <Dashboard modules={states} contents={contents} catalog={catalog} />
      <h2 className={styles.routeHeading}>Модулі курсу</h2>
      <ol className={styles.route} aria-label="Модулі курсу">
        {course.modules.map((module, index) => {
          const state = states[index];
          if (!state) return null;
          const isCurrent = state.id === current?.id;
          const lessonList = contents[module.id]?.lessons ?? [];
          const nextLesson = lessonList.find((lesson) => lesson.id === state.nextLessonId);
          return (
            <li
              key={module.id}
              className={`${styles.stop} ${styles[state.status]} ${isCurrent ? styles.current : ''}`}
            >
              <span className={styles.node} aria-hidden="true">
                {state.status === 'completed' ? (
                  <Icon name="check" size={18} />
                ) : state.status === 'locked' ? (
                  <Icon name="lock" size={16} />
                ) : (
                  state.number
                )}
              </span>
              <div className={styles.card}>
                <p className={styles.overline}>
                  Модуль {state.number} ·{' '}
                  <span className={styles.status}>{STATUS_LABEL[state.status]}</span>
                </p>
                <h2 className={styles.moduleTitle}>
                  <Link to={paths.module(module.id)}>{module.title}</Link>
                </h2>
                <p className={styles.summary}>{module.summary}</p>
                <p className={styles.meta}>
                  {state.empty
                    ? 'Уроки готуються'
                    : `${String(state.completedLessons)}/${lessonCountLabel(state.totalLessons)}`}
                  {state.bestTestScore !== undefined &&
                    ` · тест ${String(Math.round(state.bestTestScore * 100))}%`}
                </p>
                {state.status === 'locked' && (
                  <p className={styles.meta}>
                    Пройдіть{' '}
                    {state.waitingFor.map((id) => `модуль ${String(moduleNumber(id))}`).join(', ')}
                  </p>
                )}
                {(isCurrent || state.status === 'in_progress') && !state.empty && (
                  <ProgressBar
                    value={state.percent}
                    label={`Прогрес модуля ${String(state.number)}`}
                  />
                )}
                {isCurrent && (
                  <div className={styles.cardActions}>
                    <ButtonLink
                      variant="primary"
                      to={
                        nextLesson
                          ? paths.lesson(module.id, nextLesson.id)
                          : state.empty
                            ? paths.module(module.id)
                            : paths.moduleTest(module.id)
                      }
                    >
                      {nextLesson
                        ? `${state.completedLessons > 0 ? 'Продовжити' : 'Почати'}: ${nextLesson.title}`
                        : state.empty
                          ? 'Відкрити модуль'
                          : 'Пройти тест модуля'}
                    </ButtonLink>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export { CourseMapPage as Component };
