/** OWASP Top 10:2025 A06 Insecure Design (intake:testing-owasp): each business invariant INV-7 to INV-18
 *  (`docs/domain/features.md`, "Project invariants") attacked directly through `GameController`'s intents, the way a scripted
 *  console caller or a repeated click would. INV-19 is pinned by testing-features (F-037). Load-time gaps (F-027) are in
 *  `a10-exceptional.test.ts`; the guards themselves hold. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NODE } from '../../../src/data/skillTree';
import { barricadeHit } from '../../../src/sim/barricade';
import { EventBus } from '../../../src/sim/events';
import { costOf } from '../../../src/sim/tree';
import { createState, recompute } from '../../../src/sim/state';
import type { GameController } from '../../../src/game';
import type { NodeId } from '../../../src/data/skillTree';
import type { PathId } from '../../../src/data/paths';
import type { CosmeticId, CosmeticSlot } from '../../../src/data/achievements';
import { fixClock } from '../../helpers/clock';
import { SEEDS, freshController } from '../../helpers/controller';
import { plainItem } from '../../helpers/craftedSaves';
import { installMemoryStorage } from '../../helpers/memoryStorage';

let restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

/** A controller whose run has fallen (the only time trees and camp may change). */
const fallen = (): GameController => { const g = freshController(SEEDS.first); g.state.run.fallen = true; return g; };
const PROTO_IDS = ['toString', '__proto__', 'constructor', 'hasOwnProperty'];

describe('INV-7 currencies never go negative through an intent', () => {
  it('refuses a Grove rank one starlight short of its cost', () => {
    const g = fallen();
    g.state.run.starlight = costOf(g.state, NODE.sharp) - 1;
    expect(g.buy('sharp')).toBe(false);
    expect(g.state.run.levels.sharp ?? 0).toBe(0);
  });
  it('a repeated buy at the exact cost buys one rank and leaves starlight at 0', () => {
    const g = fallen();
    g.state.run.starlight = costOf(g.state, NODE.sharp);
    expect([g.buy('sharp'), g.buy('sharp'), g.buy('sharp')]).toEqual([true, false, false]);
    expect(g.state.run.levels.sharp).toBe(1);
    expect(g.state.run.starlight).toBe(0);
  });
  it('a repeated Heartwood buy at the exact cost buys one rank', () => {
    const g = fallen();
    g.state.meta.heartwood = 2; // hw_find rank 1 costs 2
    expect([g.buyHw('hw_find'), g.buyHw('hw_find')]).toEqual([true, false]);
    expect(g.state.meta.hwLevels.hw_find).toBe(1);
  });
  it('a repeated building upgrade at the exact cost raises one level and leaves materials at 0', () => {
    const g = fallen();
    g.state.meta.heartwood = 3; g.state.meta.camp.mats.sinew = 10;
    expect([g.upgradeBuilding('bowyer'), g.upgradeBuilding('bowyer')]).toEqual([true, false]);
    expect(g.state.meta.camp.levels.bowyer).toBe(1);
    expect(g.state.meta.camp.mats.sinew).toBe(0);
  });
  it('refuses a building upgrade one material short', () => {
    const g = fallen();
    g.state.meta.heartwood = 3; g.state.meta.camp.mats.sinew = 9;
    expect(g.upgradeBuilding('bowyer')).toBe(false);
    expect(g.state.meta.camp.mats.sinew).toBe(9);
  });
});

describe('INV-8 trees, camp and path change only between runs', () => {
  it('a standing run refuses buy, buyHw, upgradeBuilding and choosePath even when it could pay', () => {
    const g = freshController(SEEDS.first);
    g.state.run.starlight = 1e9; g.state.meta.heartwood = 1e6; g.state.meta.camp.mats.sinew = 1e6;
    expect(g.state.run.fallen).toBe(false);
    expect(g.buy('sharp')).toBe(false);
    expect(g.buyHw('hw_find')).toBe(false);
    expect(g.upgradeBuilding('bowyer')).toBe(false);
    expect(g.choosePath('serpent')).toBe(false);
    expect(g.state.run.levels).toEqual({ root: 1 });
    expect(g.state.meta.hwLevels).toEqual({});
    expect(g.state.meta.camp.levels).toEqual({});
    expect(g.state.run.path ?? null).toBeNull();
  });
});

