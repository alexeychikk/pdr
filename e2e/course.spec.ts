import { expect, test, type Page } from './fixtures';
import { answerPractice, completeLesson, currentQuestionId, questionData } from './quiz';

interface Box {
  top: number;
  bottom: number;
  height: number;
}

interface BoxedNode {
  getBoundingClientRect: () => Box;
}

interface RangeFactory {
  createRange: () => BoxedNode & { selectNodeContents: (node: BoxedNode) => void };
}

function moduleCard(page: Page, number: number) {
  return page
    .getByRole('list', { name: 'Модулі курсу' })
    .getByRole('listitem')
    .nth(number - 1);
}

async function answerTest(page: Page, correct: number, total = 10): Promise<void> {
  for (let question = 0; question < total; question += 1) {
    await answerPractice(page, question < correct);
  }
}

test('course map: modules in order, the next one waits for the previous, «Продовжити» resumes', async ({
  page,
}) => {
  await page.goto('/');
  const modules = page.getByRole('list', { name: 'Модулі курсу' }).getByRole('listitem');
  await expect(modules).toHaveCount(23);
  await expect(moduleCard(page, 1)).toContainText('Модуль 1 · Доступно');
  await expect(moduleCard(page, 2)).toContainText('Модуль 2 · Заблоковано');
  await expect(moduleCard(page, 2)).toContainText('Пройдіть модуль 1');
  await expect(moduleCard(page, 23)).toContainText('Модуль 23 · Заблоковано');

  await moduleCard(page, 1).getByRole('link', { name: 'Почати: Навіщо потрібні Правила' }).click();
  await completeLesson(page);
  await page.goto('/');
  const celebration = page.getByRole('dialog', { name: 'Нове досягнення!' });
  await celebration.getByRole('button', { name: 'Чудово' }).click();
  await expect(celebration).toBeHidden();
  await expect(moduleCard(page, 1)).toContainText('Модуль 1 · В процесі');
  await expect(moduleCard(page, 1)).toContainText('1/10 уроків');
  await moduleCard(page, 1)
    .getByRole('link', { name: /^Продовжити: / })
    .click();
  await expect(page).toHaveURL(/\/modules\/basics\/lessons\/basics\.safety-responsibility$/);

  await page.goto('/modules/basics');
  const lessons = page
    .getByRole('main')
    .getByRole('list')
    .filter({ hasText: 'Навіщо потрібні Правила' });
  await expect(lessons.getByRole('listitem').nth(0)).toContainText('Пройдено');
  await expect(lessons.getByRole('listitem').nth(1)).toContainText('Доступно');
  await expect(lessons.getByRole('listitem').nth(2)).toContainText('Заблоковано');
  await expect(page.getByText('Відкриється після всіх уроків')).toBeVisible();

  await page.getByRole('link', { name: /^Флеш-картки модуля: \d+$/ }).click();
  await expect(page).toHaveURL(/\/review\/session\?deck=module-basics$/);
  await expect(
    page.getByRole('heading', { name: 'Повторення: Загальні положення і терміни' }),
  ).toBeVisible();
});

