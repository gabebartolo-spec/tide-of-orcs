/** OWASP Top 10:2025 A10 Mishandling of Exceptional Conditions, the save import and load paths (intake:testing-owasp).
 *  Malformed imports must be refused with the game left as it was; a refused storage write must not be reported as a
 *  success (F-048); a rank far past its table is loaded as stored and drives a loop of that length (F-027, owned by
 *  testing-authorization; evidence only here). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../../../src/save/storage';
import { placeStandingOrders } from '../../../src/sim/heartwood';
import { createState } from '../../../src/sim/state';
import { VANGUARD } from '../../../src/data/balance';
import type { HwId } from '../../../src/data/heartwood';
import type { BuildingId } from '../../../src/data/camp';
import { fixClock } from '../../helpers/clock';
import { SEEDS, freshController } from '../../helpers/controller';
import { MALFORMED_IMPORTS, baseSave, encodeSave, hugeRankSave } from '../../helpers/craftedSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

describe('A10:2025 a malformed import is refused and changes nothing', () => {
  for (const row of MALFORMED_IMPORTS) {
    it(`refuses ${row.name} with a specific error`, () => {
      const g = freshController(SEEDS.first);
      g.state.run.starlight = 77;
      expect(g.save()).toBe(true);
      const state = g.state, before = storage.data.get(SAVE_KEY);
      expect(() => g.importSave(row.str)).toThrow(row.error);
      expect(g.state).toBe(state);
      expect(g.state.run.starlight).toBe(77);
      expect(storage.data.get(SAVE_KEY)).toBe(before);
    });
  }
});

describe('A10:2025 import when storage refuses the write', () => {
  const setup = (): { g: ReturnType<typeof freshController>; before: string | undefined } => {
    const g = freshController(SEEDS.first);
    g.state.run.starlight = 77;
    expect(g.save()).toBe(true);
    storage.failWrites = true;
    return { g, before: storage.data.get(SAVE_KEY) };
  };
  const other = (): string => { const s = baseSave(); s.run.starlight = 5; return encodeSave(s); };

  // F-048: the import returns normally, the game switches to the imported save and storage keeps the old one (current)
  it('F-048 import returns normally and swaps the game while storage keeps the old save (current)', () => {
    const { g, before } = setup();
    expect(() => g.importSave(other())).not.toThrow();
    expect(g.state.run.starlight).toBe(5);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
  });
  // F-048: the caller can tell the imported save was not stored (intended)
  it.fails('F-048 a refused write is reported to the caller, or the import leaves the game and storage in step (intended)', () => {
    const { g, before } = setup();
    let threw = false;
    try { g.importSave(other()); } catch { threw = true; }
    const inStep = g.state.run.starlight === 77 || storage.data.get(SAVE_KEY) !== before;
    expect(threw || inStep).toBe(true);
  });
});

describe('A10:2025 a rank far past its table at load (F-027 evidence)', () => {
  it('import keeps a Standing Orders rank past its table as stored', () => {
    const g = freshController(SEEDS.first);
    g.importSave(encodeSave(hugeRankSave(50)));
    expect(g.state.meta.hwLevels.hw_orders).toBe(50);
  });
  it('placeStandingOrders loops once per stored rank while the vanguard pool stays at its cap', () => {
    const s = createState(SEEDS.first);
    s.meta.hwLevels.hw_orders = 100_000;
    let calls = 0;
    const alloc = s.vans.alloc.bind(s.vans);
    s.vans.alloc = () => { calls++; return alloc(); };
    placeStandingOrders(s);
    expect(calls).toBe(100_000);
    expect(s.vans.count).toBeLessThanOrEqual(VANGUARD.poolCap);
  });
});

describe('A10:2025 a Heartwood or building id outside its table', () => {
  const IDS = ['hw_owasp_unknown', 'toString', '__proto__', 'constructor'];
  const fallenRich = (): ReturnType<typeof freshController> => {
    const g = freshController(SEEDS.first);
    g.state.run.fallen = true; g.state.meta.heartwood = 1e6;
    return g;
  };
  // F-052: buyHw and upgradeBuilding throw a TypeError for an id outside their tables, before changing anything (current)
  it('F-052 buyHw and upgradeBuilding throw a TypeError for an id outside their tables, changing nothing (current)', () => {
    const g = fallenRich();
    for (const id of IDS) {
      expect(() => g.buyHw(id as HwId), id).toThrow(TypeError);
      expect(() => g.upgradeBuilding(id as BuildingId), id).toThrow(TypeError);
    }
    expect(g.state.meta.hwLevels).toEqual({});
    expect(g.state.meta.camp.levels).toEqual({});
  });
  // F-052: an unknown id is refused like any other refused intent (intended)
  it.fails('F-052 buyHw and upgradeBuilding refuse an id outside their tables without throwing (intended)', () => {
    const g = fallenRich();
    for (const id of IDS) {
      expect(g.buyHw(id as HwId), id).toBe(false);
      expect(g.upgradeBuilding(id as BuildingId), id).toBe(false);
    }
  });
});
