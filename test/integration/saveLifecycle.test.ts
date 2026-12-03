/** Characterization tests (intake:testing-features): the save lifecycle through `GameController` and `src/save/storage.ts`
 *  (export, import, wipe, failed loads) against the in-memory localStorage double. Findings: F-026 (a partial nested object
 *  stops boot and import), F-035 (writes stay blocked after a failed load, with nothing to read the block), F-036 (wipe keeps
 *  the telemetry keys). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameController } from '../../src/game';
import { SAVE_BACKUP_KEY, SAVE_KEY, clearSave, saveLoadFailed, writeSave } from '../../src/save/storage';
import { LOOT_LOG_KEY, LOOT_START_KEY, TELEMETRY_KEY, readLoot } from '../../src/save/telemetry';
import type { Save } from '../../src/save/schema';
import type { Item } from '../../src/data/loot';
import { SEEDS, freshController } from '../helpers/controller';
import { fixClock } from '../helpers/clock';
import { installMemoryStorage, type MemoryStorage } from '../helpers/memoryStorage';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

/** A valid current-version save from a fresh controller, as a plain JSON copy the test can damage. */
function saveObject(): Save {
  const g = freshController(SEEDS.third), save = JSON.parse(JSON.stringify(g.toSave())) as Save;
  storage.clear(); return save;
}
/** The same save with `meta.ach.earned` removed: a nested object present but incomplete (F-026). */
function partialAchSave(): Save {
  const save = saveObject(), ach: { earned?: unknown } = save.meta.ach; delete ach.earned; return save;
}
const encode = (save: unknown): string => btoa(unescape(encodeURIComponent(JSON.stringify(save))));
const item = (uid: string): Item => ({ uid, base: 'ashwood-bow', slot: 'bow', rarity: 'rare', ilvl: 5, affixes: [] });

describe('export and import', () => {
  it('a game round-trips through its export string, a non-ASCII item uid included, with whitespace trimmed', () => {
    const g = freshController(SEEDS.first);
    g.state.run.wave = 23; g.state.meta.prestiges = 2; g.state.meta.loot.items.push(item('ü-ñ'));
    const blob = g.exportSave();
    expect(/^[A-Za-z0-9+/=]+$/.test(blob)).toBe(true);
    const h = freshController(SEEDS.second); h.importSave(`  \n${blob}\t `);
    expect(h.state.run.wave).toBe(23); expect(h.state.meta.prestiges).toBe(2);
    expect(h.state.meta.loot.items.some((i) => i.uid === 'ü-ñ')).toBe(true);
    expect(JSON.parse(storage.data.get(SAVE_KEY)!).run.wave).toBe(23);
  });
  it('a string that is not base64 throws and keeps the current game and its stored save', () => {
    const g = freshController(SEEDS.first); g.state.run.wave = 4; g.save();
    const before = storage.data.get(SAVE_KEY), state = g.state;
    expect(() => g.importSave('not base64 at all!')).toThrow();
    expect(g.state).toBe(state); expect(storage.data.get(SAVE_KEY)).toBe(before);
  });
  it('base64 that is not JSON throws a SyntaxError and keeps the current game', () => {
    const g = freshController(SEEDS.first), state = g.state;
    expect(() => g.importSave(btoa('{not json'))).toThrow(SyntaxError);
    expect(g.state).toBe(state);
  });
  it('importing a good save clears the load-failed block, so later saves are written', () => {
    storage.data.set(SAVE_KEY, '{broken');
    const g = freshController(SEEDS.first); expect(saveLoadFailed()).toBe(true);
    const good = encode(saveObject());
    g.importSave(good);
    expect(saveLoadFailed()).toBe(false);
    g.state.run.wave = 6; expect(g.save()).toBe(true);
    expect(JSON.parse(storage.data.get(SAVE_KEY)!).run.wave).toBe(6);
  });
});

describe('storage writes', () => {
  it('clearSave removes the save key only; the backup key stays', () => {
    storage.data.set(SAVE_KEY, '{}'); storage.data.set(SAVE_BACKUP_KEY, 'old');
    clearSave();
    expect(storage.data.has(SAVE_KEY)).toBe(false); expect(storage.data.get(SAVE_BACKUP_KEY)).toBe('old');
  });
  it('writeSave returns false when storage refuses the write', () => {
    const save = saveObject(); storage.failWrites = true;
    expect(writeSave(save)).toBe(false); expect(storage.data.has(SAVE_KEY)).toBe(false);
  });
});

