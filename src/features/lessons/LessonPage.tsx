import { useEffect, useRef, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { CheckStep } from '../../components/Quiz/CheckStep';
import { ExitConfirm } from '../../components/Quiz/ExitConfirm';
import { RuleRefs } from '../../components/Quiz/FeedbackPanel';
import { FocusHeader } from '../../components/Quiz/FocusHeader';
import { useQuizKeys } from '../../components/Quiz/useQuizKeys';
import { RichText } from '../../components/RichText/RichText';
import { planTermHighlights } from '../../components/RichText/termHighlights';
import { course, resolveMedia } from '../../content/load';
import type { LessonStep, ModuleContent } from '../../content/schema';
import { useProgressStore } from '../../progress/store';
import { XP } from '../../progress/xp';
import { computeModuleStates } from '../course/moduleStatus';
import { loadLessonRoute, questionById } from './lessonData';
import {
  advanceLesson,
  answerCheck,
  currentItem,
  isLessonFinished,
  lessonAccuracy,
  startLesson,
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
  const [session, setSession] = useState(() => startLesson(lesson));
  const [startedAt] = useState(() => Date.now());
  const [confirmExit, setConfirmExit] = useState(false);
  const recordAnswer = useProgressStore((state) => state.recordAnswer);
  const addXp = useProgressStore((state) => state.addXp);
  const finished = isLessonFinished(session);
  const item = currentItem(session);

  const exit = () => {
    if (session.position === 0 || finished) void navigate(paths.module(module.id));
    else setConfirmExit(true);
  };

  if (locked) return <LockedLesson moduleId={module.id} />;
  if (finished) {
    return <LessonComplete data={data} session={session} startedAt={startedAt} />;
  }
  if (!item) return null;

  const total = session.items.length;
  return (
    <section className={styles.session}>
      <FocusHeader
        title={lesson.title}
        progress={(session.position / total) * 100}
        progressLabel="Прогрес уроку"
        onExit={exit}
        exitLabel="Вийти з уроку"
      >
        <span aria-label={`Крок ${String(session.position + 1)} з ${String(total)}`}>
          {session.position + 1}/{total}
        </span>
      </FocusHeader>
      {item.step.type === 'check' ? (
        <CheckItem
          key={session.position}
          content={content}
          questionId={item.step.question}
          retry={item.retry}
          onAnswered={(questionId, correct) => {
            recordAnswer(questionId, correct);
            setSession((current) => answerCheck(current, correct));
            if (!correct) return 0;
            addXp(XP.correctAnswer);
            return XP.correctAnswer;
          }}
          onContinue={() => {
            setSession(advanceLesson);
          }}
          onExit={exit}
        />
      ) : (
        <ContentStep
          key={session.position}
          step={item.step}
          content={content}
          onNext={() => {
            setSession(advanceLesson);
          }}
          onExit={exit}
        />
      )}
      {confirmExit && (
        <ExitConfirm
          title="Вийти з уроку?"
          text="Прогрес цього уроку не збережеться."
          stayLabel="Продовжити урок"
          onStay={() => {
            setConfirmExit(false);
          }}
          onLeave={() => {
            void navigate(paths.module(module.id));
          }}
        />
      )}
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
  onAnswered,
  onContinue,
  onExit,
}: {
  content: ModuleContent;
  questionId: string;
  retry: boolean;
  onAnswered: (questionId: string, correct: boolean) => number;
  onContinue: () => void;
  onExit: () => void;
}) {
  const question = questionById(content, questionId);
  if (!question) {
    return <ContentFallback onNext={onContinue} />;
  }
  return (
    <CheckStep
      question={question}
      onAnswered={(correct) => onAnswered(question.id, correct)}
      onContinue={onContinue}
      onExit={onExit}
      positionLabel={retry ? 'Повторна спроба' : 'Перевірка'}
    />
  );
}

function ContentFallback({ onNext }: { onNext: () => void }) {
  return (
    <div className={styles.dock}>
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
            <img src={media.url} alt={media.alt} />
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
      <div className={styles.dock}>
        <Button variant="primary" size="lg" block onClick={onNext}>
          Далі
        </Button>
      </div>
    </>
  );
}

function LessonComplete({
  data,
  session,
  startedAt,
}: {
  data: LessonData;
  session: LessonSession;
  startedAt: number;
}) {
  const [seconds] = useState(() => Math.round((Date.now() - startedAt) / 1000));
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
