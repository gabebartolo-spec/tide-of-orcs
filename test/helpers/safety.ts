/** Test safety guard (intake:testing-setup). Checks every outbound target the test settings resolve before a session runs, and
 *  fails closed: an unset or unknown target counts as not local. The game has no backend, mail, payment or external API, so the
 *  targets are the asset base URLs (every sprite, decor, audio and build.json request resolves against them), the page origin
 *  the e2e browser loads, the storage the tests write to, and the Node `fetch` (wrapped so a remote URL throws).
 *  Run by `test/setup/globalSetup.ts` and `test/setup/guard.ts` (Vitest) and `test/setup/e2eGlobalSetup.ts` (Playwright). */
import { MEMORY_DOUBLE } from './memoryStorage';

/** Where a test's storage lives: none, the in-memory double, a fresh Playwright context, or anything else (fails the guard). */
export type StorageKind = 'absent' | 'memory-double' | 'ephemeral-browser-context' | 'unknown';

/** One outbound target. `asset-base`: a URL the app resolves requests against, local when relative or loopback. `origin`: a
 *  page origin, local only when it is http(s) on a loopback host. `storage`: local when absent, the double, or a fresh context. */
export type Target =
  | { kind: 'asset-base'; name: string; value: unknown }
  | { kind: 'origin'; name: string; value: unknown }
  | { kind: 'storage'; name: string; value: StorageKind };

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** True for an http(s) URL whose host is a loopback address. */
export function isLoopbackUrl(u: string): boolean {
  try { const p = new URL(u); return (p.protocol === 'http:' || p.protocol === 'https:') && LOOPBACK.has(p.hostname); } catch { return false; }
}

/** True for a URL with no scheme and no host (`./`, `/x`, `audio/`): it resolves against the page origin. */
export function isRelativeUrl(u: string): boolean { return !/^[a-z][a-z\d+.-]*:/i.test(u) && !u.startsWith('//') && !u.startsWith('\\\\'); }

/** Why the target is not local, or null when it is. */
function violation(t: Target): string | null {
  if (t.kind === 'storage') return t.value === 'unknown' ? `${t.name}: storage is not the in-memory double or a fresh browser context` : null;
  if (typeof t.value !== 'string') return `${t.name}: unset (${String(t.value)})`;
  if (t.kind === 'origin') return isLoopbackUrl(t.value) ? null : `${t.name}: ${t.value} is not a loopback http(s) origin`;
  return isRelativeUrl(t.value) || isLoopbackUrl(t.value) ? null : `${t.name}: ${t.value} is neither relative nor loopback`;
}

/** Every target that is not local, as one message each. */
export function checkTargets(targets: readonly Target[]): string[] { return targets.map(violation).filter((v): v is string => v !== null); }

/** Throws when any target is not local, naming each one; the session aborts. */
export function assertLocalTargets(targets: readonly Target[]): void {
  const bad = checkTargets(targets);
  if (bad.length) throw new Error(`Test safety guard: refusing to run.\n  ${bad.join('\n  ')}`);
}

/** The kind of `globalThis.localStorage` right now. Reading it can throw (Node webstorage without a file): that is unknown. */
export function storageKind(g: object = globalThis): StorageKind {
  try {
    const s = (g as { localStorage?: unknown }).localStorage;
    if (s === undefined || s === null) return 'absent';
    return typeof s === 'object' && MEMORY_DOUBLE in s ? 'memory-double' : 'unknown';
  } catch { return 'unknown'; }
}

/** The part of a Playwright config the e2e guard reads. */
export interface E2eConfigShape {
  projects: readonly { name: string; use: { baseURL?: string | undefined; storageState?: unknown } }[];
  webServer: { url?: string | undefined } | readonly { url?: string | undefined }[] | null | undefined;
}

/** The e2e targets: each project's baseURL and storage, and each web server's URL. A config with no web server fails closed. */
export function e2eTargets(c: E2eConfigShape): Target[] {
  const servers = c.webServer == null ? [] : Array.isArray(c.webServer) ? c.webServer : [c.webServer as { url?: string }];
  const out: Target[] = servers.length ? servers.map((s, i) => ({ kind: 'origin', name: `webServer[${i}].url`, value: s.url })) : [{ kind: 'origin', name: 'webServer', value: undefined }];
  for (const p of c.projects) {
    out.push({ kind: 'origin', name: `project ${p.name} baseURL`, value: p.use.baseURL });
    out.push({ kind: 'storage', name: `project ${p.name} storage`, value: p.use.storageState === undefined ? 'ephemeral-browser-context' : 'unknown' });
  }
  return out;
}

type Fetch = typeof globalThis.fetch;
const GUARDED = Symbol.for('tide.test.guardedFetch');

/** Wraps `inner` so a request to anything but a relative or loopback URL throws before it leaves the process. */
export function guardFetch(inner: Fetch): Fetch {
  if ((inner as unknown as Record<symbol, unknown>)[GUARDED]) return inner;
  const f = ((input: Parameters<Fetch>[0], init?: Parameters<Fetch>[1]) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isRelativeUrl(url) && !isLoopbackUrl(url)) return Promise.reject(new Error(`Test safety guard: blocked fetch to ${url}`));
    return inner(input, init);
  }) as Fetch;
  Object.defineProperty(f, GUARDED, { value: true });
  return f;
}
