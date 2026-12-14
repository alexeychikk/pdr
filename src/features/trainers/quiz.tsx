import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { useQuizKeys } from '../../components/Quiz/useQuizKeys';
import { TRAINER_ANSWER_XP } from './trainerUpdates';
import styles from './trainers.module.css';

export function QuizFrame({
  title,
  backTo,
  index,
  total,
  children,
}: {
  title: string;
  backTo: string;
  index: number;
  total: number;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shownIndex = useRef(index);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    heading.current?.focus();
  }, [index]);
  return (
    <section className={styles.quiz}>
      <header className={styles.quizHeader}>
        <Link to={backTo} className={styles.iconLink} aria-label="Вийти з вікторини">
          <Icon name="close" />
        </Link>
        <ProgressBar value={(index / Math.max(1, total)) * 100} label="Прогрес вікторини" />
        <span className={styles.counter}>
          {Math.min(index + 1, total)}/{total}
        </span>
      </header>
      <h1 ref={heading} tabIndex={-1} className={styles.quizTitle}>
        {title}
      </h1>
      <p className={styles.visuallyHidden} aria-live="polite">
        Питання {Math.min(index + 1, total)} з {total}
      </p>
      {children}
    </section>
  );
}

export function FeedbackPanel({
  correct,
  correctAnswer,
  onNext,
  children,
}: {
  correct: boolean;
  correctAnswer?: string;
  onNext: () => void;
  children?: ReactNode;
}) {
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useQuizKeys({ onPrimary: onNext });
  return (
    <div className={correct ? styles.feedbackCorrect : styles.feedbackWrong} aria-live="polite">
      <p ref={heading} tabIndex={-1} className={styles.feedbackTitle}>
        {correct ? '✓ Правильно!' : '✕ Неправильно'}
        {correct && <span className={styles.xp}>+{TRAINER_ANSWER_XP} XP</span>}
      </p>
      {!correct && correctAnswer && <p>Правильна відповідь: {correctAnswer}</p>}
      {children}
      <Button variant={correct ? 'primary' : 'danger'} size="lg" block onClick={onNext}>
        {correct ? 'Далі' : 'Зрозуміло'}
      </Button>
    </div>
  );
}

export function QuizSummary({
  correct,
  total,
  onRestart,
  backTo,
  backLabel,
}: {
  correct: number;
  total: number;
  onRestart: () => void;
  backTo: string;
  backLabel: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className={styles.quiz}>
      <h1 ref={heading} tabIndex={-1}>
        Вікторину завершено
      </h1>
      <p className={styles.summaryLine}>
        Правильно {correct} з {total} · +{correct * TRAINER_ANSWER_XP} XP
      </p>
      <p className={styles.meta}>
        Помилки повернуться до вас у щоденному повторенні, правильні відповіді — пізніше.
      </p>
      <div className={styles.actions}>
        <Button variant="primary" onClick={onRestart}>
          Ще раз
        </Button>
        <Link to={backTo} className={styles.textLink}>
          {backLabel}
        </Link>
      </div>
    </section>
  );
}

/**
 * Single-choice answer list: pick an option (click or keys 1–9), then «Перевірити» (or Enter). After the
 * check every option shows whether it was right.
 */
export function ChoiceList({
  legend,
  options,
  correct,
  checked,
  onCheck,
  columns = 1,
}: {
  legend: string;
  options: { id: string; label: ReactNode; text: string }[];
  correct: string;
  checked: boolean;
  onCheck: (id: string) => void;
  columns?: 1 | 2 | 3;
}) {
  const [selected, setSelected] = useState<string | undefined>(undefined);
  useQuizKeys(
    checked
      ? {}
      : {
          onNumber: (index) => {
            const option = options[index];
            if (option) setSelected(option.id);
          },
          ...(selected === undefined
            ? {}
            : {
                onPrimary: () => {
                  onCheck(selected);
                },
              }),
        },
  );

  return (
    <form
      className={styles.choiceForm}
      onSubmit={(event) => {
        event.preventDefault();
        if (selected !== undefined) onCheck(selected);
      }}
    >
      <fieldset className={styles.choices} data-columns={columns} disabled={checked}>
        <legend className={styles.visuallyHidden}>{legend}</legend>
        {options.map((option, position) => {
          const state = !checked
            ? selected === option.id
              ? 'selected'
              : 'idle'
            : option.id === correct
              ? 'correct'
              : option.id === selected
                ? 'wrong'
                : 'idle';
          return (
            <label key={option.id} className={styles.choice} data-state={state}>
              <input
                type="radio"
                name={legend}
                value={option.id}
                checked={selected === option.id}
                onChange={() => {
                  setSelected(option.id);
                }}
              />
              <span className={styles.marker} aria-hidden="true">
                {state === 'correct' ? '✓' : state === 'wrong' ? '✕' : position + 1}
              </span>
              <span className={styles.choiceLabel}>{option.label}</span>
              {state === 'correct' && (
                <span className={styles.visuallyHidden}>— правильна відповідь</span>
              )}
              {state === 'wrong' && (
                <span className={styles.visuallyHidden}>— ваша відповідь, неправильна</span>
              )}
            </label>
          );
        })}
      </fieldset>
      {!checked && (
        <Button type="submit" variant="primary" size="lg" block disabled={selected === undefined}>
          Перевірити
        </Button>
      )}
    </form>
  );
}
