/** Vite and Vitest config: relative base (for itch.io and the Electron app:// origin), an es2022 build with no sourcemaps, and the
 *  test file globs. */
import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: false },
  test: { include: ['src/**/*.test.ts', 'sim/**/*.test.ts', 'test/**/*.test.ts'] },
});
