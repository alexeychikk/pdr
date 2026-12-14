import { Link } from 'react-router';
import { ButtonLink } from '../../components/Button/Button';
import type { Achievement, AchievementProgress } from './achievements';
import { percent, weekdayLabel, shortDate } from './labels';
import type { DayActivity, DailyGoal } from './streak';
import { topicTrainingHref } from './topicSources';
import { accuracyLevel, type TopicAccuracy } from './topics';
import styles from './stats.module.css';

const RING_RADIUS = 42;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Today's XP against the daily goal as a ring with the numbers in the centre. */
export function GoalRing({ goal }: { goal: DailyGoal }) {
  return (
    <div
      className={`${styles.ring} ${goal.done ? styles.ringDone : ''}`}
      role="img"
      aria-label={`Щоденна мета: ${String(goal.xp)} з ${String(goal.goal)} XP`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className={styles.ringTrack} cx="50" cy="50" r={RING_RADIUS} />
        <circle
          className={styles.ringFill}
          cx="50"
          cy="50"
          r={RING_RADIUS}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - goal.share)}
        />
      </svg>
      <span className={styles.ringValue}>
        <strong>
          {goal.xp}/{goal.goal}
        </strong>
        <span>XP</span>
      </span>
    </div>
  );
}

/** XP per day as bars, today highlighted; the label lists every value for screen readers. */
export function ActivityBars({
  days,
  label,
  wide = false,
}: {
  days: readonly DayActivity[];
  label: string;
  wide?: boolean;
}) {
  const max = Math.max(1, ...days.map((day) => day.xp));
  const describe = (day: DayActivity) => (wide ? shortDate(day.date) : weekdayLabel(day.date));
  return (
    <figure className={styles.activity}>
      <ol
        className={`${styles.bars} ${wide ? styles.barsWide : ''}`}
        aria-label={`${label}: ${days.map((day) => `${describe(day)} ${String(day.xp)}`).join(', ')}`}
        style={{ gridTemplateColumns: `repeat(${String(days.length)}, 1fr)` }}
      >
        {days.map((day, index) => (
          <li
            key={day.key}
            className={index === days.length - 1 ? styles.today : undefined}
            title={`${shortDate(day.date)}: ${String(day.xp)} XP, відповідей ${String(day.answered)}`}
            aria-hidden="true"
          >
            <span className={styles.bar} style={{ height: `${String((day.xp / max) * 100)}%` }} />
          </li>
        ))}
      </ol>
      {!wide && (
        <div className={styles.barLabels} aria-hidden="true">
          {days.map((day) => (
            <span key={day.key}>{weekdayLabel(day.date)}</span>
          ))}
        </div>
      )}
    </figure>
  );
}

/** Horizontal accuracy meter coloured by band, always with the percentage as text. */
export function AccuracyMeter({ accuracy, label }: { accuracy: number; label: string }) {
  const value = Math.round(accuracy * 100);
  return (
    <span
      className={`${styles.meter} ${styles[accuracyLevel(accuracy)]}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label}
    >
      <span style={{ width: `${String(value)}%` }} />
    </span>
  );
}

/** Weak topics with accuracy and a «Тренувати» action. */
export function WeakTopicList({ topics }: { topics: readonly TopicAccuracy[] }) {
  return (
    <ul className={styles.topicList}>
      {topics.map((topic) => {
        const accuracy = topic.correct / topic.attempts;
        return (
          <li key={`${topic.kind}-${topic.id}`} className={styles.topicRow}>
            <div className={styles.topicText}>
              <span className={styles.topicTitle}>{topic.title}</span>
              <span className={styles.meta}>
                {percent(accuracy)} · {topic.correct} з {topic.attempts}
              </span>
              <AccuracyMeter accuracy={accuracy} label={`Точність: ${topic.title}`} />
            </div>
            <ButtonLink
              variant="secondary"
              size="sm"
              to={topicTrainingHref(topic)}
              aria-label={`Тренувати: ${topic.title}`}
            >
              Тренувати
            </ButtonLink>
          </li>
        );
      })}
    </ul>
  );
}

export function AchievementBadge({
  achievement,
  unlockedAt,
  progress,
  compact = false,
}: {
  achievement: Achievement;
  unlockedAt?: string | undefined;
  progress?: AchievementProgress;
  compact?: boolean;
}) {
  const unlocked = unlockedAt !== undefined;
  return (
    <div className={`${styles.badge} ${unlocked ? styles.unlocked : styles.lockedBadge}`}>
      <span className={styles.badgeIcon} aria-hidden="true">
        {achievement.badge}
      </span>
      <span className={styles.badgeTitle}>{achievement.title}</span>
      {!compact && (
        <span className={styles.meta}>
          {unlocked
            ? `Отримано ${shortDate(new Date(unlockedAt))}`
            : `${achievement.description}${
                progress && progress.target > 1
                  ? ` · ${String(progress.current)}/${String(progress.target)}`
                  : ''
              }`}
        </span>
      )}
      {!unlocked && <span className={styles.visuallyHidden}>Ще не отримано</span>}
    </div>
  );
}

export function SectionLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className={styles.sectionLink}>
      {children} ▸
    </Link>
  );
}
