import { useEffect, useRef } from 'react';
import type { Question } from '../../content/schema';
import { Button } from '../Button/Button';
import { RichText } from '../RichText/RichText';
import { type Answer, correctAnswerText, partialHits, rulePointIds } from './grading';
import styles from './Quiz.module.css';
import { RuleRefButton } from './RuleRefButton';

interface FeedbackPanelProps {
  question: Question;
  answer: Answer | undefined;
  correct: boolean;
  /** XP earned by this answer, shown as «+2 XP». */
  xp?: number;
  continueLabel?: string;
  onContinue: () => void;
  /** Move focus to the verdict on mount (off when revisiting an answered question). */
  autoFocus?: boolean;
}

/** Feedback right after checking: verdict, correct answer, explanation and the rule points. */
export function FeedbackPanel({
  question,
  answer,
  correct,
  xp = 0,
  continueLabel,
  onContinue,
  autoFocus = true,
}: FeedbackPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusOnMount = useRef(autoFocus);
  useEffect(() => {
    if (focusOnMount.current) headingRef.current?.focus();
  }, []);
  const partial = correct ? undefined : partialHits(question, answer);
  return (
    <section
      className={`${styles.feedback} ${correct ? styles.feedbackCorrect : styles.feedbackWrong}`}
      aria-live="polite"
      aria-labelledby={`${question.id}-feedback`}
      data-dock
    >
      <h2
        id={`${question.id}-feedback`}
        ref={headingRef}
        tabIndex={-1}
        className={styles.feedbackTitle}
      >
        <span aria-hidden="true">{correct ? '✓' : '✕'}</span>{' '}
        {correct ? 'Правильно!' : partial && partial.hits > 0 ? 'Майже!' : 'Неправильно'}
        {xp > 0 && <span className={styles.xp}>+{xp} XP</span>}
      </h2>
      {partial && partial.hits > 0 && (
        <p className={styles.feedbackLine}>
          Ви обрали {partial.hits} з {partial.total} правильних.
        </p>
      )}
      {!correct && (
        <p className={styles.feedbackLine}>
          <strong>Правильна відповідь:</strong>{' '}
          <RichText text={correctAnswerText(question)} inline plainRefs />
        </p>
      )}
      <RichText text={question.explanation} className={styles.explanation} />
      <RuleRefs refs={question.refs} />
      <Button
        variant={correct ? 'primary' : 'danger'}
        size="lg"
        block
        className={styles.feedbackButton}
        onClick={onContinue}
      >
        {continueLabel ?? (correct ? 'Далі' : 'Зрозуміло')}
      </Button>
    </section>
  );
}

export function RuleRefs({ refs }: { refs: readonly string[] }) {
  const points = rulePointIds(refs);
  if (points.length === 0) return null;
  return (
    <p className={styles.ruleRefs}>
      {points.map((id) => (
        <RuleRefButton key={id} pointId={id} />
      ))}
    </p>
  );
}
