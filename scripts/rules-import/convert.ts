/**
 * Pure conversion of the pdr.infotech.gov.ua rules snapshot into the content format
 * (`rules/NN.json`, `glossary.json`). No I/O: `scripts/import-rules.ts` fetches and writes.
 */

import { IMAGE_TEXTS } from './image-texts';
import { SOURCE_FIXES, type SourceFix } from './source-fixes';

export interface SnapshotPoint {
  number: string;
  /** Raw Ukrainian text as served by the source, with its `{label|CODE|image}` markup. */
  content: string;
}

export interface SnapshotSection {
  number: number;
  title: string;
  points: SnapshotPoint[];
}

export interface Snapshot {
  sourceUrl: string;
  /** ISO date (YYYY-MM-DD) the snapshot was taken. */
  retrievedAt: string;
  sections: SnapshotSection[];
  /** Titles of the YouTube videos embedded in the source, by video id. */
  videoTitles: Record<string, string>;
}

export interface Video {
  youtubeId: string;
  title: string;
}

export interface Note {
  title: NoteTitle;
  text: string;
}

export type NoteTitle = 'Примітка' | 'Примітки';

export interface PointItem {
  label: string;
  text: string;
  images?: string[];
  note?: Note;
}

export interface Point {
  id: string;
  text: string;
  items?: PointItem[];
  tail?: string;
  note?: Note;
  images?: string[];
  videos?: Video[];
}

export interface Section {
  number: number;
  title: string;
  kind: 'rules' | 'signs' | 'markings';
  sourceUrl: string;
  retrievedAt: string;
  points: Point[];
}

export interface GlossaryTerm {
  id: string;
  term: string;
  forms: string[];
  definition: string;
  ref: string;
}

/** An image of the source to store under `media/` at `path`. */
export interface ImageDownload {
  url: string;
  path: string;
}

export interface ConversionResult {
  sections: Section[];
  terms: GlossaryTerm[];
  images: ImageDownload[];
  /** Markup the converter could not map; each entry is reported by the import script. */
  problems: string[];
}

export const SIGNS_SECTION = 33;
export const MARKINGS_SECTION = 34;
export const GLOSSARY_POINT = '1.10';

const SECTION_KINDS: Record<number, Section['kind']> = {
  [SIGNS_SECTION]: 'signs',
  [MARKINGS_SECTION]: 'markings',
};

export function sectionUrl(number: number): string {
  return `https://pdr.infotech.gov.ua/theory/rules/${number}`;
}

/** Context shared by all points: what refs may point at. */
interface Targets {
  points: Set<string>;
  signs: Set<string>;
  markings: Set<string>;
}

const MARKUP_TOKEN = /\{([^{}|]*)\|([^{}|]*)(?:\|[^{}]*)?\}/g;
const CODE = String.raw`\d+(?:\.\d+)+`;
const LEADING_CODE = new RegExp(`^(${CODE})`);

/** Sign and marking codes the official text of sections 33 and 34 defines. */
export function officialCodes(snapshot: Snapshot): { signs: Set<string>; markings: Set<string> } {
  const collect = (sectionNumber: number, prefix: string) => {
    const codes = new Set<string>();
    const section = snapshot.sections.find((entry) => entry.number === sectionNumber);
    for (const point of section?.points ?? []) {
      for (const [, label = '', code = ''] of point.content.matchAll(MARKUP_TOKEN)) {
        const resolved = catalogCode(label, code, prefix);
        if (resolved) codes.add(resolved);
      }
    }
    return codes;
  };
  return { signs: collect(SIGNS_SECTION, 'RSS_'), markings: collect(MARKINGS_SECTION, 'RMM_') };
}

/** Code of a `RSS_`/`RMM_` token; the label wins because some source ids are mistyped. */
function catalogCode(label: string, code: string, prefix: string): string | undefined {
  if (!code.startsWith(prefix)) return undefined;
  const fromLabel = LEADING_CODE.exec(label.trim())?.[1];
  const fromCode = new RegExp(`^${CODE}$`).test(code.slice(prefix.length))
    ? code.slice(prefix.length)
    : undefined;
  return fromLabel ?? fromCode;
}

