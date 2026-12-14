import { useState } from 'react';
import { Link, useLoaderData, useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { Icon } from '../../components/Icon/Icon';
import { useProgress } from '../../progress/store';
import { loadSectionSummaries, pointCountLabel } from './readerData';
import styles from './reader.module.css';

export function loader() {
  return loadSectionSummaries();
}

export function RulesIndexPage() {
  const sections = useLoaderData<typeof loader>();
  const readSections = useProgress((progress) => progress.readSections);
  const bookmarkCount = useProgress((progress) => progress.bookmarks.length);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const readCount = sections.filter((section) => readSections[String(section.number)]).length;

  return (
    <section className={styles.indexPage}>
      <h1>Правила дорожнього руху</h1>
      <form
        role="search"
        className={styles.searchForm}
        onSubmit={(event) => {
          event.preventDefault();
          void navigate(paths.search(query.trim()));
        }}
      >
        <label htmlFor="rules-search" className={styles.visuallyHidden}>
          Пошук у правилах, знаках, термінах
        </label>
        <input
          id="rules-search"
          type="search"
          className={styles.searchInput}
          placeholder="Пошук у правилах, знаках, термінах"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button type="submit" className={styles.searchButton} aria-label="Шукати">
          <Icon name="search" />
        </button>
      </form>
      <ul className={styles.chips}>
        <li>
          <Link to={paths.bookmarks()} className={styles.chip}>
            Закладки ({bookmarkCount})
          </Link>
        </li>
        <li>
          <Link to={paths.glossary()} className={styles.chip}>
            Глосарій
          </Link>
        </li>
        <li>
          <Link to={paths.signs()} className={styles.chip}>
            Знаки
          </Link>
        </li>
        <li>
          <Link to={paths.markings()} className={styles.chip}>
            Розмітка
          </Link>
        </li>
      </ul>
      <p className={styles.meta}>
        Прочитано розділів: {readCount} з {sections.length}
      </p>
      <ol className={styles.toc}>
        {sections.map((section) => {
          const read = readSections[String(section.number)] !== undefined;
          return (
            <li key={section.number}>
              <Link to={paths.section(section.number)} className={styles.tocItem}>
                <span className={styles.tocNumber}>{section.number}</span>
                <span className={styles.tocText}>
                  <span className={styles.tocTitle}>{section.title}</span>
                  <span className={styles.meta}>
                    {pointCountLabel(section.pointCount)}
                    {read && ' · прочитано ✓'}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export { RulesIndexPage as Component };
