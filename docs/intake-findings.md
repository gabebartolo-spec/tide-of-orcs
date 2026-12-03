# Intake Findings

Issues found while running intake on 2026-12-03, at intake/2026-12-03 b1ba0f8. Found by reading code to
document and test it, not by a dedicated audit, so the list is a starting backlog. Findings are suspected
until triaged.

**Status values:** `open` (default), `ticketed: <ref>`, `accepted-risk`, `fixed`, `invalid`.

## Summary

| ID | Finding | Severity | Area | Status | Surfaced by |
|----|---------|----------|------|--------|-------------|
| F-001 | ARCHITECTURE and AGENT-TEAM give an old save schema version and fixture range | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-002 | ARCHITECTURE gives the vanguard pool capacity as 8; the code uses 12 | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-003 | ARCHITECTURE and SKILL-TREE give an old `deriveStats` signature | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-004 | ARCHITECTURE says the determinism test runs 10,000 ticks; it runs 3,000 | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-005 | ARCHITECTURE lists a `test/` folder that does not exist | Low | docs | fixed | intake:existing-docs |
| F-006 | SKILL-TREE §Derived Stats formulas are out of date | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-007 | SKILL-TREE says it mirrors the node data exactly, but the timber effect text differs | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-008 | BALANCE gives the wrong knife damage formula (Nimble Wrist does not raise damage) | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-009 | GDD says orcs swing once per second and the wall takes 10× a hit | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-010 | GDD orc table: wolf rider HP and shaman spawn interval differ from the code | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-011 | GDD says the Heartwood tree has five nodes; it has 11 | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-012 | GDD lists four Grove page tabs; the page has six | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-013 | ART-STYLE palette table has a wrong hex and two tokens the code lacks | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-014 | QA-CHECKLIST D2 says runners, brutes and Blackguard spawn only after their summon node | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-015 | BACKLOG TB-193h cites `meshy_output/rectify_sigils.py`, which was never committed | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-016 | QA-CHECKLIST D3 expects the boss button at wave 10; boss waves unlock every 25 | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-017 | The encampment plan gives a 160-particle camp life pool and names constants the code no longer has | Low | docs | ticketed: TB-283 | intake:existing-docs |
| F-018 | The `Save` type comment says the v1 save had the current shape | Low | code comments | ticketed: TB-284 | intake:document-codebase |
| F-019 | Orc and SimState comments name fields that don't exist (Kiln burn timer, Last Knife mark, Starfall state) | Low | code comments | ticketed: TB-284 | intake:document-codebase |
| F-020 | Comments claim a passive bonus from total Heartwood; no stat reads it | Low | code comments | ticketed: TB-284 | intake:document-codebase |
| F-021 | The `fireballCast` event comment says fireballs are render and audio only; they deal damage | Low | code comments | ticketed: TB-284 | intake:document-codebase |
| F-022 | Five comments misstate a return value or effect (spawnOrc, earn, setTitle, LootFilter, Ceremony.burning) | Low | code comments | ticketed: TB-284 | intake:document-codebase |
| F-023 | Literal numbers in sim code, against CLAUDE.md rule 3 | Low | code | ticketed: TB-285 | intake:document-codebase |
| F-024 | `src/data/pathArt.ts` is imported only by its test, so `public/sigils/` is never loaded; its header and ARCHITECTURE §UI say the sigil images are drawn | Low | code | ticketed: TB-285 | intake:document-file-tree |
| F-025 | `src/ui/wood/sprout.svg` is referenced nowhere | Low | code | ticketed: TB-285 | intake:document-file-tree |
| F-026 | A save with a partial nested object loads, then throws outside the load guard, so the game no longer boots | Medium | save | fixed (TB-286) | intake:document-data-model |
| F-027 | Load checks no saved value against its data table (ranks, path, tier, building level, uids, equipped slots, achievement ids) | Low | save | fixed (TB-286) | intake:document-data-model |
| F-028 | Three save-type comments misstate their fields (`RunState.thunder`, the Stats set-bonus group, the `data/loot.ts` header) | Low | code comments | ticketed: TB-284 | intake:document-data-model |
| F-029 | Committed Meshy task records hold signed asset links, most valid until 2126 | Low | secrets | ticketed: TB-288 | intake:document-integrations |
| F-030 | The desktop shell hands any `window.open` URL to the OS with no allowlist | Low | desktop | ticketed: TB-288 | intake:document-integrations |
| F-031 | `steamName` is used only by its test; no Steam integration calls it | Low | code | ticketed: TB-285 | intake:document-integrations |
| F-032 | The itch release workflow installs butler `LATEST`, unpinned and unchecked | Low | build | ticketed: TB-288 | intake:document-integrations |
| F-033 | CLAUDE.md and ARCHITECTURE say GameController is the only caller into `sim/`; `ui/` and `render/` call pure sim helpers directly | Low | docs | ticketed: TB-283 | intake:document-api |
| F-034 | `GameController.castFireball` and `canPullBack` have no caller; `canReplant` is called only by its test | Low | code | ticketed: TB-285 | intake:document-api |
| F-035 | After a failed load nothing tells the player that saves are blocked; `saveLoadFailed` is read only by tests | Low | save | fixed (TB-286) | intake:document-user-model |
| F-036 | Wipe leaves the old game's run telemetry, loot log and loot start time, so the fresh game's log continues the old one | Low | save | fixed (TB-286) | intake:document-user-model |
| F-037 | Once the checkpoint reaches wave 16, Pull back and March again loop with no play, and each loop counts a prestige and grows the heirloom | Medium | prestige | ticketed: TB-287 | intake:document-features |
| F-038 | `toggleHeirloom` (OP-015) names a heirloom without the Heirloom Heartwood node; only the satchel hides the button | Low | satchel | ticketed: TB-287 | intake:document-features |
| F-039 | CLAUDE.md says the elf "rallies melee vanguard with starlight"; the vanguard line is free and respawns once Muster is bought | Low | docs | ticketed: TB-283 | intake:document-glossary |
| F-040 | Rootwarden's 6-piece text (satchel and BALANCE) promises free rallies for 10 s; the code returns the fallen line once, at once | Low | sets | ticketed: TB-283 | intake:document-glossary |
| F-041 | Item strings from an imported save reach `innerHTML` unescaped, so a crafted save string runs its own script in the game page | Medium | save | ticketed: TB-288 | intake:document-security |
| F-042 | Two UI strings never reach the screen: `STR.fallenBtn` has no reader and `STR.campTitle` is always overwritten | Low | ui strings | ticketed: TB-285 | intake:document-user-flow |
| F-043 | A pulled-back run shows the "wall fell" title after a reload or import, because the save does not keep the pull-back flag | Low | ui | fixed (TB-286) | intake:document-user-flow |
| F-044 | Shipped builds keep writing the run and loot logs, and every save rewrites up to 5000 loot records, though only dev builds can export them | Low | telemetry | ticketed: TB-285 | intake:document-analytics |
| F-045 | Replant's tier clamp lets a non-numeric tier through, so `run.tier` becomes NaN and saves as null | Low | prestige | fixed (TB-286) | intake:testing-authorization |
| F-046 | The desktop `app://` handler throws on a malformed percent-encoded path instead of answering it | Low | desktop | ticketed: TB-288 | intake:testing-owasp |
| F-047 | Neither target sets a Content-Security-Policy, and the desktop shell sets no permission handler | Low | config | ticketed: TB-288 | intake:testing-owasp |
| F-048 | Import reports "Save imported" and swaps the game when storage refused to write the imported save | Low | save | fixed (TB-286) | intake:testing-owasp |
| F-049 | Dev dependency advisory: cross-spawn 7.0.6 (critical upstream), reached only by lint and build tools | Low | dependencies | ticketed: TB-289 | intake:testing-owasp |
| F-050 | Dev dependency advisory: tar 7.5.22 (high upstream), reached only by electron-builder at build time | Low | dependencies | ticketed: TB-289 | intake:testing-owasp |
| F-051 | Dev dependency advisory: minimatch 3.x/5.x/9.x/10.x (moderate upstream), reached only by lint and build tools | Low | dependencies | ticketed: TB-289 | intake:testing-owasp |
| F-052 | `buyHw` and `upgradeBuilding` throw a TypeError on an id outside their tables instead of refusing it | Low | sim | fixed (TB-286) | intake:testing-owasp |

## Open questions

| # | Command | Question | Draft decision |
|---|---------|----------|----------------|
| 1 | intake:document-api | The project has no router, so the operation inventory in `docs/architecture/api-reference.md` (34 rows) is hand-built from `desktop/main.cjs` and `src/game.ts::GameController`, with no listing command to check it against. Is any other entry point meant to count as an operation (for example the dev-only `window.__tide` handle, or the `main.ts` DOM handlers that call the intents)? | Owner confirmed on 2026-12-03: the Electron handlers plus every public GameController method and one row for the direct `settings` writes; `window.__tide` stays a Gotcha, not a row |
| 2 | intake:document-authorization | The satchel, Deeds title and cosmetic intents (OP-013 to OP-020) have no run-state check, so `GameController` accepts them on a standing or boss-wave run. The UI offers them only on the Grove page, which opens only while the run has fallen (`src/ui/panel.ts::Panel`, `setMode('camp')`; its comment says "the tree and satchel are spent between runs"). In production nothing else calls the controller, so no player can use them mid-run today. The 2026-12-03 ruling covers the fallen state only. Is mid-run use meant to be allowed (INV-5)? | Owner answered on 2026-12-03: allowed by design; the intents stay unguarded because the UI is their only production caller. No finding |
| 3 | intake:testing-owasp | Does itch.io's HTML5 game host give each game its own storage origin, or do several games share one origin (and so one `localStorage`)? If shared, another game on the same origin could write this game's save key, which the boot path loads unchecked into the same markup sinks as Import (F-041). The repo can't show which. | Rate what the repo shows: F-041 stays Medium. Ask the owner, or check itch.io's hosting documentation, before release; raise F-041 if the origin is shared. |

