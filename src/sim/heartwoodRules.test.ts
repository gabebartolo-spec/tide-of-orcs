/** Characterization tests (intake:testing-features): Heartwood node prices, requirements, spendable Heartwood and the run-start
 *  nodes in `heartwood.ts`, beside the existing `heartwood.test.ts`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from './events';
import { SimState, createState } from './state';
import { buyHw, canBuyHw, hwAvailable, hwCost, hwSpendable, hwUnlocked, placeStandingOrders, startRun } from './heartwood';
import { bossCount } from '../data/bosses';

const SEED = 73;
function fallenWith(hw: number): SimState { const s = createState(SEED); s.run.fallen = true; s.meta.heartwood = hw; return s; }

describe('prices and requirements', () => {
  it('hwCost is the next rank\'s price, and null at max rank', () => {
    const s = createState(SEED);
    expect(hwCost(s.meta, 'hw_dawn')).toBe(2);
    s.meta.hwLevels.hw_dawn = 4; expect(hwCost(s.meta, 'hw_dawn')).toBe(22);
    s.meta.hwLevels.hw_dawn = 5; expect(hwCost(s.meta, 'hw_dawn')).toBe(null);
  });
  it('hwUnlocked checks every [node, rank] requirement', () => {
    const s = createState(SEED);
    expect(hwUnlocked(s.meta, 'hw_dawn')).toBe(true);
    expect(hwUnlocked(s.meta, 'hw_tithe')).toBe(false);
    s.meta.hwLevels.hw_find = 2; expect(hwUnlocked(s.meta, 'hw_tithe')).toBe(false);
    s.meta.hwLevels.hw_fortune = 1; expect(hwUnlocked(s.meta, 'hw_tithe')).toBe(true);
  });
});

describe('spendable Heartwood', () => {
  it('is earned minus the tree and the camp buildings', () => {
    const s = fallenWith(30); s.meta.hwLevels.hw_dawn = 2; s.meta.camp.levels.forge = 1;
    expect(hwAvailable(s.meta)).toBe(30 - (2 + 4) - 3);
    expect(hwSpendable(s)).toBe(21);
  });
  it('canBuyHw refuses on a standing run, at max, when locked, and when short', () => {
    expect(canBuyHw(fallenWith(10), 'hw_wolf')).toBe(true);
    const standing = fallenWith(10); standing.run.fallen = false; expect(canBuyHw(standing, 'hw_wolf')).toBe(false);
    const maxed = fallenWith(10); maxed.meta.hwLevels.hw_wolf = 1; expect(canBuyHw(maxed, 'hw_wolf')).toBe(false);
    expect(canBuyHw(fallenWith(100), 'hw_tithe')).toBe(false);
    expect(canBuyHw(fallenWith(2), 'hw_wolf')).toBe(false);
  });
  it('buyHw spends implicitly through the rank and pushes hwBought', () => {
    const s = fallenWith(10), ev = new EventBus();
    expect(buyHw(s, ev, 'hw_wolf')).toBe(true);
    expect(s.meta.heartwood).toBe(10); expect(hwAvailable(s.meta)).toBe(7);
    expect(ev.drain()).toEqual([{ t: 'hwBought', id: 'hw_wolf' }]);
  });
});

describe('startRun', () => {
  it('starts at the higher of the checkpoint and Early Dawn, and skipped boss waves are not owed', () => {
    const s = createState(SEED); s.meta.hwLevels.hw_dawn = 3; s.meta.checkpoint = 1;
    startRun(s); expect(s.run.wave).toBe(7); expect(s.run.bossDone).toBe(0);
    const late = createState(SEED); late.meta.checkpoint = 51; late.meta.hwLevels.hw_dawn = 3;
    startRun(late); expect(late.run.wave).toBe(51); expect(late.run.bossDone).toBe(bossCount(51));
    expect(late.run.bossDone).toBe(2);
  });
  it('Old Friend gives the wolf, and the wall starts full', () => {
    const s = createState(SEED); s.meta.hwLevels.hw_wolf = 1; s.run.barHp = 1;
    startRun(s); expect(s.run.levels.wolf).toBe(1); expect(s.stats.wolf).toBeGreaterThan(0); expect(s.run.barHp).toBe(s.stats.barMax);
  });
  it('Standing Orders places one spearman per rank, off the line, but none on a fallen run', () => {
    const s = createState(SEED); s.meta.hwLevels.hw_orders = 2;
    startRun(s);
    const vans: { line: boolean; type: string }[] = []; s.vans.forEach((v) => vans.push({ line: v.line, type: v.type }));
    expect(vans).toEqual([{ line: false, type: 'spear' }, { line: false, type: 'spear' }]);
    const f = createState(SEED); f.meta.hwLevels.hw_orders = 2; f.run.fallen = true;
    placeStandingOrders(f); expect(f.vans.count).toBe(0);
  });
});
