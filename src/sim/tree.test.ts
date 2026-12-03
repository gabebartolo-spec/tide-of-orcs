/** Characterization tests (intake:testing-features): skill-node ranks, prices, unlock rules and the buy intent in `tree.ts`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from './events';
import { SimState, createState } from './state';
import { buy, canBuy, costOf, pathLocked, rankOf, unlocked } from './tree';
import { NODE } from '../data/skillTree';
import { costWave, nodeCost } from '../data/balance';

const SEED = 71;
/** A fallen run (the tree is bought only between runs) with plenty of starlight. */
function between(starlight = 1e9): SimState { const s = createState(SEED); s.run.fallen = true; s.run.starlight = starlight; return s; }

describe('rankOf and costOf', () => {
  it('an unbought node is rank 0; the root starts at 1', () => {
    const s = createState(SEED); expect(rankOf(s, 'sharp')).toBe(0); expect(rankOf(s, 'root')).toBe(1);
  });
  it('the price is nodeCost at the current rank times the wave factor, rounded', () => {
    const s = createState(SEED); s.run.levels.sharp = 2;
    expect(costOf(s, NODE.sharp)).toBe(nodeCost(12, 1.55, 2));
    s.run.wave = 15;
    expect(costOf(s, NODE.sharp)).toBe(Math.round(nodeCost(12, 1.55, 2) * costWave(15)));
    expect(costOf(s, NODE.sharp)).toBe(47);
  });
});

describe('unlock rules', () => {
  it('a child needs a rank in its parent', () => {
    const s = createState(SEED);
    expect(unlocked(s, NODE.sharp)).toBe(true);
    expect(unlocked(s, NODE.draw)).toBe(false);
    s.run.levels.sharp = 1; expect(unlocked(s, NODE.draw)).toBe(true);
  });
  it('a path node is locked unless its path is the run\'s', () => {
    const s = createState(SEED);
    expect(pathLocked(s, NODE.coil)).toBe(true); expect(unlocked(s, NODE.coil)).toBe(false);
    s.run.path = 'serpent';
    expect(pathLocked(s, NODE.coil)).toBe(false); expect(unlocked(s, NODE.coil)).toBe(true);
    expect(pathLocked(s, NODE.sharp)).toBe(false);
  });
});

describe('canBuy', () => {
  it('needs a fallen run, a rank below max, an unlocked node and enough starlight', () => {
    expect(canBuy(between(), NODE.sharp)).toBe(true);
    const standing = between(); standing.run.fallen = false; expect(canBuy(standing, NODE.sharp)).toBe(false);
    const maxed = between(); maxed.run.levels.moon = 1; maxed.run.levels.multi = 1; maxed.run.levels.draw = 1; maxed.run.levels.sharp = 1;
    expect(canBuy(maxed, NODE.moon)).toBe(false);
    expect(canBuy(between(), NODE.draw)).toBe(false);
    expect(canBuy(between(11), NODE.sharp)).toBe(false);
    expect(canBuy(between(12), NODE.sharp)).toBe(true);
  });
});

describe('buy', () => {
  it('spends the price, adds a rank and reports the first rank', () => {
    const s = between(100), ev = new EventBus();
    expect(buy(s, ev, 'sharp')).toBe(true);
    expect(s.run.starlight).toBe(88); expect(s.run.levels.sharp).toBe(1);
    expect(buy(s, ev, 'sharp')).toBe(true); expect(s.run.starlight).toBe(88 - nodeCost(12, 1.55, 1));
    expect(ev.drain()).toEqual([{ t: 'bought', id: 'sharp', firstRank: true }, { t: 'bought', id: 'sharp', firstRank: false }]);
  });
  it('a refused buy changes nothing and pushes nothing', () => {
    const s = between(5), ev = new EventBus(), before = JSON.stringify(s.run);
    expect(buy(s, ev, 'sharp')).toBe(false);
    expect(JSON.stringify(s.run)).toBe(before); expect(ev.drain()).toEqual([]);
  });
  it('a Timber rank grows the wall and heals the new timber', () => {
    const s = between(), ev = new EventBus(); s.run.barHp = 10; const max = s.stats.barMax;
    expect(buy(s, ev, 'timber')).toBe(true);
    expect(s.stats.barMax).toBeGreaterThan(max); expect(s.run.barHp).toBeCloseTo(10 + s.stats.barMax - max);
  });
});
