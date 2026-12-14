import { Link } from 'react-router';
import { paths, refHref } from '../../app/paths';
import { parseRef, type Ref } from '../../content/schema/refs';
import styles from './trainers.module.css';

export function RuleLinks({ refs }: { refs: readonly Ref[] }) {
  if (refs.length === 0) return null;
  return (
    <p className={styles.chips}>
      {refs.map((ref) => {
        const { kind, id } = parseRef(ref);
        return (
          <Link key={ref} to={refHref(ref)} className={styles.chip}>
            {kind === 'sec' ? `розділ ${id}` : `п. ${id}`}
          </Link>
        );
      })}
    </p>
  );
}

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
