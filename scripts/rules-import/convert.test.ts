import { describe, expect, it } from 'vitest';
import {
  convertInline,
  convertSnapshot,
  slugify,
  termForms,
  unusedImageTexts,
  unusedSourceFixes,
  type Snapshot,
} from './convert';
import { IMAGE_TEXTS } from './image-texts';
import { SOURCE_FIXES } from './source-fixes';

const targets = {
  points: new Set(['1.1', '10.3', '33.2']),
  signs: new Set(['5.16', '3.15', '3.16']),
  markings: new Set(['1.1']),
};

function snapshotOf(sections: Snapshot['sections']): Snapshot {
  return {
    sourceUrl: 'https://pdr.infotech.gov.ua/theory/rules/{1…35}',
    retrievedAt: '2026-12-14',
    sections,
    videoTitles: { UUTh_QjgfcA: 'Перша допомога - базові дії' },
  };
}

describe('convertInline', () => {
  it('turns source markup into refs', () => {
    expect(
      convertInline(
        'Див. пункт {10.3|TRI_10.3}, розділ {11|TRT_11}, знак {5.16|RSS_5.16|https://x/RSS_5_16.png}, розмітку {1.1|RMM_1.1|https://x/a.png} і {знаки пріоритету|RSC_2}.',
        '1.1',
        targets,
      ),
    ).toBe(
      'Див. пункт [10.3](p:10.3), розділ [11](sec:11), знак [5.16](sign:5.16), розмітку [1.1](mark:1.1) і [знаки пріоритету](p:33.2).',
    );
  });

  it('keeps a link to the containing point as plain text, bold kept', () => {
    expect(convertInline('**{Знаки пріоритету|RSC_2}**', '33.2', targets)).toBe(
      '**Знаки пріоритету**',
    );
  });

  it('takes the sign code from the label when the source id is mistyped', () => {
    expect(convertInline('{7.29.6 «Напрямок»|RSS_7.7.29.6}', '33.7', targets)).toBe(
      '[7.29.6 «Напрямок»](sign:7.29.6)',
    );
  });

  it('drops bold around a link, which rich text cannot nest', () => {
    expect(convertInline('**{Знаки|RSC_2}** далі', '1.1', targets)).toBe('[Знаки](p:33.2) далі');
  });

  it('reports markup pointing nowhere and keeps its label', () => {
    const problems: string[] = [];
    expect(convertInline('пункт {9.9|TRI_9.9}', '1.1', targets, problems)).toBe('пункт 9.9');
    expect(problems).toEqual(['1.1: невідома розмітка {9.9|TRI_9.9}']);
  });

  it('strips external links and fixes quotes, apostrophes and dashes', () => {
    expect(
      convertInline(
        'Закон [“Про дорожній рух”](https://zakon.rada.gov.ua/x) - об\'єкт "Місце зупинки" , так',
        '1.1',
        targets,
      ),
    ).toBe('Закон «Про дорожній рух» — об’єкт «Місце зупинки», так');
  });

  it('keeps the space around an external link label', () => {
    expect(convertInline('Директиви[ 2008/68/ЄС](https://x/y) Європейського', '1.1', targets)).toBe(
      'Директиви 2008/68/ЄС Європейського',
    );
  });

  it('separates links glued to a word or comma and joins link ranges with a dash', () => {
    expect(
      convertInline(
        'табличок{5.16|RSS_5.16},{3.15|RSS_3.15} і {3.15|RSS_3.15} -{3.16|RSS_3.16}',
        '1.1',
        targets,
      ),
    ).toBe('табличок [5.16](sign:5.16), [3.15](sign:3.15) і [3.15](sign:3.15)—[3.16](sign:3.16)');
  });

  it('links plain mentions of existing points, signs and markings only', () => {
    expect(
      convertInline(
        'згідно з пунктом 10.3, знаки 3.15 та 3.16, розмітки 1.1, пункту 99.1, знак 9.9, 1,5 м',
        '1.1',
        targets,
      ),
    ).toBe(
      'згідно з пунктом [10.3](p:10.3), знаки [3.15](sign:3.15) та [3.16](sign:3.16), розмітки [1.1](mark:1.1), пункту 99.1, знак 9.9, 1,5 м',
    );
  });
});

