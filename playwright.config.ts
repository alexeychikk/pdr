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
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
