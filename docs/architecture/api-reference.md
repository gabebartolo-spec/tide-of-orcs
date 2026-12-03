---
command: intake:document-api
verified: dc2f2f7
sources:
  - desktop/main.cjs
  - src/game.ts
  - src/main.ts
  - src/saveTriggers.ts
  - src/ui/panel.ts
  - src/ui/satchel.ts
  - src/ui/camp.ts
  - src/ui/achievements.ts
  - src/ui/paths.ts
related: [architecture/external-integrations.md, architecture/data-model.md, architecture/file-tree.md, domain/user-model.md, domain/features.md, security/security.md, security/authorization.md, flows/user-flow.md, operations/analytics-events.md, system-description.md]
---
# API Reference

The game has no network API. It runs no server, holds no accounts and offers no HTTP, GraphQL or RPC endpoint (see [external-integrations.md](external-integrations.md)). This document covers the two surfaces a caller can actually invoke: the Electron shell's `app://` request handler and window events, and the in-process intent methods on `GameController`, the UI's boundary into the simulation.

**Sources of truth (read these if this doc and the code disagree):**
- `desktop/main.cjs`: the Electron protocol handler and window event handlers
- `src/game.ts::GameController`: every intent method
- `src/main.ts`, `src/saveTriggers.ts`, `src/ui/panel.ts`, `src/ui/satchel.ts`, `src/ui/camp.ts`, `src/ui/achievements.ts`, `src/ui/paths.ts`: the call sites that invoke the intents
- `package.json` (`main`, `scripts`) and `electron-builder.yml`: runtime and packaging

## Runtime
| Property | Value | Source |
|---|---|---|
| API style(s) | Custom-protocol request handler and webContents events (Electron); in-process method calls (`GameController`) | `desktop/main.cjs::serve`, `desktop/main.cjs::open`, `src/game.ts::GameController` |
| Runtime | Browser: TypeScript built by Vite, run in any desktop browser or in the Electron renderer. Desktop shell: Electron `^45.2.1` main process (CommonJS) | `package.json` `devDependencies`, `package.json` `main` |
| Entry module | `src/main.ts` constructs the one `GameController` and runs the frame loop; `desktop/main.cjs` is the Electron main process | `src/main.ts`, `package.json` `main` |
| Deploy | Web: `npm run build` to `dist/`, published to itch.io by the release workflow. Desktop: `npm run desktop:pack` | `package.json` `scripts`; details in [external-integrations.md](external-integrations.md) |

The Electron renderer runs with `sandbox`, `contextIsolation` and no `nodeIntegration`, and has no preload script, so page code reaches no Node API and no IPC channel. The main process holds the only elevated privilege: Node file access, used by OP-001 to read `dist/`.

## Operations

Route listing: not run (no router; Electron protocol handlers and GameController methods have no listing command). The inventory is hand-built from `desktop/main.cjs` and the public members of `src/game.ts::GameController` (34 operations at dc2f2f7). See Open question 1 in [intake-findings.md](../intake-findings.md).

There are no principals beyond the one local player, so every operation has the same caller: any script running in the game page. No operation checks who calls it. Each intent checks game rules instead (the run has fallen, enough currency), and those are listed under Steps.

