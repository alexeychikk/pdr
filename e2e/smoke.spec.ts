import { expect, test } from '@playwright/test';

test('course map loads and navigates to the rules', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Правила' }).click();
  await expect(page).toHaveURL(/\/rules$/);
  expect(errors).toEqual([]);
});

test('deep links render the app shell', async ({ page }) => {
  await page.goto('/signs/2.1');
  await expect(page.getByRole('heading', { level: 1, name: 'Дорожній знак' })).toBeVisible();
});

test('theme follows the stored preference before first paint', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pdr.theme', 'dark');
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
