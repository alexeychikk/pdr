import { useState } from 'react';
import { Link } from 'react-router';
import { paths, refHref } from '../../app/paths';
import { Button } from '../../components/Button/Button';
import { useQuizKeys } from '../../components/Quiz/useQuizKeys';
import { RichText } from '../../components/RichText/RichText';
import { RuleLinks } from '../../components/RuleLinks/RuleLinks';
import { mediaUrl, regulator } from '../../content/load';
import type { RegulatorSignal } from '../../content/schema';
import { useProgressStore } from '../../progress/store';
import { pickTargets, reviewPriority } from './catalogQuiz';
import { ROUNDS_PER_SESSION, useDrillSession } from './drillSession';
import { FeedbackPanel, QuizFrame, QuizSummary } from './quiz';
import {
  allowedDirections,
  DIRECTIONS,
  intersectionSignals,
  sameDirections,
  SIDES,
  type Direction,
  type RegulatorSide,
} from './signals';
import { ModeSwitch } from './TrainerParts';
import styles from './trainers.module.css';

const APPROACH: Record<RegulatorSide, string> = {
  left: 'з лівого боку регулювальника',
  right: 'з правого боку регулювальника',
  front: 'з боку грудей регулювальника',
  back: 'з боку спини регулювальника',
};

function PoseImage({ signal }: { signal: RegulatorSignal }) {
  const url = mediaUrl(signal.image);
  return url ? (
    <img
      src={url}
      alt={`Регулювальник: ${signal.name.toLocaleLowerCase('uk')}`}
      className={styles.signalImage}
    />
  ) : null;
}

function DirectionList({ allowed }: { allowed: readonly Direction[] }) {
  return (
    <ul className={styles.directions} aria-label="Напрямки для нерейкових транспортних засобів">
      {DIRECTIONS.map((item) => {
        const open = allowed.includes(item.direction);
        return (
          <li key={item.direction} className={styles.direction} data-open={open}>
            <span aria-hidden="true" className={styles.arrow}>
              {item.arrow}
            </span>
            {item.label} {open ? '✓ можна' : '✕ не можна'}
          </li>
        );
      })}
    </ul>
  );
}

function SideDetails({ signal, side }: { signal: RegulatorSignal; side: RegulatorSide }) {
  const official = signal.sides.find((entry) => entry.side === side);
  if (!official) return null;
  return (
    <>
      <DirectionList allowed={allowedDirections(signal.id, side)} />
      <p>
        <strong>Транспорт: </strong>
        <RichText text={official.vehicles} inline />
      </p>
      <p>
        <strong>Пішоходи: </strong>
        <RichText text={official.pedestrians} inline />
      </p>
    </>
  );
}

