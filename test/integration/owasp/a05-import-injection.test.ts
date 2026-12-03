/** OWASP Top 10:2025 A05 Injection, the two ways a save written by someone else enters the game (intake:testing-owasp):
 *  Settings › Import (`GameController.importSave`, OP-032) and the stored save read at boot (`GameController` constructor).
 *  Both keep markup-carrying fields exactly as written, in memory and in storage, which is what lets them reach the UI's
 *  `innerHTML` sinks (F-041). The intended tests, which any correct fix must pass, are in `test/e2e/owasp/a05-save-xss.spec.ts`. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../../../src/save/storage';
import { fixClock } from '../../helpers/clock';
import { SEEDS, freshController } from '../../helpers/controller';
import { MARKUP, campMatsSave, encodeSave, hwRankSave, itemUidSave, plainItem, baseSave } from '../../helpers/craftedSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

const stored = (): { meta: { loot: { items: { uid: string; base: string; rarity: string }[] }; hwLevels: Record<string, unknown>; camp: { mats: Record<string, unknown> } } } =>
  JSON.parse(storage.data.get(SAVE_KEY)!);

describe('A05:2025 import keeps markup-carrying save fields verbatim (OP-032)', () => {
  // F-041: an item uid carrying markup is accepted and saved as written (current)
  it('F-041 import accepts and saves an item uid carrying markup (current)', () => {
    const g = freshController(SEEDS.first);
    g.importSave(encodeSave(itemUidSave()));
    expect(g.state.meta.loot.items.map((i) => i.uid)).toEqual([MARKUP.itemUid]);
    expect(stored().meta.loot.items[0]!.uid).toBe(MARKUP.itemUid);
  });
  // F-041: item base and rarity outside their tables are accepted and saved as written (current)
  it('F-041 import accepts and saves an item base and rarity outside their tables (current)', () => {
    const s = baseSave();
    s.meta.loot.items = [plainItem({ base: MARKUP.itemBase, rarity: MARKUP.itemRarity as 'common' })];
    const g = freshController(SEEDS.first);
    g.importSave(encodeSave(s));
    expect(stored().meta.loot.items[0]).toMatchObject({ base: MARKUP.itemBase, rarity: MARKUP.itemRarity });
  });
  // F-041: a Heartwood rank and a material count that are strings, not numbers, are accepted and saved (current)
  it('F-041 import saves non-numeric material counts (current); a non-numeric Heartwood rank loads as 0 (F-027)', () => {
    const g = freshController(SEEDS.first);
    g.importSave(encodeSave(hwRankSave()));
    expect(stored().meta.hwLevels.hw_glimmer).toBe(0);
    g.importSave(encodeSave(campMatsSave()));
    expect(g.state.meta.camp.mats.hide as unknown).toBe(MARKUP.campMats);
    expect(stored().meta.camp.mats.hide).toBe(MARKUP.campMats);
  });
});

describe('A05:2025 the stored save is read back verbatim at boot', () => {
  // F-041: a save placed in storage by anything sharing the origin loads its markup fields as written (current)
  it('F-041 boot loads an item uid and a material count carrying markup from storage (current)', () => {
    const s = itemUidSave();
    (s.meta.camp.mats as Record<string, unknown>).hide = MARKUP.campMats;
    storage.data.set(SAVE_KEY, JSON.stringify(s));
    const g = freshController(SEEDS.second);
    expect(g.state.meta.loot.items[0]!.uid).toBe(MARKUP.itemUid);
    expect(g.state.meta.camp.mats.hide as unknown).toBe(MARKUP.campMats);
  });
});
