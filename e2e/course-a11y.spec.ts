import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseAnswer } from './quiz';

async function expectNoViolations(page: Page, screen: string): Promise<void> {
  await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const found = violations.map(
    (violation) =>
      `${screen}: ${violation.id} — ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
  expect(found).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test(`learning path screens have no axe violations (${theme} theme)`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((value) => {
      localStorage.setItem('pdr.theme', value);
    }, theme);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
    await expectNoViolations(page, 'course map');

    await page.goto('/modules/basics');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoViolations(page, 'module');

    await page.goto('/modules/basics/lessons/basics.why-rules');
    await expect(page.getByRole('button', { name: 'Далі', exact: true })).toBeVisible();
    await expectNoViolations(page, 'lesson step');

    await page.goto('/modules/basics/test');
    await expect(page.locator('[data-question-id]')).toBeVisible();
    await expectNoViolations(page, 'test question');
    await chooseAnswer(page);
    const check = page.getByRole('button', { name: 'Перевірити', exact: true });
    if (await check.isVisible()) await check.click();
    await expect(
      page.getByRole('heading', { name: /Правильно!|Неправильно|Майже!/ }),
    ).toBeVisible();
    await expectNoViolations(page, 'feedback');

    await page.goto('/tests');
    await expect(page.getByRole('heading', { level: 1, name: 'Тести за темами' })).toBeVisible();
    await expectNoViolations(page, 'topic tests');
  });
}
