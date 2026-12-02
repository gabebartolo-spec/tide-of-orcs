/** Loads the desktop shell (`desktop/main.cjs`) in Node with a fake `electron` module, for the OWASP tests
 *  (intake:testing-owasp). The Electron binary is not installed here and no test layer runs it, so this records what the
 *  shell registers (the `app://` handler, the window-open and navigation handlers, the window options) and what those
 *  handlers call (`net.fetch`, `shell.openExternal`, any permission handler). Fidelity gap: request URLs are parsed by
 *  Node's URL parser, not Chromium's handling of a privileged standard scheme. */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);

/** The `dist/` folder the shell serves, resolved the way `main.cjs` does. */
export const DIST = path.join(fileURLToPath(new URL('../../desktop/', import.meta.url)), '..', 'dist');

export type WindowOpenResult = { action: 'deny' | 'allow' };
export interface NavEvent { prevented: boolean; preventDefault: () => void }

/** Everything the shell registered and called. */
export interface ShellCapture {
  privileged: { scheme: string; privileges: Record<string, boolean> }[];
  handler: ((req: { url: string }) => Response | Promise<Response>) | null;
  windowOptions: { webPreferences?: Record<string, unknown> } & Record<string, unknown>;
  windowOpen: ((d: { url: string }) => WindowOpenResult) | null;
  willNavigate: ((e: NavEvent, url: string) => void) | null;
  fetched: string[];
  opened: string[];
  permissionHandlers: number;
  loaded: string[];
}

/** Requires a fresh copy of `desktop/main.cjs` against a new fake `electron`, runs its `whenReady` callback and returns the capture. */
export function loadShell(): ShellCapture {
  const c: ShellCapture = { privileged: [], handler: null, windowOptions: {}, windowOpen: null, willNavigate: null, fetched: [], opened: [], permissionHandlers: 0, loaded: [] };
  const session = { setPermissionRequestHandler: () => { c.permissionHandlers++; }, setPermissionCheckHandler: () => { c.permissionHandlers++; } };
  class BrowserWindow {
    webContents = {
      session,
      setWindowOpenHandler: (fn: ShellCapture['windowOpen']) => { c.windowOpen = fn; },
      on: (ev: string, fn: ShellCapture['willNavigate']) => { if (ev === 'will-navigate') c.willNavigate = fn; },
    };
    constructor(opts: ShellCapture['windowOptions']) { c.windowOptions = opts; }
    once(): void { /* ready-to-show */ }
    show(): void { /* no window */ }
    loadURL(u: string): Promise<void> { c.loaded.push(u); return Promise.resolve(); }
  }
  const fake = {
    app: {
      setPath: () => undefined,
      getPath: () => path.join(DIST, '..', 'appdata'),
      whenReady: () => ({ then: (cb: () => void) => { cb(); return { catch: () => undefined }; } }),
      on: () => undefined,
      quit: () => undefined,
    },
    BrowserWindow,
    protocol: {
      registerSchemesAsPrivileged: (list: ShellCapture['privileged']) => { c.privileged.push(...list); },
      handle: (_scheme: string, fn: ShellCapture['handler']) => { c.handler = fn; },
    },
    net: { fetch: (u: string) => { c.fetched.push(u); return Promise.resolve(new Response('file', { status: 200 })); } },
    shell: { openExternal: (u: string) => { c.opened.push(u); return Promise.resolve(); } },
    session: { defaultSession: session },
  };
  const electronPath = require.resolve('electron');
  const mainPath = require.resolve('../../desktop/main.cjs');
  const prev = require.cache[electronPath];
  require.cache[electronPath] = { id: electronPath, filename: electronPath, loaded: true, exports: fake } as unknown as NodeJS.Module;
  delete require.cache[mainPath];
  try { require(mainPath); } finally {
    delete require.cache[mainPath];
    if (prev) require.cache[electronPath] = prev; else delete require.cache[electronPath];
  }
  return c;
}

/** The file system path a `net.fetch` file URL points at. */
export const fetchedPath = (fileUrl: string): string => fileURLToPath(fileUrl);
/** True when p is a file inside `dist/`. */
export const insideDist = (p: string): boolean => path.normalize(p).startsWith(DIST + path.sep);
