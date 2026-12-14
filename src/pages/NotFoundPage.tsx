import { paths } from '../app/paths';
import { ButtonLink } from '../components/Button/Button';
import styles from './pages.module.css';

export function NotFoundPage() {
  return (
    <section className={styles.state}>
      <p className={styles.stateIcon} aria-hidden="true">
        ⛔
      </p>
      <h1>Сторінку не знайдено</h1>
      <p>Можливо, посилання застаріло або в ньому помилка.</p>
      <div className={styles.actions}>
        <ButtonLink variant="primary" to={paths.home()}>
          На головну
        </ButtonLink>
      </div>
    </section>
  );
}
