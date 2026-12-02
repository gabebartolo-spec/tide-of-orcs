---
command: intake:existing-docs
verified: a75bd57
sources: []
related: [architecture/file-tree.md, architecture/data-model.md, architecture/external-integrations.md, domain/glossary.md]
---
# Existing Docs

Before intake the project had 22 owner docs, plus the session logs counted as one row, all written by hand for the director and the Claude sessions that build the game. Intake treats them as the owner's: it never edits them, it links to them where they cover a topic in full, and it records each claim the code contradicts as a finding in [intake-findings.md](intake-findings.md).

Left out of the inventory: intake's own files (`docs/intake-*.md`), licence files (`art/melee/*/LICENSE.txt`), generated sim output (`sim/results/*/summary.md`) and sim inputs (`sim/batches/*.txt`), the render log `docs/art/unified-look/renders/log.txt`, the agent skill `.claude/skills/mixamo-animate/SKILL.md` (agent config, excluded by the owner), and `docs/prototype.html` (a frozen concept page, not a doc). No owner doc sits at an intake doc's path; there is no `docs/README.md`.

## Inventory

"Claims checked" counts the factual claims read against the code. A table row of data (a skill-tree node, an achievement, a palette token) counts as one claim.

| Doc | Topics covered | Coverage | Claims checked | Wrong (finding ids) | Unverified |
|-----|----------------|----------|----------------|---------------------|------------|
| `CLAUDE.md` | onboarding (commands, conventions, rules); file tree, configuration (mention) | partial | 12 | none | 3 |
| `docs/HANDOFF.md` | onboarding (state, next steps, standing rules); integrations (itch and butler, GitHub Actions, Tripo, ElevenLabs) | partial | 9 | none | 10 |
| `docs/00-DEVELOPMENT-PLAN.md` | features (1.0 scope, milestones) | partial | 8 | none | 5 |
| `docs/GDD.md` | features; user flow (core loop, fall, replant); glossary (game terms); user model (mention: one local player) | full (features), partial (others) | 25 | F-009, F-010, F-011, F-012 | 4 |
| `docs/SKILL-TREE.md` | features (tree nodes); data model (`Stats`) | partial | 140 | F-003, F-006, F-007 | 1 |
| `docs/BALANCE.md` | features (formulas); configuration (tuning constants); glossary (mention) | partial | 40 | F-008 | 3 |
| `docs/ARCHITECTURE.md` | file tree; data model (save schema, `SimState`); API (GameController intents, internal only); configuration (storage keys, settings); analytics (telemetry); integrations (Electron shell, itch workflow) | partial | 35 | F-001, F-002, F-003, F-004, F-005 | 3 |
| `docs/ART-STYLE.md` | none of the intake topics (art direction); glossary (mention) | mention | 40 | F-013 | 2 |
| `docs/ACHIEVEMENTS.md` | features (achievements); data model (`meta.ach`, `run.ach`) | partial | 105 | none | 2 |
| `docs/AGENT-TEAM.md` | onboarding (contributor process) | partial | 6 | F-001 | 4 |
| `docs/QA-CHECKLIST.md` | user flow, features (bug-bash checklist and run results) | partial | 15 | F-014, F-016 | 2 |
| `docs/RELEASE.md` | integrations (itch and butler); configuration (`BUTLER_API_KEY` secret name) | partial | 7 | none | 3 |
| `docs/ITCH-PAGE.md` | features (store page copy) | mention | 0 | none | 1 |
| `docs/BACKLOG.md` | none (task tracker) | n/a | file references only | F-015 | 1 |
| `docs/plans/elf-encampment.md` | features (camp design and build log) | mention | 11 | F-017 | 1 |
| `docs/plans/specialisation.md` | features (path design and build log) | mention | 6 | none | 1 |
| `docs/plans/game-ui.md` | features (UI design plan) | mention | 4 | none | 1 |
| `docs/log/*.md` (session logs, devlogs 01 to 19, `README.md`) | none (history) | n/a | 0 | none | all: dated history |
| `docs/art/unified-look/grunt_test/README.md` | none (art recipe) | n/a | 0 | none | 1 |
| `CREDITS.md` | integrations (third-party asset credits) | mention | 0 | none | 1 |
| `tools/typeface/README.md` | none (font tool readme) | mention | 0 | none | 1 |
| `meshy_output/APPROVED.md`, `meshy_output/PATHS.md` | none (asset approval records) | n/a | 0 | none | 1 |

