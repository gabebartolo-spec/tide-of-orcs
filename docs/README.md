---
command: intake:create-onboarding
verified: ae6ec5d
sources:
  - package.json
  - .github/workflows/ci.yml
related: []
---
# Let's Hunt Some Orc! Documentation

Let's Hunt Some Orc! is a single-player incremental tower-defence game. It is written in strict TypeScript, built with Vite, tested with Vitest (unit and integration) and Playwright (browser end to end), and drawn with Canvas 2D under a plain DOM panel. It ships as a static web build for itch.io, and an optional Electron shell (`desktop/main.cjs`) packages the same build for the Windows desktop.

## Quickstart

**Prerequisites.** Node and npm. CI pins Node 22 (`actions/setup-node`, `node-version: 22` in `.github/workflows/ci.yml`). Nothing pins it locally: the repo has no `engines` field, `.nvmrc` or `.node-version`. There is one package (`package.json`) and no sub-packages.

**Install.**

```
npm install
```

CI runs `npm ci` with `ELECTRON_SKIP_BINARY_DOWNLOAD=1`, which skips the Electron binary. Use the same variable when you only need the web build. No local config, env file or secret is needed. The one secret, `BUTLER_API_KEY`, lives only in GitHub Actions for the itch release.

**Run.**

```
npm run dev            # Vite dev server
npm run preview        # serve the built dist/
npm run desktop        # build, then open the Electron shell (needs the Electron binary)
npm run desktop:pack   # build, then package release/win-unpacked/ (Steam depot)
```

**Check.** Run `npm run lint && npm run test` before every commit (CLAUDE.md). CI runs these steps in this order on every push to `main` and every pull request:

```
npm run lint      # eslint src sim && tsc --noEmit
npm test          # vitest run
npm run balance -- --minutes 30 --policy greedy --quiet
npm run build     # tsc --noEmit && vite build, into dist/
```

`npm test` runs the Vitest `unit` and `integration` projects. Each layer also has its own script, and the browser layer runs only on request (CI never runs it):

```
npm run test:unit         # vitest run --project unit
npm run test:integration  # vitest run --project integration
npm run test:e2e          # playwright test: builds dist/, serves it on 127.0.0.1:4318, runs Chromium
npm run test:all          # all three in turn
```

**Simulation.** `npm run balance` plays the pure sim headless with a scripted policy (`sim/run.ts`). `npm run arena` drops chosen orcs on a field at any wave (`sim/arena.ts`). `npm run batch -- jobs.txt` runs a jobs file of balance runs over several seeds (`sim/batch.ts`). Each file's header lists its flags.

The full script table, the local setup notes and the build profiles are in [operations/configuration.md](operations/configuration.md).

## Project structure

`src/` holds the game in layers: pure simulation (`src/sim/`), drawing (`src/render/`), the DOM panel (`src/ui/`), data tables (`src/data/`) and the save (`src/save/`), with `src/game.ts` as the controller between UI and sim. `sim/` holds the headless balance tools and `desktop/` the Electron shell. Unit tests sit beside the code; `test/` holds the cross-module unit, integration and e2e tests, their helpers and the safety guard that keeps every test run local. The annotated map is [architecture/file-tree.md](architecture/file-tree.md).

## Documentation index

### Architecture
- [File tree](architecture/file-tree.md): every top-level folder, the module layers and where new code goes.
- [Data model](architecture/data-model.md): the nine localStorage keys, the save document, its migrations and the tables saved ids point into.
- [External integrations](architecture/external-integrations.md): the Electron shell, itch.io and butler, GitHub Actions and the art tools.
- [API reference](architecture/api-reference.md): the Electron `app://` handler and the `GameController` intents. The game has no network API.

### Domain
- [Player model](domain/user-model.md): one anonymous local player, with the run and save states that gate each intent.
- [Features](domain/features.md): what the code does today, mapped to the files that do it.
- [Glossary](domain/glossary.md): the game's own words and what each means in the code.

### Security
- [Security mechanisms](security/security.md): the Electron main process, the save import path and the CI secret.
- [Authorization](security/authorization.md): the one principal and the game rules that refuse a call.

### Flows
- [User flows](flows/user-flow.md): page load to the field, the fall, the between-runs pages and back.

### Operations
- [Configuration](operations/configuration.md): build-time values, hardcoded settings, the CI secret, build profiles and scripts.
- [Analytics events](operations/analytics-events.md): the local playtest log of runs and loot. No analytics provider.

