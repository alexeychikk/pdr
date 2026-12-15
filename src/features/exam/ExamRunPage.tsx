import { useState } from 'react';
import { Navigate, redirect, useLoaderData, useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { Button } from '../../components/Button/Button';
import { ExitConfirm } from '../../components/Quiz/ExitConfirm';
import { FeedbackPanel } from '../../components/Quiz/FeedbackPanel';
import {
  type Answer,
  answerForKey,
  initialAnswer,
  isAnswer,
  isCorrect,
} from '../../components/Quiz/grading';
import { QuestionView } from '../../components/Quiz/QuestionView';
import { useQuizKeys } from '../../components/Quiz/useQuizKeys';
import { Icon } from '../../components/Icon/Icon';
import { Modal } from '../../components/Modal/Modal';
import type { Question } from '../../content/schema';
import { loadExamData } from './examData';
import {
  answerExamQuestion,
  EXAM_MAX_MISTAKES,
  examOutcome,
  type ExamRun,
  goToNextOpen,
  goToQuestion,
  isTimedOut,
  remainingMs,
  skipExamQuestion,
  unansweredCount,
  wrongAnswers,
} from './examSession';
import styles from './exam.module.css';
import { storeFinishedRun } from './finishRun';
import { formatTimer } from './format';
import { clearExamRun, loadExamRun, saveExamRun } from './runStorage';
import { useNow } from './useNow';

export async function loader() {
  const data = await loadExamData();
  const run = loadExamRun();
  if (run?.questionIds.some((id) => !data.questions.has(id))) {
    clearExamRun();
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router follows a thrown redirect
    throw redirect(paths.exam());
  }
  if (run && examOutcome(run, data.questions) === 'too-many-mistakes') {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router follows a thrown redirect
    throw redirect(paths.examResult(storeFinishedRun(run, data.questions, false)));
  }
  return data;
}

export function ExamRunPage() {
  const { questions } = useLoaderData<typeof loader>();
  const [run] = useState(loadExamRun);
  if (!run) {
    return <Navigate to={paths.exam()} replace />;
  }
  return <ExamRunView initial={run} questions={questions} />;
}

const WARNING_MS = 5 * 60 * 1000;
const DANGER_MS = 60 * 1000;

type Dialog = 'exit' | 'finish' | 'all-answered';

function ExamRunView({
  initial,
  questions,
}: {
  initial: ExamRun;
  questions: ReadonlyMap<string, Question>;
}) {
  const navigate = useNavigate();
  const [run, setRun] = useState(initial);
  const [dialog, setDialog] = useState<Dialog | undefined>(() =>
    examOutcome(initial, questions) === 'all-answered' ? 'all-answered' : undefined,
  );
  const [feedbackId, setFeedbackId] = useState<string>();
  const now = useNow(1000);
  const remaining = remainingMs(run, now);
  const timedOut = isTimedOut(run, now);
  const currentId = run.questionIds[run.current] ?? '';
  const question = questions.get(currentId);
  const total = run.questionIds.length;
  const mistakes = wrongAnswers(run, questions);
  const unanswered = unansweredCount(run);

  const update = (next: ExamRun) => {
    setRun(next);
    saveExamRun(next);
  };

  const finish = (finished: ExamRun, byTimeout: boolean) => {
    void navigate(paths.examResult(storeFinishedRun(finished, questions, byTimeout)), {
      replace: true,
    });
  };

  const moveOn = (next: ExamRun, move: (run: ExamRun) => ExamRun) => {
    setFeedbackId(undefined);
    const outcome = examOutcome(next, questions);
    if (outcome === 'too-many-mistakes') {
      finish(next, false);
      return;
    }
    if (outcome === 'all-answered') {
      update(next);
      setDialog('all-answered');
      return;
    }
    update(move(next));
  };

  const proceed = (next: ExamRun) => {
    moveOn(next, goToNextOpen);
  };

  const submit = (answer: Answer) => {
    const next = answerExamQuestion(run, answer);
    if (run.practice) {
      update(next);
      setFeedbackId(currentId);
    } else {
      proceed(next);
    }
  };

  const warningLevel = remaining <= DANGER_MS ? 'danger' : remaining <= WARNING_MS ? 'warning' : '';
  const announcement =
    remaining <= DANGER_MS
      ? 'Залишилась 1 хвилина'
      : remaining <= WARNING_MS
        ? 'Залишилось 5 хвилин'
        : '';

  if (!question) return null;
  const answered = run.answers[currentId];
  const showFeedback = run.practice && feedbackId === currentId && answered !== undefined;

  return (
    <section className={styles.run}>
      <header className={styles.runHeader}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Перервати іспит"
          onClick={() => {
            setDialog('exit');
          }}
        >
          <Icon name="close" />
        </button>
        <h1 className={styles.runTitle}>
          Питання {run.current + 1} з {total}
        </h1>
        <span className={styles.runStatus}>
          {run.practice && (
            <span
              className={styles.mistakeCounter}
              aria-label={`Помилок: ${String(mistakes)} з ${String(EXAM_MAX_MISTAKES)} допустимих`}
            >
              ✕ {mistakes}/{EXAM_MAX_MISTAKES}
            </span>
          )}
          <span
            className={`${styles.timer} ${warningLevel ? styles[warningLevel] : ''}`}
            role="timer"
            aria-label={`Залишилось часу ${formatTimer(remaining)}`}
          >
            ⏱ {formatTimer(remaining)}
          </span>
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setDialog('finish');
          }}
        >
          Завершити
        </Button>
      </header>
      <p
        className={styles.visuallyHidden}
        aria-live={remaining <= DANGER_MS ? 'assertive' : 'polite'}
      >
        {announcement}
      </p>
      <nav aria-label="Навігатор питань">
        <ol className={styles.navigator}>
          {run.questionIds.map((id, index) => {
            const answer = run.answers[id];
            const item = questions.get(id);
            const state =
              answer !== undefined
                ? run.practice && item
                  ? isCorrect(item, answer)
                    ? 'correct'
                    : 'wrong'
                  : 'answered'
                : run.skipped.includes(id)
                  ? 'skipped'
                  : 'open';
            const label = {
              correct: 'правильно',
              wrong: 'неправильно',
              answered: 'відповідь дана',
              skipped: 'пропущене',
              open: 'без відповіді',
            }[state];
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`${styles.cell} ${styles[state] ?? ''}`}
                  aria-current={index === run.current ? 'step' : undefined}
                  aria-label={`Питання ${String(index + 1)}: ${label}`}
                  onClick={() => {
                    moveOn(run, (current) => goToQuestion(current, index));
                  }}
                >
                  {index + 1}
                  {state === 'correct' ? '✓' : state === 'wrong' ? '✕' : ''}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <ExamQuestion
        key={currentId}
        question={question}
        answered={answered}
        revealed={run.practice && answered !== undefined}
        canSkip={unanswered > 1 && answered === undefined}
        disabled={timedOut || dialog !== undefined}
        onSubmit={submit}
        onSkip={() => {
          update(skipExamQuestion(run));
        }}
        onNext={() => {
          proceed(run);
        }}
        onEscape={() => {
          setDialog('exit');
        }}
        feedback={
          showFeedback ? (
            <FeedbackPanel
              question={question}
              answer={answered}
              correct={isCorrect(question, answered)}
              continueLabel="Далі"
              onContinue={() => {
                proceed(run);
              }}
            />
          ) : undefined
        }
      />

      {timedOut ? (
        <Modal
          title="Час вийшов"
          onClose={() => undefined}
          actions={
            <Button
              variant="primary"
              onClick={() => {
                finish(run, true);
              }}
            >
              Подивитися результат
            </Button>
          }
        >
          <p>20 хвилин минуло. Іспит не складено — подивіться розбір відповідей.</p>
        </Modal>
      ) : dialog === 'exit' ? (
        <ExitConfirm
          title="Перервати іспит?"
          text="Спроба не збережеться."
          stayLabel="Продовжити іспит"
          leaveLabel="Перервати"
          onStay={() => {
            setDialog(undefined);
          }}
          onLeave={() => {
            clearExamRun();
            void navigate(paths.exam());
          }}
        />
      ) : dialog === 'finish' ? (
        <ExitConfirm
          title="Завершити іспит?"
          text={
            unanswered > 0
              ? `Без відповіді ${String(unanswered)} з ${String(total)} — вони зарахуються як помилки.`
              : 'Усі відповіді дано.'
          }
          stayLabel="Продовжити іспит"
          leaveLabel="Завершити"
          onStay={() => {
            setDialog(undefined);
          }}
          onLeave={() => {
            finish(run, false);
          }}
        />
      ) : dialog === 'all-answered' ? (
        <Modal
          title="Завершити іспит?"
          onClose={() => undefined}
          actions={
            <Button
              variant="primary"
              onClick={() => {
                finish(run, false);
              }}
            >
              Завершити
            </Button>
          }
        >
          <p>Ви відповіли на всі {total} питань.</p>
        </Modal>
      ) : null}
    </section>
  );
}

function ExamQuestion({
  question,
  answered,
  revealed,
  canSkip,
  disabled,
  onSubmit,
  onSkip,
  onNext,
  onEscape,
  feedback,
}: {
  question: Question;
  answered: Answer | undefined;
  revealed: boolean;
  canSkip: boolean;
  disabled: boolean;
  onSubmit: (answer: Answer) => void;
  onSkip: () => void;
  onNext: () => void;
  onEscape: () => void;
  feedback: React.ReactNode;
}) {
  const [draft, setDraft] = useState<Answer | undefined>(() => answered ?? initialAnswer(question));
  const locked = answered !== undefined;
  const ready = !locked && draft !== undefined && isAnswer(question, draft);
  const submit = () => {
    if (ready && !disabled) onSubmit(draft);
  };
  useQuizKeys({
    onPrimary: () => {
      if (feedback) return;
      if (locked) onNext();
      else submit();
    },
    onNumber: (index) => {
      if (locked || disabled) return;
      const next = answerForKey(question, draft, index);
      if (next !== undefined) setDraft(next);
    },
    onEscape,
  });
  return (
    <>
      <QuestionView
        question={question}
        value={locked ? answered : draft}
        onChange={setDraft}
        locked={locked || disabled}
        revealed={revealed}
      />
      {feedback ?? (
        <div className={styles.dock} data-dock>
          {locked ? (
            <Button variant="secondary" size="lg" block onClick={onNext}>
              До наступного без відповіді
            </Button>
          ) : (
            <>
              {canSkip && (
                <Button variant="ghost" size="lg" onClick={onSkip} disabled={disabled}>
                  Пропустити
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                block
                disabled={!ready || disabled}
                onClick={submit}
              >
                Відповісти
              </Button>
            </>
          )}
        </div>
      )}
    </>
  );
}

export { ExamRunPage as Component };
