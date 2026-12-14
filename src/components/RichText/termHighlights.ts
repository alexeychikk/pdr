import { glossary } from '../../content/glossary';
import { parseRichText } from '../../content/richText';
import { createGlossaryMatcher, splitByTerms, type GlossaryMatcher } from './glossaryMatcher';

let sharedMatcher: GlossaryMatcher | undefined;

/** The matcher of all glossary terms, built once. */
export function glossaryMatcher(): GlossaryMatcher {
  sharedMatcher ??= createGlossaryMatcher(glossary.terms);
  return sharedMatcher;
}

/**
 * For the rich texts of one block in reading order, the glossary terms whose first occurrence in
 * the block lies in each text, so every term is underlined once per block.
 */
export function planTermHighlights(
  texts: readonly string[],
  matcher: GlossaryMatcher = glossaryMatcher(),
): ReadonlySet<string>[] {
  const seen = new Set<string>();
  return texts.map((text) => {
    const firstHere = new Set<string>();
    for (const token of parseRichText(text).flat(2)) {
      if (token.type !== 'text') continue;
      for (const segment of splitByTerms(token.text, matcher, seen)) {
        if (segment.termId) firstHere.add(segment.termId);
      }
    }
    return firstHere;
  });
}
