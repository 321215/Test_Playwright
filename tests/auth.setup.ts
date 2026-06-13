import { test as setup, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const STORAGE_PATH = process.env.PPS_STORAGE_STATE ?? 'auth/storage-state.json';

setup('authenticate and save session', async ({ page }) => {
  const baseUrl = process.env.PPS_BASE_URL ??
    'https://psbu-pps-dashboard-dev-7018564609060221.1.azure.databricksapps.com';
  const projectId = process.env.PPS_PROJECT_ID ?? '00057';

  await page.goto(`${baseUrl}/${projectId}/step-0`);

  console.log('\n⏳ Please complete login in the browser window...');
  console.log('   Waiting for "Problem Solving Hub" or "Six Key Questions" to appear.\n');

  await Promise.race([
    page.getByText('Problem Solving Hub').waitFor({ state: 'visible', timeout: 300_000 }),
    page.getByText('Six Key Questions').waitFor({ state: 'visible', timeout: 300_000 }),
    page.getByText('Escalate').waitFor({ state: 'visible', timeout: 300_000 }),
  ]);

  fs.mkdirSync(path.dirname(STORAGE_PATH), { recursive: true });
  await page.context().storageState({ path: STORAGE_PATH });

  console.log(`✅ Auth state saved to ${STORAGE_PATH}`);
  expect(fs.existsSync(STORAGE_PATH)).toBeTruthy();
});