function Explore() {
  const [signalId, setSignalId] = useState(regulator.signals[0]?.id ?? '');
  const [side, setSide] = useState<RegulatorSide>('left');
  const signal = regulator.signals.find((item) => item.id === signalId) ?? regulator.signals[0];

  return (
    <div className={styles.explore}>
      <fieldset className={styles.chipGroup}>
        <legend className={styles.overline}>Положення регулювальника</legend>
        {regulator.signals.map((item) => (
          <label key={item.id} className={styles.chipOption}>
            <input
              type="radio"
              name="regulator-pose"
              checked={item.id === signal?.id}
              onChange={() => {
                setSignalId(item.id);
              }}
            />
            <span>{item.name}</span>
          </label>
        ))}
      </fieldset>
      {signal && signal.sides.length > 0 && (
        <fieldset className={styles.chipGroup}>
          <legend className={styles.overline}>Ви під’їжджаєте</legend>
          {SIDES.map((item) => (
            <label key={item.side} className={styles.chipOption}>
              <input
                type="radio"
                name="regulator-side"
                checked={item.side === side}
                onChange={() => {
                  setSide(item.side);
                }}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </fieldset>
      )}
      {signal && (
        <div className={styles.explorePanel}>
          <figure className={styles.signalFigure}>
            <PoseImage signal={signal} />
          </figure>
          <div className={styles.verdict} aria-live="polite">
            <p className={styles.answerTitle}>{signal.name}</p>
            {signal.sides.length > 0 ? (
              <>
                <p className={styles.meta}>Ви під’їжджаєте {APPROACH[side]}.</p>
                <SideDetails signal={signal} side={side} />
              </>
            ) : (
              <RichText text={signal.meaning} />
            )}
            <RuleLinks refs={signal.rules} />
          </div>
        </div>
      )}
    </div>
  );
}

interface Round {
  signal: RegulatorSignal;
  side: RegulatorSide;
}

function prioritizedRounds(): Round[] {
  const priority = reviewPriority(useProgressStore.getState().progress.srs, new Date());
  const signals = intersectionSignals();
  const ordered = pickTargets(signals, signals.length, (signal) => priority(`reg:${signal.id}`));
  return Array.from({ length: ROUNDS_PER_SESSION }, (_, index) => ({
    signal: ordered[index % ordered.length] as RegulatorSignal,
    side: (SIDES[Math.floor(Math.random() * SIDES.length)] ?? SIDES[0])?.side ?? 'left',
  }));
}

function QuizRound({ round, onAnswer }: { round: Round; onAnswer: (correct: boolean) => void }) {
  const [chosen, setChosen] = useState<Direction[]>([]);
  const [checked, setChecked] = useState(false);
  const allowed = allowedDirections(round.signal.id, round.side);
  const check = () => {
    if (checked) return;
    setChecked(true);
    onAnswer(sameDirections(chosen, allowed));
  };
  const toggle = (direction: Direction) => {
    setChosen((current) =>
      current.includes(direction)
        ? current.filter((value) => value !== direction)
        : [...current, direction],
    );
  };
  useQuizKeys(
    checked
      ? {}
      : {
          onPrimary: check,
          onNumber: (index) => {
            const item = DIRECTIONS[index];
            if (item) toggle(item.direction);
          },
        },
  );
  return (
    <form
      className={styles.choiceForm}
      onSubmit={(event) => {
        event.preventDefault();
        check();
      }}
    >
      <fieldset className={styles.choices} data-columns={2} disabled={checked}>
        <legend className={styles.visuallyHidden}>Дозволені напрямки</legend>
        {DIRECTIONS.map((item) => {
          const selected = chosen.includes(item.direction);
          const open = allowed.includes(item.direction);
          const state = !checked
            ? selected
              ? 'selected'
              : 'idle'
            : open
              ? 'correct'
              : selected
                ? 'wrong'
                : 'idle';
          return (
            <label key={item.direction} className={styles.choice} data-state={state}>
              <input
                type="checkbox"
                checked={selected}
                onChange={() => {
                  toggle(item.direction);
                }}
              />
              <span className={styles.marker} aria-hidden="true">
                {state === 'correct' ? '✓' : state === 'wrong' ? '✕' : item.arrow}
              </span>
              <span className={styles.choiceLabel}>{item.label}</span>
              {checked && (
                <span className={styles.visuallyHidden}>
                  {open ? '— дозволено' : '— заборонено'}
                </span>
              )}
            </label>
          );
        })}
      </fieldset>
      {!checked && (
        <Button type="submit" variant="primary" size="lg" block>
          Перевірити
        </Button>
      )}
    </form>
  );
}

function Quiz() {
  const session = useDrillSession(prioritizedRounds);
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
  const round = session.round;
  const allowed = allowedDirections(round.signal.id, round.side);
  const correctAnswer =
    allowed.length === 0
      ? 'рух заборонено'
      : DIRECTIONS.filter((item) => allowed.includes(item.direction))
          .map((item) => item.label.toLocaleLowerCase('uk'))
          .join(', ');
  return (
    <QuizFrame
      title="Регулювальник: перевірте себе"
      backTo={paths.trainer('regulator')}
      index={session.index}
      total={session.total}
    >
      <figure className={styles.signalFigure}>
        <PoseImage signal={round.signal} />
        <figcaption className={styles.meta}>{round.signal.name}</figcaption>
      </figure>
      <p className={styles.prompt}>
        Ви на автомобілі під’їжджаєте {APPROACH[round.side]}. Куди можна рухатися? Позначте всі
        дозволені напрямки (або жодного, якщо рух заборонено).
      </p>
      <QuizRound
        key={session.index}
        round={round}
        onAnswer={(correct) => {
          session.answer(`reg:${round.signal.id}`, correct);
        }}
      />
      {session.result !== undefined && (
        <FeedbackPanel correct={session.result} correctAnswer={correctAnswer} onNext={session.next}>
          <div className={styles.explanation}>
            <SideDetails signal={round.signal} side={round.side} />
            <RuleLinks refs={round.signal.rules} />
          </div>
        </FeedbackPanel>
      )}
    </QuizFrame>
  );
}

export function RegulatorTrainer({ quiz }: { quiz: boolean }) {
  return (
    <section className={styles.page}>
      {!quiz && <h1>Регулювальник</h1>}
      {!quiz && (
        <p className={styles.meta}>
          Оберіть положення регулювальника і бік, з якого ви під’їжджаєте.{' '}
          <Link to={refHref('p:8.8')} className={styles.textLink}>
            Пункт 8.8
          </Link>
        </p>
      )}
      <ModeSwitch quiz={quiz} trainer="regulator" />
      {quiz ? <Quiz /> : <Explore />}
    </section>
  );
}
