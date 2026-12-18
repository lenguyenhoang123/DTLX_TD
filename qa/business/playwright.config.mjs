import { defineConfig } from '@playwright/test';

// Deliberately not starting the application or database here. A verified
// isolated SCHOOL_ATTACHED scratch environment must already exist.
if (process.env.DTLX_QA_SCRATCH_CONFIRMED !== '1') {
  throw new Error('BLOCKED: verify isolated scratch database, synthetic data and disabled external integrations first.');
}
export default defineConfig({
  testDir: '.',
  testMatch: 'school-menu.spec.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5174',
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
});
