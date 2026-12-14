import { describe, expect, it } from 'vitest';
import { coverageReport, parseContent } from '.';

function files(): Record<string, unknown> {
  return {
    'rules/24.json': {
      number: 24,
      title: 'Навчальна їзда',
      sourceUrl: 'https://pdr.infotech.gov.ua/theory/rules/24',
      points: [
        { id: '24.5', text: 'Навчальна їзда — лише зі спеціалістом.' },
        { id: '24.6', text: 'Виключено на підставі Постанови КМУ № 1029 від 26.09.2011.' },
      ],
    },
    'glossary.json': { terms: [] },
    'catalog/signs.json': {
      groups: [{ id: 2, title: 'Знаки пріоритету' }],
      signs: [
        { id: '2.1', group: 2, name: 'Дати дорогу', image: 'signs/2.1.svg', description: 'Опис.' },
      ],
    },
    'catalog/markings.json': {
      groups: [{ id: 'horizontal', title: 'Горизонтальна розмітка' }],
      markings: [
        {
          id: '1.1',
          group: 'horizontal',
          name: 'Вузька суцільна лінія',
          image: 'markings/1.1.svg',
          description: 'Опис.',
        },
      ],
    },
    'catalog/traffic-lights.json': { signals: [] },
    'catalog/regulator.json': { signals: [] },
    'course/course.json': {
      modules: [
        {
          id: 'training',
          title: 'Навчальна їзда',
          summary: 'Навчальна їзда.',
          covers: { sections: [24], signGroups: [2], markingGroups: ['horizontal'] },
        },
      ],
    },
    'course/modules/training.json': {
      module: 'training',
      lessons: [
        {
          id: 'training.basics',
          title: 'Основи',
          steps: [
            {
              type: 'thesis',
              text: 'Лише зі спеціалістом ([п. 24.5](p:24.5)).',
              refs: ['p:24.5'],
            },
          ],
        },
      ],
    },
  };
}

function report() {
  const { bundle } = parseContent(files(), ['signs/2.1.svg', 'markings/1.1.svg']);
  const [row] = coverageReport(bundle);
  if (!row) throw new Error('no coverage row');
  return row;
}

describe('coverage report', () => {
  it('does not count repealed rule points as targets', () => {
    expect(report().targets).not.toContain('p:24.6');
    expect(report().targets).toContain('p:24.5');
  });

  it('counts catalog signs and markings as practised by the recognition trainer', () => {
    const row = report();
    expect(row.missingInPractice).toEqual(['p:24.5']);
    expect(row.missingInLessons).toEqual(['sign:2.1', 'mark:1.1']);
  });
});
