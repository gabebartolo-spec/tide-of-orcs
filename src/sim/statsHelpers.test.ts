/** Characterization tests (intake:testing-features): the camp and path layers of `stats.ts` and the companion count. */
import { describe, expect, it } from 'vitest';
import { applyCamp, applyPath, companions, deriveStats } from './stats';
import { CAMP_FX } from '../data/camp';
import { PATH_FX } from '../data/paths';

const base = () => deriveStats({ root: 1 });

describe('applyCamp', () => {
  it('level 0 changes nothing', () => {
    expect(applyCamp(base(), {})).toEqual(base());
  });
  it('a kitchen at level 2 scales wall HP and starlight and adds regen', () => {
    const b = base(), st = applyCamp(base(), { kitchen: 2 });
    expect(st.barMax).toBeCloseTo(b.barMax * CAMP_FX.wallHp[2]);
    expect(st.starMult).toBeCloseTo(b.starMult * CAMP_FX.starlight[2]);
    expect(st.barRegen).toBeCloseTo(b.barRegen + CAMP_FX.regenPlus[2]);
  });
  it('a level above 3 counts as 3', () => {
    expect(applyCamp(base(), { bowyer: 9 })).toEqual(applyCamp(base(), { bowyer: 3 }));
  });
});

describe('applyPath', () => {
  it('each path gives its own free starting bonus', () => {
    const none = () => 0, b = base();
    const serpent = applyPath({ ...base(), path: 'serpent' }, none);
    expect(serpent.crit).toBeCloseTo(b.crit + PATH_FX.startCrit);
    const fox = applyPath({ ...base(), path: 'fox' }, none);
    expect(fox.vanDmg).toBeCloseTo(b.vanDmg * (1 + PATH_FX.startFox)); expect(fox.petDmg).toBeCloseTo(b.petDmg * (1 + PATH_FX.startFox));
    const magpie = applyPath({ ...base(), path: 'magpie' }, none);
    expect(magpie.starMult).toBeCloseTo(b.starMult * (1 + PATH_FX.startStar));
    expect(applyPath({ ...base(), path: null }, none).crit).toBe(b.crit);
  });
  it('Pack Tactics raises the line cap only with Muster', () => {
    const L = (id: string): number => (id === 'foxpack' ? 2 : 0);
    const without = applyPath({ ...base(), path: 'fox', muster: false }, L as never);
    const withM = applyPath({ ...base(), path: 'fox', muster: true }, L as never);
    expect(withM.vanCap - without.vanCap).toBe(2 * PATH_FX.packCap);
  });
});

describe('companions', () => {
  it('counts the wolf and its extra wolves, the archers, the hawk and the treant', () => {
    const st = base();
    expect(companions({ ...st, wolf: 0, extraWolves: 3, archers: 0, hawk: false, treant: false })).toBe(0);
    expect(companions({ ...st, wolf: 5, extraWolves: 1, archers: 2, hawk: true, treant: true })).toBe(6);
  });
});
