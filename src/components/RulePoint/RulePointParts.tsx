import { mediaUrl } from '../../content/load';
import type { RulePoint } from '../../content/schema';
import { RichText } from '../RichText/RichText';
import styles from './RulePointParts.module.css';

/** «Примітка» / «Примітки» of a rule point or sub-item, titled as in the official text. */
export function RuleNote({
  note,
  highlightTerms,
  plainRefs,
}: {
  note: NonNullable<RulePoint['note']>;
  highlightTerms?: ReadonlySet<string> | undefined;
  plainRefs?: boolean;
}) {
  return (
    <aside className={styles.note}>
      <p className={styles.noteTitle}>{note.title}</p>
      <RichText text={note.text} highlightTerms={highlightTerms} plainRefs={plainRefs} />
    </aside>
  );
}

/** Illustrations of a rule point or sub-item. */
export function RuleImages({
  images,
  pointId,
}: {
  images: readonly string[] | undefined;
  pointId: string;
}) {
  if (!images?.length) return null;
  return (
    <div className={styles.images}>
      {images.map((image, index) => {
        const url = mediaUrl(image);
        return url ? (
          <img
            key={image}
            src={url}
            alt={`Ілюстрація ${String(index + 1)} до п. ${pointId}`}
            loading="lazy"
            className={styles.image}
          />
        ) : null;
      })}
    </div>
  );
}
