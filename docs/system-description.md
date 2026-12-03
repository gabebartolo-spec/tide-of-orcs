---
command: intake:create-system-description
verified: 6c6a02e
sources:
  - src/main.ts
  - src/game.ts
  - src/saveTriggers.ts
  - src/frameGuard.ts
  - src/save/storage.ts
  - src/save/telemetry.ts
  - desktop/main.cjs
  - vite.config.ts
  - electron-builder.yml
  - .github/workflows/*.yml
related: [architecture/file-tree.md, architecture/data-model.md, architecture/external-integrations.md, architecture/api-reference.md, domain/features.md, domain/glossary.md, domain/user-model.md, security/security.md, security/authorization.md, flows/user-flow.md, operations/configuration.md, operations/analytics-events.md]
---
# System Description

Let's Hunt Some Orc! is a single-player incremental tower-defence game. It runs entirely on the player's machine, in a desktop browser from a static itch.io page or inside a Windows Electron shell, with no server, no accounts and no network API.

**Sources:** the intake docs under `docs/` (each section names its own), the owner's [ARCHITECTURE.md](ARCHITECTURE.md) and [CLAUDE.md](../CLAUDE.md), the spec index [specs/INDEX.md](specs/INDEX.md) (baseline only, no other spec yet) and the code each section cites. **Last updated:** 2026-12-03 at `6c6a02e`.

## 1. Purpose and scope

**Sources:** [features.md](domain/features.md), [user-model.md](domain/user-model.md), [CLAUDE.md](../CLAUDE.md).

A lone elf archer holds a barricade against waves of orcs. The player aims a strike circle on the field and the bow fires on its own cadence; companions and the vanguard line fight without input. Between runs the player spends currencies on the Grove skill tree, the Heartwood tree, the encampment, a specialisation path and the satchel of loot, then replants for the next run. The only fail state is the barricade falling, and it costs no progress (CLAUDE.md rule 1).

[features.md](domain/features.md) groups what the code does into six areas: the run, between runs, satchel and loot, deeds, save and settings, and presentation and platform. These are the feature areas of the [baseline spec](specs/completed/baseline/overview.md).

There is one principal, the anonymous local player. [user-model.md](domain/user-model.md) describes it and its two state machines: the run (standing, boss wave, fallen) and the save (no save, saved, load failed).

Out of scope for the system as built: servers, accounts, multiplayer, offline progress (CLAUDE.md rule 2), analytics providers and any Steam client integration.

## 2. Components

**Sources:** [file-tree.md](architecture/file-tree.md), [api-reference.md](architecture/api-reference.md), [external-integrations.md](architecture/external-integrations.md), [ARCHITECTURE.md](ARCHITECTURE.md) §Principles and §Game loop.

The game is one browser bundle split into layers under `src/`. `src/main.ts` builds every runtime object and runs the `requestAnimationFrame` loop. `src/game.ts::GameController` is the one writer into the simulation; `src/ui/` and `src/render/` also call pure sim query helpers directly (F-033).

```mermaid
graph TD
  Page["index.html"] --> Main["src/main.ts (entry, rAF loop)"]
  Main --> Ctl["GameController (src/game.ts)"]
  Main --> Field["FieldRenderer, TreeRenderer, CampScene (src/render/)"]
  Main --> Panel["Panel and panes (src/ui/)"]
  Main --> Audio["AudioEngine (src/audio/engine.ts)"]
  Panel -- "intents" --> Ctl
  Ctl -- "tick, intents" --> Sim["Pure sim (src/sim/)"]
  Sim -- "SimEvent via EventBus" --> Ctl
  Sim --> Data["Data tables (src/data/)"]
  Ctl --> Save["Save layer (src/save/)"]
  Save --> LS[("localStorage")]
  Main --> Guard["frameGuard (src/frameGuard.ts)"]
  Guard --> LS
  Shell["Electron shell (desktop/main.cjs)"] -- "app://tide serves dist/" --> Page
  Tools["Headless sim tools (sim/*.ts)"] --> Sim
```

| Component | What it does | Status |
|---|---|---|
| Page shell, `index.html` | HUD, field canvas and panel markup; loads `src/main.ts` | wired |
| Entry and frame loop, `src/main.ts` | Builds the controller, renderers, panel and audio; runs the fixed-step loop and fans events out; autosaves every 20 s | wired |
| `src/game.ts::GameController` | Owns `SimState`, the event bus and save/load; exposes the intents (OP-004 to OP-034) | wired |
| Simulation, `src/sim/` | Pure fixed-step game rules at `src/data/balance.ts::STEP` (1/50 s); `src/sim/step.ts::step` is the tick | wired |
| Data tables, `src/data/` | Every tuning number and table: skill tree, orcs, bosses, Heartwood, loot, camp, paths, strings, audio cues | wired |
| Renderers, `src/render/` | Canvas 2D drawing of field, tree, camp scene and ceremony; sprite atlas with vector fallback (`src/render/sprites.ts::Sprites`) | wired |
| UI, `src/ui/` | DOM panel, HUD, satchel, camp, paths, deeds and settings; dispatches intents | wired |
| Audio, `src/audio/engine.ts::AudioEngine` | Web Audio SFX, ambience and music from sim events; a missing file plays silence | wired |
| Save layer, `src/save/` | Schema v18 (`src/save/schema.ts::CURRENT_VERSION`), migrations, localStorage read and write, failed-load backup, telemetry | wired |
| Save triggers, `src/saveTriggers.ts::bindSaveTriggers` | Saves on `pagehide`, `beforeunload` and tab hide | wired |
| Frame guard, `src/frameGuard.ts::guard` | Runs each frame step guarded; keeps the newest five errors | wired |
| Electron shell, `desktop/main.cjs` | Serves `dist/` over `app://tide` with a sandboxed renderer (`serve`, `open`) | wired (desktop build) |
| Headless sim tools, `sim/run.ts`, `sim/arena.ts`, `sim/batch.ts` | Balance runner, arena and batch runner over the pure sim | wired (CI and dev) |
| Path sigil art, `src/data/pathArt.ts` and `public/sigils/` | Image lookup for path sigils; only its test imports it (F-024) | built, not wired |
| Steam achievement names, `src/data/achievements.ts::steamName` | Maps an achievement id to a Steam API name; only its test calls it (F-031) | built, not wired |
| `GameController.castFireball` and `canPullBack` | Intent wrappers with no caller; `canReplant` is called only by its test (F-034) | built, not wired |
| `src/ui/wood/sprout.svg` | UI art referenced nowhere (F-025) | built, not wired |

No component is `planned`: the spec index holds only the baseline. Owner plans in `docs/plans/` and `docs/BACKLOG.md` are not specs and are not drawn here.

There are no services, workers, queues or caches beyond the browser's own. The one data store is `localStorage` (section 3).

## 3. Data flow

**Sources:** [data-model.md](architecture/data-model.md), [user-flow.md](flows/user-flow.md), [analytics-events.md](operations/analytics-events.md), [ARCHITECTURE.md](ARCHITECTURE.md) §Game loop and §Events.

```mermaid
flowchart LR
  Pointer["Pointer, touch, keys"] --> UI["src/ui/ and src/main.ts handlers"]
  UI -- "setAim, buy, replant, ..." --> Ctl["GameController"]
  Ctl -- "tick(STEP) with aim" --> Sim["src/sim/step.ts::step"]
  Sim -- "SimEvent" --> Bus["EventBus"]
  Bus -- "drained once per frame" --> Out["Field, Panel, AudioEngine"]
  Out --> Screen["Canvas, DOM, speakers"]
  Ctl -- "save(): every 20 s, on hide or unload, after intents" --> SaveKey[("tide-of-orcs-v1")]
  SaveKey -- "readSave, migrate, loadState at boot" --> Ctl
  Ctl -- "replant, loot events" --> Log[("telemetry and loot-log keys")]
  Ctl -- "exportSave" --> Clip["Clipboard / Settings text box"]
  Clip -- "importSave" --> Ctl
  Log -- "telemetry() download, dev builds only" --> File["JSON file"]
```

- **Entry.** Input arrives as DOM events. The UI turns them into `GameController` intents. The aim is passed into each sim tick; with no aim the elf holds fire.
- **Movement.** The sim advances in fixed steps. It emits `SimEvent`s on an `EventBus` that the frame loop drains once per frame for the field, the panel and audio. The renderers read sim state and never write it.
- **Storage.** Nine `localStorage` keys, listed with their writers and read checks in [data-model.md](architecture/data-model.md#storage-keys): the save, its failed-load backup, run telemetry, the loot log and its start time, the error log and three preference keys. The Electron build pins its `userData` folder so the same keys survive a rename.
- **Exit.** Nothing leaves the machine at runtime. Export puts a base64 save string on the clipboard. In dev builds a run-log JSON can be downloaded ([analytics-events.md](operations/analytics-events.md)). Shipped builds still write the run and loot logs (F-044).
- **Personal data.** None. There is no identity, no account and no user id; the logs hold game values only ([analytics-events.md](operations/analytics-events.md#identity-properties-and-screenpage-logging)).

Open findings on this flow:
- F-026: a save with a partial nested object loads, then throws outside the load guard, so the game no longer boots.
- F-027: load checks no saved value against its data table.
- F-035: after a failed load nothing tells the player that saves are blocked.
- F-036: wipe leaves the old game's run telemetry, loot log and loot start time.
- F-043: a pulled-back run shows the "wall fell" title after a reload or import.
- F-048: import reports success and swaps the game when storage refused to write the imported save.

## 4. Security architecture

**Sources:** [security.md](security/security.md), [authorization.md](security/authorization.md), [configuration.md](operations/configuration.md#library-security-settings).

- **Authentication.** None. There are no accounts, sessions or tokens; whoever holds the browser profile or the desktop install is the player.
- **Authorization model.** One principal, gated only by game state. The fallen, standing and boss-wave checks, costs and unlocks are game rules in `src/sim/`, not security, and all of them are client-side: the player can edit `localStorage` directly. Every operation, its principal columns and the access invariants are in [authorization.md](security/authorization.md). Production builds expose no global handle to the controller. Dev builds expose `window.__tide`.
- **Trust boundaries.** Three are real ([security.md](security/security.md)):
  - the Electron main process against content in the game window: sandboxed renderer, no preload, `app://` confined to `dist/`, off-origin navigation blocked;
  - the save import path against a save string someone else wrote;
  - CI, which holds the itch key.
- **Secrets.** The game build holds none. The one secret is `BUTLER_API_KEY`, a GitHub Actions secret exposed only to the itch push step.
- **Encryption.** Not present at the application level. Storage is plain `localStorage` and the export string is base64, not encrypted. Transport is whatever the static host serves; the repo sets no headers.

Open security findings (plain terms only; reproduction detail is kept out of the repo):
- F-041 (Medium): item strings from an imported save reach `innerHTML` unescaped, so a crafted save string runs its own script in the game page. Open question 3 in [intake-findings.md](intake-findings.md) asks whether itch.io shares a storage origin between games, which would widen its reach.
- F-030: the desktop shell hands any `window.open` URL to the OS with no allowlist.
- F-046: the desktop `app://` handler throws on a malformed percent-encoded path instead of answering it.
- F-047: neither target sets a Content-Security-Policy, and the desktop shell sets no permission handler.
- F-029: committed Meshy task records hold signed asset links.
- F-032: the itch release workflow installs butler `LATEST`, unpinned and unchecked.
- F-049, F-050, F-051: dev dependency advisories (cross-spawn, tar, minimatch), reached only by lint and build tools.
- F-045 and F-052 are refusal gaps in intents (a non-numeric tier on Replant; an unknown id on `buyHw` and `upgradeBuilding`).

## 5. API surface

**Sources:** [api-reference.md](architecture/api-reference.md).

The game has no network API. Two surfaces can be called, and [api-reference.md](architecture/api-reference.md) lists all 34 operations:

- **Electron shell (desktop only).** The `app://tide` request handler and the `will-navigate` and `window.open` handlers (OP-001 to OP-003) in `desktop/main.cjs`.
- **In-process intents.** The public methods of `src/game.ts::GameController` (OP-004 to OP-033), plus the Settings panel's direct writes to `game.settings` (OP-034). They run synchronously on the page's main thread and check game rules, never the caller.

Open findings on this surface: F-033 (`ui/` and `render/` call pure sim helpers directly, unlike what CLAUDE.md and ARCHITECTURE say), F-034 (intents with no caller), F-037 (Medium: once the checkpoint reaches wave 16, Pull back and March again loop with no play, and each loop counts a prestige and grows the heirloom) and F-038 (`toggleHeirloom` names a heirloom without the Heirloom Heartwood node).

## 6. External dependencies

**Sources:** [external-integrations.md](architecture/external-integrations.md), [configuration.md](operations/configuration.md).

At runtime the game calls no third-party service. Every request goes to its own origin.

| Dependency | Used for | What breaks without it |
|---|---|---|
| itch.io HTML5 host | Serves the web build | The web release has nowhere to run; the code is unaffected |
| butler (`LATEST`, from itch) | `.github/workflows/itch.yml` pushes `dist/` to itch | Releases to itch stop; nothing else |
| GitHub Actions | CI checks, the balance batch runner, the itch release | No automatic lint, test, balance smoke or build on PRs, and no tagged release |
| Electron and electron-builder (devDependencies) | The desktop shell and the Windows package for a Steam depot | The desktop build; the web build is unaffected |
| Browser platform APIs (Canvas 2D, Web Audio, `localStorage`, Clipboard, Fullscreen) | Drawing, sound, the save, export, phone fullscreen | Without `localStorage` writes fail silently and nothing persists. Without Web Audio the game is silent. Without the clipboard, export still leaves the string in the text box |
| Static assets under `public/` | Sprites, decor, items, audio | Missing files fall back to vector draws or silence |
| Art tools (Meshy, Tripo, ElevenLabs, Suno, Cascadeur), Playwright, local Chrome, ffmpeg | Developer tooling only | New art and captures; never the running game |

The project ships no runtime dependency; `package.json` holds devDependencies only. No Steamworks SDK is present (F-031).

## 7. Infrastructure and operations

**Sources:** [configuration.md](operations/configuration.md), [analytics-events.md](operations/analytics-events.md), [external-integrations.md](architecture/external-integrations.md), [ARCHITECTURE.md](ARCHITECTURE.md) §Build & deploy.

- **Environments.** There is one target and no per-environment config. Vite's mode is the only switch inside the bundle: `import.meta.env.DEV` gates `window.__tide` and the run-log download. Web and desktop ship the same `dist/`. The build profiles (dev server, web build, desktop run, desktop package, itch release, CI check, balance batch) are tabled in [configuration.md](operations/configuration.md#build--deploy-profiles).
- **Configuration.** Build-time values come from Vite. Package and shell settings are hardcoded in `vite.config.ts`, `desktop/main.cjs` and `electron-builder.yml`. Game tuning lives in `src/data/` as game data, not deployment config. No `.env` file exists.
- **Deployment.** Web: an `m*` or `v*` tag (or a manual run) of `.github/workflows/itch.yml` lints, tests, builds, writes `dist/build.json` and pushes to itch. The repo has tags `m0` and `m1`. Desktop: `npm run desktop:pack` writes an unsigned `release/win-unpacked/` folder by hand. ARCHITECTURE.md says it is not yet uploaded to Steam.
- **Monitoring.** None leaves the machine. The frame guard keeps the newest five errors in `tide-of-orcs-errors`. The local playtest log keeps the newest 500 run records and 5000 loot records ([analytics-events.md](operations/analytics-events.md)). F-044 covers shipped builds writing that log with no way to read it.
- **Performance budget.** 60 fps with 160 orcs on screen on a mid-range desktop PC (CLAUDE.md rule 7). The sim is fixed-step and independent of render.

## 8. Change management

**Sources:** [CLAUDE.md](../CLAUDE.md) "Working in this repo", `.github/workflows/ci.yml`, [README.md](README.md) quickstart, [specs/INDEX.md](specs/INDEX.md).

- **Branches and review.** One branch and one PR per backlog row, never a direct push to `main`. The repo has no auto-merge, and the author merges their own PR once CI is green (CLAUDE.md).
- **Local gate.** `npm run lint && npm run test` before every commit.
- **CI gate.** `.github/workflows/ci.yml` runs on every push to `main` and every pull request: lint (`eslint src sim && tsc --noEmit`), `npm test` (the Vitest `unit` and `integration` projects), a 30-minute greedy balance run, then the production build. The Playwright e2e layer runs only on request (`npm run test:e2e`). CI never runs it.
- **Docs with code.** A behaviour change updates its owner doc in the same commit. Save schema changes need a migration and a fixture, and the director's approval (CLAUDE.md).
- **Spec workflow.** From intake on, planned changes are specs under `docs/specs/`, listed in the generated [INDEX.md](specs/INDEX.md). The [baseline spec](specs/completed/baseline/overview.md) records the system as intake found it. Later specs name the feature areas they change, and a rerun of this procedure folds each completed spec into this document.

## Change history

| Spec | Folded in | Sections changed |
|------|-----------|------------------|
| baseline | 2026-12-03 | all |

## Accuracy audit

2026-12-03, against `6c6a02e` (branch intake/2026-12-03).

- Read all twelve intake docs, [intake-findings.md](intake-findings.md) (F-001 to F-052, Open questions 1 to 3), the owner's ARCHITECTURE.md and CLAUDE.md, and `.github/workflows/ci.yml`. Each section names the docs it draws on. Facts owned by another doc are linked there, not restated.
- Checked against the code by grep:
  - the objects `src/main.ts` constructs (`GameController`, `FieldRenderer`, `TreeRenderer`, `Panel`, `AudioEngine`, `CampScene`, `AimTracker`), the 20 s autosave, the `build.json` fetch and the dev-only `window.__tide`;
  - `src/data/balance.ts::STEP`, `src/save/schema.ts::CURRENT_VERSION` (18), `src/save/storage.ts::readSave`, `writeSave` and `importSave`;
  - `src/saveTriggers.ts::bindSaveTriggers`, `src/frameGuard.ts::guard`, `src/sim/events.ts::EventBus` and `src/render/sprites.ts::Sprites`;
  - `desktop/main.cjs` (`serve`, `open`, `ORIGIN`, `DIST`).
- Confirmed each built-but-not-wired row:
  - no runtime import of `src/data/pathArt.ts`;
  - `steamName` called only in `src/sim/achievements.test.ts`;
  - no caller of `GameController.castFireball` or `canPullBack` outside `src/game.ts` and tests.
- Confirmed the tags `m0` and `m1` with `git tag`. Finding ids and their severities come from the tracker's Summary. Security findings are cited with their plain-terms text only.
- Human-voice pass by hand: no em dashes, no sentences opening with "And" or "But", no filler.
- Findings raised: none.
