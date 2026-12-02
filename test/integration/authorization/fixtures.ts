/** Fixtures for the authorization matrix (intake:testing-authorization, docs/security/authorization.md). The game has one
 *  principal, the local player, and no credentials, so each matrix column is a game state. Every state is entered through the
 *  real entry points: a save is written to the in-memory localStorage double, `GameController` boots from it (the real load
 *  path), and the controller's own intents move it on (`summonBoss` into a boss wave, `pullBack` into a fallen run). No test
 *  writes `state` fields directly.
 *
 *  Two save columns need a second step outside the controller, each named where it happens:
 *  - noSave: the key is removed from storage after boot, as another tab's wipe or the browser's "clear site data" does.
 *  - load-failed: a second boot over an unreadable save sets the module-level load-failed flag (`src/save/storage.ts`) the way
 *    a real boot does; the first controller, which holds the fixture game, is the one under test. The app builds one
 *    controller, so this pairing exists only in the test; the flag is the column. */
import { GameController } from '../../../src/game';
import { exportSave, SAVE_KEY } from '../../../src/save/storage';
import { freshMeta, freshRun } from '../../../src/sim/state';
import { freshAchMeta } from '../../../src/sim/achievements';
import type { Save } from '../../../src/save/schema';
import { CURRENT_VERSION } from '../../../src/save/schema';
import type { MemoryStorage } from '../../helpers/memoryStorage';
import { freshController } from '../../helpers/controller';

/** Run-state columns of the matrix. */
export type RunCol = 'standing' | 'boss-wave' | 'fallen';
/** Save-state columns of the matrix. */
export type SaveCol = 'noSave' | 'saved' | 'load-failed';
export const RUN_COLS: readonly RunCol[] = ['standing', 'boss-wave', 'fallen'];
export const SAVE_COLS: readonly SaveCol[] = ['noSave', 'saved', 'load-failed'];

/** Item uids in the fixture satchel. They share no number with any other id in the fixtures (seeds, waves, nextUid). */
export const UID = { worn: 'i9041', spare: 'i9052', locked: 'i9063', missing: 'i9074' } as const;
/** Seeds for the controllers in one test; distinct from the helper's SEEDS and from every uid. */
export const SEED = { main: 4111, second: 4222, third: 4333 } as const;
/** Fixture wave: at or past PRESTIGE.voluntaryWave (12) and with one boss wave unlocked (BOSS_WAVE.every 25) and unspent. */
export const WAVE_HIGH = 25;
/** A wave below PRESTIGE.voluntaryWave, for the deny half of the pull-back and Replant cells. */
export const WAVE_LOW = 5;
/** A stored save that does not parse: boot backs it up and blocks writes. */
export const UNREADABLE_SAVE = '{not json';
/** A URL whose scheme is not https, for the window-open rows (F-030). */
export const NON_HTTPS_URL = 'ftp://example.invalid/file';
/** An https URL, the kind of link the shell is meant to open. */
export const HTTPS_URL = 'https://example.invalid/page';

/** Deep partial for save overrides. */
type Over<T> = { [K in keyof T]?: T[K] extends object ? Over<T[K]> | T[K] : T[K] };

/** The fixture save: wave 25, one boss ready, a large starlight and Heartwood balance, camp materials, three items (one worn,
 *  one spare, one locked), Glimmer, a checkpoint of 25 (so a Replant restarts at wave 25), and two earned achievements, one a
 *  title (`slain_100`) and one a cosmetic (`slain_1k`, `trail_leaf`). `first_fall` is not earned, so OP-008 can award it. */
export function baseSave(over: { run?: Over<Save['run']>; meta?: Over<Save['meta']> } = {}): Save {
  const run = { ...freshRun(), wave: WAVE_HIGH, bossDone: 0, starlight: 1_000_000, ...(over.run ?? {}) } as Save['run'];
  const meta0 = freshMeta();
  const meta = {
    ...meta0, heartwood: 400, bestWave: WAVE_HIGH, checkpoint: WAVE_HIGH, tier: 3,
    camp: { levels: {}, mats: { sinew: 60 } },
    loot: {
      ...meta0.loot, glimmer: 5000, nextUid: 9100,
      items: [
        { uid: UID.worn, base: 'ashwood-bow', slot: 'bow', rarity: 'rare', ilvl: 20, affixes: [{ id: 'might', value: 0.06 }, { id: 'haste', value: 0.05 }] },
        { uid: UID.spare, base: 'hide-quiver', slot: 'quiver', rarity: 'common', ilvl: 12, affixes: [{ id: 'reach', value: 0.04 }] },
        { uid: UID.locked, base: 'moss-cloak', slot: 'cloak', rarity: 'common', ilvl: 12, affixes: [{ id: 'keen', value: 0.02 }], locked: true },
      ],
      equipped: { bow: UID.worn },
    },
    ach: { ...freshAchMeta(), earned: ['slain_100', 'slain_1k'] },
    ...(over.meta ?? {}),
  } as Save['meta'];
  return { version: CURRENT_VERSION, savedAt: 1_600_000_000_000, run, meta, settings: { volume: 0.7, reducedMotion: null, numberFormat: 'short', textScale: 1 } };
}

/** The save as an export string, as Settings › Export produces it. */
export const importString = (s: Save): string => exportSave(s);

/** Writes `save` under SAVE_KEY and boots a controller from it (the load-failed flag is cleared first). */
export function bootFrom(storage: MemoryStorage, save: Save, seed: number = SEED.main): GameController {
  storage.setItem(SAVE_KEY, JSON.stringify(save));
  return freshController(seed);
}

/** Moves a booted standing controller into a run column through its own intents. Throws when the intent refuses. */
export function enterRun(g: GameController, col: RunCol): GameController {
  if (col === 'boss-wave' && !g.summonBoss()) throw new Error('fixture: summonBoss refused');
  if (col === 'fallen' && !g.pullBack()) throw new Error('fixture: pullBack refused');
  return g;
}

/** A controller in run column `run` and save column `save`, built from `save0` (the fixture save by default). */
export function cell(storage: MemoryStorage, run: RunCol, save: SaveCol, save0: Save = baseSave()): GameController {
  const g = enterRun(bootFrom(storage, save0), run);
  if (save === 'noSave') storage.removeItem(SAVE_KEY);
  if (save === 'load-failed') { storage.setItem(SAVE_KEY, UNREADABLE_SAVE); new GameController(SEED.second); }
  return g;
}
