import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  describe as describeText,
  pageFiles,
  renderPage,
  renderSitemap,
  staticPages,
  withSitemapDirective,
} from './static-pages';

const root = join(import.meta.dirname, '..');
const pages = staticPages(join(root, 'src', 'content', 'data'));
const template = readFileSync(join(root, 'index.html'), 'utf8');

describe('staticPages', () => {
  it('lists the reader, catalogs and course with unique paths', () => {
    const paths = pages.map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/welcome',
        '/rules',
        '/rules/1',
        '/rules/35',
        '/signs/2.1',
        '/markings/1.1',
        '/modules/basics',
        '/modules/basics/lessons/basics.why-rules',
        '/modules/basics/test',
        '/settings',
      ]),
    );
    expect(paths.filter((path) => /^\/rules\/\d+$/.test(path))).toHaveLength(35);
  });

  it('lists the review session and every trainer', () => {
    const paths = pages.map((page) => page.path);
    const trainers = ['signs', 'markings'].flatMap((kind) =>
      ['meaning', 'find', 'group'].map((mode) => `/trainers/${kind}-${mode}`),
    );
    expect(paths).toEqual(
      expect.arrayContaining([
        '/review/session',
        '/trainers/traffic-light',
        '/trainers/regulator',
        ...trainers,
      ]),
    );
  });

  it('gives every page a title and a description of at most 160 characters', () => {
    for (const page of pages) {
      expect(page.title.trim(), page.path).not.toBe('');
      expect(page.description.length, page.path).toBeGreaterThan(20);
      expect(page.description.length, page.path).toBeLessThanOrEqual(160);
    }
  });
});

describe('describe', () => {
  it('drops markup and cuts long text at a word', () => {
    expect(describeText('Див. [пункт 10.3](p:10.3) і **увага**.')).toBe('Див. пункт 10.3 і увага.');
    const long = describeText('слово '.repeat(60));
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long).toMatch(/слово…$/);
  });
});

describe('pageFiles', () => {
  it('writes x.html per page and x/index.html for pages that are also folders', () => {
    const files = pageFiles([
      { path: '/rules', title: 'a', description: 'b' },
      { path: '/rules/10', title: 'a', description: 'b' },
      { path: '/glossary', title: 'a', description: 'b' },
    ]).map(({ file }) => file);
    expect(files).toEqual(['rules.html', 'rules/index.html', 'rules/10.html', 'glossary.html']);
  });

  it('nests module folders for lessons', () => {
    const files = pageFiles([
      { path: '/modules/basics', title: 'a', description: 'b' },
      { path: '/modules/basics/lessons/intro', title: 'a', description: 'b' },
    ]).map(({ file }) => file);
    expect(files).toContain('modules/basics/index.html');
  });
});

describe('renderPage', () => {
  it('sets the title, description and Open Graph tags', () => {
    const html = renderPage(template, {
      path: '/signs/2.1',
      title: 'Дати дорогу',
      description: 'Знак "2.1" <важливий> & корисний',
    });
    expect(html).toContain('<title>Дати дорогу — ПДР з нуля</title>');
    expect(html).toContain('<meta property="og:title" content="Дати дорогу — ПДР з нуля" />');
    const escaped = 'Знак &quot;2.1&quot; &lt;важливий&gt; &amp; корисний';
    expect(html).toContain(`<meta name="description" content="${escaped}" />`);
    expect(html).toContain(`<meta property="og:description" content="${escaped}" />`);
    expect(html).toContain('<div id="root"></div>');
  });
});

describe('renderSitemap', () => {
  it('lists the home page and every static page under the site URL', () => {
    const xml = renderSitemap('https://example.github.io/pdr', pages);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toHaveLength(pages.length + 1);
    expect(locs[0]).toBe('https://example.github.io/pdr/');
    expect(locs).toContain('https://example.github.io/pdr/rules/10');
    expect(locs).toContain('https://example.github.io/pdr/signs/2.1');
    expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset /);
  });
});

describe('withSitemapDirective', () => {
  it('points robots.txt at the sitemap under the site URL once', () => {
    const robots = 'User-agent: *\nAllow: /\n';
    const once = withSitemapDirective(robots, 'https://example.github.io/pdr');
    expect(once).toBe(
      'User-agent: *\nAllow: /\nSitemap: https://example.github.io/pdr/sitemap.xml\n',
    );
    expect(withSitemapDirective(once, 'https://example.github.io/pdr/')).toBe(once);
  });
});
