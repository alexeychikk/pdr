import { expect, test, type Page } from '@playwright/test';
import {
  answerPractice,
  checkPractice,
  chooseAnswer,
  completeLesson,
  currentQuestionId,
} from './quiz';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('a beginner completes the first module and unlocks the next one', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto('/modules/basics');
  await page.getByRole('link', { name: 'Навіщо потрібні Правила' }).click();
  await expect(page.getByRole('navigation', { name: 'Основна навігація' })).toBeHidden();
  await expect(page.getByText('1/9')).toBeVisible();

  await page.getByRole('button', { name: 'Далі', exact: true }).click();
  await page.getByRole('button', { name: 'Далі', exact: true }).click();
  await page.getByRole('button', { name: 'Далі', exact: true }).click();
  const missed = await currentQuestionId(page);
  await answerPractice(page, false);
  await expect(page.getByText(/\/10$/)).toBeVisible();
  await completeLesson(page);
  await expect(page.getByText('Питання з помилками додано', { exact: false })).toBeVisible();

  for (let lesson = 2; lesson <= 10; lesson += 1) {
    await page.getByRole('link', { name: /Наступний урок/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Урок завершено!' })).toBeHidden();
    await completeLesson(page);
  }
  await page.getByRole('link', { name: 'Пройти тест модуля' }).click();
  for (let question = 0; question < 10; question += 1) {
    await answerPractice(page);
  }
  await expect(
    page.getByRole('heading', { level: 1, name: /10\/10 — тест складено/ }),
  ).toBeVisible();
  await expect(page.getByText(/Відкрито модуль 2/)).toBeVisible();
  await page.getByRole('link', { name: /До наступного модуля/ }).click();
  await expect(page.getByText('Доступно', { exact: true })).toBeVisible();

  await page.goto('/mistakes');
  await expect(page.getByText(/1 питання у черзі/)).toBeVisible();
  expect(missed).toMatch(/^basics\./);
  expect(errors).toEqual([]);
});

test('lesson progress and module unlocks persist across sessions', async ({ page }) => {
  await page.goto('/modules/basics/lessons/basics.terms-road');
  await expect(page.getByRole('heading', { name: 'Цей урок ще заблоковано' })).toBeVisible();
  await page.goto('/modules/basics/lessons/basics.why-rules');
  await completeLesson(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Урок завершено!' })).toBeHidden();
  await page.goto('/modules/basics');
  await expect(page.getByText(/Пройдено/).first()).toBeVisible();
});

test('mistakes leave the queue after two correct answers in a row', async ({ page }) => {
  await page.goto('/modules/basics/test');
  const wrongId = await currentQuestionId(page);
  await answerPractice(page, false);
  await page.getByRole('button', { name: 'Вийти' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти' }).click();

  await page.goto('/mistakes');
  await expect(page.getByText(/1 питання у черзі/)).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: /Розібрати всі \(1\)/ }).click();
  expect(await currentQuestionId(page)).toBe(wrongId);
  await answerPractice(page);
  await expect(page.getByText(/Виправлено 0 з 1, у черзі лишилось 1/)).toBeVisible();

  await page.goto('/mistakes/session');
  await checkPractice(page);
  await expect(page.getByText('Помилку виправлено +3 XP')).toBeVisible();
  await expect(page.getByText('+5 XP')).toBeVisible();
  await page.getByRole('button', { name: 'Далі' }).click();
  await expect(page.getByText(/Виправлено 1 з 1, у черзі лишилось 0/)).toBeVisible();
  await page.goto('/mistakes');
  await expect(page.getByRole('heading', { name: /Помилок немає/ })).toBeVisible();
});

test('exam: 20 questions, a timer, a pass is saved in the history', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/exam');
  await page.getByRole('button', { name: 'Почати іспит' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 1 з 20' })).toBeVisible();
  await expect(page.getByRole('timer')).toHaveText(/⏱ (20:00|19:5\d)/);

  await chooseAnswer(page);
  await page.getByRole('button', { name: 'Відповісти' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Питання 2 з 20' })).toBeVisible();

  await page.getByRole('button', { name: 'Пропустити' }).click();
  await expect(page.getByRole('heading', { name: 'Питання 3 з 20' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Питання 2: пропущене' })).toBeVisible();
  for (let answered = 1; answered < 20; answered += 1) {
    await chooseAnswer(page);
    await page.getByRole('button', { name: 'Відповісти' }).click();
  }
  await page
    .getByRole('dialog', { name: 'Завершити іспит?' })
    .getByRole('button', { name: 'Завершити' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: '✓ Іспит складено' })).toBeVisible();
  await expect(page.getByText('20 / 20')).toBeVisible();

  await page.goto('/exam');
  await expect(page.getByRole('list', { name: 'Історія спроб' }).getByRole('link')).toHaveCount(1);
  await expect(page.getByText('20/20')).toBeVisible();
  expect(errors).toEqual([]);
});

test('exam: the third mistake ends the attempt and the review shows each answer', async ({
  page,
}) => {
  await page.goto('/exam');
  await page.getByLabel(/Показувати правильність одразу/).check();
  await page.getByRole('button', { name: 'Почати іспит' }).click();
  for (let mistake = 1; mistake <= 3; mistake += 1) {
    await chooseAnswer(page, false);
    await page.getByRole('button', { name: 'Відповісти' }).click();
    await expect(page.getByRole('heading', { name: /Неправильно|Майже!/ })).toBeVisible();
    if (mistake < 3) await expect(page.getByText(`✕ ${String(mistake)}/2`)).toBeVisible();
    await page.getByRole('button', { name: 'Далі' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  await expect(page.getByText('Іспит зупинено', { exact: false })).toBeVisible();
  await page.getByRole('radio', { name: 'Помилки' }).click();
  const rows = page.locator('details');
  await expect(rows).toHaveCount(20);
  await rows.first().locator('summary').click();
  await expect(
    rows.first().getByText('Правильна відповідь', { exact: false }).first(),
  ).toBeVisible();
  await page.goto('/mistakes');
  await expect(page.getByText(/3 питання у черзі/)).toBeVisible();
});

async function startPracticeExam(page: Page): Promise<void> {
  await page.goto('/exam');
  await page.getByLabel(/Показувати правильність одразу/).check();
  await page.getByRole('button', { name: 'Почати іспит' }).click();
}

async function answerWithFeedback(page: Page, correct: boolean): Promise<void> {
  await chooseAnswer(page, correct);
  await page.getByRole('button', { name: 'Відповісти' }).click();
  await expect(page.getByRole('button', { name: 'Далі' })).toBeVisible();
}

test('exam: leaving the third mistake through the navigator or a reload ends the attempt', async ({
  page,
}) => {
  await startPracticeExam(page);
  for (let mistake = 1; mistake <= 3; mistake += 1) {
    await answerWithFeedback(page, false);
    if (mistake < 3) await page.getByRole('button', { name: 'Далі' }).click();
  }
  await page.getByRole('button', { name: 'Питання 1: неправильно' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  await expect(page.getByText('Іспит зупинено', { exact: false })).toBeVisible();

  await startPracticeExam(page);
  for (let mistake = 1; mistake <= 3; mistake += 1) {
    await answerWithFeedback(page, false);
    if (mistake < 3) await page.getByRole('button', { name: 'Далі' }).click();
  }
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  await page.goto('/exam');
  await expect(page.getByRole('list', { name: 'Історія спроб' }).getByRole('link')).toHaveCount(2);
});

test('exam: the last answer asks to finish even when the learner leaves via the navigator', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await startPracticeExam(page);
  for (let answered = 1; answered <= 20; answered += 1) {
    await answerWithFeedback(page, true);
    if (answered < 20) await page.getByRole('button', { name: 'Далі' }).click();
  }
  await page.getByRole('button', { name: 'Питання 1: правильно' }).click();
  const dialog = page.getByRole('dialog', { name: 'Завершити іспит?' });
  await expect(dialog).toBeVisible();
  await page.reload();
  await dialog.getByRole('button', { name: 'Завершити' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '✓ Іспит складено' })).toBeVisible();
});

test('exam: the third mistake is recorded without immediate feedback', async ({ page }) => {
  await page.goto('/exam');
  await page.getByRole('button', { name: 'Почати іспит' }).click();
  for (let mistake = 1; mistake <= 3; mistake += 1) {
    await expect(
      page.getByRole('heading', { name: `Питання ${String(mistake)} з 20` }),
    ).toBeVisible();
    await chooseAnswer(page, false);
    await page.getByRole('button', { name: 'Відповісти' }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: '✕ Іспит не складено' })).toBeVisible();
  const summaries = page.locator('details > summary');
  for (let index = 0; index < 3; index += 1) {
    await expect(summaries.nth(index)).toContainText('неправильно');
  }
  await page.goto('/mistakes');
  await expect(page.getByText(/3 питання у черзі/)).toBeVisible();
});
