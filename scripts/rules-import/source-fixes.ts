/**
 * Errors of the source text corrected before conversion, by point: `find` must occur in the raw
 * content of the point exactly as served (with its `{label|CODE|image}` markup) and is replaced by
 * `replace` everywhere in that point. A fix whose `find` the source no longer has is reported, so a
 * corrected or reworded source shows up at the next import.
 */
export interface SourceFix {
  point: string;
  find: string;
  replace: string;
}

const SIGN_IMAGE = 'https://web.testpdr.com/storage/road-signs/small';

export const SOURCE_FIXES: readonly SourceFix[] = [
  /** Misspelt heading (the site's link text after it is dropped as navigation). */
  { point: '33.2', find: 'Знаки приорітету', replace: 'Знаки пріоритету' },
  /**
   * 33.5 pairs 5.82.1 with 5.82.2 as «Платна дорога» and 5.83.1 with 5.83.2 as «Кінець платної
   * дороги»; the sign images and the point itself (5.82.1 and 5.83.1 may appear on 5.57–5.60) show
   * that x.1 is the start and x.2 the end of a toll road.
   */
  {
    point: '33.5',
    find: `{5.82.2 «Платна дорога»|RSS_5.82.2|${SIGN_IMAGE}/RSS_5_82_2.png}. Інформують`,
    replace: `{5.83.1 «Платна дорога»|RSS_5.83.1|${SIGN_IMAGE}/RSS_5_83_1.png}. Інформують`,
  },
  {
    point: '33.5',
    find: `{5.83.1|RSS_5.83.1|${SIGN_IMAGE}/RSS_5_83_1.png}, {5.83.2 «Кінець платної дороги»`,
    replace: `{5.82.2|RSS_5.82.2|${SIGN_IMAGE}/RSS_5_82_2.png}, {5.83.2 «Кінець платної дороги»`,
  },
];
