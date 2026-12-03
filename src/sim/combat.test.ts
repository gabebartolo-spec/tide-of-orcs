/** Characterization tests (intake:testing-features): the small combat helpers in `combat.ts` (shot enchantment rolls, damage
 *  taken multipliers, poison, ground zones, nearest orc). */
import { describe, expect, it } from 'vitest';
import { FX, addZone, nearestOrc, poisonOrc, rollFx, takenMult } from './combat';
import { Orc, SimState, createState } from './state';
import { spawnOrc } from './step';
import { Rng } from './rng';
import { SET_FX } from '../data/lootTables';
import { PATH_FX } from '../data/paths';

const SEED = 83;
/** An Rng that returns the given draws in order (then 0.5), counting the draws taken. */
function seq(...xs: number[]): Rng & { taken: number } {
  const r = { seed: 0, taken: 0, next(): number { return xs[r.taken++] ?? 0.5; } }; return r;
}
const orc = (s: SimState, x: number, y: number): Orc => { const o = spawnOrc(s, 'grunt', y)!; o.x = x; o.y = y; return o; };

describe('rollFx', () => {
  it('draws once per owned enchantment and sets the bits whose chance the draw beats', () => {
    const s = createState(SEED);
    s.stats.fireP = 0.5; s.stats.frostP = 0; s.stats.shockP = 0.5; s.stats.rebP = 0; s.stats.moonP = 0.5;
    const r = seq(0.1, 0.9, 0.2); s.rng = r;
    expect(rollFx(s)).toBe(FX.FIRE | FX.MOON);
    expect(r.taken).toBe(3);
  });
  it('nothing owned: no bits and no draw', () => {
    const s = createState(SEED); s.stats.fireP = s.stats.frostP = s.stats.shockP = s.stats.rebP = s.stats.moonP = 0;
    const r = seq(); s.rng = r; expect(rollFx(s)).toBe(0); expect(r.taken).toBe(0);
  });
});

describe('takenMult', () => {
  it('multiplies bleed, pin, boss or champion and elite factors', () => {
    const s = createState(SEED), o = orc(s, 100, 100);
    s.stats.bleedAmp = 0.3; s.stats.bossDmg = 1.5; s.stats.eliteDmg = 1.2;
    expect(takenMult(s, o)).toBe(1);
    o.bleed = 1; expect(takenMult(s, o)).toBeCloseTo(1.3);
    o.pin = 1; expect(takenMult(s, o)).toBeCloseTo(1.3 * SET_FX.pinMult);
    o.bleed = 0; o.pin = 0; o.champ = true; expect(takenMult(s, o)).toBe(1.5);
    o.champ = false; o.kind = 'elite'; expect(takenMult(s, o)).toBe(1.2);
  });
});

describe('poisonOrc', () => {
  it('a fresh dose resets the clock and keeps the stronger dose; an expired dose is replaced', () => {
    const s = createState(SEED), o = orc(s, 0, 0); o.poison = 0; o.poisonDps = 0;
    poisonOrc(o, 4); expect(o.poisonDps).toBe(4); expect(o.poison).toBe(PATH_FX.venomSecs);
    o.poison = 1; poisonOrc(o, 2); expect(o.poisonDps).toBe(4); expect(o.poison).toBe(PATH_FX.venomSecs);
    o.poison = 0; poisonOrc(o, 2); expect(o.poisonDps).toBe(2);
  });
});

describe('addZone', () => {
  it('fills a pooled zone, and is silently skipped once SET_FX.zoneCap zones are alive', () => {
    const s = createState(SEED);
    addZone(s, 'moonwell', 10, 20, 30, 4);
    let z: unknown = null; s.zones.forEach((x) => { z = { kind: x.kind, x: x.x, y: x.y, r: x.r, life: x.life, used: x.used }; });
    expect(z).toEqual({ kind: 'moonwell', x: 10, y: 20, r: 30, life: 4, used: false });
    for (let i = 0; i < SET_FX.zoneCap + 5; i++) addZone(s, 'cinder', i, i, 1, 1);
    expect(s.zones.count).toBe(SET_FX.zoneCap);
  });
});

describe('nearestOrc', () => {
  it('returns the closest live orc that passes the filter, skipping dead ones; null when none', () => {
    const s = createState(SEED);
    expect(nearestOrc(s, 0, 0)).toBe(null);
    const near = orc(s, 10, 0), far = orc(s, 50, 0);
    expect(nearestOrc(s, 0, 0)).toBe(near);
    expect(nearestOrc(s, 0, 0, (o) => o !== near)).toBe(far);
    near.dead = true; expect(nearestOrc(s, 0, 0)).toBe(far);
  });
});
