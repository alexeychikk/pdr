import { expect, test, type Page } from '@playwright/test';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPagesServer } from '../scripts/pages-server';
import { chooseAnswer } from './quiz';

async function waitForServiceWorker(page: Page): Promise<void> {
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
}

/**
 * Serves a copy of `dist/` like GitHub Pages, so a test can publish a "new deployment" into it,
 * and counts the service worker's precache requests (`Sec-Fetch-Dest: empty`) in flight.
 */
async function deployCopy() {
  const root = await mkdtemp(join(tmpdir(), 'pdr-deploy-'));
  await cp(join(import.meta.dirname, '..', 'dist'), root, { recursive: true });
  const server = createPagesServer(root);
  const precache = { total: 0, inFlight: 0, peak: 0 };
  server.prependListener('request', (request: IncomingMessage, response: ServerResponse) => {
    if (request.headers['sec-fetch-dest'] !== 'empty') return;
    precache.total += 1;
    precache.inFlight += 1;
    precache.peak = Math.max(precache.peak, precache.inFlight);
    response.on('close', () => {
      precache.inFlight -= 1;
    });
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return {
    root,
    precache,
    origin: `http://localhost:${String((server.address() as AddressInfo).port)}`,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      await rm(root, { recursive: true, force: true });
    },
  };
}

test('the first visit precaches the app with parallel requests', async ({ page }) => {
  test.slow();
  const site = await deployCopy();
  try {
    await page.goto(`${site.origin}/rules`);
    await waitForServiceWorker(page);
    expect(site.precache.total).toBeGreaterThan(100);
    expect(site.precache.peak).toBeGreaterThan(2);
    await expect(page.getByText('Застосунок доступний без інтернету')).toBeVisible();
  } finally {
    await site.close();
  }
});

test('a new deployment offers an update that keeps progress and the exam in progress', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const site = await deployCopy();
  const { origin } = site;
  try {
    await page.goto(`${origin}/rules/2`);
    await page.getByRole('button', { name: 'Позначити розділ прочитаним' }).click();
    await waitForServiceWorker(page);
    await page.goto(`${origin}/exam`);
    await page.getByRole('button', { name: 'Почати іспит' }).click();
    await chooseAnswer(page);
    await page.getByRole('button', { name: 'Відповісти' }).click();
    await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
    await chooseAnswer(page);

    await appendFile(join(site.root, 'sw.js'), '\n// next deployment\n');
    await page.evaluate('navigator.serviceWorker.getRegistration().then((r) => r.update())');
    const toast = page.getByRole('status').filter({ hasText: 'Доступна нова версія' });
    await expect(toast).toBeVisible();
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('no viewport');
    await page.setViewportSize({ width: viewport.width, height: 360 });
    await page.getByRole('button', { name: 'Відповісти' }).click({ trial: true, timeout: 2000 });
    await page.setViewportSize(viewport);

    const reloaded = page.waitForEvent('load');
    await toast.getByRole('button', { name: 'Оновити' }).click();
    await reloaded;
    await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(page.getByText('Доступна нова версія')).toBeHidden();

    await page.goto(`${origin}/rules`);
    await expect(
      page.getByRole('listitem').getByRole('link', { name: /Обов.язки і права водіїв/ }),
    ).toContainText('прочитано ✓');
  } finally {
    await site.close();
  }
});

test.describe('without a service worker', () => {
  test.use({ serviceWorkers: 'block' });

  test('an information toast does not block taps on what is under it', async ({
    page,
    context,
  }) => {
    await page.goto('/rules/1');
    await expect(page.getByRole('heading', { level: 1, name: /Загальні положення/ })).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText('Офлайн — усе збережене працює')).toBeVisible();
    await context.setOffline(false);
    const toast = page.getByText('Знову онлайн');
    await expect(toast).toBeVisible();
    const box = await toast.boundingBox();
    if (!box) throw new Error('toast has no box');
    const hitInsideToast = await page.evaluate(
      `document.elementFromPoint(${String(box.x + box.width / 2)}, ${String(box.y + box.height / 2)})?.closest('[role="status"]') !== null`,
    );
    expect(hitInsideToast).toBe(false);
  });
});

test('the web app manifest makes the app installable under its base path', async ({
  page,
  request,
}) => {
  await page.goto('/rules');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new URL(href ?? '', page.url());
  const manifest = (await (await request.get(manifestUrl.href)).json()) as {
    start_url: string;
    scope: string;
    display: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };
  const siteRoot = new URL('/', page.url()).href;
  expect(new URL(manifest.start_url, manifestUrl).href).toBe(siteRoot);
  expect(new URL(manifest.scope, manifestUrl).href).toBe(siteRoot);
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual(
    expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']),
  );
  for (const icon of manifest.icons) {
    expect((await request.get(new URL(icon.src, manifestUrl).href)).status(), icon.src).toBe(200);
  }
});

test('the first visit works offline without a reload once the app says so', async ({
  page,
  context,
}) => {
  test.slow();
  await page.goto('/');
  await waitForServiceWorker(page);
  await expect(page.getByText('Застосунок доступний без інтернету')).toBeVisible();

  await context.setOffline(true);
  const nav = page.getByRole('navigation', { name: 'Основна навігація' });
  await nav.getByRole('link', { name: 'Знаки' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Дорожні знаки' })).toBeVisible();
  await nav.getByRole('link', { name: 'Іспит' }).click();
  await expect(page.getByRole('button', { name: 'Почати іспит' })).toBeVisible();
  await nav.getByRole('link', { name: 'Правила' }).click();
  await page.getByRole('link', { name: /Обов.язки і права водіїв/ }).click();
  await expect(page.getByRole('article', { name: '2.1', exact: true })).toBeVisible();
  await context.setOffline(false);
});
