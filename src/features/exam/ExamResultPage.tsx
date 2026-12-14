import { useState } from 'react';
import { Link, useLoaderData, useParams } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { RuleRefs } from '../../components/Quiz/FeedbackPanel';
import { correctAnswerText, isAnswer, isCorrect } from '../../components/Quiz/grading';
import { QuestionView } from '../../components/Quiz/QuestionView';
import { RichText } from '../../components/RichText/RichText';
import { richTextToPlain } from '../../content/richText';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { useProgress } from '../../progress/store';
import { XP } from '../../progress/xp';
import { moduleTitle } from '../course/courseData';
import { examCorrect } from '../stats/readiness';
import { formatDuration } from '../lessons/format';
import { loadExamData } from './examData';
import { attemptId, EXAM_MAX_MISTAKES } from './examSession';
import styles from './exam.module.css';

export const loader = loadExamData;

const REASON_TEXT = {
  finished: '',
  'too-many-mistakes': 'Іспит зупинено: помилок більше, ніж дозволено.',
  timeout: 'Час вийшов.',
} as const;

type Filter = 'all' | 'wrong';

export function ExamResultPage() {
  const { bank } = useLoaderData<typeof loader>();
  const { attemptId: id } = useParams();
  const attempt = useProgress((progress) => progress.exams.find((exam) => attemptId(exam) === id));
  const [filter, setFilter] = useState<Filter>('all');
  if (!attempt) return <NotFoundPage />;

  const total = attempt.questionIds.length;
  const rows = attempt.questionIds.map((questionId, index) => {
    const entry = bank.get(questionId);
    const answer = attempt.answers[questionId];
    const correct = entry ? isCorrect(entry.question, answer) : false;
    return { questionId, index, entry, answer, correct };
  });
  const wrongRows = rows.filter((row) => !row.correct);
  const weakTopics = Object.entries(
    wrongRows.reduce<Record<string, number>>((counts, row) => {
      if (row.entry) counts[row.entry.moduleId] = (counts[row.entry.moduleId] ?? 0) + 1;
      return counts;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const seconds = (Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt)) / 1000;
  const visible = filter === 'all' ? rows : wrongRows;

  return (
    <section className={styles.page}>
      <div className={`${styles.hero} ${attempt.passed ? styles.heroPassed : styles.heroFailed}`}>
        <h1>{attempt.passed ? '✓ Іспит складено' : '✕ Іспит не складено'}</h1>
        <p className={styles.heroScore}>
          {examCorrect(attempt)} / {total}
        </p>
        <p>
          Помилок: {attempt.mistakes} з {EXAM_MAX_MISTAKES} допустимих
        </p>
        <p>Час: {formatDuration(seconds)}</p>
        {REASON_TEXT[attempt.reason] && <p>{REASON_TEXT[attempt.reason]}</p>}
        {attempt.passed && <p className={styles.xp}>+{XP.examPassed} XP</p>}
      </div>

      {!attempt.passed && weakTopics.length > 0 && (
        <p>
          Щоб скласти, потрібно не більше {EXAM_MAX_MISTAKES} помилок. Слабкі теми цієї спроби:{' '}
          {weakTopics.map(([moduleId, count], index) => (
            <span key={moduleId}>
              {index > 0 && ', '}
              <Link to={paths.module(moduleId)}>{moduleTitle(moduleId)}</Link> ({count})
            </span>
          ))}
          .
        </p>
      )}

      <div className={styles.actions}>
        {wrongRows.length > 0 && (
          <ButtonLink variant="primary" size="lg" to={paths.mistakes()}>
            Робота над помилками
          </ButtonLink>
        )}
        <ButtonLink
          variant={wrongRows.length > 0 ? 'secondary' : 'primary'}
          size="lg"
          to={paths.exam()}
        >
          Пройти ще раз
        </ButtonLink>
      </div>

      <div className={styles.answersHeader}>
        <h2>Ваші відповіді</h2>
        <div role="radiogroup" aria-label="Показати" className={styles.segmented}>
          {(
            [
              ['all', 'Усі'],
              ['wrong', 'Помилки'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={filter === value}
              className={styles.segment}
              onClick={() => {
                setFilter(value);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ol className={styles.review}>
        {visible.map(({ questionId, index, entry, answer, correct }) => (
          <li key={questionId}>
            <details className={styles.reviewItem}>
              <summary>
                <span className={correct ? styles.passed : styles.failed}>
                  {index + 1} {correct ? '✓' : '✕'}
                  <span className={styles.visuallyHidden}>
                    {correct ? 'правильно' : answer === undefined ? 'без відповіді' : 'неправильно'}
                  </span>
                </span>{' '}
                <span className={styles.reviewPrompt}>
                  {entry ? richTextToPlain(entry.question.prompt) : questionId}
                </span>
              </summary>
              {entry && (
                <div className={styles.reviewBody}>
                  {answer === undefined && <p className={styles.failed}>Без відповіді.</p>}
                  <QuestionView
                    question={entry.question}
                    value={isAnswer(entry.question, answer) ? answer : undefined}
                    onChange={() => undefined}
                    revealed
                  />
                  {!correct && (
                    <p>
                      <strong>Правильна відповідь:</strong>{' '}
                      <RichText text={correctAnswerText(entry.question)} inline plainRefs />
                    </p>
                  )}
                  <RichText text={entry.question.explanation} />
                  <RuleRefs refs={entry.question.refs} />
                </div>
              )}
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}

export { ExamResultPage as Component };