| Id | Method | Path | Source | Handler | Authentication | Permission (resolved) |
|----|--------|------|--------|---------|----------------|------------------------|
| OP-001 | GET | `app://tide/<path>` | app | `desktop/main.cjs::serve` | none | any page in the game window; reads confined to `dist/` (app) |
| OP-002 | EVENT | webContents `window.open` | app | `desktop/main.cjs::open` | none | any page in the game window; URL passed to the OS unchecked (app, F-030) |
| OP-003 | EVENT | webContents `will-navigate` | app | `desktop/main.cjs::open` | none | any page in the game window; off-origin navigation blocked (app) |
| OP-004 | MUTATION | `GameController.setAim` | app | `src/game.ts::GameController.setAim` | none | any page script, no caller check (app) |
| OP-005 | MUTATION | `GameController.clearAim` | app | `src/game.ts::GameController.clearAim` | none | any page script, no caller check (app) |
| OP-006 | MUTATION | `GameController.dropAim` | app | `src/game.ts::GameController.dropAim` | none | any page script, no caller check (app) |
| OP-007 | EVENT | `GameController.tick` (frame loop) | app | `src/game.ts::GameController.tick` | none | any page script, no caller check (app) |
| OP-008 | EVENT | `GameController.noteEvents` (frame loop) | app | `src/game.ts::GameController.noteEvents` | none | any page script, no caller check (app) |
| OP-009 | MUTATION | `GameController.buy` | app | `src/game.ts::GameController.buy` | none | any page script, no caller check (app) |
| OP-010 | QUERY | `GameController.previewNode` | app | `src/game.ts::GameController.previewNode` | none | any page script, no caller check (app) |
| OP-011 | MUTATION | `GameController.buyHw` | app | `src/game.ts::GameController.buyHw` | none | any page script, no caller check (app) |
| OP-012 | MUTATION | `GameController.upgradeBuilding` | app | `src/game.ts::GameController.upgradeBuilding` | none | any page script, no caller check (app) |
| OP-013 | MUTATION | `GameController.equipItem` | app | `src/game.ts::GameController.equipItem` | none | any page script, no caller check (app) |
| OP-014 | MUTATION | `GameController.salvageItem` | app | `src/game.ts::GameController.salvageItem` | none | any page script, no caller check (app) |
| OP-015 | MUTATION | `GameController.heirloomItem` | app | `src/game.ts::GameController.heirloomItem` | none | any page script, no caller check (app) |
| OP-016 | MUTATION | `GameController.rerollItem` | app | `src/game.ts::GameController.rerollItem` | none | any page script, no caller check (app) |
| OP-017 | MUTATION | `GameController.lockItem` | app | `src/game.ts::GameController.lockItem` | none | any page script, no caller check (app) |
| OP-018 | MUTATION | `GameController.setLootFilter` | app | `src/game.ts::GameController.setLootFilter` | none | any page script, no caller check (app) |
| OP-019 | MUTATION | `GameController.setTitle` | app | `src/game.ts::GameController.setTitle` | none | any page script, no caller check (app) |
| OP-020 | MUTATION | `GameController.wearCosmetic` | app | `src/game.ts::GameController.wearCosmetic` | none | any page script, no caller check (app) |
| OP-021 | MUTATION | `GameController.summonBoss` | app | `src/game.ts::GameController.summonBoss` | none | any page script, no caller check (app) |
| OP-022 | MUTATION | `GameController.castFireball` | app | `src/game.ts::GameController.castFireball` | none | any page script, no caller check (app); no caller exists (F-034) |
| OP-023 | QUERY | `GameController.canPullBack` | app | `src/game.ts::GameController.canPullBack` | none | any page script, no caller check (app); no caller exists (F-034) |
| OP-024 | MUTATION | `GameController.pullBack` | app | `src/game.ts::GameController.pullBack` | none | any page script, no caller check (app) |
| OP-025 | QUERY | `GameController.canReplant` | app | `src/game.ts::GameController.canReplant` | none | any page script, no caller check (app); called only by its test (F-034) |
| OP-026 | MUTATION | `GameController.choosePath` | app | `src/game.ts::GameController.choosePath` | none | any page script, no caller check (app) |
| OP-027 | MUTATION | `GameController.replant` | app | `src/game.ts::GameController.replant` | none | any page script, no caller check (app) |
| OP-028 | MUTATION | `GameController.telemetry` | app | `src/game.ts::GameController.telemetry` | none | any page script, no caller check (app); UI button in dev builds only |
| OP-029 | QUERY | `GameController.toSave` | app | `src/game.ts::GameController.toSave` | none | any page script, no caller check (app) |
| OP-030 | MUTATION | `GameController.save` | app | `src/game.ts::GameController.save` | none | any page script, no caller check (app) |
| OP-031 | QUERY | `GameController.exportSave` | app | `src/game.ts::GameController.exportSave` | none | any page script, no caller check (app) |
| OP-032 | MUTATION | `GameController.importSave` | app | `src/game.ts::GameController.importSave` | none | any page script, no caller check (app) |
| OP-033 | MUTATION | `GameController.wipe` | app | `src/game.ts::GameController.wipe` | none | any page script, no caller check (app) |
| OP-034 | MUTATION | `GameController.settings` (direct field writes) | app | `src/ui/panel.ts::Panel` | none | any page script, no caller check (app) |

## Shared policy constants
| Constant | Value | Meaning |
|---|---|---|
| `src/data/balance.ts::STEP` | `1 / 50` s | Fixed sim step each `tick` (OP-007) advances |
| `src/data/balance.ts::PRESTIGE` | `voluntaryWave: 12`, `fallGain: 0` | Wave from which pull-back and a voluntary Replant open; Heartwood a fall or Replant pays |
| `src/data/balance.ts::EVENT_CAP` | `fxCap: 2000`, `hardCap: 20000` | Event bus caps (`src/sim/events.ts::EventBus.push`): past `fxCap` only render-only effects are dropped |
| `src/data/settings.ts::CONFIRM_ARM_MS` | `4000` ms | How long the first press arms the Import and Wipe buttons before a second press runs OP-032 or OP-033 |
| `src/save/telemetry.ts::TELEMETRY_CAP` | `500` | Run records kept in `tide-of-orcs-telemetry` |
| `src/save/telemetry.ts::LOOT_LOG_CAP` | `5000` | Loot records kept in `tide-of-orcs-loot-log` |
| autosave interval (literal in `src/main.ts::step`) | `20` s | Frame-loop autosave through OP-030 |

