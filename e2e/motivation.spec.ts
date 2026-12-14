import { expect, test, type Page } from '@playwright/test';
import { completeLesson } from './quiz';

async function seedSignAnswers(page: Page) {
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
}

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
  await seedSignAnswers(page);
  await page.reload();
  const weak = page.getByRole('region', { name: 'Найслабші теми' });
  await expect(weak.getByText('Знаки пріоритету')).toBeVisible();
  await expect(weak.getByText('Попереджувальні знаки')).toBeHidden();
  await weak.getByRole('link', { name: 'Тренувати: Знаки пріоритету' }).click();
  await expect(page).toHaveURL(/\/trainers\/signs-meaning\?group=2$/);
});

test('statistics tiles hold only terms and descriptions', async ({ page }) => {
  await page.goto('/stats');
  await expect(page.getByRole('heading', { name: 'Статистика', level: 1 })).toBeVisible();
  await expect(page.locator('dl > div').first()).toBeVisible();
  await expect(page.locator('dl > div > :not(dt, dd)')).toHaveCount(0);
});

test('statistics fit narrow screens without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/stats');
  await seedSignAnswers(page);
  await page.reload();
  await expect(page.getByRole('table', { name: 'Точність за групами знаків' })).toBeVisible();
  const overflow = await page
    .locator('html')
    .evaluate(
      (root: { scrollWidth: number; clientWidth: number }) => root.scrollWidth - root.clientWidth,
    );
  expect(overflow).toBe(0);
});
