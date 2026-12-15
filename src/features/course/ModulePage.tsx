import { Link, useLoaderData, useNavigate, type LoaderFunctionArgs } from 'react-router';
import { paths } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { course, loadModuleContent } from '../../content/load';
import type { Lesson } from '../../content/schema';
import { useProgress } from '../../progress/store';
import { clearLessonRun, useLessonRun } from '../lessons/lessonRunStorage';
import { moduleDeckId } from '../review/reviewIndex';
import { lessonIndex, moduleNumber } from './courseData';
import styles from './course.module.css';
import { lessonCountLabel, moduleTestCaption, STATUS_LABEL } from './labels';
import { useModuleStates } from './useModuleStates';

export async function loader({ params }: LoaderFunctionArgs) {
  const module = course.modules.find((candidate) => candidate.id === params.moduleId);
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  if (!module) throw new Response('Not found', { status: 404 });
  return { content: await loadModuleContent(module.id), moduleId: module.id };
}

const SECONDS_PER_STEP = 30;

export function ModulePage() {
  const { content, moduleId } = useLoaderData<typeof loader>();
  const states = useModuleStates(lessonIndex);
  const completedLessons = useProgress((progress) => progress.lessons);
  const module = course.modules.find((candidate) => candidate.id === moduleId);
  const state = states.find((candidate) => candidate.id === moduleId);
  if (!module || !state) return null;
  const lessonList = content.lessons;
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
            return (
              <LessonRow
                key={lesson.id}
                moduleId={moduleId}
                lesson={lesson}
                number={index + 1}
                done={done}
                open={!locked && (done || index === firstOpenIndex)}
              />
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
            <span className={styles.meta}>{moduleTestCaption(state, allLessonsDone)}</span>
          </span>
        </li>
        {content.cards.length > 0 && (
          <li className={styles.lessonRow}>
            <span className={styles.lessonMarker} aria-hidden="true">
              ⧉
            </span>
            <span className={styles.lessonText}>
              <Link to={paths.reviewSession(moduleDeckId(moduleId))}>
                Флеш-картки модуля: {content.cards.length}
              </Link>
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

function LessonRow({
  moduleId,
  lesson,
  number,
  done,
  open,
}: {
  moduleId: string;
  lesson: Lesson;
  number: number;
  done: boolean;
  open: boolean;
}) {
  const navigate = useNavigate();
  const run = useLessonRun(lesson);
  const resumable = open && run !== undefined;
  const minutes = Math.max(1, Math.round((lesson.steps.length * SECONDS_PER_STEP) / 60));
  const marker = done ? (
    <Icon name="check" size={18} />
  ) : open ? (
    number
  ) : (
    <Icon name="lock" size={16} />
  );
  const label = resumable ? 'У процесі' : done ? 'Пройдено' : open ? 'Доступно' : 'Заблоковано';
  const href = paths.lesson(moduleId, lesson.id);
  return (
    <li className={styles.lessonRow}>
      <span
        className={`${styles.lessonMarker} ${done ? styles.lessonDone : open ? '' : styles.lessonLocked}`}
        aria-hidden="true"
      >
        {marker}
      </span>
      <span className={styles.lessonText}>
        {open ? <Link to={href}>{lesson.title}</Link> : <span>{lesson.title}</span>}
        <span className={styles.meta}>
          {label} · ~{minutes} хв
        </span>
        {resumable && (
          <span className={styles.cardActions}>
            <ButtonLink variant="primary" size="sm" to={href}>
              Продовжити (крок {run.position + 1} з {run.items.length})
            </ButtonLink>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Почати спочатку: ${lesson.title}`}
              onClick={() => {
                clearLessonRun(lesson.id);
                void navigate(href);
              }}
            >
              Почати спочатку
            </Button>
          </span>
        )}
      </span>
    </li>
  );
}

export { ModulePage as Component };