What held, in short:
- **CLAUDE.md:** every npm script in `package.json`; `ORC_CAP` 160 (`src/data/balance.ts::ORC_CAP`); the 1.25 s lob (`src/data/balance.ts::LOB`); every intent it names on `src/game.ts::GameController`.
- **ARCHITECTURE:** the fixed step (`src/data/balance.ts::STEP`); the event caps (`src/data/balance.ts::EVENT_CAP`); the storage keys (`src/save/storage.ts::SAVE_KEY`, `src/save/telemetry.ts::TELEMETRY_KEY`, `src/save/telemetry.ts::LOOT_LOG_KEY`, `src/frameGuard.ts::ERROR_KEY`); the Electron origin and userData pin (`desktop/main.cjs`); the CI smoke run (`.github/workflows/ci.yml`).
- **BALANCE:** the wave tables at waves 1, 10, 25 and 50 (`src/data/balance.ts::waveHP`, `src/data/balance.ts::waveLoot`, `src/data/balance.ts::waveInterval`); the Heartwood table (`src/data/heartwood.ts::HW_NODES`); the boss cadence (`src/data/bosses.ts::BOSS_WAVE`).
- **ACHIEVEMENTS:** all 100 ids and the five group counts (`src/data/achievements.ts::ACHIEVEMENTS`).
- **SKILL-TREE:** 131 of its 132 node rows, field for field (`src/data/skillTree.ts::NODES`).

## Coverage gaps

| Intake topic | Covered by | What the intake doc must add |
|--------------|------------|------------------------------|
| Data model | `docs/ARCHITECTURE.md` §Save and §SimState (partial), `docs/SKILL-TREE.md` §Derived Stats (partial, stale: F-006) | The full save shape per field (`src/save/schema.ts::SaveV18`), `SimState`, items and loot, camp and achievement state, with each migration |
| File tree | `docs/ARCHITECTURE.md` §Repo layout (partial, stale: F-001, F-005) | Every top-level folder, including `tools/`, `scripts/`, `art/`, `meshy_output/`, `desktop/`, `.github/` and the newer `src/render` and `src/ui` modules |
| Integrations | `docs/RELEASE.md`, `docs/HANDOFF.md` (partial) | Butler and itch, Electron, the GitHub workflows and their secrets, and the paid art tools named without credentials |
| API | `docs/ARCHITECTURE.md` §UI (partial: internal intents only) | The `GameController` intent surface in full; the game has no network API, so say so |
| User model | `docs/GDD.md` (mention) | One local player, no accounts; the dev handle `window.__tide` in dev builds |
| Features | `docs/GDD.md` (full) | Link to GDD rather than repeat it; add only what GDD lacks (achievements and cosmetics, camp, paths) with links to their owner docs |
| Glossary | `docs/GDD.md`, `docs/BALANCE.md` (partial) | The game terms in one list (starlight, Heartwood, Replant, vanguard, path, tier, Glimmer) |
| Security | none | Whole topic: localStorage save, import with no validation beyond `migrate`, the Electron `app://` shell, workflow secrets |
| Authorization | none | Whole topic; there are no accounts or roles, so the doc states that and what replaces it (the dev-only handle) |
| User flow | `docs/GDD.md` §2, §3, §10, `docs/QA-CHECKLIST.md` (partial) | First run to fall to Replant to the next run, with the screens and intents at each step |
| Configuration | `docs/BALANCE.md`, `docs/ARCHITECTURE.md` (partial) | Settings and their limits, localStorage keys, build and workflow inputs, Electron config |
| Analytics | `docs/ARCHITECTURE.md` §Save, last paragraph (mention) | The local telemetry and loot log: what is recorded, caps, the dev-only export |
| Onboarding | `CLAUDE.md`, `docs/HANDOFF.md`, `docs/AGENT-TEAM.md` (partial) | A docs index linking owner and intake docs; GDD §12 is player onboarding, not developer onboarding |

## Unverified claims

