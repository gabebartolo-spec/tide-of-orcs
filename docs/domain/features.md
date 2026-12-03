---
command: intake:document-features
verified: 73bded3
sources:
  - src/game.ts
  - src/main.ts
  - src/saveTriggers.ts
  - src/frameGuard.ts
  - src/sim/step.ts
  - src/sim/combat.ts
  - src/sim/shaman.ts
  - src/sim/vanguard.ts
  - src/sim/barricade.ts
  - src/sim/boss.ts
  - src/sim/prestige.ts
  - src/sim/tree.ts
  - src/sim/heartwood.ts
  - src/sim/camp.ts
  - src/sim/loot.ts
  - src/sim/lootRoll.ts
  - src/sim/gear.ts
  - src/sim/achievements.ts
  - src/sim/stats.ts
  - src/sim/state.ts
  - src/save/storage.ts
  - src/save/migrate.ts
  - src/save/telemetry.ts
  - src/ui/*.ts
  - src/render/field.ts
  - src/render/tree.ts
  - src/render/treeNav.ts
  - src/render/ceremony.ts
  - src/render/campScene.ts
  - src/render/waveStrip.ts
  - src/render/wallDecor.ts
  - src/render/campDecor.ts
  - src/render/vanPaint.ts
  - src/render/quality.ts
  - src/audio/engine.ts
  - desktop/main.cjs
related: [architecture/api-reference.md, architecture/data-model.md, domain/user-model.md, domain/glossary.md, security/authorization.md, flows/user-flow.md, operations/analytics-events.md, system-description.md]
---
# Features

Let's Hunt Some Orc! is a single-player incremental tower-defence game that runs in a desktop browser or an Electron shell, with every bit of state in the player's own browser. This catalog lists only what the code does today and maps each capability to the files that implement it. Design intent, numbers and node lists belong to the owner docs ([GDD](../GDD.md), [SKILL-TREE](../SKILL-TREE.md), [BALANCE](../BALANCE.md), [ACHIEVEMENTS](../ACHIEVEMENTS.md)), so this doc links to them and does not restate them.

**Sources of truth:** `src/ui/panel.ts::Panel` and `src/main.ts` (every UI entry point), `src/game.ts::GameController` (every write path, listed as OP-001 to OP-034 in [api-reference.md](../architecture/api-reference.md#operations)), `src/sim/step.ts::step` (everything that happens on a tick with no player action), and the data tables under `src/data/`. The player's run and save states (standing, boss wave, fallen, load-failed) are owned by [user-model.md](user-model.md#lifecycle-state-machine); field shapes by [data-model.md](../architecture/data-model.md).

There is no server, no scheduled job and no queue. Behavior with no UI runs on the sim tick (OP-007) or at page load.

## Summary

| Feature | Area | Key files |
|---|---|---|
| Mouse aim-to-shoot | The run | `src/main.ts`, `src/sim/combat.ts` |
| Touch and pen aim | The run | `src/ui/aimTracker.ts`, `src/ui/touchAim.ts`, `src/ui/tapFallback.ts` |
| Waves and the orc tide | The run | `src/sim/step.ts`, `src/sim/shaman.ts`, `src/data/orcs.ts` |
| Companions and weapons | The run | `src/sim/stats.ts`, `src/sim/combat.ts`, `src/sim/step.ts` |
| Vanguard line | The run | `src/sim/vanguard.ts` |
| The barricade | The run | `src/sim/barricade.ts` |
| Starlight and material drops | The run | `src/sim/combat.ts` |
| Boss waves | The run | `src/sim/boss.ts`, `src/data/bosses.ts`, `src/ui/panel.ts` |
| Pull back | The run | `src/sim/prestige.ts`, `src/ui/panel.ts` |
| HUD | The run | `src/ui/hud.ts`, `src/render/waveStrip.ts`, `src/ui/panel.ts` |
| Fallen overlay and battle report | The run | `src/ui/panel.ts`, `src/ui/report.ts` |
| Grove skill tree | Between runs | `src/sim/tree.ts`, `src/render/tree.ts`, `src/render/treeNav.ts`, `src/ui/plate.ts` |
| Heartwood tree | Between runs | `src/sim/heartwood.ts`, `src/ui/panel.ts` |
| Encampment | Between runs | `src/sim/camp.ts`, `src/ui/camp.ts`, `src/render/campScene.ts` |
| Specialisation paths | Between runs | `src/sim/prestige.ts`, `src/ui/paths.ts` |
| Replant | Between runs | `src/sim/prestige.ts`, `src/ui/panel.ts`, `src/render/ceremony.ts` |
| Run start | Between runs | `src/sim/heartwood.ts` |
| Item drops | Satchel and loot | `src/sim/lootRoll.ts`, `src/sim/combat.ts` |
| Satchel and worn slots | Satchel and loot | `src/sim/loot.ts`, `src/ui/satchel.ts`, `src/ui/compare.ts` |
| Loot filter, auto-salvage and satchel cap | Satchel and loot | `src/sim/loot.ts` |
| Salvage and Glimmer | Satchel and loot | `src/sim/loot.ts` |
| Affix reroll | Satchel and loot | `src/sim/loot.ts`, `src/sim/lootRoll.ts` |
| Lock | Satchel and loot | `src/sim/loot.ts` |
| Heirloom | Satchel and loot | `src/sim/loot.ts`, `src/sim/prestige.ts` |
| Set and mythic bonuses | Satchel and loot | `src/sim/gear.ts` |
| Achievement tracking | Deeds | `src/sim/achievements.ts`, `src/ui/achievements.ts` |
| Titles | Deeds | `src/sim/achievements.ts`, `src/ui/panel.ts` |
| Wearable cosmetics | Deeds | `src/sim/achievements.ts`, `src/data/achievements.ts` |
| Earned decor | Deeds | `src/render/wallDecor.ts`, `src/render/campDecor.ts` |
| Autosave and save triggers | Save and settings | `src/saveTriggers.ts`, `src/main.ts`, `src/save/storage.ts` |
| Load, migration and failed-load backup | Save and settings | `src/game.ts`, `src/save/migrate.ts`, `src/save/storage.ts` |
| Export and import | Save and settings | `src/save/storage.ts`, `src/ui/panel.ts` |
| Wipe | Save and settings | `src/game.ts`, `src/ui/panel.ts` |
| Volume and mute | Save and settings | `src/main.ts`, `src/ui/panel.ts` |
| Motion, number format and text size | Save and settings | `src/ui/panel.ts`, `src/main.ts` |
| Run-log download (dev builds) | Save and settings | `src/ui/panel.ts`, `src/save/telemetry.ts` |
| Error log | Save and settings | `src/frameGuard.ts` |
| Audio | Presentation and platform | `src/audio/engine.ts`, `src/data/audio.ts` |
| Render quality tiers | Presentation and platform | `src/render/quality.ts` |
| Phone fullscreen and rotate prompt | Presentation and platform | `src/ui/fullscreen.ts`, `src/main.ts` |
| Hidden-tab pause | Presentation and platform | `src/main.ts` |
| Build tag | Presentation and platform | `src/main.ts` |
| Electron desktop shell | Presentation and platform | `desktop/main.cjs` |

## The run

### Mouse aim-to-shoot
The elf shoots only while the player aims.
With the pointer over the plain a strike circle follows it, and the bow lobs an arrow there on its own cadence; everything in the circle takes damage. Over the meadow outside the plain the aim clears and the elf holds fire. There is no click-to-shoot.
Implemented in `src/main.ts` (pointer handlers calling OP-004 `setAim` and OP-005 `clearAim`) and `src/sim/combat.ts::lob`.

### Touch and pen aim
Touch and pen contacts aim the same way as the mouse.
A contact places the strike circle (`src/ui/touchAim.ts::aimPoint`, `src/ui/touchAim.ts::startsAim`), `src/ui/aimTracker.ts::AimTracker` tracks the contacts, and lifting the last one, a window blur or a hidden page drops the aim (OP-006 `dropAim`). On coarse-pointer screens `src/ui/tapFallback.ts::installTapFallback` clicks a button whose tap lost its click, such as a boss summon right after an aim drag.
Implemented in `src/main.ts`, `src/ui/aimTracker.ts`, `src/ui/touchAim.ts` and `src/ui/tapFallback.ts`.

### Waves and the orc tide
Orcs march on the wall in waves that grow without end.
Each tick advances the wave clock, spawns the kinds that have joined by the current wave, and runs shaman and Fire-Witch fireballs, war-drum hastes and late boss traits. Kinds, stats and join waves are data in `src/data/orcs.ts::ORC_KINDS`; the curves are in [BALANCE](../BALANCE.md).
Implemented in `src/sim/step.ts::step`, `src/sim/step.ts::spawnOrc`, `src/sim/shaman.ts::shamanCast`, `src/sim/shaman.ts::witchCast` and `src/sim/shaman.ts::fireballLands`.

### Companions and weapons
Bought nodes add weapons and companions that fight on their own.
The wolf, archers, hawk and treant attack with no aim; the bow's extra shots, knives, starfall and volleys come from Grove ranks. Systems read them from the derived `Stats`, never from node ids. Node effects are listed in [SKILL-TREE](../SKILL-TREE.md).
Implemented in `src/sim/stats.ts::deriveStats`, `src/sim/stats.ts::companions`, `src/sim/combat.ts` and `src/sim/step.ts::step`.

### Vanguard line
Melee vanguard hold a line in front of the wall and respawn when they fall.
Units bought in the Grove tree, plus Standing Orders spearmen, hold the line and engage the nearest orc. A fallen unit returns after its respawn time, or at once on a free rally.
Implemented in `src/sim/vanguard.ts::placeVanguard`, `src/sim/vanguard.ts::vanguardStep` and `src/sim/vanguard.ts::hurtVanguard`.

### The barricade
The timber wall is the only fail state.
Orcs that reach it deal damage, capped per hit, and the wall regrows between hits. A free rally (once per run, from a set bonus) returns the vanguard line when the wall drops below its threshold. Bulwark (once per run) regrows the wall instead of letting it fall. Otherwise the run falls, which costs no progress ([user-model.md](user-model.md#lifecycle-state-machine) owns the fall itself).
Implemented in `src/sim/barricade.ts::barricadeHit` and `src/sim/barricade.ts::barricadeRegen`.

### Starlight and material drops
Kills pay starlight, and some orc kinds drop camp materials.
Starlight is the run currency for Grove ranks. Materials bank straight into `meta.camp.mats` and survive Replant.
Implemented in `src/sim/combat.ts::kill` and `src/sim/combat.ts::dropMat`; the drop table is `src/data/camp.ts::MAT_DROP`.

### Boss waves
Every 25th wave unlocks a boss wave that the player summons.
The boss button shows how many are ready. Summoning (OP-021) spawns the scripted champions; clearing the wave pays starlight and Heartwood, and a clear at the top tier unlocks the next boss tier. A timed-out wave pays nothing, and its champions keep marching as ordinary orcs.
Implemented in `src/sim/boss.ts::summonBoss`, `src/sim/boss.ts::bossStep`, `src/data/bosses.ts::BOSS_ROSTER` and the boss button in `src/ui/panel.ts::Panel`.

### Pull back
From wave 12 the player may end a standing run by choice.
The pull-back button shows at wave 12 or later while the wall stands. Pressing it (OP-024) ends the run as a chosen fall: no Heartwood, the fallen overlay opens. The free loop it allows once the checkpoint reaches wave 16 is F-037.
Implemented in `src/sim/prestige.ts::pullBack` and `src/ui/panel.ts::Panel`.

### HUD
The run's numbers are always on screen.
Starlight (an odometer), the wave banner and the strip of coming waves, the wall bar, the worn title, toasts for events and banners for loot drops. It refreshes every 0.15 s.
Implemented in `src/ui/hud.ts::Hud`, `src/ui/hud.ts::Odometer`, `src/render/waveStrip.ts::WaveStrip` and `src/ui/panel.ts::Panel` (toasts and loot banners).

### Fallen overlay and battle report
When the run falls the game freezes and shows a summary of the run.
The overlay's title says whether the fall was chosen. It lists the items found by rarity with the best drop, rolls up the battle report rows and the Heartwood earned, then stamps a seal; calm motion shows the totals at once. Replant is the only run action left, and it closes the overlay with a toast of the Heartwood gained.
Implemented in `src/ui/panel.ts::Panel` and `src/ui/report.ts::reportRows`.

## Between runs

These pages work in full only while the run is fallen (INV-8). The Grove page has six tabs: grove, satchel, camp, prestige, deeds and settings.

### Grove skill tree
The run's starlight buys ranks in a branching tree.
The tree pans and zooms, opens to a full view, and walks nodes in order from the keyboard. Selecting a node shows a now-to-next plate. Buying (OP-009) needs a fallen run, a rank below the max, a ranked parent, the node's path, and enough starlight. Nodes and costs are in [SKILL-TREE](../SKILL-TREE.md).
Implemented in `src/sim/tree.ts::canBuy`, `src/sim/tree.ts::buy`, `src/render/tree.ts::TreeRenderer`, `src/render/treeNav.ts::tabOrder`, `src/render/treeNav.ts::stepNode` and `src/ui/plate.ts::Plate`.

### Heartwood tree
Heartwood from boss clears buys permanent ranks.
Buying (OP-011) needs a fallen run, the node's requirements and enough spendable Heartwood (earned minus Heartwood and camp spending). Ranks survive Replant.
Implemented in `src/sim/heartwood.ts::canBuyHw`, `src/sim/heartwood.ts::buyHw`, `src/sim/heartwood.ts::hwSpendable` and `src/ui/panel.ts::Panel` (`renderHw`).

### Encampment
Four camp buildings level up with Heartwood and materials.
The camp scene draws the buildings at their levels; clicking one opens its card. An upgrade (OP-012) needs a fallen run and enough Heartwood and material for the next level, up to level 3.
Implemented in `src/sim/camp.ts::canUpgrade`, `src/sim/camp.ts::upgradeBuilding`, `src/ui/camp.ts::CampPane`, `src/render/campScene.ts::CampScene` and `src/data/camp.ts::BUILDINGS`.

### Specialisation paths
The player picks one of three paths for the next run.
The picker (OP-026) works only on a fallen run and only for a different, valid path. The path unlocks its own Grove branch and loot pool.
Implemented in `src/sim/prestige.ts::choosePath`, `src/ui/paths.ts::PathPicker` and `src/data/paths.ts::PATHS`.

### Replant
March again starts a fresh run and counts a prestige.
The prestige tab lets the player pick a boss tier from 1 to the highest unlocked. March again (OP-027) is wired only on a fallen run. It keeps Grove ranks, banked starlight and the path, raises `meta.prestiges`, grows the heirloom with the Heirloom node, and plays the replant ceremony, which a press or a key skips.
Implemented in `src/sim/prestige.ts::replant`, `src/ui/panel.ts::Panel` (tier picker and camp-go) and `src/render/ceremony.ts::Ceremony`.

### Run start
Each run starts from the checkpoint with the Heartwood bonuses in place.
The start wave is the checkpoint or Early Dawn's head start, whichever is higher. Boss waves already passed count as done. Old Friend ranks the wolf, and Standing Orders places free spearmen. Boss waves skipped by the start wave are not owed.
Implemented in `src/sim/heartwood.ts::startRun` and `src/sim/heartwood.ts::placeStandingOrders`.

## Satchel and loot

### Item drops
Kills can drop gear.
Each drop rolls a slot, rarity, item level and affixes, with sets, mythics, a pool per path, and pity on boss drops (legendary weighting, then a forced mythic). Item level is capped by prestiges. Tables are in `src/data/lootTables.ts`; the formulas are in [BALANCE](../BALANCE.md).
Implemented in `src/sim/lootRoll.ts::rollDrop`, `src/sim/lootRoll.ts::itemLevel`, `src/sim/lootRoll.ts::rarityWeights` and `src/sim/combat.ts` (`dropLoot`).

### Satchel and worn slots
Picked-up gear goes to the satchel, and seven slots hold worn gear.
A drop is worn at once only if its slot is empty. Equip (OP-013) swaps an item into its slot and sends the old one back to the satchel. Compare plates show the change against the worn item; a badge counts new items.
Implemented in `src/sim/loot.ts::pickUp`, `src/sim/loot.ts::equip`, `src/ui/satchel.ts::SatchelPane` and `src/ui/compare.ts::ComparePlates`.

### Loot filter, auto-salvage and satchel cap
The player sets a minimum rarity, and drops below it never reach the satchel.
Below-filter drops (never sets or mythics) are salvaged on pick-up. When the satchel is over its cap, the weakest spare item that is not worn, locked, the heirloom, a set or a mythic is salvaged. The filter is OP-018.
Implemented in `src/sim/loot.ts::pickUp` and `src/sim/loot.ts::setFilter`.

### Salvage and Glimmer
Salvaging an item turns it into Glimmer.
Salvage (OP-014) refuses a worn or locked item. Glimmer pays for rerolls.
Implemented in `src/sim/loot.ts::salvage` and `src/sim/loot.ts::salvageGlimmer`.

### Affix reroll
A worn item's affix can be rerolled for Glimmer.
OP-016 needs the item worn and enough Glimmer; the cost grows with each reroll of that item.
Implemented in `src/sim/loot.ts::reroll`, `src/sim/loot.ts::rerollCost` and `src/sim/lootRoll.ts::rerollAffix`.

### Lock
A locked item is never salvaged.
OP-017 flips the lock on any item.
Implemented in `src/sim/loot.ts::toggleLock`.

### Heirloom
With the Heirloom node the player names one worn item that grows at each Replant.
The name (OP-015) holds only while the item is worn; taking it off or salvaging it clears the name. The satchel shows the button only with the node; the sim does not check the node (F-038).
Implemented in `src/sim/loot.ts::toggleHeirloom`, `src/sim/loot.ts::growHeirloom` and `src/sim/prestige.ts::replant`.

### Set and mythic bonuses
Wearing set pieces and mythics adds bonuses to the derived stats.
Set tiers count worn pieces; the effects are listed in [BALANCE](../BALANCE.md).
Implemented in `src/sim/gear.ts::applyGear`, `src/sim/gear.ts::setTiers` and `src/sim/gear.ts::setCounts`.

## Deeds

### Achievement tracking
One hundred achievements are earned from sim events and totals, once each.
Events are matched each tick (OP-008), totals are swept at boot, at import and after events that move them (buys, equips, salvages, rerolls), and each earn shows a toast and saves. The rules are listed in [ACHIEVEMENTS](../ACHIEVEMENTS.md).
Implemented in `src/sim/achievements.ts::trackAchievements`, `src/sim/achievements.ts::sweepAchievements`, `src/sim/achievements.ts::earn` and `src/ui/achievements.ts::AchievementsPane`.

### Titles
An earned achievement's title can be worn.
OP-019 accepts only an earned title, or none.
The worn title shows in the HUD.
Implemented in `src/sim/achievements.ts::setTitle` and `src/ui/achievements.ts::AchievementsPane`.

### Wearable cosmetics
Earned cosmetics are worn in four slots.
OP-020 accepts only an earned cosmetic for its slot.
Implemented in `src/sim/achievements.ts::wearCosmetic`, `src/sim/achievements.ts::hasCosmetic` and `src/data/achievements.ts::COSMETICS`.

### Earned decor
Some cosmetics show as soon as they are earned, with no slot to wear them in.
Wall banners and props, camp trophies and fox tabards are drawn from the earned list.
Implemented in `src/render/wallDecor.ts::wallCosmetics`, `src/render/campDecor.ts::campDecor` and `src/render/vanPaint.ts::vanPaint` (fox tabards).

## Save and settings

### Autosave and save triggers
Progress is saved to `localStorage` on a timer and on page events.
The game saves every 20 s, on `pagehide`, `beforeunload` and a hidden page, and after intents that change lasting state. There is no cloud save.
Implemented in `src/saveTriggers.ts::bindSaveTriggers`, `src/main.ts` and `src/save/storage.ts::writeSave`.

### Load, migration and failed-load backup
A stored save is migrated to the current schema and loaded at boot.
A save that fails to parse, migrate or load is kept under a backup key, the game starts fresh, and writes stay blocked until a wipe or import; a banner under the HUD says so and offers Export, Import and Wipe (F-035, fixed in TB-286). The schema and migrations are in [data-model.md](../architecture/data-model.md).
Implemented in `src/game.ts::loadState`, `src/save/migrate.ts::migrate` and `src/save/storage.ts::readSave`.

### Export and import
The save can be copied out as a string and pasted back in.
Export (OP-031) also copies to the clipboard. Import (OP-032) replaces the whole game and needs two presses.
Implemented in `src/save/storage.ts::exportSave`, `src/save/storage.ts::importSave` and `src/ui/panel.ts::Panel`.

### Wipe
Wipe deletes the save and starts over.
It needs two presses (OP-033) and leaves telemetry behind (F-036).
Implemented in `src/game.ts::GameController.wipe` and `src/save/storage.ts::clearSave`.

### Volume and mute
A volume slider and a mute toggle control all sound.
Mute is the M key or either of two buttons, stored in `tide.muted`. Automated browsers start muted.
Implemented in `src/main.ts` and `src/ui/panel.ts::Panel`.

### Motion, number format and text size
Settings for calm motion, number format and text size apply at once and are saved with the game.
Reduced motion also follows the system setting. These are OP-034 writes.
Implemented in `src/ui/panel.ts::Panel` and `src/main.ts`.

### Run-log download (dev builds)
Dev builds can download the run and loot log as JSON.
The button is removed in launch builds. With no records it shows a toast instead.
Implemented in `src/ui/panel.ts::Panel` and `src/save/telemetry.ts::telemetryJson`.

### Error log
A crash in one part of a frame is caught and logged instead of stopping the game.
The last five errors are kept under `tide-of-orcs-errors`.
Implemented in `src/frameGuard.ts::guard` and `src/frameGuard.ts::report`.

## Presentation and platform

### Audio
Ambient sound, music and cues follow the game.
Two music beds crossfade on Replant, a boss track plays on boss waves, and sim events play cues. Missing files are skipped silently. On the phone tier music streams instead of being decoded up front.
Implemented in `src/audio/engine.ts::AudioEngine` and `src/data/audio.ts`.

### Render quality tiers
The renderer picks a desktop or phone tier and lowers cost when frames run slow.
A coarse pointer, low memory or few cores pick the phone tier; a governor steps quality down and up. The player can force high or low in Settings, stored in `tide.quality`.
Implemented in `src/render/quality.ts::pickTier`, `src/render/quality.ts::Governor` and `src/render/quality.ts::storedPref`.

### Phone fullscreen and rotate prompt
On phones the game goes fullscreen and asks for landscape.
Fullscreen locks landscape where the browser allows it. A coarse portrait screen shows a rotate prompt, and the sim holds still behind it.
Implemented in `src/ui/fullscreen.ts::enterFullscreen`, `src/ui/fullscreen.ts::armFullscreen`, `src/ui/fullscreen.ts::initFullscreenButton` and `src/main.ts`.

### Hidden-tab pause
Nothing happens while the tab is hidden.
A hidden page saves, suspends audio, drops the aim and holds the sim. Coming back resets the clock, so there is no catch-up and no offline progress.
Implemented in `src/main.ts`.

### Build tag
The page shows the build's tag and commit.
It reads `build.json` at boot and shows nothing if the file is missing.
Implemented in `src/main.ts`.

### Electron desktop shell
A desktop window serves the built game from a custom protocol.
Links that open a new window go to the system browser (F-030).
Implemented in `desktop/main.cjs` (OP-001 to OP-003).

## State machines

The player's run and save machines are in [user-model.md](user-model.md#lifecycle-state-machine). The machines below are progression unlocks and the entities that change inside a run. Routes are operation ids from [api-reference.md](../architecture/api-reference.md#operations). Every save field below is also written by three page-level paths: `src/game.ts::loadState` (boot, and import through OP-032), `src/game.ts::GameController.wipe` (OP-033, back to the fresh value), and the dev-only `window.__tide` handle used by `tools/` scripts. Those rows are listed once per machine. Callers are the player through the UI, the sim on a tick (OP-007), or the page at load.

### Grove node rank
State field: `run.levels[id]`; states: unranked, ranked 1 to the node's max (max is the ceiling, never terminal for the run as a whole).

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| rank n | rank n+1 | Buy on the Grove tab | OP-009 | Player, while fallen, with parent ranked, path matching and starlight covering the cost | `src/sim/tree.ts::buy` |
| unranked | rank 1 (wolf) | Run start with Old Friend | OP-027 | Player through Replant; sim at boot | `src/sim/heartwood.ts::startRun` |
| any | same | Replant carries ranks over | OP-027 | Player, while fallen | `src/sim/prestige.ts::replant` |
| retired id | removed | Migrations 1→2, 2→3, 3→4 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | unranked | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |

### Specialisation path
State field: `run.path`; states: none, one of three paths.

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| any | another path | Path picker | OP-026 | Player, while fallen, valid and different path | `src/sim/prestige.ts::choosePath` |
| any | the chosen path (or kept) | Replant | OP-027 | Player, while fallen | `src/sim/prestige.ts::replant` |
| absent | none | Migration 13→14 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | none | Wipe | OP-033 | Player, two presses | `src/sim/state.ts::freshRun` |
| any | any | Dev capture rigs | none | Dev builds only, through `window.__tide` | `tools/trailer/rig.mjs`, `tools/trailer/rig2.mjs` |

### Boss tier
State fields: `meta.tier` (highest unlocked), `run.tier` (this run's); states: 1 to `TIERS.max`, the max is terminal for `meta.tier`.

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| meta.tier n | n+1 | Boss wave cleared at the top tier | OP-007 (after OP-021) | Sim on tick | `src/sim/boss.ts::bossStep` |
| run.tier any | picked 1..meta.tier | Replant with the tier picker | OP-027 | Player, while fallen | `src/sim/prestige.ts::replant` |
| absent | 1 | Migration 9→10 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | 1 | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |
| any | any | Dev capture rigs | none | Dev builds only, through `window.__tide` | `tools/trailer/rig.mjs`, `tools/trailer/rig2.mjs` |

### Checkpoint and run start
State fields: `meta.checkpoint`, which sets the next run's `run.wave`; states: 1 (none yet) or one past a checkpoint wave cleared, never lowered (INV-14).

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| c | max(c, checkpoint for the new wave) | Wave advances | OP-007 | Sim on tick | `src/sim/step.ts::step` |
| run.wave any | max(checkpoint, Early Dawn start) | Run starts | OP-027 | Player through Replant; sim at boot | `src/sim/heartwood.ts::startRun` |
| absent | derived from the best wave | Migration 10→11 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | 1 | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |

### Heartwood node rank
State field: `meta.hwLevels[id]`; states: unranked, ranked 1 to the node's max.

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| rank n | n+1 | Buy on the prestige tab | OP-011 | Player, while fallen, requirements met, spendable Heartwood covering the cost | `src/sim/heartwood.ts::buyHw` |
| absent | empty | Migration 5→6 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | unranked | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |
| any | any | Dev capture rig | none | Dev builds only, through `window.__tide` | `tools/trailer/rig2.mjs` |

### Building level and materials
State fields: `meta.camp.levels[id]`, `meta.camp.mats[id]`; states: level 0 to 3 (3 is terminal), material counts 0 or more.

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| level n | n+1, materials spent | Upgrade on the camp tab | OP-012 | Player, while fallen, Heartwood and material covering the cost | `src/sim/camp.ts::upgradeBuilding` |
| mats m | m+1 | A dropping orc kind is killed | OP-007 | Sim on tick | `src/sim/combat.ts::dropMat` |
| absent | 0 | Migration 12→13 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | 0 | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |
| any | any | Dev capture rigs | none | Dev builds only, through `window.__tide` | `tools/decor-capture.mjs`, `tools/trailer/rig.mjs` |

### Item
State fields: membership in `meta.loot.items`, `meta.loot.equipped[slot]`, `Item.locked`, `meta.loot.heirloom`; states: rolled, in satchel, worn, locked (flag), heirloom (flag), salvaged (terminal, the item is removed).

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| none | rolled | Kill drops loot | OP-007 | Sim on tick | `src/sim/lootRoll.ts::rollDrop` |
| rolled | salvaged | Below the loot filter (not set or mythic) | OP-007 | Sim on tick | `src/sim/loot.ts::pickUp` |
| rolled | worn | Its slot is empty | OP-007 | Sim on tick | `src/sim/loot.ts::pickUp` |
| rolled | in satchel | Its slot is taken | OP-007 | Sim on tick | `src/sim/loot.ts::pickUp` |
| in satchel | salvaged | Satchel over cap, weakest spare (not worn, locked, heirloom, set or mythic) | OP-007 | Sim on tick | `src/sim/loot.ts::pickUp` |
| in satchel | worn (old item back to satchel, heirloom name cleared if it was the old item) | Equip | OP-013 | Player, any time | `src/sim/loot.ts::equip` |
| in satchel | salvaged | Salvage | OP-014 | Player, item not worn or locked | `src/sim/loot.ts::salvage` |
| unlocked | locked, and back | Lock | OP-017 | Player, any item | `src/sim/loot.ts::toggleLock` |
| worn | heirloom, and back | Heirloom | OP-015 | Player, item worn (node not checked, F-038) | `src/sim/loot.ts::toggleHeirloom` |
| heirloom ilvl n | n + `HW_FX.heirloomIlvl` | Replant with the Heirloom node | OP-027 | Player, while fallen | `src/sim/loot.ts::growHeirloom` |
| worn affix | rerolled | Reroll | OP-016 | Player, item worn, Glimmer covering the cost | `src/sim/loot.ts::reroll` |
| old shape | current shape | Migrations 6→7, 8→9, 15→16 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | none | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |
| any | any | Dev capture tools | none | Dev builds only, through `window.__tide` | `tools/satchel-capture.mjs`, `tools/satchel-dagger-capture.mjs` |

### Achievement
State fields: `meta.ach.earned`, `meta.ach.title`, `meta.ach.worn`; states: locked, earned (terminal), with a title and cosmetics worn or not.

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| locked | earned | A sim event meets its rule | OP-008 | Sim on tick, through the controller | `src/sim/achievements.ts::trackAchievements` |
| locked | earned | A total meets its threshold | OP-008, OP-032; boot | Sim on tick, through the controller; page at load; player through import | `src/sim/achievements.ts::sweepAchievements` |
| title any | an earned title, or none | Wear a title | OP-019 | Player, title earned | `src/sim/achievements.ts::setTitle` |
| worn any | an earned cosmetic, or none | Wear a cosmetic | OP-020 | Player, cosmetic earned and fits the slot | `src/sim/achievements.ts::wearCosmetic` |
| old shape | current shape | Migrations 16→17, 17→18 | none (load) | Page at load | `src/save/migrate.ts::migrations` |
| any | stored value | Load or import | OP-032 | Page at load; player through import | `src/game.ts::loadState` |
| any | none earned | Wipe | OP-033 | Player, two presses | `src/game.ts::GameController.wipe` |
| any | any | Dev capture tools | none | Dev builds only, through `window.__tide` | `tools/decor-capture.mjs`, `tools/tabard-capture.mjs`, `tools/trailer/rig.mjs` |

### Barricade within a run
State fields: `run.barHp`, `run.bulwarkUsed`, `run.freeRallyUsed`; states: full, damaged, rallied (once), regrown by Bulwark (once). Fallen belongs to [user-model.md](user-model.md#lifecycle-state-machine).

| From | To | Trigger | Routes | Who may call | Mechanism |
|------|----|---------|--------|--------------|-----------|
| full or damaged | damaged | An orc hits the wall | OP-007 | Sim on tick | `src/sim/barricade.ts::barricadeHit` |
| damaged | rallied | Wall below the free-rally threshold, rally unused | OP-007 | Sim on tick | `src/sim/barricade.ts::barricadeHit` |
| damaged | regrown | Wall would fall, Bulwark unused | OP-007 | Sim on tick | `src/sim/barricade.ts::barricadeHit` |
| damaged | toward full | Regrowth | OP-007 | Sim on tick | `src/sim/barricade.ts::barricadeRegen` |
| any | healed by the max's rise | A buy or upgrade | OP-009, OP-011, OP-012 | Player, while fallen | `src/sim/state.ts::recompute` |
| any | clamped to the new max | Worn gear changes | OP-007, OP-013, OP-016 | Player; sim on tick (auto-wear) | `src/sim/state.ts::recompute` |
| any | full | Run starts | OP-027 | Player through Replant; sim at boot | `src/sim/heartwood.ts::startRun` |
| any | fresh | New run state | OP-033 | Player, two presses | `src/sim/state.ts::freshRun` |
| absent | `freeRallyUsed` false | Migration 7→8 | none (load) | Page at load | `src/save/migrate.ts::migrations` |

Every row names its caller, so no row breaks INV-6. No route that reaches these writers is missing from the operation inventory.

## Project invariants

| Id | Invariant | Evidence of intent | Operations that must uphold it | Findings |
|----|-----------|--------------------|-------------------------------|----------|
| INV-7 | Starlight, spendable Heartwood, Glimmer and materials never go negative through an intent | `src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade`, `src/sim/loot.ts::reroll`; the comment on `src/sim/heartwood.ts::repairHeartwood` | OP-009, OP-011, OP-012, OP-016 | F-027 (load does not check) |
| INV-8 | The Grove tree, Heartwood tree, camp and path change only between runs (while fallen, or at Replant for the next run's path) | The `fallen` guards in `src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade`, `src/sim/prestige.ts::choosePath`; [GDD](../GDD.md) §10; CLAUDE.md rule 1 | OP-009, OP-011, OP-012, OP-026, OP-027 | none |
| INV-9 | A Grove rank is bought only below the node's max, with its parent ranked and its path chosen; Old Friend's wolf is the intended exception | `src/sim/tree.ts::canBuy`, `src/sim/tree.ts::unlocked`; the `hw_wolf` description in `src/data/heartwood.ts::HW_NODES` | OP-009, OP-027 | F-027 |
| INV-10 | Heartwood ranks and building levels are bought in order, within their cost tables | `src/sim/heartwood.ts::hwCost`, `src/sim/heartwood.ts::hwUnlocked`, `src/sim/camp.ts::campCost` | OP-011, OP-012 | F-027 |
| INV-11 | Heartwood is earned only by clearing a boss wave; a fall, a pull back or a Replant pays none | CLAUDE.md rule 1; [GDD](../GDD.md) §10; `src/sim/prestige.ts::gain` | OP-007, OP-021, OP-024, OP-027 | none |
| INV-12 | Each boss wave is summoned once per run and pays once; one skipped by a checkpoint start is forfeited | `src/sim/boss.ts::canSummonBoss`, `src/sim/boss.ts::bossesReady`; the comment on `src/sim/heartwood.ts::startRun` | OP-007, OP-021, OP-027, OP-032 | none |
| INV-13 | `run.tier` stays within 1 and `meta.tier`; `meta.tier` rises one step at a time, only on a clear at the top tier, never past `TIERS.max` | The clamp in `src/sim/prestige.ts::replant`; the comment in `src/sim/boss.ts::bossStep` (TB-148) | OP-007, OP-027 | F-027 |
| INV-14 | The checkpoint never goes down, except on a wipe | [GDD](../GDD.md) checkpoints; the max in `src/sim/step.ts::step` | OP-007 | none |
| INV-15 | A worn or locked item is never salvaged, by hand or automatically; sets and mythics are never auto-salvaged | `src/sim/loot.ts::salvage`, `src/sim/loot.ts::pickUp` and their comments | OP-007, OP-014 | none |
| INV-16 | The heirloom is a worn item or none | The comments on `src/sim/loot.ts::toggleHeirloom` and `src/sim/loot.ts::equip` | OP-007, OP-013, OP-014, OP-015 | F-038 |
| INV-17 | An achievement is earned at most once and never lost; only an earned title or cosmetic can be worn | `src/sim/achievements.ts::earn`, `src/sim/achievements.ts::setTitle`, `src/sim/achievements.ts::wearCosmetic` | OP-008, OP-019, OP-020, OP-032 | F-022, F-027 |
| INV-18 | Each run falls once, regrows by Bulwark once and gets one free rally | `src/sim/barricade.ts::barricadeHit` and its comment (TB-216a) | OP-007 | none |
| INV-19 | A pull back or Replant counts a prestige, and grows the heirloom, only after the run has been played | Owner statement, 2026-12-03, at the intake checkpoint; [GDD](../GDD.md) §10 | OP-024, OP-027 | F-037 |

Every intent runs synchronously on one thread, so no two calls overlap. A repeated call meets the same guard and is refused, with one exception: Pull back followed by March again is a pair of allowed calls that can repeat with no play between them once the checkpoint is wave 16 or more (F-037, INV-19).

## Gotchas for implementers

- **A champion that cannot spawn counts as gone.** When the orc pool is full, a boss-wave champion with no free slot still counts off the wave's remaining foes, so the wave can clear and pay Heartwood without that fight. The comment on `src/sim/step.ts::spawnOrc` says this is intended.
- **Path ranks stay but stop counting.** Ranks bought in one path's branch stay in `run.levels` after a path change; `src/sim/stats.ts::deriveStats` reads another path's nodes as rank 0.
- **The loot filter acts before the satchel.** A drop below the filter is salvaged inside `src/sim/loot.ts::pickUp`, so it never shows in the satchel, the new-item badge or a loot banner. Its `loot` event still fires, with `kept: false`.
- **Old Friend skips the tree's rules.** `src/sim/heartwood.ts::startRun` ranks the wolf with its parent unranked; code that assumes every ranked node has a ranked parent is wrong.
- **Equip, lock and heirloom work during a run.** Unlike the trees and the camp, the satchel intents have no `fallen` guard, and an equip changes stats mid-run through `src/sim/state.ts::recompute`.
- **The pull-back and Replant guards live in two places.** `src/sim/prestige.ts::canPullBack` and the panel's own `wave >= PRESTIGE.voluntaryWave` test decide the same thing; change both together.

## Accuracy audit

- 2026-12-03, at 73bded3. Each feature's files and symbols were opened and checked against the description: the UI entry points in `src/ui/panel.ts::Panel` and `src/main.ts`, each intent in `src/game.ts::GameController`, the sim modules under `src/sim/`, the save modules under `src/save/`, and `desktop/main.cjs`. Every summary row maps to a subsection and every subsection to a row (43). Writers were searched per state field with grep over `src/`, `desktop/` and `tools/`, tests and fixtures excluded: `levels`, `path`, `tier`, `checkpoint`, `hwLevels`, `camp.levels`, `camp.mats`, `items`, `equipped`, `locked`, `heirloom`, `ach.earned`, `ach.title`, `ach.worn`, `barHp`, `bulwarkUsed`, `freeRallyUsed`. Each write maps to a row, each row's routes exist in the inventory, and each caller matches the guard on its route. Each invariant's evidence was re-read and each breaking path checked by hand; the breaking paths are F-037 (INV-19) and F-038 (INV-16), plus load-time gaps already in F-022 and F-027. Human-voice pass by hand. Findings raised: F-037, F-038.
