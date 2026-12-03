---
command: intake:document-glossary
verified: 7c6b6d4
sources:
  - src/data/strings.ts
  - src/data/skillTree.ts
  - src/data/heartwood.ts
  - src/data/camp.ts
  - src/data/paths.ts
  - src/data/loot.ts
  - src/data/lootTables.ts
  - src/data/bosses.ts
  - src/data/orcs.ts
  - src/data/achievements.ts
  - src/data/balance.ts
  - src/sim/state.ts
  - src/sim/prestige.ts
  - src/sim/boss.ts
  - src/sim/loot.ts
  - src/sim/heartwood.ts
  - src/sim/camp.ts
  - src/sim/gear.ts
  - src/sim/lootRoll.ts
  - src/sim/achievements.ts
  - src/render/quality.ts
related: [architecture/data-model.md, domain/features.md, domain/user-model.md, intake-existing-docs.md, system-description.md]
---
# Glossary

The game's own words, A to Z, with what each one means in this code. Many are fantasy flavour over a plain mechanic (Replant is the prestige reset, Glimmer is the salvage currency), and several words mean different things in different places, so read the Notes before you reuse one.

**Sources of truth (read these if this doc and the code disagree):**
- Player-facing labels: `src/data/strings.ts::STR`
- Saved shapes: `src/sim/state.ts::RunState`, `src/sim/state.ts::MetaState`, `src/data/loot.ts::LootMeta`, `src/sim/achievements.ts::AchMeta`
- Catalogs with code id and display name: `src/data/skillTree.ts::NODES`, `src/data/heartwood.ts::HW_NODES`, `src/data/camp.ts::BUILDINGS`, `src/data/paths.ts::PATHS`, `src/data/lootTables.ts::SETS`, `src/data/lootTables.ts::MYTHICS`, `src/data/bosses.ts::BOSS_ROSTER`, `src/data/achievements.ts::ACHIEVEMENTS`, `src/data/achievements.ts::COSMETICS`
- The verbs: `src/game.ts::GameController`, `src/sim/prestige.ts`, `src/sim/boss.ts`, `src/sim/loot.ts`