test('module test: testing out of a locked module needs 90 %, retry and a pass unlock the next one', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/modules/traffic-control');
  await expect(page.getByText('Тест наперед — поріг 90%')).toBeVisible();
  await page.getByRole('link', { name: 'Вже знаю цю тему — скласти тест' }).click();
  await answerTest(page, 8);
  await expect(page.getByRole('heading', { level: 1, name: '8/10 — потрібно 9' })).toBeVisible();
  await expect(page.getByText(/пройдіть усі його уроки або дайте 9 правильних/)).toBeVisible();

  await page.getByRole('button', { name: 'Пройти тест ще раз' }).click();
  await expect(page.getByText('1/10')).toBeVisible();
  await answerTest(page, 10);
  await expect(
    page.getByRole('heading', { level: 1, name: /10\/10 — тест складено/ }),
  ).toBeVisible();
  await expect(page.getByText(/Відкрито модуль 3/)).toBeVisible();

  await page.goto('/');
  await expect(moduleCard(page, 2)).toContainText('Модуль 2 · Завершено');
  await expect(moduleCard(page, 2)).toContainText('тест 100%');
  await expect(moduleCard(page, 3)).toContainText('Модуль 3 · Доступно');

  await page.goto('/modules/traffic-control/test');
  await answerTest(page, 10);
  await expect(
    page.getByRole('heading', { level: 1, name: /10\/10 — тест складено/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Пройти тест ще раз' }).click();
  await expect(page.getByText('1/10')).toBeVisible();
});

test('topic tests: every module is a topic, answers update its accuracy and wrong ones go to mistakes', async ({
  page,
}) => {
  await page.goto('/tests');
  const topics = page.getByRole('main').getByRole('listitem');
  await expect(topics).toHaveCount(23);
  await page.getByRole('link', { name: '15. Проїзд перехресть' }).click();
  await expect(page).toHaveURL(/\/modules\/intersections\/test$/);
  const wrongId = await currentQuestionId(page);
  await answerPractice(page, false);
  await answerPractice(page, true);
  await page.getByRole('button', { name: 'Вийти' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти' }).click();

  await page.goto('/tests');
  await expect(topics.filter({ hasText: 'Проїзд перехресть' })).toContainText('точність 50%');
  await page.goto('/mistakes');
  await expect(page.getByText(/1 питання у черзі/)).toBeVisible();
  expect(wrongId).toMatch(/^intersections\./);
});

test('a lesson works with the keyboard alone', async ({ page }) => {
  await page.goto('/modules/basics/lessons/basics.why-rules');
  const done = page.getByRole('heading', { level: 1, name: 'Урок завершено!' });
  for (let guard = 0; guard < 30 && !(await done.isVisible()); guard += 1) {
    const frame = page.locator('[data-question-id]');
    if ((await frame.count()) === 0) {
      await expect(page.getByRole('button', { name: 'Далі', exact: true })).toBeVisible();
      await page.keyboard.press('Enter');
      continue;
    }
    const question = questionData.get(await currentQuestionId(page));
    if (!question) throw new Error('Unknown question');
    if (question.type === 'single') {
      const index = question.options.findIndex((option) => option.id === question.answer);
      await page.keyboard.press(String(index + 1));
      await page.keyboard.press('Enter');
    } else if (question.type === 'boolean') {
      await page.keyboard.press(question.answer ? 'y' : 'n');
    } else if (question.type === 'multiple') {
      for (const answer of question.answers) {
        const index = question.options.findIndex((option) => option.id === answer);
        await page.keyboard.press(String(index + 1));
      }
      await page.keyboard.press('Enter');
    } else {
      throw new Error('Order questions are answered with the move buttons');
    }
    const feedback = page.getByRole('heading', { name: /Правильно!/ });
    await expect(feedback).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(done).toBeVisible();
  await expect(page.getByRole('term').filter({ hasText: 'XP' })).toBeVisible();
});

test('a long «Продовжити» label wraps inside the button on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/modules/basics/lessons/basics.why-rules');
  await completeLesson(page);
  await page.goto('/');
  const cta = moduleCard(page, 1).getByRole('link', { name: /^Продовжити: / });
  const gaps = await cta.evaluate((link: BoxedNode & { ownerDocument: RangeFactory }) => {
    const range = link.ownerDocument.createRange();
    range.selectNodeContents(link);
    const text = range.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    return {
      lines: Math.round(text.height / 19),
      top: text.top - box.top,
      bottom: box.bottom - text.bottom,
    };
  });
  expect(gaps.lines).toBeGreaterThan(1);
  expect(gaps.top).toBeGreaterThanOrEqual(8);
  expect(gaps.bottom).toBeGreaterThanOrEqual(8);
});
