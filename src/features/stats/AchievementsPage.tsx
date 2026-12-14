import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { useProgress } from '../../progress/store';
import { ACHIEVEMENTS } from './achievements';
import { achievementContext } from './achievementContext';
import { levelFor, totalXp, XP_PER_LEVEL } from './level';
import { AchievementBadge } from './StatsParts';
import styles from './stats.module.css';

/** «Досягнення»: total XP with the level, and every badge with its condition and progress. */
export function AchievementsPage() {
  const progress = useProgress((value) => value);
  const xp = totalXp(progress.daily);
  const level = levelFor(xp);
  const unlocked = ACHIEVEMENTS.filter((item) => progress.achievements[item.id]).length;
  return (
    <section className={styles.page}>
      <h1>Досягнення</h1>
      <div className={styles.card}>
        <p className={styles.bigNumber}>{xp} XP</p>
        <p className={styles.meta}>
          Рівень {level.level} · ще {level.toNext} XP до рівня {level.level + 1}
        </p>
        <ProgressBar
          value={(level.intoLevel / XP_PER_LEVEL) * 100}
          label={`Прогрес рівня ${String(level.level)}`}
        />
      </div>
      <p className={styles.meta}>
        Отримано {unlocked} з {ACHIEVEMENTS.length}
      </p>
      <ul className={styles.badgeGrid}>
        {ACHIEVEMENTS.map((achievement) => (
          <li key={achievement.id}>
            <AchievementBadge
              achievement={achievement}
              unlockedAt={progress.achievements[achievement.id]}
              progress={achievement.measure(progress, achievementContext())}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

export { AchievementsPage as Component };
