import { describe, expect, it } from 'vitest';
import { extractRefs, findMalformedLinks, parseRichText } from './richText';

describe('parseRichText', () => {
  it('splits paragraphs and lines', () => {
    expect(parseRichText('Перший\nрядок\n\nДругий')).toEqual([
      [[{ type: 'text', text: 'Перший' }], [{ type: 'text', text: 'рядок' }]],
      [[{ type: 'text', text: 'Другий' }]],
    ]);
  });

  it('parses refs and emphasis', () => {
    expect(
      parseRichText('Див. [знак 2.1](sign:2.1) і **уважно** [п. 10.3](p:10.3).')[0]?.[0],
    ).toEqual([
      { type: 'text', text: 'Див. ' },
      { type: 'ref', text: 'знак 2.1', ref: 'sign:2.1' },
      { type: 'text', text: ' і ' },
      { type: 'strong', text: 'уважно' },
      { type: 'text', text: ' ' },
      { type: 'ref', text: 'п. 10.3', ref: 'p:10.3' },
      { type: 'text', text: '.' },
    ]);
  });

  it('keeps unknown links as plain text', () => {
    expect(parseRichText('[сайт](https://example.com)')[0]?.[0]).toEqual([
      { type: 'text', text: '[сайт](https://example.com)' },
    ]);
  });
});

describe('extractRefs', () => {
  it('returns refs in order', () => {
    expect(extractRefs('[a](p:1.1)\n\n[b](term:doroha) [c](mark:1.1)')).toEqual([
      'p:1.1',
      'term:doroha',
      'mark:1.1',
    ]);
  });
});

describe('findMalformedLinks', () => {
  it('reports links with unknown targets', () => {
    expect(findMalformedLinks('[a](p:1.1) [b](sign 2.1) [c](знак:1)')).toEqual([
      'sign 2.1',
      'знак:1',
    ]);
  });
});
