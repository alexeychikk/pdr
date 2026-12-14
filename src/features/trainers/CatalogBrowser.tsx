import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { paths } from '../../app/paths';
import { mediaUrl } from '../../content/load';
import { useProgress } from '../../progress/store';
import { catalogEntries, catalogGroups, type CatalogKind } from './catalogQuiz';
import {
  CATALOG_NOUN,
  CATALOG_QUIZ_MODES,
  catalogTrainerId,
  MASTERY_LABEL,
  masteryOf,
} from './catalogTrainers';
import { accuracy } from './trainerUpdates';
import styles from './trainers.module.css';

const ALL = 'all';

function normalise(text: string): string {
  return text.toLocaleLowerCase('uk').replace(/[’'ʼ]/g, "'");
}

/** Signs or markings trainer: quiz modes, group tabs, search, mastery and accuracy per group. */
export function CatalogBrowser({ kind }: { kind: CatalogKind }) {
  const entries = useMemo(() => catalogEntries(kind), [kind]);
  const groups = useMemo(() => catalogGroups(kind), [kind]);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('group') ?? ALL;
  const group = groups.some((item) => item.id === requested) ? requested : ALL;
  const [query, setQuery] = useState('');
  const srs = useProgress((progress) => progress.srs);
  const questions = useProgress((progress) => progress.questions);
  const noun = CATALOG_NOUN[kind];
  const needle = normalise(query.trim());
  const visible = entries.filter(
    (entry) =>
      (group === ALL || entry.group === group) &&
      (needle === '' || entry.id.startsWith(needle) || normalise(entry.name).includes(needle)),
  );
  const quizGroup = group === ALL ? undefined : group;

  return (
    <section className={styles.page}>
      <h1>{noun.title}</h1>

      <ul className={styles.modes} aria-label="Режими вікторини">
        {CATALOG_QUIZ_MODES.map((mode) => (
          <li key={mode.mode}>
            <Link
              to={paths.trainer(catalogTrainerId(kind, mode.mode), { group: quizGroup })}
              className={styles.modeCard}
            >
              <span className={styles.modeTitle}>Вікторина: {mode.title}</span>
              <span className={styles.meta}>
                {mode.subtitle} ·{' '}
                {quizGroup ? groups.find((item) => item.id === quizGroup)?.title : 'усі групи'}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.tabs} role="group" aria-label="Група">
        {[{ id: ALL, title: 'Усі' }, ...groups].map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.tab}
            aria-pressed={group === item.id}
            onClick={() => {
              setSearchParams(item.id === ALL ? {} : { group: item.id }, { replace: true });
            }}
          >
            {kind === 'sign' && item.id !== ALL ? `${item.id} ` : ''}
            {item.title}
          </button>
        ))}
      </div>

      <label className={styles.searchLabel}>
        <span className={styles.visuallyHidden}>Пошук за номером або назвою</span>
        <input
          type="search"
          className={styles.search}
          placeholder="Номер або назва"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>

      <ul className={styles.grid} aria-label={noun.title}>
        {visible.map((entry) => {
          const mastery = masteryOf({ srs, questions }, entry);
          const image = mediaUrl(entry.image);
          return (
            <li key={entry.id}>
              <Link to={noun.detail(entry.id)} className={styles.tile}>
                <span className={styles.dot} data-mastery={mastery} />
                {image && <img src={image} alt="" className={styles.tileImage} loading="lazy" />}
                <span className={styles.tileCode}>{entry.id}</span>
                <span className={styles.tileName}>{entry.name}</span>
                <span className={styles.visuallyHidden}>({MASTERY_LABEL[mastery]})</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && <p>Нічого не знайдено.</p>}

      <section aria-labelledby="accuracy-by-group">
        <h2 id="accuracy-by-group">Точність по групах</h2>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Група</th>
              <th scope="col">Відповідей</th>
              <th scope="col">Точність</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((item) => {
              const refs = entries
                .filter((entry) => entry.group === item.id)
                .map((entry) => entry.ref);
              const stats = accuracy(questions, refs);
              return (
                <tr key={item.id}>
                  <th scope="row">{item.title}</th>
                  <td>{stats.attempts}</td>
                  <td>
                    {stats.attempts > 0
                      ? `${String(Math.round((stats.correct / stats.attempts) * 100))}%`
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </section>
  );
}
