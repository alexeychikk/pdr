import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { glossarySchema, rulesSectionSchema, type RulesSection } from '../../src/content/schema';
import { pointTexts } from '../../src/content/validation';
import { GLOSSARY_POINT, termForms, unusedSourceFixes, type Snapshot } from './convert';

const DATA_DIR = join(import.meta.dirname, '..', '..', 'src', 'content', 'data');
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

const snapshot = readJson(join(import.meta.dirname, 'snapshot.json')) as Snapshot;
const sections: RulesSection[] = snapshot.sections.map((source) =>
  rulesSectionSchema.parse(
    readJson(join(DATA_DIR, 'rules', `${String(source.number).padStart(2, '0')}.json`)),
  ),
);
const glossary = glossarySchema.parse(readJson(join(DATA_DIR, 'glossary.json')));

describe('imported rules', () => {
  it('has all 35 sections', () => {
    expect(sections.map((section) => section.number)).toEqual(
      Array.from({ length: 35 }, (_, index) => index + 1),
    );
  });

  it.each(snapshot.sections.map((source, index) => [source.number, source, index] as const))(
    'section %i has every point of the source, in order',
    (_, source, index) => {
      expect(sections[index]?.points.map((point) => point.id)).toEqual(
        source.points.map((point) => point.number),
      );
    },
  );

  it('applies every source fix to the committed snapshot', () => {
    expect(unusedSourceFixes(snapshot)).toEqual([]);
  });

  it('has every term of point 1.10 in the glossary', () => {
    const source = snapshot.sections[0]?.points.find((point) => point.number === GLOSSARY_POINT);
    const terms = [...(source?.content ?? '').matchAll(/^\*\*([^*]+)\*\*/gm)].map((match) =>
      (match[1] ?? '').trim().replaceAll("'", '’'),
    );
    expect(terms.length).toBeGreaterThan(80);
    expect(glossary.terms.map((term) => term.term)).toEqual(terms);
  });

  it('has no source markup, HTML or straight quotes left in the text', () => {
    const texts = [
      ...sections.flatMap((section) => [section.title, ...section.points.flatMap(pointTexts)]),
      ...glossary.terms.flatMap((term) => [term.term, term.definition]),
    ];
    const leftovers = texts.filter((text) => /[{}|<>"'\t]|https?:|&\w+;|!\[/.test(text));
    expect(leftovers).toEqual([]);
  });
});

describe('curated glossary forms', () => {
  const ruleText = sections
    .flatMap((section) => section.points.flatMap(pointTexts))
    .join('\n')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replaceAll('**', '')
    .toLowerCase();
  const occursAsWords = (form: string): boolean =>
    new RegExp(
      `(?<![\\p{L}’-])${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}’-])`,
      'u',
    ).test(ruleText);
  const curated = glossary.terms.flatMap((term) =>
    term.forms
      .filter((form) => !termForms(term.term).includes(form))
      .map((form) => [term.id, form] as const),
  );

  it('are lower case and occur as whole words in the rules text', () => {
    const misses = curated.filter(
      ([, form]) => form !== form.toLowerCase() || !occursAsWords(form),
    );
    expect(misses).toEqual([]);
  });
});
