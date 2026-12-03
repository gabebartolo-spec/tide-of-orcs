/** Characterization tests (intake:testing-features): building levels, prices and the upgrade intent in `camp.ts`, beside the
 *  existing `camp.test.ts`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from './events';
import { SimState, createState } from './state';
import { campCost, campLevel, campSpent, canUpgrade, upgradeBuilding } from './camp';

const SEED = 79;
function between(hw: number, iron: number): SimState {
  const s = createState(SEED); s.run.fallen = true; s.meta.heartwood = hw; s.meta.camp.mats.iron = iron; return s;
}

describe('levels and prices', () => {
  it('an unbuilt building is level 0; each level has its own Heartwood and material price; null past level 3', () => {
    const s = createState(SEED);
    expect(campLevel(s.meta, 'forge')).toBe(0);
    expect(campCost(s.meta, 'forge')).toEqual({ hw: 3, mat: 10 });
    s.meta.camp.levels.forge = 2; expect(campCost(s.meta, 'forge')).toEqual({ hw: 20, mat: 80 });
    s.meta.camp.levels.forge = 3; expect(campCost(s.meta, 'forge')).toBe(null);
    expect(campSpent(s.meta)).toBe(3 + 8 + 20);
  });
});

describe('canUpgrade', () => {
  it('needs a fallen run, a next level, the Heartwood and the building\'s own material', () => {
    expect(canUpgrade(between(3, 10), 'forge')).toBe(true);
    const standing = between(3, 10); standing.run.fallen = false; expect(canUpgrade(standing, 'forge')).toBe(false);
    expect(canUpgrade(between(2, 10), 'forge')).toBe(false);
    expect(canUpgrade(between(3, 9), 'forge')).toBe(false);
    const wrongMat = between(3, 0); wrongMat.meta.camp.mats.sinew = 99; expect(canUpgrade(wrongMat, 'forge')).toBe(false);
    const top = between(99, 999); top.meta.camp.levels.forge = 3; expect(canUpgrade(top, 'forge')).toBe(false);
  });
});

describe('upgradeBuilding', () => {
  it('spends only that building\'s material (Heartwood through campSpent) and pushes buildingUpgraded', () => {
    const s = between(10, 15), ev = new EventBus(); s.meta.camp.mats.sinew = 4;
    expect(upgradeBuilding(s, ev, 'forge')).toBe(true);
    expect(s.meta.camp.levels.forge).toBe(1); expect(s.meta.camp.mats).toEqual({ iron: 5, sinew: 4 });
    expect(s.meta.heartwood).toBe(10);
    expect(ev.drain()).toEqual([{ t: 'buildingUpgraded', id: 'forge', level: 1 }]);
  });
  it('a refused upgrade changes nothing', () => {
    const s = between(1, 15), ev = new EventBus();
    expect(upgradeBuilding(s, ev, 'forge')).toBe(false);
    expect(s.meta.camp).toEqual({ levels: {}, mats: { iron: 15 } }); expect(ev.drain()).toEqual([]);
  });
});