export function convertSnapshot(
  source: Snapshot,
  fixes: readonly SourceFix[] = SOURCE_FIXES,
): ConversionResult {
  const snapshot = applySourceFixes(source, fixes);
  const codes = officialCodes(snapshot);
  const targets: Targets = {
    points: new Set(snapshot.sections.flatMap((s) => s.points.map((p) => p.number))),
    ...codes,
  };
  const result: ConversionResult = {
    sections: [],
    terms: [],
    images: [],
    problems: [],
  };

  for (const source of snapshot.sections) {
    const points = source.points.map((point) => {
      const lines = convertLines(point.content, point.number, targets, result.problems);
      if (point.number === GLOSSARY_POINT) {
        const [intro, ...termLines] = lines;
        result.terms = parseGlossary(termLines, result.problems);
        return { id: point.number, text: intro && 'text' in intro ? intro.text : '' };
      }
      return structurePoint(point.number, lines, result, snapshot.videoTitles);
    });
    result.sections.push({
      number: source.number,
      title: typography(source.title),
      kind: SECTION_KINDS[source.number] ?? 'rules',
      sourceUrl: sectionUrl(source.number),
      retrievedAt: snapshot.retrievedAt,
      points,
    });
  }
  return result;
}

/** The snapshot with the source errors of `fixes` corrected. */
export function applySourceFixes(snapshot: Snapshot, fixes: readonly SourceFix[]): Snapshot {
  const fixPoint = (point: SnapshotPoint): SnapshotPoint => {
    const content = fixes
      .filter((fix) => fix.point === point.number)
      .reduce((text, fix) => text.replaceAll(fix.find, fix.replace), point.content);
    return content === point.content ? point : { ...point, content };
  };
  return {
    ...snapshot,
    sections: snapshot.sections.map((section) => ({
      ...section,
      points: section.points.map(fixPoint),
    })),
  };
}

/** Source fixes whose text the source no longer has: it may have been corrected or reworded. */
export function unusedSourceFixes(
  snapshot: Snapshot,
  fixes: readonly SourceFix[] = SOURCE_FIXES,
): string[] {
  const contents = new Map(
    snapshot.sections.flatMap((section) => section.points.map((p) => [p.number, p.content])),
  );
  return fixes
    .filter((fix) => !contents.get(fix.point)?.includes(fix.find))
    .map((fix) => `${fix.point}: виправлення джерела не застосовано, немає «${fix.find}»`);
}

/** Transcriptions whose image the source no longer shows: the table may have changed. */
export function unusedImageTexts(snapshot: Snapshot): string[] {
  const contents = snapshot.sections.flatMap((section) => section.points.map((p) => p.content));
  return Object.keys(IMAGE_TEXTS)
    .filter((url) => !contents.some((content) => content.includes(`(${url})`)))
    .map((url) => `транскрипції зображення ${url} немає в джерелі`);
}

type Line =
  | { type: 'text'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'item'; label: string; text: string }
  | { type: 'note'; title: NoteTitle; text: string }
  | { type: 'image'; url: string }
  | { type: 'imageText'; lines: TextLine[] }
  | { type: 'video'; youtubeId: string };

const ITEM_LINE = /^([а-щьюяґєії])\)\s*(.*)$/u;
const NOTE_LINE = /^\*\*(Примітк[аи])\.?\*\*\.?\s*(.*)$/u;
const IMAGE_LINE = /^!\[[^\]]*\]\((https?:[^)\s]+)\)$/;
const VIDEO_LINE = /^#\(https:\/\/www\.youtube\.com\/embed\/([\w-]{11})[^)]*\)$/;
const BULLET_LINE = /^[-–—•]\s+(.*)$/;
const NOISE_LINE = /^[\s.,;:]*$/;
/** «Детальніше про {…}» — a link to the site's catalog page, not rules text. */
const SITE_NAVIGATION_LINE = /^Детальніше про \{[^{}]*\}[\s.]*$/u;

