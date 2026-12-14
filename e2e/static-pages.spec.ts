import { expect, test } from '@playwright/test';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { createPagesServer } from '../scripts/pages-server';

const server = createPagesServer(join(import.meta.dirname, '..', 'dist'));
let origin = '';

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  origin = `http://localhost:${String((server.address() as AddressInfo).port)}`;
});

test.afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const DEEP_LINKS = [
  '/welcome',
  '/rules',
  '/rules/',
  '/rules/1',
  '/rules/35',
  '/signs',
  '/signs/2.1',
  '/markings',
  '/markings/1.1',
  '/signals',
  '/glossary',
  '/modules/basics',
  '/modules/basics/lessons/basics.why-rules',
  '/modules/basics/test',
  '/review',
  '/review/session',
  '/trainers/signs-meaning',
  '/trainers/markings-group',
  '/trainers/regulator',
  '/tests',
  '/exam',
  '/stats',
  '/settings',
  '/sources',
];

test('a GitHub Pages-like host answers known routes with 200', async ({ request }) => {
  for (const path of DEEP_LINKS) {
    const response = await request.get(`${origin}${path}`, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
  }
  expect((await request.get(`${origin}/no-such-page`)).status()).toBe(404);
});

test('first visits to deep links render without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const visits: [string, string | RegExp][] = [
    ['/rules/10', /Початок руху та зміна його напрямку/],
    ['/signs/2.1', 'Дати дорогу'],
    ['/modules/basics', 'Загальні положення і терміни'],
    ['/welcome', 'Вивчайте ПДР крок за кроком'],
  ];
  for (const [path, heading] of visits) {
    const response = await page.goto(`${origin}${path}`);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await expect(page).toHaveTitle('Вивчайте ПДР крок за кроком — ПДР з нуля');
  expect(errors).toEqual([]);
});

test('an unknown address still shows the not-found page', async ({ page }) => {
  const response = await page.goto(`${origin}/rules/99/extra`);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Сторінку не знайдено' })).toBeVisible();
});

test('every known route gets its own title and description', async ({ request }) => {
  const pages: [string, string, RegExp][] = [
    ['/settings', 'Налаштування — ПДР з нуля', /розмір тексту/],
    ['/sources', 'Джерела та ліцензії — ПДР з нуля', /ліцензії/],
    ['/signs/2.1', 'Дати дорогу — ПДР з нуля', /^Знак 2\.1/],
    ['/rules/10', '10. Початок руху та зміна його напрямку — ПДР з нуля', /^Розділ 10/],
  ];
  for (const [path, title, description] of pages) {
    const html = await (await request.get(`${origin}${path}`)).text();
    expect(html, path).toContain(`<title>${title}</title>`);
    const content = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(content, path).toMatch(description);
  }
});
