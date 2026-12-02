/** ESLint config: the recommended JS and typescript-eslint rules; src/sim and src/data may not use the `Date` global (sim takes
 *  time in, never reads the clock). dist, node_modules and docs are ignored. */
import js from '@eslint/js';
import ts from 'typescript-eslint';
export default ts.config(
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      'no-restricted-globals': ['error', { name: 'Date', message: 'sim/ must not read the clock; pass time in.' }],
    },
    files: ['src/sim/**/*.ts', 'src/data/**/*.ts'],
  },
  { ignores: ['dist', 'node_modules', 'docs'] },
);
