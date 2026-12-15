import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { COMMONS_URL, expect, test, type Page } from './fixtures';
import { completedCourse, openWithProgress } from './progress';

interface GlossaryTerm {
  id: string;
  term: string;
  image?: { commons: string; alt: string };
}

const glossary = JSON.parse(
  readFileSync(new URL('../src/content/data/glossary.json', import.meta.url), 'utf8'),
) as { terms: GlossaryTerm[] };

function imageOf(termId: string): { commons: string; alt: string } {
  const image = glossary.terms.find((term) => term.id === termId)?.image;
  if (!image) throw new Error(`Term ${termId} has no image`);
  return image;
}

const sidewalk = imageOf('trotuar');
const intersection = imageOf('perekhrestia');

async function expectLoaded(page: Page, alt: string) {
  const image = page.getByRole('img', { name: alt, exact: true }).first();
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element) => (element as unknown as { naturalWidth: number }).naturalWidth),
    )
    .toBeGreaterThan(0);
  return image;
}

test('glossary terms show their Commons image on the glossary page and in the term popover', async ({
  page,
}) => {
  await page.goto('/glossary#trotuar');
  const image = await expectLoaded(page, sidewalk.alt);
  await expect(image).toHaveAttribute(
    'src',
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//,
  );
  await expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect(image).toHaveAttribute('loading', 'lazy');

  await page.goto('/rules/4');
  await page
    .getByRole('button', { name: /^тротуар/i })
    .first()
    .click();
  const popover = page.getByRole('dialog', { name: 'Термін «Тротуар»' });
  await expect(popover.getByRole('img', { name: sidewalk.alt })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
  ).toEqual([]);
});

test('a lesson step shows its Commons image', async ({ page }) => {
  await openWithProgress(page, '/modules/basics/lessons/basics.terms-crossings', completedCourse());
  await expectLoaded(page, intersection.alt);
});

test('an unavailable Commons image leaves a placeholder with its alt text and keeps its size', async ({
  page,
  context,
}) => {
  await context.route(COMMONS_URL, (route) => route.abort('internetdisconnected'));
  await page.goto('/glossary#trotuar');
  const placeholder = page.getByRole('img', { name: sidewalk.alt });
  await expect(placeholder).toBeVisible();
  await expect(placeholder).toContainText(sidewalk.alt);
  await expect(placeholder).toContainText('Зображення недоступне');
  await expect(placeholder).toHaveJSProperty('tagName', 'SPAN');
  const box = await placeholder.boundingBox();
  expect(box?.height).toBeGreaterThan(80);
});

test('a viewed Commons image is shown offline from the cache', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  await page.reload();
  await expect.poll(() => page.evaluate('Boolean(navigator.serviceWorker.controller)')).toBe(true);

  await page.goto('/glossary#trotuar');
  await expectLoaded(page, sidewalk.alt);

  await context.route(COMMONS_URL, (route) => route.abort('internetdisconnected'));
  await context.setOffline(true);
  await page.reload();
  await expectLoaded(page, sidewalk.alt);
  await context.setOffline(false);
});

test('sources page lists the author and license of every Commons illustration', async ({
  page,
}) => {
  const attributions = JSON.parse(
    readFileSync(new URL('../src/content/data/attributions.json', import.meta.url), 'utf8'),
  ) as { images: { file: string }[] };
  await page.goto('/sources');
  const table = page.getByRole('table', { name: 'Ілюстрації з Wikimedia Commons' });
  await expect(table.getByRole('row')).toHaveCount(attributions.images.length + 1);
  await expect(
    table.getByRole('link', { name: 'Street in Lviv by Francisco Anzola.jpg' }),
  ).toHaveAttribute('href', /commons\.wikimedia\.org\/wiki\/File:Street_in_Lviv/);
});
