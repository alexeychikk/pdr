import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Sources of the article images that fail to load or lack an `alt` attribute. */
const BROKEN_IMAGES = `(async () => {
  const images = [...document.querySelectorAll('article img')];
  for (const image of images) image.loading = 'eager';
  await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
  return images
    .filter((image) => !image.naturalWidth || !image.hasAttribute('alt'))
    .map((image) => image.src);
})()`;

function point(page: Page, pointId: string) {
  return page.getByRole('article', { name: pointId, exact: true });
}

test('reader: a note printed between sub-items stays with its sub-item', async ({ page }) => {
  await page.goto('/rules/31#p31.4.7');
  const items = point(page, '31.4.7').getByRole('listitem');
  const windscreen = items.filter({ hasText: /^в\)/ });
  await expect(windscreen).toContainText('ПриміткаНа верхній частині вітрового скла');
  const firstAid = items.filter({ hasText: /^є\)/ });
  await expect(firstAid).toContainText('Примітки1. Тип, марка');
  await expect(items.filter({ hasText: /^ї\)/ })).not.toContainText('Примітк');
  await expect(point(page, '31.4.7').locator(':scope > div > aside')).toHaveCount(0);
});

test('reader: every section opens with its illustrations and section neighbours', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  for (let section = 1; section <= 35; section += 1) {
    await page.goto(`/rules/${String(section)}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      new RegExp(`^${String(section)}\\. `),
    );
    const pager = page.getByRole('navigation', { name: 'Сусідні розділи' });
    await expect(pager.getByRole('link')).toHaveCount(section === 1 || section === 35 ? 1 : 2);
    const brokenImages = await page.evaluate(BROKEN_IMAGES);
    expect(brokenImages, `section ${String(section)}`).toEqual([]);
  }
  await page.getByRole('navigation', { name: 'Сусідні розділи' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/rules\/34$/);
  expect(errors).toEqual([]);
});

test('reader: a glossary term opens as a popover, a bottom sheet on phones', async ({
  page,
}, testInfo) => {
  await page.goto('/rules/14');
  const term = point(page, '14.2').getByRole('button', { name: 'обгону', exact: true });
  await term.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /^Термін/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(term).toBeFocused();
  await term.click();
  await expect(dialog).toBeVisible();
  const viewport = page.viewportSize();
  if (testInfo.project.name === 'mobile' && viewport) {
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox();
        return box && { bottom: Math.round(box.y + box.height), width: Math.round(box.width) };
      })
      .toEqual({ bottom: viewport.height, width: viewport.width });
  }
  await dialog.getByRole('link', { name: 'Глосарій' }).click();
  await expect(page).toHaveURL(/\/glossary#obhin$/);
  await expect(page.locator('#obhin')).toBeInViewport();
});

test('glossary: filter terms, empty result and the link to point 1.10', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/glossary');
  const filter = page.getByLabel('Фільтр термінів');
  await filter.fill('перехрест');
  await expect(page.getByRole('term')).toHaveText(['Перехрестя']);
  await filter.fill('щось неіснуюче');
  await expect(page.getByText('Термінів за запитом «щось неіснуюче» немає.')).toBeVisible();
  await filter.fill('');
  await page.getByRole('link', { name: 'пункту 1.10' }).click();
  await expect(page).toHaveURL(/\/rules\/1#p1\.10$/);
  await expect(point(page, '1.10')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('bookmarks: add from the reader, undo, open the point, remove to the empty state', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/bookmarks');
  await expect(page.getByText('Закладок поки немає.')).toBeVisible();

  await page.goto('/rules/16#p16.11');
  const bookmark = page.getByRole('button', { name: 'Закладка на п. 16.11', exact: true });
  await bookmark.click();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Додано в закладки')).toBeVisible();
  await page.getByRole('button', { name: 'Скасувати' }).click();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'false');
  await bookmark.click();

  await page.goto('/bookmarks');
  const link = page.getByRole('link', { name: /п\. 16\.11 · Розділ 16/ });
  await expect(link).toContainText('нерівнозначних доріг');
  await link.click();
  await expect(page).toHaveURL(/\/rules\/16#p16\.11$/);
  await expect(point(page, '16.11')).toBeInViewport();

  await page.goto('/bookmarks');
  await page.getByRole('button', { name: 'Видалити закладку: п. 16.11 · Розділ 16' }).click();
  await expect(page.getByText('Закладок поки немає.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('search: point numbers, sign codes, word forms, terms and no results', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/rules');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('/');
  await expect(page).toHaveURL(/\/search$/);
  const input = page.getByLabel('Пошук у правилах, знаках, термінах і уроках');
  await expect(input).toBeFocused();

  const points = page.getByRole('region', { name: 'Пункти правил' });
  const catalog = page.getByRole('region', { name: 'Знаки й розмітка' });
  const terms = page.getByRole('region', { name: 'Терміни' });

  await input.fill('10.3');
  await expect(points.getByRole('link').first()).toContainText('п. 10.3');

  await input.fill('2.1');
  await expect(catalog.getByRole('link').first()).toContainText('Знак 2.1 «Дати дорогу»');
  await expect(points.getByRole('link').first()).toContainText('п. 2.1');

  await input.fill('обгону');
  await expect(points.getByRole('link', { name: /п\. 14\.2/ })).toBeVisible();

  await input.fill('автомагістраль');
  await expect(terms.getByRole('link').first()).toContainText('Автомагістраль');

  await input.fill('ґзщфшх');
  await expect(page.getByText('За запитом «ґзщфшх» нічого не знайдено')).toBeVisible();
  expect(errors).toEqual([]);
});

test('signs and markings: groups, card with official text and related rule points', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/signs');
  await page.getByRole('group', { name: 'Група' }).getByRole('button', { name: /^2 / }).click();
  await expect(page).toHaveURL(/\/signs\?group=2$/);
  await page.getByRole('link', { name: /2\.1.*Дати дорогу/ }).click();
  await expect(page).toHaveURL(/\/signs\/2\.1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Дати дорогу');
  await expect(page.getByRole('img', { name: 'Знак 2.1 «Дати дорогу»' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Офіційний текст' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Сусідні в групі' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/signs\/2\.2$/);

  await page.goto('/markings');
  await page
    .getByRole('group', { name: 'Група' })
    .getByRole('button', { name: /Вертикальна/ })
    .click();
  await expect(page.getByRole('link', { name: /^1\.1\b/ })).toHaveCount(0);
  await page.goto('/markings/1.1');
  await expect(page.getByRole('img', { name: /^Розмітка 1\.1 «/ })).toBeVisible();
  const related = page.getByRole('link', { name: /^п\. \d/ }).first();
  const label = (await related.textContent()) ?? '';
  await related.click();
  const pointId = label.replace('п. ', '');
  await expect(point(page, pointId)).toBeInViewport();
  expect(errors).toEqual([]);
});

test.describe('reference screens have no axe violations', () => {
  const SCREENS = [
    '/rules/8',
    '/rules/31',
    '/glossary',
    '/bookmarks',
    '/search?q=обгін',
    '/signs/2.1',
    '/markings',
    '/markings/1.1',
  ];
  for (const theme of ['light', 'dark']) {
    for (const path of SCREENS) {
      test(`${path} (${theme} theme)`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.addInitScript((value) => {
          localStorage.setItem('pdr.theme', value);
        }, theme);
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((violation) => violation.id)).toEqual([]);
      });
    }
  }
});
