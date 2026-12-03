---
command: intake:document-user-model
verified: 833475e
sources:
  - src/game.ts
  - src/save/storage.ts
  - src/sim/state.ts
  - src/sim/prestige.ts
  - src/sim/barricade.ts
  - src/sim/boss.ts
  - src/sim/step.ts
  - src/ui/panel.ts
related: [architecture/data-model.md, architecture/api-reference.md, domain/features.md, domain/glossary.md, security/security.md, security/authorization.md, flows/user-flow.md, system-description.md]
---
# Player Model

The game has one actor: the local player, anonymous, with no account. This doc covers how the player's progress is represented, why there is no identity, and the run and save states that decide which intents the player can use.

**Sources of truth:** `src/game.ts::GameController` (every intent and the load path), `src/save/storage.ts` (the save and its load-failed flag), `src/sim/state.ts::RunState` and `src/sim/state.ts::freshRun` (the run fields and their fresh values), `src/sim/barricade.ts::barricadeHit` and `src/sim/prestige.ts` (the fall, pull-back and Replant), `src/sim/boss.ts` (the boss wave). Field shapes are owned by [data-model.md](../architecture/data-model.md); operation details by [api-reference.md](../architecture/api-reference.md).

## Representations

All of them live in the player's own browser. Nothing is enforced against the player: anyone with the page can edit `localStorage` or import a hand-built save (F-027), so every rule below is a client-side convention.

