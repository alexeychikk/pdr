import { loadAllSections } from '../../content/load';
import type { RulesSection } from '../../content/schema';

export interface SectionSummary {
  number: number;
  title: string;
  kind: RulesSection['kind'];
  pointCount: number;
}

let cachedSummaries: Promise<SectionSummary[]> | undefined;

/** Table of contents of the rules (all sections are precached chunks). */
export function loadSectionSummaries(): Promise<SectionSummary[]> {
  cachedSummaries ??= loadAllSections().then((sections) =>
    sections.map((section) => ({
      number: section.number,
      title: section.title,
      kind: section.kind,
      pointCount: section.points.length,
    })),
  );
  return cachedSummaries;
}

export function pointCountLabel(count: number): string {
  const rule = new Intl.PluralRules('uk').select(count);
  const word = rule === 'one' ? 'пункт' : rule === 'few' ? 'пункти' : 'пунктів';
  return `${String(count)} ${word}`;
}

/** Element id of a rule point, matching the hash of `paths.rulePoint`. */
export function pointAnchorId(pointId: string): string {
  return `p${pointId}`;
}

/** Absolute, shareable URL of an in-app path. */
export function absoluteUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${window.location.origin}${base}${path}`;
}
