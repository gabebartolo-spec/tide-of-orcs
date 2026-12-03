---
command: intake:document-analytics
verified: 64a2180
sources:
  - src/save/telemetry.ts
  - src/game.ts
  - src/saveTriggers.ts
related: [architecture/data-model.md, architecture/api-reference.md, architecture/external-integrations.md, operations/configuration.md, domain/features.md, system-description.md]
---
# Analytics Events

The game has no analytics provider. It keeps a small in-house playtest log in the player's own localStorage: one record per finished run and one per loot event. This doc catalogs those records, where each one is written, and the fields it carries.

**Sources of truth (read these if this doc and the code disagree):**
- `src/save/telemetry.ts` (the record builders, the append and read helpers, the export file)
- `src/save/telemetry.ts::LootKind` and `src/save/telemetry.ts::RunRecord` (the only definitions; there is no event-name enum)
- `src/game.ts::GameController` (every call site: `replant`, `noteEvents`, `equipItem`, `salvageItem`, `rerollItem`, `save`)

> The error log (`tide-of-orcs-errors`, written by `src/frameGuard.ts::report`) is crash telemetry and stays out of this catalog; its shape is in [data-model.md](../architecture/data-model.md). The sim's `SimEvent` stream (`barricadeFell`, `achievement`, `equip` and the rest) is game plumbing for the panel, field, audio and achievements, is never stored or exported as analytics, and is covered in [features.md](../domain/features.md) and [api-reference.md](../architecture/api-reference.md).

## Setup and enablement

