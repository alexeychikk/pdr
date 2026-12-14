import { expect, test, type Page } from '@playwright/test';
import { checkPractice, completeLesson } from './quiz';

const lessonPath = '/modules/basics/lessons/basics.why-rules';
const NEW_TAB = '(відкривається в новій вкладці)';

function stepCounter(page: Page, step: number, total: number) {
  return page.getByLabel(`Крок ${String(step)} з ${String(total)}`);
}

async function next(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Далі', exact: true }).click();
}

async function totalXp(page: Page): Promise<number> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('pdr.progress');
    if (!raw) return 0;
    const progress = JSON.parse(raw) as { daily: Record<string, { xp: number }> };
    return Object.values(progress.daily).reduce((sum, day) => sum + day.xp, 0);
  });
}

/** Thesis, example and mnemonic, then the first check answered wrongly: 10 items, on step 5. */
async function reachStepFive(page: Page): Promise<void> {
  await page.goto(lessonPath);
  await expect(stepCounter(page, 1, 9)).toBeVisible();
  await next(page);
  await next(page);
  await next(page);
  await checkPractice(page, false);
  await page.getByRole('button', { name: 'Зрозуміло' }).click();
  await expect(stepCounter(page, 5, 10)).toBeVisible();
}

test('content links in a lesson open in a new tab and the lesson stays on its step', async ({
  page,
}) => {
  await page.goto(lessonPath);
  const link = page.getByRole('main').getByRole('link', { name: `пункт 1.1 ${NEW_TAB}` });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await expect(tab).toHaveURL(/\/rules\/1#p1\.1$/);
  await tab.close();
  await expect(page).toHaveURL(new RegExp(`${lessonPath}$`));
  await expect(stepCounter(page, 1, 9)).toBeVisible();

  await next(page);
  await next(page);
  await next(page);
  await checkPractice(page, true);
  await next(page);
  await page.getByRole('button', { name: 'учасник дорожнього руху' }).click();
  const popover = page.getByRole('dialog', { name: /Термін/ });
  const glossaryLink = popover.getByRole('link', { name: `Глосарій ${NEW_TAB}` });
  await expect(glossaryLink).toHaveAttribute('target', '_blank');
  const [glossaryTab] = await Promise.all([
    page.context().waitForEvent('page'),
    glossaryLink.click(),
  ]);
  await expect(glossaryTab).toHaveURL(/\/glossary/);
  await expect(stepCounter(page, 5, 9)).toBeVisible();

  await page.goto('/rules/1');
  const readerLink = page
    .getByRole('main')
    .getByRole('link', { name: /^пункт / })
    .first();
  if ((await readerLink.count()) > 0) await expect(readerLink).not.toHaveAttribute('target');
});

test('a lesson resumes on the step it was left, also after a reload or a closed tab', async ({
  page,
  context,
}) => {
  await reachStepFive(page);
  const xp = await totalXp(page);

  await page.reload();
  await expect(stepCounter(page, 5, 10)).toBeVisible();

  await page.getByRole('button', { name: 'Вийти з уроку' }).click();
  await expect(page).toHaveURL(/\/modules\/basics$/);
  await expect(page.getByText('У процесі', { exact: false })).toBeVisible();

  const second = await context.newPage();
  await page.close();
  await second.goto('/modules/basics');
  await second.getByRole('link', { name: 'Продовжити (крок 5 з 10)' }).click();
  await expect(stepCounter(second, 5, 10)).toBeVisible();

  await second.goBack();
  await second.goForward();
  await expect(stepCounter(second, 5, 10)).toBeVisible();

  await second.goto('/');
  await second.goto(lessonPath);
  await expect(stepCounter(second, 5, 10)).toBeVisible();
  expect(await totalXp(second)).toBe(xp);

  await completeLesson(second);
  await second.goto('/modules/basics');
  await expect(second.getByRole('link', { name: /^Продовжити \(крок/ })).toBeHidden();
  await second.goto(lessonPath);
  await expect(stepCounter(second, 1, 9)).toBeVisible();
});

test('«Почати спочатку» drops the saved lesson', async ({ page }) => {
  await reachStepFive(page);
  await page.goto('/modules/basics');
  await page.getByRole('button', { name: /^Почати спочатку/ }).click();
  await expect(page).toHaveURL(new RegExp(`${lessonPath}$`));
  await expect(stepCounter(page, 1, 9)).toBeVisible();
  await page.reload();
  await expect(stepCounter(page, 1, 9)).toBeVisible();
  await page.goto('/modules/basics');
  await expect(page.getByRole('link', { name: /^Продовжити \(крок/ })).toBeHidden();
});

test('«Назад» shows earlier steps without answering again, «Далі» returns to the frontier', async ({
  page,
}) => {
  await page.goto(lessonPath);
  const back = page.getByRole('button', { name: 'Назад: попередній крок' });
  await expect(back).toBeHidden();
  await reachStepFive(page);
  const xp = await totalXp(page);

  await back.click();
  await expect(stepCounter(page, 4, 10)).toBeVisible();
  const frame = page.locator('[data-question-id]');
  await expect(frame).toBeVisible();
  await expect(page.getByRole('heading', { name: /Неправильно|Майже!/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Перевірити', exact: true })).toBeHidden();
  const options = frame.getByRole('radio');
  await expect(options).toHaveCount(3);
  for (const option of await options.all()) await expect(option).toBeDisabled();

  await back.focus();
  await page.keyboard.press('Enter');
  await expect(stepCounter(page, 3, 10)).toBeVisible();
  await page.reload();
  await expect(stepCounter(page, 3, 10)).toBeVisible();

  await next(page);
  await expect(stepCounter(page, 4, 10)).toBeVisible();
  await next(page);
  await expect(stepCounter(page, 5, 10)).toBeVisible();
  await expect(page.getByRole('button', { name: 'учасник дорожнього руху' })).toBeVisible();
  expect(await totalXp(page)).toBe(xp);

  await back.click();
  await back.click();
  await back.click();
  await back.click();
  await expect(stepCounter(page, 1, 10)).toBeVisible();
  await expect(back).toBeHidden();
});
