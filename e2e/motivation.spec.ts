import { expect, test } from '@playwright/test';
import { completeLesson } from './quiz';

test('the dashboard leads to the next lesson; the first lesson unlocks an achievement once', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Щоденна мета: 0 з 50 XP' })).toBeVisible();
  await page
    .getByRole('region', { name: 'Продовжити' })
    .getByRole('link', { name: /Почати/ })
    .click();
  await completeLesson(page);
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto('/');
  const dialog = page.getByRole('dialog', { name: 'Нове досягнення!' });
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: /Серія: 1 день поспіль/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /Щоденна мета: [1-9]\d* з 50 XP/ })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Продовжити' }).getByRole('link', { name: /Продовжити/ }),
  ).toBeVisible();

  await page.goto('/achievements');
  await expect(page.getByText('Отримано 1 з 14')).toBeVisible();
});

test('unlocking celebrates after the session, not during it', async ({ page }) => {
  await page.goto('/modules/basics');
  await page.getByRole('link', { name: 'Навіщо потрібні Правила' }).click();
  await completeLesson(page);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('link', { name: /До модуля|До карти/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Нове досягнення!' });
  await expect(dialog.getByText('Перший урок', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Чудово' }).click();
  await expect(dialog).toBeHidden();
});

test('statistics show weak topics from real mistakes', async ({ page }) => {
  await page.goto('/stats');
  await expect(page.getByText(/Слабкі теми з’являться/)).toBeVisible();
  await page.evaluate(() => {
    const at = new Date().toISOString();
    const stats = (attempts: number, correct: number) => ({
      attempts,
      correct,
      lastAnsweredAt: at,
      lastCorrect: correct === attempts,
    });
    const progress = {
      schemaVersion: 1,
      createdAt: at,
      updatedAt: at,
      modules: {},
      lessons: {},
      readSections: {},
      bookmarks: [],
      srs: {},
      questions: { 'sign:2.1': stats(5, 1), 'sign:1.1': stats(5, 5) },
      mistakes: {},
      exams: [],
      daily: {},
      achievements: {},
      settings: { dailyGoalXp: 50, newCardsPerDay: 20 },
    };
    localStorage.setItem('pdr.progress', JSON.stringify(progress));
  });
  await page.reload();
  const weak = page.getByRole('region', { name: 'Найслабші теми' });
  await expect(weak.getByText('Знаки пріоритету')).toBeVisible();
  await expect(weak.getByText('Попереджувальні знаки')).toBeHidden();
  await weak.getByRole('link', { name: 'Тренувати: Знаки пріоритету' }).click();
  await expect(page).toHaveURL(/\/trainers\/signs-meaning\?group=2$/);
});
