import { isRouteErrorResponse, useRouteError } from 'react-router';
import { paths } from '../app/paths';
import { Button, ButtonLink } from '../components/Button/Button';
import { NotFoundPage } from './NotFoundPage';
import styles from './pages.module.css';

/** Error state of a route whose data or code chunk failed to load. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  return (
    <section className={styles.state}>
      <p className={styles.stateIcon} aria-hidden="true">
        ⚠
      </p>
      <h1>Не вдалося завантажити сторінку</h1>
      <p>
        {offline
          ? 'Немає з’єднання, а цей вміст ще не збережено офлайн.'
          : 'Сталася помилка під час завантаження. Спробуйте ще раз.'}
      </p>
      <div className={styles.actions}>
        <Button
          variant="primary"
          onClick={() => {
            window.location.reload();
          }}
        >
          Спробувати ще
        </Button>
        <ButtonLink variant="ghost" to={paths.home()}>
          На головну
        </ButtonLink>
      </div>
    </section>
  );
}

export function PageLoading() {
  return (
    <p className={styles.loading} role="status">
      Завантаження…
    </p>
  );
}
