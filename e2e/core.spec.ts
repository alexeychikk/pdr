import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from './fixtures';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('reader: anchor links, cross references and glossary terms', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/rules/10#p10.6');
  await expect(page.getByRole('heading', { level: 1, name: /^10\. Початок руху/ })).toBeVisible();
  const point = page.getByRole('article', { name: '10.6' });
  await expect(point).toBeInViewport();

  await point.getByRole('link', { name: '10.4' }).click();
  await expect(page).toHaveURL(/\/rules\/10#p10\.4$/);
  const target = page.getByRole('article', { name: '10.4' });
  await expect(target).toHaveClass(/highlighted/);
  await expect(target).toBeInViewport();

  const term = page.getByRole('article', { name: '10.1' }).locator('button[aria-expanded]').first();
  await term.click();
  const dialog = page.getByRole('dialog', { name: /^Термін/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: /п\.\s1\.10/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test('reader: sign references open a sign card', async ({ page }) => {
  await page.goto('/rules/33');
  const chip = page.getByRole('button', { name: /2\.1 «Дати дорогу»/ }).first();
  await chip.click();
  const card = page.getByRole('dialog', { name: /Знак 2\.1/ });
  await expect(card).toBeVisible();
  await expect(card.getByRole('img', { name: /Знак 2\.1/ })).toBeVisible();
});

test('search finds a rule with highlighted matches', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Пошук' }).click();
  await page.getByLabel('Пошук у правилах, знаках, термінах і уроках').fill('перестроювання');
  const points = page.getByRole('region', { name: 'Пункти правил' });
  await expect(points.locator('mark').first()).toBeVisible();
  await points.getByRole('link', { name: /п\. 10\.3/ }).click();
  await expect(page).toHaveURL(/\/rules\/10#p10\.3$/);
  await expect(page.getByRole('article', { name: '10.3' })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('bookmarks and read marks persist; export → reset → import restores them', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/rules/2');
  await page.getByRole('button', { name: 'Закладка на п. 2.1', exact: true }).click();
  await page.getByRole('button', { name: 'Позначити розділ прочитаним' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Закладка на п. 2.1', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /Прочитано ✓/ })).toBeVisible();

  await page.goto('/settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Експортувати прогрес' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^pdr-progress-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await readFile(await download.path());

  await page.getByRole('button', { name: 'Скинути весь прогрес' }).click();
  const resetDialog = page.getByRole('dialog', { name: 'Скинути весь прогрес?' });
  await expect(resetDialog.getByRole('button', { name: 'Скинути' })).toBeDisabled();
  await resetDialog.getByLabel(/Введіть СКИНУТИ/).fill('СКИНУТИ');
  await resetDialog.getByRole('button', { name: 'Скинути' }).click();
  await page.goto('/bookmarks');
  await expect(page.getByText('Закладок поки немає.', { exact: false })).toBeVisible();

  await page.goto('/settings');
  await page.getByLabel('Файл прогресу для імпорту').setInputFiles({
    name: 'progress.json',
    mimeType: 'application/json',
    buffer: file,
  });
  await page
    .getByRole('dialog', { name: 'Замінити прогрес?' })
    .getByRole('button', { name: 'Замінити' })
    .click();
  await page.goto('/bookmarks');
  await expect(page.getByRole('link', { name: /п\. 2\.1/ })).toBeVisible();
  await page.goto('/rules');
  await expect(
    page.getByRole('listitem').getByRole('link', { name: /Обов.язки і права водіїв/ }),
  ).toContainText('прочитано ✓');
  expect(errors).toEqual([]);
});

test('works offline after the first visit', async ({ page, context }) => {
  test.slow();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
  await expect(page.getByText('Застосунок доступний без інтернету')).toBeVisible({
    timeout: 60_000,
  });
  await expect.poll(() => page.evaluate('Boolean(navigator.serviceWorker.controller)')).toBe(true);

  await context.setOffline(true);
  await page.goto('/rules/16#p16.11');
  await expect(page.getByRole('article', { name: '16.11' })).toBeVisible();
  await page.goto('/search?q=обгін');
  await expect(page.getByRole('region', { name: 'Пункти правил' })).toBeVisible();
  await page.goto('/rules/33');
  await page
    .getByRole('button', { name: /2\.1 «Дати дорогу»/ })
    .first()
    .click();
  await expect(
    page.getByRole('dialog', { name: /Знак 2\.1/ }).getByRole('img', { name: /Знак 2\.1/ }),
  ).toHaveJSProperty('complete', true);
  await page.goto('/signs/2.1');
  await expect(page.getByRole('img', { name: /Знак 2\.1/ }).first()).toHaveJSProperty(
    'complete',
    true,
  );
  await page.goto('/modules/basics/lessons/basics.why-rules');
  await expect(page.getByText('Навіщо потрібні Правила').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Далі', exact: true })).toBeVisible();
  await page.goto('/exam');
  await page.getByRole('button', { name: 'Почати іспит' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 1 з 20' })).toBeVisible();
  await context.setOffline(false);
});

test('settings: sources and licenses page is reachable with the keyboard', async ({ page }) => {
  await page.goto('/settings');
  const link = page.getByRole('link', { name: 'Джерела та ліцензії' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Джерела та ліцензії' })).toBeVisible();
  const table = page.getByRole('table', { name: 'Файли з атрибуцією' });
  await expect(table.getByRole('row')).toHaveCount(21);
  await expect(
    table.getByRole('link', { name: /UA road sign 7\.25 \(2021\)\.svg/ }),
  ).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:UA_road_sign_7.25_(2021).svg');
  const overflow = await page.evaluate(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  );
  expect(overflow).toBe(0);
});
