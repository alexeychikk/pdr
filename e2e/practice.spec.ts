import AxeBuilder from '@axe-core/playwright';
import { DAYTIME, fixDaytime } from './clock';
import { expect, test, type Page } from './fixtures';
import { emptyProgress, moduleIds, openWithProgress } from './progress';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lets transitions settle: a colour caught mid-transition fails contrast checks in WebKit. */
const ANIMATIONS_FINISHED =
  'Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined)))';

async function expectAccessible(page: Page) {
  await page.evaluate(ANIMATIONS_FINISHED);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

async function flip(page: Page) {
  await page.keyboard.press('Space');
  await expect(page.locator('[data-flipped="true"] [tabindex="-1"]')).toBeFocused();
}

test('flashcards: a known card comes back on the day FSRS scheduled it', async ({ page }) => {
  await fixDaytime(page);
  await page.goto('/review/session?deck=glossary');
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  const answer = page.locator('[data-flipped="true"]');
  await expect(answer.getByRole('link', { name: 'п. 1.10' })).toBeVisible();
  const label = await page.getByRole('button', { name: '✓ Знаю' }).locator('..').innerText();
  const days = Number(/через (\d+) д/.exec(label)?.[1]);
  expect(days).toBeGreaterThan(0);
  await page.getByRole('button', { name: '✓ Знаю' }).click();
  await page.getByRole('link', { name: 'Завершити повторення' }).click();
  await expect(page.getByText('На сьогодні все повторено ✓')).toBeVisible();

  await fixDaytime(page, new Date(DAYTIME.getTime() + (days - 1) * DAY_MS));
  await page.reload();
  await expect(page.getByText('На сьогодні все повторено ✓')).toBeVisible();

  await fixDaytime(page, new Date(DAYTIME.getTime() + days * DAY_MS));
  await page.reload();
  await expect(page.getByText(/^1\s*до повторення$/)).toBeVisible();
  await page.getByRole('link', { name: 'Почати повторення' }).click();
  await expect(page.getByText('1/1', { exact: true })).toBeVisible();
  await expect(page.getByText('Що означає термін?')).toBeVisible();
});

test('flashcards: keyboard-only session within the daily new-card limit', async ({ page }) => {
  test.setTimeout(90_000);
  await fixDaytime(page);
  await page.goto('/settings');
  await page
    .getByRole('group', { name: 'Нових карток на день' })
    .getByText('5', { exact: true })
    .click();
  await page.goto('/review/session?deck=signs');
  await expect(page.getByText('1/5', { exact: true })).toBeVisible();
  await expect(page.locator('img[alt="знак для впізнавання"]')).toHaveJSProperty('complete', true);

  await flip(page);
  await expectAccessible(page);
  await page.keyboard.press('1');
  const show = page.getByRole('button', { name: 'Показати відповідь' });
  await expect(show).toBeFocused();
  await expect(page.getByText('2/6', { exact: true })).toBeVisible();
  for (let card = 2; card <= 6; card += 1) {
    await page.keyboard.press(card % 2 === 0 ? 'Enter' : 'Space');
    await expect(page.locator('[data-flipped="true"] [tabindex="-1"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('2');
  }

  const summary = page.getByRole('heading', { name: 'Повторення завершено ✓' });
  await expect(summary).toBeFocused();
  await expect(page.getByText('Знаю 5 · Не знаю 1 · +6 XP')).toBeVisible();
  await expect(page.getByText(/^Наступне повторення: .+, \d+ карт/)).toBeVisible();

  await page.getByRole('link', { name: 'До практики' }).click();
  await expect(page.getByText(/Ліміт нових карток на сьогодні вичерпано/)).toBeVisible();
  await expect(page.getByText(/Нові картки можна взяти з колоди/)).toBeHidden();
  await page.getByRole('link', { name: /^Терміни/ }).click();
  await expect(page.getByText('На сьогодні все повторено 🎉')).toBeVisible();
  await page.getByRole('link', { name: 'налаштуваннях' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test('trainers: a wrong answer returns in today’s review and leads the next quiz', async ({
  page,
}) => {
  await fixDaytime(page);
  await page.goto('/review');
  await expect(page.getByText(/Картки з’являться після перших уроків/)).toBeVisible();

  await page.goto('/trainers/signs-group?group=2');
  await page.getByText('Попереджувальні знаки', { exact: true }).click();
  await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
  await expect(page.getByText('✕ Неправильно')).toBeVisible();
  const missed = await page.getByText(/^2\.\d+ «[^»]+»$/).innerText();

  await page.goto('/review');
  await expect(page.getByText(/^1\s*до повторення$/)).toBeVisible();

  await page.goto('/trainers/signs-meaning?group=2');
  await page.locator('form label').first().click();
  await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
  await expect(page.getByText(missed, { exact: true }).first()).toBeVisible();
});

test.describe('local day boundary', () => {
  test.use({ timezoneId: 'Europe/Kyiv' });

  test('today’s review counts turn to the new day at local midnight', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-06-10T20:58:00Z') });
    const progress = emptyProgress(new Date('2026-06-10T08:00:00Z'));
    progress.modules[moduleIds[0] ?? ''] = { startedAt: '2026-06-10T08:00:00.000Z' };
    progress.daily['2026-06-10'] = { xp: 20, answered: 0, correct: 0, reviews: 20, newItems: 20 };
    progress.srs['sign:2.1'] = {
      due: '2026-06-11T06:00:00.000Z',
      stability: 4,
      difficulty: 5,
      elapsedDays: 3,
      scheduledDays: 4,
      learningSteps: 0,
      reps: 3,
      lapses: 0,
      state: 2,
      lastReview: '2026-06-07T06:00:00.000Z',
    };
    await openWithProgress(page, '/review', progress);
    await expect(page.getByText('На сьогодні все повторено ✓')).toBeVisible();
    await expect(page.getByText(/Ліміт нових карток на сьогодні вичерпано/)).toBeVisible();

    await page.clock.runFor('03:00');
    await expect(page.getByText(/^1\s*до повторення$/)).toBeVisible();
    await expect(page.getByText(/^20 нових на сьогодні/)).toBeVisible();
  });
});

test('trainers: a flashing signal blinks unless reduced motion is requested', async ({ page }) => {
  await page.goto('/trainers/traffic-light');
  await page
    .locator('label')
    .filter({ hasText: /^Червоний миготливий сигнал$/ })
    .click();
  await expect(page.getByRole('radio', { name: 'Червоний миготливий сигнал' })).toBeChecked();
  const image = page.locator('img[data-flashing="true"]');
  await expect(image).toHaveCSS('animation-name', /flash/);
  await expect(page.getByText('Сигнал миготить')).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(image).toHaveCSS('animation-name', 'none');
  await expect(page.getByText('Сигнал миготить')).toBeVisible();
});

test('trainers: a traffic-light quiz runs on the keyboard alone', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    localStorage.setItem('pdr.theme', 'dark');
  });
  await page.goto('/trainers/traffic-light?mode=quiz');
  const title = page.getByRole('heading', { level: 1, name: 'Світлофор: перевірте себе' });
  for (let round = 1; round <= 10; round += 1) {
    await expect(page.getByText(`${String(round)}/10`, { exact: true })).toBeVisible();
    if (round > 1) await expect(title).toBeFocused();
    await page.keyboard.press('3');
    await expect(page.getByRole('radio', { name: 'Ні, рух заборонено' })).toBeChecked();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/^(✓ Правильно!|✕ Неправильно)/)).toBeFocused();
    if (round === 1) await expectAccessible(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Вікторину завершено' })).toBeFocused();
  await expect(page.getByText(/^Правильно \d+ з 10/)).toBeVisible();
  await page.getByRole('button', { name: 'Ще раз' }).click();
  await expect(page.getByText('1/10', { exact: true })).toBeVisible();
});

test('trainers: regulator directions toggle with digits and check with Enter', async ({ page }) => {
  await page.goto('/trainers/regulator?mode=quiz');
  await expect(page.getByText('1/10', { exact: true })).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByRole('checkbox', { name: 'Праворуч' })).toBeChecked();
  await page.keyboard.press('3');
  await expect(page.getByRole('checkbox', { name: 'Праворуч' })).not.toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^(✓ Правильно!|✕ Неправильно)/)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('2/10', { exact: true })).toBeVisible();
});

test('signals page lists every signal with its picture and rule links', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/signals#reg-arm-raised');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const images = page.locator('main li[id] > img');
  await expect(images).toHaveCount(35);
  await images.evaluateAll((elements) => {
    for (const element of elements) (element as { loading: string }).loading = 'eager';
  });
  await expect
    .poll(() =>
      images.evaluateAll(
        (elements) =>
          elements.filter((element) => {
            const image = element as { complete: boolean; naturalWidth: number };
            return !image.complete || image.naturalWidth === 0;
          }).length,
      ),
    )
    .toBe(0);
  await expect(page.getByRole('link', { name: 'п. 8.8' }).first()).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 4, name: 'Червоний сигнал', exact: true }),
  ).toBeVisible();
  await expectAccessible(page);
});
