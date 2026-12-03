/** Characterization tests (intake:testing-features): worn-gear line sums and set piece counts in `gear.ts`, beside the
 *  existing `gear.test.ts`. */
import { describe, expect, it } from 'vitest';
import { gearTotals, setCounts } from './gear';
import { Item, LootMeta, Slot, freshLoot } from '../data/loot';
import { SET_FX } from '../data/lootTables';

const item = (uid: string, slot: Slot, extra: Partial<Item> = {}): Item =>
  ({ uid, base: 'ashwood-bow', slot, rarity: 'legendary', ilvl: 10, affixes: [], ...extra });
function worn(...items: Item[]): LootMeta {
  const l = freshLoot(); for (const it of items) { l.items.push(it); l.equipped[it.slot] = it.uid; } return l;
}

describe('setCounts', () => {
  it('counts worn pieces per set; sets with none are absent; satchel pieces do not count', () => {
    const l = worn(item('a', 'bow', { set: 'nightknife' }), item('b', 'boots', { set: 'nightknife' }), item('c', 'cloak', { set: 'moonveil' }));
    l.items.push(item('d', 'charm', { set: 'moonveil' }));
    expect(setCounts(l)).toEqual({ nightknife: 2, moonveil: 1 });
    expect(setCounts(freshLoot())).toEqual({});
  });
});

describe('gearTotals', () => {
  it('sums affix values per stat and op; an unknown affix id is ignored', () => {
    const l = worn(item('a', 'bow', { affixes: [{ id: 'might', value: 0.05 }, { id: 'keen', value: 0.02 }] }),
      item('b', 'boots', { affixes: [{ id: 'might', value: 0.03 }, { id: 'no-such-affix', value: 9 }] }));
    const t = gearTotals(l);
    expect(t.mul.dmg).toBeCloseTo(0.08); expect(t.add.crit).toBeCloseTo(0.02);
    expect(Object.values(t.mul).concat(Object.values(t.add)).some((v) => v === 9)).toBe(false);
  });
  it('set bonuses switch on at 2 pieces, and Set Resonance counts each worn set one higher', () => {
    const two = worn(item('a', 'bow', { set: 'nightknife' }), item('b', 'boots', { set: 'nightknife' }));
    expect(gearTotals(two).mul.knifeRate).toBe(SET_FX.knifeRate); expect(gearTotals(two).add.bleedAmp).toBeUndefined();
    expect(gearTotals(worn(item('a', 'bow', { set: 'nightknife' }))).mul.knifeRate).toBeUndefined();
    expect(gearTotals(worn(item('a', 'bow', { set: 'nightknife' })), 1).mul.knifeRate).toBe(SET_FX.knifeRate);
    expect(gearTotals(two, 2).add.bleedAmp).toBe(SET_FX.bleedAmp);
  });
});