No code can settle these. They are listed so nobody mistakes them for checked facts; none is a finding.

| Doc | Claim | Why no code can settle it |
|-----|-------|---------------------------|
| `CLAUDE.md`, `docs/AGENT-TEAM.md` | "The repo has no auto-merge" | A GitHub repository setting, not in the repo |
| `CLAUDE.md` | "Steam (Electron) later", while `docs/HANDOFF.md` says "itch.io only (no Steam)" | A product decision; the two owner docs disagree |
| `CLAUDE.md` | `docs/ACHIEVEMENTS.md` is "DRAFT until the director approves", while that doc says "Current (list approved by the director 13 Nov 2026)" | An approval, recorded only in the docs; the two disagree |
| `docs/HANDOFF.md` | The itch page belongs to the VeniceIsSinking account; Tripo Studio balance 12,112 credits; PR and run ids of 27 Nov | Outside accounts and history |
| `docs/HANDOFF.md`, `docs/AGENT-TEAM.md` | Standing rules and session process (how to ask, spend approvals, art workflow) | Team process |
| `docs/ARCHITECTURE.md`, `docs/QA-CHECKLIST.md` | Measured frame rates (60 fps at 1080p and 4K, QA runs 1 to 8) | Measurements on a given machine at a given time |
| `docs/BALANCE.md` | Pacing-target statuses and every `## Proposed` sim result | Sim output at past commits |
| `docs/RELEASE.md` | One-time itch setup done 30 Oct; devlog and run ids | Outside accounts and history |
| `docs/ART-STYLE.md` | Shape language, motion and look rules | Art direction, judged by eye |
| `docs/ACHIEVEMENTS.md` | Each cosmetic "shipped, director approved" | Approval history |
| `docs/AGENT-TEAM.md`, `docs/BALANCE.md`, `docs/QA-CHECKLIST.md` | `sim/out/player48.json` as a saved player | `sim/out` is git-ignored, so the file lives only on a local machine |
| `docs/log/*.md` | Every session log and devlog line | Dated history |
| `docs/00-DEVELOPMENT-PLAN.md`, `docs/plans/*.md` | Pillars, intent and director decisions | Design intent |

## Accuracy audit

2026-12-03, against a75bd57 (branch intake/2026-12-03).

- How the claims were checked: names, numbers, paths and signatures were read against the code with Grep and Read. The skill-tree table was compared to `src/data/skillTree.ts::NODES` by a script that loads `NODES` and diffs every field (132 rows). The ART-STYLE palette table was compared to `src/render/palette.ts::P` the same way. Achievement ids and group counts were compared to `src/data/achievements.ts::ACHIEVEMENTS`. Wave-table values were recomputed from `src/data/balance.ts::waveHP`, `src/data/balance.ts::waveLoot`, `src/data/balance.ts::waveInterval`, `src/data/balance.ts::vanCost` and `src/data/balance.ts::vanBaseHp`. Backticked file paths in every doc were tested for existence.
- Re-check of every Wrong row: F-001 to F-017 each exist in [intake-findings.md](intake-findings.md). Each Location resolves: `src/save/schema.ts::CURRENT_VERSION`, `src/sim/state.ts::createState`, `src/sim/stats.ts::deriveStats`, `src/sim/sim.test.ts::run`, `vite.config.ts` (`test.include`), `src/data/skillTree.ts::NODES`, `src/sim/step.ts::step`, `src/data/orcs.ts::ORC_TYPES`, `src/data/heartwood.ts::HW_NODES`, `src/ui/panel.ts::Panel`, `src/render/palette.ts::P`, `meshy_output/` (folder), `src/data/bosses.ts::BOSS_WAVE`, `src/data/presentation.ts::CAMP_LIFE`. Each quoted claim was re-read in its doc as written.
- Rounding: BALANCE's vanguard table gives a wave-25 spear cost of 226 and a blade cost of 677, while `src/data/balance.ts::vanCost` returns 225.4 and 676.2. This was treated as rounding, not a finding.
- Human-voice pass by hand: no em dashes, no sentences opening with "And" or "But", no filler.
- `guard docs-check` reports the docs consistent.
- Findings raised: F-001 to F-017, all Low doc drift. None is a security finding.