describe('INV-9 Grove ranks follow max, parent and path', () => {
  it('refuses a rank past the node max', () => {
    const g = fallen();
    g.state.run.levels.root = NODE.root.max; g.state.run.starlight = 1e9;
    expect(g.buy('root')).toBe(false);
    expect(g.state.run.levels.root).toBe(NODE.root.max);
  });
  it('refuses a child whose parent has no rank', () => {
    const g = fallen();
    g.state.run.starlight = 1e9;
    expect(g.buy('draw')).toBe(false);
    expect(g.state.run.levels.draw ?? 0).toBe(0);
  });
  it('refuses a path node while another path, or none, is chosen', () => {
    const g = fallen();
    g.state.run.starlight = 1e9;
    expect(g.buy('coil')).toBe(false);
    expect(g.choosePath('fox')).toBe(true);
    expect(g.buy('coil')).toBe(false);
    expect(g.choosePath('serpent')).toBe(true);
    expect(g.buy('coil')).toBe(true);
  });
  // Heartwood and building ids outside their tables throw instead (F-052): `a10-exceptional.test.ts`
  it('refuses node and path ids that are object prototype keys, without throwing', () => {
    const g = fallen();
    g.state.run.starlight = 1e9;
    for (const id of PROTO_IDS) {
      expect(() => g.buy(id as NodeId), id).not.toThrow();
      expect(g.buy(id as NodeId), id).toBe(false);
      expect(g.choosePath(id as PathId), id).toBe(false);
    }
    expect(g.state.run.levels).toEqual({ root: 1 });
    expect(g.state.run.path ?? null).toBeNull();
  });
});

describe('INV-10 Heartwood ranks and building levels follow their cost tables', () => {
  it('refuses a Heartwood rank past the table and one whose requirement is unmet', () => {
    const g = fallen();
    g.state.meta.heartwood = 1e6; g.state.meta.hwLevels.hw_wolf = 1;
    expect(g.buyHw('hw_wolf')).toBe(false);
    expect(g.buyHw('hw_satchel')).toBe(false);
    expect(g.state.meta.hwLevels).toEqual({ hw_wolf: 1 });
  });
  it('refuses a building past level 3', () => {
    const g = fallen();
    g.state.meta.camp.levels.bowyer = 3; g.state.meta.heartwood = 1e6; g.state.meta.camp.mats.sinew = 1e6;
    expect(g.upgradeBuilding('bowyer')).toBe(false);
    expect(g.state.meta.camp.levels.bowyer).toBe(3);
  });
});

describe('INV-11 a pull back or a Replant pays no Heartwood', () => {
  it('pull back then Replant leaves Heartwood unchanged, and a replayed Replant does nothing', () => {
    const g = freshController(SEEDS.first);
    g.state.run.wave = 12; g.state.meta.heartwood = 7;
    expect(g.pullBack()).toBe(true);
    expect(g.pullBack()).toBe(false);
    expect(g.replant()).toBe(0);
    expect(g.state.meta.heartwood).toBe(7);
    const prestiges = g.state.meta.prestiges;
    expect(g.replant()).toBe(0);
    expect(g.state.meta.prestiges).toBe(prestiges);
    expect(g.state.meta.heartwood).toBe(7);
  });
});

describe('INV-12 each boss wave is summoned once per run', () => {
  it('a repeated summon starts one boss wave', () => {
    const g = freshController(SEEDS.first);
    g.state.run.wave = 25;
    expect([g.summonBoss(), g.summonBoss(), g.summonBoss()]).toEqual([true, false, false]);
    expect(g.state.run.bossDone).toBe(1);
  });
  it('a fallen run cannot summon', () => {
    const g = fallen();
    g.state.run.wave = 25;
    expect(g.summonBoss()).toBe(false);
  });
});

describe('INV-13 run.tier stays within 1 and meta.tier at Replant', () => {
  it.each([[99, 3], [-5, 1], [0, 1], [2.9, 2], [Infinity, 3], [-Infinity, 1]])('Replant at tier %s plays tier %s', (asked, played) => {
    const g = fallen();
    g.state.meta.tier = 3;
    g.replant(asked);
    expect(g.state.run.tier).toBe(played);
  });
});

describe('INV-14 the checkpoint never goes down', () => {
  it('pull back and Replant keep the checkpoint and start the run there', () => {
    const g = freshController(SEEDS.first);
    g.state.meta.checkpoint = 26; g.state.run.wave = 30;
    g.pullBack(); g.replant();
    expect(g.state.meta.checkpoint).toBe(26);
    expect(g.state.run.wave).toBe(26);
  });
});

