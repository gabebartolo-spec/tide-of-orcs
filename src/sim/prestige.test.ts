/** Characterization tests (intake:testing-features): the pull-back, path pick and Replant rules in `prestige.ts`, as they behave
 *  today. F-037 is the free Pull back / March again loop. */
import { describe, expect, it } from 'vitest';
import { EventBus, SimEvent } from './events';
import { SimState, createState } from './state';
import { canPullBack, canReplant, choosePath, gain, pullBack, replant } from './prestige';
import { PRESTIGE } from '../data/balance';
import { HW_FX } from '../data/heartwood';
import { Item } from '../data/loot';

const SEED = 41;
const drain = (ev: EventBus): SimEvent[] => ev.drain();
/** A standing run at wave w. */
function at(w: number, fallen = false): SimState { const s = createState(SEED); s.run.wave = w; s.run.fallen = fallen; return s; }

describe('canReplant and canPullBack', () => {
  it('open from PRESTIGE.voluntaryWave (12) on a standing run, closed at wave 11', () => {
    expect(PRESTIGE.voluntaryWave).toBe(12);
    expect(canReplant(at(11))).toBe(false); expect(canPullBack(at(11))).toBe(false);
    expect(canReplant(at(12))).toBe(true); expect(canPullBack(at(12))).toBe(true);
  });
  it('a fallen run can always replant but never pull back', () => {
    expect(canReplant(at(1, true))).toBe(true);
    expect(canPullBack(at(30, true))).toBe(false);
  });
});

describe('pullBack', () => {
  it('ends a wave-12 run as a chosen fall: fallen set, best wave recorded, barricadeFell with chosen and 0 Heartwood', () => {
    const s = at(14), ev = new EventBus(); s.run.kills = 9; s.run.runTime = 33;
    expect(pullBack(s, ev)).toBe(true);
    expect(s.run.fallen).toBe(true); expect(s.meta.bestWave).toBe(14);
    expect(drain(ev)).toEqual([{ t: 'barricadeFell', wave: 14, kills: 9, runTime: 33, heartwood: 0, chosen: true }]);
  });
  it('refuses below wave 12 and changes nothing', () => {
    const s = at(11), ev = new EventBus();
    expect(pullBack(s, ev)).toBe(false);
    expect(s.run.fallen).toBe(false); expect(s.meta.bestWave).toBe(1); expect(drain(ev)).toEqual([]);
  });
  it('a fall or a pull back pays no Heartwood (gain is 0)', () => { expect(gain()).toBe(0); });
});

describe('choosePath', () => {
  it('refuses while the run stands', () => {
    const s = at(5); expect(choosePath(s, 'fox')).toBe(false); expect(s.run.path).toBe(null);
  });
  it('refuses an unknown path and the path already chosen', () => {
    const s = at(5, true);
    expect(choosePath(s, 'wyvern' as never)).toBe(false);
    expect(choosePath(s, 'fox')).toBe(true); expect(s.run.path).toBe('fox');
    expect(choosePath(s, 'fox')).toBe(false);
  });
  it('null clears a chosen path and recomputes Stats.path', () => {
    const s = at(5, true); choosePath(s, 'magpie'); expect(s.stats.path).toBe('magpie');
    expect(choosePath(s, null)).toBe(true); expect(s.run.path).toBe(null); expect(s.stats.path).toBe(null);
  });
});

