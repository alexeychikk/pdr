import { useId } from 'react';
import { resolveMedia } from '../../content/load';
import { MediaImage } from '../MediaImage/MediaImage';
import type { Question } from '../../content/schema';
import { RichText } from '../RichText/RichText';
import { type Answer, optionLetter } from './grading';
import { OrderList } from './OrderList';
import styles from './Quiz.module.css';

export interface QuestionViewProps {
  question: Question;
  value: Answer | undefined;
  onChange: (value: Answer) => void;
  /** Called when a choice is itself the submission (Так/Ні in practice mode). */
  onCommit?: (value: Answer) => void;
  /** Show correctness of every option (after checking in practice mode or in a review). */
  revealed?: boolean;
  /** The answer can no longer change (submitted in the exam, or revealed). */
  locked?: boolean;
  /** Visible position label, e.g. «Питання 4 з 20». */
  positionLabel?: string;
}

const OVERLINE: Record<Question['type'], string> = {
  single: 'Оберіть одну відповідь',
  multiple: 'Оберіть кілька відповідей',
  boolean: 'Так чи ні',
  order: 'Розташуйте по порядку',
};

const INSTRUCTION: Partial<Record<Question['type'], string>> = {
  multiple: 'Оберіть усі правильні (їх може бути кілька).',
  order: 'Розташуйте в правильному порядку: перетягніть за ручку або скористайтеся кнопками ▲▼.',
};

/** One question of any type with its answer controls (QuestionFrame of the design). */
export function QuestionView({
  question,
  value,
  onChange,
  onCommit,
  revealed = false,
  locked = false,
  positionLabel,
}: QuestionViewProps) {
  const promptId = useId();
  const disabled = locked || revealed;
  const media = question.media ? resolveMedia(question.media) : undefined;
  return (
    <div className={styles.question} data-question-id={question.id}>
      <p className={styles.overline}>
        {positionLabel && <span>{positionLabel} · </span>}
        {question.situation ? 'Ситуація' : OVERLINE[question.type]}
      </p>
      {media && (
        <figure className={styles.media}>
          <MediaImage image={media} className={styles.mediaImage} />
        </figure>
      )}
      {question.situation && (
        <div className={styles.situation}>
          <RichText text={question.situation} />
        </div>
      )}
      <div id={promptId} className={styles.prompt}>
        <RichText text={question.prompt} />
      </div>
      {INSTRUCTION[question.type] && (
        <p className={styles.instruction}>{INSTRUCTION[question.type]}</p>
      )}
      {question.type === 'boolean' ? (
        <BooleanChoice
          question={question}
          value={typeof value === 'boolean' ? value : undefined}
          disabled={disabled}
          revealed={revealed}
          labelledBy={promptId}
          onChange={(next) => {
            onChange(next);
            onCommit?.(next);
          }}
        />
      ) : question.type === 'order' ? (
        <OrderList
          items={question.items}
          order={Array.isArray(value) ? value : question.items.map((item) => item.id)}
          onChange={onChange}
          disabled={disabled}
          revealed={revealed}
          labelledBy={promptId}
        />
      ) : (
        <OptionList
          question={question}
          value={value}
          onChange={onChange}
          disabled={disabled}
          revealed={revealed}
          labelledBy={promptId}
        />
      )}
    </div>
  );
}

type OptionState = 'default' | 'selected' | 'correct' | 'wrong' | 'missed' | 'dimmed';

const OPTION_STATUS: Partial<Record<OptionState, string>> = {
  correct: 'Правильна відповідь',
  wrong: 'Ваша відповідь — неправильно',
  missed: 'Пропущено',
};

function optionState(selected: boolean, isRight: boolean, revealed: boolean, multiple: boolean) {
  if (!revealed) return selected ? 'selected' : 'default';
  if (isRight) return multiple && !selected ? 'missed' : 'correct';
  return selected ? 'wrong' : 'dimmed';
}

function OptionList({
  question,
  value,
  onChange,
  disabled,
  revealed,
  labelledBy,
}: {
  question: Extract<Question, { type: 'single' | 'multiple' }>;
  value: Answer | undefined;
  onChange: (value: Answer) => void;
  disabled: boolean;
  revealed: boolean;
  labelledBy: string;
}) {
  const name = useId();
  const multiple = question.type === 'multiple';
  const chosen = multiple ? (Array.isArray(value) ? value : []) : [];
  return (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-labelledby={labelledBy}
      className={styles.options}
    >
      {question.options.map((option, index) => {
        const selected = multiple ? chosen.includes(option.id) : value === option.id;
        const isRight = multiple
          ? question.answers.includes(option.id)
          : question.answer === option.id;
        const state = optionState(selected, isRight, revealed, multiple);
        const status = OPTION_STATUS[state];
        return (
          <label key={option.id} className={`${styles.option} ${styles[state] ?? ''}`}>
            <input
              className={styles.optionInput}
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={option.id}
              checked={selected}
              disabled={disabled}
              onChange={() => {
                if (!multiple) {
                  onChange(option.id);
                  return;
                }
                onChange(
                  selected ? chosen.filter((id) => id !== option.id) : [...chosen, option.id],
                );
              }}
            />
            <span
              className={`${styles.marker} ${multiple ? styles.markerSquare : ''}`}
              aria-hidden="true"
            >
              {state === 'correct' || state === 'missed'
                ? '✓'
                : state === 'wrong'
                  ? '✕'
                  : optionLetter(index)}
            </span>
            <span className={styles.optionText}>
              <RichText text={option.text} inline plainRefs />
              {status && <span className={styles.optionStatus}>{status}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function BooleanChoice({
  question,
  value,
  disabled,
  revealed,
  labelledBy,
  onChange,
}: {
  question: Extract<Question, { type: 'boolean' }>;
  value: boolean | undefined;
  disabled: boolean;
  revealed: boolean;
  labelledBy: string;
  onChange: (value: boolean) => void;
}) {
  const choices = [
    { answer: true, label: 'Так', icon: '✓' },
    { answer: false, label: 'Ні', icon: '✕' },
  ];
  return (
    <div role="group" aria-labelledby={labelledBy} className={styles.booleanChoices}>
      {choices.map((choice) => {
        const selected = value === choice.answer;
        const state = optionState(selected, question.answer === choice.answer, revealed, false);
        const status = OPTION_STATUS[state];
        return (
          <button
            key={choice.label}
            type="button"
            className={`${styles.booleanChoice} ${styles[state] ?? ''}`}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => {
              onChange(choice.answer);
            }}
          >
            <span aria-hidden="true">{choice.icon}</span> {choice.label}
            {status && <span className={styles.optionStatus}>{status}</span>}
          </button>
        );
      })}
    </div>
  );
}