## Findings

### F-001 Old save schema version and fixture range in two docs
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/save/schema.ts::CURRENT_VERSION`
- **What:** `docs/ARCHITECTURE.md` §Repo layout says "SaveV17 type (the current shape), CURRENT_VERSION = 17" and "fixtures/v1–v16.ts", and §Save says "fixture files v1–v16". `docs/AGENT-TEAM.md` says "Save fixtures live in `src/save/fixtures/` (v1–v15; current schema v16)". The code has `CURRENT_VERSION = 18`, the `SaveV18` type, and fixtures `v1.ts` to `v17.ts` in `src/save/fixtures/`. ARCHITECTURE §Save and §Testing already say v18 and v17.
- **Impact:** A session that trusts the layout or AGENT-TEAM may write a migration or a fixture against the wrong version.
- **Recommendation:** Change both docs to schema v18 and fixtures v1–v17.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n CURRENT_VERSION src/save/schema.ts && ls src/save/fixtures`

### F-002 Vanguard pool capacity given as 8
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/state.ts::createState`
- **What:** `docs/ARCHITECTURE.md` §SimState says the pools have "capacities 160 / 600 / 8". `createState` sizes the vanguard pool with `VANGUARD.poolCap`, which is 12 in `src/data/balance.ts::VANGUARD` (TB-219). BALANCE §Heartwood tree already says 12.
- **Impact:** A reader sizing the vanguard line from ARCHITECTURE gets the wrong limit.
- **Recommendation:** Change "8" to `VANGUARD.poolCap` (12).
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n poolCap src/data/balance.ts src/sim/state.ts`

### F-003 Old `deriveStats` signature
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/stats.ts::deriveStats`
- **What:** `docs/ARCHITECTURE.md` §Repo layout says "Stats, deriveStats(levels, heartwood, hwLevels)". `docs/SKILL-TREE.md` §Derived Stats says "deriveStats(levels, hwLevels) in src/sim/stats.ts". The function takes `(lv, hw, camp, path)`: tree levels, Heartwood levels, camp levels and the chosen path.
- **Impact:** A caller written from either doc leaves out the camp and the path, so their bonuses are missing from Stats.
- **Recommendation:** Change both docs to `deriveStats(levels, hwLevels, campLevels, path)`.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "export function deriveStats" src/sim/stats.ts`

### F-004 Determinism test length given as 10,000 ticks
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/sim.test.ts::run`
- **What:** `docs/ARCHITECTURE.md` §Testing says "two sims with same seed and scripted inputs produce identical `starlight` and `kills` after 10,000 ticks". The test "is deterministic for the same seed" calls `run(3, 60)`, which steps 60 s at `STEP` = 1/50 s: 3,000 ticks.
- **Impact:** The doc overstates how long determinism is checked for.
- **Recommendation:** Change the doc to 3,000 ticks (60 sim seconds), or make the test run 10,000 ticks.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "deterministic for the same seed" -A2 src/sim/sim.test.ts`

### F-005 A `test/` folder that does not exist
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** fixed
- **Location:** `vite.config.ts` (key `test.include`)
- **What:** `docs/ARCHITECTURE.md` §Repo layout lists "test/  cross-module tests (empty); unit tests sit beside code". The repo has no `test/` folder. `vite.config.ts` still includes `test/**/*.test.ts`, which matches nothing.
- **Impact:** A reader looks for a folder that is not there.
- **Recommendation:** Drop the line or say the folder is created when the first cross-module test lands.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `ls test`

### F-006 SKILL-TREE §Derived Stats formulas out of date
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/stats.ts::deriveStats`
- **What:** The `Stats` sketch in `docs/SKILL-TREE.md` disagrees with the code in nine places. BALANCE `## Current` matches the code on each of them.

  | Stat | SKILL-TREE says | Code |
  |------|-----------------|------|
  | radius | `40 × 1.2^wide` | `LOB.radius` 20 |
  | barMax | `400 × …` | `BARRICADE.baseHp` 150 |
  | barRegen | `0.01 × repair` | `regenPerRank` 0.02 |
  | kin | `1.2^bond` | `NODE_FX.kinship` 1.4 |
  | wolf | `6 × 1.4^fangs × kin` | `SOURCES.wolf.base` 4 |
  | ballista | `40 × 1.5^bolt × kin` | `NODE_FX.boltDmg` 1.7 |
  | starArrows | `8 + 2 × starcount` | `ARROWS.starfall.arrows` 12 + `starArrowsPerRank` 4 |
  | starP | `0.1 + 0.05 × starchance` | + `starChancePerRank` 0.1 |
  | foes loot | `1.4^fury` | also × `FOE_FX.summonLoot` 2.5 once summoned |
- **Impact:** A session that reads SKILL-TREE for a formula gets numbers from before P-184, TB-154, TB-132 and TB-157.
- **Recommendation:** Update the sketch from `deriveStats`, or replace the numbers with the constant names and point to BALANCE `## Current`.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `sed -n 87,160p src/sim/stats.ts`

