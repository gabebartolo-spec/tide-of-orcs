/** Route ratchet (intake:testing-authorization). The game has no router (Open question 1), so the "routes" are read at test
 *  time from the two places operations come from: the members of a live `GameController` (its prototype's methods and the
 *  instance's own fields) and the handlers `desktop/main.cjs` registers with Electron (captured by the Electron double).
 *  Each one must map to an operation id with rows in matrix.test.ts, or to the named list of members that are not operations.
 *  A new public intent, field or main-process handler fails this test until it gets an id and matrix rows. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GameController } from '../../../src/game';
import { clearLoadFailed } from '../../../src/save/storage';
import { installMemoryStorage } from '../../helpers/memoryStorage';
import { freshController } from '../../helpers/controller';
import { loadMain } from './electronDouble';

let restore: () => void;
beforeEach(() => { ({ restore } = installMemoryStorage()); });
afterEach(() => { restore(); clearLoadFailed(); });

/** GameController members that are operations (docs/architecture/api-reference.md, Operations). */
const CONTROLLER_OPS: Record<string, string> = {
  setAim: 'OP-004', clearAim: 'OP-005', dropAim: 'OP-006', tick: 'OP-007', noteEvents: 'OP-008', buy: 'OP-009',
  previewNode: 'OP-010', buyHw: 'OP-011', upgradeBuilding: 'OP-012', equipItem: 'OP-013', salvageItem: 'OP-014',
  heirloomItem: 'OP-015', rerollItem: 'OP-016', lockItem: 'OP-017', setLootFilter: 'OP-018', setTitle: 'OP-019',
  wearCosmetic: 'OP-020', summonBoss: 'OP-021', castFireball: 'OP-022', canPullBack: 'OP-023', pullBack: 'OP-024',
  canReplant: 'OP-025', choosePath: 'OP-026', replant: 'OP-027', telemetry: 'OP-028', toSave: 'OP-029', save: 'OP-030',
  exportSave: 'OP-031', importSave: 'OP-032', wipe: 'OP-033', settings: 'OP-034',
};
/** Members that are not operations: TypeScript-private helpers (present at runtime on the prototype), the constructor, and
 *  fields the UI reads but never writes through (the inventory and Open question 1 record this split). */
const CONTROLLER_NOT_OPS: Record<string, string> = {
  constructor: 'boot load, covered by the transition rows',
  announce: 'private: saves newly earned achievements', logLoot: 'private: buffers a loot record', logItem: 'private: buffers an item record',
  reset: 'private: clears events and aim on import or wipe',
  state: 'field: the sim state, read by render and UI', events: 'field: the event bus the frame loop drains',
  aim: 'field: written through OP-004 to OP-006', latch: 'private field: the latched press', lootLog: 'private field: the loot buffer',
};
/** Main-process registrations that are operations, and the ones that are lifecycle only. */
const SHELL_OPS: Record<string, string> = { 'protocol:app': 'OP-001', 'windowOpen': 'OP-002', 'webContents:will-navigate': 'OP-003' };
const SHELL_NOT_OPS: Record<string, string> = { 'window:ready-to-show': 'shows the window', 'app:window-all-closed': 'quits the app' };

describe('route ratchet', () => {
  it('every GameController member at runtime maps to an operation id or a named non-operation', () => {
    const g = freshController();
    const names = new Set([...Object.getOwnPropertyNames(GameController.prototype), ...Object.keys(g)]);
    const unmapped = [...names].filter((n) => !(n in CONTROLLER_OPS) && !(n in CONTROLLER_NOT_OPS));
    expect(unmapped).toEqual([]);
    const gone = Object.keys(CONTROLLER_OPS).filter((n) => !names.has(n));
    expect(gone).toEqual([]);
  });
  it('every handler desktop/main.cjs registers maps to an operation id or a named lifecycle hook', () => {
    const sh = loadMain();
    const names = [
      ...[...sh.protocols.keys()].map((k) => `protocol:${k}`),
      ...(sh.windowOpen ? ['windowOpen'] : []),
      ...[...sh.webContentsOn.keys()].map((k) => `webContents:${k}`),
      ...[...sh.windowOnce.keys()].map((k) => `window:${k}`),
      ...[...sh.appOn.keys()].map((k) => `app:${k}`),
    ];
    expect(names.filter((n) => !(n in SHELL_OPS) && !(n in SHELL_NOT_OPS))).toEqual([]);
    expect(Object.keys(SHELL_OPS).filter((n) => !names.includes(n))).toEqual([]);
  });
  it('the ratchet covers the inventory: 34 operation ids, OP-001 to OP-034, each once', () => {
    const ids = [...Object.values(SHELL_OPS), ...Object.values(CONTROLLER_OPS)].sort();
    expect(ids).toEqual(Array.from({ length: 34 }, (_, i) => `OP-${String(i + 1).padStart(3, '0')}`));
  });
});
