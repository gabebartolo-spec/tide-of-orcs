/** Doc-to-data parity (intake:testing-features): `docs/BALANCE.md` P-188 (the elf encampment) against `src/data/camp.ts`. */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, CAMP_FX, MAT_DROP } from '../../../src/data/camp';
import { readDoc } from './mdTable';

const p188 = ((md) => md.slice(md.indexOf('### P-188'), md.indexOf('###', md.indexOf('### P-188') + 4)))(readDoc('BALANCE.md'));

describe('BALANCE.md P-188 against camp.ts', () => {
  it('every building costs L1 3 Heartwood + 10 material, L2 8 + 30, L3 20 + 80', () => {
    expect(p188).toContain('L1 3 Heartwood + 10 material, L2 8 + 30, L3 20 + 80');
    for (const b of BUILDINGS) expect(b.costs.map((c) => [c.hw, c.mat]), b.id).toEqual([[3, 10], [8, 30], [20, 80]]);
  });
  it('grunts, runners and brutes drop a material at 5 % per kill', () => {
    expect(p188).toContain('Grunts, runners and brutes (not champions) drop one random material at 5 % per kill');
    expect(MAT_DROP).toEqual({ chance: 0.05, kinds: ['grunt', 'runner', 'brute'] });
  });
  it('each building\'s material matches the doc', () => {
    expect(p188).toContain('bowyer sinew, forge orc iron, kitchen game meat, training straw & hide');
    expect(BUILDINGS.map((b) => [b.id, b.mat])).toEqual([['bowyer', 'sinew'], ['forge', 'iron'], ['kitchen', 'meat'], ['training', 'hide']]);
  });
  it('the L1 / L2 / L3 effect totals match CAMP_FX', () => {
    const L = (xs: readonly number[]): number[] => xs.slice(1);
    expect(L(CAMP_FX.bowDmg)).toEqual([1.05, 1.1, 1.2]); expect(L(CAMP_FX.drawCut)).toEqual([0.03, 0.06, 0.1]);
    expect(L(CAMP_FX.radius)).toEqual([1.04, 1.08, 1.12]); expect(L(CAMP_FX.weaponDmg)).toEqual([1.05, 1.1, 1.2]);
    expect(L(CAMP_FX.findPlus)).toEqual([0.03, 0.06, 0.1]); expect(L(CAMP_FX.rerollCut)).toEqual([0.05, 0.1, 0.15]);
    expect(L(CAMP_FX.wallHp)).toEqual([1.05, 1.1, 1.2]); expect(L(CAMP_FX.regenPlus)).toEqual([0.005, 0.01, 0.02]);
    expect(L(CAMP_FX.starlight)).toEqual([1.03, 1.06, 1.1]); expect(L(CAMP_FX.vanHp)).toEqual([1.05, 1.1, 1.2]);
    expect(L(CAMP_FX.vanDmg)).toEqual([1.05, 1.1, 1.2]); expect(L(CAMP_FX.respawnCut)).toEqual([0.05, 0.1, 0.15]);
    for (const s of ['bow damage ×1.05/1.1/1.2', 'draw time −3/6/10 %', 'strike radius ×1.04/1.08/1.12', 'Item Find +3/6/10 %',
      'reroll cost −5/10/15 %', 'wall max HP ×1.05/1.1/1.2', '0.005/0.01/0.02', 'starlight ×1.03/1.06/1.1',
      'vanguard HP and damage ×1.05/1.1/1.2', 'respawn −5/10/15 %']) expect(p188).toContain(s);
  });
});