### F-007 Timber effect text differs from the node data
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/skillTree.ts::NODES`
- **What:** `docs/SKILL-TREE.md` says the table is "Mirrored exactly by `src/data/skillTree.ts`". Its `timber` effect reads "Barricade +25% health per rank. The wall's look upgrades at ranks 3, 6, 10.", while the node's `desc` is "Barricade +25% health per rank." The extra fact is true (`src/data/balance.ts::WALL_TIER_RANKS`). The other 116 main-table rows match the code field for field. The 15 path-node rows (coil to shiny) match on every structured field, but their "effect per rank" column is a short summary, not the node's `desc` (for example venom: "Crits poison for 3 s at 50% of arrow damage per second" against "Your crits poison orcs for 3 s.").
- **Impact:** The in-game text and the doc differ for one node.
- **Recommendation:** Add the sentence to the node's `desc` or take it out of the table.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** test/unit/parity/skillTree.parity.test.ts (characterization + intended, expected fail)

### F-008 Wrong knife damage formula
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/stats.ts::deriveStats`
- **What:** `docs/BALANCE.md` `## Current` says "Knives: 5 × 1.35^nimble × kin every 1.4 s ÷ 1.2^nimble" and "Nimble Wrist ×1.2^r knife rate and ×1.35^r knife dmg". `deriveStats` sets the knife damage to `SOURCES.knives.base` (5) × `SHOT_FX.dmg` (1.3)^knifedmg × kin. Nimble Wrist (`knifespd`) changes only the rate, and no constant is 1.35. GDD §8 has it right ("damage 5 × 1.3^Keen Knives").
- **Impact:** A balance proposal worked from BALANCE would credit Nimble Wrist with damage it does not give.
- **Recommendation:** Correct BALANCE `## Current` (an owner edit, since that section is human-owned).
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "knives:" src/sim/stats.ts`

### F-009 GDD says orcs swing once per second
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/step.ts::step`
- **What:** `docs/GDD.md` §3 says orcs at the wall "stop and swing once per second". §4 says "All orcs swing once per second: a vanguard takes 2.5% of the orc's max HP, the wall takes 10× that (25%)". §5 says orcs engaging a vanguard swing "once per second for `atk`". `step` swings once every `BARRICADE.orcSwing` = 35/15 s (about 2.33 s, TB-161) and hits for `atk × orcSwing`, and `BARRICADE.wallMult` is 25, not 10. BALANCE `## Current` has 35/15 s and 25.
- **Impact:** These are core-loop sections that the director owns, and they contradict BALANCE and the code.
- **Recommendation:** The owner updates GDD §3 to §5 (they are human-owned core-loop sections).
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "orcSwing\|wallMult" src/data/balance.ts`

### F-010 GDD orc table values differ from ORC_TYPES
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/orcs.ts::ORC_TYPES`
- **What:** The `docs/GDD.md` §4 table gives the wolf rider "HP × 2.0" and the shaman "Spawns every 9 ×". `ORC_TYPES` has `wolfrider.hp` 1.7 and `shaman.every` 10. The other rows match.
- **Impact:** A reader gets a wolf rider 18% tougher and a shaman 11% more frequent than in play.
- **Recommendation:** Update the two cells.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "wolfrider:\|shaman:" src/data/orcs.ts`

### F-011 GDD says the Heartwood tree has five nodes
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/heartwood.ts::HW_NODES`
- **What:** `docs/GDD.md` §10 says "Heartwood tree (M3, TB-053): five nodes on the Replant tab … Early Dawn, Old Friend, Stout Timber, Standing Orders, Warlords". `HW_NODES` has 11. It adds Far Sight, Fortune's Favour, Deep Satchel, Warboss Tithe, Heirloom and Glimmerwork (TB-101, TB-102). BALANCE §Heartwood tree and the development plan list 11.
- **Impact:** The GDD under-describes the meta progression.
- **Recommendation:** Update §10 to the 11 nodes or point to BALANCE §Heartwood tree.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -c "id: 'hw_" src/data/heartwood.ts`

### F-012 GDD lists four Grove page tabs
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/ui/panel.ts::Panel`
- **What:** `docs/GDD.md` §11 "Grove page" says "tabs The Grove / Satchel / Replant / Settings". `Panel` wires six tab buttons from `index.html`: `tab-grove`, `tab-satchel`, `tab-camp`, `tab-prestige` (Replant), `tab-deeds` (Achievements) and `tab-settings`. The GDD's own "Pages" bullet already lists all six.
- **Impact:** The GDD contradicts itself, and a reader may miss the Camp and Achievements tabs.
- **Recommendation:** Update the Grove page bullet.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n 'role="tab"' index.html`

### F-013 ART-STYLE palette table drift
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/render/palette.ts::P`
- **What:** `docs/ART-STYLE.md` §Palette tokens gives `nodeLabelLocked` as #6b7383, and lists tokens `sageDeep` (#6b8468) and `moss` (#7f8f52). In `P`, `nodeLabelLocked` is '#a8997a' (since 376cfdb), and `P` has no `sageDeep` or `moss` (grunt skin is `orc`, #7f8f52). Every other token in the table matches.
- **Impact:** Render code written from the table would reference tokens that do not exist, or the wrong colour.
- **Recommendation:** Update the three rows.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "nodeLabelLocked\|sageDeep\|moss" src/render/palette.ts`

### F-014 QA-CHECKLIST D2 expects summon-only spawns
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/sim/step.ts::step`
- **What:** `docs/QA-CHECKLIST.md` D2 says "Runner, Brute and Blackguard only spawn after their summon node". `step` spawns every kind from its `ORC_TYPES[k].from` wave (runner 5, brute 10, elite 20), at `FOE_FX.unsummonedSpawn` (0.5) of its rate until summoned (TB-158). GDD §4 describes the code's behaviour.
- **Impact:** A bug-bash run would record correct behaviour as a failure.
- **Recommendation:** Reword D2 to "join from waves 5, 10, 20 at half rate; the summon node raises the rate".
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "unsummonedSpawn" src/data/orcs.ts src/sim/stats.ts`

### F-015 BACKLOG cites a script that was never committed
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `meshy_output/` (the folder; `rectify_sigils.py` is absent from it)
- **What:** The `docs/BACKLOG.md` row TB-193h says the sigils were rectified by "`meshy_output/rectify_sigils.py`". No such file is in the repo or in any commit's history. The folder holds the other Meshy scripts (`centre_icons.py`, `render_icons.py` and others).
- **Impact:** The sigil rectification cannot be repeated from the repo.
- **Recommendation:** Commit the script, or note in the row that it was a scratch script.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `git log --all --oneline -- meshy_output/rectify_sigils.py`

### F-016 QA-CHECKLIST D3 expects a boss wave at wave 10
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/bosses.ts::BOSS_WAVE`
- **What:** `docs/QA-CHECKLIST.md` D3 says "At wave 10 the boss button waits". `BOSS_WAVE.every` is 25 (P-142), so the first boss wave unlocks at wave 25.
- **Impact:** A bug-bash run would record correct behaviour as a failure.
- **Recommendation:** Change D3 to wave 25.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -n "every:" src/data/bosses.ts`

### F-017 Encampment plan: camp life pool and removed constants
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/presentation.ts::CAMP_LIFE`
- **What:** `docs/plans/elf-encampment.md` says camp life uses "one fixed 160-particle pool" (TB-188f). `CAMP_LIFE.cap` is 120 (since 8377287). The plan also names `CAMP_SCENE.l3H` = 135 and `CAMP_LV_SCALE` (TB-188g), and neither exists in `src/`. `CAMP_SCENE`, `CAMP_SPOTS`, `CAMP_ART`, `CAMP_BACKDROP` and `CAMP_FAUNA` do exist.
- **Impact:** A reader tuning the camp scene looks for constants that are gone.
- **Recommendation:** Update the plan, or mark §1 as history.
- **Surfaced in:** [intake-existing-docs.md](intake-existing-docs.md)
- **Tests:** none: doc drift, nothing to run; evidence: `grep -rn "CAMP_LV_SCALE\|l3H\|cap: 120" src`

### F-018 The `Save` type comment says the v1 save had the current shape
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/save/schema.ts::Save`
- **What:** The comment on `Save` said version 1 had the same shape as the current save. Versions 2 to 18 each added or moved fields, and `src/save/migrate.ts::migrations` holds one step per version.
- **Impact:** A reader writing a migration or a fixture could assume an old save needs no conversion.
- **Recommendation:** Drop the claim from the comment (the docstring pass already notes it).
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: comment drift, nothing to run; evidence: `grep -n "^  [0-9]*:" src/save/migrate.ts`

### F-019 Orc and SimState comments name fields that don't exist
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/sim/state.ts::Orc`, `src/sim/state.ts::SimState`
- **What:** A comment in `Orc` described a Heart of the Kiln burn timer and a Last Knife mark timer, and a comment in `SimState` described run-only Starfall state (starlight toward it, a cooldown). Neither type has those fields; Heart of the Kiln reads the orc's `burn` timer.
- **Impact:** A reader looks for state that is gone, or adds a field the comment implies already exists.
- **Recommendation:** Delete the stale comment lines.
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: comment drift, nothing to run; evidence: `git show fc1985c:src/sim/state.ts | grep -n "Kiln\|Starfall"`

### F-020 Comments claim a passive bonus from total Heartwood
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/sim/heartwood.ts::hwSpent`, `src/sim/stats.ts::Stats`
- **What:** The `hwSpent` comment said a passive Heartwood bonus counts all Heartwood earned, and the `Stats` comment said stats derive from "levels + heartwood". `deriveStats` takes run levels, Heartwood tree ranks and camp levels; it never reads `meta.heartwood`. The `MetaState` comment already says there is no passive bonus since P-142.
- **Impact:** Two comments contradict a third; a reader tuning Heartwood could expect banked Heartwood to raise stats.
- **Recommendation:** Align both comments with `MetaState`.
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: comment drift, nothing to run; evidence: `grep -n "heartwood" src/sim/stats.ts`

### F-021 The `fireballCast` comment says fireballs are render and audio only
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/sim/events.ts::SimEvent`
- **What:** The `fireballCast` variant's comment said the fireball is "render and audio only until TB-087 gives it damage". TB-087 is in: `src/sim/shaman.ts::fireballLands` deals the damage when the fireball lands.
- **Impact:** A reader may think shaman fireballs are cosmetic.
- **Recommendation:** Reword the comment.
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: comment drift, nothing to run; evidence: `grep -n "fireballLands" src/sim/shaman.ts`

### F-022 Comments that misstate a return value or effect
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/sim/step.ts::spawnOrc`, `src/sim/achievements.ts::earn`, `src/sim/achievements.ts::setTitle`, `src/data/loot.ts::LootFilter`, `src/render/ceremony.ts::Ceremony`
- **What:** `spawnOrc`'s comment said it returns false when full (it returns null) and sat on `callHounds`. `earn` was said to return whether the achievement was new; it returns nothing. `setTitle` was said to return whether the title changed; it returns true when the title is already worn. `LootFilter` was said to salvage into starlight and Glimmer; `pickUp` gives Glimmer only. `Ceremony.burning` was described as "0..1"; it is a boolean.
- **Impact:** A caller that trusts the comment checks the wrong value.
- **Recommendation:** Correct each comment (the docstring pass notes each one).
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: comment drift, nothing to run; evidence: `grep -n "export function earn\|export function setTitle" src/sim/achievements.ts`

### F-023 Literal numbers in sim code
- **Severity:** Low (code). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/sim/vanguard.ts::hurtVanguard`, `src/sim/vanguard.ts::placeVanguard`, `src/sim/state.ts::createState`
- **What:** CLAUDE.md rule 3 says every number lives in `src/data/` or BALANCE.md formulas. `hurtVanguard` sets a 0.12 s hit flash, `placeVanguard` starts a vanguard at `wallX - FIELD.barW + 10`, and `createState` sizes the shot pool at 600 and places the wolf, hawk and fox at literal posts (260, 300, 100, +60).
- **Impact:** These numbers can't be tuned from data, and a reader of `src/data/` won't find them.
- **Recommendation:** Move them into `src/data/balance.ts` (VANGUARD, a pool-size constant, companion start posts).
- **Surfaced in:** code comment only; no doc repeats it
- **Tests:** none: no behaviour to characterize, the numbers are the evidence; evidence: `grep -n "600\|260\|0.12\|+ 10" src/sim/state.ts src/sim/vanguard.ts`

