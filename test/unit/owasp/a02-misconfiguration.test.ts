/** OWASP Top 10:2025 A02 Security Misconfiguration, web target (intake:testing-owasp). The web build's only security
 *  setting in the repo is what `index.html` declares and what the build ships; itch.io sets the response headers. The
 *  production-build check (no source maps, no dev handle, no key-shaped strings) is an evidence command in the item report;
 *  the e2e layer checks the dev handle in the built page. Finding: F-047. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
const cspMeta = (): string | null => /<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ?? null;

describe('A02:2025 web build configuration', () => {
  it('builds without source maps', async () => {
    // a computed specifier keeps vite.config.ts out of the tsc program (tsconfig covers src, sim and test only)
    const spec = '../../../vite.config' + '.ts';
    const { default: viteConfig } = (await import(/* @vite-ignore */ spec)) as { default: { build?: { sourcemap?: unknown } } };
    expect(viteConfig.build?.sourcemap).toBe(false);
  });
  it('loads one module script from the app itself and no third-party script', () => {
    const srcs = [...html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/gi)].map((m) => m[1]);
    expect(srcs).toEqual(['/src/main.ts']);
  });

  // F-047: index.html declares no Content-Security-Policy (current)
  it('F-047 index.html declares no Content-Security-Policy (current)', () => { expect(cspMeta()).toBeNull(); });
  // F-047: a CSP that allows no inline script handlers (intended)
  it.fails('F-047 index.html declares a Content-Security-Policy without inline script (intended)', () => {
    const csp = cspMeta();
    expect(csp).not.toBeNull();
    const script = /(?:^|;)\s*script-src([^;]*)/i.exec(csp!)?.[1] ?? /(?:^|;)\s*default-src([^;]*)/i.exec(csp!)?.[1] ?? null;
    expect(script).not.toBeNull();
    expect(script).not.toMatch(/'unsafe-inline'|'unsafe-eval'|\*/);
  });
});