describe('convertSnapshot', () => {
  const result = convertSnapshot(
    snapshotOf([
      {
        number: 1,
        title: "Обов'язки",
        points: [
          {
            number: '1.1',
            content:
              'Водій повинен:\r\n\r\nа)перше;\r\n\r\nпродовження першого;\r\n\r\nб) друге:\r\n![](https://x/table.png)\r\n\r\nПісля підпунктів.\r\n\r\nДетальніше про {знаки|RSC_2}\r\n\r\n**Примітка.** Текст примітки.\r\n\r\n\n\t\r\n',
          },
          {
            number: '1.10',
            content:
              'Терміни, що наведені у цих Правилах, мають таке значення:\r\n\r\n**Автомагістраль** — автомобільна дорога, що:\r\n\r\n- має розділювальну смугу;\r\n- позначена знаком.\r\n\r\n**Особа, яка рухається в кріслі колісному** - особа з інвалідністю.',
          },
        ],
      },
      {
        number: 35,
        title: 'Медицина',
        points: [
          { number: '35.1', content: '#(https://www.youtube.com/embed/UUTh_QjgfcA?si=x)\n\t\r\n' },
        ],
      },
    ]),
  );

  it('splits a point into text, sub-items with images, tail and note', () => {
    expect(result.sections[0]?.points[0]).toEqual({
      id: '1.1',
      text: 'Водій повинен:',
      items: [
        { label: 'а', text: 'перше;\n\nпродовження першого;' },
        { label: 'б', text: 'друге:', images: ['illustrations/rule-1-1-1.png'] },
      ],
      tail: 'Після підпунктів.',
      note: { title: 'Примітка', text: 'Текст примітки.' },
    });
    expect(result.images).toEqual([
      { url: 'https://x/table.png', path: 'illustrations/rule-1-1-1.png' },
    ]);
    expect(result.sections[0]?.title).toBe('Обов’язки');
  });

  it('keeps a note between sub-items with the sub-item it follows, under its own heading', () => {
    const { sections } = convertSnapshot(
      snapshotOf([
        {
          number: 31,
          title: 'Технічний стан',
          points: [
            {
              number: '31.4.7',
              content:
                'Інше:\r\n\r\nа)перше.\r\n\r\n**[Примітка](http://x/doc.doc)**\r\nДо першого.\r\n\r\nб)друге.\r\n\r\n**Примітки**\r\n\r\n1. Раз.\r\n\r\n2. Два.\r\n\r\nв)третє.\r\n\r\n**Примітки**\r\n1. Наприкінці.',
            },
          ],
        },
      ]),
    );
    expect(sections[0]?.points[0]).toEqual({
      id: '31.4.7',
      text: 'Інше:',
      items: [
        { label: 'а', text: 'перше.', note: { title: 'Примітка', text: 'До першого.' } },
        { label: 'б', text: 'друге.', note: { title: 'Примітки', text: '1. Раз.\n\n2. Два.' } },
        { label: 'в', text: 'третє.' },
      ],
      note: { title: 'Примітки', text: '1. Наприкінці.' },
    });
  });

  it('moves the terms of point 1.10 to the glossary', () => {
    expect(result.sections[0]?.points[1]).toEqual({
      id: '1.10',
      text: 'Терміни, що наведені у цих Правилах, мають таке значення:',
    });
    expect(result.terms).toEqual([
      {
        id: 'avtomahistral',
        term: 'Автомагістраль',
        forms: ['автомагістраль'],
        definition: 'Автомобільна дорога, що:\n– має розділювальну смугу;\n– позначена знаком.',
        ref: 'p:1.10',
      },
      {
        id: 'osoba-yaka-rukhaietsia-v-krisli-kolisnomu',
        term: 'Особа, яка рухається в кріслі колісному',
        forms: ['особа, яка рухається в кріслі колісному'],
        definition: 'Особа з інвалідністю.',
        ref: 'p:1.10',
      },
    ]);
  });

  it('keeps the videos of a video-only point', () => {
    expect(result.sections[1]?.points[0]?.videos).toEqual([
      { youtubeId: 'UUTh_QjgfcA', title: 'Перша допомога — базові дії' },
    ]);
    expect(result.problems).toEqual([]);
  });
});

