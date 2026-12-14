import { expect, test } from '@playwright/test';

test('course map loads and navigates to the rules', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Модулі курсу' }).getByText('Заблоковано').first(),
  ).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Основна навігація' })
    .getByRole('link', { name: 'Правила' })
    .click();
  await expect(page).toHaveURL(/\/rules$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Правила дорожнього руху' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /Загальні положення/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('deep links render the app shell', async ({ page }) => {
  await page.goto('/signs/2.1');
  await expect(page.getByRole('heading', { level: 1, name: 'Дорожній знак' })).toBeVisible();
});

test('theme follows the stored preference and the settings switch', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('pdr.theme', 'dark');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Світла', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
