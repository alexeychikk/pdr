import { useState } from 'react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { newItemsLeftToday } from '../../progress/srs';
import { useProgress } from '../../progress/store';
import { DailyLimitNote } from './DailyLimitNote';
import { CARD_FORMS, minutesFor, plural, upcomingDayLabels } from './labels';
import { dueForecast, learnedShare, todayQueue } from './queue';
import { reviewIndex } from './reviewIndex';
import styles from './review.module.css';

const TRAINERS: { to: string; title: string; subtitle: string; icon: IconName }[] = [
  {
    to: paths.signs(),
    title: 'Дорожні знаки',
    subtitle: 'Впізнайте знак, знайдіть його серед схожих, визначте групу',
    icon: 'signs',
  },
  {
    to: paths.markings(),
    title: 'Дорожня розмітка',
    subtitle: 'Горизонтальна й вертикальна розмітка',
    icon: 'course',
  },
  {
    to: paths.trainer('traffic-light'),
    title: 'Світлофор',
    subtitle: 'Сигнали, додаткові секції, миготіння',
    icon: 'exam',
  },
  {
    to: paths.trainer('regulator'),
    title: 'Регулювальник',
    subtitle: 'Хто й куди може рухатися',
    icon: 'practice',
  },
  {
    to: paths.mistakes(),
    title: 'Робота над помилками',
    subtitle: 'Питання, на які ви відповіли неправильно',
    icon: 'check',
  },
];

export function PracticePage() {
  const progress = useProgress((value) => value);
  const [now] = useState(() => new Date());
  const queue = todayQueue(reviewIndex, progress, now);
  const total = queue.due.length + queue.fresh.length;
  const forecast = dueForecast(progress.srs, reviewIndex.keys, now);
  const dayLabels = upcomingDayLabels(now, forecast.length);
  const maxForecast = Math.max(1, ...forecast);
  const anyScheduled = Object.keys(progress.srs).length > 0;
  const limitReached = newItemsLeftToday(progress, now) === 0;

  return (
    <section className={styles.page}>
      <h1>Практика</h1>

      <section className={styles.queueCard} aria-labelledby="review-today">
        <h2 id="review-today" className={styles.cardTitle}>
          Повторення на сьогодні
        </h2>
        {total > 0 ? (
          <>
            <p className={styles.bigNumber}>
              {queue.due.length} <span>до повторення</span>
            </p>
            <p className={styles.meta}>
              {queue.fresh.length} нових на сьогодні · ≈ {minutesFor(total)} хв
            </p>
            <ButtonLink variant="primary" size="lg" block to={paths.reviewSession()}>
              Почати повторення
            </ButtonLink>
          </>
        ) : anyScheduled ? (
          <>
            <p>
              На сьогодні все повторено ✓
              {limitReached ? '' : ' Нові картки можна взяти з колоди нижче.'}
            </p>
            {limitReached && <DailyLimitNote />}
          </>
        ) : (
          <>
            <p>Картки з’являться після перших уроків — або оберіть колоду нижче.</p>
            <ButtonLink variant="secondary" to={paths.home()}>
              До курсу
            </ButtonLink>
          </>
        )}
        {anyScheduled && (
          <div className={styles.forecast}>
            <h3 className={styles.overline}>Наступні дні</h3>
            <ol className={styles.forecastBars} aria-label="Прогноз повторень на 7 днів">
              {forecast.map((count, index) => (
                <li
                  key={dayLabels[index]}
                  aria-label={`${dayLabels[index] ?? ''}: ${plural(count, CARD_FORMS)}`}
                >
                  <span
                    className={styles.bar}
                    style={{ height: `${String((count / maxForecast) * 100)}%` }}
                  />
                  <span className={styles.barValue}>{count}</span>
                  <span className={styles.barLabel}>{dayLabels[index]}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section aria-labelledby="review-decks">
        <h2 id="review-decks">Колоди</h2>
        <ul className={styles.decks}>
          {reviewIndex.decks.map((deck) => {
            const learned = learnedShare(progress.srs, deck.keys);
            return (
              <li key={deck.id} className={styles.deck}>
                <Link to={paths.reviewSession(deck.id)} className={styles.deckLink}>
                  <span className={styles.deckTitle}>{deck.title}</span>
                  <span className={styles.meta}>
                    {plural(deck.keys.length, CARD_FORMS)} · {Math.round(learned * 100)}% вивчено
                  </span>
                  <ProgressBar value={learned * 100} label={`Вивчено в колоді «${deck.title}»`} />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="practice-trainers">
        <h2 id="practice-trainers">Тренажери</h2>
        <ul className={styles.trainers}>
          {TRAINERS.map((trainer) => (
            <li key={trainer.to}>
              <Link to={trainer.to} className={styles.trainer}>
                <span className={styles.trainerIcon}>
                  <Icon name={trainer.icon} />
                </span>
                <span className={styles.deckTitle}>{trainer.title}</span>
                <span className={styles.meta}>{trainer.subtitle}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

export { PracticePage as Component };
