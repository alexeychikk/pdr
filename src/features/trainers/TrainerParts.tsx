import { Link } from 'react-router';
import { paths } from '../../app/paths';
import styles from './trainers.module.css';

/** «Дослідити» / «Перевірити себе» switch of the signal trainers (`?mode=quiz`). */
export function ModeSwitch({ quiz, trainer }: { quiz: boolean; trainer: string }) {
  return (
    <nav className={styles.tabs} aria-label="Режим тренажера">
      <Link
        to={paths.trainer(trainer)}
        className={styles.tab}
        aria-current={quiz ? undefined : 'page'}
      >
        Дослідити
      </Link>
      <Link
        to={paths.trainer(trainer, { mode: 'quiz' })}
        className={styles.tab}
        aria-current={quiz ? 'page' : undefined}
      >
        Перевірити себе
      </Link>
    </nav>
  );
}