### F-024 Path sigil images are never loaded
- **Severity:** Low (code). Row: Low, dead code and drift; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/data/pathArt.ts::pathSigilFile`, `src/render/sigil.ts::drawSigil`
- **What:** `src/data/pathArt.ts` builds the URL of `public/sigils/<path>.webp`, but no runtime module imports it; only `src/data/pathArt.test.ts` does. Its header says `render/sigil.ts` draws the image on the Replant cards and keeps the vector sigil as a fallback until it loads. `src/render/sigil.ts` says the opposite: the Meshy pictures are no longer drawn, and `drawSigil` draws vector marks only. `docs/ARCHITECTURE.md` §UI also says path sigils come from `public/sigils/<path>.webp` through `data/pathArt.ts`. The three files in `public/sigils/` ship in the build and are never fetched.
- **Impact:** A reader who trusts the header or ARCHITECTURE edits art that never shows; the build carries unused images.
- **Recommendation:** Delete `pathArt.ts`, its test and `public/sigils/`, or wire the images back into `drawSigil` if the director wants them; fix the header and ARCHITECTURE §UI to match.
- **Surfaced in:** [architecture/file-tree.md](architecture/file-tree.md)
- **Tests:** none: dead code, nothing to run; evidence: `grep -rn "pathArt" src --include=*.ts`

### F-025 An unreferenced UI asset
- **Severity:** Low (code). Row: Low, dead code; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/ui/wood/sprout.svg`
- **What:** Every other file in `src/ui/wood/` and `src/ui/look/` is referenced from `src/ui/style.css`. `sprout.svg` is referenced by no file in `src/` or `index.html`, so Vite never bundles it.
- **Impact:** A stray asset; a reader may assume it is in use.
- **Recommendation:** Delete it, or reference it where it was meant to go.
- **Surfaced in:** [architecture/file-tree.md](architecture/file-tree.md)
- **Tests:** none: dead asset, nothing to run; evidence: `grep -rn "sprout" src index.html`

### F-026 A partial save stops the game from booting
- **Severity:** Medium (save). Row: Medium, an operation leaves bad but recoverable state; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/game.ts::loadState`, `src/game.ts::GameController.importSave`, `src/sim/achievements.ts::sweepAchievements`, `src/main.ts`
- **What:** `loadState` fills missing keys with a shallow spread over `freshRun()` and `freshMeta()`, so a missing top-level key gets its default but a nested object that is present and incomplete stays incomplete. A v18 save whose `meta.ach` lacks `earned` or `n`, or whose `meta.camp` lacks `levels`, builds a state without error, because `createState` and `deriveStats` never read those fields. The `GameController` constructor then calls `sweepAchievements` outside the `try` that guards `loadState`. The sweep reads `meta.ach.earned`, `meta.ach.n` and `meta.camp.levels` and throws a TypeError. The constructor throws, `markLoadFailed` never runs, and `main.ts` builds the controller at module top level with no guard, so the page stops at boot. The save stays under `SAVE_KEY`, so every reload does the same. Through Settings › Import, `importSave` builds the state, writes it with `this.save()`, then calls the sweep, which throws (the panel shows `STR.importBad`), and the next boot fails as above. The `src/save/migrate.ts::migrate` comment and ARCHITECTURE §Save say a migrated save with the wrong shape fails in `GameController` loading and is backed up with writes blocked (`markLoadFailed`); for these shapes it isn't. Confirmed by test/integration/saveLifecycle.test.ts: the constructor throws TypeError with the load-failed flag still false, and an import writes the partial save before throwing.
- **Impact:** Only the player's own game. A save edited by hand, or an import string built from one, leaves a game that won't start until the player clears site storage in the browser's developer tools; the Settings wipe and import controls never mount. The save itself is kept, not lost.
- **Recommendation:** Run the sweep inside the guarded load (or guard construction in `main.ts`), and deep-fill nested objects (`meta.loot`, `meta.ach`, `meta.camp`, `run.ach`) from their fresh factories on load; in `importSave`, build and sweep before writing.
- **Surfaced in:** [architecture/data-model.md](architecture/data-model.md)
- **Tests:** test/integration/saveLifecycle.test.ts (2 tests: boots from the partial save; still boots after the import); test/e2e/flows/boot-and-load.spec.ts (1 test). Fixed by TB-286: `loadState` fills `run.ach`, `meta.loot`, `meta.camp` and `meta.ach` from their fresh factories, the sweep runs inside the load guard, and `importSave` loads and sweeps before it writes.

### F-027 Load checks no saved value against its data table
- **Severity:** Low (save). Row: Low, a hardening gap with no exploit path shown; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/game.ts::loadState`, `src/sim/stats.ts::deriveStats`, `src/sim/stats.ts::applyCamp`, `src/sim/loot.ts::equippedItems`, `src/sim/lootRoll.ts::rollDrop`
- **What:** `migrate` checks only the version and `loadState` only fills missing top-level keys, so a saved value outside its table loads as stored:
  - `run.levels` and `meta.hwLevels` ranks above a node's max are used as stored (`deriveStats` reads `lv[id]` raw; `placeStandingOrders` places one vanguard per `hw_orders` rank).
  - An unknown `run.path` string loads; every path node then counts as 0 (`deriveStats`), until `replant` resets it with `isPath`.
  - `run.tier` above `meta.tier` loads; only `replant` clamps it.
  - A negative `meta.camp.levels` value indexes `CAMP_FX` at -1 in `applyCamp` (it clamps only the top, at 3), which makes the camp-scaled Stats NaN.
  - `meta.loot.nextUid` is not checked against the uids in `items`; `rollDrop` mints `i<nextUid>` without looking, so a low `nextUid` mints a uid that already exists, against `Item.uid`'s comment "Unique within the save".
  - `equippedItems` looks each slot's uid up without checking the item's own slot, so an item can be worn in the wrong slot, or one uid in two slots counts its affixes twice.
  - Unknown ids in `meta.ach.earned` and cosmetics in `meta.ach.worn` are kept; `wearCosmetic` checks slot and ownership only on change.
  - Tests confirm each of these loads as written through import (run levels, hw levels, path, run tier, `meta.tier` above its maximum, negative camp values and negative Glimmer, a `nextUid` collision, an item worn in the wrong slot, an unknown earned id, a never-earned title and a never-earned worn cosmetic). A stored `hw_orders` rank of 100000 makes `placeStandingOrders` call the vanguard pool's alloc 100000 times while the pool stays at 12 (test/integration/owasp/a10-exceptional.test.ts).
- **Impact:** Only the player's own game, through a hand-edited save or an import string; wrong stats or duplicate items, no crash shown except the NaN stats.
- **Recommendation:** Validate and clamp on load against the data tables (`NODES` max, `HW_NODES` costs, `PATHS`, `meta.tier`, building max, uid set, `SLOTS`, `ACH`, `COSMETIC_SLOT`).
- **Surfaced in:** [architecture/data-model.md](architecture/data-model.md)
- **Tests:** test/integration/authorization/matrix.test.ts (12 field-level import cases and the OP-032 rank-above-max rows); test/integration/owasp/a10-exceptional.test.ts (an imported hw_orders rank of 50 loads at the node max). Fixed by TB-286 (director, 3 Dec): `sim/loadClamp.ts::clampLoaded` runs in `loadState` after the nested fill and corrects each value into its table: ranks and building levels cut into [0, max] with unknown ids dropped, `meta.tier` in [1, `TIERS.max`], `run.tier` in [1, `meta.tier`], an unknown path becomes none, Glimmer at least 0, `nextUid` past every item uid, an item worn only in its own slot, unknown achievement ids dropped, a worn cosmetic or title kept only when earned. Items already sharing a uid are left as they are; material counts are not checked.

### F-028 Save-type comments that misstate their fields
- **Severity:** Low (code comments). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-284
- **Location:** `src/sim/state.ts::RunState`, `src/sim/stats.ts::Stats`, `src/data/loot.ts`
- **What:** The comment on `RunState.thunder` and `freeRallyUsed` calls `thunder` "Thunder's Memory's stored charges" and names a field for "whether Heartwood Splinter stood the wall again". `thunder` holds seconds of quickened draw (`step.ts` sets it to `MYTHIC_FX.thunderDrawSecs * st.echo` and counts it down by `dt`), and no Splinter field exists (old saves carry `splinterUsed`, which nothing reads). The `Stats` comment "set bonuses (TB-099): 0 = off" heads a group in which `burn`, `chain`, `chainJump`, `stormCd`, `ballCd` and `petDmg` default to non-zero base values in `deriveStats`. The `src/data/loot.ts` header says pools, sets and mythics "land in TB-091" and rolls "in TB-092", as future work; both shipped (`src/data/lootTables.ts`, `src/sim/lootRoll.ts`).
- **Impact:** A reader misreads the saved `thunder` value, looks for a field that is gone, or treats a non-zero base value as a set bonus switched on.
- **Recommendation:** Correct the three comments.
- **Surfaced in:** [architecture/data-model.md](architecture/data-model.md)
- **Tests:** none: comment drift, nothing to run; evidence: `grep -n "stored charges\|0 = off\|land in TB-091" src/sim/state.ts src/sim/stats.ts src/data/loot.ts`

