/** Journey 4, between runs (`docs/flows/user-flow.md` §4), backend flow layer (intake:testing-user-flows). From a fallen run
 *  with starlight, Heartwood, sinew, a spare bow and an earned title, each test runs the intent one Grove-page control calls and
 *  re-reads the stored save, then Replant (OP-027) starts the next run and keeps what carries over. The UI half is
 *  `test/e2e/flows/between-runs.spec.ts`. The same refusals on a standing run are matrix rows in
 *  `test/integration/authorization/matrix.test.ts` (OP-009-standing, OP-011-standing, OP-012-standing, OP-026-standing,
 *  OP-027-standing); F-038 (OP-015 without the Heirloom node) is pinned there too. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NODE } from '../../../src/data/skillTree';
import { costOf } from '../../../src/sim/tree';
import { hwAvailable } from '../../../src/sim/heartwood';
import { fixClock } from '../../helpers/clock';
import { SEEDS } from '../../helpers/controller';
import { FLOW, UIDS, campReady, heirloomReady, standingAt } from '../../helpers/flowSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import { boot, stored } from './harness';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

describe('journey 4: between runs, each Grove-page action changes the stored game', () => {
  it('Grove: buying Sharpened Tips (OP-009) spends its cost; the next save keeps the rank', () => {
    const g = boot(storage, campReady(), SEEDS.first);
    const cost = costOf(g.state, NODE.sharp);
    expect(g.buy('sharp')).toBe(true);
    expect(g.state.run.starlight).toBe(FLOW.starlight - cost);
    // OP-009 does not save; the frame loop's autosave or a page-hide does
    expect(stored(storage)!.run.levels.sharp).toBeUndefined();
    g.save();
    expect(stored(storage)!.run.levels.sharp).toBe(1);
    expect(stored(storage)!.run.starlight).toBe(FLOW.starlight - cost);
  });

  it('Replant tab: buying Early Dawn (OP-011) spends 2 of the banked Heartwood (the earned total stays) and saves at once', () => {
    const g = boot(storage, campReady(), SEEDS.second);
    expect(g.buyHw('hw_dawn')).toBe(true);
    expect(stored(storage)!.meta.hwLevels.hw_dawn).toBe(1);
    expect(hwAvailable(stored(storage)!.meta)).toBe(FLOW.heartwood - 2);
    expect(stored(storage)!.meta.heartwood).toBe(FLOW.heartwood);
  });

  it('Camp tab: building the Bowyer (OP-012) spends 3 Heartwood and 10 sinew and saves at once', () => {
    const g = boot(storage, campReady(), SEEDS.third);
    expect(g.upgradeBuilding('bowyer')).toBe(true);
    expect(stored(storage)!.meta.camp.levels.bowyer).toBe(1);
    expect(stored(storage)!.meta.camp.mats.sinew).toBe(FLOW.sinew - 10);
    expect(hwAvailable(stored(storage)!.meta)).toBe(FLOW.heartwood - 3);
  });

  it('Replant tab: choosing the Path of the Fox (OP-026) saves the path', () => {
    const g = boot(storage, campReady(), SEEDS.first);
    expect(g.choosePath('fox')).toBe(true);
    expect(stored(storage)!.run.path).toBe('fox');
  });

  it('Satchel: wearing the spare bow (OP-013) saves it in the bow pocket', () => {
    const g = boot(storage, campReady(), SEEDS.second);
    expect(g.equipItem(UIDS.spareBow)).toBe(true);
    expect(stored(storage)!.meta.loot.equipped.bow).toBe(UIDS.spareBow);
  });

  it('Satchel: naming the worn quiver the heirloom (OP-015) with the Heirloom node saves it', () => {
    const g = boot(storage, heirloomReady(), SEEDS.third);
    expect(g.heirloomItem(UIDS.wornQuiver)).toBe(true);
    expect(stored(storage)!.meta.loot.heirloom).toBe(UIDS.wornQuiver);
  });

  it('Deeds: wearing the earned title (OP-019) saves it', () => {
    const g = boot(storage, campReady(), SEEDS.first);
    expect(g.setTitle('first_blood')).toBe(true);
    expect(stored(storage)!.meta.ach.title).toBe('first_blood');
  });

  it('Replant (OP-027) starts a standing run, counts the prestige, and keeps the tree, Heartwood nodes, camp, satchel and path', () => {
    const g = boot(storage, campReady(), SEEDS.second);
    g.buy('sharp'); g.buyHw('hw_dawn'); g.upgradeBuilding('bowyer'); g.equipItem(UIDS.spareBow); g.choosePath('fox');
    expect(g.replant()).toBe(0);
    const s = stored(storage)!;
    expect(s.run.fallen).toBe(false);
    expect(s.run.wave).toBeLessThan(FLOW.fallenWave);
    expect(s.meta.prestiges).toBe(1);
    expect(s.meta.bestWave).toBe(FLOW.fallenWave);
    expect(s.run.levels.sharp).toBe(1);
    expect(s.run.path).toBe('fox');
    expect(s.meta.hwLevels.hw_dawn).toBe(1);
    expect(s.meta.camp.levels.bowyer).toBe(1);
    expect(s.meta.loot.equipped.bow).toBe(UIDS.spareBow);
  });

  // Negative variant (wrong state): the same intents on a standing run, which the UI never shows the Grove page for
  it('on a standing run every Grove-page purchase and the path pick are refused and the stored game is unchanged', () => {
    const save = standingAt(FLOW.savedWave);
    save.run.starlight = FLOW.starlight; save.meta.heartwood = FLOW.heartwood; save.meta.camp.mats.sinew = FLOW.sinew;
    const g = boot(storage, save, SEEDS.third);
    const before = JSON.stringify(stored(storage));
    expect(g.buy('sharp')).toBe(false);
    expect(g.buyHw('hw_dawn')).toBe(false);
    expect(g.upgradeBuilding('bowyer')).toBe(false);
    expect(g.choosePath('fox')).toBe(false);
    expect(g.replant()).toBe(0);
    expect(JSON.stringify(stored(storage))).toBe(before);
    expect(g.state.run.starlight).toBe(FLOW.starlight);
    expect(hwAvailable(g.state.meta)).toBe(FLOW.heartwood);
  });

  it('a Heartwood buy with no Heartwood banked is refused and saves nothing', () => {
    const save = campReady(); save.meta.heartwood = 0;
    const g = boot(storage, save, SEEDS.first);
    const before = JSON.stringify(stored(storage));
    expect(g.buyHw('hw_dawn')).toBe(false);
    expect(JSON.stringify(stored(storage))).toBe(before);
  });
});
