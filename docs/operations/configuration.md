---
command: intake:document-config
verified: 1bf6f21
sources:
  - package.json
  - vite.config.ts
  - vitest.config.ts
  - playwright.config.ts
  - tsconfig.json
  - electron-builder.yml
  - desktop/main.cjs
  - .github/workflows/*.yml
  - .gitignore
  - src/main.ts
  - src/ui/panel.ts
  - src/save/telemetry.ts
  - src/render/quality.ts
  - src/ui/fullscreen.ts
  - sim/run.ts
  - sim/batch.ts
  - sim/arena.ts
related: [security/security.md, architecture/external-integrations.md, architecture/data-model.md, operations/analytics-events.md, system-description.md]
---
# Configuration

The game is a static Vite bundle with no server and no runtime environment variables. It ships to itch.io as a web build and to Steam inside an Electron shell. This doc covers what selects the build, the few build-time and hardcoded settings, the one CI secret, the build and release profiles, and the scripts.

**Sources of truth (read these if this doc and the code disagree):**
- `package.json`: every npm script, and the Electron entry (`main`).
- `vite.config.ts`: the bundle's base path, build target and sourcemaps.
- `vitest.config.ts`: the Vitest projects (`unit`, `integration`), their include globs and the test safety guard. `playwright.config.ts`: the e2e layer and its preview server.
- `tsconfig.json`: compiler strictness and the folders type-checked.
- `desktop/main.cjs`: the desktop shell's origin, window and webPreferences.
- `electron-builder.yml`: the Windows package for the Steam depot.
- `.github/workflows/ci.yml`, `itch.yml`, `balance-batch.yml`: CI, the itch release, the balance batch runner.

> Related: the integrations behind the workflows (GitHub Actions, butler, Electron, the art tools) are in [external-integrations.md](../architecture/external-integrations.md). The security posture of the shell and the build, CSP included, is in [security.md](../security/security.md). The localStorage keys and the save's `settings` object are in [data-model.md](../architecture/data-model.md#storage-keys). The itch account setup and channels are in the owner's [RELEASE.md](../RELEASE.md).

## Environment model

There is one target and no per-environment config. Vite's mode is the only switch inside the bundle: `vite` (dev server) runs in development mode, where `import.meta.env.DEV` is true; `vite build` runs in production mode, where it is false; Vitest runs `vitest.config.ts`, which merges `vite.config.ts`, in its own test mode; the Playwright e2e layer drives a production build. The web and desktop builds ship the same `dist/`. The itch channel is chosen at upload time and never reaches the bundle; the only per-release data the game reads is `dist/build.json`, which CI writes after the build.

| Concern | How environment is determined | File |
|---|---|---|
| Dev-only code (`window.__tide`, the telemetry download) | `import.meta.env.DEV`, set by the Vite command | `src/main.ts`, `src/ui/panel.ts::Panel` |
| Web or desktop | Which shell loads `dist/`: a static host, or `app://tide` from `desktop/main.cjs::serve` | `desktop/main.cjs` |
| itch channel (`html5`, `html5-dev`, or any typed name) | Tag name (`v*` goes to `html5`, other tags to `html5-dev`) or the manual `channel` input | `.github/workflows/itch.yml` |
| Build label shown in the game | `dist/build.json` (tag, short SHA, date), written by the `Stamp build` step; absent in local builds | `.github/workflows/itch.yml`, `src/main.ts` |
| Render quality tier | Detected per device at runtime (`src/render/quality.ts::probeNow`), overridable by the player | `src/render/quality.ts` |

> No `.env` files exist and nothing reads a `VITE_*` variable, so Vite's env-file loading has nothing to load. `.gitignore` ignores `*.local`, which would cover `.env.local`. The deployed values all live in the repo except `BUTLER_API_KEY`, which is a GitHub Actions secret.

## Settings

**Boundary.** Game tuning (costs, HP, wave curves, loot weights, quality ladders) lives in `src/data/` as game data under CLAUDE.md rule 3. It isn't deployment config and has no rows here; see [BALANCE.md](../BALANCE.md) for the formulas and [data-model.md](../architecture/data-model.md) for the stored shapes. Literal numbers that escaped `src/data/` are tracked as F-023.

### Build-time values (Vite)

| Setting | Controls | Source (env / hardcoded) | Default | Required | Read in |
|---|---|---|---|---|---|
| `import.meta.env.DEV` | Exposes `window.__tide` (game, field, tree, camp scene, audio, panel); keeps the Settings run-log download button | Vite, from the command's mode | true under `vite`, false under `vite build` | n/a (always set) | `src/main.ts`, `src/ui/panel.ts::Panel` |
| `import.meta.env.MODE` | The `build` field in the telemetry export | Vite, from the command's mode | the mode name | n/a | `src/save/telemetry.ts::telemetryJson` (default argument) |
| `import.meta.env.BASE_URL` | Prefix for every image the renderers and satchel load | `vite.config.ts` `base` | `'./'` | n/a | `src/render/sprites.ts`, `src/render/ground.ts`, `src/render/camp.ts`, `src/render/campBackdrop.ts`, `src/render/flipbook.ts`, `src/render/treeline.ts`, `src/render/waveStrip.ts`, `src/ui/glyphs.ts`, `src/ui/satchel.ts` |

### Hardcoded build and package config

| Setting | Controls | Source (env / hardcoded) | Default | Required | Read in |
|---|---|---|---|---|---|
| `base` | Relative asset paths, so the build runs from an itch subfolder and from `app://tide` | hardcoded | `'./'` | yes | `vite.config.ts` |
| `build.target` / `build.sourcemap` | Output syntax level; no sourcemaps in `dist/` | hardcoded | `es2022` / `false` | no | `vite.config.ts` |
| `test.include` (Vite config) | Still lists `src/**/*.test.ts`, `sim/**/*.test.ts`, `test/**/*.test.ts`, but Vitest no longer reads it: `vitest.config.ts` merges `vite.config.ts` without its `test` block | hardcoded | as listed | no | `vite.config.ts` |
| `test.projects` | `unit`: `src/**/*.test.ts`, `sim/**/*.test.ts`, `test/unit/**/*.test.ts`. `integration`: `test/integration/**/*.test.ts` | hardcoded | as listed | no | `vitest.config.ts` |
| `test.globalSetup` / `test.setupFiles` | The safety guard: `test/setup/globalSetup.ts` checks the production `base` once per run; `test/setup/guard.ts` checks asset bases and storage in every worker and wraps `fetch` | hardcoded | as listed | yes (a failed check aborts the run) | `vitest.config.ts` |
| Playwright `testDir`, `webServer`, `use.baseURL`, `globalSetup` | Runs `test/e2e/**/*.spec.ts` in one Chromium project, one worker, no retries; the server runs `npm run build` then `vite preview` with `--strictPort`; `test/setup/e2eGlobalSetup.ts` rejects any non-loopback server or base URL | hardcoded | `http://127.0.0.1:4318/` | yes for `test:e2e` | `playwright.config.ts` |
| Playwright `forbidOnly` | Fails the run on a `test.only` when `CI` is set | env (`CI`) | off locally | no | `playwright.config.ts` |
| `compilerOptions` | Strict mode plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noEmit`; types `vite/client` and `node`; includes `src`, `sim`, `test` | hardcoded | as listed | yes (lint and build run `tsc --noEmit`) | `tsconfig.json` |
| `ORIGIN` / `DIST` | The desktop origin `app://tide` and the folder it serves (`dist/` beside `desktop/`) | hardcoded | as listed | yes | `desktop/main.cjs::ORIGIN`, `desktop/main.cjs::DIST` |
| `userData` path | Where Electron keeps localStorage (the save): `<appData>/tide-of-orcs`, pinned so a product rename never orphans a save | hardcoded | as listed | yes | `desktop/main.cjs` |
| Window | 1280x800, minimum 960x600, menu bar auto-hidden, shown on `ready-to-show` | hardcoded | as listed | no | `desktop/main.cjs::open` |
| `appId` / `productName` | Package identity `com.gabebartolo.alotoforcs`, `Let's Hunt Some Orc!` | hardcoded | as listed | yes | `electron-builder.yml` |
| `directories.output`, `files`, `win.target`, `win.icon`, `electronLanguages` | Output `release/`; packs `desktop/main.cjs`, `dist/**` without maps, `package.json`; folder target `dir` (no installer, unsigned); icon `desktop/icon.png`; `en-US` only | hardcoded | as listed | yes | `electron-builder.yml` |
| `ITCH_TARGET` | The itch project butler pushes to (`veniceissinking/elves-vs-orcs`) | hardcoded env in the workflow step | as listed | yes | `.github/workflows/itch.yml` |
| Node version | Node 22 in every workflow | hardcoded | 22 | CI only | `.github/workflows/*.yml` (`package.json` has no `engines`; there is no `.nvmrc`) |
| `ELECTRON_SKIP_BINARY_DOWNLOAD` | Skips the Electron binary on `npm ci` in CI, since CI never runs the shell | hardcoded env | `1` | CI only | `.github/workflows/*.yml` |
| Manifest | PWA name, `display: fullscreen`, landscape, colours, icons | hardcoded | as listed | no | `public/manifest.webmanifest` |

