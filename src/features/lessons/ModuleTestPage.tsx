import { useEffect, useRef, useState } from 'react';
import { Link, useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { QuizRunner } from '../../components/Quiz/QuizRunner';
import { pickTestQuestions, quizScore, type QuizSession } from '../../components/Quiz/quizSession';
import { course } from '../../content/load';
import {
  correctAnswersToPass,
  passesModuleTest,
  TEST_PASS_SCORE,
} from '../../progress/moduleCompletion';
import { useProgressStore } from '../../progress/store';
import { XP } from '../../progress/xp';
import { computeModuleStates } from '../course/moduleStatus';
import { loadModuleRoute, lessonsUsing } from './lessonData';
import styles from './lessons.module.css';

export const loader = loadModuleRoute;

type ModuleData = Awaited<ReturnType<typeof loader>>;

export function ModuleTestPage() {
  const data = useLoaderData<typeof loader>();
  const [attempt, setAttempt] = useState(0);
  return (
    <ModuleTest
      key={`${data.module.id}-${String(attempt)}`}
      data={data}
      onRetry={() => {
        setAttempt((value) => value + 1);
      }}
    />
  );
}

function ModuleTest({ data, onRetry }: { data: ModuleData; onRetry: () => void }) {
  const { module, content } = data;
  const recordAnswer = useProgressStore((state) => state.recordAnswer);
  const addXp = useProgressStore((state) => state.addXp);
  const [questions] = useState(() =>
    pickTestQuestions(content.questions.map((question) => question.id)).flatMap(
      (id) => content.questions.find((question) => question.id === id) ?? [],
    ),
  );
  if (questions.length === 0) {
    return (
      <section className={styles.complete}>
        <h1>Тест модуля «{module.title}»</h1>
        <p>Питання цього модуля ще готуються.</p>
        <ButtonLink variant="primary" size="lg" to={paths.module(module.id)}>
          До модуля
        </ButtonLink>
      </section>
    );
  }
  return (
    <QuizRunner
      title={`Тест модуля «${module.title}»`}
      questions={questions}
      exitTo={paths.module(module.id)}
      exitTitle="Вийти з тесту?"
      onAnswer={(question, correct) => {
        recordAnswer(question.id, correct);
        if (!correct) return 0;
        addXp(XP.correctAnswer);
        return XP.correctAnswer;
      }}
      summary={(session) => <TestSummary data={data} session={session} onRetry={onRetry} />}
    />
  );
}

function TestSummary({
  data,
  session,
  onRetry,
}: {
  data: ModuleData;
  session: QuizSession;
  onRetry: () => void;
}) {
  const { module, content, lessons } = data;
  const recordModuleTest = useProgressStore((state) => state.recordModuleTest);
  const addXp = useProgressStore((state) => state.addXp);
  const score = quizScore(session);
  const [outcome] = useState(() => {
    const { progress } = useProgressStore.getState();
    const allLessonsDone = content.lessons.every((lesson) => progress.lessons[lesson.id]);
    const before = computeModuleStates(course, lessons, progress);
    const completedBefore = before.find((state) => state.id === module.id)?.status === 'completed';
    const passed = passesModuleTest(score.share, allLessonsDone);
    return { allLessonsDone, completedBefore, passed };
  });
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    recordModuleTest(module.id, score.share, outcome.allLessonsDone);
    if (outcome.passed && !outcome.completedBefore) addXp(XP.moduleTestPassed);
  }, [addXp, module.id, outcome, recordModuleTest, score.share]);

  const needed = correctAnswersToPass(score.total, outcome.allLessonsDone);
  const wrongIds = session.queue.filter((id) => session.results[id] === false);
  const lessonsToRepeat = lessonsUsing(content, wrongIds);
  const moduleIndex = course.modules.findIndex((candidate) => candidate.id === module.id);
  const nextModule = course.modules[moduleIndex + 1];
  const newlyCompleted = outcome.passed && !outcome.completedBefore;

  return (
    <section className={styles.complete}>
      <p className={styles.celebrate} aria-hidden="true">
        {outcome.passed ? '🎉' : '✕'}
      </p>
      <h1>
        {score.correct}/{score.total} —{' '}
        {outcome.passed ? 'тест складено ✓' : `потрібно ${String(needed)}`}
      </h1>
      {!outcome.passed && !outcome.allLessonsDone && score.share >= TEST_PASS_SCORE && (
        <p>
          Результат зараховано. Щоб завершити модуль, пройдіть усі його уроки або дайте {needed}{' '}
          правильних відповідей.
        </p>
      )}
      {newlyCompleted && (
        <p className={styles.success}>
          Модуль «{module.title}» завершено
          {nextModule && (
            <>
              . Відкрито модуль {moduleIndex + 2}:{' '}
              <Link to={paths.module(nextModule.id)}>{nextModule.title}</Link>
            </>
          )}
        </p>
      )}
      {lessonsToRepeat.length > 0 && (
        <div>
          <p>Повторіть уроки, де були помилки:</p>
          <ul className={styles.linkList}>
            {lessonsToRepeat.map((lesson) => (
              <li key={lesson.id}>
                <Link to={paths.lesson(module.id, lesson.id)}>{lesson.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={styles.actions}>
        {newlyCompleted && nextModule ? (
          <ButtonLink variant="primary" size="lg" block to={paths.module(nextModule.id)}>
            До наступного модуля ▸
          </ButtonLink>
        ) : (
          <Button
            variant={outcome.passed ? 'secondary' : 'primary'}
            size="lg"
            block
            onClick={onRetry}
          >
            Пройти тест ще раз
          </Button>
        )}
        <ButtonLink variant="ghost" size="lg" block to={paths.module(module.id)}>
          До модуля
        </ButtonLink>
      </div>
    </section>
  );
}

export { ModuleTestPage as Component };
