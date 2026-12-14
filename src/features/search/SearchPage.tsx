import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLoaderData, useSearchParams } from 'react-router';
import { paths } from '../../app/paths';
import { Icon } from '../../components/Icon/Icon';
import { glossary } from '../../content/glossary';
import {
  course,
  loadAllModuleContent,
  loadCatalogTexts,
  loadAllSections,
  markings,
  mediaUrl,
  signs,
} from '../../content/load';
import {
  createSearchEngine,
  highlight,
  MIN_QUERY_LENGTH,
  search,
  type SearchEngine,
  type SearchHit,
  type SearchKind,
} from './searchIndex';
import { forgetSearch, rememberSearch, useRecentSearches } from './recentSearches';
import styles from './search.module.css';

let enginePromise: Promise<SearchEngine> | undefined;

/** Builds the client-side index on the first search of the session. */
export function loader(): Promise<SearchEngine> {
  enginePromise ??= Promise.all([
    loadAllSections(),
    loadAllModuleContent(),
    loadCatalogTexts(),
  ]).then(([sections, contents, texts]) =>
    createSearchEngine({
      sections,
      contents,
      terms: glossary.terms,
      signs: signs.signs.map((sign) => ({
        ...sign,
        description: texts[`sign:${sign.id}`]?.description ?? '',
      })),
      markings: markings.markings.map((marking) => ({
        ...marking,
        description: texts[`mark:${marking.id}`]?.description ?? '',
      })),
      modules: course.modules,
    }),
  );
  return enginePromise;
}

const GROUPS: { kind: SearchKind; title: string }[] = [
  { kind: 'point', title: 'Пункти правил' },
  { kind: 'catalog', title: 'Знаки й розмітка' },
  { kind: 'term', title: 'Терміни' },
  { kind: 'lesson', title: 'Уроки' },
];

const GROUP_PREVIEW = 5;
const SNIPPET_RADIUS = 60;
const DEBOUNCE_MS = 150;
const SUGGESTIONS = ['обгін', '2.1', 'зупинка', 'пішохідний перехід'];
const NAV_ITEM = 'data-search-nav';
const navItemProps = { [NAV_ITEM]: '' };

function Highlighted({ text, terms, radius }: { text: string; terms: string[]; radius?: number }) {
  return (
    <>
      {highlight(text, terms, radius).map((fragment, index) =>
        fragment.match ? (
          <mark key={index} className={styles.mark}>
            {fragment.text}
          </mark>
        ) : (
          <span key={index}>{fragment.text}</span>
        ),
      )}
    </>
  );
}