### F-029 Committed Meshy task records hold signed asset links
- **Severity:** Low (secrets). Row: Low, hardening gap with no exploit path shown; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `meshy_output/` (the `task_*.json` files that `meshy_output/run_props.sh` and `meshy_output/run_img.sh` save)
- **What:** The Meshy task records committed under `meshy_output/` keep the signed download links Meshy returned for each job's model, thumbnail, texture and reference image. Most of those links stay valid for about a hundred years, so anyone who can read the repo can download those files from Meshy's storage without the Meshy login. The files they open are generated props and reference images; the props are already committed as `.glb` in the same folder. The links grant no access to the Meshy account itself. Reproduction: restricted file.
- **Impact:** Whoever can clone or read the repo can fetch the Meshy outputs directly, including the reference images that are not committed. The account behind them is identifiable from the links.
- **Recommendation:** Strip the signed links from the committed task records (keep id, status, prompt and credits), and have the two run scripts save the records outside git or drop the link fields before saving.
- **Surfaced in:** [architecture/external-integrations.md](architecture/external-integrations.md)
- **Tests:** none: committed data, nothing to run; evidence: `git grep -c "assets.meshy.ai" -- meshy_output`

### F-030 The desktop shell opens any window.open URL in the OS
- **Severity:** Low (desktop). Row: Low, hardening gap with no exploit path shown; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `desktop/main.cjs::open`
- **What:** The window-open handler passes every URL a page asks to open to `shell.openExternal`, whatever its scheme, and denies the in-app window. Nothing in `src/` or `index.html` opens a window or has a link, and the page loads only its own files, so no path to the handler is shown.
- **Impact:** If a later change adds a link or loads outside content, the OS would open any scheme it is given (a `file:` path or a custom protocol handler), not only web pages.
- **Recommendation:** Open only `https:` URLs (or a fixed list of hosts) in `setWindowOpenHandler` and deny the rest.
- **Surfaced in:** [architecture/external-integrations.md](architecture/external-integrations.md)
- **Tests:** `test/unit/owasp/a01-desktop-shell.test.ts` (current and intended; `desktop/main.cjs` loaded against a fake `electron`, since the Electron binary is not installed)
- **Update 2026-12-03 (intake:document-security):** F-041 shows a path to this handler: a crafted save string, once imported, runs script in the game page, and that script can call `window.open`. The rating stays Low here; F-041 carries the path. Also surfaced in [security/security.md](security/security.md).

### F-031 steamName has no runtime caller
- **Severity:** Low (code). Row: Low, dead code; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/data/achievements.ts::steamName`
- **What:** `steamName` maps an achievement id to its Steam API name (`ACH_` plus the id in upper case), as `docs/ACHIEVEMENTS.md` describes. Only `src/sim/achievements.test.ts` imports it. The repo has no Steamworks SDK or binding, and the Electron shell does not report achievements anywhere, so an achievement earned in the desktop build never reaches Steam.
- **Impact:** A reader may take the mapping to mean Steam achievements work; they do not yet.
- **Recommendation:** Keep it as preparation and say so in its comment, or remove it until a Steamworks binding lands.
- **Surfaced in:** [architecture/external-integrations.md](architecture/external-integrations.md)
- **Tests:** `src/sim/achievements.test.ts` covers the mapping itself; the missing caller is dead code with nothing to run; evidence: `grep -rn "steamName" src desktop`

### F-032 The release workflow installs butler unpinned
- **Severity:** Low (build). Row: Low, hardening gap with no exploit path shown; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `.github/workflows/itch.yml` (the `Install butler` step)
- **What:** The release job downloads butler from itch's `broth.itch.zone` channel `LATEST` on every run and runs it with the `BUTLER_API_KEY` secret in its environment. No version is pinned and no checksum is checked.
- **Impact:** A changed or broken butler release changes what the release job runs, holding the itch API key, with no change in the repo.
- **Recommendation:** Pin a butler version in the download URL and check its checksum before running it.
- **Surfaced in:** [architecture/external-integrations.md](architecture/external-integrations.md)
- **Tests:** none: CI setting, nothing to run; evidence: `grep -n "LATEST" .github/workflows/itch.yml`

### F-033 Docs say GameController is the only caller into `src/sim/`
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/ui/panel.ts`, `src/ui/camp.ts`, `src/ui/satchel.ts`, `src/ui/compare.ts`, `src/ui/paths.ts`, `src/render/field.ts`, `src/render/tree.ts`, `src/render/actorState.ts`, `src/render/shotTint.ts` (their `../sim/` imports)
- **What:** CLAUDE.md (§Code conventions) and `docs/ARCHITECTURE.md` (the module tree and §UI) say `GameController` in `src/game.ts` is the only caller into `src/sim/`. The UI and render modules import and call sim functions directly: `src/sim/tree.ts::canBuy`, `costOf`, `rankOf`, `unlocked`, `pathLocked`; `src/sim/boss.ts::bossesReady`, `canSummonBoss`; `src/sim/heartwood.ts::canBuyHw`, `hwCost`, `hwRank`, `hwSpendable`, `hwUnlocked`; `src/sim/camp.ts::campCost`, `campLevel`, `canUpgrade`; `src/sim/loot.ts::itemScore`, `rerollCost`, `salvageGlimmer`; `src/sim/gear.ts::setCounts`, `setTiers`; `src/sim/combat.ts::nearestOrc`; `src/sim/barricade.ts::barFrac`; `src/sim/vanguard.ts::engagedVanguard`; `src/sim/wallLine.ts::wallX`; `src/sim/rng.ts::createRng`. Each was read and is a pure query or helper: none writes to `SimState`, and `createRng` builds a new generator that shares no state. Every write to the sim still goes through `GameController`, apart from the dev-only `window.__tide` handle (see api-reference.md, Gotchas).
- **Impact:** Readers who take the rule literally may think a sim helper call from the UI breaks the architecture, or miss that the UI depends on these helpers' signatures.
- **Recommendation:** Reword the rule as "the only writer into `src/sim/`" (or "the only caller of sim functions that change state"), and name the pure query helpers the UI may call.
- **Surfaced in:** [architecture/api-reference.md](architecture/api-reference.md), [architecture/file-tree.md](architecture/file-tree.md)
- **Tests:** none: a doc statement, nothing to run; evidence: `grep -rn "from '../sim/" src/ui src/render`

### F-034 GameController methods with no caller
- **Severity:** Low (code). Row: Low, dead code; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/game.ts::GameController.castFireball`, `src/game.ts::GameController.canPullBack`, `src/game.ts::GameController.canReplant`
- **What:** `castFireball` (its comment calls it a "Preview intent", TB-127) and `canPullBack` are called nowhere in `src/`, `tools/`, `src/sim/` or the skill scripts. `canReplant` is called only by `src/game.test.ts`. The UI decides whether the pull-back and Replant buttons work through `GameController.pullBack` and `replant`, which run the same sim checks themselves.
- **Impact:** Dead entry points on the UI's one boundary into the sim. A reader can mistake them for live intents.
- **Recommendation:** Remove the three methods, or wire them to the UI if a caller is planned.
- **Surfaced in:** [architecture/api-reference.md](architecture/api-reference.md)
- **Tests:** none: dead code, nothing to run; evidence: `grep -rnE "\.(castFireball|canPullBack|canReplant)\(" --include=*.ts --include=*.mjs --include=*.js --include=*.cjs . | grep -v node_modules`

### F-035 Nothing tells the player that saves are blocked after a failed load
- **Severity:** Low (save). Row: Low, wrong behavior under a rule nobody wrote down (no doc says the player must be told); no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/save/storage.ts::saveLoadFailed`, `src/game.ts::GameController.save`
- **What:** When the stored save fails to parse, migrate or load, `readSave` or `markLoadFailed` sets the load-failed flag, the game starts fresh and `writeSave` refuses every write until the player wipes or imports (intended, ARCHITECTURE §Save, TB-199). `saveLoadFailed` is the only reader of the flag, and only `src/save/storage.test.ts` and `src/gameLoad.test.ts` call it. `GameController.save` returns false while blocked, and no caller in `src/` reads that result. So the UI shows nothing, and a session played after a failed load is not saved.
- **Impact:** A player whose save failed to load can play for hours and lose it all on close, unless they happen to export it (OP-031 still works). The original save stays safe under the backup key.
- **Recommendation:** Show a notice while writes are blocked (read `saveLoadFailed` in the panel) that offers Export, Import and Wipe.
- **Surfaced in:** [domain/user-model.md](domain/user-model.md)
- **Fix (director, 3 Dec):** a banner pinned under the HUD in every mode reads "Your saved game couldn't be loaded, so this game isn't being saved. Export, import or wipe to save again." Its Export, Import and Wipe buttons open Settings and run the existing actions; it hides once saving works again (`Panel.update` reads `saveLoadFailed`).
- **Tests:** test/integration/saveLifecycle.test.ts and test/integration/flows/boot-and-load.test.ts (writes stay blocked until a wipe or import); test/e2e/flows/boot-and-load.spec.ts (the banner shows, offers the three actions, and hides after a wipe)