- **Provider and transport.** None. Nothing is sent over the network ([external-integrations.md](../architecture/external-integrations.md)). Records live in two localStorage keys. Their names, caps and field tables belong to [data-model.md](../architecture/data-model.md).
- **Wrapper API.** `runRecord` builds a run record and `appendTelemetry` stores it. `lootRecord` builds a loot record and `appendLoot` stores a batch. `lootStart` returns this browser's first-loot time, writing it on the first call. `readTelemetry` and `readLoot` read the stored arrays back.
- **Buffering.** Run records are written at once. Loot records go into the private buffer `GameController.lootLog` (through the private helpers `logLoot` and `logItem`) and reach storage only when `src/game.ts::GameController.save` runs `appendLoot`. Saves happen on the 20 s autosave in `src/main.ts`, on `pagehide`, `beforeunload` and a hidden `visibilitychange` (`src/saveTriggers.ts::bindSaveTriggers`), and after the intents that save. A loot record still buffered when no save runs is lost.
- **Delivery.** Fire-and-forget. Each append reads the whole array, adds to it, trims to the cap (oldest dropped) and rewrites the key. A failed write (storage full or blocked) is dropped with no error. Reads return `[]` for a missing key or bad JSON, and entries are never shape-checked.
- **Param hygiene.** `lootRecord` spreads `extra` last, so passed fields override the base ones. `logItem` adds item fields only when the uid is found, and `set` only when the item has one. No redaction or truncation; the records hold no personal data.
- **Gating.** None on the writes. They run in dev, production web and the Electron build, with no consent or opt-out check. They also run while the load-failed flag blocks saves: `appendLoot` runs before `src/save/storage.ts::writeSave` refuses ([F-035](../intake-findings.md#f-035-nothing-tells-the-player-that-saves-are-blocked-after-a-failed-load) covers the blocked-save state). Only reading the data out is gated: the "Download run log" button is removed unless `import.meta.env.DEV` (`src/ui/panel.ts::Panel`), so a shipped build keeps writing records that nothing in the app reads ([F-044](../intake-findings.md#f-044-shipped-builds-keep-writing-a-log-only-dev-builds-can-export)). The flags themselves are in [configuration.md](configuration.md).
- **Export.** `src/game.ts::GameController.telemetry` (OP-028 in [api-reference.md](../architecture/api-reference.md)) saves, then returns `src/save/telemetry.ts::telemetryJson`: `{ game: 'tide-of-orcs', build, exportedAt, runs, loot }`, where `build` defaults to `import.meta.env.MODE`. The button downloads it as `tide-of-orcs-runs-<date>.json`.

## Event catalog

Every loot record carries the base fields `kind`, `wave` (the current wave), `run` (prestiges + 1) and `min` (minutes since `lootStart`, to 0.1). The Params column lists the fields added on top.

| Event | When it fires | Params | Call site(s) |
|---|---|---|---|
| run record | Each successful replant, built before the run resets. Written at once | `RunRecord`: `at`, `run`, `forced` (the run had fallen, by a fall or Pull back; false for a standing replant from wave 12), `wave`, `seconds`, `kills`, `earned`, `starlightPerMin`, `heartwoodGained` and `heartwoodTotal` (overwritten with what `replant` paid; the payout is `PRESTIGE.fallGain`, 0, so `heartwoodGained` is always 0 today), `ranks`, `vanguardsOnField`, `hwLevels` | `src/game.ts::GameController.replant` |
| loot `drop` | Each sim `loot` event (an orc drops an item, `src/sim/combat.ts`) drained by the main loop | `rarity`, `kept` (the item stayed in the satchel) | `src/game.ts::GameController.noteEvents` |
| loot `equip` | An equip succeeds | `rarity`, `slot`, `base`, `set` (if any) | `src/game.ts::GameController.equipItem` |
| loot `set` | The same equip raises the count of set tiers reached; logged right after its `equip` record | `tiers` (the new count), `set` (the equipped item's set, if any) | `src/game.ts::GameController.equipItem` |
| loot `salvage` | Logged before the salvage is tried; removed from the buffer again when the salvage fails | `rarity`, `slot`, `base`, `set` (if any) | `src/game.ts::GameController.salvageItem` |
| loot `reroll` | An affix reroll succeeds | `rarity`, `slot`, `base`, `set` (if any), `affix` (the affix index) | `src/game.ts::GameController.rerollItem` |

All five `LootKind` values have a live call site, and no call site uses a kind outside the union. `RunRecord` has one writer.

## Identity, properties, and screen/page logging

There is no user id, no identify or reset call, no user or group properties, and no page or screen logging. The fields below are the closest the log has to identity.

| Wrapper | Purpose | Status |
|---|---|---|
| `run` field | Run number (prestiges + 1) on every record; groups loot by run | live, set in `runRecord` and `lootRecord` |
| `lootStart` | Per-browser clock origin for `min`, kept under `tide-of-orcs-telemetry-start` | live, called from `GameController.logLoot` |
| `build` in the export | The Vite mode of the build that exported the file | live, `telemetryJson` default argument |
| identify / user properties / page view | none | no call site |

## Gotchas for implementers

- **The call site is the contract.** `LootRecord` makes every item field optional; which ones appear depends on the call site above.
- **`set` follows `equip`.** One equip can log two records. Count equips by `equip` only.
- **Salvage logs first.** A failed salvage withdraws its record with `lootLog.pop()`. Anything that pushes between the log and the pop would break this.
- **`forced` is not "the wall fell".** A Pull back marks the run fallen too, so its record has `forced: true`.
- **Shipped builds still write.** Every save rewrites the loot log, up to 5000 records, with no way to export it outside dev ([F-044](../intake-findings.md#f-044-shipped-builds-keep-writing-a-log-only-dev-builds-can-export)).
- **Wipe keeps the log.** The run records, loot log and start time survive a wipe, so `min` keeps counting from the old game ([F-036](../intake-findings.md#f-036-wipe-keeps-the-old-games-telemetry)).
- **The start key is misnamed.** `tide-of-orcs-telemetry-start` times loot only; run records carry their own `at`.
- **The export toast counts runs only.** `STR.telSaved(runs)` says "Saved 0 runs" when only loot was exported, and "No finished runs yet" shows only when both lists are empty.

## Accuracy audit

- 2026-12-03, at `64a2180`. Re-read `src/save/telemetry.ts` in full, every caller of `appendTelemetry`, `appendLoot`, `logLoot` and `logItem` in `src/game.ts`, the export handler in `src/ui/panel.ts::Panel`, `src/saveTriggers.ts::bindSaveTriggers`, the autosave in `src/main.ts`, `src/save/storage.ts::writeSave`, `src/sim/prestige.ts` (`replant`, `pullBack`, `gain`), `PRESTIGE` in `src/data/balance.ts` and the `loot` event in `src/sim/combat.ts`. Checked each `LootKind` against its call sites in both directions (5 of 5 live, none undefined) and searched `src` for `fetch(`, `sendBeacon` and provider SDK names (only asset and `build.json` fetches). Raised F-044; cites F-035 and F-036.
