/** Seeded saves for the user-journey tests (intake:testing-user-flows), shared by the backend flow layer
 *  (`test/integration/flows/`) and the UI flow layer (`test/e2e/flows/`). Each builds on `craftedSaves.ts::baseSave()`, a valid
 *  current-version save, and sets only what the journey step needs, so a test starts in the state its step is about instead of
 *  playing up to it. Item uids, wave numbers and amounts differ from each other and from the fresh-game defaults, so a test can't
 *  pass because two values happen to match. Journeys: `docs/flows/user-flow.md`. */
import type { Item } from '../../src/data/loot';
import type { Save } from '../../src/save/schema';
import { FIELD } from '../../src/data/balance';
import { baseSave } from './craftedSaves';

/** The middle of the plain in sim coordinates: orcs cross it on their way to the wall. */
export const MID_PLAIN = { x: FIELD.w / 2, y: FIELD.h / 2 } as const;

/** Distinct values the fixtures use, exported so a test asserts against the same number it seeded. */
export const FLOW = {
  /** A standing run's wave in the boot journey. */
  savedWave: 7,
  /** One wave below Pull back (`PRESTIGE.voluntaryWave`, 12). */
  belowPullBack: 11,
  /** The first wave Pull back is offered at. */
  pullBackWave: 12,
  /** The first boss wave (`src/data/bosses.ts`, every 25). */
  bossWave: 25,
  /** The wave a fallen camp save ended at. */
  fallenWave: 14,
  /** Starlight left on the fallen camp save: enough for several Grove ranks. */
  starlight: 5000,
  /** Heartwood banked on the fallen camp save. */
  heartwood: 40,
  /** Sinew for the Bowyer (its first level costs 3 Heartwood and 10 sinew, `src/data/camp.ts`). */
  sinew: 50,
  /** A non-default volume, to tell a stored setting from the default. */
  volume: 0.35,
} as const;

/** Item uids on the seeded saves. */
export const UIDS = { spareBow: 'i701', wornQuiver: 'i702' } as const;

/** A spare, unequipped bow. */
export const spareBow = (): Item => ({ uid: UIDS.spareBow, base: 'ashwood-bow', slot: 'bow', rarity: 'rare', ilvl: 4, affixes: [{ id: 'might', value: 0.05 }] });

/** A standing run at `wave` (best wave raised to match). */
export function standingAt(wave: number): Save {
  const s = baseSave();
  s.run.wave = wave; s.meta.bestWave = wave;
  return s;
}

/** A standing run at the first boss wave with its boss not yet fought, so the boss button shows. */
export function bossReady(): Save {
  const s = standingAt(FLOW.bossWave);
  s.run.bossDone = 0;
  return s;
}

/** A standing wave-1 run whose bow is ranked up (Sharpened Tips 20, Quick Draw 8, Wide Volley 5), so an aimed arrow kills
 *  within seconds. A fresh bow lands its first kill only after about 18 s and the wall falls soon after, too slow for a journey. */
export function strongBow(): Save {
  const s = baseSave();
  s.run.levels = { root: 1, sharp: 20, draw: 8, wide: 5 };
  return s;
}

/** A standing run with the wall at `barHp`, for the wall-fall step (a wall at 1 HP falls to the first orc that reaches it). */
export function weakWall(barHp: number): Save {
  const s = baseSave();
  s.run.barHp = barHp;
  return s;
}

/** A fallen run with the wall at `barHp`: 0 is a wall that fell on a tick (`src/sim/barricade.ts`), above 0 a run pulled back. */
export function fallen(barHp: number): Save {
  const s = standingAt(FLOW.fallenWave);
  s.run.fallen = true; s.run.barHp = barHp;
  return s;
}

/** A fallen run ready for the Grove page: starlight for Grove ranks, Heartwood, sinew for the Bowyer, a spare bow in the satchel,
 *  and one earned achievement whose reward is a title (`first_blood`, title "Warden"). No Heartwood node is bought. */
export function campReady(): Save {
  const s = fallen(0);
  s.run.starlight = FLOW.starlight;
  s.meta.heartwood = FLOW.heartwood;
  s.meta.camp.mats.sinew = FLOW.sinew;
  s.meta.loot.items = [spareBow()];
  s.meta.loot.nextUid = 703;
  s.meta.lifetimeKills = 3;
  s.meta.ach.earned = ['first_blood'];
  return s;
}

/** `campReady` plus a worn quiver and the Heirloom Heartwood node (with its prerequisite), so the satchel offers "Make heirloom". */
export function heirloomReady(): Save {
  const s = campReady();
  s.meta.loot.items.push({ uid: UIDS.wornQuiver, base: 'hide-quiver', slot: 'quiver', rarity: 'common', ilvl: 2, affixes: [] });
  s.meta.loot.equipped = { quiver: UIDS.wornQuiver };
  s.meta.hwLevels = { hw_fortune: 2, hw_heirloom: 1 };
  return s;
}

/** Stored save text that is not JSON: `readSave` fails to parse it, so the game boots fresh with writes blocked (F-035). */
export const UNREADABLE_SAVE = '{"version": 18, "run": not json';

/** A save whose `meta.ach` is present but lacks `earned`: it loads, then the achievement sweep throws (F-026). */
export function partialNested(): Save {
  const s = baseSave();
  delete (s.meta.ach as { earned?: unknown }).earned;
  return s;
}