### Intake records
- [Findings](intake-findings.md): every bug, drift and dead-code finding intake raised, with its severity and status.
- [Existing docs](intake-existing-docs.md): the owner docs, what each covers and which of their claims the code contradicts.
- [Checklist](intake-checklist.md): the intake items and the evidence for each.

### Owner docs
- [CLAUDE.md](../CLAUDE.md): owner-written; open findings F-033, F-039
- [Handoff](HANDOFF.md): owner-written; open findings none
- [Development plan](00-DEVELOPMENT-PLAN.md): owner-written; open findings none
- [Game design document](GDD.md): owner-written; open findings F-009, F-010, F-011, F-012
- [Skill tree](SKILL-TREE.md): owner-written; open findings F-003, F-006, F-007
- [Balance](BALANCE.md): owner-written; open findings F-008, F-040
- [Architecture](ARCHITECTURE.md): owner-written; open findings F-001, F-002, F-003, F-004, F-005, F-024, F-033
- [Art style](ART-STYLE.md): owner-written; open findings F-013
- [Achievements](ACHIEVEMENTS.md): owner-written; open findings none
- [Agent team](AGENT-TEAM.md): owner-written; open findings F-001
- [QA checklist](QA-CHECKLIST.md): owner-written; open findings F-014, F-016
- [Release](RELEASE.md): owner-written; open findings none
- [Itch page](ITCH-PAGE.md): owner-written; open findings none
- [Backlog](BACKLOG.md): owner-written; open findings F-015
- [Elf encampment plan](plans/elf-encampment.md): owner-written; open findings F-017
- [Specialisation plan](plans/specialisation.md): owner-written; open findings none
- [Game UI plan](plans/game-ui.md): owner-written; open findings none
- [Session logs](log/README.md): owner-written, dated history (one file per session, plus the devlogs); open findings none
- [Credits](../CREDITS.md): owner-written; open findings none
- [Prototype](prototype.html): owner-written frozen concept page. Never edit it; the mechanics have since diverged on purpose (GDD §14).

## Where to start

1. [CLAUDE.md](../CLAUDE.md) for the stack, the commands and the design rules.
2. [Handoff](HANDOFF.md) for the current state and the director's standing rules.
3. [Development plan](00-DEVELOPMENT-PLAN.md) for scope and milestones.
4. The quickstart above, to get the game running and the checks passing.
5. [File tree](architecture/file-tree.md) for the layout.
6. [Features](domain/features.md) and the [GDD](GDD.md) for what the game does.
7. [Data model](architecture/data-model.md) before touching the save.
8. The doc for the area you are working in, from the index above.
9. [Findings](intake-findings.md) before changing anything a finding cites.

## Accuracy audit

2026-12-03, against `ae6ec5d` (branch intake/2026-12-03).

- Commands: each script was checked against `package.json` `scripts`, and the CI steps and Node version against `.github/workflows/ci.yml`. `npm run lint` and `npm run test` were run in this worktree: lint exited 0, and the suite passed 557 tests in 87 files. `dev`, `preview`, `desktop`, `desktop:pack`, `build`, `balance`, `arena` and `batch` were not run. `dev` and `preview` hold a port another session may use, `desktop` needs the Electron binary, and `build` and the sim tools write to `dist/` and `sim/out/`. Those lines rest on the scripts, the CI steps and the header comments of `sim/run.ts`, `sim/arena.ts` and `sim/batch.ts`.
- Prerequisites: checked that `package.json` has no `engines` field and that the repo has no `.nvmrc` or `.node-version`. `package.json` is the only package manifest in git.
- Links: every relative link in this file was tested for existence. The git-ignored restricted findings file is not linked.
- Owner findings: each id was matched to an Owner-docs row only where that doc's own claim is wrong, as read from each finding's `What:` line in [intake-findings.md](intake-findings.md). A finding that only cites an owner doc as correct is not listed against it.
- Human-voice pass by hand: no em dashes, no sentences opening with "And" or "But", no filler.
- Findings raised: none.

2026-12-03, correction at `a1a1aa2` (after intake:testing-setup): that commit added the `test/` tree, `vitest.config.ts`, `playwright.config.ts` and the `test:unit`, `test:integration`, `test:e2e` and `test:all` scripts. Added Playwright to the stack line, the four scripts to the quickstart and `test/` to the project structure, checked against `package.json` `scripts` and both configs. `verified` stays at `ae6ec5d`; the test counts above are from that audit. Findings raised: none.