describe('replant', () => {
  it('does nothing on a standing run below wave 12', () => {
    const s = at(8), ev = new EventBus();
    expect(replant(s, ev)).toBe(0); expect(s.meta.prestiges).toBe(0); expect(s.run.wave).toBe(8); expect(drain(ev)).toEqual([]);
  });
  it('keeps tree levels and banked starlight, resets the rest of the run, and counts a prestige', () => {
    const s = at(20, true), ev = new EventBus();
    s.run.levels = { root: 1, sharp: 3 }; s.run.starlight = 777; s.run.kills = 50; s.run.runTime = 900; s.run.bossDone = 0;
    s.knifeN = 2; s.fangN = 3; s.vanRespawn.push(4); s.wolf.x = 999;
    expect(replant(s, ev)).toBe(0);
    expect(s.run.levels).toEqual({ root: 1, sharp: 3 }); expect(s.run.starlight).toBe(777);
    expect(s.run.kills).toBe(0); expect(s.run.runTime).toBe(0); expect(s.run.fallen).toBe(false); expect(s.run.wave).toBe(1);
    expect(s.run.barHp).toBe(s.stats.barMax);
    expect(s.knifeN).toBe(0); expect(s.fangN).toBe(0); expect(s.vanRespawn).toEqual([]); expect(s.wolf.x).toBe(createState().wolf.x);
    expect(s.meta.prestiges).toBe(1); expect(s.meta.bestWave).toBe(20);
    expect(drain(ev)).toEqual([{ t: 'replant', heartwood: 0, forced: true }]);
  });
  it('a voluntary replant (standing, wave 12+) reports forced: false', () => {
    const s = at(12), ev = new EventBus(); replant(s, ev);
    expect(drain(ev)).toEqual([{ t: 'replant', heartwood: 0, forced: false }]);
  });
  it('clamps the tier to 1..meta.tier and floors fractions', () => {
    const cases: [number, number][] = [[0, 1], [-3, 1], [9, 4], [2.7, 2], [4, 4]];
    for (const [asked, got] of cases) {
      const s = at(1, true); s.meta.tier = 4;
      replant(s, new EventBus(), asked); expect(s.run.tier, `tier ${asked}`).toBe(got);
    }
  });
  it('defaults to the highest unlocked tier and the current path; an unknown path becomes null', () => {
    const s = at(1, true); s.meta.tier = 3; s.run.path = 'serpent';
    replant(s, new EventBus()); expect(s.run.tier).toBe(3); expect(s.run.path).toBe('serpent');
    s.run.fallen = true; replant(s, new EventBus(), 1, 'wyvern' as never); expect(s.run.path).toBe(null);
  });
});

// F-037: once the checkpoint is past wave 12, every run starts where a pull back or Replant is already open
describe('F-037 Pull back and March again with no play', () => {
  const heirloom = (): Item => ({ uid: 'i7', base: 'ashwood-bow', slot: 'bow', rarity: 'rare', ilvl: 20, affixes: [{ id: 'might', value: 0.05 }] });
  /** A fallen run whose checkpoint is wave 16, with the Heirloom node and a named, worn heirloom. */
  function looped(): SimState {
    const s = at(16, true); s.meta.checkpoint = 16; s.meta.hwLevels.hw_heirloom = 1;
    s.meta.loot.items.push(heirloom()); s.meta.loot.equipped.bow = 'i7'; s.meta.loot.heirloom = 'i7';
    return s;
  }

  it('F-037 current: three loops with no tick each count a prestige and grow the heirloom', () => {
    const s = looped(), ev = new EventBus();
    replant(s, ev);
    for (let i = 0; i < 3; i++) {
      expect(s.run.runTime).toBe(0); expect(s.run.wave).toBe(16);
      expect(canPullBack(s)).toBe(true);
      expect(pullBack(s, ev)).toBe(true); replant(s, ev);
    }
    expect(s.meta.prestiges).toBe(4);
    expect(s.meta.loot.items[0]!.ilvl).toBe(20 + 4 * HW_FX.heirloomIlvl);
    expect(s.meta.heartwood).toBe(0);
  });

  it('F-037 current: a standing run at its first second can be replanted directly', () => {
    const s = looped(), ev = new EventBus(); replant(s, ev);
    expect(s.run.fallen).toBe(false); expect(canReplant(s)).toBe(true);
    replant(s, ev); expect(s.meta.prestiges).toBe(2);
  });

  // intended: a run must be played before a pull back or Replant pays (owner, 2026-12-03)
  it.fails('F-037 intended: a run with no play cannot be pulled back or replanted for a prestige', () => {
    const s = looped(), ev = new EventBus(); replant(s, ev);
    const before = s.meta.prestiges;
    expect(canPullBack(s)).toBe(false);
    pullBack(s, ev); replant(s, ev);
    expect(s.meta.prestiges).toBe(before);
  });
});
