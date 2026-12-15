import { paths, refHref } from '../../app/paths';
import { commonsImage } from '../../content/commonsImages';
import { glossary } from '../../content/glossary';
import { markings, mediaUrl, signs } from '../../content/load';
import type { Ref } from '../../content/schema';
import { useCatalogText } from '../../content/useCatalogText';
import { ContentLink } from '../ContentLink/ContentLink';
import { MediaImage } from '../MediaImage/MediaImage';
import { Popover } from '../Popover/Popover';
import { RichText } from './RichText';
import styles from './RichText.module.css';

/** Glossary term in running text: dotted underline, definition in a popover. */
export function GlossaryTermRef({ termId, label }: { termId: string; label: string }) {
  const term = glossary.terms.find((candidate) => candidate.id === termId);
  if (!term) return <>{label}</>;
  const image = term.image && commonsImage(term.image.commons, term.image.alt);
  return (
    <Popover trigger={label} triggerClassName={styles.term} label={`Термін «${term.term}»`}>
      <p className={styles.popoverTitle}>{term.term}</p>
      {image && <MediaImage image={image} className={styles.termImage} sizes="22rem" />}
      <RichText text={term.definition} plainRefs />
      <p className={styles.popoverLinks}>
        <ContentLink to={paths.term(term.id)} className={styles.ref}>
          Глосарій
        </ContentLink>
        {' · '}
        <ContentLink to={refHref(term.ref as Ref)} className={styles.ref}>
          п.&nbsp;1.10 — Терміни
        </ContentLink>
      </p>
    </Popover>
  );
}

function findCatalogEntry(kind: 'sign' | 'mark', id: string) {
  if (kind === 'sign') {
    const sign = signs.signs.find((candidate) => candidate.id === id);
    const group = signs.groups.find((candidate) => candidate.id === sign?.group);
    return sign && { ...sign, groupTitle: group?.title, noun: 'Знак' };
  }
  const marking = markings.markings.find((candidate) => candidate.id === id);
  const group = markings.groups.find((candidate) => candidate.id === marking?.group);
  return marking && { ...marking, groupTitle: group?.title, noun: 'Розмітка' };
}

function CatalogEntryText({ entryRef }: { entryRef: Ref }) {
  const text = useCatalogText(entryRef);
  if (!text) return <p className={styles.cardText}>Завантаження…</p>;
  return (
    <RichText text={text.explanation ?? text.description} plainRefs className={styles.cardText} />
  );
}

/**
 * Sign or marking in running text: a chip with a thumbnail that opens the catalog card.
 * Degrades to the plain label when the catalog does not list the code.
 */
export function CatalogRef({
  kind,
  id,
  label,
}: {
  kind: 'sign' | 'mark';
  id: string;
  label: string;
}) {
  const entry = findCatalogEntry(kind, id);
  if (!entry) return <span className={styles.missingRef}>{label}</span>;
  const image = mediaUrl(entry.image);
  const title = `${entry.noun} ${entry.id} «${entry.name}»`;
  return (
    <Popover
      label={title}
      triggerClassName={styles.catalogChip}
      trigger={
        <>
          {image && <img src={image} alt="" className={styles.chipImage} loading="lazy" />}
          <span>{label}</span>
        </>
      }
    >
      <div className={styles.catalogCard}>
        {image && <img src={image} alt={title} className={styles.cardImage} />}
        <p className={styles.popoverTitle}>
          {entry.id} {entry.name}
        </p>
        {entry.groupTitle && <p className={styles.cardGroup}>{entry.groupTitle}</p>}
        <CatalogEntryText entryRef={`${kind}:${entry.id}`} />
        {entry.rules.length > 0 && (
          <p className={styles.popoverLinks}>
            Пов’язані пункти:{' '}
            {entry.rules.map((ref, index) => (
              <span key={ref}>
                {index > 0 && ', '}
                <ContentLink to={refHref(ref)} className={styles.ref}>
                  п.&nbsp;{ref.slice(ref.indexOf(':') + 1)}
                </ContentLink>
              </span>
            ))}
          </p>
        )}
        <p className={styles.popoverLinks}>
          <ContentLink to={refHref(`${kind}:${entry.id}`)} className={styles.ref}>
            Детальніше
          </ContentLink>
        </p>
      </div>
    </Popover>
  );
}