> Full enum value lists, save keys and field types live in [data-model.md](../architecture/data-model.md#enumerations). How the terms combine into features, state machines and invariants lives in [features.md](features.md). The run and save lifecycle (fallen, load-failed) lives in [user-model.md](user-model.md). Owner docs that also define game terms (GDD, BALANCE) are inventoried in [intake-existing-docs.md](../intake-existing-docs.md).

## Terms

| Term | Definition | Where in code |
|---|---|---|
| Achievement (deed) | One of 100 one-time goals, each in a group and each with exactly one reward, a title or a cosmetic. Once earned it is never lost. The code says "deed" for the UI rows and the tab id; players see "Achievements". | `src/data/achievements.ts::AchDef`, `src/sim/achievements.ts::trackAchievements`, `src/ui/achievements.ts::deedRow` |
| Achievement group | `progress`, `collection`, `challenge`, `fun` or `secret`. Labels come from `STR.deedGroup`. | `src/data/achievements.ts::AchGroup` |
| Affix | One rolled stat line on an item: an `AFFIXES` id and a value that grows with item level. An item holds at most two arrow-typed affixes, both of one arrow type. An affix that scales a feature the player does not own does not roll. | `src/data/lootTables.ts::AffixDef`, `src/sim/lootRoll.ts::rollAffixes`, `src/sim/lootRoll.ts::ownedAffixes` |
| Aim / strike circle | The pointer position on the field while the player holds it there. The elf fires only while an aim exists, lobbing an arrow that hits every orc inside the circle. A fallen run gets no aim. | `src/game.ts::GameController.setAim`, `src/data/balance.ts::LOB` |
| Arrow enchantments | Per-shot effects the elf's lob can roll: fire (burn), frost (chill), shock (stun), Rebound (a leaping bolt), Moonbow (a homing moon shot) and Starfall (extra arrows rained across the plain). Each is a set of Bow or Armoury nodes. | `src/data/balance.ts::ARROWS`, `src/data/balance.ts::SHOT_FX`, `src/sim/combat.ts::rollFx` |
| Barricade (wall) | The timber wall the elf defends. Its health is `run.barHp` out of `stats.barMax`; it regrows by `barRegen`; orcs that reach it hit it, capped per hit. Losing all of it is the only fail state. "Wall" and "barricade" are the same thing in code and UI. | `src/sim/barricade.ts::barricadeHit`, `src/sim/barricade.ts::barricadeRegen` |
| Base | An item's kind within its slot (4 per slot, 28 in all), named for display. | `src/data/lootTables.ts::BASES` |
| Bladedancer | The skill node with id `champion`: half the vanguard line (rounded down) become blades (`VanType` `'blade'`). Not the same as a boss-wave champion. | `src/data/skillTree.ts::NODES`, `src/sim/vanguard.ts` |
| Blackguard | The skill node with id `elites`, which summons the orc kind `elite`. | `src/data/skillTree.ts::NODES` |
| Boss roster / boss trait | The nine bosses that fill the boss wave's Warboss slot in a fixed rotating order (Warboss, Ogre, Orc, Orc Raider, Ogre Creature, then four late bosses). All fight as `OrcKind` `'boss'`; the four late ones add a trait (`hounds`, `fire`, `drum`, `rage`). | `src/data/bosses.ts::BOSS_ROSTER`, `src/data/bosses.ts::bossFor`, `src/data/bosses.ts::BossTrait` |
| Boss tier (Tide) | The difficulty a run plays at, picked when marching again; tier 1 is the base tide. Each tier above 1 multiplies orc HP, starlight per kill and boss Heartwood. Clearing a boss wave at the highest unlocked tier unlocks the next, up to `TIERS.max`. The UI calls it "the First Tide", "Second Tide" and so on. | `src/data/bosses.ts::TIERS`, `src/sim/boss.ts::bossStep`, `src/data/strings.ts::STR` (`tideName`) |
| Boss wave | A 60 s scripted challenge that unlocks every 25 waves (every 10 past wave 75) and that the player summons when ready. Regular marching pauses while it runs. Clearing every champion in time pays starlight and Heartwood; failing pays nothing and the stragglers march on as ordinary orcs. | `src/data/bosses.ts::BOSS_WAVE`, `src/sim/boss.ts::summonBoss`, `src/sim/boss.ts::bossStep` |
| Branch | One of the seven skill-tree groups: Bow, Companions, Armoury, Grove, Barricade, Vanguard, Spoils. Stored as a display string, not a code id. | `src/data/skillTree.ts::Branch` |
| Building / level | One of four Encampment buildings (Bowyer, Forge, Kitchen, Training Area), each raised to level 3 with Heartwood plus its own material. Buildings have levels; tree nodes have ranks. | `src/data/camp.ts::BUILDINGS`, `src/sim/camp.ts::upgradeBuilding` |
| Champion | An orc marched by a boss wave (`Orc.champ`). The boss wave counts down its champions; a champion drops no material. When the wave ends, any left become ordinary orcs. | `src/sim/state.ts::Orc`, `src/sim/step.ts::spawnOrc`, `src/sim/combat.ts::kill` |
| Checkpoint | The wave the next run starts at: one past the highest multiple of 5 cleared, so reaching wave 6 sets it to 6. It is kept in `meta.checkpoint` and only rises, apart from a wipe. Boss waves skipped by starting there are not owed. | `src/data/balance.ts::checkpointFor`, `src/sim/step.ts::step`, `src/sim/heartwood.ts::startRun` |
| Companions | Helpers that fight on their own, aim or no aim: Grey Wolf, Ranger and Warden (extra archers), Hawk and Treant, all in the Companions branch. Throwing knives, the ballista and Storm Glade are Armoury weapons, not companions. | `src/data/skillTree.ts::NODES`, `src/sim/stats.ts::deriveStats`, `src/data/balance.ts::SOURCES` |
| Cosmetic | An art reward from an achievement (31 ids). Twelve are worn by the elf, one per cosmetic slot; the rest are decor that shows once earned. | `src/data/achievements.ts::COSMETICS`, `src/sim/achievements.ts::wearCosmetic` |
| Cosmetic slot | Where a wearable cosmetic goes: `cloak` (cloak dyes), `bow` (bow woods), `trail` (arrow trails), `ring` (the rune ring around the strike circle). A different list from the item slots. | `src/data/achievements.ts::CosmeticSlot`, `src/data/achievements.ts::COSMETIC_SLOT` |
| Decor | Cosmetics with no cosmetic slot (wall banners, lanterns, skull posts, camp pieces, boss trophies, path banners, fox tabards). They show once earned and are never picked. | `src/data/achievements.ts::COSMETICS`, `src/data/achievements.ts::COSMETIC_SLOT` |
| Deep Roots (`bulwark`) | The Barricade node with id `bulwark`. Once per run, a wall at 0 health regrows to half instead of falling (`run.bulwarkUsed`). Comments and `Stats` say "Bulwark"; players see "Deep Roots". | `src/data/skillTree.ts::NODES`, `src/sim/barricade.ts::barricadeHit` |
| Early Dawn | Heartwood node `hw_dawn`: each rank starts a run 2 waves further on. The start wave is the larger of this and the checkpoint. | `src/data/heartwood.ts::HW_NODES`, `src/sim/heartwood.ts::startRun` |
| Elf | The lone archer the player controls by aiming. Her shot is a lob on a draw cadence (1.25 s before Quick Draw). | `src/data/balance.ts::PLAYER`, `src/data/balance.ts::LOB`, `src/sim/combat.ts::lob` |
| Encampment (Camp) | Permanent buildings bought between runs with Heartwood and materials, kept in `meta.camp`. The UI tab says "Camp". | `src/sim/state.ts::CampMeta`, `src/sim/camp.ts::canUpgrade` |
| Escort | Extra orcs a boss wave gains from each boss tier on. | `src/data/bosses.ts::TIER_ESCORT`, `src/data/bosses.ts::bossScript` |
| Fallen | The run state after the wall falls or the player pulls back (`run.fallen`). The field freezes; the trees, camp and path can then be changed, and Replant starts the next run. | `src/sim/state.ts::RunState`, `src/sim/barricade.ts::barricadeHit`, [user-model.md](user-model.md#fallen) |
| Fox tabards | The `shield_fox` decor: once earned, every spearman is drawn with the fox roundel. | `src/data/achievements.ts::COSMETICS`, `src/render/vanPaint.ts::vanPaint` |
| Free rally | Rootwarden's 6-piece bonus: once per run, when the wall drops below 25%, every fallen line vanguard returns at once (`run.freeRallyUsed`). The satchel text and BALANCE describe a 10 s window instead (F-040). | `src/sim/barricade.ts::barricadeHit`, `src/data/lootTables.ts::SET_FX` |
| Fury / Swarm | The two nodes each orc kind has in the Grove branch: Fury raises that kind's health and starlight, Swarm makes it spawn more often. Grunts use War Drums (fury) and Call the Horde (swarm). | `src/sim/stats.ts::FOE_NODES`, `src/data/orcs.ts::FOE_FX` |
| Glimmer | The loot currency in `meta.loot.glimmer`, earned only by salvaging items and spent on rerolls. Kept across runs. | `src/data/loot.ts::LootMeta`, `src/sim/loot.ts::salvageGlimmer`, `src/sim/loot.ts::rerollCost` |
| Grove skill tree | The starlight-bought tree of 132 nodes in seven branches, saved as `run.levels`. It is bought only while the run is fallen, and its ranks and banked starlight carry through Replant. The tab id is `grove`, labelled "The Grove". | `src/data/skillTree.ts::NODES`, `src/sim/tree.ts::canBuy`, `src/sim/prestige.ts::replant` |
| Heartwood | The permanent currency in `meta.heartwood` (all ever earned). Only a cleared boss wave pays it; a fall, a pull back and a Replant pay none. Spendable Heartwood is earned minus what the Heartwood tree and the buildings cost, computed, not stored. | `src/data/bosses.ts::bossHw`, `src/sim/heartwood.ts::hwAvailable`, `src/sim/prestige.ts::gain` |
| Heartwood tree | The prestige tree of 11 nodes (`hw_*`) bought with Heartwood between runs and never reset. Some nodes need ranks in others first. The UI shows it on the tab labelled "Replant". | `src/data/heartwood.ts::HW_NODES`, `src/sim/heartwood.ts::canBuyHw` |
| Heirloom (item) | The one worn item named in `meta.loot.heirloom`. While the Heirloom node is owned, each Replant adds 5 item levels to it, past the cap. The satchel cap never salvages it, and salvaging it by hand clears the name. | `src/data/loot.ts::LootMeta`, `src/sim/loot.ts::toggleHeirloom`, `src/sim/loot.ts::growHeirloom` |
| Heirloom (node) | Heartwood node `hw_heirloom`, which unlocks naming a heirloom and its growth. The satchel hides the button without it; the sim does not check (F-038). | `src/data/heartwood.ts::HW_NODES`, `src/sim/prestige.ts::replant` |
| Item | One piece of gear: uid, base, slot, rarity, item level, affixes, and a set or mythic id when it has one. Items live in `meta.loot.items` and outlast runs. | `src/data/loot.ts::Item`, `src/sim/lootRoll.ts::rollDrop` |
| Item Find | A stat that raises the chance a non-boss kill drops an item. From Far Sight, Sharp Eyes, the Forge, gear and the Starfall Cloak. | `src/sim/lootRoll.ts::dropChance`, `src/sim/gear.ts::lootMods` |
| Item level (ilvl) | An item's power level: the wave it dropped at, capped at 20 plus 10 per prestige. Affix values scale with it. | `src/sim/lootRoll.ts::itemLevel`, `src/data/lootTables.ts::affixScale` |
| Kinship (`kin`) | The Companions node with id `bond`, which feeds the `kin` stat. In code `kin` multiplies the damage of every companion (wolf, archers, hawk, treant), the Armoury weapons (knives, ballista, storm) and the vanguard. | `src/data/skillTree.ts::NODES`, `src/sim/stats.ts::deriveStats`, `src/sim/step.ts::step` |
| Line slot | One place in the standing vanguard line (`Vanguard.line`). A line vanguard that falls returns after a timer; Standing Orders spearmen are off the line and do not return. | `src/sim/state.ts::Vanguard`, `src/sim/vanguard.ts::placeVanguard` |
| Lob | The elf's arcing shot (`ProjectileKind` `'lob'`): it flies to the aim point and strikes every orc in its circle. | `src/sim/combat.ts::lob`, `src/data/balance.ts::LOB` |
| Lock | An item flag (`Item.locked`) that keeps the item from being salvaged by hand or automatically. | `src/sim/loot.ts::toggleLock`, `src/sim/loot.ts::salvage` |
| Loot filter / auto-salvage | The minimum rarity the player keeps (`lootFilter.minRarity`, UI label "Keep"). A drop below it is turned into Glimmer on pickup, unless it is a set piece or a mythic. | `src/data/loot.ts::LootFilter`, `src/sim/loot.ts::pickUp`, `src/sim/loot.ts::setFilter` |
| Loot tier | A per-orc-kind number (grunt 1 to boss 5) that raises drop chance and shifts rarity weights. Unrelated to boss tier. | `src/sim/lootRoll.ts::LOOT_TIER`, `src/sim/lootRoll.ts::rarityWeights` |
| Luck | A stat that shifts rarity weights toward rarer items. From Fortune's Favour and gear. | `src/sim/lootRoll.ts::rarityWeights`, `src/sim/gear.ts::lootMods` |
| March again | The button that leaves the between-runs screens for the field (`STR.campGo`). On the Replant tab the same button reads "Replant". | `src/data/strings.ts::STR`, `src/ui/panel.ts::Panel` |
| Materials | Sinew, Orc Iron, Game Meat and Straw & Hide (`MatId` `sinew`, `iron`, `meat`, `hide`). A grunt, runner or brute kill has a 5% chance to drop one, banked at once in `meta.camp.mats`. Each building spends its own. | `src/data/camp.ts::MAT_NAMES`, `src/data/camp.ts::MAT_DROP`, `src/sim/combat.ts::dropMat` |
| Mini-wave | One timed step of a boss wave's script: at `at` seconds, one orc of a kind per row listed. | `src/data/bosses.ts::MiniWave`, `src/data/bosses.ts::BOSS_SCRIPT` |
| Moon shot | A lob rolled as Moonbow: the strike circle settles onto the nearest orc and hits harder. | `src/data/skillTree.ts::NODES` (`moon`), `src/data/balance.ts::SHOT_FX` |
| Muster | The Vanguard root node. Once bought, a line of `VANGUARD.baseCap` spearmen (more with Close Ranks) stands at the wall for free, and each fallen one returns after its respawn time. | `src/data/skillTree.ts::NODES`, `src/sim/vanguard.ts`, `src/data/balance.ts::VANGUARD` |
| Mythic | The top rarity. A mythic item carries one of 11 named powers (`Item.mythic`) that switch on a `Stats` field; boss pity guarantees one after 25 bosses. A mythic is never auto-salvaged. | `src/data/lootTables.ts::MYTHICS`, `src/data/lootTables.ts::MYTHIC_FX`, `src/data/strings.ts::STR` (`mythicPower`) |
| Node / rank | A skill-tree or Heartwood entry and the number of times it has been bought, up to its max. Ranks are saved in `run.levels` (Grove) and `meta.hwLevels` (Heartwood). | `src/data/skillTree.ts::SkillNode`, `src/sim/tree.ts::rankOf`, `src/sim/heartwood.ts::hwRank` |
| Orc kinds | Grunt, runner, brute, elite, berserker, wolf rider, shaman, war drummer and boss. Grunts march from wave 1; other kinds join on their own from a set wave, or more often once summoned by their Grove node. | `src/data/orcs.ts::ORC_TYPES`, `src/data/orcs.ts::OrcKind` |
| Path (specialisation path) | One of Serpent, Fox or Magpie, chosen while fallen for the next run (`run.path`), or none. It opens its own skill branch and lets its set and mythic drop. | `src/data/paths.ts::PATHS`, `src/sim/prestige.ts::choosePath` |
| Path branch | Skill nodes with a `path` field. They can be bought and count in `Stats` only while that path is the run's path; ranks bought under another path stay saved but inert. | `src/data/skillTree.ts::SkillNode`, `src/sim/tree.ts::pathLocked`, `src/sim/stats.ts::deriveStats` |
| Pity | Two boss-kill counters in `meta.loot.pity`. The legendary one raises a boss's legendary weight 10% per boss since the last legendary; the mythic one forces a mythic on the 25th boss without one. | `src/data/loot.ts::LootMeta`, `src/sim/lootRoll.ts::rollDrop`, `src/data/lootTables.ts::DROP` |
| Prestige (count) | `meta.prestiges`, the number of Replants. It raises the item-level cap and, at 3 and 8, ends common and rare drops. | `src/sim/prestige.ts::replant`, `src/sim/lootRoll.ts::rarityWeights` |
| Product name | The game is "Let's Hunt Some Orc!" (`STR.title`), while storage keys, the run-log file name and the export's `game` field still say `tide-of-orcs`. The keys are listed in [data-model.md](../architecture/data-model.md#storage-keys). | `src/data/strings.ts::STR`, `src/save/storage.ts::SAVE_KEY` |
| Pull back | Ending a standing run by choice from wave 12 (`pullBack`): it marks the run fallen as a fall would, pays no Heartwood, and the fallen overlay reads "You leave the wall standing". The button (`btn-pullback`) reads "Replant". | `src/sim/prestige.ts::pullBack`, `src/sim/prestige.ts::canPullBack`, `src/ui/panel.ts::Panel` |
| Quality tier | The render tier, `phone` or `desktop`, picked from the pointer and device, plus the player's preference `auto`, `high` or `low`. Unrelated to boss tier. | `src/render/quality.ts::Tier`, `src/render/quality.ts::pickTier`, `src/render/quality.ts::QualityPref` |
| Rally | Word left from an older design. Today it names only the `vanguardRallied` event (a line slot filled) and Rootwarden's free rally. There is no starlight rally to buy (F-039). | `src/sim/vanguard.ts`, `src/sim/events.ts::SimEvent` |
| Rarity | `common`, `rare`, `epic`, `legendary`, `mythic`, lowest first. Labels come from `STR.rarityName`. | `src/data/loot.ts::Rarity`, `src/data/loot.ts::RARITIES` |
| Replant | The prestige action. From a fallen run, or a standing one at wave 12 or later, it starts a fresh run: tree ranks, banked starlight and the chosen path carry over, the prestige count rises, the heirloom grows, and the boss tier is picked. It pays no Heartwood. | `src/sim/prestige.ts::replant`, `src/sim/prestige.ts::canReplant` |
| Reroll | Spending Glimmer to replace one affix of an item with a different one. The cost doubles with each reroll on that item; Glimmerwork and the Forge cut it. A mythic's power is not an affix and stays. | `src/sim/loot.ts::reroll`, `src/sim/loot.ts::rerollCost`, `src/data/lootTables.ts::REROLL` |
| Run | One attempt from a start wave until the wall falls or the player pulls back, saved as `run`. Replant replaces it with a fresh one. | `src/sim/state.ts::RunState`, `src/sim/state.ts::freshRun` |
| Salvage | Destroying an item for Glimmer by rarity (1, 2, 4, 8, 16), changed by Scavenger and Glimmerwork. Worn and locked items cannot be salvaged; salvaging the heirloom clears it. | `src/sim/loot.ts::salvage`, `src/sim/loot.ts::salvageGlimmer` |
| Satchel / satchel cap | The bag of items not worn. The cap (40, or 80 with Deep Satchel) counts spare items only; past it, the weakest spare item that is not locked, heirloom, set or mythic is salvaged. | `src/data/lootTables.ts::SATCHEL`, `src/sim/loot.ts::pickUp` |
| Sealed | How a secret achievement shows until earned: "Sealed", with its name and rule hidden. | `src/ui/achievements.ts::deedRow` |
| Set / set bonus | Ten named sets (seven open, three path sets). A legendary drop has a 50% chance to be a set piece, never in the dagger slot. Wearing 2, 4 and 6 pieces turns on three bonus lines. | `src/data/lootTables.ts::SETS`, `src/data/lootTables.ts::SET_CHANCE`, `src/sim/gear.ts::applyGear` |
| Set Resonance | Spoils node `resonance`: every worn set counts one piece higher (`stats.setBoost`). | `src/sim/gear.ts::gearTotals`, `src/data/lootTables.ts::SPOILS_FX` |
| Slot | The seven item slots (`bow`, `quiver`, `bracer`, `cloak`, `boots`, `charm`, `dagger`), one worn item each. A different list from cosmetic slots and from vanguard line slots. | `src/data/loot.ts::Slot`, `src/data/loot.ts::SLOTS` |
| Spoils | The skill branch of loot nodes (Hunter's Eye, Scavenger, Trophy, Sharp Eyes, Boss Hoard, Set Resonance, Mythic Echo). | `src/data/skillTree.ts::NODES`, `src/data/lootTables.ts::SPOILS_FX` |
| Standing Orders | Heartwood node `hw_orders`: each rank places one free spearman at the start of a run and on load, off the line, so it does not return when it falls. | `src/sim/heartwood.ts::placeStandingOrders`, `src/sim/vanguard.ts::placeVanguard` |
| Starfall | Three things: the Bow node `starfall` (a lob that rolls it rains extra arrows across the plain), the projectile kind `'star'`, and the mythic Starfall Cloak (half your arrows fall as stars). | `src/data/skillTree.ts::NODES`, `src/sim/combat.ts::starfall`, `src/data/lootTables.ts::MYTHICS` |
| Starlight | The run currency in `run.starlight`: earned per kill and per boss-wave clear, spent on Grove tree ranks. Unspent starlight carries through Replant. `run.earned` totals what this run earned. | `src/sim/combat.ts::kill`, `src/data/balance.ts::waveLoot`, `src/sim/tree.ts::buy` |
| Starlight shard | Magpie's Hoard 4-piece bonus: a kill may add a bonus shard of starlight. | `src/sim/combat.ts::kill`, `src/data/paths.ts::PATH_FX` |
| Title | An achievement reward the player can wear on the HUD tag (`meta.ach.title`), one at a time, or none. | `src/sim/achievements.ts::setTitle`, `src/ui/achievements.ts::wornTitle` |
| Vanguard | The melee units at the wall: spearmen (`'spear'`) and blades (`'blade'`). They are not saved; a load rebuilds the line. The HUD shows `VANGUARD n / cap`. | `src/sim/state.ts::Vanguard`, `src/data/balance.ts::VanType`, `src/sim/vanguard.ts::vanguardStep` |
| Warboss | The first roster boss and the name of the boss slot in every boss wave. The Heartwood node "Warboss Tithe" (`hw_tithe`) makes bosses drop 2 items; "Warlords" (`hw_boss`) raises the boss clear bonus. | `src/data/bosses.ts::BOSS_ROSTER`, `src/data/heartwood.ts::HW_NODES` |
| Wave | The run's difficulty step (`run.wave`): it advances every 24 s of `run.waveT`, and orc HP, starlight per kill, spawn rate and speed scale with it. | `src/data/balance.ts::WAVE_LEN`, `src/sim/step.ts::step`, `src/data/balance.ts::waveHP` |
| Worn | Equipped. "Worn" is used for items (`meta.loot.equipped`), the worn title and worn cosmetics (`meta.ach.worn`). | `src/data/loot.ts::LootMeta`, `src/sim/achievements.ts::AchMeta` |

## Notes for implementers

**One word, several meanings.** Check which one a line of code means before reusing the word.

| Word | Meanings |
|---|---|
| tier | Boss tier, shown as "Tide" (`run.tier`, `meta.tier`); loot tier per orc kind (`src/sim/lootRoll.ts::LOOT_TIER`); the wall's look tier at Seasoned Timber ranks 3, 6 and 10 (`src/data/balance.ts::WALL_TIER_RANKS`); render quality `Tier` (`src/render/quality.ts::Tier`); set-bonus tiers, 2, 4 and 6 pieces (`src/sim/gear.ts::setTiers`) |
| Grove | The skill tree tab "The Grove" (tab id `grove`); the skill-tree `Branch` `'Grove'`, which holds the root and the orc-summoning nodes; flavour in "Replant the grove" |
| Heartwood | The currency; the prestige tree; the mythic Heartwood Splinter; the cosmetic Heartwood bow (`bow_heartwood`) |
| Heirloom | The named item (`meta.loot.heirloom`) and the Heartwood node `hw_heirloom` |
| Starfall | The Bow node, the `'star'` projectile, the mythic Starfall Cloak |
| slot | Item `Slot`; `CosmeticSlot` (`bow` and `cloak` exist in both lists); a vanguard line slot |
| path | The specialisation path (`PathId`); a path branch node (`SkillNode.path`) |
| champion | A boss-wave orc (`Orc.champ`); the skill node id `champion` (Bladedancer) |
| drum | The orc kind `drummer` (War Drummers node `drummers`); the grunt fury node War Drums (`drums`); the late boss trait `'drum'` |
| Warden | The third archer, Companions node `warden`; the title the First Blood achievement grants (`first_blood`) |
| Replant | The prestige action; the label on the pull-back button; the label on the `prestige` tab, which holds the Heartwood tree and the path pick |

**Code id against display name.** The save keys are the code ids; display text comes from the catalog's `name` or from `STR`.

| Code id | Players see |
|---|---|
| node `root` | Waking |
| node `bulwark` (and `stats.bulwark`, `run.bulwarkUsed`) | Deep Roots |
| node `bond` (stat `kin`) | Kinship |
| node `elites` | Blackguard (it summons orc kind `elite`) |
| node `champion` | Bladedancer |
| node `horde`, `drums` | Call the Horde, War Drums |
| tab `grove`, `prestige`, `deeds` | The Grove, Replant, Achievements (`src/ui/tabTitle.ts::tabTitle`) |
| button `btn-pullback` | Replant |
| `MatId` `iron`, `meat`, `hide` | Orc Iron, Game Meat, Straw & Hide |
| `BuildingId` `training` | Training Area |
| `PathId` `serpent`, `fox`, `magpie` | Path of the Serpent, Path of the Fox, Path of the Magpie (short: Serpent, Fox, Magpie) |
| `run.tier` n | "First Tide", "Second Tide", … (`STR.tideName`) |

**Level and rank.** Grove and Heartwood nodes have ranks; buildings have levels; items have an item level. The tree shows "rank l / m" and the camp cards show "level l / m" (`STR.rank`, `STR.campLevel`).

**Rally is a leftover.** The project CLAUDE.md still describes rallying vanguard with starlight; the code has the free Muster line instead (F-039). Rootwarden's free rally returns the line at once, not for 10 s as its text says (F-040).

**Unused label.** `STR.replantGainK` ("Heartwood on replant") is defined but nothing reads it; Replant pays no Heartwood.

## Accuracy audit

- 2026-12-03, at 7c6b6d4. Each term was checked against the symbol in its "Where in code" cell: the catalog entries (`NODES`, `HW_NODES`, `BUILDINGS`, `PATHS`, `SETS`, `MYTHICS`, `BOSS_ROSTER`, `COSMETICS`, `COSMETIC_SLOT`), the type unions (`Slot`, `Rarity`, `PathId`, `BuildingId`, `MatId`, `AchGroup`, `CosmeticSlot`, `Tier`), and the operations (`replant`, `pullBack`, `canPullBack`, `choosePath`, `summonBoss`, `bossStep`, `barricadeHit`, `startRun`, `placeStandingOrders`, `pickUp`, `salvage`, `reroll`, `rollDrop`, `rarityWeights`, `kill`, `dropMat`, `canBuy`, `deriveStats`, `setTitle`, `deedRow`). Display labels were checked against `STR` and their use in `src/ui/panel.ts::Panel` and `src/ui/tabTitle.ts::tabTitle`. Two possible drifts were checked: the CLAUDE.md starlight rally holds (F-039); `STR.replantGainK` contradicting the zero Replant payout does not, because nothing renders that string (kept as a note, no finding). Checking "free rally" found the Rootwarden text drift (F-040). Findings raised: F-039, F-040.
