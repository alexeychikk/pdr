import { useEffect, useRef } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigate,
} from 'react-router';
import { Button } from '../../components/Button/Button';
import { NewTabLinksContext } from '../../components/ContentLink/linkTarget';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { Toaster } from '../../components/Toast/Toaster';
import { useProgressStore } from '../../progress/store';
import { AchievementCelebration } from '../../features/stats/AchievementCelebration';
import { MotivationChips } from '../../features/stats/MotivationChips';
import { PwaStatus } from '../pwa/PwaStatus';
import { paths } from '../paths';
import styles from './AppLayout.module.css';
import { ProgressNotices } from './ProgressNotices';
import { navSection, type NavSection } from './navSection';
import { scrollRestorationKey } from './scrollRestorationKey';

const NAV_ITEMS: { section: NavSection; to: string; label: string; icon: IconName }[] = [
  { section: 'course', to: paths.home(), label: 'Курс', icon: 'course' },
  { section: 'practice', to: paths.review(), label: 'Практика', icon: 'practice' },
  { section: 'rules', to: paths.rules(), label: 'Правила', icon: 'rules' },
  { section: 'signs', to: paths.signs(), label: 'Знаки', icon: 'signs' },
  { section: 'exam', to: paths.exam(), label: 'Іспит', icon: 'exam' },
];

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Moves focus to the screen heading after client-side navigation (not on first load), unless the
 * screen has already focused one of its fields (the search input).
 */
function useRouteFocus(main: React.RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const active = document.activeElement;
    if (isTypingTarget(active) && main.current?.contains(active)) return;
    const heading = main.current?.querySelector('h1');
    const target = heading ?? main.current;
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }, [pathname, main]);
}

const SITE_TITLE = 'ПДР України — вивчаємо з нуля';

/** Names the browser tab after the screen heading (the home screen keeps the site title). */
function useDocumentTitle(main: React.RefObject<HTMLElement | null>) {
  const { pathname } = useLocation();
  useEffect(() => {
    const heading = main.current?.querySelector('h1')?.textContent.trim();
    document.title = heading && pathname !== paths.home() ? `${heading} — ПДР з нуля` : SITE_TITLE;
  }, [pathname, main]);
}

/** Route `handle` of screens a learner should not be taken away from. */
export interface RouteHandle {
  /** Focus mode (lessons, tests, exam): navigation is hidden, content links open in a new tab. */
  focus?: boolean;
  /** Content links open in a new tab, navigation stays (review sessions). */
  newTabLinks?: boolean;
}

function useRouteHandles(): RouteHandle[] {
  return useMatches().map((match) => (match.handle as RouteHandle | undefined) ?? {});
}

/**
 * Tracks achievements and the daily goal. The tracker measures against the course content, so it
 * loads as its own chunk after the first render and keeps the content out of the entry chunk.
 */
function useAchievementTracking(): void {
  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    void import('../../features/stats/achievementTracker').then(({ trackAchievements }) => {
      if (active) stop = trackAchievements();
    });
    return () => {
      active = false;
      stop?.();
    };
  }, []);
}

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const handles = useRouteHandles();
  const focusMode = handles.some((handle) => handle.focus === true);
  const newTabLinks = focusMode || handles.some((handle) => handle.newTabLinks === true);
  const navigate = useNavigate();
  const storageAvailable = useProgressStore((state) => state.storageAvailable);
  const newerVersionStored = useProgressStore((state) => state.newerVersionStored);
  const currentSection = navSection(useLocation().pathname);
  useRouteFocus(mainRef);
  useDocumentTitle(mainRef);
  useAchievementTracking();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || focusMode) return;
      event.preventDefault();
      void navigate(paths.search());
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [navigate, focusMode]);

  return (
    <>
      <a href="#main" className={styles.skipLink}>
        Перейти до вмісту
      </a>
      <div className={`${styles.shell} ${focusMode ? styles.focusMode : ''}`}>
        <nav className={styles.nav} aria-label="Основна навігація">
          <Link to={paths.home()} className={styles.sidebarBrand}>
            ПДР
          </Link>
          <ul className={styles.navList}>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className={styles.navLink}
                  aria-current={item.section === currentSection ? 'page' : undefined}
                >
                  <span className={styles.navIcon}>
                    <Icon name={item.icon} />
                  </span>
                  <span className={styles.navLabel}>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <NavLink to={paths.settings()} className={`${styles.navLink} ${styles.sidebarSettings}`}>
            <span className={styles.navIcon}>
              <Icon name="settings" />
            </span>
            <span className={styles.navLabel}>Налаштування</span>
          </NavLink>
        </nav>
        <div className={styles.column}>
          <header className={styles.topbar}>
            <Link to={paths.home()} className={styles.brand}>
              ПДР
            </Link>
            <div className={styles.topbarActions}>
              <MotivationChips />
              <Link
                to={paths.search()}
                className={styles.iconButton}
                aria-label="Пошук"
                title="Пошук (/)"
              >
                <Icon name="search" />
              </Link>
              <Link
                to={paths.settings()}
                className={`${styles.iconButton} ${styles.topbarSettings}`}
                aria-label="Налаштування"
              >
                <Icon name="settings" />
              </Link>
            </div>
          </header>
          {newerVersionStored && (
            <div className={`${styles.storageBanner} ${styles.reloadBanner}`} role="alert">
              <p className={styles.bannerText}>
                Прогрес збережено новішою версією застосунку в іншій вкладці. Оновіть сторінку, щоб
                продовжити — до того зміни тут не зберігаються.
              </p>
              <Button
                size="sm"
                onClick={() => {
                  window.location.reload();
                }}
              >
                Оновити сторінку
              </Button>
            </div>
          )}
          {!storageAvailable && (
            <p className={styles.storageBanner} role="alert">
              Браузер не дозволяє зберігати прогрес — він зникне після закриття вкладки.
            </p>
          )}
          <PwaStatus />
          <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
            <NewTabLinksContext.Provider value={newTabLinks}>
              <Outlet />
            </NewTabLinksContext.Provider>
          </main>
        </div>
      </div>
      <ProgressNotices />
      <AchievementCelebration hidden={focusMode} />
      <Toaster />
      <ScrollRestoration getKey={scrollRestorationKey} />
    </>
  );
}
