import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { paths, refHref } from '../../app/paths';
import { Icon } from '../../components/Icon/Icon';
import { showToast } from '../../components/Toast/toastStore';
import { loadSection, markings, signs } from '../../content/load';
import { parseRichText } from '../../content/richText';
import type { RulePoint } from '../../content/schema';
import { parseRef, REF_PATTERN, type Ref } from '../../content/schema/refs';
import { useProgress, useProgressStore } from '../../progress/store';
import styles from './reader.module.css';

function plainText(source: string): string {
  return parseRichText(source)
    .flat(2)
    .map((token) => token.text)
    .join(' ');
}

function useBookmarkedPoints(refs: readonly string[]) {
  const [points, setPoints] = useState<Record<string, RulePoint>>({});
  const key = refs.join('|');
  useEffect(() => {
    let active = true;
    const sections = new Set(
      refs.filter((ref) => ref.startsWith('p:')).map((ref) => Number(ref.slice(2).split('.')[0])),
    );
    void Promise.all([...sections].map(loadSection)).then((loaded) => {
      if (!active) return;
      const byId: Record<string, RulePoint> = {};
      for (const section of loaded) {
        for (const point of section?.points ?? []) byId[point.id] = point;
      }
      setPoints(byId);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the refs content
  }, [key]);
  return points;
}

function describe(ref: Ref, points: Record<string, RulePoint>) {
  const { kind, id } = parseRef(ref);
  if (kind === 'p') {
    const point = points[id];
    return {
      title: `п. ${id} · Розділ ${id.split('.')[0] ?? ''}`,
      excerpt: point ? plainText(point.text) : '',
    };
  }
  if (kind === 'sign') {
    return { title: `Знак ${id}`, excerpt: signs.signs.find((sign) => sign.id === id)?.name ?? '' };
  }
  if (kind === 'mark') {
    return {
      title: `Розмітка ${id}`,
      excerpt: markings.markings.find((marking) => marking.id === id)?.name ?? '',
    };
  }
  return { title: ref, excerpt: '' };
}

export function BookmarksPage() {
  const bookmarks = useProgress((progress) => progress.bookmarks);
  const toggleBookmark = useProgressStore((state) => state.toggleBookmark);
  const points = useBookmarkedPoints(bookmarks);
  const refs = bookmarks.filter((ref): ref is Ref => REF_PATTERN.test(ref));

  return (
    <section className={styles.indexPage}>
      <h1>Закладки</h1>
      {refs.length === 0 ? (
        <p>
          Закладок поки немає. Натисніть <Icon name="bookmark" size={16} /> біля пункту в{' '}
          <Link to={paths.rules()}>правилах</Link>, щоб зберегти його тут.
        </p>
      ) : (
        <ul className={styles.bookmarks}>
          {refs.map((ref) => {
            const { title, excerpt } = describe(ref, points);
            return (
              <li key={ref} className={styles.bookmark}>
                <Link to={refHref(ref)} className={styles.bookmarkLink}>
                  <span className={styles.bookmarkTitle}>{title}</span>
                  {excerpt && <span className={styles.bookmarkExcerpt}>{excerpt}</span>}
                </Link>
                <button
                  type="button"
                  className={`${styles.pointAction} ${styles.bookmarked}`}
                  aria-label={`Видалити закладку: ${title}`}
                  onClick={() => {
                    toggleBookmark(ref);
                    showToast('Видалено із закладок', {
                      action: {
                        label: 'Скасувати',
                        onAction: () => {
                          toggleBookmark(ref);
                        },
                      },
                    });
                  }}
                >
                  <Icon name="bookmark" size={20} filled />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export { BookmarksPage as Component };