### F-036 Wipe keeps the old game's telemetry
- **Severity:** Low (save). Row: Low, inconsistency; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/game.ts::GameController.wipe`, `src/save/storage.ts::clearSave`
- **What:** The comment on `GameController.wipe` says it "drops the buffered loot telemetry too, so a fresh game never logs the old one's drops". `clearSave` removes only `tide-of-orcs-v1`. The run records (`tide-of-orcs-telemetry`), the loot log (`tide-of-orcs-loot-log`) and the loot start time (`tide-of-orcs-telemetry-start`) stay, so after a wipe the exported telemetry (OP-028) holds the old game's runs and drops, and the fresh game's `min` values count from the old game's first drop.
- **Impact:** Balance and loot logs exported after a wipe mix two games. It affects the dev-build export only; play is unaffected.
- **Recommendation:** Decide whether a wipe should clear the three telemetry keys. If it should, clear them in `wipe`; if not, reword the comment so it covers only the buffered records.
- **Surfaced in:** [domain/user-model.md](domain/user-model.md)
- **Fix (director, 3 Dec):** `wipe` clears the three telemetry keys (`clearTelemetry`) and the buffered loot log.
- **Tests:** test/integration/saveLifecycle.test.ts (after a wipe the three keys are gone and the loot log holds only the fresh game's records)

### F-037 Pull back and March again loop with no play
- **Severity:** Medium (prestige). Row: Medium, an operation leaves bad but recoverable state (the prestige count and the heirloom's item level grow in the player's own save with no run played; undone only by importing an earlier export); no adjustment, since a single local player inflates only their own progression
- **Status:** ticketed: TB-287
- **Location:** `src/sim/prestige.ts::canPullBack`, `src/sim/prestige.ts::replant`, `src/sim/heartwood.ts::startRun`, `src/ui/panel.ts::Panel`
- **What:** The owner stated the rule on 2026-12-03 at the intake checkpoint: a run must be played before a pull back or Replant pays, and the free loop is not intended. The code allows the loop. `startRun` starts each run at the checkpoint wave, so once `meta.checkpoint` is 16 or more every run starts at wave 12 or later (`PRESTIGE.voluntaryWave`). `canPullBack` and the panel's pull-back button need only `wave >= 12` and a standing wall, so the button works from the first second of the run, and camp-go (March again) then calls `replant`. Nothing counts play between the two. Each loop runs `meta.prestiges++` (which lifts the item-level cap by 10 in `src/sim/lootRoll.ts::itemLevel` and moves the rarity weights at 3 and 8 prestiges in `src/sim/lootRoll.ts::rarityWeights`), feeds the replant achievements through `src/sim/achievements.ts::sweepAchievements`, and with the Heirloom node adds `HW_FX.heirloomIlvl` item levels to the heirloom through `src/sim/loot.ts::growHeirloom`. Heartwood is not affected: a pull back and a Replant pay none.
- **Impact:** A player can raise item levels, loot rarity and the heirloom without playing, which skips the loot pacing the prestige count drives. The damage stays in that player's own save.
- **Recommendation:** Require play before a pull back or Replant pays, for example a minimum of waves cleared or time in the run, checked in `canPullBack` and `canReplant` and mirrored by the panel button. The rule's exact measure is a design decision for the owner.
- **Surfaced in:** [domain/features.md](domain/features.md)
- **Tests:** src/sim/prestige.test.ts (2 characterization + intended, expected fail)

### F-038 A heirloom can be named without the Heirloom node
- **Severity:** Low (satchel). Row: Low, inconsistency; no adjustment
- **Status:** ticketed: TB-287
- **Location:** `src/sim/loot.ts::toggleHeirloom`, `src/game.ts::GameController.heirloomItem`
- **What:** `toggleHeirloom` (OP-015) sets `meta.loot.heirloom` for any worn item without checking the `hw_heirloom` Heartwood node. Only `src/ui/satchel.ts::SatchelPane` hides the heirloom button until the node is bought. The name has no effect without the node, since `src/sim/prestige.ts::replant` and the heirloom tally in `src/sim/achievements.ts::trackAchievements` both check the node first.
- **Impact:** None in play today. The sim and the UI disagree on who may call OP-015, so a later reader of `meta.loot.heirloom` that skips the node check would act on a heirloom the player never unlocked.
- **Recommendation:** Check `hw_heirloom` in `toggleHeirloom`, or document that the name is inert until the node is bought.
- **Surfaced in:** [domain/features.md](domain/features.md)
- **Tests:** test/integration/authorization/matrix.test.ts (the OP-015 current rows and 4 intended `it.fails` twins); test/e2e/flows/between-runs.spec.ts (UI half: no "Make heirloom" without the node, current; with the node it stores the heirloom)

### F-039 CLAUDE.md describes a starlight vanguard rally the game no longer has
- **Severity:** Low (docs). Row: Low, drift; no adjustment
- **Status:** ticketed: TB-283
- **Location:** `CLAUDE.md` (the opening paragraph), `src/sim/vanguard.ts::placeVanguard`, `src/data/balance.ts::vanCost`
- **What:** The project CLAUDE.md says the elf "rallies melee vanguard with starlight". In the code, buying the Muster node (starlight, once) gives a standing line of `VANGUARD.baseCap` spearmen that `placeVanguard` puts on the field "at no cost", and a fallen line vanguard returns on a timer (`src/sim/vanguard.ts`, TB-167). No intent spends starlight per vanguard: `vanCost` is used only by the `sim/spearman.ts` balance study, as its comment says. `docs/GDD.md` agrees with the code ("there is no rally bar"). "Rally" survives only as the `vanguardRallied` event (a line slot refilled) and Rootwarden's free rally.
- **Impact:** A new session reading CLAUDE.md first expects a starlight-per-unit rally mechanic and may look for, or rebuild, one.
- **Recommendation:** Reword the CLAUDE.md summary to the Muster line (bought once in the Grove tree, then free and self-renewing).
- **Surfaced in:** [domain/glossary.md](domain/glossary.md)
- **Tests:** none: a doc statement, nothing to run; evidence: `grep -rn "vanCost" src`

### F-040 Rootwarden's free rally text promises a 10 s window the code does not have
- **Severity:** Low (sets). Row: Low, inconsistency (wrong text, nothing stored wrong); no adjustment
- **Status:** ticketed: TB-283
- **Location:** `src/data/strings.ts::STR` (`setFx.rootwarden`), `src/sim/barricade.ts::barricadeHit`
- **What:** The Rootwarden 6-piece line the satchel shows (`STR.setFx.rootwarden`, through `src/ui/satchel.ts::setBlock`) says "Once per run, when the wall drops below 25%, rallies are free for 10 s", and `docs/BALANCE.md` says the same. `barricadeHit` instead sets `run.freeRallyUsed`, zeroes every pending line respawn timer (`s.vanRespawn.fill(0)`) so the fallen line returns at once, and pushes `freeRally` with `secs: 0`. Nothing stays free for 10 s, and no `SET_FX` field holds a 10 s duration.
- **Impact:** Players and readers of BALANCE expect a timed window; vanguard that fall right after the trigger wait their normal respawn.
- **Recommendation:** Decide which is intended, then align the satchel text and BALANCE with the code, or add the window to the code with its duration in `SET_FX`.
- **Surfaced in:** [domain/glossary.md](domain/glossary.md)
- **Tests:** src/sim/barricade.test.ts (characterization + intended, expected fail)

### F-041 Imported item strings reach innerHTML unescaped
- **Severity:** Medium (save). Row: Medium, a missing control has an exploit path shown in this app; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `src/ui/satchel.ts::SatchelPane.render`, `src/ui/satchel.ts::SatchelPane.renderDetail`, `src/ui/satchel.ts::itemName`, `src/ui/satchel.ts::affixText`, `src/ui/glyphs.ts::glyph`, `src/ui/compare.ts::cmpSide`, `src/ui/panel.ts::Panel.lootBanner`, `src/ui/panel.ts::Panel.renderHw`, `src/ui/panel.ts::Panel.renderDetail`, `src/ui/camp.ts` (render), `src/save/storage.ts::importSave`, `src/game.ts::GameController` (constructor, boot load)
- **What:** The satchel, compare plates and loot banner build their markup as template strings and assign it with `innerHTML`. Item fields that come straight from the save go into that markup with no escaping: `uid` and `rarity` as attribute and class values, and the raw `base`, `mythic` or affix id whenever it matches no data table (`itemName` and `affixText` fall back to the stored string). Import (`importSave`, then `migrate` and `loadState`) checks only the save's version and never checks the type or content of these fields (F-027). A save string written by someone else therefore puts its own markup, script included, into the game page once the player imports it and opens the satchel. Numeric fields are not type-checked either: a Heartwood rank on a multi-rank node (`meta.hwLevels`) or a Grove rank reaches `STR.hwRank` and `STR.rank`, and a material count (`meta.camp.mats`) reaches the camp pane. The Heartwood tree re-renders on import itself, and the Panel constructor renders the Heartwood tree and camp at boot, so these run without the satchel being opened. The stored save read at boot takes the same path as an import, so anything that can write the save key on the game's origin reaches the same sinks. In the web build that script runs with the game's origin and its `localStorage`. In the desktop build it can call `window.open`, which reaches `shell.openExternal` with any scheme (F-030). The page sets no Content-Security-Policy on either target. Unit and integration tests show each field passing through verbatim; the e2e layer runs it in the built page: the import, satchel and boot paths each set the page marker. Reproduction: restricted file.
- **Impact:** A player who pastes a save string from someone else (a shared save, a "maxed save" post) runs that person's script in their game. That script can read or replace the player's save and other game storage, and in the desktop build can hand any URL to the OS. What else shares the web build's storage origin on itch.io is unknown from the repo.
- **Recommendation:** Validate imported items against the data tables (`uid` shape, `RARITIES`, `BASES`, `MYTHICS`, `AFFIXES`, `SLOTS`) and drop or reject what fails, and escape every interpolated value in the UI's template strings (or build those nodes with `textContent`). Adding a Content-Security-Policy without `'unsafe-inline'` scripts to `index.html` would also stop injected inline handlers.
- **Surfaced in:** [security/security.md](security/security.md)
- **Tests:** `test/unit/owasp/a05-injection.test.ts`, `test/integration/owasp/a05-import-injection.test.ts` (current); `test/e2e/owasp/a05-save-xss.spec.ts` (current and intended). The Heartwood-rank route is closed by the F-027 load clamp (a non-number rank loads as 0; its e2e test now passes); item strings and material counts remain open.

### F-042 Two UI strings never reach the screen
- **Severity:** Low (ui strings). Row: Low, dead code; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/data/strings.ts::STR`, `src/ui/panel.ts::Panel.setMode`
- **What:** `STR.fallenBtn` ("Replant the grove") is read nowhere in `src/`; the fallen overlay's button uses `STR.fallenToCamp`. `STR.campTitle` ("Between runs") is written to `#camp-title` in the `Panel` constructor, but the same constructor ends with `setMode('run')`, which sets `#camp-title` to `tabTitle(this.tab)`, and every later `setMode` and `setTab` call does the same. So the title never shows.
- **Impact:** None for the player. A copy edit to either string changes nothing on screen, which can mislead whoever edits it.
- **Recommendation:** Delete both keys and the constructor's `campTitle` write, or put them back into use if the copy is wanted.
- **Surfaced in:** [flows/user-flow.md](flows/user-flow.md)
- **Tests:** test/e2e/flows/between-runs.spec.ts (current, and intended `test.fail`; checks only inside `#fallen`, since "Replant the grove" is also an achievement rule on the Deeds tab)

