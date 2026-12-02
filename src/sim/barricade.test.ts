/** Characterization tests (intake:testing-features): wall damage, fall, Bulwark, regen and Rootwarden's free rally in
 *  `barricade.ts`. F-040 is the free-rally window the satchel text promises and the code does not have. */
import { describe, expect, it } from 'vitest';
import { EventBus, SimEvent } from './events';
import { SimState, createState, recompute } from './state';
import { barFrac, barricadeHit, barricadeRegen } from './barricade';
import { hurtVanguard, vanguardStep } from './vanguard';
import { BARRICADE, VANGUARD } from '../data/balance';
import { SET_FX } from '../data/lootTables';

const SEED = 53;
const kinds = (ev: EventBus): string[] => ev.drain().map((e: SimEvent) => e.t);

describe('barFrac', () => {
  it('is barHp over barMax, floored at 0', () => {
    const s = createState(SEED); s.run.barHp = s.stats.barMax / 4; expect(barFrac(s)).toBe(0.25);
    s.run.barHp = -10; expect(barFrac(s)).toBe(0);
  });
});

describe('barricadeHit', () => {
  it('caps one hit at BARRICADE.maxHitFrac of max HP and pushes barricadeHit with the raw amount', () => {
    const s = createState(SEED), ev = new EventBus(), max = s.stats.barMax;
    barricadeHit(s, ev, max * 10, 123);
    expect(s.run.barHp).toBeCloseTo(max * (1 - BARRICADE.maxHitFrac));
    expect(ev.drain()).toEqual([{ t: 'barricadeHit', y: 123, amount: max * 10, frac: 1 - BARRICADE.maxHitFrac }]);
  });
  it('is a no-op once the run has fallen', () => {
    const s = createState(SEED), ev = new EventBus(); s.run.fallen = true; s.run.barHp = 5;
    barricadeHit(s, ev, 3, 0); expect(s.run.barHp).toBe(5); expect(ev.drain()).toEqual([]);
  });
  it('at 0 HP the run falls: barHp 0, best wave recorded, barricadeFell with 0 Heartwood and no chosen flag', () => {
    const s = createState(SEED), ev = new EventBus(); s.run.wave = 7; s.run.kills = 4; s.run.runTime = 61; s.run.barHp = 1;
    barricadeHit(s, ev, 5, 0);
    expect(s.run.fallen).toBe(true); expect(s.run.barHp).toBe(0); expect(s.meta.bestWave).toBe(7);
    expect(ev.drain()[1]).toEqual({ t: 'barricadeFell', wave: 7, kills: 4, runTime: 61, heartwood: 0 });
  });
  it('Bulwark regrows the wall to bulwarkFrac once per run, then the next 0 HP falls', () => {
    const s = createState(SEED), ev = new EventBus(); s.stats.bulwark = true; s.run.barHp = 1;
    barricadeHit(s, ev, 5, 0);
    expect(s.run.fallen).toBe(false); expect(s.run.bulwarkUsed).toBe(true); expect(s.run.barHp).toBe(s.stats.barMax * BARRICADE.bulwarkFrac);
    expect(kinds(ev)).toEqual(['barricadeHit', 'barricadeRegrow']);
    s.run.barHp = 1; barricadeHit(s, ev, 5, 0);
    expect(s.run.fallen).toBe(true); expect(kinds(ev)).toEqual(['barricadeHit', 'barricadeFell']);
  });
});

describe('barricadeRegen', () => {
  it('adds barRegen × max per second, capped at max', () => {
    const s = createState(SEED), max = s.stats.barMax; s.stats.barRegen = 0.1; s.run.barHp = max / 2;
    barricadeRegen(s, 1); expect(s.run.barHp).toBeCloseTo(max * 0.6);
    barricadeRegen(s, 100); expect(s.run.barHp).toBe(max);
  });
  it('does nothing with no regen', () => {
    const s = createState(SEED); s.stats.barRegen = 0; s.run.barHp = 10; barricadeRegen(s, 5); expect(s.run.barHp).toBe(10);
  });
});

describe('Rootwarden free rally', () => {
  /** A run with Muster's full line on the field and Rootwarden 6 worn (stats set directly: gear is not the unit here). */
  function lined(): { s: SimState; ev: EventBus } {
    const s = createState(SEED), ev = new EventBus();
    s.run.levels.muster = 1; recompute(s); s.stats.freeRally = 1;
    vanguardStep(s, ev, 0.02); ev.drain();
    return { s, ev };
  }
  const lineCount = (s: SimState): number => { let n = 0; s.vans.forEach((v) => { if (v.line) n++; }); return n; };
  /** Drops the wall below freeRallyBelow without felling it. */
  const trigger = (s: SimState, ev: EventBus): void => { s.run.barHp = 0.3 * s.stats.barMax; barricadeHit(s, ev, 0.1 * s.stats.barMax, 0); };

  it('fires once per run below a quarter: zeroes pending respawn timers and pushes freeRally with secs 0', () => {
    const { s, ev } = lined(); s.vanRespawn.push(5, 7);
    expect(SET_FX.freeRallyBelow).toBe(0.25);
    trigger(s, ev);
    expect(s.run.freeRallyUsed).toBe(true); expect(s.vanRespawn).toEqual([0, 0]);
    expect(ev.drain()).toContainEqual({ t: 'freeRally', secs: 0 });
    trigger(s, ev); expect(ev.drain().some((e) => e.t === 'freeRally')).toBe(false);
  });
  it('does not fire when the hit fells the wall', () => {
    const { s, ev } = lined(); s.run.barHp = 1; barricadeHit(s, ev, 5, 0);
    expect(s.run.freeRallyUsed).toBe(false); expect(s.run.fallen).toBe(true);
  });

  // F-040: the satchel text and BALANCE promise free rallies for 10 s; the code returns the fallen line once, at once
  it('F-040 current: a line vanguard that falls right after the trigger waits its full respawn', () => {
    const { s, ev } = lined(), cap = s.stats.vanCap; trigger(s, ev); ev.drain();
    let first: Parameters<typeof hurtVanguard>[2] | null = null; s.vans.forEach((v) => { if (v.line && !first) first = v; });
    hurtVanguard(s, ev, first!, 1e9);
    expect(s.vanRespawn).toEqual([VANGUARD.respawn * s.stats.vanRespawn]);
    vanguardStep(s, ev, 1);
    expect(lineCount(s)).toBe(cap - 1);
    expect(ev.drain().some((e) => e.t === 'vanguardRallied')).toBe(false);
  });
  it.fails('F-040 intended: a line vanguard that falls within 10 s of the trigger returns at once', () => {
    const { s, ev } = lined(), cap = s.stats.vanCap; trigger(s, ev);
    vanguardStep(s, ev, 1); ev.drain();
    let first: Parameters<typeof hurtVanguard>[2] | null = null; s.vans.forEach((v) => { if (v.line && !first) first = v; });
    hurtVanguard(s, ev, first!, 1e9);
    vanguardStep(s, ev, 0.02);
    expect(lineCount(s)).toBe(cap);
  });
});
