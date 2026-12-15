import { describe, expect, it } from 'vitest';
import type { RulesSection } from '../../content/schema';
import { createSearchEngine, highlight, search, type SearchSources } from './searchIndex';

const section: RulesSection = {
  number: 10,
  title: 'Початок руху та зміна його напрямку',
  kind: 'rules',
  intro: [],
  sourceUrl: 'https://pdr.infotech.gov.ua/theory/rules/10',
  points: [
    { id: '10.1', text: 'Перед початком руху водій повинен переконатися, що це безпечно.' },
    { id: '10.3', text: 'У разі перестроювання водій повинен дати дорогу [знак 2.1](sign:2.1).' },
    { id: '10.4', text: 'З’їжджаючи з дороги, водій дає дорогу велосипедистам.' },
    {
      id: '10.5',
      text: 'Заборонено:',
      items: [
        {
          label: 'а',
          text: 'розвертатися.',
          note: { title: 'Примітка', text: 'Крім тролейбусів.' },
        },
      ],
      note: { title: 'Примітки', text: 'Крім трамваїв.' },
    },
  ],
};

const sources: SearchSources = {
  sections: [section],
  terms: [
    {
      id: 'doroha',
      term: 'Дорога',
      forms: ['дорога'],
      definition: 'Смуга землі для руху.',
      ref: 'p:1.10',
    },
  ],
  signs: [
    {
      id: '2.1',
      group: 2,
      name: 'Дати дорогу',
      image: 'signs/2.1.svg',
      description: 'Водій повинен дати дорогу.',
      rules: [],
      related: [],
    },
  ],
  markings: [],
  modules: [],
  contents: [],
};

const engine = createSearchEngine(sources);

describe('search', () => {
  it('finds the notes of a point and of its sub-items', () => {
    expect(search(engine, 'тролейбусів').point.map((hit) => hit.document.id)).toEqual(['p:10.5']);
    expect(search(engine, 'трамваїв').point.map((hit) => hit.document.id)).toEqual(['p:10.5']);
  });

  it('finds rule points, signs and terms by words with prefixes', () => {
    const results = search(engine, 'перестроюв');
    expect(results.point.map((hit) => hit.document.id)).toEqual(['p:10.3']);
    expect(search(engine, 'дорога').term[0]?.document.id).toBe('term:doroha');
    expect(search(engine, 'дати дорогу').catalog[0]?.document.id).toBe('sign:2.1');
  });

  it('tolerates typos and apostrophe variants', () => {
    expect(search(engine, 'перестроювання').point).toHaveLength(1);
    expect(search(engine, 'перестроюванян').point).toHaveLength(1);
    expect(search(engine, "з'їжджаючи").point[0]?.document.id).toBe('p:10.4');
  });

  it('puts the exact number match first', () => {
    const results = search(engine, '10.3');
    expect(results.point[0]?.document.id).toBe('p:10.3');
    expect(search(engine, '2.1').catalog[0]?.document.id).toBe('sign:2.1');
  });

  it('ignores queries shorter than two characters', () => {
    expect(search(engine, 'д').point).toEqual([]);
  });
});

describe('highlight', () => {
  it('marks words starting with matched terms', () => {
    expect(highlight('Водій повинен дати дорогу', ['дорогу'])).toEqual([
      { text: 'Водій повинен дати ', match: false },
      { text: 'дорогу', match: true },
    ]);
  });

  it('cuts a snippet around the first match', () => {
    const text = `${'слово '.repeat(40)}перестроювання ${'інше '.repeat(40)}`;
    const fragments = highlight(text, ['перестроювання'], 20);
    expect(fragments[0]?.text).toBe('… ');
    expect(fragments.some((fragment) => fragment.match)).toBe(true);
    expect(fragments.at(-1)?.text).toBe(' …');
  });
});
