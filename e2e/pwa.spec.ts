import { expect, test, type Page } from './fixtures';
import { appendFile, cp, mkdtemp, rm } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPagesServer } from '../scripts/pages-server';
import { completedCourse, openWithProgress } from './progress';
import { chooseAnswer, examQuestionsShortestFirst } from './quiz';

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

/**
 * A window height that puts the toast right below the question on screen: where its answer dock
 * would lie if the dock followed the question instead of sitting at the bottom of the window.
 */
async function heightPuttingToastBelowQuestion(page: Page, height: number): Promise<number> {
  const questionEnd = await page.locator('[data-question-id] > *').last().boundingBox();
  const toast = await page
    .getByRole('status')
    .filter({ hasText: 'Доступна нова версія' })
    .boundingBox();
  if (!questionEnd || !toast) throw new Error('no question or toast on screen');
  const toastCentreFromBottom = height - (toast.y + toast.height / 2);
  const dockButtonCentreBelowQuestion = 60;
  return Math.round(
    questionEnd.y + questionEnd.height + dockButtonCentreBelowQuestion + toastCentreFromBottom,
  );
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
    const [shortQuestion, ...others] = examQuestionsShortestFirst;
    const run = {
      startedAt: new Date().toISOString(),
      questionIds: [others.at(-1), shortQuestion, ...others.slice(0, 18)],
      answers: {},
      skipped: [],
      current: 0,
      practice: false,
    };
    await page.evaluate(`sessionStorage.setItem('pdr.exam.run', '${JSON.stringify(run)}')`);
    await page.goto(`${origin}/exam/run`);
    await chooseAnswer(page);
    await page.getByRole('button', { name: 'Відповісти' }).click();
    await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
    await chooseAnswer(page);

    await appendFile(join(site.root, 'sw.js'), '\n// next deployment\n');
    await page.evaluate('navigator.serviceWorker.getRegistration().then((r) => r.update())');
    const toast = page.getByRole('status').filter({ hasText: 'Доступна нова версія' });
    await expect(toast).toBeVisible();
    const answer = page.getByRole('button', { name: 'Відповісти' });
    await answer.click({ trial: true, timeout: 2000 });
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('no viewport');
    await page.setViewportSize({
      width: viewport.width,
      height: await heightPuttingToastBelowQuestion(page, viewport.height),
    });
    await answer.click({ trial: true, timeout: 2000 });
    await page.setViewportSize({ width: viewport.width, height: 360 });
    await answer.click({ trial: true, timeout: 2000 });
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

  test('the action docks of lessons and quizzes sit at the bottom of the window, below the toasts', async ({
    page,
  }) => {
    const dockGapToWindowBottom = async () => {
      const dock = await page.locator('[data-dock]').boundingBox();
      const height = page.viewportSize()?.height;
      if (!dock || !height) throw new Error('no dock on screen');
      return Math.abs(height - (dock.y + dock.height));
    };
    const expectDockAtBottom = () => expect.poll(dockGapToWindowBottom).toBeLessThanOrEqual(1);
    await openWithProgress(page, '/modules/basics/lessons/basics.why-rules', completedCourse());
    await expect(page.getByText('Теза')).toBeVisible();
    await expectDockAtBottom();
    await page.goto('/modules/basics/test');
    await expect(page.locator('[data-question-id]')).toBeVisible();
    await expectDockAtBottom();
    await chooseAnswer(page, false);
    const check = page.getByRole('button', { name: 'Перевірити' });
    if (await check.isVisible()) await check.click();
    await expect(page.getByRole('button', { name: 'Зрозуміло' })).toBeVisible();
    await expectDockAtBottom();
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
