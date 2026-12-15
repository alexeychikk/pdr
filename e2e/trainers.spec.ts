import { fixDaytime } from './clock';
import { expect, test, type Page } from './fixtures';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function answerAll(page: Page, pick: () => Promise<void>, rounds = 10) {
  for (let round = 0; round < rounds; round += 1) {
    await expect(page.getByText(`${String(round + 1)}/${String(rounds)}`)).toBeVisible();
    await pick();
    const next = page.getByRole('button', { name: /^(Далі|Зрозуміло)$/ });
    await expect(next).toBeVisible();
    await next.click();
  }
  await expect(page.getByRole('heading', { name: 'Вікторину завершено' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await fixDaytime(page);
});

test('flashcards: daily review of a deck survives a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/review');
  await expect(page.getByRole('heading', { level: 1, name: 'Практика' })).toBeVisible();
  await page.getByRole('link', { name: /^Терміни/ }).click();
  await expect(page.getByText(/^1\/\d+$/)).toBeVisible();
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  await page.getByRole('button', { name: '✕ Не знаю' }).click();
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  await page.getByRole('button', { name: '✓ Знаю' }).click();

  await page.getByRole('link', { name: 'Завершити повторення' }).click();
  await page.reload();
  await expect(page.getByText(/^1\s*до повторення$/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('signs trainer: every sign is listed and the meaning quiz records answers', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.goto('/signs');
  const grid = page.getByRole('list', { name: 'Дорожні знаки' });
  await expect(grid.getByRole('listitem')).toHaveCount(369);
  await page.getByRole('button', { name: '2 Знаки пріоритету' }).click();
  await expect(grid.getByRole('listitem')).toHaveCount(6);

  await page.getByRole('link', { name: /Вікторина: Що означає\?/ }).click();
  await answerAll(
    page,
    async () => {
      await page.locator('form label').first().click();
      await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
    },
    6,
  );
  await page.getByRole('link', { name: /До розділу/ }).click();
  const priorityRow = page.getByRole('row', { name: /Знаки пріоритету/ });
  await expect(priorityRow.getByRole('cell').first()).toHaveText('6');
  expect(errors).toEqual([]);
});

test('signs trainer: find a sign among similar ones and open its card', async ({ page }) => {
  await page.goto('/trainers/markings-find');
  await expect(page.getByRole('img', { name: 'Варіант 6' })).toBeVisible();
  await page.goto('/signs/2.1');
  await expect(page.getByRole('heading', { level: 1, name: 'Дати дорогу' })).toBeVisible();
  await page.getByRole('button', { name: 'Додати в картки' }).click();
  await expect(page.getByText('У картках для повторення')).toBeVisible();
});

test('traffic light: explore signals and pass the quiz', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/trainers/traffic-light');
  await page.getByText('Жовтий миготливий сигнал', { exact: true }).click();
  await expect(page.getByText('! Дозволено, але з умовою')).toBeVisible();
  await page.getByText('Червоний сигнал', { exact: true }).click();
  await expect(page.getByText('✕ Рух заборонено')).toBeVisible();

  await page.getByRole('link', { name: 'Перевірити себе' }).click();
  await answerAll(page, async () => {
    await page.getByText('Ні, рух заборонено', { exact: true }).click();
    await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
  });
  expect(errors).toEqual([]);
});

test('regulator: approach sides and quiz', async ({ page }) => {
  await page.goto('/trainers/regulator');
  await page.getByText('Права рука витягнута вперед', { exact: true }).click();
  await page.getByText('Перед грудьми', { exact: true }).click();
  const directions = page.getByRole('list', { name: /Напрямки/ });
  await expect(directions.getByText('Праворуч ✓ можна')).toBeVisible();
  await expect(directions.getByText('Прямо ✕ не можна')).toBeVisible();

  await page.getByRole('link', { name: 'Перевірити себе' }).click();
  await answerAll(page, async () => {
    await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
  });
});
