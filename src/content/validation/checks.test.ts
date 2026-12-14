import { describe, expect, it } from 'vitest';
import { checkContent, parseContent } from '.';

function baseFiles(): Record<string, unknown> {
  return {
    'rules/01.json': {
      number: 1,
      title: 'Загальні положення',
      sourceUrl: 'https://pdr.infotech.gov.ua/theory/rules/1',
      points: [{ id: '1.2', text: 'В Україні установлено правосторонній рух.' }],
    },
    'glossary.json': { terms: [] },
    'catalog/signs.json': {
      groups: [{ id: 2, title: 'Знаки пріоритету' }],
      signs: [
        { id: '2.1', group: 2, name: 'Дати дорогу', image: 'signs/2.1.svg', description: 'Опис.' },
      ],
    },
    'catalog/markings.json': { groups: [], markings: [] },
    'catalog/traffic-lights.json': { signals: [] },
    'catalog/regulator.json': { signals: [] },
    'attributions.json': {
      licenses: [{ id: 'cc0-1-0', name: 'CC0 1.0', url: 'https://example.org/cc0' }],
      signs: [
        { sign: '2.1', commonsFile: 'UA road sign 2.1.svg', author: 'A', license: 'cc0-1-0' },
      ],
    },
    'course/course.json': {
      modules: [{ id: 'basics', title: 'Основи', summary: 'Основи.', covers: { sections: [1] } }],
    },
    'course/modules/basics.json': {
      module: 'basics',
      questions: [
        {
          id: 'basics.q1',
          type: 'single',
          prompt: 'Який рух?',
          options: [
            { id: 'a', text: 'Лівосторонній' },
            { id: 'b', text: 'Правосторонній' },
          ],
          answer: 'b',
          explanation: 'Див. [п. 1.2](p:1.2).',
          refs: ['p:1.2'],
        },
      ],
    },
  };
}

function errorsOf(files: Record<string, unknown>, media = ['signs/2.1.svg']) {
  const { bundle, issues } = parseContent(files, media);
  return [...issues, ...checkContent(bundle)]
    .filter((issue) => issue.severity === 'error')
    .map((issue) => issue.message);
}

function question(files: Record<string, unknown>) {
  const content = files['course/modules/basics.json'] as { questions: Record<string, unknown>[] };
  return content.questions[0] as Record<string, unknown>;
}

describe('content validation', () => {
  it('accepts consistent content', () => {
    expect(errorsOf(baseFiles())).toEqual([]);
  });

  it('reports attributions of unknown signs and licenses', () => {
    const files = baseFiles();
    const attributions = files['attributions.json'] as { signs: Record<string, unknown>[] };
    attributions.signs.push({
      sign: '3.1',
      commonsFile: 'UA road sign 3.1.svg',
      author: 'B',
      license: 'cc-by-4-0',
    });
    expect(errorsOf(files)).toEqual([
      'знак 3.1: немає в каталозі знаків',
      'знак 3.1: невідома ліцензія cc-by-4-0',
    ]);
  });

  it('reports a ref to a missing rule point', () => {
    const files = baseFiles();
    question(files).refs = ['p:1.9'];
    expect(errorsOf(files)).toContain('basics.q1: посилання p:1.9 не існує');
  });

  it('only warns about refs into rules sections not added yet', () => {
    const files = baseFiles();
    question(files).refs = ['p:9.9', 'sec:12', 'p:12.4'];
    const { bundle, issues } = parseContent(files, ['signs/2.1.svg']);
    const all = [...issues, ...checkContent(bundle)];
    expect(all.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(all).toContainEqual({
      severity: 'warning',
      file: 'course/modules/basics.json',
      message: 'Посилання на розділи правил, яких ще не додано: 9, 12',
    });
  });

  it('reports a missing rich-text link target', () => {
    const files = baseFiles();
    question(files).explanation = 'Див. [знак](sign:3.1).';
    expect(errorsOf(files)).toContain('basics.q1: посилання sign:3.1 не існує');
  });

  it('accepts a sign the rules text refers to before the catalog lists it, with a warning', () => {
    const files = baseFiles();
    const section = files['rules/01.json'] as { points: Record<string, unknown>[] };
    section.points.push({ id: '1.3', text: 'Див. [знак 5.1](sign:5.1).' });
    question(files).explanation = 'Див. [знак 5.1](sign:5.1).';
    const { bundle } = parseContent(files, ['signs/2.1.svg']);
    const issues = checkContent(bundle);
    expect(issues.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(issues).toContainEqual(
      expect.objectContaining({ severity: 'warning', file: 'catalog/signs.json' }),
    );
  });

  it('requires catalog entries for media refs', () => {
    const files = baseFiles();
    const section = files['rules/01.json'] as { points: Record<string, unknown>[] };
    section.points.push({ id: '1.3', text: 'Див. [знак 5.1](sign:5.1).' });
    question(files).media = { ref: 'sign:5.1' };
    expect(errorsOf(files)).toContain('basics.q1: посилання sign:5.1 не існує');
  });

  it('checks sub-item texts, tails and images of rule points', () => {
    const files = baseFiles();
    const section = files['rules/01.json'] as { points: Record<string, unknown>[] };
    section.points.push({
      id: '1.3',
      text: 'Вступ:',
      items: [{ label: 'а', text: 'див. [п. 1.9](p:1.9);', images: ['illustrations/x.png'] }],
      tail: 'Див. [п. 1.8](p:1.8).',
    });
    expect(errorsOf(files)).toEqual([
      'пункт 1.3 а): посилання p:1.9 не існує',
      'пункт 1.3 а): файл media/illustrations/x.png не знайдено',
      'пункт 1.3: посилання p:1.8 не існує',
    ]);
  });

  it('reports a correct answer missing from options', () => {
    const files = baseFiles();
    question(files).answer = 'c';
    expect(errorsOf(files)).toContain('basics.q1: правильної відповіді "c" немає серед варіантів');
  });

  it('reports duplicate ids across modules and wrong prefixes', () => {
    const files = baseFiles();
    question(files).id = 'other.q1';
    expect(errorsOf(files)).toContain('other.q1: id має починатися з "basics."');
  });

  it('reports a missing media file', () => {
    expect(errorsOf(baseFiles(), [])).toContain('знак 2.1: файл media/signs/2.1.svg не знайдено');
  });

  it('reports a rule point outside its section', () => {
    const files = baseFiles();
    (files['rules/01.json'] as { points: { id: string }[] }).points.push({
      id: '2.1',
      text: 'Х',
    } as never);
    expect(
      errorsOf(files).some((message) => message.includes('має починатися з номера розділу 1')),
    ).toBe(true);
  });

  it('reports schema errors with their path', () => {
    const files = baseFiles();
    question(files).refs = [];
    expect(errorsOf(files)).toContain(
      'questions.0.refs: Потрібне хоча б одне посилання на пункт ПДР або знак',
    );
  });
});
