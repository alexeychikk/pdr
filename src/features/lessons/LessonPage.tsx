import { useEffect, useRef, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { MediaImage } from '../../components/MediaImage/MediaImage';
import { CheckStep } from '../../components/Quiz/CheckStep';
import { FeedbackPanel, RuleRefs } from '../../components/Quiz/FeedbackPanel';
import { FocusHeader } from '../../components/Quiz/FocusHeader';
import type { Answer } from '../../components/Quiz/grading';
import { QuestionView } from '../../components/Quiz/QuestionView';
import { useQuizKeys } from '../../components/Quiz/useQuizKeys';
import { RichText } from '../../components/RichText/RichText';
import { planTermHighlights } from '../../components/RichText/termHighlights';
import { course, resolveMedia } from '../../content/load';
import type { LessonStep, ModuleContent, Question } from '../../content/schema';
import { useProgressStore } from '../../progress/store';
import { XP } from '../../progress/xp';
import { computeModuleStates } from '../course/moduleStatus';
import { loadLessonRoute, questionById } from './lessonData';
import { readLessonRun, saveLessonRun } from './lessonRunStorage';
import {
  advanceLesson,
  answerCheck,
  canStepBack,
  currentAnswer,
  currentItem,
  isLessonFinished,
  lessonAccuracy,
  startLesson,
  stepBack,
  type LessonAnswer,
  type LessonSession,
} from './lessonSession';
import styles from './lessons.module.css';
import { formatDuration } from './format';

export const loader = loadLessonRoute;

type LessonData = Awaited<ReturnType<typeof loader>>;

export function LessonPage() {
  const data = useLoaderData<typeof loader>();
  return <LessonRun key={data.lesson.id} {...data} />;
}

function isLessonLocked({ module, content, lessons, lesson, lessonIndex }: LessonData): boolean {
  const { progress } = useProgressStore.getState();
  if (progress.lessons[lesson.id]) return false;
  const state = computeModuleStates(course, lessons, progress).find(
    (candidate) => candidate.id === module.id,
  );
  if (state?.status === 'locked') return true;
  return content.lessons.slice(0, lessonIndex).some((previous) => !progress.lessons[previous.id]);
}

function LessonRun(data: LessonData) {
  const { module, content, lesson, lessonIndex } = data;
  const navigate = useNavigate();
  const [locked] = useState(() => isLessonLocked(data));
  const [session, setSession] = useState(() => readLessonRun(lesson) ?? startLesson(lesson));
  const stepRef = useRef<HTMLDivElement>(null);
  const recordAnswer = useProgressStore((state) => state.recordAnswer);
  const addXp = useProgressStore((state) => state.addXp);
  const finished = isLessonFinished(session);
  const item = currentItem(session);

  useEffect(() => {
    if (!locked) saveLessonRun(lesson, session);
  }, [lesson, locked, session]);

  const exit = () => {
    void navigate(paths.module(module.id));
  };
  const next = () => {
    setSession(advanceLesson);
  };
  const back = () => {
    if (session.position === 1) stepRef.current?.focus();
    setSession(stepBack);
  };

  if (locked) return <LockedLesson moduleId={module.id} />;
  if (finished) return <LessonComplete data={data} session={session} />;
  if (!item) return null;

  const total = session.items.length;
  const answered = currentAnswer(session);
  return (
    <section className={styles.session}>
      <FocusHeader
        title={lesson.title}
        progress={(session.furthest / total) * 100}
        progressLabel="Прогрес уроку"
        onExit={exit}
        exitLabel="Вийти з уроку"
      >
        <span aria-label={`Крок ${String(session.position + 1)} з ${String(total)}`}>
          {session.position + 1}/{total}
        </span>
      </FocusHeader>
      <div ref={stepRef} tabIndex={-1} className={styles.stepFrame}>
        {canStepBack(session) && (
          <div className={styles.stepNav}>
            <Button variant="ghost" size="sm" onClick={back} aria-label="Назад: попередній крок">
              <Icon name="chevronLeft" size={18} />
              Назад
            </Button>
          </div>
        )}
        {item.step.type === 'check' ? (
          <CheckItem
            key={session.position}
            content={content}
            questionId={item.step.question}
            retry={item.retry}
            answered={answered}
            onAnswered={(questionId, correct, answer) => {
              recordAnswer(questionId, correct);
              setSession((current) => answerCheck(current, correct, answer));
              if (!correct) return 0;
              addXp(XP.correctAnswer);
              return XP.correctAnswer;
            }}
            onContinue={next}
            onExit={exit}
          />
        ) : (
          <ContentStep
            key={session.position}
            step={item.step}
            content={content}
            onNext={next}
            onExit={exit}
          />
        )}
      </div>
      <p className={styles.visuallyHidden}>
        Урок {lessonIndex + 1} модуля «{module.title}»
      </p>
    </section>
  );
}

function CheckItem({
  content,
  questionId,
  retry,
  answered,
  onAnswered,
  onContinue,
  onExit,
}: {
  content: ModuleContent;
  questionId: string;
  retry: boolean;
  /** The answer given earlier: the check is shown answered, it cannot be answered again. */
  answered: LessonAnswer | undefined;
  onAnswered: (questionId: string, correct: boolean, answer: Answer) => number;
  onContinue: () => void;
  onExit: () => void;
}) {
  const [revisited] = useState(answered);
  const question = questionById(content, questionId);
  const positionLabel = retry ? 'Повторна спроба' : 'Перевірка';
  if (!question) {
    return <ContentFallback onNext={onContinue} />;
  }
  if (revisited) {
    return (
      <AnsweredCheck
        question={question}
        answered={revisited}
        positionLabel={positionLabel}
        onContinue={onContinue}
        onExit={onExit}
      />
    );
  }
  return (
    <CheckStep
      question={question}
      onAnswered={(correct, answer) => onAnswered(question.id, correct, answer)}
      onContinue={onContinue}
      onExit={onExit}
      positionLabel={positionLabel}
    />
  );
}

function AnsweredCheck({
  question,
  answered,
  positionLabel,
  onContinue,
  onExit,
}: {
  question: Question;
  answered: LessonAnswer;
  positionLabel: string;
  onContinue: () => void;
  onExit: () => void;
}) {
  useQuizKeys({ onPrimary: onContinue, onEscape: onExit });
  return (
    <>
      <QuestionView
        question={question}
        value={answered.answer}
        onChange={ignoreChange}
        revealed
        locked
        positionLabel={positionLabel}
      />
      <FeedbackPanel
        question={question}
        answer={answered.answer}
        correct={answered.correct}
        continueLabel="Далі"
        onContinue={onContinue}
        autoFocus={false}
      />
    </>
  );
}

function ignoreChange() {
  return undefined;
}

function ContentFallback({ onNext }: { onNext: () => void }) {
  return (
    <div className={styles.dock} data-dock>
      <Button variant="primary" size="lg" block onClick={onNext}>
        Далі
      </Button>
    </div>
  );
}

const STEP_OVERLINE = { thesis: 'Теза', example: 'Приклад', mnemonic: 'Мнемоніка' } as const;

function ContentStep({
  step,
  content,
  onNext,
  onExit,
}: {
  step: Exclude<LessonStep, { type: 'check' }>;
  content: ModuleContent;
  onNext: () => void;
  onExit: () => void;
}) {
  useQuizKeys({ onPrimary: onNext, onEscape: onExit });
  const mnemonic =
    step.type === 'mnemonic'
      ? content.mnemonics.find((candidate) => candidate.id === step.mnemonic)
      : undefined;
  const text = step.type === 'mnemonic' ? (mnemonic?.text ?? '') : step.text;
  const refs = step.type === 'mnemonic' ? (mnemonic?.refs ?? []) : step.refs;
  const media = step.type !== 'mnemonic' && step.media ? resolveMedia(step.media) : undefined;
  const [highlightTerms] = planTermHighlights([text]);
  return (
    <>
      <article className={styles.step}>
        <p className={styles.overline}>{STEP_OVERLINE[step.type]}</p>
        {media && (
          <figure className={styles.media}>
            <MediaImage image={media} className={styles.mediaImage} />
          </figure>
        )}
        {step.type === 'mnemonic' ? (
          <div className={styles.mnemonic}>
            <p className={styles.mnemonicLabel}>
              <span aria-hidden="true">💡</span> Як запам’ятати
            </p>
            <RichText text={text} {...(highlightTerms ? { highlightTerms } : {})} />
          </div>
        ) : (
          <RichText
            text={text}
            className={styles.stepText}
            {...(highlightTerms ? { highlightTerms } : {})}
          />
        )}
        <RuleRefs refs={refs} />
      </article>
      <div className={styles.dock} data-dock>
        <Button variant="primary" size="lg" block onClick={onNext}>
          Далі
        </Button>
      </div>
    </>
  );
}

function LessonComplete({ data, session }: { data: LessonData; session: LessonSession }) {
  const [seconds] = useState(() => Math.round((Date.now() - session.startedAt) / 1000));
  const { module, content, lesson, lessonIndex } = data;
  const completeLesson = useProgressStore((state) => state.completeLesson);
  const addXp = useProgressStore((state) => state.addXp);
  const [firstCompletion] = useState(
    () => !useProgressStore.getState().progress.lessons[lesson.id],
  );
  const accuracy = lessonAccuracy(session);
  const flawless = accuracy.correct === accuracy.total;
  const completionXp = firstCompletion
    ? XP.lessonCompleted + (flawless ? XP.lessonFlawless : 0)
    : 0;
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    completeLesson(lesson.id, module.id);
    addXp(completionXp);
  }, [addXp, completeLesson, completionXp, lesson.id, module.id]);
  const next = content.lessons[lessonIndex + 1];
  const xp = session.correctAnswers * XP.correctAnswer + completionXp;

  return (
    <section className={styles.complete}>
      <p className={styles.celebrate} aria-hidden="true">
        {flawless ? '🎉' : '✓'}
      </p>
      <h1>Урок завершено!</h1>
      <dl className={styles.stats}>
        <div>
          <dt>XP</dt>
          <dd>+{xp}</dd>
        </div>
        <div>
          <dt>Точність</dt>
          <dd>
            {accuracy.correct}/{accuracy.total}
          </dd>
        </div>
        <div>
          <dt>Час</dt>
          <dd>{formatDuration(seconds)}</dd>
        </div>
      </dl>
      {!flawless && (
        <p className={styles.meta}>Питання з помилками додано в «Роботу над помилками».</p>
      )}
      <div className={styles.actions}>
        {next ? (
          <ButtonLink variant="primary" size="lg" block to={paths.lesson(module.id, next.id)}>
            Наступний урок ▸
          </ButtonLink>
        ) : (
          <ButtonLink variant="primary" size="lg" block to={paths.moduleTest(module.id)}>
            Пройти тест модуля
          </ButtonLink>
        )}
        <ButtonLink variant="ghost" size="lg" block to={paths.module(module.id)}>
          До модуля
        </ButtonLink>
      </div>
    </section>
  );
}

function LockedLesson({ moduleId }: { moduleId: string }) {
  return (
    <section className={styles.complete}>
      <p className={styles.celebrate} aria-hidden="true">
        🔒
      </p>
      <h1>Цей урок ще заблоковано</h1>
      <p>Уроки відкриваються по черзі: спершу пройдіть попередні уроки й модулі.</p>
      <div className={styles.actions}>
        <ButtonLink variant="primary" size="lg" block to={paths.module(moduleId)}>
          До модуля
        </ButtonLink>
        <ButtonLink variant="ghost" size="lg" block to={paths.home()}>
          До карти курсу
        </ButtonLink>
      </div>
    </section>
  );
}

export { LessonPage as Component };
