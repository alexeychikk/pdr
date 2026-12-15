import { describe, expect, it } from 'vitest';
import { commonsImageSource, commonsThumbUrl } from './commonsUrls';

const BASE = 'https://upload.wikimedia.org/wikipedia/commons/';

describe('Commons image URLs', () => {
  it('requests standard-width thumbnails and the original when it is narrower', () => {
    const file = { path: 'a/a9/Example.jpg', width: 800, height: 600 };
    expect(commonsThumbUrl(file, 500)).toBe(`${BASE}thumb/a/a9/Example.jpg/500px-Example.jpg`);
    expect(commonsThumbUrl(file, 960)).toBe(`${BASE}a/a9/Example.jpg`);
    expect(commonsThumbUrl({ ...file, path: 'b/bc/Plan.svg' }, 500)).toBe(
      `${BASE}thumb/b/bc/Plan.svg/500px-Plan.svg.png`,
    );
  });

  it('gives src, srcset and the intrinsic size', () => {
    const source = commonsImageSource(
      { path: 'a/a9/Example.jpg', width: 2000, height: 1000 },
      'Узбіччя',
    );
    expect(source).toEqual({
      url: `${BASE}thumb/a/a9/Example.jpg/500px-Example.jpg`,
      alt: 'Узбіччя',
      srcSet: `${BASE}thumb/a/a9/Example.jpg/500px-Example.jpg 500w, ${BASE}thumb/a/a9/Example.jpg/960px-Example.jpg 960w`,
      width: 2000,
      height: 1000,
      external: true,
    });
    expect(
      commonsImageSource({ path: 'a/a9/Example.jpg', width: 400, height: 300 }, 'x').srcSet,
    ).toBe(`${BASE}a/a9/Example.jpg 400w`);
  });
});