/** Splits raw point content into typed lines with inline markup converted to rich text. */
function convertLines(raw: string, pointId: string, targets: Targets, problems: string[]): Line[] {
  const lines: Line[] = [];
  for (const rawLine of raw.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.replace(/[\t\u00a0]/g, ' ').trim();
    if (NOISE_LINE.test(line) || SITE_NAVIGATION_LINE.test(line)) continue;
    const image = IMAGE_LINE.exec(line);
    const video = VIDEO_LINE.exec(line);
    if (image?.[1]) {
      const transcription = IMAGE_TEXTS[image[1]];
      lines.push(
        transcription
          ? { type: 'imageText', lines: transcription.map(imageTextLine) }
          : { type: 'image', url: image[1] },
      );
      continue;
    }
    if (video?.[1]) {
      lines.push({ type: 'video', youtubeId: video[1] });
      continue;
    }
    const text = convertInline(line, pointId, targets, problems);
    const item = ITEM_LINE.exec(text);
    const note = NOTE_LINE.exec(text);
    const bullet = BULLET_LINE.exec(text);
    if (item?.[1] !== undefined) lines.push({ type: 'item', label: item[1], text: item[2] ?? '' });
    else if (note) {
      lines.push({
        type: 'note',
        title: note[1] === 'Примітки' ? 'Примітки' : 'Примітка',
        text: note[2] ?? '',
      });
    } else if (bullet?.[1] !== undefined) lines.push({ type: 'bullet', text: `– ${bullet[1]}` });
    else lines.push({ type: 'text', text });
  }
  return lines;
}

function imageTextLine(text: string): TextLine {
  return { type: BULLET_LINE.test(text) ? 'bullet' : 'text', text };
}

/** Joins lines into rich text: bullets stay on their own line, everything else is a paragraph. */
function joinLines(lines: { type: string; text: string }[]): string {
  return lines
    .filter((line) => line.text.length > 0)
    .map((line, index) => (index === 0 ? '' : line.type === 'bullet' ? '\n' : '\n\n') + line.text)
    .join('');
}

type TextLine = Extract<Line, { type: 'text' | 'bullet' | 'item' | 'note' }>;

interface NoteDraft {
  title: NoteTitle;
  lines: TextLine[];
}

interface ItemDraft {
  label: string;
  lines: TextLine[];
  images: string[];
  note?: NoteDraft;
}

/**
 * Lead paragraphs become `text`; `а)`, `б)` … lines start sub-items (with the paragraphs and images
 * up to the next sub-item); paragraphs after the last sub-item become `tail`. A «Примітка» heading
 * starts a note that runs until the next sub-item: between sub-items it is the note of the sub-item
 * it follows, otherwise the `note` of the point.
 */
