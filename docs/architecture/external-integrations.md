---
command: intake:document-integrations
verified: b600895
sources:
  - desktop/main.cjs
  - electron-builder.yml
  - .github/workflows/*.yml
  - vite.config.ts
  - public/manifest.webmanifest
  - src/main.ts
  - src/audio/engine.ts
  - src/render/sprites.ts
  - src/data/achievements.ts
  - src/ui/panel.ts
  - src/ui/fullscreen.ts
  - meshy_output/*.sh
  - tools/*.mjs
  - tools/trailer/*.mjs
  - tools/sfx-master.sh
related: [architecture/file-tree.md, architecture/data-model.md, intake-existing-docs.md, architecture/api-reference.md, security/security.md, operations/configuration.md, operations/analytics-events.md, system-description.md]
---
# External Integrations

This is a catalog of everything outside the repo that the game, its build and its developer tools talk to. At runtime the game calls no third-party service: it has no server, no accounts, no analytics and no network API, and every request it makes goes to its own origin. The integrations that matter are the hosts it ships on (itch.io in the browser, an Electron shell for a Windows desktop build), the CI that builds and publishes it, and the art tools people and agents run by hand.

**Sources of truth (read these if this doc and the code disagree):**
- `desktop/main.cjs`: the Electron shell, its `app://tide` protocol and window security options
- `electron-builder.yml`: the Windows desktop package for a Steam depot
- `.github/workflows/itch.yml`: the itch.io release through butler and its secret
- `.github/workflows/ci.yml`, `.github/workflows/balance-batch.yml`: CI checks and the balance batch runner
- `src/audio/engine.ts::AudioEngine`, `src/render/sprites.ts::Sprites`: the two asset loaders whose fallback behaviour matters most
- `meshy_output/run_props.sh`, `meshy_output/run_img.sh`: the only scripts in the repo that call a paid API

> Persistence (localStorage keys, the save, the Electron `userData` folder) is in [data-model.md](data-model.md). Where each folder lives is in [file-tree.md](file-tree.md). The owner docs `docs/RELEASE.md` (itch setup and channels) and `docs/ART-STYLE.md` §Asset pipeline (how each art tool is used) cover the manual steps; [intake-existing-docs.md](../intake-existing-docs.md) records where they disagree with each other.

## Topology

```mermaid
flowchart TB
  subgraph client["Player's machine"]
    web["Browser page (index.html, src/main.ts)"]
    shell["Electron shell (desktop/main.cjs)"]
    ls[("localStorage")]
    os["OS default browser / handler"]
  end
  subgraph hosts["Static hosting"]
    itch["itch.io HTML5 page (dist/)"]
    appproto["app://tide (dist/ inside the package)"]
  end
  subgraph build["Build and release (GitHub)"]
    gha["GitHub Actions: ci.yml, balance-batch.yml, itch.yml"]
    broth["broth.itch.zone (butler download)"]
    devpack["Developer machine: npm run desktop:pack"]
    steamdepot["release/win-unpacked/ (SteamPipe depot, uploaded by hand)"]
  end

  web -- "GET same-origin: build.json, sprites/, audio/, decor/, items/" --> itch
  shell -- "protocol.handle('app')" --> appproto
  shell -- "loadURL app://tide/index.html" --> web
  web -- "getItem / setItem" --> ls
  shell -. "setWindowOpenHandler: shell.openExternal" .-> os
  gha -- "curl LATEST" --> broth
  gha -- "butler push dist (BUTLER_API_KEY)" --> itch
  devpack -. "electron-builder --win dir" .-> steamdepot
```

Solid edges are direct calls; dotted edges are paths that exist in code but that nothing in the repo triggers today (no link opens a window) or that run by hand. Developer tooling (Meshy, Playwright and Chrome, ffmpeg, the hand-run art tools) is left out of the diagram and listed under its own heading.

## Integration summary

| Integration | SDK / package | Side | Configured in | Credentials live in |
|---|---|---|---|---|
| Electron desktop shell | `electron` ^45.2.1 (devDependency) | client, desktop runtime | `desktop/main.cjs` | none |
| Steam (packaging only) | `electron-builder` ^26.18.0 (devDependency); no Steamworks SDK | build, by hand | `electron-builder.yml` | none in repo; the depot upload happens outside it |
| Same-origin static assets (itch.io or `app://`) | browser `fetch`, `Image`, `Audio` | client | `vite.config.ts` (`base: './'`) | none |
| Browser platform APIs | Web Audio, Clipboard, Fullscreen, Web App Manifest | client | `src/audio/engine.ts`, `src/ui/panel.ts`, `src/ui/fullscreen.ts`, `public/manifest.webmanifest` | none |
| GitHub Actions | `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4`, `actions/download-artifact@v4` | build/CI | `.github/workflows/*.yml` | the workflow's `GITHUB_TOKEN` (`balance-batch.yml` `collect` job) |
| itch.io via butler | butler, downloaded at `LATEST` | build/CI | `.github/workflows/itch.yml` | GitHub Actions secret `BUTLER_API_KEY` |
| Meshy | `meshy-cli@0.4.0` through `npm exec` | developer tooling | `meshy_output/run_props.sh`, `meshy_output/run_img.sh` | the CLI's "Meshy device login"; where it is stored is unknown from the repo |
| Playwright and local Chrome (DevTools protocol) | `playwright` (not in `package.json`); Chrome at a fixed Windows path | developer tooling | `tools/*.mjs`, `tools/trailer/*.mjs` | none |
| ffmpeg / ffprobe | system binaries | developer tooling | `tools/sfx-master.sh` | none |
| Tripo, ElevenLabs, Suno, Cascadeur | none (no code) | developer tooling, by hand | `docs/ART-STYLE.md` §Asset pipeline | not in the repo |

## Runtime integrations

## Electron desktop shell
**What it is.** The desktop build runs the same web bundle inside Electron (`electron` ^45.2.1, a devDependency; `package.json` `main` is `desktop/main.cjs`). `npm run desktop` builds and opens it; `npm run desktop:pack` packages it (see "Steam" below).

**Where it is initialized / configured.** `desktop/main.cjs`. It pins `userData` to `<appData>/tide-of-orcs` before the app is ready, and registers the `app` scheme as privileged (`standard`, `secure`, `supportFetchAPI`). `desktop/main.cjs::serve` answers every `app://` request from `dist/`: it decodes the path, defaults to `index.html`, returns 403 for a path that normalizes outside `dist/`, and returns 404 when `net.fetch` of the file fails, so a missing optional file behaves as it does on a static host. `desktop/main.cjs::open` creates a 1280x800 window (minimum 960x600) with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, no preload script, and `backgroundThrottling` left on, then loads `app://tide/index.html`.

**Integration points.** `will-navigate` cancels any navigation whose URL does not start with `app://tide`. `setWindowOpenHandler` denies every new window and passes its URL to `shell.openExternal` with no scheme or host check (F-030). The page has no link or `window.open` call, so nothing reaches that handler today. `window-all-closed` quits the app.

**Credentials / setup.** None. No IPC channel or preload exposes Node to the page.

## Steam (packaging only)
**What it is.** The intended desktop store. The repo only produces the folder a SteamPipe depot uploads; it has no Steamworks SDK or binding, and nothing in the shell talks to the Steam client. `docs/HANDOFF.md` and `CLAUDE.md` disagree on whether Steam is planned ([intake-existing-docs.md](../intake-existing-docs.md)).

**Where it is initialized / configured.** `electron-builder.yml`: `appId`, `productName`, `win.target: dir` (no installer, unsigned), `icon: desktop/icon.png`, output under `release/`, `electronLanguages: [en-US]`, packaging `desktop/main.cjs`, `dist/**` (without source maps) and `package.json`.

**Integration points.** `src/data/achievements.ts::steamName` maps an achievement id to a Steam API name (`ACH_` plus the id upper-cased), and only its test calls it (F-031). Achievements stay inside the save.

**Credentials / setup.** None in the repo. The depot upload itself is not scripted here.

## Same-origin static assets (itch.io or app://)
**What it is.** Every runtime request goes to the page's own origin: the itch.io HTML5 host in the browser, `app://tide` on the desktop. Vite builds with `base: './'` (`vite.config.ts`) so the same `dist/` works at both.

**Where it is initialized / configured.** Each loader builds its URL from `import.meta.env.BASE_URL` or a relative path.

**Integration points.**
- `src/main.ts` fetches `./build.json` (written into `dist/` only by `.github/workflows/itch.yml`) and shows its tag and sha in the footer; any failure is caught and ignored.
- `src/render/sprites.ts::Sprites.load` fetches `sprites/atlas.json` (`src/render/sprites.ts::ATLAS_URL`), then decodes the sheets it names, from `sprites/half/` on the cheap quality tier. A failed atlas returns `false` and the vector draws stay; a failed sheet drops only its own animations.
- `src/audio/engine.ts::AudioEngine.load` fetches each cue from `./audio/`, OGG first where the browser plays Vorbis, then MP3, and caches `null` for a cue that fails, which then plays as silence. On the phone tier music and ambience stream through `new Audio(...)` elements (`AudioEngine.stream`), and a blocked or missing file stays silent.
- Decor, camp, tree, flipbook, wave-strip and item-icon images load through `new Image()` (for example `src/render/ground.ts::loadDecor`, `src/render/camp.ts::img`, `src/ui/glyphs.ts`); an image that never loads is never drawn.

**Credentials / setup.** None. No request carries a cookie, token or header the code sets.

## Browser platform APIs
**What it is.** Local browser features the game uses. None leaves the machine.

**Where it is initialized / configured.** Web Audio in `src/audio/engine.ts::AudioEngine.prepare`. The web app manifest in `public/manifest.webmanifest` (fullscreen display, landscape, icons); there is no service worker, so the game has no offline cache.

**Integration points.** Save export writes the save string to the clipboard with `navigator.clipboard?.writeText` in `src/ui/panel.ts::Panel.initSettings`, ignoring a refusal (the string also stays selected in the text box). In dev builds only, the same method offers the local run log as a downloaded JSON file. `src/ui/fullscreen.ts::enterFullscreen` calls `requestFullscreen` when the browser has it. Storage keys are in [data-model.md](data-model.md).

**Credentials / setup.** None.

## Build-time integrations

## GitHub Actions
**What it is.** CI for every push to `main` and every pull request, the balance batch runner, and the itch release.

**Where it is initialized / configured.** `.github/workflows/ci.yml`, `.github/workflows/balance-batch.yml`, `.github/workflows/itch.yml`. All three run on `ubuntu-latest` with Node 22, `npm ci` and `ELECTRON_SKIP_BINARY_DOWNLOAD: 1`.

**Integration points.**
- `ci.yml`: the PR gate. Job `check`: lint, test (unit and integration), `npm audit --omit=dev --audit-level=high`, a 30-minute greedy balance run, build. Job `e2e`: installs Chromium (`npx playwright install --with-deps chromium`) and runs `npm run test:e2e`. Both run on every PR and every push to main; nothing runs on a schedule.
- `balance-batch.yml`: triggered by a push to a `claude/**` branch that changes `sim/batches/RUN`. A `plan` job reads the jobs file and seeds, a matrix `run` job (up to 20 in parallel, 300-minute timeout) uploads each label's output as an artifact, and a `collect` job downloads them, writes `sim/results/<name>/`, commits as `github-actions[bot]` and pushes with up to three rebase retries.
- `itch.yml`: see below.

**Credentials / setup.** `balance-batch.yml` `collect` declares `permissions: { contents: write }` and pushes with the workflow's own token. No other secret is read except `BUTLER_API_KEY`.

## itch.io via butler
**What it is.** The web release. butler uploads `dist/` to the itch.io project `veniceissinking/elves-vs-orcs` (the `ITCH_TARGET` env value in the workflow).

**Where it is initialized / configured.** `.github/workflows/itch.yml`, triggered by tags `m[0-9]*` and `v*` or by hand with a `channel` input (default `html5-dev`). It runs lint and tests, builds, writes `dist/build.json` (tag, short sha, date), then downloads butler from `broth.itch.zone` at version `LATEST` and runs `butler push dist "${ITCH_TARGET}:${CHANNEL}" --userversion "${GITHUB_REF_NAME}"`. With no input, a `v*` tag goes to `html5` and any other ref to `html5-dev`. The input is free text, so other channels (`docs/RELEASE.md` names `mobile-test`) are reachable by hand.

**Integration points.** One upload per run. The butler download is not pinned or checksummed (F-032).

**Credentials / setup.** The GitHub Actions secret `BUTLER_API_KEY`, exposed only to the push step's environment. `docs/RELEASE.md` covers generating the key and the itch page settings.

## Developer tooling (not part of the runtime)

## Meshy
**What it is.** Text-to-3D, text-to-image and image-to-3D generation for the loot item models and path art. The approved models become the item icons under `public/items/` (see [file-tree.md](file-tree.md)).

**Where it is initialized / configured.** `meshy_output/run_props.sh` (text-to-3D preview and refine) and `meshy_output/run_img.sh` (text-to-image, then image-to-3D) run `meshy-cli@0.4.0` through `npm exec --yes`, reading prompts from `meshy_output/prompts.json` and `meshy_output/img_prompts.json`. Options set in the scripts include `--target-formats glb`, `--texture-resolution 2k`, `--enable-pbr false`, smart topology with a 3000-triangle target on the image route, and a fixed `--operation-id` per job.

**Integration points.** Each create is sent once: its `*_create.json` marker skips it on a rerun and is deleted when the create returns no id. The scripts then wait for the task (600 s for images, 1200 s for models), save the task record as `meshy_output/task_<item>_<mode>.json`, print status and credits, and download the outputs. Those committed task records keep Meshy's signed download links (F-029).

**Credentials / setup.** The scripts say they need "the Meshy device login". No key or env var appears in the repo; where the CLI keeps its login is unknown from the repo. Every job spends credits and needs the director's written yes (`CLAUDE.md` §External tools).

## Playwright and local Chrome
**What it is.** Capture and measurement scripts that drive the dev build in a browser.

**Where it is initialized / configured.** Each of the 14 `tools/*.mjs` scripts starts Chrome from `C:/Program Files/Google/Chrome/Application/chrome.exe` with `--remote-debugging-port` and a temporary profile, then speak the DevTools protocol over `new WebSocket` to `127.0.0.1`, against a dev server on a fixed `localhost` port. `tools/trailer/rig.mjs`, `rig2.mjs`, `captions.mjs` and `captions2.mjs` load `playwright` instead (locally, else from `/opt/node-tools/node_modules/playwright`) and launch headless Chromium. `playwright` is not in `package.json`, as [file-tree.md](file-tree.md) notes.

**Integration points.** Local only: screenshots, frame timings and trailer captures written to disk.

**Credentials / setup.** None. They need a local Chrome or Playwright install and a running dev server.

## ffmpeg
**What it is.** Mastering of raw ElevenLabs takes into the game's sound format.

**Where it is initialized / configured.** `tools/sfx-master.sh` trims silence, measures loudness with `ebur128`, applies one gain to -16 LUFS with a limiter, and writes OGG Vorbis 160 kb/s plus MP3 128 kb/s. It needs `ffmpeg`, `ffprobe` and `python3` on the path.

**Integration points.** Files in, files out under `public/audio/`. It calls no API.

**Credentials / setup.** None.

## Tripo, ElevenLabs, Suno, Cascadeur
**What it is.** Paid or desktop art tools for 3D models, sound effects and voices, music, and hand-keyed animation. The repo has no code that calls any of them: people (or agents in Tripo Studio) run them by hand and commit the output under `public/`, or feed it to the Blender scripts under `.claude/skills/mixamo-animate/scripts/`, which this doc does not cover. `docs/ART-STYLE.md` §Asset pipeline owns how each is used.

**Credentials / setup.** None in the repo. Spend needs the director's written yes (`CLAUDE.md` §External tools).

## Gotchas for implementers
- **Everything fails open to silence or vector art.** A missing atlas, sheet, image or sound never throws to the player; the game falls back without telling anyone. A broken asset path shows up only as a missing sprite or sound, so check the network panel.
- **`build.json` exists only in itch builds.** The local build and the desktop package have no `dist/build.json`, so the footer stays empty there; that is expected, not a bug.
- **The desktop origin is `app://tide`, not `file://`.** Build asset URLs from `BASE_URL` as the loaders do; a request whose path normalizes outside `dist/` gets 403.
- **Adding a link needs F-030 first.** Any `<a target="_blank">` or `window.open` in the desktop build goes straight to `shell.openExternal` unchecked.
- **Steam achievements are not wired.** `steamName` names them, but nothing reports them (F-031).
- **The release job runs whatever butler `LATEST` is that day** with the itch key in its environment (F-032).
- **Meshy task records are committed with live download links** (F-029). Strip the link fields before committing a new one.

## Accuracy audit
- 2026-12-03, at `b600895`: read `package.json`, `desktop/main.cjs`, `electron-builder.yml`, `vite.config.ts`, the three workflows, `public/manifest.webmanifest`, `meshy_output/run_props.sh`, `meshy_output/run_img.sh`, `tools/sfx-master.sh` and the imports and spawn lines of every `tools/*.mjs` and `tools/trailer/*.mjs`. Grepped `src/` (tests excluded) for `fetch(`, URLs, `window.open`, `WebSocket`, `XMLHttpRequest`, `sendBeacon`, `new Image`, `new Audio`, `AudioContext`, `navigator.clipboard`, `requestFullscreen`, Steam and analytics names, and found no off-origin request. Checked each cited symbol (`serve`, `open`, `Sprites.load`, `ATLAS_URL`, `AudioEngine.load`, `AudioEngine.stream`, `AudioEngine.prepare`, `loadDecor`, `img`, `Panel.initSettings`, `enterFullscreen`, `steamName`) by grep, and the callers of `steamName` (its test only). Counted the signed links in `meshy_output/task_*.json` with a script, without printing any signature. Searched the tree for key-shaped strings; the only credential named anywhere is the secret name `BUTLER_API_KEY`, and no secret value appears in this doc. Raised F-029, F-030, F-031 and F-032.
