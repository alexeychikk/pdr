import MiniSearch from 'minisearch';
import { paths } from '../../app/paths';
import { parseRichText } from '../../content/richText';
import type {
  GlossaryTerm,
  Marking,
  ModuleContent,
  CourseModule,
  RulesSection,
  Sign,
} from '../../content/schema';

export type SearchKind = 'point' | 'catalog' | 'term' | 'lesson';

export interface SearchDocument {
  id: string;
  kind: SearchKind;
  /** Number of a point, sign or marking (`10.3`, `2.1`), for exact-number queries. */
  code?: string;
  title: string;
  text: string;
  href: string;
  image?: string;
  context?: string;
}

export interface SearchSources {
  sections: readonly RulesSection[];
  terms: readonly GlossaryTerm[];
  signs: readonly Sign[];
  markings: readonly Marking[];
  modules: readonly CourseModule[];
  contents: readonly ModuleContent[];
}

const APOSTROPHES = /['’ʼ`]/g;
const WORD = /[\p{L}\p{N}'’ʼ`]+/gu;

/** Lower-cases and drops apostrophes so `з’їзд`, `з'їзд` and `зїзд` match. */
export function normalizeWord(word: string): string {
  return word.toLocaleLowerCase('uk').replace(APOSTROPHES, '');
}

export function tokenize(text: string): string[] {
  return [...text.matchAll(WORD)].map((match) => normalizeWord(match[0])).filter(Boolean);
}

/** Plain text of rich text (refs keep their label). */
export function toPlainText(source: string): string {
  return parseRichText(source)
    .map((lines) => lines.map((tokens) => tokens.map((token) => token.text).join('')).join(' '))
    .join(' ');
}

export function buildDocuments(sources: SearchSources): SearchDocument[] {
  const documents: SearchDocument[] = [];
  for (const section of sources.sections) {
    for (const point of section.points) {
      const parts = [
        point.text,
        ...(point.items ?? []).flatMap((item) => [
          `${item.label}) ${item.text}`,
          item.note?.text ?? '',
        ]),
        point.tail ?? '',
        point.note?.text ?? '',
      ];
      documents.push({
        id: `p:${point.id}`,
        kind: 'point',
        code: point.id,
        title: `п. ${point.id}`,
        text: toPlainText(parts.filter(Boolean).join('\n\n')),
        href: paths.rulePoint(point.id),
        context: `${String(section.number)}. ${section.title}`,
      });
    }
  }
  for (const sign of sources.signs) {
    documents.push({
      id: `sign:${sign.id}`,
      kind: 'catalog',
      code: sign.id,
      title: `Знак ${sign.id} «${sign.name}»`,
      text: toPlainText(sign.description),
      href: paths.sign(sign.id),
      image: sign.image,
    });
  }
  for (const marking of sources.markings) {
    documents.push({
      id: `mark:${marking.id}`,
      kind: 'catalog',
      code: marking.id,
      title: `Розмітка ${marking.id} «${marking.name}»`,
      text: toPlainText(marking.description),
      href: paths.marking(marking.id),
      image: marking.image,
    });
  }
  for (const term of sources.terms) {
    documents.push({
      id: `term:${term.id}`,
      kind: 'term',
      title: term.term,
      text: toPlainText(term.definition),
      href: paths.term(term.id),
    });
  }
  for (const content of sources.contents) {
    const module = sources.modules.find((candidate) => candidate.id === content.module);
    for (const lesson of content.lessons) {
      documents.push({
        id: `lesson:${lesson.id}`,
        kind: 'lesson',
        title: lesson.title,
        text: lesson.steps.map((step) => ('text' in step ? toPlainText(step.text) : '')).join(' '),
        href: paths.lesson(content.module, lesson.id),
        context: module?.title ?? content.module,
      });
    }
  }
  return documents;
}

export interface SearchEngine {
  documents: ReadonlyMap<string, SearchDocument>;
  index: MiniSearch<SearchDocument>;
}

export function createSearchEngine(sources: SearchSources): SearchEngine {
  const list = buildDocuments(sources);
  const index = new MiniSearch<SearchDocument>({
    fields: ['title', 'text'],
    storeFields: [],
    tokenize,
    processTerm: (term) => normalizeWord(term) || null,
    searchOptions: { prefix: true, fuzzy: 0.2, combineWith: 'AND', boost: { title: 3 } },
  });
  index.addAll(list);
  return { documents: new Map(list.map((document) => [document.id, document])), index };
}

export interface SearchHit {
  document: SearchDocument;
  /** Normalised indexed words that matched the query, for highlighting. */
  terms: string[];
}

export type SearchResults = Record<SearchKind, SearchHit[]>;

const CODE_QUERY = /^\d+(\.\d+)+$/;
export const MIN_QUERY_LENGTH = 2;

export function search(engine: SearchEngine, rawQuery: string): SearchResults {
  const results: SearchResults = { point: [], catalog: [], term: [], lesson: [] };
  const query = rawQuery.trim();
  if (query.length < MIN_QUERY_LENGTH) return results;

  const seen = new Set<string>();
  if (CODE_QUERY.test(query)) {
    for (const document of engine.documents.values()) {
      if (document.code === query) {
        results[document.kind].push({ document, terms: [] });
        seen.add(document.id);
      }
    }
  }
  for (const result of engine.index.search(query)) {
    const id = String(result.id);
    const document = engine.documents.get(id);
    if (!document || seen.has(id)) continue;
    seen.add(id);
    results[document.kind].push({ document, terms: result.terms });
  }
  return results;
}

export interface Fragment {
  text: string;
  match: boolean;
}

/**
 * Splits text into fragments marking words that start with a matched term; with `radius` the
 * text is cut to ±radius characters around the first match.
 */
export function highlight(text: string, terms: readonly string[], radius?: number): Fragment[] {
  const matches: [number, number][] = [];
  if (terms.length > 0) {
    for (const match of text.matchAll(WORD)) {
      const word = normalizeWord(match[0]);
      if (terms.some((term) => word.startsWith(term))) {
        matches.push([match.index, match.index + match[0].length]);
      }
    }
  }
  let start = 0;
  let end = text.length;
  if (radius !== undefined) {
    const first = matches[0]?.[0] ?? 0;
    start = Math.max(0, first - radius);
    end = Math.min(text.length, (matches[0]?.[1] ?? 0) + radius * 2);
    if (start > 0) start = text.indexOf(' ', start) + 1 || start;
    if (end < text.length)
      end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end;
  }
  const fragments: Fragment[] = [];
  let cursor = start;
  for (const [from, to] of matches) {
    if (to <= start || from >= end) continue;
    if (from > cursor) fragments.push({ text: text.slice(cursor, from), match: false });
    fragments.push({ text: text.slice(Math.max(from, cursor), Math.min(to, end)), match: true });
    cursor = Math.min(to, end);
  }
  if (cursor < end) fragments.push({ text: text.slice(cursor, end), match: false });
  if (start > 0) fragments.unshift({ text: '… ', match: false });
  if (end < text.length) fragments.push({ text: ' …', match: false });
  return fragments;
}
