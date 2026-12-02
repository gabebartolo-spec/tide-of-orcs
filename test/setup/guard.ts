/** Vitest setup file, run in every worker before each test file: checks the targets as the test code sees them (the base URL
 *  the test build resolves assets against, the audio engine's cue base, the storage on `globalThis`) and wraps `fetch` so a
 *  request to a non-loopback URL throws. Any failure fails the file before its tests run. */
import { AudioEngine } from '../../src/audio/engine';
import { assertLocalTargets, guardFetch, storageKind } from '../helpers/safety';

assertLocalTargets([
  { kind: 'asset-base', name: 'import.meta.env.BASE_URL', value: import.meta.env.BASE_URL },
  { kind: 'asset-base', name: 'AudioEngine default cue base', value: (new AudioEngine() as unknown as { base?: unknown }).base },
  { kind: 'storage', name: 'globalThis.localStorage', value: storageKind() },
]);
if (typeof globalThis.fetch === 'function') globalThis.fetch = guardFetch(globalThis.fetch);
