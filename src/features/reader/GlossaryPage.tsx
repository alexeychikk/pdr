import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { MediaImage } from '../../components/MediaImage/MediaImage';
import { RichText } from '../../components/RichText/RichText';
import { commonsImage } from '../../content/commonsImages';
import { glossary } from '../../content/glossary';
import styles from './reader.module.css';
import { useAnchorHighlight } from '../../components/AnchorHighlight/useAnchorHighlight';

export function GlossaryPage() {
  const [filter, setFilter] = useState('');
  const highlighted = useAnchorHighlight(true);
  const groups = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase('uk');
    const terms = [...glossary.terms]
      .filter((term) => !needle || term.term.toLocaleLowerCase('uk').includes(needle))
      .sort((a, b) => a.term.localeCompare(b.term, 'uk'));
    const byLetter = new Map<string, typeof terms>();
    for (const term of terms) {
      const letter = term.term.charAt(0).toLocaleUpperCase('uk');
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), term]);
    }
    return [...byLetter.entries()];
  }, [filter]);

  return (
    <section className={styles.indexPage}>
      <h1>Глосарій</h1>
      <p className={styles.meta}>
        Терміни з <Link to={paths.rulePoint('1.10')}>пункту 1.10</Link> Правил.
      </p>
      <label htmlFor="glossary-filter" className={styles.visuallyHidden}>
        Фільтр термінів
      </label>
      <input
        id="glossary-filter"
        type="search"
        className={styles.searchInput}
        placeholder="Знайти термін"
        value={filter}
        onChange={(event) => {
          setFilter(event.target.value);
        }}
      />
      {groups.length === 0 && <p>Термінів за запитом «{filter}» немає.</p>}
      {groups.map(([letter, terms]) => (
        <section key={letter} aria-labelledby={`letter-${letter}`}>
          <h2 id={`letter-${letter}`} className={styles.letter}>
            {letter}
          </h2>
          <dl className={styles.glossaryList}>
            {terms.map((term) => {
              const image = term.image && commonsImage(term.image.commons, term.image.alt);
              return (
                <div
                  key={term.id}
                  id={term.id}
                  className={`${styles.glossaryEntry} ${highlighted === term.id ? styles.highlighted : ''}`}
                >
                  <dt>{term.term}</dt>
                  <dd>
                    <RichText text={term.definition} />
                    {image && (
                      <MediaImage image={image} className={styles.termImage} sizes="20rem" />
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </section>
  );
}

export { GlossaryPage as Component };
