/** Prestige: the voluntary pull-back, the specialisation path pick and Replant, which starts a fresh run and keeps the tree,
 *  banked starlight and all meta. Called through `src/game.ts`. */
import { PRESTIGE } from '../data/balance';
import { EventBus } from './events';
import { SimState, createState, freshRun, recompute } from './state';
import { hwRank, startRun } from './heartwood';

import { HW_FX } from '../data/heartwood';
import { growHeirloom } from './loot';
import { PathId, isPath } from '../data/paths';

/** Heartwood a fall or a voluntary replant pays: none since TB-171. Only cleared bosses pay Heartwood. */
export const gain = (): number => PRESTIGE.fallGain;
/** Voluntary replant: from wave 12 while the wall still stands. Forced replant: whenever the wall has fallen. */
export const canReplant = (s: SimState): boolean => s.run.fallen || (s.run.wave >= PRESTIGE.voluntaryWave);

/** Voluntary replant mid-run (TB-136): from wave 12 the elf may leave a standing wall. The run ends as a fall does, so
 *  the summary and the Grove page follow, and Heartwood is the same as a fall at this wave. */
export const canPullBack = (s: SimState): boolean => !s.run.fallen && s.run.wave >= PRESTIGE.voluntaryWave;

/** Ends a standing run by choice (from wave 12): marks it fallen, records the best wave and pushes `barricadeFell` with
 *  `chosen: true`. Returns false when `canPullBack` says no. */
export function pullBack(s: SimState, ev: EventBus): boolean {
  if (!canPullBack(s)) return false;
  s.run.fallen = true; s.meta.bestWave = Math.max(s.meta.bestWave, s.run.wave);
  ev.push({ t: 'barricadeFell', wave: s.run.wave, kills: s.run.kills, runTime: s.run.runTime, heartwood: gain(), chosen: true });
  return true;
}

/** Pick the specialisation path (TB-193a) on the Replant screen, while the run has fallen; null clears it. The pick carries
 *  into the next run and can change at every Replant. Its branch nodes become buyable at once. */
export function choosePath(s: SimState, path: PathId | null): boolean {
  if (!s.run.fallen || (path !== null && !isPath(path)) || s.run.path === path) return false;
  s.run.path = path; recompute(s);
  return true;
}

/** tier: the boss tier the next run plays at (TB-148), clamped to those unlocked; the highest unlocked if omitted.
 *  path: the next run's specialisation (TB-193a); the one already chosen if omitted. */
export function replant(s: SimState, ev: EventBus, tier = s.meta.tier, path: PathId | null = s.run.path ?? null): number {
  if (!canReplant(s)) return 0;
  const hw = gain(), forced = s.run.fallen;
  s.meta.heartwood += hw; s.meta.prestiges++; s.meta.bestWave = Math.max(s.meta.bestWave, s.run.wave);
  if (hwRank(s.meta, 'hw_heirloom')) growHeirloom(s.meta.loot, HW_FX.heirloomIlvl);
  // The Grove tree and banked starlight carry into the next run (TB-136): the tree is bought only between runs
  const levels = s.run.levels, starlight = s.run.starlight;
  s.run = freshRun(); s.run.levels = levels; s.run.starlight = starlight; s.run.path = isPath(path) ? path : null;
  s.run.tier = typeof tier === 'number' && !Number.isNaN(tier) ? Math.max(1, Math.min(s.meta.tier, Math.floor(tier))) : s.meta.tier;   // a non-number tier takes the highest unlocked (F-045)
  s.orcs.clear(); s.shots.clear(); s.vans.clear(); s.zones.clear();
  // run-only set and mythic state starts over with the run
  s.knifeN = 0; s.vanRespawn.length = 0; s.fangN = 0;
  // companions start the run fresh at their createState posts (TB-216a)
  const fresh = createState(); s.wolf = fresh.wolf; s.fox = fresh.fox; s.hawk = fresh.hawk; s.pack.length = 0;
  s.run.barHp = 0; startRun(s);
  ev.push({ t: 'replant', heartwood: hw, forced });
  return hw;
}

