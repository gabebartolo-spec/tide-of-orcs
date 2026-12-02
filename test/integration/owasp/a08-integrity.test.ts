/** OWASP Top 10:2025 A08 Software and Data Integrity Failures, the save as untrusted data (intake:testing-owasp). A save may
 *  carry own `__proto__` keys at any level; `JSON.parse` keeps them as plain own properties, and the load path spreads them
 *  (`src/game.ts::loadState`). These pin that neither import nor boot changes `Object.prototype`. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../../../src/save/storage';
import { fixClock } from '../../helpers/clock';
import { SEEDS, freshController } from '../../helpers/controller';
import { encodeSave, protoKeySaveJson } from '../../helpers/craftedSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => {
  restoreClock(); restoreStorage();
  delete (Object.prototype as Record<string, unknown>).owaspPolluted;
});

const unpolluted = (): void => {
  expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'owaspPolluted')).toBe(false);
  expect(({} as Record<string, unknown>).owaspPolluted).toBeUndefined();
};

describe('A08:2025 a save with __proto__ keys does not change Object.prototype', () => {
  it('the crafted save is a valid save that really carries own __proto__ keys', () => {
    const parsed = JSON.parse(protoKeySaveJson()) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
  });
  it('import loads it without polluting Object.prototype', () => {
    const g = freshController(SEEDS.first);
    expect(() => g.importSave(encodeSave(protoKeySaveJson()))).not.toThrow();
    unpolluted();
    expect(g.state.run.levels.root).toBe(1);
  });
  it('boot loads it from storage without polluting Object.prototype', () => {
    storage.data.set(SAVE_KEY, protoKeySaveJson());
    const g = freshController(SEEDS.second);
    unpolluted();
    expect(g.state.run.levels.root).toBe(1);
  });
});
