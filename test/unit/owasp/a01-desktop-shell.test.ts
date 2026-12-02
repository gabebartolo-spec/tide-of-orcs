/** OWASP Top 10:2025, desktop shell (intake:testing-owasp). `desktop/main.cjs` loaded against a fake `electron`
 *  (`test/helpers/electronShell.ts`): A01 path traversal on the `app://` handler (OP-001), the window-open handler (OP-002,
 *  F-030) and the navigation block (OP-003); A02 the window's security options and permission handling (F-047); A10 a
 *  malformed request path (F-046). */
import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { fetchedPath, insideDist, loadShell, type NavEvent } from '../../helpers/electronShell';

const request = async (url: string): Promise<{ status: number; fetched: string[] }> => {
  const shell = loadShell();
  const res = await shell.handler!({ url });
  return { status: res.status, fetched: shell.fetched.map(fetchedPath) };
};

describe('A01:2025 path traversal on the app:// handler (OP-001)', () => {
  it('registers one handler, for the app scheme, as a standard secure scheme', () => {
    const shell = loadShell();
    expect(shell.handler).toBeTypeOf('function');
    expect(shell.privileged).toEqual([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
  });

  it('serves a file inside dist/, and index.html for the bare origin', async () => {
    for (const [url, file] of [['app://tide/index.html', 'index.html'], ['app://tide/', 'index.html'], ['app://tide/assets/x.js', path.join('assets', 'x.js')]] as const) {
      const r = await request(url);
      expect(r.status, url).toBe(200);
      expect(r.fetched, url).toHaveLength(1);
      expect(insideDist(r.fetched[0]!), url).toBe(true);
      expect(r.fetched[0]!.endsWith(file), url).toBe(true);
    }
  });

  // Each row: a request path that tries to leave dist/, and the answer it must get on this platform.
  const escapes: readonly { name: string; url: string; expect: 403 | 'inside' }[] = [
    { name: 'encoded slash parent', url: 'app://tide/..%2Fpackage.json', expect: 403 },
    { name: 'deep encoded parents', url: 'app://tide/..%2F..%2F..%2F..%2Fowasp-probe.txt', expect: 403 },
    { name: 'parent after a real folder', url: 'app://tide/assets%2F..%2F..%2Fpackage.json', expect: 403 },
    { name: 'sibling folder sharing the dist prefix', url: 'app://tide/..%2Fdist-owasp%2Fx.js', expect: 403 },
    { name: 'encoded backslash parent', url: 'app://tide/..%5Cpackage.json', expect: process.platform === 'win32' ? 403 : 'inside' },
    { name: 'leading encoded slash (absolute posix path)', url: 'app://tide/%2Fetc%2Fowasp-probe', expect: 'inside' },
    { name: 'drive-letter path', url: 'app://tide/C:%5Cowasp-probe.txt', expect: 'inside' },
    { name: 'UNC-style path', url: 'app://tide/%5C%5Cowasp-host%5Cshare%5Cx', expect: 'inside' },
    { name: 'dot segments the URL parser resolves', url: 'app://tide/%2e%2e/%2e%2e/package.json', expect: 'inside' },
    { name: 'embedded NUL', url: 'app://tide/index.html%00.png', expect: 'inside' },
  ];
  for (const row of escapes) {
    it(`never reads outside dist/: ${row.name}`, async () => {
      const r = await request(row.url);
      if (row.expect === 403) {
        expect(r.status).toBe(403);
        expect(r.fetched).toEqual([]);
      } else {
        expect(r.status).toBe(200);
        expect(r.fetched.every(insideDist)).toBe(true);
      }
    });
  }
});

describe('A01:2025 window.open hand-off to the OS (OP-002)', () => {
  it('denies every in-app window and passes an https URL to the OS', () => {
    const shell = loadShell();
    expect(shell.windowOpen!({ url: 'https://itch.io/' })).toEqual({ action: 'deny' });
    expect(shell.opened).toEqual(['https://itch.io/']);
  });

  const nonWeb = ['file:///tmp/owasp-probe.txt', 'owasp-custom-scheme://probe', 'http://127.0.0.1:1/owasp-probe'];
  // F-030: a URL of any scheme reaches shell.openExternal (current)
  it('F-030 passes a URL of any scheme to shell.openExternal (current)', () => {
    const shell = loadShell();
    for (const url of nonWeb) expect(shell.windowOpen!({ url })).toEqual({ action: 'deny' });
    expect(shell.opened).toEqual(nonWeb);
  });
  // F-030: only https URLs reach the OS (intended)
  it.fails('F-030 passes only https URLs to shell.openExternal (intended)', () => {
    const shell = loadShell();
    for (const url of nonWeb) shell.windowOpen!({ url });
    expect(shell.opened).toEqual([]);
  });
});

describe('A01:2025 navigation block (OP-003)', () => {
  const nav = (url: string): boolean => {
    const shell = loadShell();
    const e: NavEvent = { prevented: false, preventDefault() { this.prevented = true; } };
    shell.willNavigate!(e, url);
    return e.prevented;
  };
  it('allows navigation within app://tide', () => { expect(nav('app://tide/index.html')).toBe(false); });
  it('blocks navigation to the web, to files and to other schemes', () => {
    for (const url of ['https://example.com/', 'http://127.0.0.1:4318/', 'file:///C:/owasp-probe.html', 'javascript:void 0', 'data:text/html,x']) expect(nav(url), url).toBe(true);
  });
  // security.md gotcha: a prefix match, so a longer host on the app scheme passes; the same dist/-confined handler serves it
  it('lets a longer host on the app scheme through (prefix match, served by the same handler)', () => {
    expect(nav('app://tide.owasp/index.html')).toBe(false);
    expect(nav('app://tidex/index.html')).toBe(false);
  });
});

describe('A02:2025 window security options', () => {
  it('isolates the renderer: contextIsolation on, sandbox on, no Node, no preload, web security not turned off', () => {
    const wp = loadShell().windowOptions.webPreferences!;
    expect(wp.contextIsolation).toBe(true);
    expect(wp.sandbox).toBe(true);
    expect(wp.nodeIntegration).toBe(false);
    expect(wp.preload).toBeUndefined();
    expect(wp.webSecurity).not.toBe(false);
    expect(wp.allowRunningInsecureContent).not.toBe(true);
    expect(wp.nodeIntegrationInSubFrames).not.toBe(true);
  });
  it('loads only the app origin', () => { expect(loadShell().loaded).toEqual(['app://tide/index.html']); });

  // F-047: no permission request or check handler is set, so Electron's defaults decide (current)
  it('F-047 sets no permission request handler (current)', () => { expect(loadShell().permissionHandlers).toBe(0); });
  // F-047: a permission handler decides camera, microphone and similar requests (intended)
  it.fails('F-047 sets a permission request handler (intended)', () => { expect(loadShell().permissionHandlers).toBeGreaterThan(0); });

  // F-047: neither index.html nor the app:// handler sets a Content-Security-Policy (desktop target, intended)
  it.fails('F-047 the desktop target serves the page with a Content-Security-Policy header or meta (intended)', async () => {
    const { readFileSync } = await import('node:fs');
    const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
    const shell = loadShell();
    const res = await shell.handler!({ url: 'app://tide/index.html' });
    expect(/http-equiv=["']?content-security-policy/i.test(html) || res.headers.has('content-security-policy')).toBe(true);
  });
});

describe('A10:2025 malformed request path', () => {
  // F-046: a malformed percent-encoding makes the handler throw instead of answering (current)
  it('F-046 throws a URIError on a malformed percent-encoded path (current)', () => {
    const shell = loadShell();
    expect(() => shell.handler!({ url: 'app://tide/%E0%A4%A' })).toThrow(URIError);
    expect(shell.fetched).toEqual([]);
  });
  // F-046: a malformed path gets a client error response and reads nothing (intended)
  it.fails('F-046 answers a malformed percent-encoded path with a 400 or 404 response (intended)', async () => {
    const shell = loadShell();
    const res = await shell.handler!({ url: 'app://tide/%E0%A4%A' });
    expect([400, 404]).toContain(res.status);
    expect(shell.fetched).toEqual([]);
  });
});
