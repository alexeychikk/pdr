import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Question } from '../../content/schema';
import { CheckStep } from './CheckStep';
import { ExitConfirm } from './ExitConfirm';
import { FocusHeader } from './FocusHeader';
import {
  advanceQuiz,
  currentQuestion,
  isQuizFinished,
  type QuizSession,
  recordQuizAnswer,
  skipQuestion,
  startQuiz,
} from './quizSession';

interface QuizRunnerProps {
  title: string;
  questions: readonly Question[];
  /** Records an answer in the progress; returns the XP it earned. */
  onAnswer: (question: Question, correct: boolean) => number;
  /** Rendered once every question was answered. */
  summary: (session: QuizSession) => ReactNode;
  /** Where ✕ leads. */
  exitTo: string;
  exitTitle: string;
}

/** Practice session over a fixed list of questions with immediate feedback (tests, mistakes). */
export function QuizRunner({
  title,
  questions,
  onAnswer,
  summary,
  exitTo,
  exitTitle,
}: QuizRunnerProps) {
  const navigate = useNavigate();
  const [session, setSession] = useState(() => startQuiz(questions.map((question) => question.id)));
  const [confirmExit, setConfirmExit] = useState(false);
  if (isQuizFinished(session)) return <>{summary(session)}</>;

  const id = currentQuestion(session);
  const question = questions.find((candidate) => candidate.id === id);
  if (!question) return null;
  const total = session.queue.length;
  const answered = Object.keys(session.results).length;
  const exit = () => {
    if (answered === 0) void navigate(exitTo);
    else setConfirmExit(true);
  };

  return (
    <section>
      <FocusHeader
        title={title}
        progress={(session.position / total) * 100}
        progressLabel="Прогрес сесії"
        onExit={exit}
      >
        <span aria-label={`Питання ${String(session.position + 1)} з ${String(total)}`}>
          {session.position + 1}/{total}
        </span>
      </FocusHeader>
      <CheckStep
        key={`${String(session.position)}-${question.id}`}
        question={question}
        positionLabel={`Питання ${String(session.position + 1)} з ${String(total)}`}
        onAnswered={(correct) => {
          setSession((current) => recordQuizAnswer(current, correct));
          return onAnswer(question, correct);
        }}
        onContinue={() => {
          setSession(advanceQuiz);
        }}
        {...(session.position < total - 1
          ? {
              onSkip: () => {
                setSession(skipQuestion);
              },
            }
          : {})}
        onExit={exit}
      />
      {confirmExit && (
        <ExitConfirm
          title={exitTitle}
          text="Результат цієї сесії не збережеться, але вже дані відповіді зараховано."
          stayLabel="Продовжити"
          onStay={() => {
            setConfirmExit(false);
          }}
          onLeave={() => {
            void navigate(exitTo);
          }}
        />
      )}
    </section>
  );
}