function structurePoint(
  id: string,
  lines: Line[],
  result: ConversionResult,
  videoTitles: Record<string, string>,
): Point {
  const lead: TextLine[] = [];
  const items: ItemDraft[] = [];
  let pointNote: NoteDraft | undefined;
  let openNote: NoteDraft | undefined;
  const pointImages: string[] = [];
  const videos: Video[] = [];
  const lastItemIndex = lines.findLastIndex((line) => line.type === 'item');
  const tail: TextLine[] = [];
  let imageCount = 0;

  const imagePath = (url: string) => {
    const extension = /\.(png|jpe?g|webp|svg)$/i.exec(url)?.[1]?.toLowerCase() ?? 'png';
    imageCount += 1;
    const path = `illustrations/rule-${id.replaceAll('.', '-')}-${String(imageCount)}.${extension}`;
    result.images.push({ url, path });
    return path;
  };

  lines.forEach((line, index) => {
    const currentItem = items.at(-1);
    const belongsToItem = currentItem && !openNote && (index < lastItemIndex || tail.length === 0);
    if (line.type === 'item') {
      openNote = undefined;
      items.push({ label: line.label, lines: [{ type: 'text', text: line.text }], images: [] });
      return;
    }
    if (line.type === 'video') {
      const title = videoTitles[line.youtubeId];
      if (!title) result.problems.push(`${id}: немає назви відео ${line.youtubeId}`);
      videos.push({ youtubeId: line.youtubeId, title: typography(title ?? 'Відео') });
      return;
    }
    if (line.type === 'image') {
      (belongsToItem ? currentItem.images : pointImages).push(imagePath(line.url));
      return;
    }
    if (line.type === 'imageText') {
      const target = belongsToItem
        ? currentItem.lines
        : openNote
          ? openNote.lines
          : !currentItem
            ? lead
            : tail;
      target.push(...line.lines);
      return;
    }
    if (line.type === 'note') {
      const note: NoteDraft = { title: line.title, lines: [] };
      openNote =
        currentItem && index < lastItemIndex ? (currentItem.note ??= note) : (pointNote ??= note);
      if (line.text) openNote.lines.push({ type: 'text', text: line.text });
      return;
    }
    if (openNote) openNote.lines.push(line);
    else if (!currentItem) lead.push(line);
    else if (index > lastItemIndex) tail.push(line);
    else currentItem.lines.push(line);
  });

  if (lead.length === 0 && items.length > 0) {
    result.problems.push(`${id}: пункт починається з підпункту, текст пункту порожній`);
  }

  const text = joinLines(lead) || (videos.length && !items.length ? VIDEO_ONLY_TEXT : '');
  const point: Point = { id, text };
  if (items.length) {
    point.items = items.map((item) => {
      const note = item.note && finishNote(item.note);
      return {
        label: item.label,
        text: joinLines(item.lines),
        ...(item.images.length ? { images: item.images } : {}),
        ...(note ? { note } : {}),
      };
    });
  }
  if (tail.length) point.tail = joinLines(tail);
  const note = pointNote && finishNote(pointNote);
  if (note) point.note = note;
  if (pointImages.length) point.images = pointImages;
  if (videos.length) point.videos = videos;
  return point;
}

function finishNote(note: NoteDraft): Note | undefined {
  const text = joinLines(note.lines);
  return text ? { title: note.title, text } : undefined;
}

/** Text of a point the source publishes only as videos (section 35 «Медицина»). */
export const VIDEO_ONLY_TEXT = 'Відеоуроки з надання першої допомоги.';

const GLOSSARY_TERM_LINE = /^\*\*([^*]+)\*\*\s*[—–-]?\s*(.*)$/u;

function parseGlossary(lines: Line[], problems: string[]): GlossaryTerm[] {
  const entries: { term: string; lines: TextLine[] }[] = [];
  for (const line of lines) {
    if (!('text' in line)) {
      problems.push(`${GLOSSARY_POINT}: у глосарії пропущено ${line.type}`);
      continue;
    }
    const match = line.type === 'text' ? GLOSSARY_TERM_LINE.exec(line.text) : null;
    if (match?.[1] && match[2]) {
      entries.push({ term: match[1].trim(), lines: [{ type: 'text', text: match[2] }] });
    } else if (entries.length) {
      entries.at(-1)?.lines.push(line);
    } else problems.push(`${GLOSSARY_POINT}: рядок поза терміном: ${line.text}`);
  }

  const seen = new Set<string>();
  return entries.map(({ term, lines: definitionLines }) => {
    let id = slugify(termHead(term));
    if (seen.has(id)) id = slugify(term);
    if (seen.has(id)) problems.push(`${GLOSSARY_POINT}: повторюваний id терміна ${id}`);
    seen.add(id);
    return {
      id,
      term,
      forms: termForms(term),
      definition: capitalize(joinLines(definitionLines)),
      ref: `p:${GLOSSARY_POINT}`,
    };
  });
}

/** The term without its alternatives and clarification: «Автомобільна дорога, вулиця (дорога)» → «Автомобільна дорога». */
function termHead(term: string): string {
  return termNames(term)[0] ?? term;
}

