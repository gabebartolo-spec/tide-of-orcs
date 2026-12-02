/** The barricade's damage, fall and regrowth (GDD, the only fail state, rule 1). Called by `step.ts`, `shaman.ts` and orc swings. */
import { BARRICADE } from '../data/balance';
import { EventBus } from './events';
import { SimState } from './state';
import { SET_FX } from '../data/lootTables';
import { gain } from './prestige';

/** Wall HP as a fraction of its maximum, floored at 0 (it can exceed 1 only if barHp does). */
export const barFrac = (s: SimState): number => Math.max(0, s.run.barHp / s.stats.barMax);

/** The wall takes a hit of `amount` HP at depth y, capped at `BARRICADE.maxHitFrac` of max HP per hit; a no-op once fallen.
 *  Pushes `barricadeHit`. Rootwarden's free rally fires once per run below its threshold. At 0 HP, Bulwark (once per run)
 *  regrows the wall to `bulwarkFrac` instead; otherwise the run falls: barHp 0, `fallen` set, best wave recorded and
 *  `barricadeFell` pushed with the fall's Heartwood (`gain()`, 0). */
export function barricadeHit(s: SimState, ev: EventBus, amount: number, y: number): void {
  const run = s.run;
  if (run.fallen) return; // a fallen wall takes no more hits: one fall per run (TB-216a)
  run.barHp -= Math.min(amount, BARRICADE.maxHitFrac * s.stats.barMax);
  ev.push({ t: 'barricadeHit', y, amount, frac: barFrac(s) });
  // Rootwarden 6: once per run, a wall below a quarter opens a window of free rallies
  if (s.stats.freeRally && !s.run.freeRallyUsed && run.barHp > 0 && barFrac(s) < SET_FX.freeRallyBelow) {
    s.run.freeRallyUsed = true; s.vanRespawn.fill(0); ev.push({ t: 'freeRally', secs: 0 }); // the fallen line returns at once (TB-167)
  }
  if (run.barHp > 0) return;
  if (s.stats.bulwark && !run.bulwarkUsed) {
    run.bulwarkUsed = true; run.barHp = s.stats.barMax * BARRICADE.bulwarkFrac;
    ev.push({ t: 'barricadeRegrow' });
    return;
  }
  run.barHp = 0; run.fallen = true;
  s.meta.bestWave = Math.max(s.meta.bestWave, run.wave);
  ev.push({ t: 'barricadeFell', wave: run.wave, kills: run.kills, runTime: run.runTime, heartwood: gain() });
}

/** Regrows the wall by stats.barRegen of max HP per second, capped at max. It does not check `fallen` itself; `step` returns
 *  early on a fallen run, so it is not called then. */
export function barricadeRegen(s: SimState, dt: number): void {
  const { run, stats } = s;
  if (stats.barRegen > 0 && run.barHp < stats.barMax) run.barHp = Math.min(stats.barMax, run.barHp + stats.barMax * stats.barRegen * dt);
}