## Operation details

Every GameController intent below runs synchronously on the page's main thread and returns its value directly. The storage keys and the save's shape are owned by [data-model.md](data-model.md); this section names them only.

### OP-001 `app://` asset request
Custom protocol, GET: `app://tide/<path>` (`desktop/main.cjs::serve`)

- **Triggers when:** the game window loads `app://tide/index.html` or the page fetches any same-origin file (scripts, `build.json`, sprites, audio, decor).
- **Request / event read:** the URL path only. Method, headers and query string are ignored.
- **Steps:** decodes the path, strips leading slashes, defaults an empty path to `index.html`, joins it under `dist/` and normalizes it. A result outside `dist/` stops there. Otherwise it returns `net.fetch` of the file URL.
- **Returns:** the file, with status and type as `net.fetch` gives them.
- **Side effects:** none (a file read).
- **Errors:** 403 `forbidden` when the normalized path leaves `dist/`. 404 `not found` when `net.fetch` rejects (missing file). A malformed percent-escape makes `decodeURIComponent` throw inside the handler; the response the page then gets is unknown (not handled in the code).
- **Auth:** none. Only pages in the game window reach the scheme, and navigation off `app://tide` is blocked (OP-003). Runs in the Electron main process with Node file access. Shell configuration: [external-integrations.md](external-integrations.md#electron-desktop-shell).

### OP-002 `window.open` handler
Electron webContents event: `setWindowOpenHandler` (`desktop/main.cjs::open`)

- **Triggers when:** page code calls `window.open` or follows a link that opens a new window. No call site in `src/` does today ([external-integrations.md](external-integrations.md#electron-desktop-shell)).
- **Request / event read:** `url`.
- **Steps:** passes `url` to `shell.openExternal`, then denies the new window.
- **Returns:** `{ action: 'deny' }`.
- **Side effects:** the OS opens the URL in its default handler.
- **Errors:** the `openExternal` promise is discarded with `void` and never caught, so a rejection goes unhandled in the main process.
- **Auth:** none. No scheme or host check (F-030).

### OP-003 navigation guard
Electron webContents event: `will-navigate` (`desktop/main.cjs::open`)

- **Triggers when:** the page tries to navigate the window.
- **Request / event read:** `url`.
- **Steps:** calls `preventDefault` unless `url` starts with `app://tide`.
- **Returns:** nothing.
- **Side effects:** none.
- **Errors:** none.
- **Auth:** none.

### OP-004 `setAim`
In-process method: `setAim(x: number, y: number): void` (`src/game.ts::GameController.setAim`)

- **Triggers when:** the mouse moves over the plain (`src/main.ts::mouseAim`), or a touch or pen contact aims (`src/main.ts::aimAt`).
- **Request / event read:** `x`, `y` in logical field coordinates. Not range-checked here; the callers clamp onto the plain.
- **Steps:** sets both `aim` and the private `latch` to `{ x, y }`. The latch lets a press that is released before the next tick still count for one tick.
- **Returns:** nothing.
- **Side effects:** none beyond the two fields. No save.
- **Errors:** none.
- **Auth:** none.

### OP-005 `clearAim`
In-process method: `clearAim(): void` (`src/game.ts::GameController.clearAim`)

- **Triggers when:** the mouse leaves the plain or the canvas, or an aiming touch or pen lifts (`src/main.ts::mouseAim`, `src/main.ts::releaseContact`).
- **Request / event read:** none.
- **Steps:** sets `aim` to null and leaves `latch`, so a press no tick has seen still fires once.
- **Returns:** nothing.
- **Side effects:** none. No save.
- **Errors:** none.
- **Auth:** none.

### OP-006 `dropAim`
In-process method: `dropAim(): void` (`src/game.ts::GameController.dropAim`)

- **Triggers when:** a touch is cancelled, a contact aims at no world point, the window blurs, or the page is hidden (`src/main.ts::releaseContact`, `src/main.ts::aimAt`, `src/main.ts::dropAllAim`).
- **Request / event read:** none.
- **Steps:** sets `aim` and `latch` to null.
- **Returns:** nothing.
- **Side effects:** none. No save.
- **Errors:** none.
- **Auth:** none.

### OP-007 `tick`
Frame-loop event: `tick(dt: number): void` (`src/game.ts::GameController.tick`)

- **Triggers when:** the `requestAnimationFrame` loop (`src/main.ts::frame`, `src/main.ts::step`) has a whole `STEP` of time banked. It is skipped while the page is hidden, a coarse portrait phone shows the rotate prompt, or the replant ceremony plays.
- **Request / event read:** `dt` (always `STEP` from `main.ts`).
- **Steps:** builds the inputs with aim = null on a fallen run, else `aim`, else `latch`. Clears `latch`, then runs `src/sim/step.ts::step`.
- **Returns:** nothing.
- **Side effects:** advances `state` by `dt` and pushes sim events to `events`. No save.
- **Errors:** none caught here. `main.ts` runs the tick loop under `guard`, which reports a throw and drops the rest of that frame's steps.
- **Auth:** none.

### OP-008 `noteEvents`
Frame-loop event: `noteEvents(events: readonly SimEvent[]): void` (`src/game.ts::GameController.noteEvents`)

- **Triggers when:** each frame drains the event bus (`src/main.ts::step`).
- **Request / event read:** each event's `t`. For `loot`, its `rarity` and `kept`.
- **Steps:** buffers a `drop` loot record for each `loot` event (private helper `logLoot`, which stamps the wave and the minutes since this browser's first loot event via `src/save/telemetry.ts::lootStart`). Then runs `src/sim/achievements.ts::trackAchievements` and passes the earned ids to the private helper `announce`, which pushes one `achievement` event per id and saves (OP-030) when there is at least one.
- **Returns:** nothing.
- **Side effects:** loot log buffer; `state.meta.ach` through `trackAchievements`; `achievement` events; a save when an achievement is earned; `lootStart` writes `tide-of-orcs-telemetry-start` the first time.
- **Errors:** none caught here; `main.ts` guards the call.
- **Auth:** none.

### OP-009 `buy`
In-process method: `buy(id: NodeId): boolean` (`src/game.ts::GameController.buy`, `src/sim/tree.ts::buy`)

- **Triggers when:** the player buys a skill node in the Grove tree (`src/ui/panel.ts::Panel`).
- **Request / event read:** `id`.
- **Steps:** `src/sim/tree.ts::canBuy` must hold: the run has fallen, the node is below its max rank, it is unlocked (path matches, parent has a rank), and starlight covers `costOf`. Then spends the starlight, adds one rank, recomputes stats with heal, pushes `bought`.
- **Returns:** true when bought, false when `canBuy` refused (nothing changed).
- **Side effects:** `state.run.starlight`, `state.run.levels`, `state.stats`, `state.run.barHp` (heal). Does not save; the next save carries it.
- **Errors:** none raised for a known id. An `id` missing from the node table makes `NODE[id]` undefined, and on a fallen run `canBuy` throws reading it; the UI passes only ids from its own buttons.
- **Auth:** none.

### OP-010 `previewNode`
In-process method: `previewNode(id: NodeId): { now: Stats; next: Stats }` (`src/game.ts::GameController.previewNode`)

- **Triggers when:** the tree's tooltip plate renders a node (`src/ui/panel.ts::Panel`).
- **Request / event read:** `id`.
- **Steps:** copies `run.levels` with one more rank of `id`, then derives stats with `deriveStats` and `applyGear` from that copy, the Heartwood levels, the camp levels, the path and the loot.
- **Returns:** `{ now: state.stats, next }`. `now` is the live object.
- **Side effects:** none.
- **Errors:** none caught.
- **Auth:** none.

### OP-011 `buyHw`
In-process method: `buyHw(id: HwId): boolean` (`src/game.ts::GameController.buyHw`, `src/sim/heartwood.ts::buyHw`)

- **Triggers when:** the player buys a Heartwood node (`src/ui/panel.ts::Panel`).
- **Request / event read:** `id`.
- **Steps:** `src/sim/heartwood.ts::canBuyHw` must hold: the run has fallen, a next rank exists, its requirements are met, and spendable Heartwood covers the cost. Then raises the rank, recomputes stats with heal, pushes `hwBought`, and saves.
- **Returns:** true when bought, else false with nothing changed.
- **Side effects:** `state.meta.hwLevels`, `state.stats`, `state.run.barHp`. Heartwood is spent implicitly (`hwSpent` sums the paid ranks). Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-012 `upgradeBuilding`
In-process method: `upgradeBuilding(id: BuildingId): boolean` (`src/game.ts::GameController.upgradeBuilding`, `src/sim/camp.ts::upgradeBuilding`)

- **Triggers when:** the player upgrades an encampment building (`src/ui/camp.ts::CampPane`).
- **Request / event read:** `id`.
- **Steps:** `src/sim/camp.ts::canUpgrade` must hold: the run has fallen, a next level exists, spendable Heartwood covers its Heartwood cost and the building's material stock covers its material cost. Then subtracts the material, raises the level, recomputes stats with heal, pushes `buildingUpgraded`, and saves.
- **Returns:** true when upgraded, else false with nothing changed.
- **Side effects:** `state.meta.camp.mats`, `state.meta.camp.levels`, `state.stats`, `state.run.barHp`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-013 `equipItem`
In-process method: `equipItem(uid: string): boolean` (`src/game.ts::GameController.equipItem`, `src/sim/loot.ts::equip`)

- **Triggers when:** the player equips an item from the satchel (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `uid`.
- **Steps:** notes the set tiers before. `equip` refuses an unknown uid or an item already worn in its slot; otherwise it clears the heirloom when the item it replaces is the heirloom, and wears the item. On success: recomputes stats (no heal), buffers an `equip` loot record (private helper `logItem`, which adds the item's rarity, slot, base and set), pushes `equip`, buffers a `set` record when the set tiers rose, and saves.
- **Returns:** true when equipped, else false with nothing changed.
- **Side effects:** `state.meta.loot.equipped`, `state.meta.loot.heirloom`, `state.stats`, the loot log buffer. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-014 `salvageItem`
In-process method: `salvageItem(uid: string): boolean` (`src/game.ts::GameController.salvageItem`, `src/sim/loot.ts::salvage`)

- **Triggers when:** the player salvages a satchel item (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `uid`.
- **Steps:** buffers a `salvage` loot record first. `salvage` refuses an unknown, locked or worn item; otherwise removes it, adds `salvageGlimmer` to Glimmer, and clears the heirloom if it was this item. On success pushes `salvage` and saves; on failure withdraws the buffered record.
- **Returns:** true when salvaged, else false with nothing changed.
- **Side effects:** `state.meta.loot.items`, `glimmer`, `heirloom`, the loot log buffer. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-015 `heirloomItem`
In-process method: `heirloomItem(uid: string): boolean` (`src/game.ts::GameController.heirloomItem`, `src/sim/loot.ts::toggleHeirloom`)

- **Triggers when:** the player names or un-names the heirloom (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `uid`.
- **Steps:** refuses an item that is neither worn nor the current heirloom; otherwise toggles `heirloom` between `uid` and null, and saves.
- **Returns:** true when toggled, else false.
- **Side effects:** `state.meta.loot.heirloom`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-016 `rerollItem`
In-process method: `rerollItem(uid: string, i: number): boolean` (`src/game.ts::GameController.rerollItem`, `src/sim/loot.ts::reroll`)

- **Triggers when:** the player rerolls one affix of a worn item (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `uid`, affix index `i`.
- **Steps:** `reroll` refuses an unknown or unworn item, or Glimmer below `rerollCost` (scaled by `stats.rerollMult`). It draws the new affix on `state.lootRng`, limited to affixes of features the player owns (`src/sim/lootRoll.ts::ownedAffixes`), and refuses when none results. On success it replaces affix `i`, counts the reroll and spends the Glimmer. The controller then recomputes stats, buffers a `reroll` record with `affix: i`, pushes `reroll`, and saves.
- **Returns:** true when rerolled, else false.
- **Side effects:** the item's `affixes` and `rerolls`, `glimmer`, `state.lootRng` position, `state.stats`, the loot log buffer. Saves on success.
- **Errors:** none raised. An `i` with no affix makes `src/sim/lootRoll.ts::rerollAffix` return null, so the reroll is refused.
- **Auth:** none.

### OP-017 `lockItem`
In-process method: `lockItem(uid: string): boolean` (`src/game.ts::GameController.lockItem`, `src/sim/loot.ts::toggleLock`)

- **Triggers when:** the player locks or unlocks an item (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `uid`.
- **Steps:** refuses an unknown uid; otherwise flips the item's `locked`, and saves.
- **Returns:** true when toggled, else false.
- **Side effects:** the item's `locked`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-018 `setLootFilter`
In-process method: `setLootFilter(r: Rarity): boolean` (`src/game.ts::GameController.setLootFilter`, `src/sim/loot.ts::setFilter`)

- **Triggers when:** the player changes the satchel's keep filter (`src/ui/satchel.ts::SatchelPane`).
- **Request / event read:** `r`.
- **Steps:** refuses when `r` equals the current minimum; otherwise stores it, and saves. `r` is not checked against the rarity list here; the UI passes the value of its own select.
- **Returns:** true when changed, else false.
- **Side effects:** `state.meta.loot.lootFilter.minRarity`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-019 `setTitle`
In-process method: `setTitle(id: string | null): boolean` (`src/game.ts::GameController.setTitle`, `src/sim/achievements.ts::setTitle`)

- **Triggers when:** the player wears a title or clears it in the Deeds pane (`src/ui/achievements.ts::AchievementsPane`).
- **Request / event read:** `id`.
- **Steps:** refuses an id that is not an earned achievement with a title reward. Otherwise sets `meta.ach.title` (null clears it), and saves. It returns true even when the title was already worn (F-022).
- **Returns:** false on refusal, else true.
- **Side effects:** `state.meta.ach.title`. Saves when it returns true.
- **Errors:** none raised.
- **Auth:** none.

### OP-020 `wearCosmetic`
In-process method: `wearCosmetic(slot: CosmeticSlot, id: CosmeticId | null): boolean` (`src/game.ts::GameController.wearCosmetic`, `src/sim/achievements.ts::wearCosmetic`)

- **Triggers when:** the player wears or removes a cosmetic (`src/ui/achievements.ts::AchievementsPane`).
- **Request / event read:** `slot`, `id`.
- **Steps:** refuses a non-null id whose slot differs or that is not earned, and refuses when the slot already holds `id`. Otherwise sets the slot (null deletes it), and saves.
- **Returns:** true when changed, else false.
- **Side effects:** `state.meta.ach.worn`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-021 `summonBoss`
In-process method: `summonBoss(): boolean` (`src/game.ts::GameController.summonBoss`, `src/sim/boss.ts::summonBoss`)

- **Triggers when:** the player presses the boss button (`src/ui/panel.ts::Panel`).
- **Request / event read:** none.
- **Steps:** `canSummonBoss` must hold: the run stands, no boss wave runs, and a boss wave is unlocked and unspent. Then counts it spent, starts the boss wave from the tier's script, and pushes `bossStart`.
- **Returns:** true when started, else false.
- **Side effects:** `state.run.bossDone`, `state.run.boss`. Does not save.
- **Errors:** none raised.
- **Auth:** none.

### OP-022 `castFireball`
In-process method: `castFireball(sx, sy, tx, ty: number): void` (`src/game.ts::GameController.castFireball`, `src/sim/combat.ts::castFireball`)

- **Triggers when:** nothing calls it (F-034). Its comment calls it a preview intent; in play the shaman casts through `src/sim/shaman.ts`.
- **Request / event read:** the four coordinates. `dmg` and `r` take their defaults (0 and `FIREBALL.radius`).
- **Steps:** allocates a projectile from the shot pool; when the pool is full it returns. Otherwise sets up a `fireball` from (sx, sy) to (tx, ty) and pushes `fireballCast`.
- **Returns:** nothing.
- **Side effects:** a projectile in `state.shots`; an event. Does not save.
- **Errors:** none raised.
- **Auth:** none.

### OP-023 `canPullBack`
In-process method: `canPullBack(): boolean` (`src/game.ts::GameController.canPullBack`, `src/sim/prestige.ts::canPullBack`)

- **Triggers when:** nothing calls it (F-034).
- **Request / event read:** none.
- **Steps:** true when the run stands and its wave is at least `PRESTIGE.voluntaryWave`.
- **Returns:** boolean.
- **Side effects:** none.
- **Errors:** none.
- **Auth:** none.

### OP-024 `pullBack`
In-process method: `pullBack(): boolean` (`src/game.ts::GameController.pullBack`, `src/sim/prestige.ts::pullBack`)

- **Triggers when:** the player presses the pull-back button (`src/ui/panel.ts::Panel`).
- **Request / event read:** none.
- **Steps:** refuses unless `canPullBack`. Otherwise marks the run fallen, raises `meta.bestWave`, and pushes `barricadeFell` with `chosen: true` and Heartwood `gain()` (0).
- **Returns:** true when the run ended, else false.
- **Side effects:** `state.run.fallen`, `state.meta.bestWave`. Does not save.
- **Errors:** none raised.
- **Auth:** none.

### OP-025 `canReplant`
In-process method: `canReplant(): boolean` (`src/game.ts::GameController.canReplant`, `src/sim/prestige.ts::canReplant`)

- **Triggers when:** only `src/game.test.ts` calls it (F-034).
- **Request / event read:** none.
- **Steps:** true when the run has fallen or its wave is at least `PRESTIGE.voluntaryWave`.
- **Returns:** boolean.
- **Side effects:** none.
- **Errors:** none.
- **Auth:** none.

### OP-026 `choosePath`
In-process method: `choosePath(path: PathId | null): boolean` (`src/game.ts::GameController.choosePath`, `src/sim/prestige.ts::choosePath`)

- **Triggers when:** the player picks a specialisation path on the Replant screen (`src/ui/paths.ts::PathPicker`, wired in `src/ui/panel.ts::Panel`).
- **Request / event read:** `path`.
- **Steps:** refuses when the run stands, when a non-null `path` fails `isPath`, or when it is already the run's path. Otherwise sets `run.path` and recomputes stats. The controller then pushes `pathChosen` and saves.
- **Returns:** true when changed, else false.
- **Side effects:** `state.run.path`, `state.stats`. Saves on success.
- **Errors:** none raised.
- **Auth:** none.

### OP-027 `replant`
In-process method: `replant(tier?: number, path?: PathId | null): number` (`src/game.ts::GameController.replant`, `src/sim/prestige.ts::replant`)

- **Triggers when:** the player confirms Replant (`src/ui/panel.ts::Panel`, `doReplant`, which passes the picked tier).
- **Request / event read:** `tier` (default: the highest unlocked), `path` (default: the run's current path).
- **Steps:** returns 0 at once unless `canReplant`. Builds the finished run's record (`src/save/telemetry.ts::runRecord`). The sim replant then adds `gain()` (0) to Heartwood, counts the prestige, raises `bestWave`, grows the heirloom when the Heirloom Heartwood node is owned, and starts a fresh run that keeps the tree levels and banked starlight. It applies the path when valid (else null) and clamps the tier to 1..`meta.tier`. It clears the orc, shot, vanguard and zone pools, resets run-only gear state and companions, and pushes `replant`. The controller appends the run record with the Heartwood paid and total, then saves.
- **Returns:** the Heartwood paid (always 0 today), or 0 when Replant is not open.
- **Side effects:** most of `state` (fresh run, meta counters, loot heirloom); `tide-of-orcs-telemetry` (one record, capped at `TELEMETRY_CAP`); a save.
- **Errors:** none raised. A failed telemetry write is dropped silently.
- **Auth:** none.

### OP-028 `telemetry`
In-process method: `telemetry(): { json: string; runs: number; loot: number }` (`src/game.ts::GameController.telemetry`)

- **Triggers when:** the run-log download button in Settings, which `src/ui/panel.ts::Panel` removes in non-dev builds.
- **Request / event read:** none.
- **Steps:** saves (OP-030, which flushes the loot log), reads the run and loot records, and formats them with `telemetryJson`.
- **Returns:** the export JSON and the two counts.
- **Side effects:** a save.
- **Errors:** none raised; unreadable records read as empty lists.
- **Auth:** none.

### OP-029 `toSave`
In-process method: `toSave(): Save` (`src/game.ts::GameController.toSave`)

- **Triggers when:** `save` and `exportSave` build their payload; `src/main.ts` does not call it directly.
- **Request / event read:** none.
- **Steps:** returns `{ version: CURRENT_VERSION, savedAt: Date.now(), run, meta, settings }`.
- **Returns:** the save object. `run` and `meta` are the live state objects, not copies.
- **Side effects:** none.
- **Errors:** none.
- **Auth:** none.

### OP-030 `save`
In-process method: `save(): boolean` (`src/game.ts::GameController.save`)

- **Triggers when:** the 20 s autosave in `src/main.ts::step`; page hide, `pagehide` and `beforeunload` (`src/saveTriggers.ts::bindSaveTriggers`); slider release and select changes in Settings (`src/ui/panel.ts::Panel`); and from inside the intents that save.
- **Request / event read:** none.
- **Steps:** appends the buffered loot log to `tide-of-orcs-loot-log` and empties the buffer, then writes `toSave()` through `src/save/storage.ts::writeSave`.
- **Returns:** false when writes are blocked after a failed load or `localStorage` throws, else true.
- **Side effects:** `tide-of-orcs-loot-log`, `tide-of-orcs-v1`. The loot log is flushed even when the save write is blocked.
- **Errors:** none raised. Storage failures return false; no caller in `src/` reads the result.
- **Auth:** none.

### OP-031 `exportSave`
In-process method: `exportSave(): string` (`src/game.ts::GameController.exportSave`, `src/save/storage.ts::exportSave`)

- **Triggers when:** the Settings Export button (`src/ui/panel.ts::Panel`), which puts the string in the text box and tries the clipboard.
- **Request / event read:** none.
- **Steps:** base64 of the UTF-8 JSON of `toSave()`.
- **Returns:** the export string.
- **Side effects:** none.
- **Errors:** none caught.
- **Auth:** none.

### OP-032 `importSave`
In-process method: `importSave(str: string): void` (`src/game.ts::GameController.importSave`, `src/save/storage.ts::importSave`)

- **Triggers when:** the second press of the Settings Import button within `CONFIRM_ARM_MS` of the first, with a non-blank text box (`src/ui/panel.ts::Panel`).
- **Request / event read:** `str`, whitespace-trimmed.
- **Steps:** decodes base64, UTF-8 and JSON, and migrates (`src/save/migrate.ts`). Builds the sim from it with a fresh clock seed (private helper `loadState`, which also restarts a mid-challenge boss wave). Then calls the private helper `reset` (drains the event bus, clears aim and latch, pushes `gameReset`), sanitizes the settings, empties the loot buffer, clears the load-failed block, saves, and announces any achievements the new state already meets.
- **Returns:** nothing.
- **Side effects:** replaces `state` and `settings`; writes `tide-of-orcs-v1`; ends any write block from a failed load.
- **Errors:** throws on bad base64, bad UTF-8 or JSON, anything `migrate` rejects, or a load that fails. The current game stays in place, and the panel shows the "import bad" toast. Load checks no saved value against its data table (F-027), and a partial nested object can load and throw later, outside this guard (F-026).
- **Auth:** none. The imported string is the player's own data.

### OP-033 `wipe`
In-process method: `wipe(): void` (`src/game.ts::GameController.wipe`)

- **Triggers when:** the second press of the Settings Wipe button within `CONFIRM_ARM_MS` (`src/ui/panel.ts::Panel`).
- **Request / event read:** none.
- **Steps:** `src/save/storage.ts::clearSave` removes the save and clears the load-failed block. Then the loot buffer is emptied, a fresh state built with a new clock seed, and `reset` runs.
- **Returns:** nothing.
- **Side effects:** removes `tide-of-orcs-v1` (the backup key, telemetry and loot log stay). Does not write a new save; the next save does.
- **Errors:** a storage throw on remove is ignored.
- **Auth:** none.

### OP-034 settings writes
Direct field writes on `GameController.settings` (`src/ui/panel.ts::Panel`)

- **Triggers when:** the Settings volume slider moves, the text-size slider moves, or the motion or number-format select changes.
- **Request / event read:** the control's value. Volume (`0`..`1`, step 0.05) and text size (`0.8`..`1.6`, step 0.1) come from range inputs in `index.html`; motion maps `sys`/`reduced`/`full` to `null`/`true`/`false`; number format is the select's value.
- **Steps:** assigns the field, re-applies the settings to the view (`syncSettings`, which clamps the text scale to what the screen can show). The selects save at once. The sliders save on release (`onchange`).
- **Returns:** nothing.
- **Side effects:** `settings.volume`, `reducedMotion`, `textScale`, `numberFormat`; a save. Field meanings and their load-time clamps: [data-model.md](data-model.md#settings-savesettings).
- **Errors:** none. The values are not passed through `sanitizeSettings` here; that runs only at load and import.
- **Auth:** none.

## Gotchas for implementers

- **Only some intents save.** `buy` (OP-009), `summonBoss` (OP-021), `pullBack` (OP-024) and the aim methods do not save; the next autosave or save trigger carries them. All the satchel, Heartwood, camp, achievement, path and Replant intents save on success.
- **Refusal is silent.** Every boolean intent returns false and changes nothing when a rule refuses it. None throws or reports why; the UI decides what to show.
- **Not every UI-to-sim call goes through the controller.** `ui/` and `render/` call pure sim query helpers directly (`canBuy`, `costOf`, `canSummonBoss`, `canUpgrade`, `rerollCost` and others). None writes state, but the docs say GameController is the only caller into `src/sim/` (F-033).
- **Dead entry points.** `castFireball` and `canPullBack` have no caller and `canReplant` only a test (F-034).
- **Settings bypass the intent pattern.** `ui/panel.ts` writes `GameController.settings` fields directly (OP-034) rather than through a method, and nothing sanitizes them until the next load.
- **Dev-only handle.** In dev builds `src/main.ts` assigns `window.__tide = { game, field, tree, campScene, audio, panel }`, so any script in a dev page can call every operation above and write `state` directly. `tools/decor-capture.mjs` does exactly that (it edits `state.meta.ach.earned` and `state.meta.camp.levels`). Production builds leave it out (`import.meta.env.DEV`).
- **Live objects.** `toSave` (OP-029) and `previewNode`'s `now` (OP-010) return live state, not copies. Mutating them changes the game.
- **A blocked save still flushes telemetry.** After a failed load, `save` (OP-030) returns false but still appends and clears the loot log.
- **Electron.** `app://` decoding is not guarded (OP-001), and `window.open` URLs go to the OS unchecked (OP-002, F-030).

## Accuracy audit

- 2026-12-03, at dc2f2f7. Read `desktop/main.cjs`, `src/game.ts`, `src/main.ts`, `src/saveTriggers.ts`, `src/save/storage.ts`, `src/save/telemetry.ts`, and the sim functions each intent calls (`src/sim/tree.ts`, `src/sim/heartwood.ts`, `src/sim/camp.ts`, `src/sim/loot.ts`, `src/sim/achievements.ts`, `src/sim/boss.ts`, `src/sim/combat.ts::castFireball`, `src/sim/prestige.ts`). Found each method's call sites by grepping non-test files in `src/` for the method name after a dot, and checked `tools/`, `src/sim/` and `.claude/skills/` for the three F-034 methods. No route listing exists to compare against (see Operations). The row count, 34, equals the 3 Electron handlers plus the 30 public GameController methods plus one settings row, and every row has a detail entry. Each UI-imported sim helper named in F-033 was read and writes no state. The constants were checked in `src/data/balance.ts`, `src/data/settings.ts` and `src/save/telemetry.ts`, and the slider ranges in `index.html`. Left as unknown: the response a malformed `app://` escape produces (OP-001). Findings raised: F-033, F-034. Corrected [file-tree.md](file-tree.md): its `src/game.ts` line said "the only caller into src/sim/".
