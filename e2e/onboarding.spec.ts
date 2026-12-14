import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('a first-time learner is welcomed once, picks a goal and starts the first lesson', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Вивчайте ПДР крок за кроком' }),
  ).toBeVisible();

  const goals = page.getByRole('group', { name: 'Скільки часу на день?' });
  await expect(goals.getByRole('radio', { name: /Звичайно/ })).toBeChecked();
  await goals.getByRole('radio', { name: /Звичайно/ }).focus();
  await page.keyboard.press('ArrowUp');
  await expect(goals.getByRole('radio', { name: /Легко/ })).toBeChecked();

  await page.getByRole('link', { name: 'Почати перший урок' }).click();
  await expect(page).toHaveURL(/\/modules\/basics\/lessons\//);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Щоденна мета: 0 з 20 XP' })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('radio', { name: '5 хв · 20 XP' })).toBeChecked();
});

test('"look around first" skips the welcome for good', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Спершу роздивлюся' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
});

test('a deep link opens its screen without the welcome detour', async ({ page }) => {
  await page.goto('/rules/10');
  await expect(page.getByRole('heading', { level: 1, name: /^10\. Початок руху/ })).toBeVisible();
  await expect(page).toHaveURL(/\/rules\/10$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
});
