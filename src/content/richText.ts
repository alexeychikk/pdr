import { REF_PATTERN, type Ref } from './schema/refs';

export type RichTextInline =
  | { type: 'text'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'ref'; text: string; ref: Ref };

export type RichTextParagraph = RichTextInline[][];

const INLINE_PATTERN = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*/g;

/** Splits rich text into paragraphs, each a list of lines of inline tokens. */
export function parseRichText(source: string): RichTextParagraph[] {
  return source
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.split('\n').map(parseInline));
}

export function parseInline(line: string): RichTextInline[] {
  const tokens: RichTextInline[] = [];
  let cursor = 0;
  for (const match of line.matchAll(INLINE_PATTERN)) {
    const [whole, label, target, strong] = match;
    const isRef = label !== undefined && target !== undefined && REF_PATTERN.test(target);
    if (strong === undefined && !isRef) continue;
    if (match.index > cursor) tokens.push({ type: 'text', text: line.slice(cursor, match.index) });
    tokens.push(
      isRef
        ? { type: 'ref', text: label, ref: target as Ref }
        : { type: 'strong', text: strong ?? '' },
    );
    cursor = match.index + whole.length;
  }
  if (cursor < line.length) tokens.push({ type: 'text', text: line.slice(cursor) });
  return tokens;
}

/** All refs linked from a rich text, in order of appearance. */
export function extractRefs(source: string): Ref[] {
  return parseRichText(source)
    .flat(2)
    .flatMap((token) => (token.type === 'ref' ? [token.ref] : []));
}

/** Links that look like refs but use an unknown kind or malformed id, e.g. `[x](sign 2.1)`. */
export function findMalformedLinks(source: string): string[] {
  return [...source.matchAll(/\[[^\]\n]+\]\(([^)\n]*)\)/g)]
    .map((match) => match[1] ?? '')
    .filter((target) => !REF_PATTERN.test(target));
}

/** The text of rich text without markup (paragraphs joined by a space), for previews and labels. */
export function richTextToPlain(source: string): string {
  return parseRichText(source)
    .map((paragraph) => paragraph.map((line) => line.map((token) => token.text).join('')).join(' '))
    .join(' ');
}
