/** Journey 1, boot and load (`docs/flows/user-flow.md` §1), backend flow layer (intake:testing-user-flows). A page load is a
 *  `GameController` built over the storage the last session left. Each test boots from a seeded save and asserts the game it
 *  starts and what storage holds afterwards; a "reload" is a second controller over the same storage. The UI half is
 *  `test/e2e/flows/boot-and-load.spec.ts`. Finding: F-035 (a session after a failed load is never saved, and nothing says so). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_BACKUP_KEY, SAVE_KEY, saveLoadFailed } from '../../../src/save/storage';
import { fixClock } from '../../helpers/clock';
import { SEEDS } from '../../helpers/controller';
import { FLOW, UNREADABLE_SAVE, fallen, standingAt } from '../../helpers/flowSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import { boot, stored } from './harness';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

describe('journey 1: boot and load', () => {
  it('with no save, a fresh standing game boots at wave 1 and the first save creates the key', () => {
    const g = boot(storage, null, SEEDS.first);
    expect(g.state.run.wave).toBe(1);
    expect(g.state.run.fallen).toBe(false);
    expect(saveLoadFailed()).toBe(false);
    expect(storage.data.has(SAVE_KEY)).toBe(false);
    expect(g.save()).toBe(true);
    expect(stored(storage)!.run.wave).toBe(1);
  });

  it('a stored standing run comes back at its wave with its settings, and saving again keeps them', () => {
    const save = standingAt(FLOW.savedWave);
    save.settings.volume = FLOW.volume;
    const g = boot(storage, save, SEEDS.second);
    expect(g.state.run.wave).toBe(FLOW.savedWave);
    expect(g.state.run.fallen).toBe(false);
    expect(g.settings.volume).toBe(FLOW.volume);
    g.save();
    expect(stored(storage)!.run.wave).toBe(FLOW.savedWave);
    expect(stored(storage)!.settings.volume).toBe(FLOW.volume);
  });

  it('a stored fallen run boots fallen, and its frozen field does not move on a tick', () => {
    const g = boot(storage, fallen(0), SEEDS.third);
    expect(g.state.run.fallen).toBe(true);
    const runTime = g.state.run.runTime;
    g.setAim(100, 100); g.tick(1);
    expect(g.state.run.runTime).toBe(runTime);
  });

  it('a settings change (OP-034) saved in one session is there after a reload', () => {
    const g = boot(storage, standingAt(FLOW.savedWave), SEEDS.first);
    g.settings.volume = FLOW.volume;
    expect(g.save()).toBe(true);
    const reloaded = boot(storage, storage.data.get(SAVE_KEY)!, SEEDS.second);
    expect(reloaded.settings.volume).toBe(FLOW.volume);
    expect(reloaded.state.run.wave).toBe(FLOW.savedWave);
  });

  // Negative variant (load-failed save state). F-035: the session after a failed load is played but never stored (current)
  it('F-035 current: after an unreadable save the game boots fresh, the session is not stored, and a reload boots fresh again', () => {
    const g = boot(storage, UNREADABLE_SAVE, SEEDS.first);
    expect(g.state.run.wave).toBe(1);
    expect(saveLoadFailed()).toBe(true);
    expect(storage.data.get(SAVE_BACKUP_KEY)).toBe(UNREADABLE_SAVE);
    g.settings.volume = FLOW.volume; g.state.run.wave = FLOW.savedWave;
    expect(g.save()).toBe(false);
    expect(storage.data.get(SAVE_KEY)).toBe(UNREADABLE_SAVE);
    const reloaded = boot(storage, storage.data.get(SAVE_KEY)!, SEEDS.second);
    expect(reloaded.state.run.wave).toBe(1);
    expect(reloaded.settings.volume).not.toBe(FLOW.volume);
  });
});
