import { defineConfig } from '@playwright/test';

const port = Number(process.env.MAGIC_PORT || 4173);
const url = `http://127.0.0.1:${port}/magic_color/`;
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 65_000,
  expect: { timeout: 9_000 },
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/results.xml' }]],
  use: {
    baseURL: url, trace: 'retain-on-failure',
    screenshot: 'only-on-failure', deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  },
  webServer: { command: 'node scripts/serve.mjs', url, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'Chromium Android compact', use: { browserName: 'chromium', viewport: { width: 360, height: 780 } } },
    { name: 'WebKit iPhone compact', use: { browserName: 'webkit', viewport: { width: 375, height: 667 } } },
    { name: 'WebKit iPhone grand', use: { browserName: 'webkit', viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 } },
  ],
});
