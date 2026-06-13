import { defineConfig, devices } from '@playwright/test';
import * as fs from 'fs';

const storageState = process.env.PPS_STORAGE_STATE ?? 'auth/storage-state.json';
const hasAuth = fs.existsSync(storageState);

export default defineConfig({
  globalSetup: './global-setup.ts',
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['./utils/custom-reporter.ts'],
  ],
  use: {
    baseURL: process.env.PPS_BASE_URL ??
      'https://psbu-pps-dashboard-dev-7018564609060221.1.azure.databricksapps.com',
    ...(hasAuth ? { storageState } : {}),
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      testMatch: /exhaust-manifold-issue\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  outputDir: 'test-results',
});