describe('INV-15 a worn or locked item is never salvaged by hand', () => {
  const withItems = (): GameController => {
    const g = fallen(), l = g.state.meta.loot;
    l.items.push(plainItem({ uid: 'worn' }), plainItem({ uid: 'locked', locked: true }), plainItem({ uid: 'spare' }));
    l.equipped.bow = 'worn';
    return g;
  };
  it('refuses worn and locked items and unknown or prototype-key uids', () => {
    const g = withItems();
    for (const uid of ['worn', 'locked', 'nope', ...PROTO_IDS]) expect(g.salvageItem(uid), uid).toBe(false);
    expect(g.state.meta.loot.items.map((i) => i.uid)).toEqual(['worn', 'locked', 'spare']);
  });
  it('a repeated salvage pays once', () => {
    const g = withItems();
    const before = g.state.meta.loot.glimmer;
    expect([g.salvageItem('spare'), g.salvageItem('spare')]).toEqual([true, false]);
    const once = g.state.meta.loot.glimmer - before;
    expect(once).toBeGreaterThan(0);
    expect(g.salvageItem('spare')).toBe(false);
    expect(g.state.meta.loot.glimmer - before).toBe(once);
  });
});

describe('INV-16 the heirloom is a worn item or none', () => {
  it('refuses to name an unworn item', () => {
    const g = fallen(), l = g.state.meta.loot;
    l.items.push(plainItem({ uid: 'spare' }));
    expect(g.heirloomItem('spare')).toBe(false);
    expect(l.heirloom ?? null).toBeNull();
  });
  it('equipping another item in the heirloom slot clears the heirloom', () => {
    const g = fallen(), l = g.state.meta.loot;
    l.items.push(plainItem({ uid: 'a' }), plainItem({ uid: 'b' }));
    expect(g.equipItem('a')).toBe(true);
    expect(g.heirloomItem('a')).toBe(true);
    expect(g.equipItem('b')).toBe(true);
    expect(l.heirloom ?? null).toBeNull();
  });
});

describe('INV-17 only an earned title or cosmetic can be worn', () => {
  it('refuses an unearned title, an earned achievement with no title and prototype-key ids', () => {
    const g = freshController(SEEDS.first);
    g.state.meta.ach.earned = ['slain_1k'];
    for (const id of ['first_blood', 'slain_1k', ...PROTO_IDS]) expect(g.setTitle(id), id).toBe(false);
    expect(g.state.meta.ach.title ?? null).toBeNull();
    g.state.meta.ach.earned.push('first_blood');
    expect(g.setTitle('first_blood')).toBe(true);
  });
  it('refuses an unearned cosmetic, a cosmetic in the wrong slot and prototype-key ids', () => {
    const g = freshController(SEEDS.first);
    expect(g.wearCosmetic('trail', 'trail_leaf')).toBe(false);
    g.state.meta.ach.earned = ['slain_1k'];
    expect(g.wearCosmetic('cloak', 'trail_leaf')).toBe(false);
    for (const id of PROTO_IDS) expect(g.wearCosmetic('trail', id as CosmeticId), id).toBe(false);
    for (const slot of PROTO_IDS) expect(g.wearCosmetic(slot as CosmeticSlot, 'trail_leaf'), slot).toBe(false);
    expect(g.state.meta.ach.worn).toEqual({});
    expect(g.wearCosmetic('trail', 'trail_leaf')).toBe(true);
  });
});

describe('INV-18 each run falls once and regrows by Bulwark once', () => {
  it('a fallen wall ignores further hits and pushes nothing', () => {
    const s = createState(SEEDS.first), ev = new EventBus();
    s.run.fallen = true; s.run.barHp = 0;
    barricadeHit(s, ev, 1e9, 0);
    expect(s.run.barHp).toBe(0);
    expect(ev.drain()).toEqual([]);
  });
  it('Bulwark regrows the wall once; the next lethal hit fells it, and only once', () => {
    const s = createState(SEEDS.first), ev = new EventBus();
    s.run.levels.bulwark = 1; recompute(s);
    s.run.barHp = 1; barricadeHit(s, ev, 1e9, 0);
    expect(s.run.fallen).toBe(false);
    expect(s.run.bulwarkUsed).toBe(true);
    s.run.barHp = 1; barricadeHit(s, ev, 1e9, 0);
    s.run.barHp = 0; barricadeHit(s, ev, 1e9, 0);
    expect(s.run.fallen).toBe(true);
    const kinds = ev.drain().map((e) => e.t);
    expect(kinds.filter((t) => t === 'barricadeRegrow')).toHaveLength(1);
    expect(kinds.filter((t) => t === 'barricadeFell')).toHaveLength(1);
  });
});
