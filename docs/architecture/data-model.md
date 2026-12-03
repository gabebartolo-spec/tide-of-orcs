---
command: intake:document-data-model
verified: 268aded
sources:
  - src/save/*.ts
  - src/sim/state.ts
  - src/data/loot.ts
  - src/sim/achievements.ts
  - src/data/camp.ts
  - src/frameGuard.ts
  - src/render/quality.ts
  - src/ui/fullscreen.ts
related: [architecture/file-tree.md, intake-existing-docs.md, architecture/external-integrations.md, architecture/api-reference.md, domain/user-model.md, domain/features.md, domain/glossary.md, security/security.md, security/authorization.md, operations/configuration.md, operations/analytics-events.md, system-description.md]
---
# Data Model

The game has no server and no database. Everything it keeps lives in the browser's `localStorage` as nine string keys, most holding JSON. This doc maps each key, the shape of the save document, how saves migrate and load, the lookup tables saved ids point into, and which fields matter for state, unlocks and currency.

**Sources of truth:** `src/save/schema.ts::SaveV18` (the save shape), `src/save/migrate.ts::migrations` (every schema step), `src/save/storage.ts` (read, write, backup, export), `src/game.ts::loadState` and `src/game.ts::GameController.toSave` (load and save), `src/sim/state.ts` (`RunState`, `MetaState`, `SimState`), `src/data/loot.ts::LootMeta`, `src/sim/achievements.ts::AchMeta`, `src/save/telemetry.ts`. The owner doc `docs/ARCHITECTURE.md` §Save explains each schema version's purpose in prose; it is partly stale (F-001, F-002). The desktop build (`desktop/main.cjs`) serves the same page and pins Electron's userData folder to `tide-of-orcs`, so its `localStorage` survives a product rename.

## Storage keys

| Key | Symbol | Holds | Written by | Read check |
|---|---|---|---|---|
| `tide-of-orcs-v1` | `src/save/storage.ts::SAVE_KEY` | The save, JSON (`Save`) | `src/save/storage.ts::writeSave` | `migrate` (version only), then `loadState`; settings through `sanitizeSettings` |
| `tide-of-orcs-v1-backup` | `src/save/storage.ts::SAVE_BACKUP_KEY` | The raw string of a save that failed to load | `src/save/storage.ts::readSave`, `src/save/storage.ts::markLoadFailed` | Never read by code; kept for a person to recover |
| `tide-of-orcs-telemetry` | `src/save/telemetry.ts::TELEMETRY_KEY` | `RunRecord[]`, newest 500 (`TELEMETRY_CAP`) | `src/save/telemetry.ts::appendTelemetry`, from `GameController.replant` | Array check only |
| `tide-of-orcs-loot-log` | `src/save/telemetry.ts::LOOT_LOG_KEY` | `LootRecord[]`, newest 5000 (`LOOT_LOG_CAP`) | `src/save/telemetry.ts::appendLoot`, from `GameController.save` | Array check only |
| `tide-of-orcs-telemetry-start` | `src/save/telemetry.ts::LOOT_START_KEY` | Epoch ms of the first logged loot event, as a string | `src/save/telemetry.ts::lootStart` (once) | `Number(...) > 0`, else reset to now |
| `tide-of-orcs-errors` | `src/frameGuard.ts::ERROR_KEY` | `{ tag, msg, stack, at }[]`, newest 5 (`ERROR_KEEP`) | `src/frameGuard.ts::report` | None; a parse or push failure is swallowed |
| `tide.muted` | `src/main.ts` `MUTE_KEY` | `'1'` or `'0'` | `main.ts` `setMuted` | `=== '1'` |
| `tide.quality` | `src/render/quality.ts` `PREF_KEY` | `'high'`, `'low'` or `'auto'` | `quality.ts` | Anything else reads as `'auto'` |
| `tide.fullscreen` | `src/ui/fullscreen.ts` `KEY` | `'off'` once the player leaves fullscreen from Settings | `fullscreen.ts` | None |

The last four are small preference and diagnostic rows; this table stays the one list of keys, and [configuration.md](../operations/configuration.md) summarizes the three preference keys and links here. Every access is wrapped in `try`, so blocked or full storage drops the write silently: `writeSave` returns `false`, the others ignore it.

The save is written by `GameController.save`: every 20 s from the frame loop (`src/main.ts`), on `pagehide`, `beforeunload` and a hidden tab (`src/saveTriggers.ts::bindSaveTriggers`), and after each intent that changed something (buy, replant, equip and the rest in `src/game.ts`). Each save also flushes the buffered loot log.

## Entity relationship diagram

```mermaid
erDiagram
  SAVE ||--|| RUN_STATE : run
  SAVE ||--|| META_STATE : meta
  SAVE ||--|| SETTINGS : settings
  RUN_STATE ||--|| ACH_RUN : ach
  RUN_STATE }o--o{ SKILL_NODE : "levels (NodeId -> rank)"
  RUN_STATE }o--o| PATH : path
  RUN_STATE |o--o| ITEM : "best (copy)"
  META_STATE ||--|| LOOT_META : loot
  META_STATE ||--|| CAMP_META : camp
  META_STATE ||--|| ACH_META : ach
  META_STATE }o--o{ HW_NODE : "hwLevels (HwId -> rank)"
  LOOT_META ||--o{ ITEM : items
  LOOT_META }o--o{ ITEM : "equipped (Slot -> uid)"
  LOOT_META |o--o| ITEM : "heirloom (uid)"
  ITEM ||--|{ AFFIX : affixes
  ITEM }o--|| BASE : base
  ITEM }o--o| ITEM_SET : set
  ITEM }o--o| MYTHIC : mythic
  AFFIX }o--|| AFFIX_DEF : id
  CAMP_META }o--o{ BUILDING : "levels (BuildingId -> level)"
  CAMP_META }o--o{ MATERIAL : "mats (MatId -> count)"
  ACH_META }o--o{ ACHIEVEMENT : "earned, title"
  ACH_META }o--o{ COSMETIC : "worn (CosmeticSlot -> id)"
  SAVE {
    number version "18"
    number savedAt "epoch ms"
  }
  ITEM {
    string uid "i<n>"
    string slot
    string rarity
    number ilvl
  }
  RUN_RECORD {
    string at "ISO time"
    number run
  }
  LOOT_RECORD {
    string kind
    number min
  }
```

`RUN_RECORD` and `LOOT_RECORD` live under their own keys and reference nothing by id; they copy values from the state when written.

## View models vs stored shapes

| Stored shape | Runtime shape | Mapping |
|---|---|---|
| `Save.run: RunState` | `SimState.run` | `loadState`: `{ ...freshRun(), ...save.run }`, the same object then mutated in place; `toSave` writes `this.state.run` back as-is |
| `Save.meta: MetaState` | `SimState.meta` | `{ ...freshMeta(), ...save.meta }`, then `repairHeartwood`; written back as-is |
| `Save.settings` | `GameController.settings` | `sanitizeSettings` on load and import |
| (not stored) | `SimState.stats: Stats` | `applyGear(deriveStats(run.levels, meta.hwLevels, meta.camp.levels, run.path), meta.loot)`, re-derived by `src/sim/state.ts::recompute` |
| (not stored) | Pools: `orcs` (`ORC_CAP` 160), `shots` (600, a literal, F-023), `vans` (`VANGUARD.poolCap` 12), `zones` (`SET_FX.zoneCap` 48) | Allocated empty by `createState`; `src/sim/pool.ts::Pool.alloc` returns null when full. A load starts with an empty field |
| (not stored) | Three RNG streams: `rng` (seed), `lootRng` (seed × 31 + 7), `matRng` (seed × 17 + 3) | Seeded by `createState`; boot, import and wipe take a clock seed (`src/game.ts::clockSeed`), so the stream is not saved |
| (not stored) | `wolf`, `pack`, `hawk`, `fox`, `knifeN`, `fangN`, `vanRespawn`, `achPend`, `lootPolicy` | Rebuilt fresh on load |

`loadState` also calls `src/sim/boss.ts::restartBoss` (a boss wave saved mid-fight starts over from its first mini-wave) and `src/sim/heartwood.ts::placeStandingOrders`.

## Entities

Flags follow the intake vocabulary. The game has one local player and no accounts, so no field is `owner`. `privilege` marks fields that unlock content or powers; `money` marks currencies and counts the player profits from raising. Every field below can also be set to any value by editing `localStorage` by hand or through Settings › Import (`GameController.importSave`); load checks none of them against their tables (F-027).

### Save (`tide-of-orcs-v1`, one document)
The root, `src/save/schema.ts::SaveV18`. Built by `GameController.toSave`, written by `writeSave`, exported as base64 of its UTF-8 JSON (`src/save/storage.ts::exportSave`) and imported in reverse (`src/save/storage.ts::importSave`).

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `version` | `18` | `migrate` throws on a missing or non-number version, a version with no step (such as 0) and a version above `CURRENT_VERSION` | | Written as `CURRENT_VERSION` by `toSave` |
| `savedAt` | number | none | | Epoch ms from `Date.now()` in `toSave`; nothing reads it |
| `run` | `RunState` | none beyond the shallow fill | | See RunState |
| `meta` | `MetaState` | none beyond the shallow fill | | See MetaState |
| `settings` | object | Sanitized field by field | | See Settings |

### Settings (`Save.settings`)
`src/save/schema.ts::sanitizeSettings` coerces each field on load and import; defaults from `src/save/schema.ts::defaultSettings`.

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `volume` | number | Clamped to `VOLUME_MIN`..`VOLUME_MAX` (0..1, `src/data/settings.ts`); non-finite gives 0.7 | | |
| `reducedMotion` | `boolean \| null` | Non-boolean gives `null` (follow the OS) | | |
| `numberFormat` | `'short' \| 'sci'` | Anything but `'sci'` gives `'short'` | | |
| `textScale` | number | Clamped to `TEXT_SCALE_MIN`..`TEXT_SCALE_MAX` (0.8..1.6, `src/render/textScale.ts`); non-finite gives 1 | | Added in v12 |

### RunState (`Save.run`)
`src/sim/state.ts::RunState`, created by `src/sim/state.ts::freshRun`. `src/sim/prestige.ts::replant` replaces it with a fresh run that keeps `levels`, `starlight` and the path (checked with `isPath`), and clamps `tier`.

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `wave` | number | none | privilege | Set by `src/sim/heartwood.ts::startRun` from `meta.checkpoint` and Dawn ranks; `step.ts` increments it |
| `waveT`, `runTime` | number, seconds | none | | Advanced by `step.ts` |
| `starlight` | number | none | money | Raised by `src/sim/combat.ts::kill` and `boss.ts`; spent by `tree.ts` (node buys) |
| `earned` | number | none | money | Starlight earned this run, never spent down; for telemetry (v5) |
| `kills` | number | none | money | `src/sim/combat.ts::kill` |
| `levels` | `Partial<Record<NodeId, number>>` | Ranks not clamped to the node's max (F-027); unknown keys ignored by `deriveStats` | privilege | Bought by `tree.ts` (`s.run.levels[id] = r + 1`); `startRun` sets `wolf` to 1 with the First Wolf Heartwood rank |
| `barHp` | number | `recompute` clamps it to `stats.barMax`; -1 in a fresh run means "fill to max" | state | `src/sim/barricade.ts::barricadeHit` sets 0 on a fall |
| `bulwarkUsed` | boolean | none | state | `barricadeHit`, once per run |
| `fallen` | boolean | none | state | Set by `src/sim/barricade.ts::barricadeHit` and `src/sim/prestige.ts::pullBack`; cleared only by `replant`. While true the run is frozen and Heartwood buys open (`src/sim/heartwood.ts::canBuyHw`) |
| `thunder` | number, seconds | none | state | Seconds of Thunder's Memory's quickened draw left: set by `step.ts` to `MYTHIC_FX.thunderDrawSecs * st.echo`, counted down by `dt` (v8). Its comment calls it stored charges (F-028) |
| `freeRallyUsed` | boolean | none | state | `barricadeHit`, Rootwarden's once-per-run rally (v8) |
| `bossDone` | number | none | | Boss waves summoned this run; `startRun` seeds it with `bossCount(wave)` |
| `boss` | `{ t, next, left } \| null` | `restartBoss` resets it on load | state | Running boss wave; `boss.ts` ends it (v4) |
| `foeT` | `Partial<Record<OrcKind, number>>` | none | | Spawn clocks per orc kind (v3) |
| `stormT`, `shotT[3]`, `knifeT`, `hawkT`, `treantT`, `ballT` | number | none | | Weapon and companion cooldown clocks |
| `lobN?` | number | none | | Unused since TB-111; old saves may carry it and no migration removes it |
| `splinterUsed` | boolean (not in the type) | none | | Written by v8 to v14 saves, never removed by a migration, read by nothing; it rides along in old saves (ARCHITECTURE §Save says so) |
| `found?` | `Partial<Record<Rarity, number>>` | none | | Drops by rarity this run, `src/sim/loot.ts::noteDrop` |
| `best?` | `Item` | A copy (`structuredClone`), not a uid reference | | Best drop this run, `noteDrop`; v16 moves a bow-slot Last Knife here to the dagger slot |
| `tier` | number | Clamped to 1..`meta.tier` by `replant` only, not on load (F-027) | privilege | Boss tier this run plays at (v10) |
| `path` | `PathId \| null` | `choosePath` and `replant` check `isPath`; load does not (F-027) | privilege | Specialisation path, chosen only while fallen (v14) |
| `hoardN` | number | none | money | Drops toward Magpie's Hoard's next upgrade, `combat.ts` (v14) |
| `hwEarned` | number | none | money | Heartwood banked from boss waves this run, `boss.ts` (v15) |
| `ach` | `AchRun` | none | | See AchRun (v17) |

### MetaState (`Save.meta`)
`src/sim/state.ts::MetaState`, created by `src/sim/state.ts::freshMeta`. Kept across every replant.

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `heartwood` | number | `src/sim/heartwood.ts::repairHeartwood` raises it on load to at least what the Heartwood tree and camp cost | money | All Heartwood ever earned, not a balance: spendable is derived as `heartwood - hwSpent - campSpent` (`src/sim/heartwood.ts::hwAvailable`). Raised by `boss.ts` and `src/sim/prestige.ts::replant`. No stat reads the total (F-020) |
| `lifetimeKills` | number | none | money | `src/sim/combat.ts::kill`; feeds kill achievements |
| `bestWave` | number | none | money | `step.ts`, `pullBack`, `replant` |
| `prestiges` | number | none | money | `replant`; item level and rarity weights read it (`src/sim/lootRoll.ts::rollDrop`) |
| `hwLevels` | `Partial<Record<HwId, number>>` | Ranks not clamped to the node's cost count (F-027) | privilege | `src/sim/heartwood.ts::buyHw`, only while fallen (v6) |
| `loot` | `LootMeta` | none beyond the shallow fill | | See LootMeta (v7) |
| `tier` | number | `boss.ts` raises it by one, up to `TIERS.max`, when a boss wave clears at the top tier | privilege | Highest boss tier unlocked (v10) |
| `checkpoint` | number | `step.ts` keeps the max of itself and `checkpointFor(wave)` | privilege | Wave the next run starts at (v11, seeded from `bestWave`) |
| `camp` | `CampMeta` | none beyond the shallow fill | | See CampMeta (v13) |
| `ach` | `AchMeta` | none beyond the shallow fill | | See AchMeta (v17) |

### LootMeta (`meta.loot`)
`src/data/loot.ts::LootMeta`, created by `src/data/loot.ts::freshLoot`. Changed by `src/sim/loot.ts` and `src/sim/lootRoll.ts`.

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `items` | `Item[]` | The spare count is capped on pick-up by `src/sim/loot.ts::pickUp` (worn items don't count) | | Satchel and worn items together |
| `equipped` | `Partial<Record<Slot, string>>` | `src/sim/loot.ts::equip` writes the item's own slot; load checks neither the uid nor the slot (F-027) | privilege | Slot to item uid. Worn gear feeds `applyGear` |
| `glimmer` | number | `reroll` spends it (`src/sim/loot.ts::reroll`) | money | Raised by `salvage` and the auto-salvage in `pickUp` |
| `lootFilter.minRarity` | `Rarity` | `src/sim/loot.ts::setFilter` takes a `Rarity` | | Player-policy drops below it are salvaged on pick-up, except sets and mythics |
| `pity.legendary`, `pity.mythic` | number | none | money | Boss drops since the last legendary or mythic, `src/sim/lootRoll.ts::rollDrop`; a mythic is forced at `DROP.mythicPity` |
| `nextUid` | number | Only increments; not checked against `items` (F-027) | | Next item uid |
| `heirloom` | `string \| null` | `toggleHeirloom` accepts only a worn uid; `equip`, `pickUp` and `salvage` clear it when the item leaves its slot or the satchel | state | Uid of the item that gains item levels each replant (`growHeirloom`) (v9) |

### Item (`meta.loot.items[]`, `uid` = `i<n>`)
`src/data/loot.ts::Item`, minted by `src/sim/lootRoll.ts::rollDrop` as `` `i${loot.nextUid++}` ``.

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `uid` | string | Commented "Unique within the save"; only `nextUid` order makes it so (F-027) | | |
| `base` | string | Picked from `BASES` | | |
| `slot` | `Slot` | The base's slot; a set piece never rolls in `dagger` | | v16 moved bow-slot Last Knife items to `dagger` (`BOW_TO_DAGGER`) |
| `rarity` | `Rarity` | | | |
| `ilvl` | number | `growHeirloom` raises it past the usual cap | money | |
| `affixes` | `Affix[]` (`{ id, value }`) | Ids from `AFFIXES`; unknown ids are skipped by `gear.ts` | money | `reroll` replaces one |
| `set?` | string | A `SETS` id; legendaries only | | |
| `mythic?` | string | A `MYTHICS` id | | |
| `locked?` | boolean | | state | `toggleLock`; `salvage` refuses a locked item |
| `rerolls?` | number | Absent means 0 | money | Raises the next reroll's cost (`src/sim/loot.ts::rerollCost`) |

### CampMeta (`meta.camp`)
`src/sim/state.ts::CampMeta`, created by `src/sim/state.ts::freshCamp` (v13).

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `levels` | `Partial<Record<BuildingId, number>>` | `src/sim/camp.ts::upgradeBuilding` stops at `costs.length` (3); `src/sim/stats.ts::applyCamp` clamps only the top, with a literal 3 (F-027) | privilege | Spends Heartwood and the building's material, only while fallen |
| `mats` | `Partial<Record<MatId, number>>` | none | money | Raised by `src/sim/combat.ts::dropMat` on `matRng`; spent by `upgradeBuilding` |

### AchRun (`run.ach`)
`src/sim/achievements.ts::AchRun`, created by `freshAchRun(from)`; replant starts it over. Fields: `from` (the wave the run began at), `hit`, `bossHit`, `rooted`, `bosses`, `thorns`, `champKills`, `waveKills`, `waveShatter`, `waveLegends`, `waveLoosed`, `waveWhole`, `plank`, `crowd`. All are written in `src/sim/achievements.ts` (`trackAchievements` and its helpers); none is flagged, since they only decide whether a challenge achievement is earned.

### AchMeta (`meta.ach`)
`src/sim/achievements.ts::AchMeta`, created by `freshAchMeta` (v17; `worn` v18).

| Field | Type | Constraint | Flags | Notes |
|---|---|---|---|---|
| `earned` | `string[]` | `src/sim/achievements.ts::earn` adds only known ids, never removes; load keeps unknown ids (F-027) | state | Unlocks titles and cosmetics |
| `title` | `string \| null` | `setTitle` accepts only an earned id whose reward is a title | privilege | |
| `n` | `Partial<Record<AchCount, number>>` | none | money | Lifetime tallies: boss, wolf, unhorsed, salvage, reroll, heirloom |
| `kinds`, `mythics`, `bosses` | `string[]` | none | | Orc kinds slain, mythics found, roster bosses cleared |
| `tierAt` | number | none | | Prestige count at the last tier unlock |
| `worn` | `Partial<Record<CosmeticSlot, CosmeticId>>` | `wearCosmetic` accepts only an earned cosmetic of that slot; load does not re-check (F-027) | privilege | |

### RunRecord (`tide-of-orcs-telemetry`)
`src/save/telemetry.ts::RunRecord`, built by `runRecord` before a replant; `GameController.replant` overwrites `heartwoodGained` and `heartwoodTotal` with what was paid. Fields: `at` (ISO time), `run` (prestiges + 1), `forced` (the wall fell), `wave`, `seconds`, `kills`, `earned`, `starlightPerMin`, `heartwoodGained`, `heartwoodTotal`, `ranks`, `vanguardsOnField`, `hwLevels` (a copy). The Settings panel exports both logs as one JSON file (`GameController.telemetry`, `telemetryJson`); nothing is sent anywhere.

### LootRecord (`tide-of-orcs-loot-log`)
`src/save/telemetry.ts::LootRecord`, built by `lootRecord`, buffered in `GameController` and appended on each save. Fields: `kind` (`LootKind`), `wave`, `run`, `min` (minutes since `LOOT_START_KEY`, one decimal), and optional `rarity`, `slot`, `base`, `set`, `kept`, `affix`, `tiers`.

## Migrations

`src/save/migrate.ts::migrate` runs `migrations[v]` from the save's version up to 18. Each step copies the objects it changes. It checks the version only, never the shape.

| Step | Change |
|---|---|
| 1 to 2 | Drop retired node ids `RETIRED_NODE_IDS` from `run.levels` |
| 2 to 3 | Drop `RETIRED_V3` from levels; `run.spawnT` becomes `run.foeT.grunt` |
| 3 to 4 | Drop `RETIRED_V4` from levels and `foeT.boss`; add `bossDone: 0`, `boss: null` |
| 4 to 5 | Add `run.earned: 0` |
| 5 to 6 | Add `meta.hwLevels: {}` |
| 6 to 7 | Add `meta.loot` from `freshLoot()` |
| 7 to 8 | Add `run.thunder: 0`, `run.freeRallyUsed: false` |
| 8 to 9 | Add `meta.loot.heirloom: null` |
| 9 to 10 | Add `run.tier: 1`, `meta.tier: 1` |
| 10 to 11 | Add `meta.checkpoint = checkpointFor(bestWave)` |
| 11 to 12 | Add `settings.textScale: 1` |
| 12 to 13 | Add `meta.camp: { levels: {}, mats: {} }` |
| 13 to 14 | Add `run.path: null`, `run.hoardN: 0` |
| 14 to 15 | Add `run.hwEarned: 0` |
| 15 to 16 | Move Last Knife mythics from the bow slot to `dagger` (base through `BOW_TO_DAGGER`) in `items`, `equipped` and `run.best` |
| 16 to 17 | Add `run.ach = freshAchRun(wave)`, `meta.ach = freshAchMeta()` |
| 17 to 18 | Keep `meta.ach`, reset `worn` to `{}` |

Fixtures for v1 to v17 sit in `src/save/fixtures/`.

## Enumerations

None of these is re-checked when a save loads (F-027). The intents re-check some on write, as noted.

| Type | Values | Defined in | Saved in | Re-checked on write |
|---|---|---|---|---|
| `NodeId` | 132 nodes | `src/data/skillTree.ts::NODES` | `run.levels` keys | `tree.ts` buy |
| `HwId` | 11 nodes | `src/data/heartwood.ts::HW_NODES` | `meta.hwLevels` keys | `buyHw` |
| `OrcKind` | 9 (grunt, runner, brute, elite, berserker, wolfrider, shaman, drummer, boss) | `src/data/orcs.ts::ORC_KINDS` | `run.foeT` keys, `meta.ach.kinds` | |
| Boss roster ids | 9 | `src/data/bosses.ts::BOSS_ROSTER` | `meta.ach.bosses` | |
| `Slot` | 7 (bow, quiver, bracer, cloak, boots, charm, dagger) | `src/data/loot.ts::SLOTS` | `Item.slot`, `equipped` keys | `equip` uses the item's slot |
| `Rarity` | 5 (common, rare, epic, legendary, mythic) | `src/data/loot.ts::RARITIES` | `Item.rarity`, `lootFilter`, `found` keys | |
| Bases | 28 (4 per slot) | `src/data/lootTables.ts::BASES` | `Item.base` | |
| Affixes | 30 | `src/data/lootTables.ts::AFFIXES` | `Item.affixes[].id` | |
| Sets | 10 (7 plus 3 path sets) | `src/data/lootTables.ts::SETS` | `Item.set` | |
| Mythics | 11 | `src/data/lootTables.ts::MYTHICS` | `Item.mythic`, `meta.ach.mythics` | |
| `PathId` | 3 (serpent, fox, magpie) | `src/data/paths.ts::PATHS` | `run.path` | `isPath` in `choosePath`, `replant` |
| `BuildingId` | 4 (bowyer, forge, kitchen, training), max level 3 | `src/data/camp.ts::BUILDINGS` | `meta.camp.levels` keys | `upgradeBuilding` |
| `MatId` | 4 (sinew, iron, meat, hide) | `src/data/camp.ts::MAT_IDS` | `meta.camp.mats` keys | |
| Achievement ids | 100 | `src/data/achievements.ts::ACHIEVEMENTS` | `meta.ach.earned`, `title` | `earn`, `setTitle` |
| `CosmeticId` | 31, of which 12 are wearable | `src/data/achievements.ts::COSMETICS`, `COSMETIC_SLOT` | `meta.ach.worn` values | `wearCosmetic` |
| `CosmeticSlot` | 4 (cloak, bow, trail, ring) | `src/data/achievements.ts::COSMETIC_SLOTS` | `meta.ach.worn` keys | `wearCosmetic` |
| `AchCount` | 6 | `src/sim/achievements.ts::AchCount` | `meta.ach.n` keys | |
| `LootKind` | 5 (drop, equip, salvage, reroll, set) | `src/save/telemetry.ts::LootKind` | `LootRecord.kind` | |

## Relationships and integrity rules

- **Save to run, meta, settings:** one each, embedded. There are no ids between them.
- **`meta.loot.equipped` to `Item`:** slot to uid. `equippedItems` resolves each slot by uid and silently drops a uid with no item. `salvage` refuses a worn or locked item, so in play an equipped uid always resolves. On load neither the uid nor the item's slot is checked (F-027).
- **`meta.loot.heirloom` to `Item`:** zero or one, must be worn. `salvage`, `equip` and `pickUp` clear it when the item leaves.
- **`Item` to the loot tables:** `base`, `affixes[].id`, `set` and `mythic` are ids into `BASES`, `AFFIXES`, `SETS`, `MYTHICS`. Lookups use `find` and skip a miss.
- **`run.best`:** a deep copy of an item, not a reference; salvaging the item leaves the copy.
- **Uniqueness:** item uids are unique only because `nextUid` only goes up (F-027). Achievement ids in `earned` are unique because `earn` checks `includes`.
- **Path gating:** a node with a `path` counts in `deriveStats` only while `run.path` matches, so the ranks stay saved but inert under another path.
- **Derived, not stored:** spent Heartwood is computed from `hwLevels` and `camp.levels` against their cost tables (`hwSpent`, `campSpent`); `Stats` is computed from the save. Neither is saved.
- **Replant:** `run` becomes `freshRun()` with `levels`, `starlight` and a valid `path` kept; all of `meta` is kept and `meta.heartwood`, `prestiges`, `bestWave` rise.
- **Wipe:** `clearSave` removes `SAVE_KEY` only; the backup key and the telemetry, loot, error and preference keys stay.

## Gotchas for implementers

- **Schema changes:** bump `CURRENT_VERSION`, add the step to `migrations` and a fixture (CLAUDE.md rule 5). An optional field with an "absent means default" read (`Item.rerolls`, `run.found`) needs no version bump.
- **The shallow fill:** `loadState` fills only missing top-level keys of `run` and `meta`. A nested object that is present but incomplete stays incomplete; for `meta.ach` or `meta.camp` that makes the game throw at boot outside the load guard (F-026).
- **Load failure:** a save that fails to parse or migrate, or throws inside `loadState`, is copied to `SAVE_BACKUP_KEY` and every later `writeSave` returns `false` until the player wipes or imports (`src/save/storage.ts::clearLoadFailed`).
- **Import writes before it finishes:** `GameController.importSave` saves the new state, then sweeps achievements; a throw in the sweep leaves the imported save written (F-026).
- **Old keys ride along:** `run.lobN` and `run.splinterUsed` survive in old saves because the save is the live object written back as-is.
- **Telemetry entries are not shape-checked**, only that the stored value is an array.
- **Literal camp cap:** `applyCamp` clamps building levels with a literal 3, which equals `costs.length` for all four buildings today; a fourth level in `src/data/camp.ts` would need both changed.

## Accuracy audit

- 2026-12-03, at 268aded: re-read every field, type, constraint and writer above against `src/save/schema.ts`, `src/save/migrate.ts`, `src/save/storage.ts`, `src/save/telemetry.ts`, `src/sim/state.ts`, `src/data/loot.ts`, `src/sim/loot.ts`, `src/sim/lootRoll.ts`, `src/sim/achievements.ts`, `src/sim/heartwood.ts`, `src/sim/camp.ts`, `src/sim/stats.ts`, `src/sim/prestige.ts`, `src/sim/boss.ts`, `src/game.ts`, `src/main.ts`, `src/saveTriggers.ts`, `src/frameGuard.ts`, `src/render/quality.ts` and `src/ui/fullscreen.ts`. Found every storage key with `grep -rn localStorage src`. Counted the tables with grep over their declarations (132 nodes, 11 Heartwood nodes, 9 orc kinds, 9 roster bosses, 28 bases, 30 affixes, 10 sets, 11 mythics, 100 achievements, 31 cosmetics). Searched the types again for unflagged state, unlock and currency fields. F-026 was found by reading the load and import paths; no test has run it yet. Findings raised: F-026, F-027, F-028.
- 2026-12-03, at 1bf6f21 (intake:document-config): corrected the Storage keys note, which said configuration.md would own the three preference keys. The owner chose to keep every key in this table; configuration.md only summarizes them and links here. Added configuration.md to `related:`.
