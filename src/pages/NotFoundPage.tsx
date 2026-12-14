import { Link } from 'react-router';
import { paths } from '../app/paths';

export function NotFoundPage() {
  return (
    <section>
      <h1>Сторінку не знайдено</h1>
      <p>
        <Link to={paths.home()}>Повернутися до курсу</Link>
      </p>
    </section>
  );
}
