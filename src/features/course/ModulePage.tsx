import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { course } from '../../content/load';
import { useProgress } from '../../progress/store';
import { loadCourseData, moduleNumber } from './courseData';
import styles from './course.module.css';
import { lessonCountLabel, STATUS_LABEL } from './labels';
import { useModuleStates } from './useModuleStates';

export async function loader({ params }: LoaderFunctionArgs) {
  const module = course.modules.find((candidate) => candidate.id === params.moduleId);
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  if (!module) throw new Response('Not found', { status: 404 });
  const data = await loadCourseData();
  return { ...data, moduleId: module.id };
}

const SECONDS_PER_STEP = 30;

export function ModulePage() {
  const { lessons, contents, moduleId } = useLoaderData<typeof loader>();
  const states = useModuleStates(lessons);
  const completedLessons = useProgress((progress) => progress.lessons);
  const module = course.modules.find((candidate) => candidate.id === moduleId);
  const state = states.find((candidate) => candidate.id === moduleId);
  const content = contents[moduleId];
  if (!module || !state) return null;
  const lessonList = content?.lessons ?? [];
  const firstOpenIndex = lessonList.findIndex(
    (lesson) => completedLessons[lesson.id] === undefined,
  );
  const allLessonsDone = firstOpenIndex === -1;
  const locked = state.status === 'locked';

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <p className={styles.overline}>
          Модуль {state.number} ·{' '}
          <span className={styles.status}>{STATUS_LABEL[state.status]}</span>
        </p>
        <h1>{module.title}</h1>
        <p className={styles.summary}>{module.summary}</p>
        {module.covers.sections.length > 0 && (
          <p className={styles.meta}>
            Розділи ПДР:{' '}
            {module.covers.sections.map((section, index) => (
              <span key={section}>
                {index > 0 && ', '}
                <Link to={paths.section(section)}>{section}</Link>
              </span>
            ))}
          </p>
        )}
        {!state.empty && <ProgressBar value={state.percent} label="Прогрес модуля" />}
      </header>

      {locked && (
        <div className={styles.notice} role="note">
          <Icon name="lock" size={20} />
          <div>
            <p>
              Модуль {state.number} відкриється після{' '}
              {state.waitingFor.map((id) => `модуля ${String(moduleNumber(id))}`).join(', ')}.
            </p>
            <div className={styles.cardActions}>
              <ButtonLink variant="secondary" to={paths.moduleTest(moduleId)}>
                Вже знаю цю тему — скласти тест
              </ButtonLink>
              {module.covers.sections[0] !== undefined && (
                <ButtonLink variant="ghost" to={paths.section(module.covers.sections[0])}>
                  Переглянути правила розділу
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      )}

      <h2 className={styles.listTitle}>Уроки</h2>
      {lessonList.length === 0 ? (
        <p className={styles.meta}>
          Уроки цього модуля ще готуються. Тим часом можна читати правила розділу.
        </p>
      ) : (
        <ol className={styles.lessons}>
          {lessonList.map((lesson, index) => {
            const done = completedLessons[lesson.id] !== undefined;
            const open = !locked && (done || index === firstOpenIndex);
            const minutes = Math.max(1, Math.round((lesson.steps.length * SECONDS_PER_STEP) / 60));
            const marker = done ? (
              <Icon name="check" size={18} />
            ) : open ? (
              index + 1
            ) : (
              <Icon name="lock" size={16} />
            );
            const label = done ? 'Пройдено' : open ? 'Доступно' : 'Заблоковано';
            return (
              <li key={lesson.id} className={styles.lessonRow}>
                <span
                  className={`${styles.lessonMarker} ${done ? styles.lessonDone : open ? '' : styles.lessonLocked}`}
                  aria-hidden="true"
                >
                  {marker}
                </span>
                <span className={styles.lessonText}>
                  {open ? (
                    <Link to={paths.lesson(moduleId, lesson.id)}>{lesson.title}</Link>
                  ) : (
                    <span>{lesson.title}</span>
                  )}
                  <span className={styles.meta}>
                    {label} · ~{minutes} хв
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <p className={styles.meta}>{lessonCountLabel(lessonList.length)} у модулі</p>

      <h2 className={styles.listTitle}>Перевірка</h2>
      <ul className={styles.lessons}>
        <li className={styles.lessonRow}>
          <span className={styles.lessonMarker} aria-hidden="true">
            ✎
          </span>
          <span className={styles.lessonText}>
            {allLessonsDone || locked ? (
              <Link to={paths.moduleTest(moduleId)}>Тест модуля</Link>
            ) : (
              <span>Тест модуля</span>
            )}
            <span className={styles.meta}>
              {state.bestTestScore !== undefined
                ? `Найкращий результат: ${String(Math.round(state.bestTestScore * 100))}%`
                : allLessonsDone
                  ? 'Поріг — 80% правильних'
                  : 'Відкриється після всіх уроків'}
            </span>
          </span>
        </li>
        {(content?.cards.length ?? 0) > 0 && (
          <li className={styles.lessonRow}>
            <span className={styles.lessonMarker} aria-hidden="true">
              ⧉
            </span>
            <span className={styles.lessonText}>
              <Link to={paths.review()}>Флеш-картки модуля: {content?.cards.length}</Link>
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

export { ModulePage as Component };
