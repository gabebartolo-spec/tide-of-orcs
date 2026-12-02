/** Playwright config (intake:testing-setup): the e2e layer drives the production web build in Chromium. The web server builds
 *  `dist/` and serves it with `vite preview` on loopback; Playwright starts it and stops it when the run ends. Uses the
 *  Chromium build already in the Playwright cache (revision 1248 for 1.64.1); no browser is downloaded. The Electron shell
 *  (`desktop/main.cjs`) is out of scope: its binary is not installed here and CI skips it.
 *  `test/setup/e2eGlobalSetup.ts` is the safety guard. */
import { defineConfig, devices } from '@playwright/test';

const HOST = '127.0.0.1';
const PORT = 4318;
const BASE_URL = `http://${HOST}:${PORT}/`;

export default defineConfig({
  testDir: './test/e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './test/setup/e2eGlobalSetup.ts',
  outputDir: './node_modules/.playwright/test-results',
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: { baseURL: BASE_URL, trace: 'off', screenshot: 'off', video: 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npx vite preview --host ${HOST} --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
