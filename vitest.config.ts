/** Vitest config (intake:testing-setup): the Vite config from `vite.config.ts` (its own `test` block left out) plus two
 *  projects, `unit` (the tests beside the code, and `test/unit`) and `integration` (`test/integration`: GameController and
 *  save/load over the in-memory localStorage double). The e2e layer runs under Playwright (`playwright.config.ts`).
 *  `test/setup/globalSetup.ts` and `test/setup/guard.ts` are the safety guard; both run for every project. */
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

const { test: _viteTest, ...vite } = viteConfig as typeof viteConfig & { test?: unknown };

export default mergeConfig(vite, defineConfig({
  test: {
    globalSetup: ['./test/setup/globalSetup.ts'],
    setupFiles: ['./test/setup/guard.ts'],
    projects: [
      { extends: true, test: { name: 'unit', include: ['src/**/*.test.ts', 'sim/**/*.test.ts', 'test/unit/**/*.test.ts'] } },
      { extends: true, test: { name: 'integration', include: ['test/integration/**/*.test.ts'] } },
    ],
  },
}));
