---
command: intake:document-security
verified: ff86ed3
sources:
  - desktop/main.cjs
  - src/save/storage.ts
  - src/save/migrate.ts
  - src/save/schema.ts
  - src/ui/satchel.ts
  - src/ui/glyphs.ts
  - src/ui/compare.ts
  - src/main.ts
  - index.html
  - .github/workflows/*.yml
related: [architecture/data-model.md, architecture/external-integrations.md, architecture/api-reference.md, domain/user-model.md, security/authorization.md, operations/configuration.md, system-description.md]
---
# Security Mechanisms

The game has no server. The web build is static files served by itch.io (or any static host) and keeps all state in the browser's `localStorage`; the desktop build is an Electron shell that serves the same files from `dist/` over `app://tide`. Every byte of state lives on the player's machine and the player can change it, so nothing in the game is authoritative against the player. The real boundaries are the Electron main process (against content in the game window), the save import path (against a save string someone else wrote) and CI (which holds the itch key). This doc covers those mechanisms. The per-operation access matrix belongs to the [authorization doc](./authorization.md).

**Sources of truth (read these if this doc and the code disagree):**
- `desktop/main.cjs`: the Electron window settings, the `app://` handler, navigation and window-open handling.
- `src/save/storage.ts`, `src/save/migrate.ts`, `src/save/schema.ts`: what a stored or imported save must pass before it loads.
- `src/ui/panel.ts::Panel.importSave`: the import button (UX gate, non-authoritative).
- `.github/workflows/itch.yml`, `.github/workflows/balance-batch.yml`: how the one secret is supplied, and the one job that writes to the repo.
- Tokens: none are issued (see `## Tokens`).

> Related: the [data model](../architecture/data-model.md) (every `localStorage` key and the save shape), the [operation inventory](../architecture/api-reference.md) (OP-001 to OP-034), the [external integrations](../architecture/external-integrations.md) (itch, Meshy and the other tools) and the [player model](../domain/user-model.md) (the `fallen` and `load-failed` blocking states).

## Defense layers at a glance

| # | Layer | Where | Authoritative? | Enforced |
|---|---|---|---|---|
| 1 | Renderer isolation: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, no preload | `desktop/main.cjs::open` | yes (desktop build) | when the window is created |
| 2 | `app://` path confinement: 403 outside `dist/`, 404 for a missing file | `desktop/main.cjs::serve` | yes (desktop build) | on every request to `app://tide` |
| 3 | Navigation block: a `will-navigate` to a URL not starting with `app://tide` is prevented | `desktop/main.cjs::open` | yes (desktop build) | on every navigation |
| 4 | Window-open handler: never opens an in-app window; passes the URL to `shell.openExternal` unchecked (F-030) | `desktop/main.cjs::open` | yes for the deny; no check on the external open | on every `window.open` |
| 5 | Pinned `userData` folder, so the save's storage location survives a product rename | `desktop/main.cjs` (top level, `app.setPath`) | n/a (save integrity, not access) | at app start |
| 6 | Save parse and migrate gate | `src/save/migrate.ts::migrate`, `src/save/storage.ts::readSave`, `src/save/storage.ts::importSave` | client-only | on boot and on import |
| 7 | Settings sanitizer | `src/save/schema.ts::sanitizeSettings` | client-only | on boot and on import |
| 8 | Load-failed write block and backup | `src/save/storage.ts::readSave`, `src/save/storage.ts::markLoadFailed`, `src/save/storage.ts::writeSave` | client-only | after a save fails to load |
| 9 | Import arm-then-confirm | `src/ui/panel.ts::Panel.importSave` | UX-only | on each Import press |
| 10 | Dev-only debug handle `window.__tide` | `src/main.ts` | build-time | dev server only |
| 11 | Game-rule gates (fallen checks, costs, unlocks) | `src/sim/*` (for example `src/sim/tree.ts::canBuy`, `src/sim/boss.ts::canSummonBoss`) | client-only, game rules rather than security | per intent |
| 12 | CI secret scoping | `.github/workflows/itch.yml` | yes (GitHub Actions) | on a release tag or a manual dispatch |
| 13 | Committed signed asset links (F-029) | `meshy_output/` | n/a (static data) | always readable by anyone with the repo |

## Authentication and verification gates

Not present. There are no accounts, no sign-in, no verification and no identity of any kind. Whoever has the browser profile or the desktop install is the player. `docs/domain/user-model.md` covers the single local player and its states.

## Tokens

The system issues no tokens: no sessions, access or refresh tokens, API keys, password reset, activation, invite, email-change or magic links, and nothing signs a value or mails a link. The player model records the same for its blocking states ("Credentials that survive entry: none exist"). The token table therefore has no rows.

Two credentials exist around the system but are not issued by it:

- `BUTLER_API_KEY`, an itch.io key the release workflow reads from GitHub Actions secrets (see `## Secrets and attestation`).
- The signed Meshy download links in the committed `meshy_output/task_*.json` records, issued by Meshy. Anyone who can read the repo can fetch those files from Meshy's storage (F-029). The detail is not repeated here.

## Input and field validation

The game takes input from three places: pointer and keyboard events (aim and button presses, which carry no free text), the stored save in `localStorage`, and the Settings › Import text box. Storage keys and the save shape are in [data-model.md](../architecture/data-model.md).

**Save gate (layer 6).** Where: `src/save/migrate.ts::migrate`, called by `readSave` on boot and by `importSave` on import. It throws unless the input is a non-null object with a numeric `version`, a migration exists for each step up to `CURRENT_VERSION`, and the result's version equals `CURRENT_VERSION` (a newer save is refused). `importSave` first trims the string and decodes it with `atob`, a UTF-8 decode and `JSON.parse`; any of those throwing is caught by `Panel.importSave`, which shows `STR.importBad` and changes nothing. The gate checks no field: `src/game.ts::loadState` spreads the save over the fresh run and meta objects, so a missing top-level key gets its default and every present value loads as stored. Out-of-table values load (F-027), and a partial nested object loads and then crashes boot outside the guard (F-026).

**Settings (layer 7).** `src/save/schema.ts::sanitizeSettings` is the only allow-list on save data. `volume` and `textScale` are clamped to their min and max constants, `reducedMotion` must be a boolean or becomes `null`, and `numberFormat` is `'sci'` or else `'short'`. It runs on boot and on import.

**Output encoding.** Not present. The UI panels build markup with template strings and assign it with `innerHTML`, with no escaping. Most interpolated values come from `src/data/` tables, but item fields come from the save: `uid` and `rarity` land in attributes, and an unknown `base`, `mythic` or affix id lands as text, because `src/ui/satchel.ts::itemName` and `src/ui/satchel.ts::affixText` fall back to the stored string. The sinks include `src/ui/satchel.ts::SatchelPane.render`, `src/ui/satchel.ts::SatchelPane.renderDetail`, `src/ui/glyphs.ts::glyph`, `src/ui/compare.ts::cmpSide` and `src/ui/panel.ts::Panel.lootBanner`. A save string written by someone else therefore runs its own script in the game page once it is imported and the satchel shows the item (F-041).

**Desktop request paths (layer 2).** `desktop/main.cjs::serve` percent-decodes the request path, joins it to `dist/`, normalizes it and answers 403 unless the result starts with `dist/` plus the path separator. The behaviour of each response is in [api-reference.md](../architecture/api-reference.md) (OP-001).

No rule is duplicated across layers: there is one save gate and one settings sanitizer, both client-side.

## Rate limiting and quota

Not present. Nothing is sent anywhere to be limited. The only quota is the browser's own `localStorage` limit: `src/save/storage.ts::writeSave` returns false when `setItem` throws and writes nothing.

## Content moderation

Not present. The game has no user-generated content shared with other players.

## Secrets and attestation

**Secrets.** The game build holds no secret. `src/` reads only `import.meta.env.DEV` and `import.meta.env.BASE_URL`, both set by Vite. The one secret in the repo's workflows is `BUTLER_API_KEY`, which `.github/workflows/itch.yml` reads from GitHub Actions secrets into the environment of the `Push to itch.io` step only. The same job downloads butler from itch's `LATEST` channel without a pinned version or checksum and runs it with that key (F-032). `.github/workflows/balance-batch.yml` gives its `collect` job `permissions: { contents: write }` and pushes result files with the workflow's own token. The other workflows declare no `permissions` block, so they get the repository's default token permissions, which the repo does not show. The art tools' logins (Meshy device login, Tripo Studio, ElevenLabs) live outside the repo; [external-integrations.md](../architecture/external-integrations.md) covers them, and F-029 covers the signed links Meshy returned.

**Attestation and bot defense.** Not present. The desktop package is unsigned (`electron-builder.yml` comment: "Unsigned; no installer").

## Abuse controls

Not present. There are no other players to report, block or mute.

## Deny-by-default

The desktop shell is the only place with a closed posture:

- **Requests:** the `app` protocol handler serves only files under `dist/`; any other path answers 403 (`desktop/main.cjs::serve`).
- **Navigation:** off-origin navigation is prevented (`desktop/main.cjs::open`).
- **New windows:** every `window.open` is denied in-app (`desktop/main.cjs::open`). The URL itself goes to the OS with no allowlist (F-030), and a crafted save gives page script a way to reach that call (F-041).
- **Node access:** the renderer has none (layer 1).

Not present on either target:

- **Content-Security-Policy:** `index.html` has no CSP `<meta>`, and the `app://` handler adds no headers.
- **Electron permission request handler:** none is set, so Electron's defaults decide camera, microphone and similar requests.

The web build relies on the host for headers; nothing in the repo sets any.

Nothing in the game is reachable only by privileged code: all state is the player's own.

## Gotchas for implementers

- **Every gate on game state is client-side.** The sim's rule checks (layer 11) and the save gates (layers 6 to 8) protect the game from bugs, not from the player, who can edit `localStorage` directly. Don't build anything (leaderboards, Steam achievements, purchases) that trusts these values without a new authoritative layer.
- **Import is the one input another person can author.** It passes only the version check, and item strings from it reach `innerHTML` unescaped (F-041). Anything new that renders save data with a template string inherits the same exposure.
- **`will-navigate` uses a prefix match.** `url.startsWith('app://tide')` also passes any URL that begins with that text, such as a longer host on the same scheme. Those requests still go to the same `app` handler and its `dist/` confinement.
- **Import writes before it finishes.** `src/game.ts::GameController.importSave` saves the new state and then runs the achievement sweep; a save that throws in the sweep is already stored and fails the next boot (F-026).
- **The load-failed flag lives in memory only.** It blocks writes for this session; a reload reads the same bad save again and sets it again. The backup key is rewritten on each failed load and never cleared by wipe (`src/save/storage.ts::clearSave` leaves it).
- **The batch workflow interpolates file contents into shell.** `.github/workflows/balance-batch.yml` reads the jobs file path and seeds from `sim/batches/RUN` and splices them into later `run:` lines through `${{ needs.plan.outputs.* }}`. Only someone who can push a `claude/**` branch can set them, and that person can already run any workflow, so it grants nothing new; keep it that way if the trigger widens.
- **`window.__tide` exists only under `npm run dev`.** Production and desktop builds drop it (`import.meta.env.DEV` is false), so don't rely on it in captures of a built game.

## Accuracy audit

- 2026-12-03, at `ff86ed3`. Read `desktop/main.cjs`, `electron-builder.yml`, `vite.config.ts`, `index.html`, the three workflows, `src/save/storage.ts`, `src/save/migrate.ts` (`migrate`), `src/save/schema.ts` (`sanitizeSettings`), `src/game.ts` (`loadState`, the constructor, `importSave`), `src/ui/panel.ts` (`Panel.importSave`, `Panel.lootBanner`), `src/ui/satchel.ts` (`itemName`, `affixText`, `SatchelPane.render`, `SatchelPane.renderDetail`), `src/ui/glyphs.ts::glyph` and `src/ui/compare.ts` (`cmpSide`, `side`). Grepped `src/` and `index.html` (tests excluded) for `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval(`, `new Function`, `document.write`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `import.meta.env`, `process.env` and `Content-Security`, and the tracked tree for secret names and key-shaped strings; only `BUTLER_API_KEY` appears. Confirmed the absence of tokens against `docs/domain/user-model.md` and of a permission handler and CSP by reading `desktop/main.cjs` whole. Checked every code citation with `guard docs-check`. Raised F-041; added a cross-reference to F-030 without re-rating it.
- 2026-12-03, at `17f961b` (intake:document-authorization). The intro said the authorization doc was not written yet; it now links to it, and `related:` lists it. No other claim changed.