/** Comma-separated alternative names before the brackets; a comma before a relative clause is not one. */
function termNames(term: string): string[] {
  const names = (term.split('(')[0] ?? '').trim();
  const alternatives = names.split(',').map((name) => name.trim());
  const areNames = alternatives.every(
    (name) =>
      name.length > 0 && name.split(/\s+/).length <= 2 && !/^(яка|який|які|що)\s/u.test(name),
  );
  return areNames ? alternatives : [names];
}

/** Lower-case names of a term to highlight: the head, its comma alternatives and a short abbreviation in brackets. */
export function termForms(term: string): string[] {
  const forms = new Set(termNames(term).map((name) => name.toLowerCase()));
  const inBrackets = term.split('(')[1]?.replace(')', '').trim();
  if (inBrackets && inBrackets.split(/\s+/).length <= 2 && !/^для\s/u.test(inBrackets)) {
    forms.add(inBrackets.toLowerCase());
  }
  return [...forms];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const TRANSLIT: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
};
const TRANSLIT_WORD_START: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };

/** Latin slug by the official Ukrainian transliteration (КМУ № 55, 2010). */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/зг/g, 'zgh')
    .replace(/(^|[^\p{L}’'])(\p{L})/gu, (_, before: string, letter: string) => {
      return before + (TRANSLIT_WORD_START[letter] ?? letter);
    })
    .replace(/\p{L}/gu, (letter) => TRANSLIT[letter] ?? letter)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const PLACEHOLDER = /\uE000(\d+)\uE000/g;

/** Converts one source line to rich text: markup tokens to refs, plain mentions linked, typography fixed. */
export function convertInline(
  line: string,
  pointId: string,
  targets: Targets,
  problems: string[] = [],
): string {
  const links: string[] = [];
  const hold = (text: string) => `\uE000${String(links.push(text) - 1)}\uE000`;

  let text = line
    .replace(MARKUP_TOKEN, (_, label: string, code: string) => {
      const ref = markupRef(label, code, targets);
      const cleanLabel = typography(label.trim());
      const trailingSpace = /\s$/.test(label) ? ' ' : '';
      if (!ref) problems.push(`${pointId}: невідома розмітка {${label}|${code}}`);
      if (!ref || ref === `p:${pointId}`) return hold(cleanLabel) + trailingSpace;
      return hold(`[${cleanLabel}](${ref})`) + trailingSpace;
    })
    .replace(/(?<!!)\[([^\]]*)\]\((?:https?:)?[^)\s]*\)/g, (_, label: string) =>
      keepOuterSpace(label),
    )
    .replace(/\[\s*([^\]]+?)\s*\]/g, '$1');

  text = linkPlainMentions(typography(text), pointId, targets, hold);
  text = text.replace(PLACEHOLDER, (_, index: string) => links[Number(index)] ?? '');
  return tidyEmphasis(spaceLinks(text));
}

function keepOuterSpace(label: string): string {
  const leading = /^\s/.test(label) ? ' ' : '';
  const trailing = /\s$/.test(label) ? ' ' : '';
  return leading + label.trim() + trailing;
}

/** Separates links glued to a preceding word or comma and joins link ranges with a dash. */
function spaceLinks(text: string): string {
  return text
    .replace(/([\p{L},])(?=\[[^\]]*\]\()/gu, '$1 ')
    .replace(/(\]\([^)\s]+\)) ?[-–] ?(?=\[[^\]]*\]\()/g, '$1—');
}

