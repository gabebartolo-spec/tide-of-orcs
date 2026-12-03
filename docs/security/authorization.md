---
command: intake:document-authorization
verified: 17f961b
sources:
  - desktop/main.cjs
  - src/game.ts
  - src/main.ts
  - src/sim/tree.ts
  - src/sim/heartwood.ts
  - src/sim/camp.ts
  - src/sim/prestige.ts
  - src/sim/boss.ts
  - src/sim/loot.ts
  - src/sim/achievements.ts
  - src/save/storage.ts
  - src/ui/panel.ts
  - src/ui/satchel.ts
related: [architecture/api-reference.md, domain/user-model.md, domain/features.md, security/security.md, architecture/data-model.md, flows/user-flow.md, system-description.md]
---
# Authorization and Access Control

One principal, the anonymous local player, can call every operation. The only things that refuse a call are game rules, which read the run and save state, and the Electron main process, which confines what the game window can load or open.

The authorization model is **attribute checks on game state, with no subject attributes**. Each GameController intent runs a predicate over the run (`run.fallen`, `run.boss`, `run.wave`, costs, unlocks, item flags) or the save (the load-failed flag). Nothing in the code reads who is calling. All of these checks run in the player's own page, so none of them holds against the player (see [security.md](./security.md#gotchas-for-implementers)).

> There is no role-based, ownership-based or ACL access control. The code has no roles, no admin tier, no identity and no privilege claims. Each object belongs to the single local player, so no rule ever compares a caller with an object's owner. The `owner` in `src/ui/aimTracker.ts::AimTracker` decides which pointer contact may aim. It is input handling, not access control.

**Sources of truth (read these if this doc and the code disagree):**
- `src/game.ts::GameController`: every in-page operation, and the order in which each one calls its guard and saves.
- `src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade`, `src/sim/prestige.ts::canPullBack`, `src/sim/prestige.ts::canReplant`, `src/sim/prestige.ts::choosePath`, `src/sim/boss.ts::canSummonBoss`: the run-state gates.
- `src/save/storage.ts::writeSave`: the one save-state gate.
- `desktop/main.cjs::serve` and `desktop/main.cjs::open`: the Electron main process, the only code outside the page.

