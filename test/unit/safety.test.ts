/** Smoke tests for the test safety guard (`test/helpers/safety.ts`): it passes when every target is local and aborts, naming
 *  the target, for each kind pointed somewhere else or left unset. */
import { describe, expect, it } from 'vitest';
import { assertLocalTargets, e2eTargets, guardFetch, storageKind, type Target } from '../helpers/safety';
import { createMemoryStorage } from '../helpers/memoryStorage';

const local: Target[] = [
  { kind: 'asset-base', name: 'vite base', value: './' },
  { kind: 'asset-base', name: 'audio base', value: './audio/' },
  { kind: 'origin', name: 'e2e baseURL', value: 'http://127.0.0.1:4318/' },
  { kind: 'storage', name: 'localStorage', value: 'memory-double' },
];
const swap = (i: number, t: Target): Target[] => local.map((x, j) => (j === i ? t : x));

describe('test safety guard', () => {
  it('passes when every target is local', () => {
    expect(() => assertLocalTargets(local)).not.toThrow();
    expect(() => assertLocalTargets(swap(2, { kind: 'origin', name: 'e2e baseURL', value: 'http://localhost:4318/' }))).not.toThrow();
  });
  it('aborts on a remote asset base (vite base)', () => {
    expect(() => assertLocalTargets(swap(0, { kind: 'asset-base', name: 'vite base', value: 'https://cdn.example.com/' })))
      .toThrow('vite base: https://cdn.example.com/ is neither relative nor loopback');
  });
  it('aborts on a protocol-relative audio base', () => {
    expect(() => assertLocalTargets(swap(1, { kind: 'asset-base', name: 'audio base', value: '//cdn.example.com/audio/' })))
      .toThrow('audio base: //cdn.example.com/audio/ is neither relative nor loopback');
  });
  it('aborts on a non-loopback e2e origin, and on a relative one', () => {
    expect(() => assertLocalTargets(swap(2, { kind: 'origin', name: 'e2e baseURL', value: 'https://lets-hunt.example.com/' })))
      .toThrow('e2e baseURL: https://lets-hunt.example.com/ is not a loopback http(s) origin');
    expect(() => assertLocalTargets(swap(2, { kind: 'origin', name: 'e2e baseURL', value: './' })))
      .toThrow('e2e baseURL: ./ is not a loopback http(s) origin');
  });
  it('aborts on storage that is not the double or a fresh context', () => {
    expect(() => assertLocalTargets(swap(3, { kind: 'storage', name: 'localStorage', value: 'unknown' })))
      .toThrow('localStorage: storage is not the in-memory double or a fresh browser context');
  });
  it('fails closed on an unset target', () => {
    expect(() => assertLocalTargets(swap(0, { kind: 'asset-base', name: 'vite base', value: undefined })))
      .toThrow('vite base: unset (undefined)');
  });
  it('classifies storage: absent, the double, anything else unknown, and a throwing getter unknown', () => {
    expect(storageKind({})).toBe('absent');
    expect(storageKind({ localStorage: createMemoryStorage() })).toBe('memory-double');
    expect(storageKind({ localStorage: { getItem: () => null } })).toBe('unknown');
    expect(storageKind(Object.defineProperty({}, 'localStorage', { get: () => { throw new Error('no file'); } }))).toBe('unknown');
  });
  it('reads e2e targets from the config: no web server and a saved storage state both fail', () => {
    const ok = e2eTargets({ projects: [{ name: 'chromium', use: { baseURL: 'http://127.0.0.1:4318/' } }], webServer: { url: 'http://127.0.0.1:4318/' } });
    expect(() => assertLocalTargets(ok)).not.toThrow();
    const bad = e2eTargets({ projects: [{ name: 'chromium', use: { baseURL: 'http://127.0.0.1:4318/', storageState: 'state.json' } }], webServer: null });
    expect(() => assertLocalTargets(bad)).toThrow('webServer: unset (undefined)');
    expect(() => assertLocalTargets(bad)).toThrow('project chromium storage: storage is not the in-memory double or a fresh browser context');
  });
  it('the fetch guard blocks a remote URL before it is sent and passes relative and loopback URLs through', async () => {
    const sent: string[] = [];
    const inner = ((u: string) => { sent.push(u); return Promise.resolve(new Response('ok')); }) as typeof fetch;
    const f = guardFetch(inner);
    await expect(f('https://example.com/x.json')).rejects.toThrow('Test safety guard: blocked fetch to https://example.com/x.json');
    await f('./build.json'); await f('http://127.0.0.1:4318/build.json');
    expect(sent).toEqual(['./build.json', 'http://127.0.0.1:4318/build.json']);
  });
  it('is installed in this worker: the global fetch refuses a remote URL', async () => {
    await expect(fetch('https://example.com/')).rejects.toThrow('Test safety guard: blocked fetch to https://example.com/');
  });
});