describe('image transcriptions', () => {
  const [tableUrl = '', otherUrl = ''] = Object.keys(IMAGE_TEXTS);
  const snapshot = snapshotOf([
    {
      number: 22,
      title: 'Перевезення вантажу',
      points: [
        {
          number: '22.5',
          content: `Параметри:\r\n\r\nа) габарити:\r\n\r\n![](${tableUrl})\r\n\r\nПісля підпунктів.`,
        },
      ],
    },
  ]);
  const result = convertSnapshot(snapshot);

  it('puts the transcription of a text-only image in place of the image', () => {
    const item = result.sections[0]?.points[0]?.items?.[0];
    expect(item?.images).toBeUndefined();
    expect(item?.text).toMatch(/^габарити:\n\nМаксимальне значення параметра, метрів:\n\n/);
    expect(item?.text).toContain('**Довжина:**\n– вантажного автомобіля — 12;\n– автопоїзда — 22;');
    expect(result.sections[0]?.points[0]?.tail).toBe('Після підпунктів.');
    expect(result.images).toEqual([]);
  });

  it('reports transcriptions whose image the source no longer shows', () => {
    expect(unusedImageTexts(snapshot)).toContain(
      `транскрипції зображення ${otherUrl} немає в джерелі`,
    );
    expect(unusedImageTexts(snapshot).join()).not.toContain(tableUrl);
  });
});

describe('source fixes', () => {
  const sign = (code: string, label = code) =>
    `{${label}|RSS_${code}|https://web.testpdr.com/storage/road-signs/small/RSS_${code.replaceAll('.', '_')}.png}`;
  const snapshot = snapshotOf([
    {
      number: 33,
      title: 'Дорожні знаки',
      points: [
        {
          number: '33.2',
          content: '**{Знаки приорітету|RSC_2}**\r\n\r\nДетальніше про {знаки приорітету|RSC_2}',
        },
        {
          number: '33.5',
          content: [
            `На знаках можна зображувати ${sign('5.82.1')}, ${sign('5.83.1')}.`,
            `${sign('5.82.1')}, ${sign('5.82.2', '5.82.2 «Платна дорога»')}. Інформують про оплату.`,
            `${sign('5.83.1')}, ${sign('5.83.2', '5.83.2 «Кінець платної дороги»')}.`,
          ].join('\r\n\r\n'),
        },
      ],
    },
  ]);
  const [priority, informational] = convertSnapshot(snapshot).sections[0]?.points ?? [];

  it('spells the heading of the priority signs correctly', () => {
    expect(priority?.text).toBe('**Знаки пріоритету**');
  });

  it('names 5.82.1 and 5.83.1 the toll road, 5.82.2 and 5.83.2 its end', () => {
    expect(informational?.text.split('\n\n')).toEqual([
      'На знаках можна зображувати [5.82.1](sign:5.82.1), [5.83.1](sign:5.83.1).',
      '[5.82.1](sign:5.82.1), [5.83.1 «Платна дорога»](sign:5.83.1). Інформують про оплату.',
      '[5.82.2](sign:5.82.2), [5.83.2 «Кінець платної дороги»](sign:5.83.2).',
    ]);
  });

  it('reports nothing while the source still has the errors', () => {
    expect(unusedSourceFixes(snapshot)).toEqual([]);
  });

  it('reports a fix whose text the source no longer has', () => {
    const corrected = snapshotOf([
      {
        number: 33,
        title: 'Дорожні знаки',
        points: [{ number: '33.2', content: 'Знаки пріоритету' }],
      },
    ]);
    expect(unusedSourceFixes(corrected, SOURCE_FIXES.slice(0, 1))).toEqual([
      '33.2: виправлення джерела не застосовано, немає «Знаки приорітету»',
    ]);
  });
});

describe('glossary ids and forms', () => {
  it('transliterates by the official Ukrainian system', () => {
    expect(slugify('Велосипедист')).toBe('velosypedyst');
    expect(slugify('Дорожньо-транспортна пригода')).toBe('dorozhno-transportna-pryhoda');
    expect(slugify('Шляхопровід')).toBe('shliakhoprovid');
  });

  it('collects alternative names and short abbreviations', () => {
    expect(termForms('Автомобільна дорога, вулиця (дорога)')).toEqual([
      'автомобільна дорога',
      'вулиця',
      'дорога',
    ]);
    expect(termForms('Дорожньо-транспортна пригода (ДТП)')).toEqual([
      'дорожньо-транспортна пригода',
      'дтп',
    ]);
    expect(termForms('Край проїзної частини (для нерейкових транспортних засобів)')).toEqual([
      'край проїзної частини',
    ]);
  });
});
