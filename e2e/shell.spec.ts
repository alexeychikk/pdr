import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Основна навігація' });
}

const STORAGE_REFUSALS = {
  blocked: () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new DOMException('Access denied', 'SecurityError');
      },
    });
  },
  full: () => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  },
};

/** Stores a dark theme and records every value `<html data-theme>` takes while the page loads. */
const THEME_RECORDER = `
  localStorage.setItem('pdr.theme', 'dark');
  window.themeHistory = [];
  new MutationObserver(() => {
    window.themeHistory.push(document.documentElement.getAttribute('data-theme'));
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-theme'] });
`;

test.describe('navigation', () => {
  const LAYOUTS = [
    { width: 375, name: 'bottom bar', check: (box: Box) => box.y > 0 && box.width === 375 },
    { width: 800, name: 'rail', check: (box: Box) => box.x === 0 && box.width < 120 },
    { width: 1280, name: 'sidebar', check: (box: Box) => box.x === 0 && box.width >= 200 },
  ];
  interface Box {
    x: number;
    y: number;
    width: number;
  }

  for (const layout of LAYOUTS) {
    test(`shows a ${layout.name} at ${String(layout.width)} px with settings at hand`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: layout.width, height: 800 });
      await page.goto('/review');
      const box = await mainNav(page).boundingBox();
      expect(box && layout.check(box), JSON.stringify(box)).toBe(true);
      for (const label of ['Курс', 'Практика', 'Правила', 'Знаки', 'Іспит']) {
        await expect(mainNav(page).getByRole('link', { name: label, exact: true })).toBeVisible();
      }
      await expect(page.getByRole('link', { name: 'Пошук' })).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Налаштування' }).filter({ visible: true }),
      ).toHaveCount(1);
    });
  }

  test('keeps the section of a nested screen highlighted', async ({ page }) => {
    const screens: [string, string][] = [
      ['/', 'Курс'],
      ['/modules/basics', 'Курс'],
      ['/stats', 'Курс'],
      ['/review', 'Практика'],
      ['/trainers/traffic-light', 'Практика'],
      ['/mistakes', 'Практика'],
      ['/rules/10', 'Правила'],
      ['/glossary', 'Правила'],
      ['/bookmarks', 'Правила'],
      ['/signs/2.1', 'Знаки'],
      ['/markings/1.1', 'Знаки'],
      ['/signals', 'Знаки'],
      ['/tests', 'Іспит'],
    ];
    for (const [path, item] of screens) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(mainNav(page).locator('[aria-current="page"]'), path).toHaveText(item);
    }
    await page.goto('/settings');
    await expect(mainNav(page).locator('ul [aria-current="page"]')).toHaveCount(0);
  });

  test('focus mode hides the navigation; browser history keeps titles in sync', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await mainNav(page).getByRole('link', { name: 'Правила' }).click();
    await expect(page).toHaveTitle('Правила дорожнього руху — ПДР з нуля');
    await page
      .getByRole('link', { name: /Початок руху/ })
      .first()
      .click();
    await expect(page).toHaveTitle(/^10\. Початок руху та зміна його напрямку — ПДР з нуля$/);
    await page.goBack();
    await expect(page).toHaveTitle('Правила дорожнього руху — ПДР з нуля');
    await expect(mainNav(page).locator('[aria-current="page"]')).toHaveText('Правила');
    await page.goBack();
    await expect(page).toHaveTitle('ПДР України — вивчаємо з нуля');
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Правила дорожнього руху');

    await page.goto('/modules/basics');
    await expect(mainNav(page)).toBeVisible();
    await page.locator('main a[href*="/lessons/"]').first().click();
    await expect(page).toHaveURL(/\/modules\/basics\/lessons\//);
    await expect(mainNav(page)).toBeHidden();
    await expect(page.getByRole('link', { name: 'Пошук' })).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/\/modules\/basics$/);
    await expect(mainNav(page)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the skip link moves keyboard focus to the content', async ({ page }) => {
    await page.goto('/rules');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Перейти до вмісту' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('unknown addresses and entities show the not-found screen with a way home', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    for (const path of [
      '/no-such-page',
      '/modules/nope',
      '/modules/basics/lessons/nope',
      '/modules/nope/test',
      '/rules/99',
      '/rules/abc',
      '/signs/99.99',
      '/markings/9.9',
      '/trainers/nope',
      '/exam/results/nope',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(
        'Сторінку не знайдено',
      );
      await expect(page).toHaveTitle('Сторінку не знайдено — ПДР з нуля');
    }
    await page.getByRole('link', { name: 'На головну' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('settings', () => {
  test('reader text size set in settings applies to the rules reader', async ({ page }) => {
    await page.goto('/settings');
    const sizes = page.getByRole('group', { name: 'Розмір тексту правил' });
    await expect(sizes.getByRole('radio', { name: '18 px' })).toBeChecked();
    await sizes.getByText('22 px', { exact: true }).click();
    await page.goto('/rules/10');
    await expect(page.locator('[data-text-size]')).toHaveAttribute('data-text-size', '22');
    await page.goto('/settings');
    await expect(sizes.getByRole('radio', { name: '22 px' })).toBeChecked();
  });

  test('daily goal and new cards per day persist across reloads', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('group', { name: 'Щоденна мета' }).locator('label').last().click();
    await page
      .getByRole('group', { name: 'Нових карток на день' })
      .getByText('5', { exact: true })
      .click();
    await page.reload();
    await expect(
      page.getByRole('group', { name: 'Щоденна мета' }).getByRole('radio').last(),
    ).toBeChecked();
    await expect(
      page
        .getByRole('group', { name: 'Нових карток на день' })
        .getByRole('radio', { name: '5', exact: true }),
    ).toBeChecked();
  });

  test('the stored theme is applied before the first paint', async ({ page }) => {
    await page.addInitScript(THEME_RECORDER);
    await page.goto('/settings');
    await expect(page.getByRole('radio', { name: 'Темна', exact: true })).toBeChecked();
    const history = await page.evaluate<string[]>('window.themeHistory');
    expect(history[0]).toBe('dark');
    expect(history.every((theme) => theme === 'dark')).toBe(true);
    const background = await page.evaluate('getComputedStyle(document.body).backgroundColor');
    expect(background).not.toBe('rgb(255, 255, 255)');
  });

  test('the system theme follows the operating system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/settings');
    await expect(page.getByRole('radio', { name: 'Системна' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByText('Темна', { exact: true }).click();
    await page.getByText('Системна', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('unreadable stored progress is set aside with a notice', async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('pdr.progress', '{broken');
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'Не вдалося прочитати' }),
    ).toBeVisible();
    const backups = await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('pdr.progress.corrupt-')),
    );
    expect(backups).toHaveLength(1);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeVisible();
    await expect(page.getByText('Не вдалося прочитати', { exact: false })).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('progress of a newer app version is kept and the page asks for a reload', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const newer = JSON.stringify({ schemaVersion: 999, bookmarks: ['p:2.1'] });
    await page.addInitScript((value) => {
      localStorage.setItem('pdr.progress', value);
    }, newer);
    await page.goto('/rules/2');
    const banner = page.getByRole('alert').filter({ hasText: 'новішою версією' });
    await expect(banner).toBeVisible();
    await page.getByRole('button', { name: 'Закладка на п. 2.1', exact: true }).click();
    await page.evaluate("window.dispatchEvent(new Event('pagehide'))");
    const stored = await page.evaluate(() => [
      localStorage.getItem('pdr.progress'),
      Object.keys(localStorage).filter((key) => key.startsWith('pdr.progress.')),
    ]);
    expect(stored).toEqual([newer, []]);
    await banner.getByRole('button', { name: 'Оновити сторінку' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'новішою версією' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('rejects files that are not a valid progress export', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/rules/2');
    await page.getByRole('button', { name: 'Закладка на п. 2.1', exact: true }).click();
    await page.goto('/settings');
    const input = page.getByLabel('Файл прогресу для імпорту');
    const exportedAt = new Date().toISOString();
    const files = [
      '{not json',
      'null',
      JSON.stringify({ app: 'other-app', exportedAt, progress: {} }),
      JSON.stringify({ app: 'zin-pdr', exportedAt, progress: { schemaVersion: 99 } }),
      JSON.stringify({ app: 'zin-pdr', exportedAt, progress: { schemaVersion: 1 } }),
    ];
    for (const text of files) {
      await input.setInputFiles({
        name: 'progress.json',
        mimeType: 'application/json',
        buffer: Buffer.from(text),
      });
      const dialog = page.getByRole('dialog', { name: 'Не вдалося імпортувати' });
      await expect(dialog, text).toBeVisible();
      await dialog.getByRole('button', { name: 'Зрозуміло' }).click();
      await expect(dialog).toBeHidden();
    }
    await page.goto('/bookmarks');
    await expect(page.getByRole('link', { name: /п\. 2\.1/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('two tabs share progress and settings', async ({ context }) => {
    const first = await context.newPage();
    const second = await context.newPage();
    await second.goto('/settings');
    await first.goto('/rules/2');
    await first.getByRole('button', { name: 'Закладка на п. 2.1', exact: true }).click();
    await first.goto('/settings');
    await first.getByText('Темна', { exact: true }).click();
    await first
      .getByRole('group', { name: 'Нових карток на день' })
      .getByText('5', { exact: true })
      .click();

    await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(second.getByRole('radio', { name: 'Темна', exact: true })).toBeChecked();
    await expect(
      second
        .getByRole('group', { name: 'Нових карток на день' })
        .getByRole('radio', { name: '5', exact: true }),
    ).toBeChecked();
    await second.goto('/bookmarks');
    await expect(second.getByRole('link', { name: /п\. 2\.1/ })).toBeVisible();
  });
});

for (const [refusal, script] of Object.entries(STORAGE_REFUSALS)) {
  test(`keeps working when the browser refuses storage (${refusal})`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(script);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Налаштування' })).toBeVisible();
    await page.getByText('Темна', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Темна', exact: true })).toBeChecked();
    await page.getByText('20 px', { exact: true }).click();
    await expect(page.getByRole('radio', { name: '20 px' })).toBeChecked();

    await mainNav(page).getByRole('link', { name: 'Правила' }).click();
    await page
      .getByRole('link', { name: /Загальні положення/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Закладка на п. 1.1', exact: true }).click();
    await page.evaluate("dispatchEvent(new Event('pagehide'))");
    await expect(page.getByRole('alert')).toContainText('Браузер не дозволяє зберігати прогрес');
    await expect(page.locator('[data-text-size]')).toHaveAttribute('data-text-size', '20');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/review');
    await expect(page.getByRole('heading', { level: 1, name: 'Практика' })).toBeVisible();
    expect(errors.filter((error) => !/Failed to register a ServiceWorker/.test(error))).toEqual([]);
  });
}

test.describe('accessibility', () => {
  const SCREENS = ['/', '/review', '/rules', '/signs', '/exam', '/settings', '/sources', '/nope'];
  for (const theme of ['light', 'dark']) {
    for (const path of SCREENS) {
      test(`${path} has no axe violations (${theme} theme)`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.addInitScript((value) => {
          localStorage.setItem('pdr.theme', value);
        }, theme);
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((violation) => violation.id)).toEqual([]);
      });
    }
  }
});
