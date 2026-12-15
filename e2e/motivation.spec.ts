import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import {
  activity,
  completedCourse,
  dayKey,
  emptyProgress,
  lessonIds,
  openWithProgress,
  type SeedProgress,
} from './progress';
import { completeLesson } from './quiz';

async function expectNoViolations(page: Page, screen: string): Promise<void> {
  await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    violations.map(
      (violation) =>
        `${screen}: ${violation.id} — ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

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
  await expect(dialog.getByText('Перший урок', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Чудово' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('link', { name: /Серія: 1 день поспіль/ })).toBeVisible();
  await expect(dialog).toBeHidden();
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

test('an achievement unlocked in a session is celebrated after a reload', async ({ page }) => {
  await page.goto('/modules/basics');
  await page.getByRole('link', { name: 'Навіщо потрібні Правила' }).click();
  await completeLesson(page);
  await page.reload();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/');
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

test.describe('local day boundaries', () => {
  test.use({ timezoneId: 'Europe/Kyiv' });

  test('the dashboard and the streak chip turn to the new day at local midnight', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-06-10T20:58:00Z') });
    const progress = emptyProgress(new Date('2026-06-10T20:00:00Z'));
    progress.daily['2026-06-09'] = activity(20);
    progress.daily['2026-06-10'] = activity(60);
    await openWithProgress(page, '/', progress);
    const goal = page.getByRole('region', { name: 'Щоденна мета' });
    await expect(goal.getByText('Мету виконано ✓')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Серія: 2 дні поспіль. Статистика' }),
    ).toBeVisible();

    await page.clock.runFor('03:00');
    await expect(goal.getByRole('img', { name: 'Щоденна мета: 0 з 50 XP' })).toBeVisible();
    await expect(goal.getByText('ще 50 XP')).toBeVisible();
    await expect(goal.getByText('Займіться сьогодні, щоб не втратити серію')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Серія: 2 дні поспіль. Статистика' }),
    ).toBeVisible();

    await page.clock.fastForward('24:00:00');
    await expect(goal.getByText('Серія ще не почалась')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Серія: 0 днів поспіль. Статистика' }),
    ).toBeVisible();
  });
});

/** Opens the dashboard with the progress and closes the celebration of what it unlocks. */
async function openDashboard(page: Page, progress: SeedProgress): Promise<void> {
  await openWithProgress(page, '/', progress);
  const dialog = page.getByRole('dialog', { name: /Нов(е|і) досягнен/ });
  await dialog.getByRole('button', { name: 'Чудово' }).click();
  await expect(dialog).toBeHidden();
}

test('the next step follows the learner through every stage', async ({ page }) => {
  const step = page.getByRole('region', { name: /Продовжити|Курс пройдено/ });
  const basics = lessonIds('basics');
  const midModule = emptyProgress();
  for (const id of basics.slice(0, 3)) midModule.lessons[id] = midModule.createdAt;
  await openDashboard(page, midModule);
  await expect(step.getByText(`Урок 4 з ${String(basics.length)}`)).toBeVisible();
  await expect(step.getByRole('link', { name: /Продовжити/ })).toHaveAttribute(
    'href',
    `/modules/basics/lessons/${basics[3] ?? ''}`,
  );

  const lessonsDone = emptyProgress();
  for (const id of basics) lessonsDone.lessons[id] = lessonsDone.createdAt;
  await openDashboard(page, lessonsDone);
  await expect(step.getByRole('link', { name: /Пройти тест модуля/ })).toHaveAttribute(
    'href',
    '/modules/basics/test',
  );

  const withMistake = completedCourse();
  withMistake.mistakes['basics.q-obstacle-created'] = { addedAt: withMistake.createdAt, streak: 0 };
  withMistake.mistakes['basics.q-retired-question'] = { addedAt: withMistake.createdAt, streak: 0 };
  await openDashboard(page, withMistake);
  await expect(step.getByText('У роботі над помилками 1 питання')).toBeVisible();
  await expect(step.getByRole('link', { name: /Розібрати/ })).toHaveAttribute('href', '/mistakes');

  const reviewDue = completedCourse();
  reviewDue.mistakes['basics.q-retired-question'] = { addedAt: reviewDue.createdAt, streak: 0 };
  await openDashboard(page, reviewDue);
  await expect(step.getByRole('link', { name: /Почати повторення/ })).toHaveAttribute(
    'href',
    '/review/session',
  );

  const allDone = completedCourse();
  allDone.settings.newCardsPerDay = 0;
  await openDashboard(page, allDone);
  await step.getByRole('link', { name: /Пройти іспит/ }).click();
  await expect(page).toHaveURL(/\/exam$/);
});

test('reaching the daily goal is announced once and shown on the dashboard', async ({ page }) => {
  const today = new Date(2026, 2, 10, 12);
  await page.clock.setFixedTime(today);
  const progress = emptyProgress(today);
  progress.settings.dailyGoalXp = 20;
  progress.daily[dayKey(today)] = activity(19);
  await openWithProgress(page, '/review/session?deck=glossary', progress);
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  await page.getByRole('button', { name: '✓ Знаю' }).click();
  await expect(page.getByText('Щоденну мету виконано!')).toBeVisible();
  await page.getByRole('button', { name: 'Показати відповідь' }).click();
  await page.getByRole('button', { name: '✓ Знаю' }).click();
  await expect(page.getByText('Щоденну мету виконано!')).toHaveCount(1);

  await page.goto('/');
  const goal = page.getByRole('region', { name: 'Щоденна мета' });
  await expect(goal.getByRole('img', { name: 'Щоденна мета: 21 з 20 XP' })).toBeVisible();
  await expect(goal.getByText('Мету виконано ✓')).toBeVisible();
  await page.goto('/achievements');
  await expect(page.getByText('21 XP', { exact: true })).toBeVisible();
});

function activeLearner(today: Date): SeedProgress {
  const progress = emptyProgress(today);
  progress.daily[dayKey(today, -3)] = activity(100, 20, 15, 4);
  progress.daily[dayKey(today, -1)] = activity(120, 10, 9, 0);
  progress.daily[dayKey(today)] = activity(50, 10, 6, 2);
  const questionIds = Array.from({ length: 20 }, (_, index) => `basics.q${String(index)}`);
  const attempt = (mistakes: number, passed: boolean, minutesAgo: number) => {
    const at = new Date(today.getTime() - minutesAgo * 60_000).toISOString();
    return {
      startedAt: at,
      finishedAt: at,
      questionIds,
      answers: {},
      mistakes,
      passed,
      reason: passed ? ('finished' as const) : ('too-many-mistakes' as const),
    };
  };
  progress.exams = [attempt(2, true, 60), attempt(3, false, 30)];
  progress.achievements['exam-passed'] = today.toISOString();
  return progress;
}

test('statistics add up to the stored progress and follow reset and import', async ({ page }) => {
  const today = new Date(2026, 2, 10, 12);
  await page.clock.setFixedTime(today);
  await openWithProgress(page, '/stats', activeLearner(today));
  const tiles = page.locator('dl');
  await expect(tiles.getByText('Рівень 2')).toBeVisible();
  await expect(tiles.getByText('270 XP')).toBeVisible();
  await expect(tiles.getByText('2 дні поспіль')).toBeVisible();
  await expect(tiles.getByText('Найдовша: 2 дні')).toBeVisible();
  await expect(tiles.getByText('правильних 75%')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'До рівня 3: ще 230 XP' })).toBeVisible();
  const exam = page.getByRole('region', { name: 'Готовність до іспиту' });
  await expect(exam.getByText('61%')).toBeVisible();
  await expect(exam.getByText(/Спроб: 2 · складено: 1 · пройдено модулів: 0 з 23/)).toBeVisible();
  await expect(exam.getByText('Остання спроба: 17/20 ✕ не складено')).toBeVisible();
  await expect(exam.getByRole('link', { name: /Історія спроб/ })).toHaveAttribute('href', '/exam');
  await page.goto('/achievements');
  await expect(page.getByText('Отримано 1 з 14')).toBeVisible();
  await expect(page.getByText('Рівень 2 · ще 230 XP до рівня 3')).toBeVisible();

  await page.goto('/settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Експортувати прогрес' }).click();
  const file = await readFile(await (await downloadPromise).path());
  await page.getByRole('button', { name: 'Скинути весь прогрес' }).click();
  const resetDialog = page.getByRole('dialog', { name: 'Скинути весь прогрес?' });
  await resetDialog.getByLabel(/Введіть СКИНУТИ/).fill('СКИНУТИ');
  await resetDialog.getByRole('button', { name: 'Скинути' }).click();
  await expect(resetDialog).toBeHidden();
  await page.goto('/stats');
  await expect(tiles.getByText('0 XP')).toBeVisible();
  await expect(tiles.getByText('ще немає')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Готовність до іспиту' }).getByText(/Ще не складали іспит/),
  ).toBeVisible();
  await page.goto('/achievements');
  await expect(page.getByText('Отримано 0 з 14')).toBeVisible();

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
  await expect(page.getByRole('dialog', { name: 'Замінити прогрес?' })).toBeHidden();
  await page.goto('/stats');
  await expect(tiles.getByText('270 XP')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Готовність до іспиту' }).getByText('61%'),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

for (const theme of ['light', 'dark'] as const) {
  test(`motivation screens have no axe violations (${theme} theme)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((value) => {
      localStorage.setItem('pdr.theme', value);
    }, theme);
    const progress = activeLearner(new Date());
    progress.mistakes['basics.q-obstacle-created'] = { addedAt: progress.createdAt, streak: 0 };
    progress.questions['sign:2.1'] = {
      attempts: 6,
      correct: 2,
      lastAnsweredAt: progress.createdAt,
      lastCorrect: false,
    };
    await openWithProgress(page, '/', progress);
    await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
    await expectNoViolations(page, 'dashboard');
    await page.goto('/stats');
    await expect(page.getByRole('heading', { level: 1, name: 'Статистика' })).toBeVisible();
    await expectNoViolations(page, 'statistics');
    await page.goto('/achievements');
    await expect(page.getByRole('heading', { level: 1, name: 'Досягнення' })).toBeVisible();
    await expectNoViolations(page, 'achievements');

    progress.lessons['basics.why-rules'] = progress.createdAt;
    await openWithProgress(page, '/achievements', progress);
    await expect(page.getByRole('dialog', { name: 'Нове досягнення!' })).toBeVisible();
    await expectNoViolations(page, 'celebration');
  });
}
