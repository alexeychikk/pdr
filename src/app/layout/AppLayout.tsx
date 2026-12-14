import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { paths } from '../paths';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: paths.home(), label: 'Курс' },
  { to: paths.rules(), label: 'Правила' },
  { to: paths.signs(), label: 'Знаки' },
  { to: paths.review(), label: 'Повторення' },
  { to: paths.exam(), label: 'Іспит' },
  { to: paths.search(), label: 'Пошук' },
  { to: paths.settings(), label: 'Налаштування' },
];

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to={paths.home()} className={styles.brand}>
          ПДР з нуля
        </Link>
        <nav className={styles.nav} aria-label="Основна навігація">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === paths.home()}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