### Player settings and local state (summary)

Nothing here comes from the environment. Player settings sit in the save's `settings` object (volume, reduced motion, number format, text scale), cleaned on load and import by `src/save/schema.ts::sanitizeSettings` with defaults from `src/save/schema.ts::defaultSettings`. Three preferences sit under their own keys: `tide.muted` (starts muted when `navigator.webdriver` is set, so automated browsers stay quiet), `tide.quality` (`auto`, `high` or `low`; anything else reads as `auto`) and `tide.fullscreen` (`off` stops the phone auto-fullscreen). Every key, its writer and its read check is in [data-model.md](../architecture/data-model.md#storage-keys). The Settings panel writes `game.settings` fields directly, outside the sanitizer (see [authorization.md](../security/authorization.md)).

### Command-line flags (summary)

The sim scripts take flags, not env: `sim/run.ts` (`--minutes`, `--policy`, `--seed`, `--quiet`, `--loot`, `--hw`, `--bare`, `--tune`, `--load`, `--save` and more; its header comment lists them all), `sim/batch.ts` (a jobs file, `--list`, `--only`, `--seeds`, `--jobs`, `--out`) and `sim/arena.ts`. `--tune` overrides `src/data/` constants for one run without writing them back. The capture scripts in `tools/*.mjs` read `TIDE_URL` and a few dev-only variables (`SIZE`, `ORDER`, `ZOOMS`, `PROFILE`, `TIDE_120`, `SCALE`, `ACH`), each with an in-code default; they are developer tooling and never reach the game.

