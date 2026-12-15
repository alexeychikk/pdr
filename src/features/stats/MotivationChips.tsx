import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { useProgress } from '../../progress/store';
import { totalXp } from './level';
import { streakLabel } from './labels';
import { currentStreak } from './streak';
import { useToday } from '../../app/useToday';
import styles from './stats.module.css';

/** Top-bar chips: the day streak (→ statistics) and total XP (→ achievements). */
export function MotivationChips() {
  const daily = useProgress((progress) => progress.daily);
  const now = useToday();
  const streak = currentStreak(daily, now);
  const xp = totalXp(daily);
  return (
    <>
      <Link
        to={paths.stats()}
        className={styles.chip}
        aria-label={`Серія: ${streakLabel(streak)}. Статистика`}
      >
        <span aria-hidden="true">🔥</span>
        {streak}
      </Link>
      <Link
        to={paths.achievements()}
        className={`${styles.chip} ${styles.xpChip}`}
        aria-label={`${String(xp)} XP. Досягнення`}
      >
        <span aria-hidden="true">⭐</span>
        {xp}
      </Link>
    </>
  );
}