> Related: the [operation inventory](../architecture/api-reference.md#operations), the [blocking states](../domain/user-model.md#blocking-states), the [state machines and project invariants](../domain/features.md#project-invariants), the [security mechanisms](./security.md) and the [data model](../architecture/data-model.md).

## Identity model

The only principal is the anonymous local player. The code has no subject identifier, claim, session or token ([user-model.md](../domain/user-model.md#identity), [security.md](./security.md#tokens)). Decisions read game state only:

- Run fields: `run.fallen`, `run.boss`, `run.wave`, `run.path`, `run.levels`, `run.starlight`, `run.bossDone`.
- Meta fields: `meta.hwLevels`, `meta.heartwood` (as spendable Heartwood), `meta.camp`, `meta.tier`, `meta.loot` (items, `equipped`, `locked`, `heirloom`, `glimmer`), `meta.ach.earned`.
- The in-memory `loadFailed` flag in `src/save/storage.ts`.

Decisions never read the save's `savedAt` or `version` (the version is read only by `migrate` at load), the settings, or the browser profile.

Who can reach the operations:
- **Production builds:** nothing exposes the `GameController` instance globally, so only the bundled UI and frame loop (`src/main.ts`, `src/ui/*.ts`) call OP-004 to OP-034.
- **Dev builds:** `src/main.ts` also assigns `window.__tide`, which puts every operation, and direct writes to `state`, in reach of any script in the page.
- **The desktop shell:** the Electron handlers (OP-001 to OP-003) answer whatever page runs in the game window.

## Authorization primitives

| Helper / primitive | Definition | Meaning |
|---|---|---|
| fallen check | `run.fallen` read in `src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade`, `src/sim/prestige.ts::choosePath` | Allowed only between runs |
| standing check | `!s.run.fallen` in `src/sim/prestige.ts::canPullBack` and `src/sim/boss.ts::canSummonBoss` | Allowed only while the wall stands |
| boss-wave check | `!s.run.boss` in `src/sim/boss.ts::canSummonBoss` | Only one boss wave at a time |
| wave threshold | `s.run.wave >= PRESTIGE.voluntaryWave` in `src/sim/prestige.ts::canPullBack` and `src/sim/prestige.ts::canReplant` | Pull back and voluntary Replant open from wave 12 |
| Replant open | `src/sim/prestige.ts::canReplant`, checked first by `src/game.ts::GameController.replant` | Fallen, or standing at wave 12 or later |
| aim drop | `this.state.run.fallen ? null : …` in `src/game.ts::GameController.tick` | A fallen run takes no aim |
| item predicates | `src/sim/loot.ts::equip`, `src/sim/loot.ts::salvage`, `src/sim/loot.ts::toggleHeirloom`, `src/sim/loot.ts::reroll`, `src/sim/loot.ts::toggleLock`, `src/sim/loot.ts::setFilter` | Known uid, worn or not, locked or not, enough Glimmer. No run-state check |
| earned check | `src/sim/achievements.ts::setTitle`, `src/sim/achievements.ts::wearCosmetic` | Only an earned title or cosmetic can be worn. No run-state check |
| write block | `src/save/storage.ts::writeSave` returns false while `loadFailed` is set | After a failed load, saves are refused and play continues |
| path confinement | `file.startsWith(DIST + path.sep)` in `desktop/main.cjs::serve` | `app://` serves only files under `dist/` |
| origin prefix | `url.startsWith(ORIGIN)` in the `will-navigate` handler in `desktop/main.cjs::open` | Navigation stays on `app://tide` |
| window deny | `setWindowOpenHandler` in `desktop/main.cjs::open` returns `{ action: 'deny' }` after `shell.openExternal(url)` | No in-app windows. The URL goes to the OS unchecked (F-030) |

Cost, rank, unlock and requirement checks (`costOf`, `hwUnlocked`, `hwCost`, `campCost`, `rerollCost`) are game rules, not authority. [api-reference.md](../architecture/api-reference.md#operation-details) lists them per operation.

## Principals

The owner chose these columns at the document-user-model checkpoint, and confirmed them again at this command's checkpoint. Each state column is the same player while the game is in that state. The `authenticated`, `owner` and role columns are left out because the code has no accounts, no second party and no roles. Someone who writes a crafted import string is not a column; that path is covered under [Channels](#channels-per-protected-object).

| Column | Who | Credentials held |
|---|---|---|
| player | The anonymous local player, with no state held fixed | none (no credentials exist) |
| standing | The player while `run.fallen === false && run.boss === null` ([user model](../domain/user-model.md#states)) | none |
| boss-wave | The player while `run.fallen === false && run.boss !== null` | none |
| fallen | The player while `run.fallen === true`, a blocking state ([user model](../domain/user-model.md#fallen)) | none: no session, token or link survives entry |
| noSave | The player while `tide-of-orcs-v1` is absent | none |
| saved | The player while the save key is present and loaded | none |
| load-failed | The player after a failed load, a blocking state ([user model](../domain/user-model.md#load-failed)) | none: no session, token or link survives entry |

The run columns (standing, boss-wave, fallen) and the save columns (noSave, saved, load-failed) are independent. Each save-column cell gives the save outcome; the run-state outcome comes from the run columns of the same row.

## Access invariants

| Id | Invariant | Source |
|---|---|---|
| INV-1 | Anonymous changes nothing, apart from the operations listed as public | intake default |
| INV-2 | A blocking state allows no operation, no self-service way out, and no credential that outlives entering it | intake default |
| INV-3 | A non-owner neither reads nor changes the object, and every list returns only what the caller may read | intake default |
| INV-4 | No principal raises its own privilege or writes its own role, state or ownership fields | intake default |
| INV-5 | The server refuses whatever the UI hides, and whatever the UI offers changes server state | intake default |
| INV-6 | Every state transition has a named actor allowed to make it | intake default |
| INV-7 | Currencies never go negative through an intent | [features.md](../domain/features.md#project-invariants) |
| INV-8 | Trees, camp and path change only between runs | [features.md](../domain/features.md#project-invariants) |
| INV-9 | Grove ranks follow max, parent and path | [features.md](../domain/features.md#project-invariants) |
| INV-10 | Heartwood ranks and building levels follow their cost tables | [features.md](../domain/features.md#project-invariants) |
| INV-11 | Heartwood comes only from boss clears | [features.md](../domain/features.md#project-invariants) |
| INV-12 | One summon and one payout per boss wave per run | [features.md](../domain/features.md#project-invariants) |
| INV-13 | Tier bounds and one-step tier rises | [features.md](../domain/features.md#project-invariants) |
| INV-14 | The checkpoint never drops except on a wipe | [features.md](../domain/features.md#project-invariants) |
| INV-15 | Worn or locked items are never salvaged | [features.md](../domain/features.md#project-invariants) |
| INV-16 | The heirloom is a worn item or none | [features.md](../domain/features.md#project-invariants) |
| INV-17 | Achievements are earned once, never lost, and only earned rewards are worn | [features.md](../domain/features.md#project-invariants) |
| INV-18 | One fall, one Bulwark regrowth and one free rally per run | [features.md](../domain/features.md#project-invariants) |
| INV-19 | Prestige and heirloom growth only after a played run | [features.md](../domain/features.md#project-invariants) |

This command adds no access-only invariant.

INV-3 has nothing to check: one player owns every object, and no operation lists another party's data.

Deviations with intent evidence:

| Invariant | Operations | Principal | Intent evidence |
|---|---|---|---|
| INV-1 | OP-004 to OP-034 (every write) | player, every state column | The game is single-player with no accounts by design: CLAUDE.md ("A lone elf archer…", desktop and itch targets, no server), [user-model.md](../domain/user-model.md#identity) "Authentication methods: none" |
| INV-2 | OP-009 to OP-012, OP-023, OP-026, OP-027, OP-029 to OP-034 (OP-004 to OP-007 accepted but inert) | fallen | CLAUDE.md rule 1 ("Replant is its only run action (the Heartwood tree and Settings stay usable)"); [GDD](../GDD.md) §3 (the Grove page while fallen holds the Grove tree, the Satchel, the Heartwood tree and Settings); the fallen guards themselves (`src/sim/tree.ts::canBuy` and the others) |
| INV-2 | OP-013 to OP-020 | fallen | Owner ruling, 2026-12-03, at this command's checkpoint: satchel, title and cosmetic intents on a fallen run are intended and allowed, like the Heartwood tree and Settings. [GDD](../GDD.md) §3 lists the Satchel on the fallen Grove page |
| INV-2 | OP-008 | fallen | `src/sim/achievements.ts::trackAchievements` sweeps on `bought`, `hwBought` and `buildingUpgraded`, events that only happen while fallen, so earning while fallen is built in |
| INV-2 | OP-027, OP-032, OP-033 (self-service exits) | fallen | CLAUDE.md rule 1 and [user-model.md](../domain/user-model.md#fallen) "Ways out" |
| INV-2 | OP-004 to OP-034, and OP-032, OP-033 as exits | load-failed | ARCHITECTURE §Save (TB-199); the comment in the `src/game.ts::GameController` constructor ("backed up, writes blocked"); the comment on `src/save/storage.ts::clearLoadFailed` |
| INV-4 | OP-026, OP-027 (write `run.path`, `run.tier`, `run.fallen`) | fallen | These are the game's own between-run choices: [GDD](../GDD.md) §10 and the path picker (`src/ui/paths.ts::PathPicker`) |
| INV-11 | OP-032 and the boot load | player | The comment on `src/sim/heartwood.ts::repairHeartwood`: a loaded save whose levels cost more than it earned has `meta.heartwood` lifted to that cost. Spendable Heartwood (`src/sim/heartwood.ts::hwAvailable`) goes to 0 at most, never above |
| INV-5 | OP-027 on a standing or boss-wave run at wave 12 or later | standing, boss-wave | The comment on `src/sim/prestige.ts::canReplant` ("Voluntary replant: from wave 12 while the wall still stands"). The UI calls it only while fallen (`src/ui/panel.ts::Panel`) |

## Access matrix

Rows: 34 operations from the [inventory](../architecture/api-reference.md#operations) (all of them). Cells: expected outcome, then status.

How to read a cell:
- `allow`: the call runs. Game rules such as cost, rank, unlock or item state may still refuse it, returning false with no change.
- `deny false` or `deny 0`: the state in that column refuses the call, it returns that value, and nothing changes.
- `inert`: the call is accepted and has no effect in that state.
- `run`: in the save columns, the outcome follows the row's run columns.
- `writes`, `creates key`, `write blocked`: the save outcome for an operation that saves.
- `n/a`: not reachable, with the reason in the row notes.
- Status after the outcome: `[t]` a row in `test/integration/authorization/matrix.test.ts` runs the cell; `[n: <reason>]` not run, and why.

| Op | player | standing | boss-wave | fallen | noSave | saved | load-failed | Fields written | List scope |
|----|--------|----------|-----------|--------|--------|-------|-------------|----------------|------------|
| OP-001 | allow (`dist/` only, 403 outside) [t] | allow [n: the main process reads no page state; same handler as the player row] | allow [n: the main process reads no page state; same handler as the player row] | allow [n: the main process reads no page state; same handler as the player row] | allow [n: the main process reads no page state; same handler as the player row] | allow [n: the main process reads no page state; same handler as the player row] | allow [n: the main process reads no page state; same handler as the player row] | none | n/a |
| OP-002 | allow, URL to the OS unchecked [t] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | allow [n: the main process reads no page state; same handler as the player row] F-030 | none (OS side effect) | n/a |
| OP-003 | deny off-origin, allow `app://tide` prefix [t] | same [n: the main process reads no page state; same handler as the player row] | same [n: the main process reads no page state; same handler as the player row] | same [n: the main process reads no page state; same handler as the player row] | same [n: the main process reads no page state; same handler as the player row] | same [n: the main process reads no page state; same handler as the player row] | same [n: the main process reads no page state; same handler as the player row] | none | n/a |
| OP-004 | allow [t] | allow [t] | allow [t] | inert [t] | allow [t] | allow [t] | allow [t] | `aim`, `latch` (in memory) | n/a |
| OP-005 | allow [t] | allow [t] | allow [t] | inert [t] | allow [t] | allow [t] | allow [t] | `aim` | n/a |
| OP-006 | allow [t] | allow [t] | allow [t] | inert [t] | allow [t] | allow [t] | allow [t] | `aim`, `latch` | n/a |
| OP-007 | allow [t] | allow [t] | allow [t] | inert [t] | allow [t] | allow [t] | allow [t] | all sim state via `src/sim/step.ts::step` | n/a |
| OP-008 | allow [t] | allow [t] | allow [t] | allow [t] | run, creates key on an award [t] | run, writes on an award [t] | run, write blocked [t] | loot log buffer, `meta.ach` | n/a |
| OP-009 | run-gated [t] | deny false [t] | deny false [t] | allow [t] | run, no save [t] | run, no save [t] | run, no save [t] | `run.starlight`, `run.levels`, `run.barHp` | n/a |
| OP-010 | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | none (read) | n/a |
| OP-011 | run-gated [t] | deny false [t] | deny false [t] | allow [t] | run, creates key [t] | run, writes [t] | run, write blocked [t] | `meta.hwLevels`, `run.barHp` | n/a |
| OP-012 | run-gated [t] | deny false [t] | deny false [t] | allow [t] | run, creates key [t] | run, writes [t] | run, write blocked [t] | `meta.camp.levels`, `meta.camp.mats`, `run.barHp` | n/a |
| OP-013 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `meta.loot.equipped`, `meta.loot.heirloom` | n/a |
| OP-014 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `meta.loot.items`, `glimmer`, `heirloom` | n/a |
| OP-015 | allow [t] F-038 | allow [t] F-038 | allow [t] F-038 | allow [t] F-038 | creates key [t] | writes [t] | write blocked [t] | `meta.loot.heirloom` | n/a |
| OP-016 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | item `affixes`, `rerolls`, `glimmer` | n/a |
| OP-017 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | item `locked` | n/a |
| OP-018 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `meta.loot.lootFilter.minRarity` | n/a |
| OP-019 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `meta.ach.title` | n/a |
| OP-020 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `meta.ach.worn` | n/a |
| OP-021 | run-gated [t] | allow [t] | deny false [t] | deny false [t] | run, no save [t] | run, no save [t] | run, no save [t] | `run.bossDone`, `run.boss` | n/a |
| OP-022 | n/a in production; allow in dev [t] | allow [t] | allow [t] | inert [t] | run, no save [t] | run, no save [t] | run, no save [t] | a shot in `state.shots` | n/a |
| OP-023 | n/a in production; allow in dev [t] | allow (true from wave 12) [t] | allow (true from wave 12) [t] | allow (false) [t] | allow [t] | allow [t] | allow [t] | none (read) | n/a |
| OP-024 | run-gated [t] | allow from wave 12 [t] F-037 | allow from wave 12 [t] F-037 | deny false [t] | run, no save [t] | run, no save [t] | run, no save [t] | `run.fallen`, `meta.bestWave` | n/a |
| OP-025 | n/a in production; allow in dev [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | none (read) | n/a |
| OP-026 | run-gated [t] | deny false [t] | deny false [t] | allow [t] | run, creates key [t] | run, writes [t] | run, write blocked [t] | `run.path` | n/a |
| OP-027 | run-gated [t] | allow from wave 12, deny 0 below [t] | allow from wave 12, deny 0 below [t] | allow [t] F-037 F-045 | run, creates key [t] | run, writes [t] | run, write blocked; run record still written [t] | most of `run` and `meta`, `meta.loot` heirloom, `tide-of-orcs-telemetry` | n/a |
| OP-028 | allow in dev; n/a in production [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked; loot log still flushed [t] | `tide-of-orcs-loot-log` and the save (via OP-030) | own run and loot records (one player) |
| OP-029 | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | none (returns live state) | whole save |
| OP-030 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | deny false, loot log still flushed [t] | `tide-of-orcs-loot-log`, `tide-of-orcs-v1` | n/a |
| OP-031 | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | none | whole save |
| OP-032 | allow [t] F-027 | allow [t] F-027 | allow [t] F-027 | allow [t] F-027 | allow, creates key [t] | allow, writes [t] | allow, clears the block and writes [t] | all of `state` and `settings`, `tide-of-orcs-v1` | n/a |
| OP-033 | allow [t] | allow [t] | allow [t] | allow [t] | allow [t] | allow, removes key [t] | allow, clears the block and removes key [t] | all of `state` (fresh), removes `tide-of-orcs-v1` | n/a |
| OP-034 | allow [t] | allow [t] | allow [t] | allow [t] | creates key [t] | writes [t] | write blocked [t] | `settings.volume`, `reducedMotion`, `textScale`, `numberFormat` | n/a |

Row notes:

- **OP-001 to OP-003, test status:** the Electron binary is not installed in the repo checkout, so the `[t]` rows load the real `desktop/main.cjs` against a stubbed `electron` module (`test/integration/authorization/electronDouble.ts`). They verify the handlers' own rules, not the shipped Electron runtime.
- **OP-001 to OP-003** exist only in the desktop build (`desktop/main.cjs`). The web build has no main process, so these rows do not apply there. The handlers read no game state, so every column gets the same outcome. OP-001 never reads the URL's host, so any `app://` host serves the same `dist/` files. In OP-001, a malformed percent-escape makes `decodeURIComponent` throw inside the handler, and what the page then receives is unknown ([api-reference.md](../architecture/api-reference.md#op-001-app-asset-request)). OP-003 matches by prefix, which [security.md](./security.md#gotchas-for-implementers) covers. It is the only navigation hook: `desktop/main.cjs::open` sets no `will-redirect` or `will-frame-navigate` handler, so frame navigations are not checked.
- **OP-002, F-030:** the handler passes any URL to `shell.openExternal`. A script planted through an imported save (F-041) can reach this call.
- **"run-gated" in the player column** means the outcome depends on the run state, as the next three columns show.
- **OP-004 to OP-007 while fallen:** they are inert because `src/game.ts::GameController.tick` passes a null aim and `src/sim/step.ts::step` returns at once.
- **OP-009, OP-021, OP-022 and OP-024 do not save.** The next save carries their change, so a load-failed session loses it at reload.
- **OP-015, F-038 (INV-5, INV-16):** `src/sim/loot.ts::toggleHeirloom` does not check for the Heirloom Heartwood node; only `src/ui/satchel.ts::SatchelPane` hides the button. It needs no fallen check (owner ruling, 2026-12-03).
- **OP-013 to OP-020 on a standing or boss-wave run, Open question 2 (INV-5):** the controller accepts them, but the UI offers them only on the Grove page, which `src/ui/panel.ts::Panel` opens only while the run has fallen (`setMode('camp')` from the fallen overlay or at boot on a fallen run). In production no other caller exists, so mid-run use is unreachable today. The owner answered Open question 2 on 2026-12-03: mid-run use is allowed by design, so these cells carry no finding.
- **OP-019:** returns true when the title is already worn (F-022). That is a comment and return-value mismatch, not an access break.
- **OP-022, OP-023, OP-025** have no caller in production code (F-034). Nothing in a production build reaches the controller except the bundled UI, so these rows are `n/a` there; under `npm run dev` they are reachable through `window.__tide`. OP-022 runs with no run-state check. Their `[t]` rows call the controller directly, which tests the dev-build allow; the production `n/a` is the missing caller, checked by the route ratchet, not by a row.
- **OP-024 and OP-027, F-037 (INV-19):** once the checkpoint reaches wave 16, the UI's Pull back (standing) and March again (fallen) can repeat with no play between them, and each loop counts a prestige and grows the heirloom.
- **OP-027 `tier`:** `src/sim/prestige.ts::replant` clamps the tier with `Math.max(1, Math.min(meta.tier, Math.floor(tier)))`, which passes `NaN` through. The UI always passes a number (`Panel.tier()` reads `meta.tier` and the picker), so only a dev-handle call or an imported non-numeric `meta.tier` (F-027) reaches it (F-045).
- **OP-027 on a standing or boss-wave run** is allowed with intent evidence (see the deviations table). The UI's March again calls it only while fallen (`src/ui/panel.ts::Panel.doReplant`, behind the `fallen` check on the `camp-go` button).
- **OP-028:** `src/game.ts::GameController.telemetry` has no `import.meta.env.DEV` check. In non-dev builds `src/ui/panel.ts::Panel` removes the run-log download button, and nothing else in a production build reaches the controller. The method therefore has no production caller, and the dev-only button is deliberate ([features.md](../domain/features.md#run-log-download-dev-builds)). The data it exports is the player's own. No finding.
- **OP-032, F-027 (INV-4, and INV-7 to INV-17 at load):** import writes every field the string holds, including `state` and `privilege` fields (`run.fallen`, `run.levels`, `run.tier`, `meta.hwLevels`, `meta.ach.earned` and the rest), and load checks none of them against its table. Import also lets the player out of both blocking states, which is intended (deviations table). A partial nested object can load and then crash boot (F-026). Item strings in the save reach `innerHTML` (F-041); see Channels.
- **OP-031 while load-failed** exports the fresh in-memory game, not the save that failed to load. That save stays only under `tide-of-orcs-v1-backup`.
- **OP-030 while load-failed:** nothing tells the player that saves are blocked (F-035).
- **OP-033** leaves the backup key, the run telemetry and the loot log in place (F-036).
- **OP-034:** these are direct field writes from `src/ui/panel.ts::Panel` with no intent method. The UI controls bound the values, and `src/save/schema.ts::sanitizeSettings` runs only at load and import. No settings field is a `privilege` or `state` field.

## Channels per protected object

The ownership rule is trivial here: one player owns every object. Each table therefore asks whether a channel lets something other than the player's own game code read or change the object. That can be the author of a crafted import string, any other page, or the OS.

### The save (`tide-of-orcs-v1`: run, meta, settings)

| Channel | Operations | Ownership rule holds? |
|---|---|---|
| Intents that change state and save | OP-008, OP-011 to OP-020, OP-026, OP-027, OP-028, OP-034 | yes |
| Intents that change state without saving (the next save carries it) | OP-007, OP-009, OP-021, OP-022, OP-024 | yes |
| Direct save | OP-030 | yes |
| Read as an object (live, not a copy) | OP-029, OP-010 (`now`) | yes |
| Export string | OP-031 | yes: it goes only to the page's text box and the clipboard |
| Import string (written by anyone) | OP-032 | no: F-041 (item strings run as markup in the page), F-027 (any value loads), F-026 (a partial object breaks boot) |
| Wipe | OP-033 | yes |
| Boot load | none (the `src/game.ts::GameController` constructor) | yes; same load path and gaps as OP-032 (F-027, F-026) |
| Direct `localStorage` edit, browser or Electron devtools | none | yes: the person at the machine is the player |
| Dev handle `window.__tide` | none (dev builds) | yes: dev only |

Indirect leaks: none to another party. A refused intent returns false and does not say why. That reveals nothing the player cannot already see.

### The failed-load backup (`tide-of-orcs-v1-backup`)

| Channel | Operations | Ownership rule holds? |
|---|---|---|
| Written at boot when a save fails to load | none (`src/save/storage.ts::readSave`, `src/save/storage.ts::markLoadFailed`) | yes |
| Read | none: no code reads it | yes |
| Kept through wipe | OP-033 | yes (F-036 covers what wipe leaves) |

### Run telemetry, loot log and loot start time (`tide-of-orcs-telemetry`, `tide-of-orcs-loot-log`, `tide-of-orcs-telemetry-start`)

| Channel | Operations | Ownership rule holds? |
|---|---|---|
| Loot records buffered | OP-008, OP-013, OP-014, OP-016 | yes |
| Loot log flushed (also while load-failed) | OP-030, and every intent that saves | yes |
| Run record appended (also while load-failed) | OP-027 | yes |
| Export as JSON | OP-028 (dev builds) | yes |
| Kept through wipe | OP-033 | yes (F-036) |

### Error log and preference keys

`tide-of-orcs-errors` is written by `src/frameGuard.ts::report`. The preference keys are listed in [data-model.md](../architecture/data-model.md#storage-keys). No operation reads or exports them, and all of them stay in the player's storage. Ownership holds.

### Files under `dist/` (desktop build)

| Channel | Operations | Ownership rule holds? |
|---|---|---|
| `app://tide/<path>` request | OP-001 | yes: `desktop/main.cjs::serve` answers 403 outside `dist/` |
| Navigation off `app://tide` | OP-003 | yes: prevented (prefix match) |

Indirect leaks: OP-001 answers 403 for a path outside `dist/` and 404 for a missing file inside it. That tells the page whether a path escapes `dist/`, which it can already work out from the URL.

### The OS external opener (desktop build)

| Channel | Operations | Ownership rule holds? |
|---|---|---|
| `window.open` or a new-window link | OP-002 | no: F-030 (any URL, any scheme). A crafted import string gives page script a way to reach it (F-041) |

## Server-only and internal resources

The game has none. It has no server, and every piece of game state is the player's own, readable and writable through `localStorage`. The Electron main process (`desktop/main.cjs`) is the only code that runs outside the page. It owns the `app` protocol handler, the window-open handler and the navigation guard, and the page can reach it only through OP-001 to OP-003. The renderer has no Node access (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, no preload; [security.md](./security.md#defense-layers-at-a-glance)).

## Default rule

- **Inside the page:** allow. Any operation the bundled code calls runs with no caller check, and only its game-rule predicate can refuse it. A new public `GameController` method is callable by any UI code at once, and by any page script in dev builds.
- **Desktop main process:**
  - `app://` serves only `dist/`; anything else gets 403.
  - Navigation that does not start with `app://tide` is prevented.
  - Every new window is denied in-app, and its URL is opened by the OS.
  - Permission requests (camera, microphone and the like) fall to Electron's defaults, because no permission handler is set.

## Gotchas for implementers

- **Authority is game state, decided in `src/sim/`.** The fallen, standing and wave checks live in the sim's `can*` predicates. The controller adds no check of its own, except `canReplant` ahead of the telemetry record in `src/game.ts::GameController.replant`.
- **The UI repeats some guards.** The pull-back button's `wave >= PRESTIGE.voluntaryWave && !fallen` in `src/ui/panel.ts::Panel` mirrors `src/sim/prestige.ts::canPullBack`. The March again button's `fallen` check is stricter than `canReplant`. The heirloom button's `hw_heirloom` rank check in `src/ui/satchel.ts::SatchelPane` has no counterpart in the sim (F-038). Hiding a button refuses nothing.
- **The satchel, title and cosmetic intents have no run-state guard** (OP-013 to OP-020). That is intended (owner ruling, 2026-12-03). A new between-runs-only intent needs its own `fallen` check in the sim.
- **Load-failed blocks only `writeSave`.** The intents still change the in-memory game, and the run record and loot log still write. Anything new that has to stop after a failed load must read `src/save/storage.ts::saveLoadFailed` itself.
- **Import is the one channel another person can author.** It skips every intent predicate (F-027), and its strings reach `innerHTML` (F-041).
- **The desktop build keeps Electron's default menu.** `desktop/main.cjs::open` sets `autoHideMenuBar` but no application menu, so by Electron's default the menu (with its developer-tools toggle) still opens. This is inferred from Electron's documented defaults; Electron is not installed here to confirm it. It gives the player nothing they lack already, since the save is theirs to edit.
- **Nothing here survives a hostile player.** Leaderboards, Steam achievements or purchases would need an authoritative layer that does not exist ([security.md](./security.md#gotchas-for-implementers)).

## Accuracy audit

- 2026-12-03, at `17f961b`.
  - **Code read:** `desktop/main.cjs` in full, every public and private method of `src/game.ts::GameController`, and the guard each intent calls (`src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade`, `src/sim/prestige.ts` `canPullBack`, `canReplant`, `pullBack`, `choosePath`, `replant`, `src/sim/boss.ts::canSummonBoss`, the `src/sim/loot.ts` intents, `src/sim/achievements.ts` `setTitle`, `wearCosmetic` and `trackAchievements`), `src/save/storage.ts` (the `loadFailed` flag and `writeSave`), and the UI gates in `src/ui/panel.ts::Panel` (pull-back visibility, `camp-go`, `doReplant`, the telemetry removal) and `src/ui/satchel.ts::SatchelPane` (the heirloom button).
  - **Searches:** grepped `src/` and `desktop/` (tests excluded) for `role`, `isAdmin`, `permission`, `authori`, `canAccess` and `owner`; the only hit with any decision is `src/ui/aimTracker.ts::AimTracker`, which handles pointer input. Grepped for global assignments; only the dev-only `window.__tide` in `src/main.ts` exposes the controller.
  - **Counts:** 34 matrix rows match the inventory's 34, and all seven columns are present.
  - **Invariants:** every cell that breaks an invariant carries a finding id (F-030, F-037, F-038, F-027), cites Open question 2, or is listed under deviations with intent evidence. INV-7 to INV-19 cite features.md, and every channel cites inventory ids.
  - **Model:** checked against every decision site; no role or identity is read anywhere.
  - **Human-voice pass:** by hand.
  - **Second pass:** one blind `code-reader` derived all 238 cells (34 rows by 7 columns) from a clean copy at `fc1985c`, with the intake docs removed. It disagreed on no outcome. It also showed that the UI never offers OP-013 to OP-020 mid-run, which the matrix had left silent, so 16 cells now cite Open question 2. Its 14 other defects were checked against the current code. Five map to existing findings: F-037, F-027, F-041 with F-030, F-035 with F-036, and F-022 (the redundant save). Three are intended and already in the deviations table: fallen access, the standing Replant, and `repairHeartwood`, which this pass added. Four became row notes or gotchas: host and frame navigation with the default menu, the NaN tier (reachable only through F-027 or dev), the live `toSave` objects, and unsanitized settings writes (both already in api-reference). One became Open question 2. One was already documented in features.md: path ranks stop counting. None needed a new finding.
  - **Findings raised:** none. Open question raised: 2. Existing findings cited: F-022, F-026, F-027, F-030, F-034, F-035, F-036, F-037, F-038, F-041.
- 2026-12-03, intake:testing-authorization: every `[x]` changed. 220 cells are now `[t]`, each run by a row in `test/integration/authorization/matrix.test.ts` (`<op>-<column>`). The 18 OP-001 to OP-003 cells in the six state columns are `[n: ...]`, because the main process reads no page state. The 16 Open question 2 cells lost their `OQ 2` tag after the owner's answer. F-045 was added on OP-027 (the tier clamp lets NaN through). The route ratchet is `test/integration/authorization/routeRatchet.test.ts`.