describe('F-026 a partial nested object in a save', () => {
  it('F-026 current: a stored save whose meta.ach lacks earned makes the constructor throw, with no load-failed block', () => {
    const raw = JSON.stringify(partialAchSave()); storage.data.set(SAVE_KEY, raw);
    expect(() => freshController(SEEDS.first)).toThrow(TypeError);
    expect(saveLoadFailed()).toBe(false);
    expect(storage.data.get(SAVE_KEY)).toBe(raw);
    expect(() => freshController(SEEDS.second)).toThrow(TypeError);
  });
  // intended (src/save/migrate.ts comment, ARCHITECTURE §Save): a save with the wrong shape is backed up, writes blocked, game boots
  it.fails('F-026 intended: the controller boots from that save (fresh or repaired) and its game ticks', () => {
    storage.data.set(SAVE_KEY, JSON.stringify(partialAchSave()));
    const g = freshController(SEEDS.first);
    expect(() => g.tick(1 / 30)).not.toThrow();
  });
  it('F-026 current: importing that save writes it, then throws, so the next boot throws too', () => {
    const g = freshController(SEEDS.first), str = encode(partialAchSave());
    expect(() => g.importSave(str)).toThrow(TypeError);
    expect((JSON.parse(storage.data.get(SAVE_KEY)!) as { meta: { ach: Record<string, unknown> } }).meta.ach.earned).toBeUndefined();
    expect(() => new GameController(SEEDS.second)).toThrow(TypeError);
  });
  // intended (F-026 recommendation, ARCHITECTURE §Save): an import that fails to load never replaces the stored save
  it.fails('F-026 intended: after importing that save fails, the game still boots', () => {
    const g = freshController(SEEDS.first); g.save();
    try { g.importSave(encode(partialAchSave())); } catch { /* the panel shows STR.importBad */ }
    expect(() => freshController(SEEDS.second)).not.toThrow();
  });
});

describe('F-035 a failed load blocks writes', () => {
  it('F-035 current: after an unreadable save, the game starts fresh, ticks, and every save() returns false and writes nothing', () => {
    storage.data.set(SAVE_KEY, '{broken');
    const g = freshController(SEEDS.first);
    expect(saveLoadFailed()).toBe(true); expect(g.state.run.wave).toBe(1);
    expect(storage.data.get(SAVE_BACKUP_KEY)).toBe('{broken');
    for (let i = 0; i < 60; i++) g.tick(1 / 30);
    g.state.run.wave = 9;
    expect(g.save()).toBe(false); expect(g.save()).toBe(false);
    expect(storage.data.get(SAVE_KEY)).toBe('{broken');
  });
  it('F-035 current: wipe clears the block, so the next save is written', () => {
    storage.data.set(SAVE_KEY, '{broken');
    const g = freshController(SEEDS.first); g.wipe();
    expect(saveLoadFailed()).toBe(false); expect(g.save()).toBe(true);
    expect(storage.data.get(SAVE_BACKUP_KEY)).toBe('{broken');
  });
});

describe('F-036 wipe and telemetry', () => {
  /** A controller whose game has logged one equip and replanted once, so all three telemetry keys hold data. */
  function playedController(): GameController {
    const g = freshController(SEEDS.first);
    g.state.meta.loot.items.push(item('old-1')); expect(g.equipItem('old-1')).toBe(true);
    g.state.run.wave = 12; expect(g.replant()).toBe(0);
    for (const k of [TELEMETRY_KEY, LOOT_LOG_KEY, LOOT_START_KEY]) expect(storage.data.has(k)).toBe(true);
    return g;
  }
  it('F-036 current: wipe removes the save but keeps the run records, the loot log and the loot start time', () => {
    const g = playedController(), kept = [TELEMETRY_KEY, LOOT_LOG_KEY, LOOT_START_KEY].map((k) => storage.data.get(k));
    g.wipe();
    expect(storage.data.has(SAVE_KEY)).toBe(false);
    expect([TELEMETRY_KEY, LOOT_LOG_KEY, LOOT_START_KEY].map((k) => storage.data.get(k))).toEqual(kept);
    g.state.meta.loot.items.push(item('new-1')); g.equipItem('new-1');
    expect(readLoot().map((r) => r.kind)).toEqual(['equip', 'equip']);
  });
  // intended (the GameController.wipe comment): "a fresh game never logs the old one's drops"
  it.fails('F-036 intended: after a wipe, the loot log holds only the fresh game\'s records', () => {
    const g = playedController(); g.wipe();
    g.state.meta.loot.items.push(item('new-1')); g.equipItem('new-1');
    expect(readLoot()).toHaveLength(1);
  });
});
