import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pageFiles, renderPage, staticPages } from './static-pages';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');

copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));
writeFileSync(join(dist, '.nojekyll'), '');

const files = pageFiles(staticPages(join(root, 'src', 'content', 'data')));
for (const { file, page } of files) {
  const target = join(dist, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, renderPage(template, page));
}
console.log(`Static pages: ${String(files.length)} HTML entries, 404.html fallback.`);