## Secrets

The game build holds no secret and reads none. The repo's one secret is `BUTLER_API_KEY`, stored as a GitHub Actions repository secret and exposed only to the `Push to itch.io` step of `.github/workflows/itch.yml`. [security.md](../security/security.md#secrets-and-attestation) covers how it is scoped, the unpinned butler download it is handed to (F-032), and the workflow token permissions. Signed Meshy asset links are committed under `meshy_output/` (F-029); they are art-tool records, not config the game reads. Art-tool logins (Meshy, Tripo, ElevenLabs) live outside the repo ([external-integrations.md](../architecture/external-integrations.md)).

## Build / deploy profiles

| Profile | Selected by | Differences | Notes |
|---|---|---|---|
| Dev server | `npm run dev` | Development mode: `DEV` true, `window.__tide` and the run-log button present, no `build.json` | Port is Vite's default; nothing in the repo sets one |
| Web build | `npm run build` | `tsc --noEmit`, then `vite build` to `dist/` in production mode: `DEV` false, es2022, no sourcemaps | `npm run preview` serves `dist/` locally |
| Desktop run | `npm run desktop` | Web build, then `electron .` loads `dist/` through `app://tide` | Needs the Electron binary (CI skips it) |
| Desktop package | `npm run desktop:pack` | Web build, then `electron-builder --win dir` writes `release/win-unpacked/` | Unsigned, no installer; the folder is the SteamPipe depot. No workflow builds it |
| itch release | Tag `m[0-9]*` or `v*`, or a manual `workflow_dispatch` with `channel` | Lint, test, build, write `dist/build.json`, push `dist` with butler | `v*` goes to `html5`, other tags to `html5-dev`; a manual run defaults to `html5-dev` |
| CI check | Push to `main`, any pull request | Lint, test, a 30-minute greedy balance run (`--quiet`), build | `.github/workflows/ci.yml` |
| Balance batch | Push to a `claude/**` branch that changes `sim/batches/RUN` | Matrix of `sim/batch.ts` jobs; `collect` commits `sim/results/<name>/` back to the branch | `contents: write`; see [external-integrations.md](../architecture/external-integrations.md#github-actions) |

## Library security settings

No auth, account, admin, API, CORS or rate-limit library is installed: the game has no server and no accounts. The only installed library with security settings is the Electron shell. `node_modules` here holds no packages, so Electron's own defaults couldn't be read from the installed package; each one the project leaves unset is marked unknown below rather than filled in from memory.

### electron 45.2.1 (lockfile pin)

| Setting | Effective value | Source | Notes |
|---|---|---|---|
| `webPreferences.contextIsolation` | `true` | `desktop/main.cjs::open` | Page script can't reach the preload or Electron objects |
| `webPreferences.sandbox` | `true` | `desktop/main.cjs::open` | Renderer runs sandboxed |
| `webPreferences.nodeIntegration` | `false` | `desktop/main.cjs::open` | No Node in the renderer |
| `webPreferences.webSecurity` | unknown, package not installed | library default (unset) | |
| `webPreferences.allowRunningInsecureContent` | unknown, package not installed | library default (unset) | |
| `webPreferences.backgroundThrottling` | unknown, package not installed | library default (unset) | The code comment says it stays on so a minimised window accrues nothing (CLAUDE.md rule 2) |
| `app` scheme privileges | `standard`, `secure`, `supportFetchAPI` | `desktop/main.cjs` (`registerSchemesAsPrivileged`) | Makes `app://tide` behave like a secure web origin for fetch and localStorage |
| `app` protocol handler | Serves only paths under `dist/`; others 403, missing files 404 | `desktop/main.cjs::serve` | |
| Navigation | `will-navigate` blocks URLs not starting with `app://tide` | `desktop/main.cjs::open` | Prefix match; see the gotcha in [security.md](../security/security.md#gotchas-for-implementers) |
| New windows | Denied in-app; the URL goes to `shell.openExternal` with no allowlist | `desktop/main.cjs::open` | F-030 |
| Permission request handler | none set; behaviour unknown, package not installed | library default (unset) | Listed as not present in [security.md](../security/security.md#deny-by-default) |
| Content-Security-Policy | none (no `<meta>` in `index.html`, no header from the `app` handler) | not set | Not present on either target; it would limit F-041 |
| Code signing | unsigned | `electron-builder.yml` (comment, `win.target: dir`) | |

## Security settings: test versus deployed

Test settings: `vitest.config.ts` for the unit and integration projects (no `environment` key, so they run in Node) and `playwright.config.ts` for e2e, which loads the production `vite build` output from `vite preview` in Chromium. Deployed settings: the same `vite.config.ts` under `vite build` (production mode) for itch, plus `desktop/main.cjs` and `electron-builder.yml` for Steam, selected by the npm script and the release workflow.

| Setting | Test value | Deployed value | Differs | Effect on tests |
|---|---|---|---|---|
| Dev mode (`import.meta.env.DEV`) | Vitest's test mode; exact value unknown, not read from the package. e2e: `false` (production build) | `false` | yes under Vitest, no under e2e | No Vitest test loads `src/main.ts` or `src/ui/panel.ts::Panel`. The e2e smoke test (`test/e2e/smoke.spec.ts`) loads the production page but does not check `window.__tide` or the run-log button, so their gating is still unproven |
| `import.meta.env.MODE` | Vitest's test mode | `production` | yes | `src/save/telemetry.test.ts` passes the build name explicitly, so the default argument is never exercised |
| Electron webPreferences, navigation and window-open guards | not loaded (tests run in Node) | as in the table above | yes | No test runs `desktop/main.cjs`; the shell's guards (and F-030) are unproven by the suite |
| Content-Security-Policy | none | none | no | n/a |
| Debug endpoints, CORS, allowed hosts, cookies, CSRF, throttles, password rules, email backend, HTTPS redirect and HSTS, sessions | n/a | n/a | no | The project has no server, so none of these exist; the web build's headers come from itch.io and aren't in the repo |

## Scripts

| Script | Command | Purpose |
|---|---|---|
| `dev` | `vite` | Dev server with hot reload |
| `build` | `tsc --noEmit && vite build` | Type-check, then the production bundle in `dist/` |
| `preview` | `vite preview` | Serve the built `dist/` locally |
| `test` | `vitest run` | The unit and integration projects, headless; what CI and the pre-commit check run |
| `test:unit` | `vitest run --project unit` | Unit project only |
| `test:integration` | `vitest run --project integration` | Integration project only |
| `test:e2e` | `playwright test` | Builds `dist/`, serves it on `127.0.0.1:4318` and runs the Chromium specs. Uses the Chromium already in the Playwright cache; no workflow runs it |
| `test:all` | `npm run test:unit && npm run test:integration && npm run test:e2e` | All three layers, stopping at the first failure |
| `lint` | `eslint src sim && tsc --noEmit` | Lint and type-check |
| `balance` | `tsx sim/run.ts` | Headless balance run; writes `sim/out/<policy>-<date>.md` unless `--quiet` |
| `arena` | `tsx sim/arena.ts` | Sim arena runs |
| `batch` | `tsx sim/batch.ts` | Run a jobs file of sim runs in parallel |
| `desktop` | `npm run build && electron .` | Build, then open the desktop shell |
| `desktop:pack` | `npm run build && electron-builder --win dir` | Build, then package `release/win-unpacked/` |

Before every commit, CLAUDE.md asks for `npm run lint && npm run test`.

## Local dev setup

1. `npm install`. Add `ELECTRON_SKIP_BINARY_DOWNLOAD=1` to skip the Electron binary when you only need the web build, as CI does.
2. No config or secrets are needed. `BUTLER_API_KEY` exists only in GitHub Actions; releases go through `.github/workflows/itch.yml`, never from a local machine.
3. `npm run dev` for the browser build. `npm run desktop` for the shell (needs the Electron binary).
4. `npm run desktop:pack` only when preparing a Steam depot.
5. `npm run test:e2e` needs a Chromium for `@playwright/test` 1.64.1 in the Playwright browser cache and port 4318 free (`--strictPort`).

## Gotchas for implementers

- **No `build.json` locally.** The build label in the corner comes only from the itch workflow's `Stamp build` step. Local and desktop-pack builds show none; the fetch fails quietly (`src/main.ts`).
- **The desktop package isn't built in CI.** `release/` is made by hand with `npm run desktop:pack`, so nothing pins which commit a Steam depot came from.
- **Renaming the product doesn't move the save.** `userData` is pinned to `tide-of-orcs` in `desktop/main.cjs`; keep it, or players lose their saves on Steam (CLAUDE.md rule 5).
- **`base: './'` is load-bearing.** Both itch's subfolder hosting and `app://tide` need relative asset paths; every image loader prefixes `import.meta.env.BASE_URL`.
- **Edit test globs in `vitest.config.ts`.** The `test.include` left in `vite.config.ts` is no longer read. ARCHITECTURE.md still calls `test/` empty (F-005).
- **e2e is outside `npm run test` and CI.** Only `test:e2e` and `test:all` run Playwright, and its webServer always rebuilds `dist/` (`reuseExistingServer: false`).
- **Automated browsers start muted.** `navigator.webdriver` forces mute at boot (`src/main.ts`), so a capture script that needs audio must unmute.
- **Node version is pinned only in CI.** Nothing stops a local install on another Node major.

## Accuracy audit

- 2026-12-03, at `1bf6f21`. Read `package.json`, `package-lock.json` (versions of electron, vite, vitest, electron-builder, typescript), `vite.config.ts`, `tsconfig.json`, `electron-builder.yml`, `desktop/main.cjs`, `index.html`, `public/manifest.webmanifest`, `.gitignore` and the three workflows in full. Grepped the tracked tree, `node_modules` and docs excluded, for `import.meta.env`, `process.env`, `process.argv`, `localStorage`, `location.*`, `URLSearchParams` and `build.json`, and listed the tracked files for `.env*`, `.nvmrc` and separate Vitest or Playwright configs (none). Checked that no test file imports `src/main.ts` or `src/ui/panel.ts` and that `src/save/telemetry.test.ts` passes the build name explicitly. Electron, Vite and Vitest defaults couldn't be read because `node_modules` holds no packages, and the owner chose not to install them; those cells say unknown. Confirmed no secret value appears in this doc. Checked citations with `guard docs-check`. Raised no finding; cites F-005, F-023, F-029, F-030, F-032 and F-041.
- 2026-12-03, at `a1a1aa2` (correction after intake:testing-setup): that commit added `vitest.config.ts`, `playwright.config.ts`, `@playwright/test` 1.64.1 and the `test:unit`, `test:integration`, `test:e2e` and `test:all` scripts, which made the Scripts table, the `test.include` row, the test-versus-deployed intro and the `test/` gotcha stale. Read both configs, the `package.json` scripts, `test/setup/*.ts` and `test/e2e/smoke.spec.ts`; confirmed in the installed Vitest that it looks for `vitest.config` before `vite.config`. Added the two configs to `sources`. Only test settings were re-checked, so `verified` stays at `1bf6f21` and the Electron unknowns stand. Raised no finding.