| Representation | Shape | Where used | Carries / omits |
|---|---|---|---|
| Stored save | `src/save/schema.ts::SaveV18` under `tide-of-orcs-v1` | Written by `src/save/storage.ts::writeSave`, read by `src/save/storage.ts::readSave` | `version`, `savedAt`, `run`, `meta`, `settings`. Omits the field, the pools, the RNG streams and derived `Stats` ([data-model.md](../architecture/data-model.md#view-models-vs-stored-shapes)) |
| Runtime state | `src/sim/state.ts::SimState` on `GameController.state` | Every intent, the sim, render and UI | The live `run` and `meta` objects plus derived `Stats`, pools and RNGs. `toSave` writes `run` and `meta` back as they are (OP-029) |
| Export string | base64 of the save's UTF-8 JSON (`src/save/storage.ts::exportSave`) | Settings › Export and Import (OP-031, OP-032) | The whole save. Import accepts any string that decodes and migrates |
| Run and loot telemetry | `src/save/telemetry.ts::RunRecord`, `src/save/telemetry.ts::LootRecord` | Appended on Replant and on each save; exported by OP-028 (dev builds) | Copies of run counters. No player identifier of any kind |
| UI views | The fallen overlay and battle report (`src/ui/panel.ts::Panel.showFallen`), the worn title on the HUD | The panel | Read-only projections of `run` and `meta.ach` |

## Identity

There is none. The code assigns no player id, account, session or token: a grep of `src/` and `desktop/` for `playerId`, `userId`, `uuid`, `randomUUID`, `login`, `account` and `steam` finds only `steamName`. That one, `src/data/achievements.ts::steamName`, maps achievement ids and has no caller outside its test (F-031).

The save is bound only to where it is stored: the browser profile and page origin for the web build, and Electron's userData folder, pinned to `tide-of-orcs` (`desktop/main.cjs`), for the desktop build. Two people sharing a browser profile share one save. `RunRecord.run` is a prestige count, and the worn title (`meta.ach.title`) is presentation; neither identifies anyone.

Authentication methods: none.

## Lifecycle state machine

Two independent machines gate the player: the run (does the wall stand?) and the save (can progress be written?).

### Run

```mermaid
stateDiagram-v2
  [*] --> standing: boot with no save, or a saved standing run
  [*] --> bossWave: boot with a saved boss wave (restarted)
  [*] --> fallen: boot with a saved fallen run
  standing --> bossWave: summonBoss (OP-021)
  bossWave --> standing: boss wave cleared or timed out (tick, OP-007)
  standing --> fallen: wall reaches 0 HP (tick, OP-007) or pullBack (OP-024)
  bossWave --> fallen: wall reaches 0 HP (tick, OP-007) or pullBack (OP-024)
  fallen --> standing: replant (OP-027)
  standing --> standing: replant at wave 12+ without falling (OP-027, no UI)
  fallen --> standing: wipe (OP-033)
  fallen --> standing: import of a standing save (OP-032)
```

Wipe and import leave any state, not only `fallen`; the diagram shows the exits that matter for the blocking state. Import lands in whatever state the imported save holds.

### Save

```mermaid
stateDiagram-v2
  [*] --> noSave: boot, key absent
  [*] --> saved: boot, save loads
  [*] --> loadFailed: boot, save fails to parse, migrate or load
  noSave --> saved: first save (OP-030)
  saved --> noSave: wipe (OP-033)
  loadFailed --> noSave: wipe (OP-033)
  loadFailed --> saved: import (OP-032)
  noSave --> saved: import (OP-032)
```

### States

| State | Runtime condition | What it grants | Defined in |
|---|---|---|---|
| `standing` | `run.fallen === false && run.boss === null` | The field runs; aiming fires; OP-021 when a boss wave is ready; OP-024 and a direct OP-027 from wave 12 | `src/sim/state.ts::RunState` |
| `boss-wave` | `run.fallen === false && run.boss !== null` | As `standing`, but OP-021 refuses (`src/sim/boss.ts::canSummonBoss`) and regular marching pauses | `src/sim/boss.ts::summonBoss` |
| `fallen` (blocking) | `run.fallen === true` | The field freezes; the Grove tree, Heartwood tree, camp and path open. See Blocking states | `src/sim/barricade.ts::barricadeHit`, `src/sim/prestige.ts::pullBack` |
| `noSave` | `tide-of-orcs-v1` absent | The game runs; the next save creates the key | `src/save/storage.ts::SAVE_KEY` |
| `saved` | Key present and loaded, flag clear | Saves write | `src/save/storage.ts::writeSave` |
| `load-failed` (blocking) | Module flag `loadFailed` in `src/save/storage.ts` is true; held in memory only, never stored | A fresh game that cannot save. See Blocking states | `src/save/storage.ts::saveLoadFailed` |

A fall during a boss wave leaves `run.boss` set. Nothing advances it, since `src/sim/step.ts::step` returns at once on a fallen run, and the next Replant or wipe clears it through `freshRun`. The state is still `fallen`.

### Transitions

One row per writer of `run.fallen`, `run.boss`, the load-failed flag and the save key. "Any page script" means any code in the game page: there is no caller check on any operation ([api-reference.md](../architecture/api-reference.md#operations)).

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| standing, boss-wave | fallen | Wall HP reaches 0 with Bulwark spent or not owned | OP-007 | The sim on a tick (orc swings, shaman fire) | `src/sim/barricade.ts::barricadeHit` |
| standing, boss-wave | fallen | Pull back, from wave 12 (`PRESTIGE.voluntaryWave`) | OP-024 | The player (pull-back button), any page script | `src/sim/prestige.ts::pullBack` |
| fallen | standing | Replant | OP-027 | The player (March again; the UI calls it only while fallen, `src/ui/panel.ts::Panel.doReplant`), any page script | `src/sim/prestige.ts::replant` sets `run = freshRun()` |
| standing, boss-wave | standing | Replant on a standing run at wave 12 or later | OP-027 | Any page script; no UI offers it | `src/sim/prestige.ts::canReplant`, then `src/sim/prestige.ts::replant` |
| any | standing (wave 1, fresh meta) | Wipe | OP-033 | The player (Settings › Wipe, two presses), any page script | `src/game.ts::GameController.wipe`, `src/sim/state.ts::createState` |
| any | the imported save's state | Import | OP-032 | The player (Settings › Import, two presses), any page script | `src/game.ts::GameController.importSave`, `src/game.ts::loadState` |
| (boot) | the saved state | Page load | none (boot) | The page | `src/game.ts::GameController`, `src/game.ts::loadState` |
| standing | boss-wave | Summon a ready boss wave | OP-021 | The player (boss button), any page script | `src/sim/boss.ts::summonBoss` |
| boss-wave | standing | Every champion slain, or time runs out | OP-007 | The sim on a tick | `src/sim/boss.ts::bossStep` |
| boss-wave (saved) | boss-wave (from its first mini-wave) | Load | none (boot), OP-032 | The page | `src/sim/boss.ts::restartBoss` |
| (v3 save) | `boss: null` | Migration 3 to 4 | none (load) | The page | `src/save/migrate.ts::migrations` |
| (boot) | load-failed | Save fails to parse or migrate | none (boot) | The page | `src/save/storage.ts::readSave` |
| (boot) | load-failed | Save migrates but `loadState` throws | none (boot) | The page | `src/save/storage.ts::markLoadFailed` |
| load-failed | noSave | Wipe | OP-033 | The player, any page script | `src/save/storage.ts::clearSave` |
| load-failed | saved | Import that loads | OP-032 | The player, any page script | `src/save/storage.ts::clearLoadFailed` |
| load-failed | (boot again) | Page reload: the flag starts false and `readSave` tries again | none | The player | `src/save/storage.ts` module init |
| noSave | saved | First save | OP-030 (autosave, save triggers, intents that save) | The frame loop, `src/saveTriggers.ts::bindSaveTriggers`, the intents | `src/save/storage.ts::writeSave` |
| saved | noSave | Wipe | OP-033 | The player, any page script | `src/save/storage.ts::clearSave` |
| any | any | Dev tooling writes `run.fallen` and other fields directly | none (dev builds only) | Scripts under `tools/` through `window.__tide` (`src/main.ts`, `import.meta.env.DEV`) | Direct field writes, for example `tools/trailer/scenes.mjs` |

Every transition has a named actor: the player through the UI, or the sim or the page on a tick or a load. The direct Replant from a standing run is allowed by intent (the comment on `src/sim/prestige.ts::canReplant`: "Voluntary replant: from wave 12 while the wall still stands"), though the UI never calls it.

## Blocking states

### fallen

- **Operations still allowed:**
  - Allowed only while fallen: OP-009 (`src/sim/tree.ts::canBuy`), OP-011 (`src/sim/heartwood.ts::canBuyHw`), OP-012 (`src/sim/camp.ts::canUpgrade`), OP-026 (`src/sim/prestige.ts::choosePath`).
  - Allowed with no fallen check: OP-010, OP-013 to OP-020 (satchel, titles, cosmetics), OP-022, OP-025, OP-027, OP-028 to OP-034 (save, export, import, wipe, settings). OP-008 still runs and can earn achievements.
  - Accepted but inert: OP-004 to OP-006 store the aim, but `src/game.ts::GameController.tick` passes a null aim on a fallen run; OP-007 runs, and `src/sim/step.ts::step` returns at once. OP-022 allocates a projectile that never moves.
  - Refused: OP-021 (`src/sim/boss.ts::canSummonBoss`) and OP-024 (`src/sim/prestige.ts::canPullBack`).
- **Ways out:** Replant (OP-027), wipe (OP-033) and import (OP-032), all self-service by the player. This is intended: CLAUDE.md rule 1 ("A fallen run freezes; Replant is its only run action (the Heartwood tree and Settings stay usable)") and GDD §3, which keep Settings open while fallen; Import and Wipe are Settings buttons (`src/ui/panel.ts::Panel`). Reloading the page does not leave it: `run.fallen` is saved, and the page-hide save in `src/saveTriggers.ts::bindSaveTriggers` writes it before the page goes.
- **Credentials that survive entry:** none exist (no sessions, tokens or links), so nothing to revoke.

### load-failed

- **Operations still allowed:** all 34. The game is a fresh one. Every save (OP-030, and each intent that saves) returns false without writing (`src/save/storage.ts::writeSave`). The loot log and the Replant run record are still written, since neither checks the flag. Export (OP-031) works, so the player can carry this session out by hand. Nothing in the UI says that saving is off (F-035).
- **Ways out:** wipe (OP-033) clears the flag and removes the unreadable save, leaving its copy under `tide-of-orcs-v1-backup`. Import (OP-032) clears the flag once a save loads; an import that throws leaves it set. Both are self-service by intent: ARCHITECTURE §Save (TB-199) and the comments on `src/save/storage.ts::clearLoadFailed`. A reload re-enters the state while the stored save is still bad.
- **Credentials that survive entry:** none exist.

## Progression unlocks

These fields gate what the player can buy or pick, but they are unlock levels, not lifecycle states. Their types and writers are in [data-model.md](../architecture/data-model.md#entities) (flagged `privilege`); their state machines are in [features.md](features.md#state-machines).

| Field | Gates | Checked by | Operations |
|---|---|---|---|
| `run.wave` | Pull-back and voluntary Replant from wave 12; boss waves unlocked by wave | `src/sim/prestige.ts::canPullBack`, `src/sim/prestige.ts::canReplant`, `src/sim/boss.ts::bossesReady` | OP-021, OP-024, OP-027 |
| `run.path` | Which path-branch nodes unlock and count | `src/sim/tree.ts::canBuy`, `src/sim/stats.ts::deriveStats` | OP-009, OP-026, OP-027 |
| `run.levels` | Child nodes need a ranked parent | `src/sim/tree.ts::canBuy` | OP-009 |
| `meta.tier` | Highest boss tier a Replant may pick | `src/sim/prestige.ts::replant` (clamp) | OP-027 |
| `meta.checkpoint` | Wave the next run starts at | `src/sim/heartwood.ts::startRun` | OP-027 |
| `meta.hwLevels` | Heartwood node requirements | `src/sim/heartwood.ts::canBuyHw` | OP-011 |
| `meta.camp.levels` | Next building level | `src/sim/camp.ts::canUpgrade` | OP-012 |
| `meta.ach.earned` | Titles and cosmetics the player may wear | `src/sim/achievements.ts::setTitle`, `src/sim/achievements.ts::wearCosmetic` | OP-019, OP-020 |

None of these is re-checked on load or import (F-027).

## Completeness and validation rules

There is no readiness gate: no profile to complete, nothing to verify. The only gate on the stored record is the load itself (version check in `src/save/migrate.ts::migrate`, the shallow fill in `src/game.ts::loadState`, settings through `src/save/schema.ts::sanitizeSettings`), described in [data-model.md](../architecture/data-model.md#gotchas-for-implementers). It checks shape loosely and values not at all (F-026, F-027). On-write checks live in each intent (`canBuy`, `canBuyHw` and the rest, listed per operation in [api-reference.md](../architecture/api-reference.md#operation-details)); OP-034 settings writes skip them until the next load.

## Account lifecycle

- **Creation:** the first successful `writeSave` (autosave every 20 s, a page-hide trigger, or an intent that saves). Before it, the game runs from `createState` with nothing stored.
- **Verification, suspension, reactivation:** none exist.
- **Prestige:** Replant (OP-027) keeps all of `meta`, the tree levels, banked starlight and a valid path, and starts a fresh run. It is the normal loop, not an account event.
- **Replacement:** import (OP-032) swaps the whole state and settings for the imported save and writes it.
- **Deletion:** wipe (OP-033). `src/save/storage.ts::clearSave` removes `tide-of-orcs-v1` and clears the load-failed flag, then a fresh state with fresh `meta` is built in memory and written by the next save. Everything else stays: the backup key, the run telemetry, the loot log and its start time (F-036), the error log and the three preference keys. Nothing is server-side.

## Gotchas for implementers

- **No identity to key on.** Anything that needs a per-player id (Steam, cloud saves, leaderboards) has to add one; nothing today can serve.
- **Replant does not need a fall.** OP-027 accepts a standing run from wave 12, skipping the fallen window (Grove tree, Heartwood, camp and path). Only the UI's `fallen` guard in `src/ui/panel.ts::Panel` keeps players on the pull-back route.
- **Falls are not saved at once.** `barricadeHit` and `pullBack` do not save; the next autosave or page-hide save writes `fallen`.
- **A fallen run can hold a boss wave.** `run.boss` survives a fall until Replant; code that reads `run.boss` alone to mean "a boss fight is on" is wrong on a fallen run.
- **load-failed is invisible and in memory only.** No UI reads `saveLoadFailed` (F-035), and the flag is gone on reload, so the state is re-derived at every boot.
- **Every gate is a convention.** A dev page's `window.__tide`, a hand edit of `localStorage`, or an import can set any field; the intents' checks only shape normal play.

## Accuracy audit

- 2026-12-03, at 833475e. Writers searched per state field with grep over `src/`, `desktop/` and `tools/` (tests and fixtures excluded): `run.fallen` (`fallen\s*=`: `barricadeHit`, `pullBack`, `freshRun`, plus the save loaded by `loadState`; no migration writes it; nine `tools/` scripts through the dev handle), `run.boss` (`summonBoss`, `restartBoss`, `bossStep`, `freshRun`, migration 3 to 4, `loadState`), the load-failed flag (`readSave`, `markLoadFailed`, `clearLoadFailed`, `clearSave`, module init), the save key (`writeSave`, `clearSave`). Each maps to a transition row. Each blocking state's allowed operations were checked against the guards in `src/sim/tree.ts`, `src/sim/heartwood.ts`, `src/sim/camp.ts`, `src/sim/prestige.ts`, `src/sim/boss.ts`, `src/sim/loot.ts`, `src/sim/achievements.ts`, `src/sim/combat.ts::castFireball` and `src/game.ts::GameController.tick`. The ways out were checked against `src/ui/panel.ts::Panel` (camp-go, pull-back, Import, Wipe). The absence of identity was checked with `grep -rniE "playerId|userId|randomUUID|uuid|login|account|steamid|steamName" src desktop`. The deletion cascade was traced through `GameController.wipe` and `clearSave` against the nine keys in data-model.md. INV-2: both blocking states have self-service exits with cited intent; no credentials exist. INV-6: every transition names its actor. Human-voice pass by hand. Findings raised: F-035, F-036.
- 2026-12-03, at 73bded3 (intake:document-features). The Progression unlocks note said `docs/domain/features.md` was not written yet; it now links to the state machines there, and `related:` lists features.md. No other claim changed.
