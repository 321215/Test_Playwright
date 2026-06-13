import { chromium, FullConfig } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Run once to save authenticated session:
 *   npx playwright test --project=setup
 *
 * Or manually:
 *   npx ts-node scripts/save-auth.ts
 */
async function globalSetup(config: FullConfig): Promise<void> {
  const storagePath = process.env.PPS_STORAGE_STATE ?? 'auth/storage-state.json';

  if (fs.existsSync(storagePath)) {
    console.log(`Using existing auth state: ${storagePath}`);
    return;
  }

  console.log('No auth state found. Tests will run without pre-authenticated session.');
  console.log('If login is required, run: npx playwright test tests/auth.setup.ts --headed');
}

export default globalSetup;
