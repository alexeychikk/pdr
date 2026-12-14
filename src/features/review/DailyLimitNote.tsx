import { Link } from 'react-router';
import { paths } from '../../app/paths';
import styles from './review.module.css';

/** Says why no new cards are offered once today's allowance (`settings.newCardsPerDay`) is used. */
export function DailyLimitNote() {
  return (
    <p className={styles.meta}>
      Ліміт нових карток на сьогодні вичерпано — нові з’являться завтра. Змінити ліміт можна в{' '}
      <Link to={paths.settings()}>налаштуваннях</Link>.
    </p>
  );
}
