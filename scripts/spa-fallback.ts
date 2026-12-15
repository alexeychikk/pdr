import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  pageFiles,
  renderPage,
  renderSitemap,
  staticPages,
  withSitemapDirective,
} from './static-pages';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');

copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));
writeFileSync(join(dist, '.nojekyll'), '');

const pages = staticPages(join(root, 'src', 'content', 'data'));
const files = pageFiles(pages);
for (const { file, page } of files) {
  const target = join(dist, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, renderPage(template, page));
}
const siteUrl = process.env.SITE_URL;
if (siteUrl) {
  writeFileSync(join(dist, 'sitemap.xml'), renderSitemap(siteUrl, pages));
  const robots = join(dist, 'robots.txt');
  writeFileSync(robots, withSitemapDirective(readFileSync(robots, 'utf8'), siteUrl));
}
console.log(`Static pages: ${String(files.length)} HTML entries, 404.html fallback.`);
