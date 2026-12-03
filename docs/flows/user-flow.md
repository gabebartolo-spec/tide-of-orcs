---
command: intake:document-user-flow
verified: 9d433cb
sources:
  - index.html
  - src/main.ts
  - src/ui/panel.ts
  - src/ui/tabTitle.ts
  - src/ui/satchel.ts
  - src/ui/camp.ts
  - src/ui/achievements.ts
  - src/ui/paths.ts
  - src/ui/style.css
  - desktop/main.cjs
related: [domain/user-model.md, domain/features.md, architecture/api-reference.md, architecture/file-tree.md, security/authorization.md, system-description.md]
---
# User Flows

This maps how the one local player moves through the game, from page load to the field, the end of a run, the between-runs pages and back. The game has no router. Every step below comes from a DOM handler in `src/ui/` or `src/main.ts` and the mode, tab and overlay it sets.

**Sources of truth:** `index.html` (every screen element), `src/ui/panel.ts::Panel.setMode` and `src/ui/panel.ts::Panel.setTab` (the navigation calls), the `body[data-mode]` rules in `src/ui/style.css` (what each mode shows), `src/main.ts` (boot, aim and the frame loop) and `src/game.ts::GameController` (the intents each step calls, listed as OP ids in [api-reference.md](../architecture/api-reference.md)).

## Routing model

There are no URLs, routes or history entries: `src/` reads no `location`, `history`, `hashchange` or query string, and nothing registers a deep link. The desktop shell (`desktop/main.cjs`) serves `dist/` over `app://tide` and loads `index.html` (OP-001), so both builds land on the same page. Off-origin navigation is blocked (OP-003) and `window.open` goes to the OS (OP-002, F-030).

Navigation is three things on one page:

| Term | Values | Set by | What it shows |
|---|---|---|---|
| Mode, `body[data-mode]` | `run`, `camp`, `settings` | `src/ui/panel.ts::Panel.setMode` | `run`: the field fills the window and the panel is hidden. `camp`: the panel with its tab bar, the field hidden. `settings`: the panel floats over the dimmed field with the tab bar hidden (`src/ui/style.css`) |
| Tab, `body[data-tab]` | `grove`, `satchel`, `camp`, `prestige`, `deeds`, `settings` (`src/ui/tabTitle.ts::Tab`) | `src/ui/panel.ts::Panel.setTab` | One `#pane-<tab>` at a time; the panel header names it (`src/ui/tabTitle.ts::tabTitle`) |
| Overlay | fallen overlay `#fallen`, full-screen tree `body.tree-full`, building card `#bcard`, rotate prompt `.turn` | `src/ui/panel.ts::Panel.showFallen`, `src/ui/panel.ts::Panel.setTreeFull`, `src/ui/camp.ts::CampPane.show`, a CSS media query | Drawn over the current mode |

