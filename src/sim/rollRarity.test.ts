/** Characterization tests (intake:testing-features): the weighted rarity pick in `lootRoll.ts::rollRarity`. */
import { describe, expect, it } from 'vitest';
import { rollRarity } from './lootRoll';
import { Rarity } from '../data/loot';
import { Rng } from './rng';

const draw = (x: number): Rng => ({ seed: 0, next: () => x });
const W = (common: number, rare: number, epic: number, legendary: number, mythic: number): Record<Rarity, number> =>
  ({ common, rare, epic, legendary, mythic });

describe('rollRarity', () => {
  it('walks the rarities lowest first, each taking its share of the total', () => {
    const w = W(50, 30, 15, 4, 1);
    expect(rollRarity(draw(0), w)).toBe('common');
    expect(rollRarity(draw(0.49), w)).toBe('common');
    expect(rollRarity(draw(0.5), w)).toBe('rare');
    expect(rollRarity(draw(0.95), w)).toBe('legendary');
    expect(rollRarity(draw(0.999), w)).toBe('mythic');
  });
  it('a zero-weight rarity is never returned', () => {
    const w = W(0, 10, 0, 0, 0);
    for (const x of [0, 0.3, 0.999]) expect(rollRarity(draw(x), w)).toBe('rare');
  });
  it('all weights zero gives rare', () => {
    expect(rollRarity(draw(0.4), W(0, 0, 0, 0, 0))).toBe('rare');
  });
});
