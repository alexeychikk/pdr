import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import { checkPractice, chooseAnswer, currentQuestionId, questionData } from './quiz';

const MINUTE = 60_000;

async function startExam(page: Page, { practice = false } = {}): Promise<void> {
  await page.goto('/exam');
  if (practice) await page.getByLabel(/Показувати правильність одразу/).check();
  await page.getByRole('button', { name: 'Почати іспит' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 1 з 20' })).toBeVisible();
}

async function answer(page: Page, correct = true): Promise<void> {
  await chooseAnswer(page, correct);
  await page.getByRole('button', { name: 'Відповісти' }).click();
}

/** The digit key that picks a wrong answer of the question on screen. */
async function wrongAnswerKey(page: Page): Promise<string> {
  const question = questionData.get(await currentQuestionId(page));
  switch (question?.type) {
    case 'boolean':
      return question.answer ? 'n' : 'y';
    case 'single':
      return String(question.options.findIndex((option) => option.id !== question.answer) + 1);
    case 'multiple':
      return String(
        question.options.findIndex((option) => !question.answers.includes(option.id)) + 1,
      );
    default:
      return '';
  }
}

async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.target.join(' ') ?? ''}`)).toEqual(
    [],
  );
}

test('exam: the timer counts down, announces the last minutes and fails the run on timeout', async ({
  page,
}) => {
  await page.clock.install();
  await startExam(page);
  await answer(page);
  const timer = page.getByRole('timer');
  await expect(timer).toHaveText(/⏱ (20:00|19:[0-5]\d)/);

  await page.clock.fastForward(15 * MINUTE);
  await expect(timer).toHaveText(/⏱ 0(5:00|4:[0-5]\d)/);
  await expect(page.getByText('Залишилось 5 хвилин')).toBeAttached();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
  await expect(timer).toHaveText(/⏱ 0[45]:\d\d/);

  await page.clock.fastForward(4 * MINUTE);
  await expect(page.getByText('Залишилась 1 хвилина')).toBeAttached();
  await page.clock.fastForward(MINUTE);
  const dialog = page.getByRole('dialog', { name: 'Час вийшов' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('button', { name: 'Відповісти' })).toBeDisabled();

  await page.clock.fastForward(10 * MINUTE);
  await dialog.getByRole('button', { name: 'Подивитися результат' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  await expect(page.getByText('Час вийшов.')).toBeVisible();
  await expect(page.getByText('Час: 20:00')).toBeVisible();
  await expect(page.getByText('Помилок: 19 з 2 допустимих')).toBeVisible();
});

test('exam: the last-minute timer keeps its danger colour but stops pulsing with reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await startExam(page);
  const timer = page.getByRole('timer');
  const normalColor = String(
    await page.evaluate('getComputedStyle(document.querySelector("[role=timer]")).color'),
  );

  await page.clock.fastForward(19 * MINUTE + 30_000);
  await expect(timer).toHaveText(/⏱ 00:[0-3]\d/);
  await expect(timer).toHaveClass(/danger/);
  await expect(timer).toHaveCSS('animation-name', 'none');
  await expect(timer).not.toHaveCSS('color', normalColor);
});

test('exam: a fully answered run is not lost when the time runs out before «Завершити»', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  await startExam(page);
  for (let answered = 0; answered < 20; answered += 1) await answer(page);
  await expect(page.getByRole('dialog', { name: 'Завершити іспит?' })).toBeVisible();

  await page.clock.fastForward(25 * MINUTE);
  await expect(page.getByRole('dialog', { name: 'Час вийшов' })).toBeHidden();
  await page
    .getByRole('dialog', { name: 'Завершити іспит?' })
    .getByRole('button', { name: 'Завершити' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: '✓ Іспит складено' })).toBeVisible();
});

test('exam: draws 20 different questions from different topics', async ({ page }) => {
  await startExam(page);
  const ids: string[] = [];
  for (let index = 0; index < 20; index += 1) {
    await page.getByRole('button', { name: new RegExp(`^Питання ${String(index + 1)}:`) }).click();
    await expect(
      page.getByRole('heading', { name: `Питання ${String(index + 1)} з 20` }),
    ).toBeVisible();
    ids.push(await currentQuestionId(page));
  }
  expect(new Set(ids).size).toBe(20);
  expect(new Set(ids.map((id) => id.split('.')[0])).size).toBe(20);
});

test('exam: leaving asks for confirmation; «back» keeps the run for later', async ({ page }) => {
  await startExam(page);
  await answer(page);
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();

  await page.keyboard.press('Escape');
  const exit = page.getByRole('dialog', { name: 'Перервати іспит?' });
  await expect(exit).toBeVisible();
  await exit.getByRole('button', { name: 'Продовжити іспит' }).click();
  await expect(exit).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();

  await page.goBack();
  await expect(page.getByText('У вас є незавершений іспит.')).toBeVisible();
  await page.getByRole('button', { name: 'Продовжити іспит' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Питання 1: відповідь дана' })).toBeVisible();

  await page.getByRole('button', { name: 'Перервати іспит' }).click();
  await exit.getByRole('button', { name: 'Перервати' }).click();
  await expect(page.getByRole('button', { name: 'Почати іспит' })).toBeVisible();
  await expect(page.getByText('Ви ще не складали іспит', { exact: false })).toBeVisible();
  await page.goto('/exam/run');
  await expect(page.getByRole('button', { name: 'Почати іспит' })).toBeVisible();
});

test('exam: a run whose questions left the course is dropped instead of offered again', async ({
  page,
}) => {
  await page.goto('/exam');
  await page.evaluate(() => {
    sessionStorage.setItem(
      'pdr.exam.run',
      JSON.stringify({
        startedAt: new Date().toISOString(),
        questionIds: ['basics.retired-question'],
        answers: {},
        skipped: [],
        current: 0,
        practice: false,
      }),
    );
  });
  await page.goto('/exam/run');
  await expect(page.getByRole('button', { name: 'Почати іспит' })).toBeVisible();
  await expect(page.getByText('У вас є незавершений іспит.')).toBeHidden();
});

test('exam: the intro drops a stale run instead of offering to resume it', async ({ page }) => {
  await page.goto('/exam');
  await page.evaluate(() => {
    sessionStorage.setItem(
      'pdr.exam.run',
      JSON.stringify({
        startedAt: new Date().toISOString(),
        questionIds: ['basics.retired-question'],
        answers: {},
        skipped: [],
        current: 0,
        practice: false,
      }),
    );
  });
  await page.goto('/exam');
  await expect(page.getByRole('button', { name: 'Почати іспит' })).toBeVisible();
  await expect(page.getByText('У вас є незавершений іспит.')).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('pdr.exam.run'))).toBeNull();
});

test('exam: keyboard only, then the result opens by its link; an unknown attempt is not found', async ({
  page,
}) => {
  await startExam(page);
  const key = await wrongAnswerKey(page);
  if (key) await page.keyboard.press(key);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
  await page.getByRole('button', { name: 'Завершити', exact: true }).focus();
  await page.keyboard.press('Enter');
  const finish = page.getByRole('dialog', { name: 'Завершити іспит?' });
  await expect(finish.getByText('Без відповіді 19 з 20', { exact: false })).toBeVisible();
  await finish.getByRole('button', { name: 'Завершити' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  await expect(page.getByText('0 / 20')).toBeVisible();

  const resultUrl = page.url();
  await page.goto(resultUrl);
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  const first = page.locator('details').first();
  await first.locator('summary').click();
  await expect(first.getByText('Правильна відповідь:')).toBeVisible();
  const ruleRef = first.getByRole('button', { name: /^п\.\s/ }).first();
  await ruleRef.click();
  const point = page.getByRole('dialog', { name: /^Пункт / });
  await expect(point.getByRole('link', { name: 'Відкрити в правилах' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/exam/results/123');
  await expect(page.getByRole('heading', { level: 1, name: 'Сторінку не знайдено' })).toBeVisible();
});

test('exam and mistakes screens pass axe in the light and dark themes', async ({ page }) => {
  test.setTimeout(240_000);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/mistakes');
    await expect(page.getByRole('heading', { name: /Помилок немає/ })).toBeVisible();
    await expectNoAxeViolations(page);

    await startExam(page, { practice: true });
    await expectNoAxeViolations(page);
    for (let mistake = 0; mistake < 3; mistake += 1) {
      await answer(page, false);
      await expectNoAxeViolations(page);
      await page.getByRole('button', { name: 'Далі' }).click();
    }
    await expect(
      page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' }),
    ).toBeVisible();
    await page.locator('details').first().locator('summary').click();
    await expectNoAxeViolations(page);

    await page.goto('/exam');
    await expect(page.getByRole('list', { name: 'Історія спроб' })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto('/mistakes');
    await expect(page.getByText(/3 питання у черзі/)).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto('/mistakes/session');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Робота над помилками' }),
    ).toBeVisible();
    await expect(page.locator('[data-question-id]').first()).toBeVisible();
    await expectNoAxeViolations(page);
    await page.evaluate(() => {
      localStorage.removeItem('pdr.progress');
    });
  }
});

test('mistakes: the session summary counts only questions still in the course', async ({
  page,
}) => {
  await page.goto('/modules/basics/test');
  const wrongId = await currentQuestionId(page);
  await checkPractice(page, false);
  await page.getByRole('button', { name: 'Вийти' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти' }).click();

  await page.evaluate(() => {
    const progress = JSON.parse(localStorage.getItem('pdr.progress') ?? '{}') as {
      mistakes: Record<string, unknown>;
    };
    progress.mistakes['basics.retired-question'] = {
      addedAt: '2026-01-01T00:00:00.000Z',
      streak: 0,
    };
    localStorage.setItem('pdr.progress', JSON.stringify(progress));
  });
  await page.goto('/mistakes');
  await expect(page.getByText(/1 питання у черзі/)).toBeVisible();
  for (let round = 0; round < 2; round += 1) {
    await page.goto('/mistakes/session');
    expect(await currentQuestionId(page)).toBe(wrongId);
    await checkPractice(page);
    await page.getByRole('button', { name: 'Далі' }).click();
  }
  await expect(page.getByText('Виправлено 1 з 1, у черзі лишилось 0.')).toBeVisible();
  await page.goto('/mistakes');
  await expect(page.getByRole('heading', { level: 2, name: /Помилок немає/ })).toBeVisible();
  await expect(page).toHaveTitle('Робота над помилками — ПДР з нуля');
  await page.goto('/mistakes/session');
  await expect(page.getByRole('heading', { level: 2, name: /Помилок немає/ })).toBeVisible();
  await expect(page).toHaveTitle('Робота над помилками — ПДР з нуля');
});

test('exam: the run header fits a narrow phone with full-size controls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startExam(page, { practice: true });
  const controls = [
    page.getByRole('button', { name: 'Перервати іспит' }),
    page.getByRole('heading', { name: 'Питання 1 з 20' }),
    page.getByRole('timer'),
    page.getByRole('button', { name: 'Завершити', exact: true }),
  ];
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
  }
  const close = await controls[0]?.boundingBox();
  expect(close?.width).toBeGreaterThanOrEqual(44);
});
