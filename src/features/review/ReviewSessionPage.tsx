import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useLoaderData, useSearchParams } from 'react-router';
import { paths } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { MediaImage } from '../../components/MediaImage/MediaImage';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { RichText } from '../../components/RichText/RichText';
import { RuleLinks } from '../../components/RuleLinks/RuleLinks';
import {
  newItemsLeftToday,
  previewInterval,
  reviewItem,
  type ReviewGrade,
} from '../../progress/srs';
import { useProgressStore } from '../../progress/store';
import { DailyLimitNote } from './DailyLimitNote';
import { CARD_FORMS, intervalLabel, plural, upcomingDayLabels } from './labels';
import { nextReviewDay, sessionOrder, todayQueue } from './queue';
import { loadReviewCatalog } from './reviewData';
import type { ReviewCard } from './reviewItems';
import styles from './review.module.css';

export async function loader() {
  return { catalog: await loadReviewCatalog() };
}

/** XP for one reviewed card. */
export const REVIEW_XP = 1;

interface Tally {
  known: number;
  unknown: number;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

function CardFace({
  card,
  flipped,
  answerRef,
}: {
  card: ReviewCard;
  flipped: boolean;
  answerRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className={styles.flashcard} data-flipped={flipped}>
      <p className={styles.overline}>{card.prompt}</p>
      {card.media && (
        <MediaImage
          image={card.media}
          className={card.media.external ? styles.cardPhoto : styles.cardImage}
        />
      )}
      {card.front && <RichText text={card.front} className={styles.cardFront} plainRefs />}
      {flipped ? (
        <div ref={answerRef} className={styles.cardBack} tabIndex={-1}>
          {card.answerTitle && <p className={styles.answerTitle}>{card.answerTitle}</p>}
          {card.answerMedia && <MediaImage image={card.answerMedia} className={styles.cardPhoto} />}
          <RichText text={card.back} />
          <RuleLinks refs={card.refs} />
        </div>
      ) : (
        <p className={styles.hint}>Згадайте відповідь, а тоді перевірте себе</p>
      )}
    </div>
  );
}

export function ReviewSessionPage() {
  const { catalog } = useLoaderData<typeof loader>();
  const [searchParams] = useSearchParams();
  const deckId = searchParams.get('deck') ?? undefined;
  const deck = catalog.decks.find((item) => item.id === deckId);
  const [order, setOrder] = useState(() =>
    sessionOrder(todayQueue(catalog, useProgressStore.getState().progress, new Date(), deckId)),
  );
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState<Tally>({ known: 0, unknown: 0 });
  const srs = useProgressStore((state) => state.progress.srs);
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const showAnswer = useRef<HTMLButtonElement>(null);
  const key = order[position];
  const card = key === undefined ? undefined : catalog.cards.get(key);
  const finished = position >= order.length;

  const rate = useCallback(
    (grade: ReviewGrade) => {
      if (key === undefined || !flipped) return;
      const store = useProgressStore.getState();
      store.update((progress, now) => reviewItem(progress, key, grade, now));
      store.addXp(REVIEW_XP);
      if (grade === 'again') setOrder((current) => [...current, key]);
      setTally((current) =>
        grade === 'again'
          ? { ...current, unknown: current.unknown + 1 }
          : { ...current, known: current.known + 1 },
      );
      setFlipped(false);
      setPosition((current) => current + 1);
    },
    [key, flipped],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!flipped && (event.key === ' ' || event.key === 'Enter')) {
        if (
          event.target instanceof HTMLButtonElement ||
          event.target instanceof HTMLAnchorElement
        ) {
          return;
        }
        event.preventDefault();
        setFlipped(true);
      } else if (flipped && (event.key === '1' || event.key === 'ArrowLeft')) {
        rate('again');
      } else if (flipped && (event.key === '2' || event.key === 'ArrowRight')) {
        rate('good');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [flipped, rate]);

  useEffect(() => {
    if (finished) heading.current?.focus();
  }, [finished]);

  useEffect(() => {
    if (flipped) answer.current?.focus();
    else if (position > 0) showAnswer.current?.focus();
  }, [flipped, position]);

  const title = deck ? `Повторення: ${deck.title}` : 'Повторення';

  if (order.length === 0) {
    return (
      <section className={styles.session}>
        <h1>{title}</h1>
        <p>На сьогодні все повторено 🎉</p>
        {newItemsLeftToday(useProgressStore.getState().progress, new Date()) === 0 && (
          <DailyLimitNote />
        )}
        <ButtonLink variant="primary" to={paths.review()}>
          До практики
        </ButtonLink>
      </section>
    );
  }

  if (finished || !card) {
    const now = new Date();
    const next = nextReviewDay(srs, catalog.keys, now);
    const nextLabel = next && upcomingDayLabels(now, next.offset + 1)[next.offset];
    return (
      <section className={styles.session}>
        <h1 ref={heading} tabIndex={-1}>
          Повторення завершено ✓
        </h1>
        <p className={styles.summaryLine}>
          Знаю {tally.known} · Не знаю {tally.unknown} · +
          {(tally.known + tally.unknown) * REVIEW_XP} XP
        </p>
        {next && (
          <p className={styles.meta}>
            Наступне повторення: {nextLabel}, {plural(next.count, CARD_FORMS)}
          </p>
        )}
        <ButtonLink variant="primary" to={paths.review()}>
          До практики
        </ButtonLink>
      </section>
    );
  }

  const now = new Date();
  const state = srs[card.key];
  return (
    <section className={styles.session}>
      <header className={styles.sessionHeader}>
        <Link to={paths.review()} className={styles.close} aria-label="Завершити повторення">
          <Icon name="close" />
        </Link>
        <ProgressBar value={(position / order.length) * 100} label="Прогрес повторення" />
        <span className={styles.counter}>
          {position + 1}/{order.length}
        </span>
      </header>
      <h1 className={styles.visuallyHidden}>{title}</h1>
      <CardFace
        key={`${card.key}-${String(position)}`}
        card={card}
        flipped={flipped}
        answerRef={answer}
      />
      {flipped ? (
        <div className={styles.grades}>
          <div className={styles.grade}>
            <Button
              variant="danger"
              size="lg"
              block
              onClick={() => {
                rate('again');
              }}
            >
              ✕ Не знаю
            </Button>
            <span className={styles.meta}>
              {intervalLabel(previewInterval(state, 'again', now))}
            </span>
          </div>
          <div className={styles.grade}>
            <Button
              variant="primary"
              size="lg"
              block
              onClick={() => {
                rate('good');
              }}
            >
              ✓ Знаю
            </Button>
            <span className={styles.meta}>
              {intervalLabel(previewInterval(state, 'good', now))}
            </span>
          </div>
        </div>
      ) : (
        <Button
          ref={showAnswer}
          variant="primary"
          size="lg"
          block
          onClick={() => {
            setFlipped(true);
          }}
        >
          Показати відповідь
        </Button>
      )}
      <p className={styles.keys}>
        Клавіші: Пробіл — показати відповідь, 1 або ← — не знаю, 2 або → — знаю
      </p>
    </section>
  );
}

export { ReviewSessionPage as Component };
