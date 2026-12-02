# Intake Checklist

Started 2026-12-03 on branch intake/2026-12-03 at b1ba0f8. One item per command; check an item only
after its verification ran in the same session, and add an indented note with the date, the commit and
the evidence on the lines right below the item.

## Phase 1: Document

- [x] Start the findings tracker: `docs/intake-findings.md` with the shape in `references/intake/findings.md`, commit trailer `Intake: intake:findings-tracker`
  - 2026-12-03: tracker created with the template shape (Summary, Open questions, Findings, Test coverage), header names intake/2026-12-03 at b1ba0f8. Findings: none.
- [x] `intake:existing-docs`: `docs/intake-existing-docs.md`, every doc the project already has, mapped to the intake docs and checked against the code
  - 2026-12-03: docs/intake-existing-docs.md lists 22 owner docs plus docs/log/* as one history row (.claude/skills/mixamo-animate/SKILL.md excluded as agent config, owner's call). Claims checked against a75bd57: SKILL-TREE's 132 rows and the ART-STYLE palette diffed by script against NODES and P, the 100 achievement ids against ACHIEVEMENTS, the BALANCE wave tables recomputed, backticked paths tested for existence. Features are fully covered by GDD; security and authorization have no owner doc; the other topics are partly covered. Findings: F-001 to F-017 (all Low, docs). Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro. human-voice: by hand
  - Checkpoint (attended): owner confirmed the scope as proposed on 2026-12-03.
- [x] `intake:document-codebase`: docstrings across the code; tests pass before and after, no executable line changed
  - 2026-12-03: docstrings on 96 code files, coverage 51% -> 84% (P1-P3 all documented, P4 only where not obvious); esbuild minify-whitespace compare 96/96 identical to fc1985c; npm run test 557 passed / 87 files before and after (rerun by the main session at the phase boundary: 557/557, 0 blocked); npm run lint clean; guard docs-check consistent. Python and shell scripts, tests and save fixtures excluded (owner confirmed scope). Findings: F-018, F-019, F-020, F-021, F-022, F-023. Re-rated: none. Skills: fullstack-dev-skills:code-documenter, fullstack-dev-skills:spec-miner, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:javascript-pro. human-voice: by hand
- [x] `intake:document-file-tree`
  - 2026-12-03: wrote docs/architecture/file-tree.md (14 top-level areas, layered-module map, placement table, config table, gotchas), verified at 0cc5ace; added the back-link in intake-existing-docs.md related:; cites F-001, F-005 (test/ include in tsconfig.json and vite.config.ts), F-023. Asset-script paths named under scripts/ that live in .claude/skills/mixamo-animate/scripts/ listed as a gotcha, no finding raised (outside the confirmed scope). guard docs-check consistent. Findings: F-024, F-025. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro; no framework/structure skill matches (plain Canvas 2D + Vite, Electron shell, no UI framework). human-voice: by hand
- [x] `intake:document-data-model`
  - 2026-12-03: wrote docs/architecture/data-model.md: 9 localStorage keys, 8 entity tables (Save, Settings, RunState, MetaState, LootMeta, Item, CampMeta, AchMeta) plus AchRun, RunRecord, LootRecord, migrations v1-v18, 18 enumerations, ER diagram; flags: state 9, privilege 11, money 18, owner none (no accounts); related: backlinks added in file-tree.md and intake-existing-docs.md; verified 268aded. Scope confirmed by the owner (all 9 keys; F-026 Medium, not a security finding). Findings: F-026, F-027, F-028. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:architecture-designer. human-voice: by hand
- [x] `intake:document-integrations`
  - 2026-12-03: wrote docs/architecture/external-integrations.md covering 10 integrations. Runtime: Electron shell, Steam (packaging only), same-origin static assets, browser APIs. Build: GitHub Actions, itch.io via butler. Developer tooling: Meshy, Playwright/Chrome, ffmpeg, and the art tools with no code. Added related back-links in data-model.md, file-tree.md and intake-existing-docs.md. The game makes no off-origin request at runtime. Scope confirmed by the owner. The restricted file docs/intake-findings-restricted.md exists, holds F-029 and is git-ignored (.git/info/exclude): keep a copy outside git until F-029 is fixed. Findings: F-029, F-030, F-031, F-032. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:cloud-architect, fullstack-dev-skills:api-designer, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:javascript-pro. human-voice: by hand
- [x] `intake:document-api`
  - 2026-12-03: wrote docs/architecture/api-reference.md. Route listing: not run (no router; Electron protocol handlers and GameController methods have no listing command); hand-built inventory of 34 operations at dc2f2f7 (3 Electron in desktop/main.cjs, 30 public GameController methods, 1 direct settings-write row); every row has a detail entry. Owner chose option B (document the Electron handlers and the GameController intent surface) at the checkpoint. Every UI- and render-imported sim helper was read and none writes state. file-tree.md corrected ("only caller" -> "only writer", F-033); related back-links added to data-model.md, external-integrations.md and file-tree.md; Open question 1 added (answered by the owner at the checkpoint). Findings: F-033, F-034. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:api-designer, fullstack-dev-skills:secure-code-guardian, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:javascript-pro; no backend skill applies (no backend framework or server). human-voice: by hand
- [x] `intake:document-user-model`
  - 2026-12-03: wrote docs/domain/user-model.md (Player Model), verified 833475e: one actor (anonymous local player, no identity or auth), 5 representations, run states standing / boss-wave / fallen (blocking) and save states noSave / saved / load-failed (blocking), 19 transition rows from the writers (run.fallen 4 app + dev-only tools, run.boss 6, load-failed flag 5, save key 2), both blocking states with allowed ops, ways out (self-service, intent cited) and credentials (none), 8-field progression-unlock table linking data-model.md, replant-at-wave-12 gotcha; no INV-2 or INV-6 break. Back-links added in data-model.md and api-reference.md related:. Owner chose option A at the checkpoint. Findings: F-035, F-036. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:architecture-designer. human-voice: by hand
- [x] `intake:document-features`
  - 2026-12-03: wrote docs/domain/features.md at 73bded3: 43 features in 6 areas, 9 entities with a status, INV-7 to INV-19 (INV-19 from the owner's checkpoint ruling that the no-play Pull back / March again loop is a bug). user-model.md "not written yet" line corrected; related back-links in user-model.md, api-reference.md, data-model.md. Findings: F-037 (Medium), F-038 (Low). Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:feature-forge, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro. human-voice: by hand
- [x] `intake:document-glossary`
  - 2026-12-03: docs/domain/glossary.md written (75 terms, an 11-word overloaded-term table, a code-id to display-name table), checked against src/data, src/sim and src/ui at 7c6b6d4; related: back-links added in data-model.md, features.md, user-model.md, intake-existing-docs.md. Scope confirmed by the owner. The STR.replantGainK drift was dropped because the string is never rendered. Findings: F-039, F-040 (F-040 found while checking "free rally"). Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro. human-voice: by hand
- [x] `intake:document-security`
  - 2026-12-03: wrote docs/security/security.md at ff86ed3: 13 mechanisms (Electron isolation, app:// confinement, navigation block, window-open handler, userData pin, save migrate gate, settings sanitizer, load-failed block, import arm, dev-only __tide, client-side game rules, CI secret scoping, committed Meshy links). Not present: authn, tokens (none issued), rate limiting, moderation, attestation, abuse controls, output encoding, CSP, Electron permission handler. Authoritative: the Electron main process and the CI secret scope; everything on game state is client-only; the import confirm is UX-only. Added security/security.md to related: in data-model, external-integrations, api-reference and user-model. Scope confirmed by the owner. Restricted file docs/intake-findings-restricted.md (git-ignored) holds F-029 and F-041; keep a copy outside git. Findings: F-041 (Medium). F-030 got a dated cross-reference to F-041, not re-rated. Re-rated: none. Skills: fullstack-dev-skills:spec-miner, fullstack-dev-skills:security-reviewer, fullstack-dev-skills:secure-code-guardian, fullstack-dev-skills:code-documenter, fullstack-dev-skills:typescript-pro, fullstack-dev-skills:javascript-pro. human-voice: by hand
- [ ] `intake:document-authorization`
- [ ] `intake:document-user-flow`
- [ ] `intake:document-config`
- [ ] `intake:document-analytics`
- [ ] `intake:create-onboarding`: the docs index (`docs/README.md`, or `docs/README-intake.md` beside an owner README) linking every doc above, ending with its `## Accuracy audit`
- [ ] Link the docs index from the project's `CLAUDE.md` so agents find the docs

## Phase 2: Harness

- [ ] `intake:testing-setup`: unit, integration and e2e layers with a smoke test each before any real test, the `test:unit`, `test:integration`, `test:e2e` and `test:all` scripts, and the command's Test paths line in the note

## Phase 3: Test

- [ ] `intake:testing-features`
- [ ] `intake:testing-authorization`
- [ ] `intake:testing-owasp`
- [ ] `intake:testing-user-flows`
- [ ] `intake:create-system-description`: the baseline spec and `docs/system-description.md`

## Phase 4: Gate

- [ ] Wire the PR gate: unit and cheap integration layers on every PR, heavy layers on a schedule
- [ ] Note the gate's environment needs and scope around known pre-existing failures
- [ ] Close out the findings tracker: every finding ticketed, accepted as a risk, fixed or invalid
