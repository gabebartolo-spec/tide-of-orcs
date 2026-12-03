---
command: intake:document-file-tree
verified: 0cc5ace
sources:
  - package.json
  - tsconfig.json
  - vite.config.ts
  - vitest.config.ts
  - playwright.config.ts
  - eslint.config.js
  - electron-builder.yml
  - index.html
  - src/*.ts
  - src/*/*.ts
  - sim/*.ts
  - desktop/main.cjs
  - .github/workflows/*.yml
related: [intake-existing-docs.md, architecture/data-model.md, architecture/external-integrations.md, architecture/api-reference.md, flows/user-flow.md, system-description.md]
---
# File Tree

Let's Hunt Some Orc! is a TypeScript browser game built with Vite. It draws with Canvas 2D under a plain DOM panel, uses no UI framework, and ships to the web and, through an Electron shell, to the Windows desktop. This map shows where each kind of code and asset lives, how the source is split into layers, and where new work goes.

**Sources of truth (read these if this doc and the repo disagree):**
- The layer split: the module headers in `src/` and the CLAUDE.md "Code conventions", enforced in part by `eslint.config.js` (no `Date` in `src/sim/**` and `src/data/**`).
- Build and entry: `package.json` (scripts, `main`), `index.html` (loads `/src/main.ts`), `vite.config.ts`, `tsconfig.json`, `electron-builder.yml`.

> The owner's own layout is `docs/ARCHITECTURE.md` §Repo layout. It is partly stale (F-001, F-005: it calls `test/` empty) and lists only `src/` and `sim/run.ts`, so this doc covers the rest. Every owner doc and its open findings are listed in [intake-existing-docs.md](../intake-existing-docs.md). Findings live in [intake-findings.md](../intake-findings.md).

## Annotated directory tree
```
.
├── index.html                 page shell: header HUD, field canvas, panel markup; loads /src/main.ts and /src/ui/style.css
├── package.json               npm scripts (dev, build, test, test:unit, test:integration, test:e2e, test:all, lint, balance, arena, batch, desktop, desktop:pack); devDependencies only
├── tsconfig.json              strict type check for src/, sim/ and test/ (noEmit; Vite does the bundling)
├── vite.config.ts             Vite base './', es2022 build; its own Vitest test globs are dropped by vitest.config.ts
├── vitest.config.ts           Vitest: vite.config.ts plus the unit and integration projects and the safety guard
├── playwright.config.ts       Playwright e2e: builds dist/ and serves it with vite preview on 127.0.0.1:4318, Chromium only
├── eslint.config.js           recommended JS + typescript-eslint; bans the Date global in src/sim and src/data
├── electron-builder.yml       Windows desktop package (release/win-unpacked/) for a Steam depot
├── CLAUDE.md, CREDITS.md      agent guide; asset credits
├── src/                       the game (first-party; everything the browser runs)
│   ├── main.ts                browser entry: builds GameController, renderers, Panel, AudioEngine; runs the rAF loop
│   ├── game.ts                GameController: owns SimState, events and save/load; the only writer into src/sim/ (F-033)
│   ├── frameGuard.ts          runs each frame step guarded so one throw never stops the loop; keeps recent errors
│   ├── saveTriggers.ts        saves on pagehide, beforeunload and tab hide
│   ├── sim/                   pure fixed-step simulation: state, step, combat, wall, vanguard, bosses, loot, tree, prestige, camp, achievements
│   ├── data/                  every number and data table: balance, skill tree, orcs, bosses, Heartwood, loot, camp, paths, strings, audio cues, presentation, touch, settings
│   ├── render/                canvas renderers (field, skill tree, camp scene, ceremony) and their helpers; palette tokens; never mutates sim state
│   ├── ui/                    DOM panel, HUD, satchel, camp, paths, tooltips, aim input, style.css
│   │   ├── fonts/             heartwood-400.woff2, the bundled display face
│   │   ├── look/              SVG button and plaque art used by style.css
│   │   └── wood/              carved-wood frame, grain and root art used by style.css (sprout.svg unused, F-025)
│   ├── save/                  schema (CURRENT_VERSION 18), migrations, localStorage, telemetry
│   │   └── fixtures/          v1.ts to v17.ts: one saved game per retired schema version, for migration tests
│   └── audio/                 Web Audio engine: ambient, music beds, boss track, SFX from sim events
├── sim/                       headless Node tools over src/sim and src/data (run with tsx)
│   ├── run.ts                 balance runner (npm run balance; CI smoke run)
│   ├── arena.ts               drops chosen orcs on a fresh field at any wave (npm run arena)
│   ├── batch.ts, batchParse.ts  batch runner over a jobs file and its report parser (npm run batch)
│   ├── cli.ts                 argument checks shared by the runners
│   ├── spearman.ts            one pacing comparison (npx tsx sim/spearman.ts)
│   ├── batches/               jobs files (*.txt) and RUN, the file whose change starts the balance-batch workflow
│   └── results/               committed summary.md and runs.csv per batch
├── test/                      cross-module tests (intake:testing-setup); unit tests also sit beside the code in src/ and sim/
│   ├── unit/                  Vitest unit project: smoke test and the safety guard's own tests
│   ├── integration/           Vitest integration project: GameController and save/load over the in-memory storage double
│   ├── e2e/                   Playwright specs (*.spec.ts) against the production build in Chromium
│   ├── helpers/               storage double, fixed clock, GameController fixtures, safety checks
│   └── setup/                 the safety guard: Vitest globalSetup and setupFiles, Playwright globalSetup
├── desktop/
│   ├── main.cjs               Electron shell: serves dist/ over app://tide, pins userData
│   └── icon.png               app icon for the packaged exe
├── public/                    static files Vite copies into dist/ as is; loaders fall back to vector draws or silence when one is missing
│   ├── sprites/               sheet_*.webp sprite sheets and atlas.json; half/ holds half-size sheets for the phone tier
│   ├── items/                 one 128 px icon per item id
│   ├── decor/                 backdrop plates, ground, trees, wall tiers and stages, wall cosmetics; camp/ holds camp building images
│   ├── ui/                    carved HUD and panel pieces (1x and @2x WebP), glyph SVGs
│   ├── vfx/                   effect flipbook strips
│   ├── audio/                 SFX, ambient and music (.ogg with .mp3 fallback); ui/ holds UI sounds
│   ├── sigils/                path sigil images, never loaded at runtime (F-024)
│   └── manifest.webmanifest, favicon.png, icon-*.png   web app manifest and icons
├── tools/                     dev-only scripts, not part of the build
│   ├── *.mjs                  headless-Chrome captures and perf checks against a running dev server (perf160, mobile-*, satchel-*, ...)
│   ├── trailer/               launch-trailer capture rig, scenes and edit scripts
│   ├── typeface/              builds the Heartwood font (see its README.md)
│   ├── sfx-master.sh          masters a raw SFX take into .ogg and .mp3
│   └── wall_spots.py          prints WALL_SPOTS rows for src/data/presentation.ts
├── scripts/look/ink_outline.py  bakes the ink outline into every public/sprites sheet
├── .claude/skills/mixamo-animate/  project skill: SKILL.md plus the Blender sprite and decor pipeline under scripts/
├── art/                       Blender sources (melee/, with licences) and UI carving scripts (ui/)
├── meshy_output/              Meshy jobs (.glb, .png, request JSON), icon render scripts, APPROVED.md and PATHS.md
├── previews/                  committed review captures, one folder per backlog item
├── docs/                      owner docs (GDD, BALANCE, SKILL-TREE, ARCHITECTURE, ...), art/, itch/, log/, plans/, intake files
└── .github/workflows/         ci.yml, itch.yml, balance-batch.yml
```
Left out: `node_modules/` (Playwright writes its results to `node_modules/.playwright/test-results`), `dist/`, `release/`, `sim/out/`, `tools/typeface/out/` and `tools/trailer/out*/` (all git-ignored).

## Layered module structure
There is no router and no framework discovery. The browser loads one module, `src/main.ts`, and everything else is reached through relative imports. The layout is a set of layers, each a folder under `src/`, with rules set by CLAUDE.md and the module headers.

| Convention | Meaning | Example in repo |
|---|---|---|
| One entry module | `index.html` loads `/src/main.ts` as a module script; it wires everything | `src/main.ts` |
| One gate into the sim | UI and main code call sim functions only through `GameController` methods (intents) | `src/game.ts::GameController` |
| Pure sim | `src/sim/` takes `dt` and a seeded RNG, never the clock or DOM. ESLint enforces the `Date` ban; the rest is convention | `src/sim/step.ts::step`, `src/sim/rng.ts::createRng` |
| Data, not code | Numbers and tables live in `src/data/`; systems read the derived `Stats`, and only `deriveStats` reads node ids | `src/data/skillTree.ts::NODES`, `src/sim/stats.ts::deriveStats` |
| Events out of the sim | The sim pushes `SimEvent`s on an `EventBus`; render, UI and audio drain them once per frame | `src/sim/events.ts::EventBus`, `src/data/audio.ts::cueFor` |
| Render reads only | Renderers draw from sim state and never write it | `src/render/field.ts::FieldRenderer` |
| Palette tokens | Render colours come from `P`, never hex literals | `src/render/palette.ts::P` |
| Tests beside code, cross-module tests in `test/` | `*.test.ts` next to the module. `vitest.config.ts` sorts them into two projects: `unit` (`src/**`, `sim/**`, `test/unit/**`) and `integration` (`test/integration/**`). Playwright runs `test/e2e/**/*.spec.ts` | `src/sim/heartwood.test.ts`, `test/integration/smoke.test.ts` |
| Named exports, relative imports | No default exports in `src/` or `sim/`; no path aliases in `tsconfig.json` | `sim/run.ts` imports `../src/sim/step` |
| Assets by URL | Loaders build URLs under `public/` from `import.meta.env.BASE_URL` | `src/render/sprites.ts::ATLAS_URL`, `src/data/itemArt.ts::ITEM_ICON_DIR` |

Layer map (who may import whom, as the code does it today):

| Layer | Imports from | Imported by |
|---|---|---|
| `src/data/` | other `src/data/` files; type-only imports from `src/sim/` (for example `SimEvent` in `src/data/audio.ts`) | everything |
| `src/sim/` | `src/data/`, other `src/sim/` | `src/game.ts`, `src/save/`, `src/render/` and `src/ui/` (types and pure helpers such as `wallX`), `sim/*.ts` |
| `src/save/` | `src/sim/`, `src/data/` | `src/game.ts` |
| `src/render/`, `src/ui/`, `src/audio/` | `src/data/`, `src/sim/` (reads), each other | `src/main.ts` |
| `src/game.ts` | `src/sim/`, `src/save/`, `src/data/` | `src/main.ts`, `src/ui/` |
| `sim/*.ts` (Node) | `src/sim/`, `src/data/` | npm scripts, CI |

## Where new code goes
| You are adding... | Put it in... | Notes |
|---|---|---|
| A sim system or rule | a new or existing file in `src/sim/`, called from `src/sim/step.ts::step` | No DOM, no clock, RNG from state; numbers go in `src/data/` (CLAUDE.md rule 3; F-023 lists current exceptions) |
| A tuning number or formula | `src/data/balance.ts` (or the matching `src/data/` table) | Mirror it in `docs/BALANCE.md` `## Current`, with a test |
| A skill tree node | `src/data/skillTree.ts::NODES` and `docs/SKILL-TREE.md` | Its effect goes through `src/sim/stats.ts::deriveStats`, never read by id elsewhere |
| A player action | a method on `src/game.ts::GameController`, called from `src/ui/` | The UI never calls `src/sim/` directly |
| A sim event | the `SimEvent` union in `src/sim/events.ts` | Render, UI and audio react in their own `consume`/`handleEvents` paths |
| A sound | a cue in `src/data/audio.ts::CUES`, file at `public/audio/<cue>.ogg` and `.mp3` (UI sounds: `file: 'ui/<name>'` under `public/audio/ui/`) | Master raw takes with `tools/sfx-master.sh`; missing files play silence |
| Field or camp drawing | `src/render/`; timings and sizes in `src/data/presentation.ts` | Colours from `src/render/palette.ts::P` |
| A sprite animation | sheets and `atlas.json` in `public/sprites/` (and `half/`), built by `.claude/skills/mixamo-animate/scripts/build_sprites.ps1` and `pack_sprites.py` | Atlas keys are data; `src/render/sprites.ts` falls back to the vector draw |
| An item icon | `public/items/<id>.webp`, looked up by `src/data/itemArt.ts` | Rendered from the approved Meshy model (`meshy_output/APPROVED.md`, `render_icons.py`, `centre_icons.py`) |
| A panel, tab or HUD piece | `src/ui/` (a module per pane), markup in `index.html`, styles in `src/ui/style.css` | Copy in `src/data/strings.ts::STR` |
| A save field | `src/save/schema.ts` (bump `CURRENT_VERSION`), a step in `src/save/migrate.ts::migrations`, and a fixture `src/save/fixtures/v<old>.ts` | Ask the director first (CLAUDE.md); `src/save/oldSaves.test.ts` plays every fixture |
| A test | a unit test as `<module>.test.ts` beside the module (or under `test/unit/`); a GameController or save round trip under `test/integration/`; a browser test as `test/e2e/<name>.spec.ts` | Shared helpers are in `test/helpers/` (`test/helpers/memoryStorage.ts::installMemoryStorage`, `test/helpers/controller.ts::freshController`, `test/helpers/clock.ts::fixClock`). `npm run test` runs unit and integration; e2e runs under `npm run test:e2e` or `test:all`, and on every PR in CI |
| A balance experiment | a jobs file in `sim/batches/`, then point `sim/batches/RUN` at it on a `claude/**` branch | `.github/workflows/balance-batch.yml` runs it. A local run writes to `sim/out/` (ignored); results worth keeping are committed under `sim/results/<label>/` |
| A capture or perf check | `tools/<name>.mjs` | Needs `npm run dev` on a port and a Chrome debug port, as each header says |
| A session log | `docs/log/YYYY-MM-DD.md` | CLAUDE.md "Working in this repo" |

## Config files
| File | Purpose |
|---|---|
| `package.json` | Scripts; `main` is `desktop/main.cjs` for Electron; `"type": "module"`; devDependencies only (no runtime dependencies) |
| `package-lock.json` | Pinned dependency tree (`npm ci` in every workflow) |
| `tsconfig.json` | Strict TS (ES2022, `moduleResolution: Bundler`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), `noEmit`; includes `src`, `sim`, `test` |
| `vite.config.ts` | `base: './'` for itch.io and `app://`; build target es2022, no sourcemaps. Its `test.include` is no longer read: `vitest.config.ts` drops the `test` block |
| `vitest.config.ts` | Merges `vite.config.ts` without its `test` block; projects `unit` and `integration`; `globalSetup` `test/setup/globalSetup.ts` and `setupFiles` `test/setup/guard.ts` (the safety guard) |
| `playwright.config.ts` | e2e under `@playwright/test` 1.64.1: `testDir` `test/e2e`, one Chromium project, one worker, no retries; `webServer` runs `npm run build` then `vite preview` on `127.0.0.1:4318`; `globalSetup` `test/setup/e2eGlobalSetup.ts` |
| `eslint.config.js` | Lint rules for `npm run lint` (`eslint src sim && tsc --noEmit`) |
| `electron-builder.yml` | `npm run desktop:pack`: Windows `dir` target in `release/`, `desktop/icon.png`, English locale only |
| `.gitignore` | Ignores build output, `sim/out`, `release`, `tools/typeface/out` |
| `tools/trailer/.gitignore` | Ignores the trailer rig's `out/` and `out2/` |
| `public/manifest.webmanifest` | Web app manifest linked from `index.html` |
| `.github/workflows/ci.yml` | On push to main and PRs: lint, test, audit of shipped packages, a 30-minute greedy balance run, build; a second job runs the Playwright e2e layer |
| `.github/workflows/itch.yml` | On `m*` and `v*` tags or by hand: lint, test, build, stamp `dist/build.json`, push to itch.io with butler |
| `.github/workflows/balance-batch.yml` | On `claude/**` pushes that change `sim/batches/RUN`: one job per batch label |

## Gotchas for implementers
- **Two Vitest globs, one in use.** `vite.config.ts` still has a `test.include`, but Vitest reads `vitest.config.ts`, which strips that block and sets its own per project. Change the globs in `vitest.config.ts`.
- **The safety guard fails closed.** Every Vitest and Playwright session first checks that asset bases, page origins and storage are local (`test/helpers/safety.ts::assertLocalTargets`), and each Vitest worker wraps `fetch` so a non-loopback request throws (`test/helpers/safety.ts::guardFetch`). A test that needs a remote URL fails by design.
- **Lint covers `test/` only by type.** `tsc --noEmit` checks `test/` through `tsconfig.json` `include`; `eslint src sim` does not lint it. Neither checks `vitest.config.ts` or `playwright.config.ts`, which sit outside `include`.
- **Two `sim` folders.** `src/sim/` is the game's simulation; top-level `sim/` is Node tooling that imports it. `npm run lint` checks both.
- **Most asset scripts live inside a skill.** Code comments name `scripts/...` paths such as `scripts/ground/bake_ground.py` and `post_wall_decor.py`. Apart from `scripts/look/ink_outline.py`, these files are under `.claude/skills/mixamo-animate/scripts/`, not the root `scripts/` folder.
- **Dead path art.** `src/data/pathArt.ts` and `public/sigils/` are not used at runtime; sigils are vector-drawn by `src/render/sigil.ts::drawSigil` (F-024).
- **Phone sheets must match.** `src/render/sprites.ts` loads `public/sprites/half/` on the cheap quality tier with frame rects halved, so a changed sheet needs its half-size copy.
- **Dev-only hooks.** `src/main.ts` exposes `window.__tide` only in dev builds, and most `tools/*.mjs` captures and the trailer rig drive the game through it. It also fetches `./build.json`, which only the itch workflow writes.
- **Tool dependencies outside `package.json`.** `tools/trailer/rig.mjs` loads `playwright`, which is not a direct devDependency (the lockfile installs `playwright` 1.64.1 only as a dependency of `@playwright/test`); the `tools/*.mjs` captures spawn a local Chrome. Python scripts under `art/`, `meshy_output/` and the skill run in Blender or a local Python.
- **Committed review output.** `previews/`, `sim/results/` and `meshy_output/` hold generated images and data kept in git on purpose; `sim/out/` is the ignored scratch output.
- **Frozen file.** `docs/prototype.html` is never edited (CLAUDE.md).

## Accuracy audit
- 2026-12-03, at `0cc5ace`: listed tracked files with `git ls-files`, read each source file's module header, `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `electron-builder.yml`, `index.html` and the three workflows. Checked each cited symbol by grep (`GameController`, `step`, `createRng`, `NODES`, `deriveStats`, `EventBus`, `cueFor`, `CUES`, `FieldRenderer`, `P`, `ATLAS_URL`, `ITEM_ICON_DIR`, `migrations`, `STR`, `drawSigil`), the absence of default exports and path aliases, the runtime importers of `src/data/pathArt.ts` (none) and the references to each `src/ui/wood` and `src/ui/look` file. Confirmed the skill-folder location of the asset scripts that comments cite. Raised F-024 and F-025; cites F-001, F-005 and F-023.
- 2026-12-03, at `dc2f2f7` (intake:document-api): the `src/game.ts` line said GameController is "the only caller into src/sim/". `ui/` and `render/` call pure sim query helpers directly, so it now says "the only writer" and cites F-033. See [api-reference.md](api-reference.md).
- 2026-12-03, at `a1a1aa2` (correction after intake:testing-setup): that commit added `test/`, `vitest.config.ts`, `playwright.config.ts`, `@playwright/test` 1.64.1 and the `test:*` scripts, so the tree, the "Tests beside code" row, the "A test" placement row, the config table and the gotchas no longer matched. Read both new configs, the `package.json` scripts, `test/setup/*.ts` and the exports of `test/helpers/*.ts`; replaced the "`test/` is configured but absent" gotcha; added the two configs to `sources`. Only the test-related claims were re-checked, so `verified` stays at `0cc5ace`. F-005 is still cited for ARCHITECTURE.md calling `test/` empty. Raised no finding.
