import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { paths, refHref } from '../../app/paths';
import { RichText } from '../../components/RichText/RichText';
import { RuleLinks } from '../../components/RuleLinks/RuleLinks';
import { mediaUrl, trafficLights } from '../../content/load';
import type { TrafficLightSignal } from '../../content/schema';
import { useProgressStore } from '../../progress/store';
import { pickTargets, reviewPriority } from './catalogQuiz';
import { ROUNDS_PER_SESSION, useDrillSession } from './drillSession';
import { ChoiceList, FeedbackPanel, QuizFrame, QuizSummary } from './quiz';
import { isFlashing, lightCategories, VERDICT_ANSWERS, VERDICT_LABEL, verdictOf } from './signals';
import { ModeSwitch } from './TrainerParts';
import styles from './trainers.module.css';

function SignalImage({ signal, alt }: { signal: TrafficLightSignal; alt: string }) {
  const url = mediaUrl(signal.image);
  return (
    <figure className={styles.signalFigure}>
      {url && (
        <img
          src={url}
          alt={alt}
          className={styles.signalImage}
          data-flashing={isFlashing(signal)}
        />
      )}
      {isFlashing(signal) && <figcaption className={styles.meta}>Сигнал миготить</figcaption>}
    </figure>
  );
}

function Explore() {
  const categories = lightCategories();
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const category = categories.find((item) => item.id === categoryId) ?? categories[0];
  const [signalId, setSignalId] = useState(category?.signals[0]?.id ?? '');
  const signal = category?.signals.find((item) => item.id === signalId) ?? category?.signals[0];

  return (
    <div className={styles.explore}>
      <fieldset className={styles.chipGroup}>
        <legend className={styles.overline}>Світлофор</legend>
        {categories.map((item) => (
          <label key={item.id} className={styles.chipOption}>
            <input
              type="radio"
              name="light-category"
              checked={item.id === category?.id}
              onChange={() => {
                setCategoryId(item.id);
                setSignalId(item.signals[0]?.id ?? '');
              }}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.chipGroup}>
        <legend className={styles.overline}>Сигнал</legend>
        {category?.signals.map((item) => (
          <label key={item.id} className={styles.chipOption}>
            <input
              type="radio"
              name="light-signal"
              checked={item.id === signal?.id}
              onChange={() => {
                setSignalId(item.id);
              }}
            />
            <span>{item.name}</span>
          </label>
        ))}
      </fieldset>
      {signal && (
        <div className={styles.explorePanel}>
          <SignalImage signal={signal} alt={signal.name} />
          <div className={styles.verdict} data-verdict={verdictOf(signal)} aria-live="polite">
            <p className={styles.verdictTitle}>{VERDICT_LABEL[verdictOf(signal)]}</p>
            <p className={styles.answerTitle}>{signal.name}</p>
            <RichText text={signal.meaning} />
            <RuleLinks refs={signal.rules} />
          </div>
        </div>
      )}
    </div>
  );
}

function Quiz() {
  const createRounds = useCallback(() => {
    const priority = reviewPriority(useProgressStore.getState().progress.srs, new Date());
    return pickTargets(
      trafficLights.signals.filter((signal) => verdictOf(signal) !== 'info'),
      ROUNDS_PER_SESSION,
      (signal) => priority(`light:${signal.id}`),
    );
  }, []);
  const session = useDrillSession(createRounds);
  const backTo = paths.trainer('traffic-light');
  if (session.finished || !session.round) {
    return (
      <QuizSummary
        correct={session.correctCount}
        total={session.total}
        onRestart={session.restart}
        backTo={paths.review()}
        backLabel="До практики"
      />
    );
  }
  const signal = session.round;
  const verdict = verdictOf(signal);
  const correctAnswer = VERDICT_ANSWERS.find((answer) => answer.verdict === verdict);
  return (
    <QuizFrame
      title="Світлофор: перевірте себе"
      backTo={backTo}
      index={session.index}
      total={session.total}
    >
      <SignalImage signal={signal} alt={signal.name} />
      <p className={styles.prompt}>
        {signal.category === 'pedestrian'
          ? 'Чи можна пішоходу переходити дорогу?'
          : signal.category === 'tram'
            ? 'Чи може трамвай рухатися?'
            : 'Чи можна рухатися в напрямку цього сигналу?'}
      </p>
      <ChoiceList
        key={session.index}
        legend="Варіанти відповіді"
        correct={verdict}
        checked={session.result !== undefined}
        onCheck={(id) => {
          session.answer(`light:${signal.id}`, id === verdict);
        }}
        options={VERDICT_ANSWERS.map((answer) => ({
          id: answer.verdict,
          label: answer.label,
          text: answer.label,
        }))}
      />
      {session.result !== undefined && (
        <FeedbackPanel
          correct={session.result}
          correctAnswer={correctAnswer?.label}
          onNext={session.next}
        >
          <div className={styles.explanation}>
            <p className={styles.answerTitle}>{signal.name}</p>
            <RichText text={signal.meaning} />
            <RuleLinks refs={signal.rules} />
          </div>
        </FeedbackPanel>
      )}
    </QuizFrame>
  );
}

export function TrafficLightTrainer({ quiz }: { quiz: boolean }) {
  return (
    <section className={styles.page}>
      {!quiz && <h1>Світлофор</h1>}
      {!quiz && (
        <p className={styles.meta}>
          Оберіть сигнал і подивіться, що він дозволяє.{' '}
          <Link to={refHref('p:8.7')} className={styles.textLink}>
            Пункт 8.7
          </Link>
        </p>
      )}
      <ModeSwitch quiz={quiz} trainer="traffic-light" />
      {quiz ? <Quiz /> : <Explore />}
    </section>
  );
}
