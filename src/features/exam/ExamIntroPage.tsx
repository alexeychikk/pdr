import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { Button } from '../../components/Button/Button';
import { course } from '../../content/load';
import { moduleItems } from '../../content/contentIndex';
import { useProgress } from '../../progress/store';
import { lessonIndex } from '../course/courseData';
import { computeModuleStates } from '../course/moduleStatus';
import { examCorrect } from '../stats/readiness';
import {
  attemptId,
  EXAM_DURATION_MS,
  EXAM_MAX_MISTAKES,
  EXAM_QUESTION_COUNT,
  examPool,
  type ExamScope,
  startExam,
} from './examSession';
import styles from './exam.module.css';
import { formatAttemptDate } from './format';
import { clearExamRun, loadExamRun, saveExamRun } from './runStorage';

const examModules = course.modules.map((module) => ({
  moduleId: module.id,
  examQuestions: moduleItems(module.id).examQuestions,
}));

const knownExamQuestions = new Set(examModules.flatMap((module) => module.examQuestions));

function loadResumableRun() {
  const run = loadExamRun();
  if (run && !run.questionIds.every((id) => knownExamQuestions.has(id))) {
    clearExamRun();
    return undefined;
  }
  return run;
}

export function ExamIntroPage() {
  const navigate = useNavigate();
  const modules = useProgress((progress) => progress.modules);
  const completedLessons = useProgress((progress) => progress.lessons);
  const exams = useProgress((progress) => progress.exams);
  const [pending, setPending] = useState(loadResumableRun);
  const completed = useMemo(
    () =>
      new Set(
        computeModuleStates(course, lessonIndex, { modules, lessons: completedLessons })
          .filter((state) => state.status === 'completed')
          .map((state) => state.id),
      ),
    [modules, completedLessons],
  );
  const completedPool = examPool(examModules, 'completed', completed);
  const completedEnough = completedPool.length >= EXAM_QUESTION_COUNT;
  const [scope, setScope] = useState<ExamScope>(completedEnough ? 'completed' : 'all');
  const [practice, setPractice] = useState(false);
  const history = [...exams].reverse();

  const start = () => {
    const pool = scope === 'completed' ? completedPool : examPool(examModules, 'all', completed);
    saveExamRun(startExam(pool, new Date(), practice));
    void navigate(paths.examRun());
  };

  return (
    <section className={styles.page}>
      <h1>Іспит як у сервісному центрі</h1>
      <ul className={styles.rules}>
        <li>
          <strong>{EXAM_QUESTION_COUNT}</strong> питань
        </li>
        <li>
          <strong>{EXAM_DURATION_MS / 60000}</strong> хвилин
        </li>
        <li>
          Не більше <strong>{EXAM_MAX_MISTAKES}</strong> помилок
        </li>
      </ul>
      <p className={styles.meta}>
        Відповідь не можна змінити. Третя помилка або завершення часу — іспит не складено.
      </p>

      {pending ? (
        <div className={styles.card}>
          <p>У вас є незавершений іспит.</p>
          <div className={styles.actions}>
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                void navigate(paths.examRun());
              }}
            >
              Продовжити іспит
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearExamRun();
                setPending(undefined);
              }}
            >
              Перервати його
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.card}>
          <fieldset className={styles.fieldset}>
            <legend>Питання</legend>
            <label className={styles.choice}>
              <input
                type="radio"
                name="scope"
                checked={scope === 'completed'}
                disabled={!completedEnough}
                onChange={() => {
                  setScope('completed');
                }}
              />
              <span>
                З пройдених модулів
                <span className={styles.meta}>
                  {completedEnough
                    ? ` · ${String(completedPool.length)} питань`
                    : ` · потрібно щонайменше ${String(EXAM_QUESTION_COUNT)}, зараз ${String(completedPool.length)}`}
                </span>
              </span>
            </label>
            <label className={styles.choice}>
              <input
                type="radio"
                name="scope"
                checked={scope === 'all'}
                onChange={() => {
                  setScope('all');
                }}
              />
              <span>З усього курсу</span>
            </label>
          </fieldset>
          <label className={styles.choice}>
            <input
              type="checkbox"
              checked={practice}
              onChange={(event) => {
                setPractice(event.target.checked);
              }}
            />
            <span>
              Показувати правильність одразу
              <span className={styles.meta}> (режим тренування)</span>
            </span>
          </label>
          <Button variant="primary" size="lg" block onClick={start}>
            Почати іспит
          </Button>
        </div>
      )}

      <p className={styles.meta}>
        Підготуватися: <Link to={paths.topicTests()}>тести за темами</Link> ·{' '}
        <Link to={paths.mistakes()}>робота над помилками</Link>
      </p>

      <h2>Історія спроб</h2>
      {history.length === 0 ? (
        <p className={styles.meta}>
          Ви ще не складали іспит. Радимо спершу пройти перші модулі курсу — але це лише порада.
        </p>
      ) : (
        <ul className={styles.history} aria-label="Історія спроб">
          {history.map((attempt) => (
            <li key={attempt.startedAt}>
              <Link to={paths.examResult(attemptId(attempt))} className={styles.historyRow}>
                <span>{formatAttemptDate(attempt.startedAt)}</span>
                <span className={styles.score}>
                  {examCorrect(attempt)}/{attempt.questionIds.length}
                </span>
                <span className={attempt.passed ? styles.passed : styles.failed}>
                  {attempt.passed ? '✓ Складено' : '✕ Не складено'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export { ExamIntroPage as Component };