function markupRef(label: string, code: string, targets: Targets): string | undefined {
  const [, kind = '', id = ''] = /^([A-Z]{3})_(.+)$/.exec(code) ?? [];
  switch (kind) {
    case 'TRI':
      return targets.points.has(id) ? `p:${id}` : undefined;
    case 'TRT':
      return /^\d{1,2}$/.test(id) ? `sec:${id}` : undefined;
    case 'RSC':
      return targets.points.has(`${SIGNS_SECTION}.${id}`) ? `p:${SIGNS_SECTION}.${id}` : undefined;
    case 'RMT':
      return targets.points.has(`${MARKINGS_SECTION}.${id}`)
        ? `p:${MARKINGS_SECTION}.${id}`
        : undefined;
    case 'RSS': {
      const sign = catalogCode(label, code, 'RSS_');
      return sign ? `sign:${sign}` : undefined;
    }
    case 'RMM': {
      const marking = catalogCode(label, code, 'RMM_');
      return marking ? `mark:${marking}` : undefined;
    }
    default: {
      const bare = new RegExp(`^${CODE}$`).test(code) ? code : undefined;
      return bare && targets.signs.has(bare) ? `sign:${bare}` : undefined;
    }
  }
}

/** Quotes «», apostrophe ’, spaced dashes —, single spaces. */
export function typography(text: string): string {
  return text
    .replace(/[“„"]([^“”„"\n]*)[”“"]/g, '«$1»')
    .replace(/(\p{L})['ʼ`‘](\p{L})/gu, '$1’$2')
    .replace(/ +/g, ' ')
    .replace(/ [-–] /g, ' — ')
    .replace(/(\*\*) ?[-–—](?=\s)/g, '$1 —')
    .replace(/(\*\*) [-–—](?=\S)/g, '$1 — ')
    .replace(/(\*\*)[-–—](?=\S)/g, '$1 — ')
    .replace(/ ([,;:.)])(?!\d)/g, '$1')
    .replace(/\( /g, '(')
    .trim();
}

/** Drops `**` around text that contains a link (the rich-text parser cannot nest them) and unbalanced `**`. */
function tidyEmphasis(text: string): string {
  const unnested = text.replace(/\*\*([^*\n]*\]\([^)]*\)[^*\n]*)\*\*/g, '$1');
  return (unnested.match(/\*\*/g)?.length ?? 0) % 2 === 0
    ? unnested
    : unnested.replaceAll('**', '');
}

const SEPARATOR = String.raw`(?:\s*,\s*(?:(?:і|й|та|або|чи)\s+)?|\s+(?:і|й|та|або|чи)\s+|\s*[–—-]\s*)`;
const CODE_LIST = `${CODE}(?:${SEPARATOR}${CODE})*`;
const MENTIONS: { keyword: string; kind: 'p' | 'sign' | 'mark' }[] = [
  { keyword: String.raw`(?:під)?пункт\p{L}*|п\.`, kind: 'p' },
  {
    keyword: String.raw`(?:знак|табличк|табличок)\p{L}*(?:\s+(?:дорожн\p{L}*|пріоритету))?`,
    kind: 'sign',
  },
  {
    keyword: String.raw`(?:розмітк|ліні)\p{L}*(?:\s+(?:горизонтальн|вертикальн|дорожнь|дорожн)\p{L}*)?(?:\s+розмітк\p{L}*)?`,
    kind: 'mark',
  },
];

/** Links plain «пункту 10.3», «знаки 3.15 та 3.16», «розмітки 1.1» to existing targets. */
function linkPlainMentions(
  text: string,
  pointId: string,
  targets: Targets,
  hold: (text: string) => string,
): string {
  let linked = text;
  for (const { keyword, kind } of MENTIONS) {
    const pattern = new RegExp(
      String.raw`(?<![\p{L}\d.])(${keyword})(\s+)(${CODE_LIST})(?![\d]|\.\d|,\d)`,
      'giu',
    );
    const known =
      kind === 'p' ? targets.points : kind === 'sign' ? targets.signs : targets.markings;
    linked = linked.replace(pattern, (_, word: string, space: string, list: string) => {
      const codes = list.replace(new RegExp(CODE, 'g'), (code) =>
        known.has(code) && !(kind === 'p' && code === pointId)
          ? hold(`[${code}](${kind}:${code})`)
          : code,
      );
      return `${word}${space}${codes}`;
    });
  }
  return linked;
}
