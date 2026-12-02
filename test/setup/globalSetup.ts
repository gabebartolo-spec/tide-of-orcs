/** Vitest session start (unit and integration projects): resolves the production Vite config the way `vite build` does and
 *  aborts the run unless its `base` (the root every asset, audio cue and build.json URL resolves against) is relative or
 *  loopback. Per-worker checks run in `guard.ts`. */
import { fileURLToPath } from 'node:url';
import { resolveConfig } from 'vite';
import { assertLocalTargets } from '../helpers/safety';

export default async function setup(): Promise<void> {
  const configFile = fileURLToPath(new URL('../../vite.config.ts', import.meta.url));
  const built = await resolveConfig({ configFile, logLevel: 'silent' }, 'build', 'production');
  assertLocalTargets([{ kind: 'asset-base', name: 'vite base (production build)', value: built.base }]);
}