Which mode the player can reach depends on the run state (`standing`, `boss-wave`, `fallen`), defined in [user-model.md](../domain/user-model.md#lifecycle-state-machine). Camp mode is entered only from a fallen run, and it is left only by Replant, wipe or importing a standing save. The header Settings button shows only in `run` mode (`body:not([data-mode="run"]) header #btn-settings` in `src/ui/style.css`).

```mermaid
flowchart TD
  Boot["index.html loads src/main.ts"] --> Ctl["new GameController: read and load the save"]
  Ctl --> PanelInit["new Panel: setMode run"]
  PanelInit --> Fallen0{"run.fallen?"}
  Fallen0 -->|"no"| Run["mode run: field"]
  Fallen0 -->|"yes"| RunOverlay["mode run + fallen overlay"]
  Run -->|"wall falls or Pull back"| RunOverlay
  RunOverlay -->|"To the grove"| Camp["mode camp, tab grove"]
  Camp -->|"March again or Replant"| Run
  Run -->|"Settings button"| Settings["mode settings: Settings pane overlay"]
  RunOverlay -->|"Settings button"| Settings
  Settings -->|"Back to the field"| Run
  Settings -->|"Import, fallen save"| Camp
  Camp -->|"Import, standing save"| Run
  Camp -->|"Wipe"| Run
```

The `Settings -->|"Back to the field"| Run` edge returns to `run` mode; if the fallen overlay was open it stays open, since `setMode` never touches `#fallen`.

## 1. Boot and load

From page load to the first frame on the field. It ends in `run` mode, with the fallen overlay on top when the save holds a fallen run.

1. `index.html` loads `src/main.ts`, which constructs `src/game.ts::GameController`. The constructor reads the stored save and loads it, or starts a fresh game. The three outcomes (`noSave`, `saved`, `load-failed`) and their causes are in [user-model.md](../domain/user-model.md#save). A load-failed boot starts a fresh game that cannot save, and nothing on screen says so (F-035). A save with a partial nested object can throw after the load guard and stop the boot (F-026).
2. `src/main.ts` applies reduced motion, then constructs `src/ui/panel.ts::Panel`. The constructor wires every button, renders the tree detail, Heartwood list, camp list and path cards, then calls `setMode('run')`.
3. If `game.state.run.fallen` is true, the constructor calls `showFallen()`, which opens `#fallen` with the battle report (journey 3, step 4).
4. `src/main.ts` starts the frame loop (`src/main.ts::frame`, `src/main.ts::step`) and binds the save triggers (`src/saveTriggers.ts::bindSaveTriggers`). In dev builds it also exposes `window.__tide`.

While the page is hidden (`src/main.ts::goAway`) or a coarse-pointer screen is in portrait (the `.turn` prompt in `src/ui/style.css`, checked by `portraitMq` in `src/main.ts::step`), the sim holds still. Coming back (`src/main.ts::comeBack`) restarts the clock with no catch-up.

```mermaid
flowchart TD
  Load["index.html: script src/main.ts"] --> Read["GameController constructor: readSave"]
  Read --> Outcome{"save outcome"}
  Outcome -->|"no save"| Fresh["fresh game, noSave"]
  Outcome -->|"loads"| Saved["saved game"]
  Outcome -->|"parse, migrate or load fails"| Failed["fresh game, load-failed, no message (F-035)"]
  Fresh --> Panel["Panel constructor: setMode run"]
  Saved --> Panel
  Failed --> Panel
  Panel --> F{"run.fallen?"}
  F -->|"no"| Field["mode run: field, frame loop"]
  F -->|"yes"| Over["mode run + fallen overlay (showFallen)"]
```

## 2. The run

The core loop in `run` mode: the field canvas `#game`, the HUD in the header, the boss button and the Pull back button. It starts after boot or a Replant and ends when the run falls (journey 3).

### Aim
1. On the field, a mouse move or press calls `src/main.ts::mouseAim`, which calls `setAim` (OP-004) over the plain or `clearAim` (OP-005) over the meadow outside it. Leaving the canvas calls `clearAim`.
2. A touch or pen contact that passes `src/ui/touchAim.ts::startsAim` captures the pointer, and `src/main.ts::aimAt` aims above the fingertip (OP-004, or OP-006 when no world point results). Lifting calls `clearAim`, a cancel calls `dropAim` (`src/main.ts::releaseContact`). A window blur or hidden page drops every contact (`src/main.ts::dropAllAim`).
3. Each frame `src/main.ts::step` runs `GameController.tick` (OP-007) with the current aim; the elf fires only while an aim is set. The rule is in [features.md](../domain/features.md#mouse-aim-to-shoot).

### Field controls
1. The boss button `#dep-boss` shows when a boss wave is ready or running (`src/ui/panel.ts::Panel.bossButton`). A click calls `summonBoss` (OP-021); the run moves to `boss-wave`.
2. The Pull back button `#btn-pullback` shows from wave 12 while the wall stands (`src/ui/panel.ts::Panel.update` checks `PRESTIGE.voluntaryWave` itself, not `canPullBack`, F-034). A click calls `pullBack` (OP-024), which ends the run (journey 3).
3. The mute corner button and the M key toggle mute (`src/main.ts::setMuted`). The Settings button opens journey 5.
4. A press or key skips the Replant ceremony while it plays (`src/main.ts::skipCeremony`).

### Feedback
`src/ui/panel.ts::Panel.handleEvents` turns each frame's sim events into toasts (achievements, boss start and end, first rank of a node, a fallen vanguard, wall regrowth) and loot banners for kept drops of the `LOOT_TOAST` rarities. A kept drop also counts on the Satchel tab badge. `src/ui/panel.ts::Panel.update` refreshes the HUD about six times a second. None of these navigate.

```mermaid
flowchart TD
  Field["mode run: field"] -->|"pointer over plain"| Aim["setAim OP-004: elf fires"]
  Aim -->|"pointer off plain or lifted"| Hold["clearAim or dropAim: holds fire"]
  Hold -->|"pointer back on plain"| Aim
  Field -->|"boss button, boss ready"| Boss["summonBoss OP-021: boss-wave"]
  Boss -->|"cleared or timed out (tick)"| Field
  Field -->|"Pull back, wave 12 or later"| RunEnd["journey 3: run ends"]
  Boss -->|"wall reaches 0 HP or Pull back"| RunEnd
  Field -->|"wall reaches 0 HP (tick)"| RunEnd
  Field -->|"Settings button"| Set["journey 5: settings mode"]
```

## 3. Ending a run

From the moment the run stops to the Grove page. It starts in `run` mode and ends in `camp` mode on the `grove` tab.

1. The wall reaches 0 HP on a tick, or the player presses Pull back (OP-024). Either way the sim sets `run.fallen` and pushes `barricadeFell`; Pull back marks it `chosen: true` (`src/sim/prestige.ts::pullBack`).
2. `src/ui/panel.ts::Panel.handleEvents` sees `barricadeFell` and calls `showFallen(e.chosen)`.
3. The field freezes: `GameController.tick` gives a fallen run no aim, and the sim step returns at once ([user-model.md](../domain/user-model.md#fallen)). The Pull back and boss buttons hide on the next `Panel.update`.
4. `src/ui/panel.ts::Panel.showFallen` titles the overlay ("You leave the wall standing" when chosen, the fall title otherwise), fills the loot line and the battle report (`src/ui/report.ts::reportRows`), rolls the tallies in on timers unless motion is calm, and shows `#fallen`. The mode stays `run`.
5. The overlay's button (`#fallen-btn`, "To the grove") calls `setMode('camp')` and `setTab('grove')`. Journey 4 starts.

From the overlay the player can also open Settings (journey 5); closing it returns to `run` with the overlay still up.

Once the checkpoint reaches wave 16, a new run starts at wave 12 or later, so Pull back works at once and the player can loop Pull back and March again with no play (F-037).

```mermaid
flowchart TD
  Run["mode run"] -->|"wall 0 HP on tick"| Fell["barricadeFell, chosen false"]
  Run -->|"Pull back, OP-024"| Pulled["barricadeFell, chosen true"]
  Fell --> Show["Panel.showFallen: fallen overlay, battle report"]
  Pulled --> Show
  Show -->|"To the grove"| Grove["setMode camp, setTab grove"]
  Show -->|"Settings button"| Set["mode settings"]
  Set -->|"Back to the field"| Show
```

## 4. Between runs

Camp mode, reached only from the fallen overlay (journey 3) or by importing a fallen save (journey 5). The tab bar switches between six panes; the panel header holds the tab title, the tide-tier picker and `#camp-go`. The journey ends at Replant, which returns to `run` mode.

### Tabs
1. Each tab button calls `setTab` (`src/ui/panel.ts::Panel`). The Satchel tab also renders the satchel and clears its new-item badge; the Deeds tab renders the deeds list. Leaving the Camp tab closes the building card; leaving the Grove tab closes the full-screen tree.
2. **Grove:** a click on a node selects it; a second click on the selected node, or Enter or Space on the focused tree canvas, buys a rank (`src/ui/panel.ts::Panel.buy`, OP-009). Tab and Shift+Tab walk the nodes. Hovering, or tapping on a touch screen, shows the tooltip plate (`src/ui/plate.ts::Plate`). `#tree-full` toggles the full-screen tree overlay; Esc closes it (`src/ui/panel.ts::Panel.setTreeFull`).
3. **Satchel:** `src/ui/satchel.ts::SatchelPane` selects an item from the worn row or the grid, and its detail card runs equip, lock, heirloom, reroll and salvage (OP-013 to OP-017). Dragging an item onto its worn pocket equips it (`src/ui/satchel.ts::SatchelPane.dropOn`). The filter select calls OP-018.
4. **Camp:** a click on a building in the `#campview` scene opens its card (`src/ui/camp.ts::CampPane.show`); a click elsewhere or Esc closes it. The card and the list upgrade a building (OP-012).
5. **Replant (`prestige`):** `src/ui/paths.ts::PathPicker` picks or clears a path (OP-026). The Heartwood list buys a node (OP-011).
6. **Deeds:** `src/ui/achievements.ts::AchievementsPane` wears or clears a title (OP-019) and wears or removes a cosmetic (OP-020).
7. **Settings:** the same pane as journey 5, inside camp mode.

The Grove, Heartwood, camp and path intents refuse unless the run has fallen. The satchel and deeds intents have no such check and are allowed mid-run by design, though the UI only reaches them here. The per-intent rules are in [authorization.md](../security/authorization.md).

### Replant
1. When more than one tide is unlocked, the tier picker (`#camp-tier`, `src/ui/panel.ts::Panel.stepTier`) chooses the tide for the next run; it defaults to the highest unlocked.
2. `#camp-go` reads "Replant" on the Replant tab and "March again" on every other tab. A click calls `src/ui/panel.ts::Panel.doReplant` only while the run has fallen. It calls `replant` (OP-027) at the picked tier, hides the overlay, reselects the root node, calls `setMode('run')` and toasts the Heartwood gained.
3. The sim's `replant` event starts the Replant ceremony on the field (`src/render/field.ts::FieldRenderer.consume`), then journey 2 starts again.

```mermaid
flowchart TD
  Enter["setMode camp, setTab grove"] --> Tabs{"tab bar"}
  Tabs -->|"Grove"| Grove["buy node OP-009, full tree"]
  Tabs -->|"Satchel"| Satchel["equip, lock, heirloom, reroll, salvage, filter"]
  Tabs -->|"Camp"| CampTab["building card: upgrade OP-012"]
  Tabs -->|"Replant"| Prestige["path OP-026, Heartwood OP-011, tier picker"]
  Tabs -->|"Deeds"| Deeds["title OP-019, cosmetic OP-020"]
  Tabs -->|"Settings"| SetPane["journey 5 controls"]
  Grove -->|"March again"| Replant["Panel.doReplant: replant OP-027"]
  Prestige -->|"Replant"| Replant
  Satchel -->|"March again"| Replant
  CampTab -->|"March again"| Replant
  Deeds -->|"March again"| Replant
  SetPane -->|"March again"| Replant
  Replant --> Run["setMode run: ceremony, new run"]
```

## 5. Settings and save management

The Settings pane, opened two ways: the header Settings button in `run` mode (`setMode('settings')` plus `setTab('settings')`, a floating overlay with no tab bar and a "Back to the field" button), or the Settings tab in camp mode. It ends back on the field, in camp, or on a fresh game.

1. Volume and text size apply on every input and save on release; motion and number format apply and save on change; quality applies on change and is kept outside the save (`src/ui/panel.ts::Panel.initSettings`). The fullscreen button toggles fullscreen (`src/ui/fullscreen.ts::initFullscreenButton`); mute toggles as in journey 2. None of these navigate.
2. **Export** writes the save string into `#set-blob`, selects it and copies it to the clipboard (OP-031).
3. **Import** needs a non-empty `#set-blob` and two presses within `CONFIRM_ARM_MS`. The second calls `importSave` (OP-032). A bad string toasts an error and nothing changes. A good one closes the overlay, resets the satchel view and tier pick, then calls `setMode('camp')` and `showFallen()` when the imported run has fallen, or `setMode('run')` otherwise (`src/ui/panel.ts::Panel.importSave`). Imported item text is not escaped (F-041).
4. **Wipe** needs two presses within `CONFIRM_ARM_MS`. The second calls `wipe` (OP-033), closes the overlay, calls `setMode('run')` and toasts a fresh start (`src/ui/panel.ts::Panel.wipe`). Wipe leaves the old run log behind (F-036).
5. **Run-log download** shows in dev builds only (OP-028).
6. In the overlay, "Back to the field" (`#camp-close`) calls `setMode('run')`.

```mermaid
flowchart TD
  FromRun["mode run"] -->|"Settings button"| Overlay["mode settings, tab settings"]
  FromCamp["mode camp"] -->|"Settings tab"| Tab["mode camp, tab settings"]
  Overlay -->|"Back to the field"| Run["mode run"]
  Overlay --> Act{"action"}
  Tab --> Act
  Act -->|"Export"| Blob["save string in box and clipboard"]
  Act -->|"Import, second press, bad string"| Same["toast, nothing changes"]
  Act -->|"Import, second press, fallen save"| Camp["setMode camp + fallen overlay"]
  Act -->|"Import, second press, standing save"| Run
  Act -->|"Wipe, second press"| Fresh["fresh game, setMode run"]
```

## Gotchas for implementers

- `setMode` and `setTab` are separate calls. `setMode('camp')` alone leaves whichever tab was last open, so every entry into camp also calls `setTab`, except an import of a fallen save, which keeps the last tab.
- The fallen overlay belongs to `run` mode, not camp. `setMode` never hides it; only Replant, import and wipe do.
- The overlay title depends on the `chosen` flag of the live `barricadeFell` event. A fallen save shown at boot or after an import calls `showFallen()` with no argument, so a run the player pulled back shows the fall title after a reload (F-043).
- Camp mode has no way back to the field without Replant, wipe or an import: "Back to the field" exists only in `settings` mode.
- The field draw is skipped in camp mode, and the tree canvas has no size while hidden, so `setMode` redraws the tree on the next animation frame.
- Satchel and deeds intents carry no fallen check; only the panel's layout keeps them to camp mode. Any code that opens the panel mid-run reaches them.
- The panel shows Pull back from `PRESTIGE.voluntaryWave` directly; `GameController.canPullBack` and `canReplant` are not on the UI path (F-034).
- `#camp-title` always shows the open tab's name; the `STR.campTitle` copy and the unused `STR.fallenBtn` never appear (F-042).

## Accuracy audit

- 2026-12-03, at 9d433cb. First run. Checked every step and edge label against its handler in `index.html`, `src/main.ts`, `src/ui/panel.ts`, `src/ui/satchel.ts`, `src/ui/camp.ts`, `src/ui/achievements.ts`, `src/ui/paths.ts` and the `data-mode` rules in `src/ui/style.css`, and every guard against `src/sim/prestige.ts`, `src/sim/tree.ts::canBuy`, `src/sim/heartwood.ts::canBuyHw`, `src/sim/camp.ts::canUpgrade` and `src/sim/boss.ts::canSummonBoss`. Confirmed no router, URL or deep-link code by searching `src/` for `location`, `history`, `hashchange`, `popstate` and `URLSearchParams`. Run states, save states and per-intent rules are linked to user-model.md, features.md and authorization.md rather than repeated. Mermaid diagrams use only quoted labels and plain `flowchart TD` syntax. Findings raised: F-042. Existing findings cited: F-026, F-030, F-034, F-035, F-036, F-037, F-041.
