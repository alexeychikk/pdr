import type { GlossaryTerm } from '../../content/schema';

export type TermSegment = { text: string; termId?: string };

export interface GlossaryMatcher {
  pattern: RegExp;
  termByForm: ReadonlyMap<string, string>;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForm(value: string): string {
  return value.toLocaleLowerCase('uk').replace(/[’ʼ']/g, '’');
}

/** Matches every word form of the glossary as a whole word, longest form first. */
export function createGlossaryMatcher(terms: readonly GlossaryTerm[]): GlossaryMatcher {
  const termByForm = new Map<string, string>();
  for (const term of terms) {
    for (const form of term.forms) {
      const key = normalizeForm(form);
      if (!termByForm.has(key)) termByForm.set(key, term.id);
    }
  }
  const alternatives = [...termByForm.keys()]
    .sort((a, b) => b.length - a.length)
    .map((form) => escapeRegExp(form).replace(/’/g, "[’ʼ']"));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}’ʼ'-])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}’ʼ'-])`,
    'giu',
  );
  return { pattern, termByForm };
}

/**
 * Splits plain text into segments, marking the first occurrence of each term not yet in `seen`
 * (and adding it there). With `only`, terms outside it are left unmarked.
 */
export function splitByTerms(
  text: string,
  matcher: GlossaryMatcher,
  seen: Set<string>,
  only?: ReadonlySet<string>,
): TermSegment[] {
  const segments: TermSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(matcher.pattern)) {
    const termId = matcher.termByForm.get(normalizeForm(match[0]));
    if (!termId || seen.has(termId) || (only && !only.has(termId))) continue;
    seen.add(termId);
    if (match.index > cursor) segments.push({ text: text.slice(cursor, match.index) });
    segments.push({ text: match[0], termId });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) });
  return segments;
}
