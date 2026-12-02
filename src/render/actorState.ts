/** Which sprite loop (walk, attack, idle) an orc or vanguard plays, and how far into its clip, read from sim state. Read-only. */
import { wallX } from '../sim/wallLine';
import { ORC_FX } from '../data/orcs';
import { BARRICADE, ORC_WOB, VANGUARD } from '../data/balance';
import { engagedVanguard } from '../sim/vanguard';
import { Orc, SimState, Vanguard } from '../sim/state';
import { ActorState } from './sprites';

/** Which sprite loop an orc plays: it swings while at the wall or held by a vanguard (the same tests as the sim's orc step). */
export function orcState(s: SimState, o: Orc): ActorState {
  // a halted shaman casts and a halted war drummer drums (TB-087)
  const halt = o.kind === 'shaman' ? ORC_FX.shamanHalt : o.kind === 'drummer' ? ORC_FX.drummerHalt : 0;
  if (halt) return o.x <= wallX(o.y) + halt ? 'attack' : 'walk';
  if (o.x <= wallX(o.y) + o.r || engagedVanguard(s, o)) return 'attack';
  // TB-237: the stride clock stops with the feet, so a rider held in place would freeze mid-gallop
  return o.kind === 'wolfrider' && (s.run.fallen || o.pin > 0 || o.root > 0 || o.stun > 0) ? 'idle' : 'walk';
}

/** Seconds into an orc's sprite loop. `wob` starts at a random phase and advances ORC_WOB per sim second, so this runs at
 *  real speed, offset per orc. Adding wob to a clock instead played clips at 9x (TB-133). */
export const orcAnimT = (o: Orc): number => o.wob / ORC_WOB;

/** A vanguard swings while an orc is in reach, walks while it marches (TB-156), and otherwise holds its stance. */
export function vanState(s: SimState, v: Vanguard): ActorState {
  const reach = VANGUARD[v.type].reach;
  let near = false;
  s.orcs.forEach((o) => { if (!near && !o.dead && Math.hypot(o.x - v.x, o.y - v.y) < reach + o.r) near = true; });
  return near ? 'attack' : v.mv ? 'walk' : 'idle';
}

/**
 * Seconds into an attack clip, played once per sim swing at its real rate with its strike frame on the hit (TB-161).
 * `swingT` counts up from the last hit to `cd`; `strike` is where the blow lands in the clip (0..1); `dur` its length.
 * Before the hit the clip runs toward the strike; after it the follow-through plays out, then frame 0 holds.
 */
export function swingClipT(swingT: number, cd: number, dur: number, strike: number): number {
  const s = strike * dur, to = s - (cd - swingT);
  if (to >= 0) return Math.min(to, s);
  return s + swingT < dur ? s + swingT : 0;
}

/** Orc attack clip time from its swing timer; the strike sits at `strike` of the clip. */
export const orcSwingT = (o: Orc, dur: number, strike: number): number => swingClipT(o.swingT, BARRICADE.orcSwing, dur, strike);

/** Clock for an orc's current clip. A halted war drummer drums on a loop (`orc.drummer.attack`, TB-186): it halts out of
 *  reach, so its swing timer never runs and a swing-timed clip would freeze. Other attacks play once per swing. */
export const orcClipT = (o: Orc, st: ActorState, dur: number, strike: number, walkDur = 0, strideR = 0): number =>
  st === 'attack' && o.kind !== 'drummer' ? orcSwingT(o, dur, strike) : st === 'walk' && strideR > 0 ? strideT(o.walk, strideR * o.r, walkDur) : orcAnimT(o);

/** Seconds into a walk clip by ground covered (TB-236): one clip cycle (`dur` s) per `stride` world units walked. */
export const strideT = (walked: number, stride: number, dur: number): number => (stride > 0 ? (walked / stride) * dur : 0);
