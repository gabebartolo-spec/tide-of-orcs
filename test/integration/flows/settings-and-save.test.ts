/** Journey 5, settings and save management (`docs/flows/user-flow.md` §5), backend flow layer (intake:testing-user-flows).
 *  Export (OP-031), Import (OP-032) and Wipe (OP-033) through `GameController`, re-reading the stored save after each. The
 *  arming of Import and Wipe (two presses) is panel-only, so it is tested in the UI half, `test/e2e/flows/settings-and-save.spec.ts`.
 *  F-048 (an import reported as stored when storage refused it) is pinned at this layer in
 *  `test/integration/owasp/a10-exceptional.test.ts`; its UI half is in the spec. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../../../src/save/storage';
import { fixClock } from '../../helpers/clock';
import { SEEDS } from '../../helpers/controller';
import { encodeSave } from '../../helpers/craftedSaves';
import { FLOW, campReady, standingAt } from '../../helpers/flowSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import { boot, stored } from './harness';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

describe('journey 5: settings and save management', () => {
  it('export, wipe, import: the exported fallen game comes back whole and is stored', () => {
    const g = boot(storage, campReady(), SEEDS.first);
    const blob = g.exportSave();
    g.wipe();
    expect(storage.data.has(SAVE_KEY)).toBe(false);
    expect(g.state.run.wave).toBe(1);
    g.importSave(blob);
    expect(g.state.run.fallen).toBe(true);
    expect(g.state.run.wave).toBe(FLOW.fallenWave);
    expect(stored(storage)!.run.fallen).toBe(true);
    expect(stored(storage)!.meta.heartwood).toBe(FLOW.heartwood);
  });

  it('importing a standing save into a fallen game leaves a standing run at the imported wave, stored', () => {
    const g = boot(storage, campReady(), SEEDS.second);
    g.importSave(encodeSave(standingAt(FLOW.pullBackWave)));
    expect(g.state.run.fallen).toBe(false);
    expect(stored(storage)!.run.wave).toBe(FLOW.pullBackWave);
    expect(stored(storage)!.run.fallen).toBe(false);
  });

  it('wipe (OP-033) removes the stored save and starts a fresh game at wave 1', () => {
    const g = boot(storage, standingAt(FLOW.savedWave), SEEDS.third);
    g.wipe();
    expect(storage.data.has(SAVE_KEY)).toBe(false);
    expect(g.state.run.wave).toBe(1);
    expect(g.state.meta.prestiges).toBe(0);
  });

  // Negative variant: a string that is not a save. The import throws and neither the game nor storage changes
  it('importing a string that is not a save throws, and the game and the stored save stay as they were', () => {
    const g = boot(storage, standingAt(FLOW.savedWave), SEEDS.first);
    g.save(); const before = storage.data.get(SAVE_KEY);
    expect(() => g.importSave('not a save at all')).toThrow();
    expect(g.state.run.wave).toBe(FLOW.savedWave);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
  });
});
