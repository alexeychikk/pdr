import { Link } from 'react-router';
import { paths, refHref } from '../../app/paths';
import { Button, ButtonLink } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { RichText } from '../../components/RichText/RichText';
import { mediaUrl } from '../../content/load';
import { parseRef } from '../../content/schema/refs';
import { useCatalogText } from '../../content/useCatalogText';
import { addToReview } from '../../progress/srs';
import { useProgress, useProgressStore } from '../../progress/store';
import {
  catalogEntries,
  catalogGroups,
  findCatalogEntry,
  type CatalogEntry,
  type CatalogKind,
} from './catalogQuiz';
import { CATALOG_NOUN, catalogTrainerId, MASTERY_LABEL, masteryOf } from './catalogTrainers';
import styles from './trainers.module.css';

function refLabel(ref: CatalogEntry['rules'][number]): string {
  const { kind, id } = parseRef(ref);
  return kind === 'sec' ? `розділ ${id}` : `п. ${id}`;
}

/** Card of one sign or marking: image, official text, related rules and neighbours. */
export function CatalogEntryView({ kind, entry }: { kind: CatalogKind; entry: CatalogEntry }) {
  const noun = CATALOG_NOUN[kind];
  const siblings = catalogEntries(kind).filter((item) => item.group === entry.group);
  const position = siblings.findIndex((item) => item.id === entry.id);
  const previous = siblings[position - 1];
  const next = siblings[position + 1];
  const group = catalogGroups(kind).find((item) => item.id === entry.group);
  const image = mediaUrl(entry.image);
  const text = useCatalogText(entry.ref);
  const mastery = useProgress((progress) => masteryOf(progress, entry));
  const scheduled = useProgress((progress) => progress.srs[entry.ref] !== undefined);
  const related = entry.related
    .map((ref) => {
      const { kind: relatedKind, id } = parseRef(ref);
      return relatedKind === 'sign' || relatedKind === 'mark'
        ? findCatalogEntry(relatedKind, id)
        : undefined;
    })
    .filter((item) => item !== undefined);

  return (
    <article className={styles.page}>
      <p>
        <Link
          to={paths.trainer(catalogTrainerId(kind, 'meaning'), { group: entry.group })}
          className={styles.textLink}
        >
          Тренувати групу «{group?.title}»
        </Link>
        {' · '}
        <Link to={noun.list()} className={styles.textLink}>
          Усі: {noun.title.toLocaleLowerCase('uk')}
        </Link>
      </p>
      <div className={styles.entryHead}>
        {image && (
          <img
            src={image}
            alt={`${noun.one} ${entry.id} «${entry.name}»`}
            className={styles.entryImage}
          />
        )}
        <div>
          <p className={styles.overline}>
            {noun.one} {entry.id}
          </p>
          <h1 className={styles.entryTitle}>{entry.name}</h1>
          <p className={styles.chips}>
            <span className={styles.chip}>{group?.title}</span>
            <span className={styles.chip} data-mastery={mastery}>
              {MASTERY_LABEL[mastery]}
            </span>
          </p>
        </div>
      </div>

      {text?.explanation && (
        <section>
          <h2>Простими словами</h2>
          <RichText text={text.explanation} />
        </section>
      )}
      <section>
        <h2>Офіційний текст</h2>
        {text ? <RichText text={text.description} /> : <p>Завантаження…</p>}
      </section>
      {entry.rules.length > 0 && (
        <section>
          <h2>Пов’язані пункти</h2>
          <p className={styles.chips}>
            {entry.rules.map((ref) => (
              <Link key={ref} to={refHref(ref)} className={styles.chip}>
                {refLabel(ref)}
              </Link>
            ))}
          </p>
        </section>
      )}
      {related.length > 0 && (
        <section>
          <h2>Схожі й пов’язані</h2>
          <ul className={styles.strip}>
            {related.map((item) => {
              const url = mediaUrl(item.image);
              return (
                <li key={item.ref}>
                  <Link to={CATALOG_NOUN[item.kind].detail(item.id)} className={styles.tile}>
                    {url && <img src={url} alt="" className={styles.tileImage} />}
                    <span className={styles.tileCode}>{item.id}</span>
                    <span className={styles.tileName}>{item.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className={styles.actions}>
        {scheduled ? (
          <span className={styles.meta}>
            <Icon name="check" size={16} /> У картках для повторення
          </span>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              useProgressStore
                .getState()
                .update((progress, now) => addToReview(progress, entry.ref, now));
            }}
          >
            Додати в картки
          </Button>
        )}
      </div>
      <nav className={styles.pager} aria-label="Сусідні в групі">
        {previous ? (
          <ButtonLink variant="ghost" to={noun.detail(previous.id)}>
            <Icon name="chevronLeft" size={20} /> {previous.id}
          </ButtonLink>
        ) : (
          <span />
        )}
        {next && (
          <ButtonLink variant="ghost" to={noun.detail(next.id)}>
            {next.id} <Icon name="chevronRight" size={20} />
          </ButtonLink>
        )}
      </nav>
    </article>
  );
}
