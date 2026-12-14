import { memo, useMemo } from 'react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { Icon } from '../../components/Icon/Icon';
import { RichText } from '../../components/RichText/RichText';
import { planTermHighlights } from '../../components/RichText/termHighlights';
import { showToast } from '../../components/Toast/toastStore';
import { glossary } from '../../content/glossary';
import { mediaUrl } from '../../content/load';
import type { RulePoint } from '../../content/schema';
import { useProgress, useProgressStore } from '../../progress/store';
import { absoluteUrl, pointAnchorId } from './readerData';
import styles from './reader.module.css';

function PointActions({ pointId }: { pointId: string }) {
  const ref = `p:${pointId}`;
  const bookmarked = useProgress((progress) => progress.bookmarks.includes(ref));
  const toggleBookmark = useProgressStore((state) => state.toggleBookmark);

  const onBookmark = () => {
    toggleBookmark(ref);
    showToast(bookmarked ? 'Видалено із закладок' : 'Додано в закладки', {
      action: {
        label: 'Скасувати',
        onAction: () => {
          toggleBookmark(ref);
        },
      },
    });
  };

  const onCopy = () => {
    const url = absoluteUrl(paths.rulePoint(pointId));
    navigator.clipboard.writeText(url).then(
      () => {
        showToast('Посилання скопійовано');
      },
      () => {
        showToast('Не вдалося скопіювати посилання');
      },
    );
  };

  return (
    <div className={styles.pointActions}>
      <button
        type="button"
        className={`${styles.pointAction} ${bookmarked ? styles.bookmarked : ''}`}
        aria-pressed={bookmarked}
        aria-label={`Закладка на п. ${pointId}`}
        title={bookmarked ? 'Видалити із закладок' : 'Додати в закладки'}
        onClick={onBookmark}
      >
        <Icon name="bookmark" size={20} filled={bookmarked} />
      </button>
      <button
        type="button"
        className={styles.pointAction}
        aria-label={`Копіювати посилання на п. ${pointId}`}
        title="Копіювати посилання"
        onClick={onCopy}
      >
        <Icon name="link" size={20} />
      </button>
    </div>
  );
}

function PointImages({
  images,
  pointId,
}: {
  images: readonly string[] | undefined;
  pointId: string;
}) {
  if (!images?.length) return null;
  return (
    <div className={styles.pointImages}>
      {images.map((image, index) => {
        const url = mediaUrl(image);
        return url ? (
          <img
            key={image}
            src={url}
            alt={`Ілюстрація ${String(index + 1)} до п. ${pointId}`}
            loading="lazy"
            className={styles.pointImage}
          />
        ) : null;
      })}
    </div>
  );
}

function usePointTermHighlights(point: RulePoint) {
  return useMemo(() => {
    const items = point.items ?? [];
    const [text, ...rest] = planTermHighlights([
      point.text,
      ...items.flatMap((item) => [item.text, item.note?.text ?? '']),
      point.tail ?? '',
      point.note?.text ?? '',
    ]);
    return {
      text,
      items: items.map((_, index) => ({ text: rest[index * 2], note: rest[index * 2 + 1] })),
      tail: rest[items.length * 2],
      note: rest[items.length * 2 + 1],
    };
  }, [point]);
}

function PointNote({
  note,
  highlightTerms,
}: {
  note: NonNullable<RulePoint['note']>;
  highlightTerms: ReadonlySet<string> | undefined;
}) {
  return (
    <aside className={styles.note}>
      <p className={styles.noteTitle}>{note.title}</p>
      <RichText text={note.text} highlightTerms={highlightTerms} />
    </aside>
  );
}

/** One rule point with its sub-items, notes, illustrations and actions. */
export const RulePointView = memo(function RulePointView({
  point,
  highlighted,
}: {
  point: RulePoint;
  highlighted: boolean;
}) {
  const terms = usePointTermHighlights(point);
  return (
    <article
      id={pointAnchorId(point.id)}
      className={`${styles.point} ${highlighted ? styles.highlighted : ''}`}
      aria-labelledby={`${pointAnchorId(point.id)}-title`}
    >
      <div className={styles.pointHeader}>
        <h2 id={`${pointAnchorId(point.id)}-title`} className={styles.pointNumber}>
          {point.id}
        </h2>
        <PointActions pointId={point.id} />
      </div>
      <div className={styles.pointBody}>
        <RichText text={point.text} highlightTerms={terms.text} />
        <PointImages images={point.images} pointId={point.id} />
        {point.items && (
          <ul className={styles.items}>
            {point.items.map((item, index) => (
              <li key={item.label}>
                <span className={styles.itemLabel}>{item.label})</span>
                <div>
                  <RichText text={item.text} highlightTerms={terms.items[index]?.text} />
                  <PointImages images={item.images} pointId={point.id} />
                  {item.note && (
                    <PointNote note={item.note} highlightTerms={terms.items[index]?.note} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {point.tail && <RichText text={point.tail} highlightTerms={terms.tail} />}
        {point.note && <PointNote note={point.note} highlightTerms={terms.note} />}
        {point.videos && (
          <ul className={styles.videos}>
            {point.videos.map((video) => (
              <li key={video.youtubeId}>
                <a
                  href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Відео: {video.title}
                </a>
              </li>
            ))}
          </ul>
        )}
        {point.id === '1.10' && <GlossaryInline />}
      </div>
    </article>
  );
});

function GlossaryInline() {
  return (
    <dl className={styles.glossaryInline}>
      {glossary.terms.map((term) => (
        <div key={term.id}>
          <dt>
            <Link to={paths.term(term.id)}>{term.term}</Link>
          </dt>
          <dd>
            <RichText text={term.definition} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
