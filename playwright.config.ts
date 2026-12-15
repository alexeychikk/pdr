import { defineConfig, devices } from '@playwright/test';

const port = 4173;
const baseURL = `http://localhost:${port}`;

/** Specs start as a returning visitor; `e2e/onboarding.spec.ts` clears this to test first launch. */
const onboardingSeen = {
  cookies: [],
  origins: [
    {
      origin: baseURL,
      localStorage: [{ name: 'pdr.onboardingSeen', value: '2026-01-01T00:00:00.000Z' }],
    },
  ],
};

/** `E2E_BROWSERS=all` also runs Firefox and WebKit (desktop and iPhone); the default is Chromium. */
const otherBrowsers =
  process.env.E2E_BROWSERS === 'all'
    ? [
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
      ]
    : [];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    storageState: onboardingSeen,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ...otherBrowsers,
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
