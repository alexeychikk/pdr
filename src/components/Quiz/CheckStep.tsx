import { useState } from 'react';
import type { Question } from '../../content/schema';
import { Button } from '../Button/Button';
import { FeedbackPanel } from './FeedbackPanel';
import { type Answer, answerForKey, initialAnswer, isAnswer, isCorrect } from './grading';
import { QuestionView } from './QuestionView';
import styles from './Quiz.module.css';
import { useQuizKeys } from './useQuizKeys';

interface CheckStepProps {
  question: Question;
  /** Records the checked answer; returns the XP it earned (shown in the feedback). */
  onAnswered: (correct: boolean, answer: Answer) => number;
  onContinue: () => void;
  /** Practice sessions (not lessons) may postpone a question to the end. */
  onSkip?: () => void;
  onExit?: () => void;
  positionLabel?: string;
}

/**
 * A question in practice mode: answer, «Перевірити», then immediate feedback with the explanation.
 * Remount it (`key`) for every new question.
 */
export function CheckStep({
  question,
  onAnswered,
  onContinue,
  onSkip,
  onExit,
  positionLabel,
}: CheckStepProps) {
  const [value, setValue] = useState<Answer | undefined>(() => initialAnswer(question));
  const [result, setResult] = useState<{ correct: boolean; xp: number }>();
  const answered = value !== undefined && isAnswer(question, value);

  const check = (answer: Answer | undefined = value) => {
    if (result || answer === undefined || !isAnswer(question, answer)) return;
    const correct = isCorrect(question, answer);
    setResult({ correct, xp: onAnswered(correct, answer) });
  };

  useQuizKeys({
    onPrimary: () => {
      if (result) onContinue();
      else check();
    },
    onNumber: (index) => {
      if (result) return;
      const next = answerForKey(question, value, index);
      if (next === undefined) return;
      setValue(next);
      if (question.type === 'boolean') check(next);
    },
    ...(onExit ? { onEscape: onExit } : {}),
  });

  return (
    <>
      <QuestionView
        question={question}
        value={value}
        onChange={setValue}
        onCommit={check}
        revealed={result !== undefined}
        {...(positionLabel ? { positionLabel } : {})}
      />
      {result ? (
        <FeedbackPanel
          question={question}
          answer={value}
          correct={result.correct}
          xp={result.xp}
          onContinue={onContinue}
        />
      ) : (
        question.type !== 'boolean' && (
          <div className={styles.dock} data-dock>
            {onSkip && (
              <Button variant="ghost" size="lg" onClick={onSkip}>
                Пропустити
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              block
              disabled={!answered}
              onClick={() => {
                check();
              }}
            >
              Перевірити
            </Button>
          </div>
        )
      )}
      {!result && question.type === 'boolean' && onSkip && (
        <div className={styles.dock} data-dock>
          <Button variant="ghost" size="lg" onClick={onSkip}>
            Пропустити
          </Button>
        </div>
      )}
    </>
  );
}
