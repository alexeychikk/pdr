import { Button } from '../../components/Button/Button';
import { Modal } from '../../components/Modal/Modal';
import { useProgress } from '../../progress/store';
import { achievementById } from './achievements';
import { useCelebrations } from './celebrations';
import styles from './stats.module.css';

/** «Нове досягнення!» dialog for unlocked achievements not celebrated yet; hidden during sessions. */
export function AchievementCelebration({ hidden }: { hidden: boolean }) {
  const pending = useCelebrations((state) => state.pending);
  const dismiss = useCelebrations((state) => state.dismiss);
  const unlocked = useProgress((progress) => progress.achievements);
  const achievements = pending.flatMap((id) =>
    unlocked[id] === undefined ? [] : (achievementById(id) ?? []),
  );
  if (hidden || achievements.length === 0) return null;
  return (
    <Modal
      title={achievements.length === 1 ? 'Нове досягнення!' : 'Нові досягнення!'}
      onClose={dismiss}
      actions={
        <Button variant="primary" onClick={dismiss}>
          Чудово
        </Button>
      }
    >
      <ul className={styles.celebration}>
        {achievements.map((achievement) => (
          <li key={achievement.id}>
            <span className={styles.celebrationBadge} aria-hidden="true">
              {achievement.badge}
            </span>
            <span>
              <strong>{achievement.title}</strong>
              <br />
              <span className={styles.meta}>{achievement.description}</span>
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