### F-043 Pulled-back run shows the fall title after a reload
- **Severity:** Low (ui). Row: Low, wrong behavior that stores nothing; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/ui/panel.ts::Panel.showFallen`, `src/ui/panel.ts::Panel` (constructor and the import handler), `src/sim/prestige.ts::pullBack`
- **What:** `showFallen(chosen)` titles the fallen overlay "You leave the wall standing" only when the live `barricadeFell` event carries `chosen: true` (Pull back, OP-024). The `chosen` flag lives only on that event; the save does not keep it. When a fallen save is shown at boot (`Panel` constructor) or after an import, `showFallen()` is called with no argument, so a run the player pulled back shows the fall title instead. The stored `run.barHp` already tells the endings apart: 0 after a wall fall (`src/sim/barricade.ts`) and `barMax` after Pull back, confirmed by test/integration/flows/ending-a-run.test.ts "F-043 evidence".
- **Impact:** The player who chose to leave sees the overlay say the wall fell after a reload or import. Nothing stored is wrong.
- **Recommendation:** Keep whether the run was pulled back in the run state (with a save migration) and pass it to `showFallen` on the boot and import paths.
- **Surfaced in:** [flows/user-flow.md](flows/user-flow.md); owner chose to track it on 2026-12-03
- **Fix (director, 3 Dec, no schema change):** `showFallen` defaults its title to `run.barHp > 0`, so a pulled-back run keeps "You leave the wall standing" after a reload or import.
- **Tests:** test/integration/flows/ending-a-run.test.ts (the barHp evidence); test/e2e/flows/ending-a-run.spec.ts (the pulled-back title after a reload and after export and import, and the wall-fall guard)

### F-044 Shipped builds keep writing a log only dev builds can export
- **Severity:** Low (telemetry). Row: Low, dead code; no adjustment
- **Status:** ticketed: TB-285
- **Location:** `src/game.ts::GameController.save`, `src/game.ts::GameController.replant`, `src/ui/panel.ts::Panel`
- **What:** `GameController.replant` appends a run record (`appendTelemetry`) and every `GameController.save` appends the buffered loot records (`appendLoot`), which reads, extends and rewrites the whole `tide-of-orcs-loot-log` array (up to 5000 records) each time. Saves run every 20 s while the game loop runs, and on page hide. These writes happen in every build. The only way to read the data out, the "Download run log" button, is removed unless `import.meta.env.DEV` (director 26 Nov, TB-275), so in a shipped build the logs are written and never read.
- **Impact:** Shipped players carry up to 500 run and 5000 loot records in localStorage, plus the cost of parsing and rewriting the loot log on each save. No harm to play is shown.
- **Recommendation:** Decide whether shipped builds should log. If not, gate `appendTelemetry` and `appendLoot` (or the buffering in `logLoot`) on the same DEV flag the button uses; if so, say why in `src/save/telemetry.ts`.
- **Surfaced in:** [operations/analytics-events.md](operations/analytics-events.md); owner chose to track it on 2026-12-03
- **Tests:** test/integration/telemetryWrites.test.ts (2 characterization + intended, expected fail)

### F-045 Replant lets a non-numeric tier through its clamp
- **Severity:** Low (prestige). Row: Low, wrong behavior reached only through the dev handle or an F-027 import; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/sim/prestige.ts::replant`
- **What:** `replant` clamps the chosen tier with `Math.min`/`Math.max`, which pass NaN through, so a non-numeric tier makes `run.tier` NaN; the save stores it as null. Reachable only through the dev `window.__tide` handle or an imported save (F-027). Reproduction: restricted file.
- **Impact:** The player's own run gets a NaN tier; no harm to other data shown.
- **Recommendation:** Reject non-finite tiers in `replant`, or default to `meta.tier`.
- **Surfaced in:** [security/authorization.md](security/authorization.md) (OP-027)
- **Tests:** test/integration/authorization/matrix.test.ts (OP-027-fallen tier not a number-F-045). Fixed by TB-286: a tier that is not a number takes `meta.tier`, the highest unlocked; numbers, ±Infinity included, clamp as before.

### F-046 The app:// handler throws on a malformed path
- **Severity:** Low (desktop). Row: Low, wrong behavior with no exploit path shown; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `desktop/main.cjs` (the `protocol.handle('app', …)` handler)
- **What:** The handler decodes the request path with `decodeURIComponent` and no guard, so a path with a malformed percent-encoding throws a `URIError` out of the handler instead of returning a response. The page loads only its own files, so nothing in the shipped game sends such a path. The test runs the handler under a fake `electron` in Node; what Chromium does with the thrown request in the real shell is not tested. Reproduction: restricted file.
- **Impact:** The request fails with whatever error Electron gives a throwing handler, not a clean 400 or 404. No file outside `dist/` is read.
- **Recommendation:** Catch the decode error in the handler and answer with a 400 (or 404).
- **Surfaced in:** intake:testing-owasp
- **Tests:** `test/unit/owasp/a01-desktop-shell.test.ts` (F-046 current and intended)

### F-047 No Content-Security-Policy and no permission handler
- **Severity:** Low (config). Row: Low, hardening gap; F-041 carries the exploit path; no adjustment
- **Status:** ticketed: TB-288
- **Location:** `index.html`, `desktop/main.cjs`
- **What:** `index.html` declares no Content-Security-Policy. The desktop `app://` handler adds no CSP header. itch.io sets the web target's response headers, and nothing in the repo shows a CSP there. The desktop shell never calls `setPermissionRequestHandler` or `setPermissionCheckHandler`, so Electron's defaults decide any permission a page asks for. Reproduction: restricted file.
- **Impact:** Injected inline markup (F-041) runs unhindered on both targets. In the desktop build, a script running in the page meets Electron's default permission answers rather than a deny-all.
- **Recommendation:** Add a CSP to `index.html` with `script-src 'self'` and no `'unsafe-inline'`, and have the desktop handler send it too. Add a permission request handler that denies everything the game does not use.
- **Surfaced in:** intake:testing-owasp
- **Tests:** `test/unit/owasp/a02-misconfiguration.test.ts`, `test/unit/owasp/a01-desktop-shell.test.ts` (F-047 current and intended)