function ResultItem({ hit, onOpen }: { hit: SearchHit; onOpen: () => void }) {
  const { document, terms } = hit;
  const image = document.image ? mediaUrl(document.image) : undefined;
  return (
    <li>
      <Link to={document.href} className={styles.result} onClick={onOpen} {...navItemProps}>
        {image && <img src={image} alt="" className={styles.thumb} loading="lazy" />}
        <span className={styles.resultText}>
          <span className={styles.resultTitle}>
            <Highlighted text={document.title} terms={terms} />
            {document.context && <span className={styles.context}> · {document.context}</span>}
          </span>
          {document.kind !== 'catalog' && (
            <span className={styles.snippet}>
              <Highlighted text={document.text} terms={terms} radius={SNIPPET_RADIUS} />
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function ResultGroup({
  title,
  hits,
  onOpen,
}: {
  title: string;
  hits: SearchHit[];
  onOpen: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? hits : hits.slice(0, GROUP_PREVIEW);
  return (
    <section className={styles.group} aria-label={title}>
      <h2 className={styles.groupTitle}>
        {title} <span className={styles.count}>{hits.length}</span>
      </h2>
      <ul className={styles.results}>
        {shown.map((hit) => (
          <ResultItem key={hit.document.id} hit={hit} onOpen={onOpen} />
        ))}
      </ul>
      {hits.length > GROUP_PREVIEW && (
        <button
          type="button"
          className={styles.more}
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          {expanded ? 'Згорнути' : `Показати всі (${String(hits.length)})`}
        </button>
      )}
    </section>
  );
}

function RecentSearches({ onRemoved }: { onRemoved: () => void }) {
  const recent = useRecentSearches();
  if (recent.length === 0) return null;
  return (
    <section className={styles.recent} aria-labelledby="recent-searches-title">
      <h2 id="recent-searches-title" className={styles.groupTitle}>
        Нещодавні пошуки
      </h2>
      <ul className={styles.recentList}>
        {recent.map((item) => (
          <li key={item} className={styles.recentItem}>
            <Link to={paths.search(item)} className={styles.recentLink} {...navItemProps}>
              {item}
            </Link>
            <button
              type="button"
              className={styles.recentRemove}
              aria-label={`Видалити «${item}» з нещодавніх пошуків`}
              onClick={() => {
                forgetSearch(item);
                onRemoved();
              }}
            >
              <Icon name="close" size={20} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Moves focus between the input and the navigable items of the page with ↑ / ↓. */
function moveFocus(
  container: HTMLElement | null,
  input: HTMLInputElement | null,
  from: Element,
  step: 1 | -1,
): boolean {
  const items = [...(container?.querySelectorAll<HTMLElement>(`[${NAV_ITEM}]`) ?? [])];
  if (items.length === 0) return false;
  const index = from === input ? -1 : items.indexOf(from as HTMLElement);
  const next = index + step;
  if (next < 0) input?.focus();
  else items[Math.min(next, items.length - 1)]?.focus();
  return true;
}

export function SearchPage() {
  const engine = useLoaderData<SearchEngine>();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [input, setInput] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const pageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const [syncedQuery, setSyncedQuery] = useState(query);
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setInput(query);
  }

  useEffect(() => {
    if (input === query) return;
    const timer = setTimeout(() => {
      setParams(input ? { q: input } : {}, { replace: true, preventScrollReset: true });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [input, query, setParams]);

  const results = useMemo(() => search(engine, query), [engine, query]);
  const total = GROUPS.reduce((sum, group) => sum + results[group.kind].length, 0);
  const active = query.trim().length >= MIN_QUERY_LENGTH;
  const rememberQuery = () => {
    rememberSearch(query);
  };

  const onArrowKey = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const target = event.target as Element;
    if (step === 0 || (target !== inputRef.current && !target.hasAttribute(NAV_ITEM))) return;
    if (moveFocus(pageRef.current, inputRef.current, target, step)) event.preventDefault();
  };

  return (
    <section ref={pageRef} className={styles.page} onKeyDown={onArrowKey}>
      <h1>Пошук</h1>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setParams(input ? { q: input } : {}, { replace: true });
          if (input.trim().length >= MIN_QUERY_LENGTH) rememberSearch(input);
        }}
      >
        <label htmlFor="search-input" className={styles.label}>
          Пошук у правилах, знаках, термінах і уроках
        </label>
        <input
          ref={inputRef}
          id="search-input"
          type="search"
          className={styles.input}
          value={input}
          autoComplete="off"
          placeholder="Наприклад: обгін, 10.3, 2.1"
          onChange={(event) => {
            setInput(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setInput('');
          }}
        />
      </form>
      {!active && (
        <RecentSearches
          onRemoved={() => {
            inputRef.current?.focus();
          }}
        />
      )}
      {!active && (
        <div className={styles.suggestions}>
          <p className={styles.hint}>Введіть щонайменше 2 символи. Спробуйте:</p>
          <ul className={styles.chips}>
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <Link to={paths.search(suggestion)} className={styles.chip}>
                  {suggestion}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className={styles.hint} role="status">
        {active &&
          (total === 0
            ? `За запитом «${query}» нічого не знайдено. Перевірте написання або шукайте за номером пункту чи знака.`
            : `Знайдено: ${String(total)}`)}
      </p>
      {active &&
        GROUPS.map((group) =>
          results[group.kind].length > 0 ? (
            <ResultGroup
              key={`${group.kind}-${query}`}
              title={group.title}
              hits={results[group.kind]}
              onOpen={rememberQuery}
            />
          ) : null,
        )}
    </section>
  );
}

export { SearchPage as Component };
