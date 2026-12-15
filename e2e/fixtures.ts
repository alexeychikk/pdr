import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/** Every Wikimedia Commons image URL the app requests (ADR 0010). */
export const COMMONS_URL = 'https://upload.wikimedia.org/**';

/** A 4×3 grey PNG served instead of every Commons image, so no spec depends on the network. */
const PLACEHOLDER_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAADklEQVR4nGNoQAIMODkAXzYSAY5zHKsAAAAASUVORK5CYII=',
  'base64',
);

/**
 * `test` with Commons images intercepted on the browser context (which also covers requests the
 * service worker makes): they are answered with a local placeholder image.
 */
export const test = base.extend<{ commonsImages: undefined }>({
  commonsImages: [
    async ({ context }, use) => {
      await context.route(COMMONS_URL, (route) =>
        route.fulfill({
          status: 200,
          contentType: 'image/png',
          headers: { 'access-control-allow-origin': '*' },
          body: PLACEHOLDER_PNG,
        }),
      );
      await use(undefined);
    },
    { auto: true },
  ],
});
