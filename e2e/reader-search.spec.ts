import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

function pointBody(page: Page, pointId: string) {
  return page.getByRole('article', { name: pointId, exact: true }).locator(':scope > div').nth(1);
}

test('reader: text size persists and «go to point» scrolls to the point', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/rules/10');
  await expect(pointBody(page, '10.1')).toHaveCSS('font-size', '18px');

  const menuButton = page.getByRole('button', { name: 'Параметри читання' });
  await menuButton.click();
  await page.getByRole('button', { name: 'Збільшити текст' }).click();
  await expect(pointBody(page, '10.1')).toHaveCSS('font-size', '20px');
  await page.getByRole('button', { name: 'Збільшити текст' }).click();
  await expect(page.getByRole('button', { name: 'Збільшити текст' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.getByRole('group', { name: 'Розмір тексту' })).toContainText('22 px');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Збільшити текст' })).toBeHidden();
  await expect(menuButton).toBeFocused();

  await page.reload();
  await expect(pointBody(page, '10.1')).toHaveCSS('font-size', '22px');

  await menuButton.click();
  await page.getByRole('button', { name: 'Перейти до пункту…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Перейти до пункту' });
  const input = dialog.getByLabel('Номер пункту');
  await input.fill('99');
  await input.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('немає пункту «99»');
  await input.fill('10.6');
  await input.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/rules\/10#p10\.6$/);
  await expect(page.getByRole('article', { name: '10.6', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('rules index shows where the learner stopped reading', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/rules');
  await expect(page.getByRole('link', { name: /Ви зупинились/ })).toBeHidden();

  await page.goto('/rules/10#p10.6');
  await expect(page.getByRole('article', { name: '10.6', exact: true })).toBeInViewport();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('pdr.lastReadPoint')))
    .toBe('10.6');

  await page.goto('/rules');
  const resume = page.getByRole('link', { name: /Ви зупинились/ });
  await expect(resume).toContainText('Розділ 10, п. 10.6');
  await resume.click();
  await expect(page).toHaveURL(/\/rules\/10#p10\.6$/);
  await expect(page.getByRole('article', { name: '10.6', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('search: results work from the keyboard and recent searches are kept', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/search');
  await expect(page.getByRole('region', { name: 'Нещодавні пошуки' })).toBeHidden();

  const input = page.getByLabel('Пошук у правилах, знаках, термінах і уроках');
  await input.fill('перестроювання');
  const points = page.getByRole('region', { name: 'Пункти правил' });
  const results = points.getByRole('link');
  await expect(results.first()).toBeVisible();

  await input.press('ArrowDown');
  await expect(results.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(results.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(input).toBeFocused();

  await page.keyboard.press('ArrowDown');
  const href = await results.nth(0).getAttribute('href');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${(href ?? '').replace(/[.#?]/g, '\\$&')}$`));

  await page.goto('/search');
  const recent = page.getByRole('region', { name: 'Нещодавні пошуки' });
  await expect(recent.getByRole('link', { name: 'перестроювання' })).toBeVisible();
  await recent.getByRole('link', { name: 'перестроювання' }).click();
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(points.getByRole('link').first()).toBeVisible();

  await page.goto('/search');
  await page
    .getByRole('button', { name: 'Видалити «перестроювання» з нещодавніх пошуків' })
    .click();
  await expect(recent).toBeHidden();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Нещодавні пошуки' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('reader: the section footer links to the topic test of the section', async ({ page }) => {
  await page.goto('/rules/10');
  await page.getByRole('link', { name: 'Перевірте себе: тест за темою' }).click();
  await expect(page).toHaveURL(/\/modules\/maneuvering\/test$/);
  await expect(page.locator('[data-question-id^="maneuvering."]').first()).toBeVisible();
});