### F-048 Import reports success when storage refused the write
- **Severity:** Low (save). Row: Low, wrong behavior; the old save comes back on reload; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/game.ts::GameController.importSave`, `src/ui/panel.ts::Panel.importSave`
- **What:** `GameController.importSave` loads the imported save into the game and calls `save()`, but ignores its result. When the browser refuses the write (storage full or blocked), the import returns normally, `Panel.importSave` toasts "Save imported" and the game shows the imported save, while storage still holds the old one. Reproduction: restricted file.
- **Impact:** The player believes the import is stored. On the next reload the previous save comes back, and progress made since the import is lost if later saves fail too.
- **Recommendation:** Have `importSave` check `save()` and report a failed write, either by throwing so the panel toasts an error or by returning a result the panel shows.
- **Surfaced in:** intake:testing-owasp
- **Tests:** `test/integration/owasp/a10-exceptional.test.ts` (F-048); test/e2e/flows/settings-and-save.spec.ts (F-048, UI half). Fixed by TB-286: when the write fails, `importSave` puts the previous game, settings and loot log back and throws, so the panel shows the import-failed toast.

### F-049 Dev dependency advisory: cross-spawn
- **Severity:** Low (dependencies). Row: critical upstream, Low here: a dev and build tool only, with arguments from repo config, so no path from the app is shown
- **Status:** ticketed: TB-289
- **Location:** `package-lock.json` (cross-spawn 7.0.6 via eslint, builder-util and @electron/rebuild)
- **What:** npm audit flags cross-spawn 7.0.6 (fixed in 7.1.0). It runs only in lint and desktop packaging, never in the shipped game. Reproduction: restricted file.
- **Impact:** None shown for players. A developer machine runs it only with repo-controlled arguments.
- **Recommendation:** Update the parents (eslint, electron-builder) when fixed versions are available, or add an `overrides` entry for cross-spawn ≥7.1.0.
- **Surfaced in:** intake:testing-owasp
- **Tests:** none: dev/build-only dependency advisory, no path from the app; evidence: `npm audit --json`

### F-050 Dev dependency advisory: tar
- **Severity:** Low (dependencies). Row: high upstream, Low here: build-time only, and it extracts no untrusted archive in this repo
- **Status:** ticketed: TB-289
- **Location:** `package-lock.json` (tar 7.5.22 via app-builder-lib and node-gyp)
- **What:** npm audit flags tar 7.5.22 (fixed in 8.0.2). It runs only when electron-builder packages the desktop app. Reproduction: restricted file.
- **Impact:** None shown for players.
- **Recommendation:** Update electron-builder when it moves to tar ≥8.0.2, or add an override.
- **Surfaced in:** intake:testing-owasp
- **Tests:** none: dev/build-only dependency advisory, no path from the app; evidence: `npm audit --json`

### F-051 Dev dependency advisory: minimatch
- **Severity:** Low (dependencies). Row: moderate upstream, Low here: lint and build globs from repo config only
- **Status:** ticketed: TB-289
- **Location:** `package-lock.json` (minimatch 3.1.5, 5.1.9, 9.0.9 and 10.2.6 via eslint, typescript-eslint and electron-builder)
- **What:** npm audit flags several minimatch versions (fixed in 11.0.8). The patterns they match come from repo config only. Reproduction: restricted file.
- **Impact:** None shown for players.
- **Recommendation:** Update the parent tools as fixed versions land.
- **Surfaced in:** intake:testing-owasp
- **Tests:** none: dev/build-only dependency advisory, no path from the app; evidence: `npm audit --json`

### F-052 buyHw and upgradeBuilding throw on an unknown id
- **Severity:** Low (sim). Row: Low, wrong behavior reachable only by the player's own tampering; no adjustment
- **Status:** fixed (TB-286)
- **Location:** `src/sim/heartwood.ts::hwCost`, `src/sim/camp.ts::campCost`
- **What:** `hwCost` and `campCost` index `HW_NODE[id]` and `BUILDING[id]` and read `.costs` without checking the entry exists. So `buyHw` and `upgradeBuilding` throw a `TypeError` for any id outside their tables, prototype keys included, where every other intent returns false. They throw before changing anything. The UI passes only ids from the tables. Reproduction: restricted file.
- **Impact:** None for a normal player. A tampered button or a dev-build console call gets an uncaught error, not a refusal.
- **Recommendation:** Look ids up with an own-property check and return false when missing, as `buy` effectively does.
- **Surfaced in:** intake:testing-owasp
- **Tests:** `test/integration/owasp/a10-exceptional.test.ts` (F-052); test/integration/authorization/matrix.test.ts (OP-011 unknown Heartwood id, now `false`). Fixed by TB-286: `canBuyHw` and `canUpgrade` check the id with `Object.hasOwn` first.

## Test coverage

| ID | Characterization test | Intended-behavior test |
|----|-----------------------|------------------------|
| F-007 | test/unit/parity/skillTree.parity.test.ts › F-007 current: the doc adds the wall-look sentence the node desc lacks | test/unit/parity/skillTree.parity.test.ts › F-007 intended: the timber row mirrors the node desc exactly (expected fail) |
| F-026 | none (fixed, TB-286) | test/integration/saveLifecycle.test.ts › F-026: the controller boots from that save (fresh or repaired) and its game ticks; F-026: after importing that save fails, the game still boots; test/e2e/flows/boot-and-load.spec.ts › F-026 a stored save missing meta.ach.earned still boots to a working field |
| F-027 | none (fixed, TB-286) | test/integration/authorization/matrix.test.ts › OP-032-<col>-F-027: an imported rank above the node's max loads at the max (20); OP-032-player <field>-F-027: loads within its data table (12 fields); test/integration/owasp/a10-exceptional.test.ts › import cuts a Standing Orders rank past its table to the node max |
| F-030 | `test/unit/owasp/a01-desktop-shell.test.ts::F-030 passes a URL of any scheme to shell.openExternal (current)` | `test/unit/owasp/a01-desktop-shell.test.ts::F-030 passes only https URLs to shell.openExternal (intended)` |
| F-035 | none (fixed, TB-286) | test/integration/saveLifecycle.test.ts › F-035: after an unreadable save every save() returns false; F-035: wipe clears the block; test/e2e/flows/boot-and-load.spec.ts › F-035 banner tests |
| F-036 | none (fixed, TB-286) | test/integration/saveLifecycle.test.ts › F-036: after a wipe, the telemetry keys are gone and the loot log holds only the fresh game's records |
| F-037 | src/sim/prestige.test.ts › F-037 current: three loops with no tick each count a prestige and grow the heirloom; F-037 current: a standing run at its first second can be replanted directly | src/sim/prestige.test.ts › F-037 intended: a run with no play cannot be pulled back or replanted for a prestige (expected fail) |
| F-038 | test/integration/authorization/matrix.test.ts › OP-015-<col>-F-038-current (player, standing, boss-wave, fallen); test/e2e/flows/between-runs.spec.ts › F-038 UI half (no Make heirloom without the node) | test/integration/authorization/matrix.test.ts › OP-015-<col>-F-038-intended (4, expected fail) |
| F-040 | src/sim/barricade.test.ts › F-040 current: a line vanguard that falls right after the trigger waits its full respawn | src/sim/barricade.test.ts › F-040 intended: a line vanguard that falls within 10 s of the trigger returns at once (expected fail) |
| F-041 | `test/unit/owasp/a05-injection.test.ts` (7 "F-041 … (current)"), `test/integration/owasp/a05-import-injection.test.ts` (4 "F-041 … (current)"), `test/e2e/owasp/a05-save-xss.spec.ts` (2 "F-041 … (current)") | `test/e2e/owasp/a05-save-xss.spec.ts` (2 `test.fixme` "F-041 … never runs … (intended)"; the Heartwood-rank one passes since the F-027 clamp) |
| F-042 | test/e2e/flows/between-runs.spec.ts › F-042 current: neither string shows inside `#fallen` or `#camp-title` | test/e2e/flows/between-runs.spec.ts › F-042 intended: each key is deleted from STR or its text shows (test.fail) |
| F-043 | none (fixed, TB-286) | test/e2e/flows/ending-a-run.spec.ts › F-043: a pulled-back run keeps its title after reload, and after export and import |
| F-044 | test/integration/telemetryWrites.test.ts › F-044 current: with DEV false, Replant writes a run record and a save flushes the buffered loot records; F-044 current: every save rewrites the whole loot log | test/integration/telemetryWrites.test.ts › F-044 intended: with DEV false, no telemetry key is written (expected fail; pins the "shipped builds don't log" branch of the owner decision) |
| F-045 | none (fixed, TB-286) | test/integration/authorization/matrix.test.ts › OP-027-fallen tier not a number-F-045 |
| F-046 | `test/unit/owasp/a01-desktop-shell.test.ts::F-046 throws a URIError on a malformed percent-encoded path (current)` | `test/unit/owasp/a01-desktop-shell.test.ts::F-046 answers a malformed percent-encoded path with a 400 or 404 response (intended)` |
| F-047 | `test/unit/owasp/a02-misconfiguration.test.ts::F-047 index.html declares no Content-Security-Policy (current)`; `test/unit/owasp/a01-desktop-shell.test.ts::F-047 sets no permission request handler (current)` | `a02-misconfiguration.test.ts::F-047 index.html declares a Content-Security-Policy without inline script (intended)`; `a01-desktop-shell.test.ts::F-047 sets a permission request handler (intended)`; `a01-desktop-shell.test.ts::F-047 the desktop target serves the page with a Content-Security-Policy header or meta (intended)` |
| F-048 | none (fixed, TB-286) | `test/integration/owasp/a10-exceptional.test.ts::F-048 a refused write is reported to the caller, or the import leaves the game and storage in step`; test/e2e/flows/settings-and-save.spec.ts › F-048 an import the browser does not store is not reported as imported |
| F-049 | none: dev/build-only advisory | none |
| F-050 | none: dev/build-only advisory | none |
| F-051 | none: dev/build-only advisory | none |
| F-052 | none (fixed, TB-286) | `test/integration/owasp/a10-exceptional.test.ts::F-052 buyHw and upgradeBuilding refuse an id outside their tables without throwing` |
