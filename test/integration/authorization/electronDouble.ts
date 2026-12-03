/** Loads the real `desktop/main.cjs` against a stand-in `electron` module and captures what it registers: the `app://`
 *  protocol handler (OP-001), the window-open handler (OP-002) and the `will-navigate` listener (OP-003).
 *
 *  Fidelity gap: the Electron binary is not installed in this checkout (`node_modules/electron/dist` is absent), so these rows
 *  run the project's own handler code under a stubbed Electron, not the shipped runtime. They check the rules the handlers
 *  apply; what Electron itself does with a handler's answer (or a throw) is outside them. */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
/** Absolute path of the main-process script under test. */
export const MAIN_CJS = path.resolve(here, '../../../desktop/main.cjs');
/** The `dist/` folder `main.cjs` serves (`DIST` in the script). */
export const DIST = path.resolve(here, '../../../dist');

/** What `main.cjs` returned from `protocol.handle`: a Response, or a promise of one. */
type Handler = (req: { url: string }) => Response | Promise<Response>;
/** The navigation event the `will-navigate` listener receives; `prevented` records `preventDefault`. */
export interface NavEvent { prevented: boolean; preventDefault(): void }

/** Everything `main.cjs` registered or did while loading. */
export interface Shell {
  protocols: Map<string, Handler>;
  windowOpen: ((d: { url: string }) => { action: string }) | null;
  webContentsOn: Map<string, (...a: unknown[]) => void>;
  windowOnce: Map<string, () => void>;
  appOn: Map<string, () => void>;
  privilegedSchemes: string[];
  fetched: string[];
  openedExternally: string[];
  loaded: string[];
}

/** Loads a fresh copy of `main.cjs` with the stand-in `electron` in the require cache, and returns what it registered. */
export function loadMain(): Shell {
  const sh: Shell = {
    protocols: new Map(), windowOpen: null, webContentsOn: new Map(), windowOnce: new Map(), appOn: new Map(),
    privilegedSchemes: [], fetched: [], openedExternally: [], loaded: [],
  };
  class BrowserWindow {
    webContents = {
      setWindowOpenHandler: (fn: Shell['windowOpen']): void => { sh.windowOpen = fn; },
      on: (ev: string, fn: (...a: unknown[]) => void): void => { sh.webContentsOn.set(ev, fn); },
    };
    once(ev: string, fn: () => void): void { sh.windowOnce.set(ev, fn); }
    show(): void { /* nothing to show */ }
    loadURL(u: string): Promise<void> { sh.loaded.push(u); return Promise.resolve(); }
  }
  const electron = {
    app: {
      setPath: (): void => undefined,
      getPath: (): string => path.join(here, 'appData-not-used'),
      // run the ready callback at once, so serve() and open() register during the load
      whenReady: () => ({ then: (cb: () => void): Promise<void> => { cb(); return Promise.resolve(); } }),
      on: (ev: string, fn: () => void): void => { sh.appOn.set(ev, fn); },
      quit: (): void => undefined,
    },
    BrowserWindow,
    protocol: {
      registerSchemesAsPrivileged: (list: { scheme: string }[]): void => { for (const s of list) sh.privilegedSchemes.push(s.scheme); },
      handle: (scheme: string, fn: Handler): void => { sh.protocols.set(scheme, fn); },
    },
    net: { fetch: (u: string): Promise<Response> => { sh.fetched.push(u); return Promise.resolve(new Response('file', { status: 200 })); } },
    shell: { openExternal: (u: string): Promise<void> => { sh.openedExternally.push(u); return Promise.resolve(); } },
  };
  const electronPath = require.resolve('electron', { paths: [path.dirname(MAIN_CJS)] });
  require.cache[electronPath] = { id: electronPath, filename: electronPath, loaded: true, exports: electron } as unknown as NodeJS.Module;
  delete require.cache[MAIN_CJS];
  try { require(MAIN_CJS); } finally { delete require.cache[MAIN_CJS]; delete require.cache[electronPath]; }
  return sh;
}

/** A navigation event for the `will-navigate` listener. */
export function navEvent(): NavEvent {
  const e: NavEvent = { prevented: false, preventDefault() { e.prevented = true; } };
  return e;
}
