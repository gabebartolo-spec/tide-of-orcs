/** Integration layer smoke test (intake:testing-setup): GameController saves through `src/save/storage.ts` into the
 *  in-memory localStorage double and a new controller loads it back (allowed), and a storage that refuses writes leaves the
 *  stored save untouched while `save()` reports false (denied). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../../src/save/storage';
import { SEEDS, freshController } from '../helpers/controller';
import { fixClock } from '../helpers/clock';
import { installMemoryStorage, type MemoryStorage } from '../helpers/memoryStorage';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

describe('integration layer smoke', () => {
  it('allowed: a saved run is written under SAVE_KEY and a new controller loads its wave', () => {
    const g = freshController(SEEDS.first);
    g.state.run.wave = 7;
    expect(g.save()).toBe(true);
    expect(JSON.parse(storage.data.get(SAVE_KEY)!).run.wave).toBe(7);
    expect(freshController(SEEDS.second).state.run.wave).toBe(7);
  });
  it('denied: when storage refuses writes, save() returns false and the stored save is unchanged', () => {
    const g = freshController(SEEDS.first);
    g.state.run.wave = 3; expect(g.save()).toBe(true);
    const before = storage.data.get(SAVE_KEY);
    storage.failWrites = true;
    g.state.run.wave = 9;
    expect(g.save()).toBe(false);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
    expect(freshController(SEEDS.third).state.run.wave).toBe(3);
  });
});
