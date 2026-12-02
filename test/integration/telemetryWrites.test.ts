/** Characterization tests (intake:testing-features): what `GameController` writes to the telemetry keys (`src/save/telemetry.ts`)
 *  at Replant and on save, with `import.meta.env.DEV` stubbed false as in a shipped build. Finding: F-044 (shipped builds write
 *  logs that only the dev-build "Download run log" button can read, `src/ui/panel.ts`). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOOT_LOG_KEY, LOOT_START_KEY, TELEMETRY_KEY, readLoot, readTelemetry } from '../../src/save/telemetry';
import type { Item } from '../../src/data/loot';
import { SEEDS, freshController } from '../helpers/controller';
import { fixClock } from '../helpers/clock';
import { installMemoryStorage, type MemoryStorage } from '../helpers/memoryStorage';

const START = 1_700_000_000_000;
let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => {
  ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(START);
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true);
});
afterEach(() => { vi.unstubAllEnvs(); restoreClock(); restoreStorage(); });

const item = (uid: string): Item => ({ uid, base: 'ashwood-bow', slot: 'bow', rarity: 'epic', ilvl: 7, affixes: [] });

describe('run records at Replant', () => {
  it('a Replant at wave 12 appends one run record built from the finished run', () => {
    const g = freshController(SEEDS.first), r = g.state.run;
    r.wave = 12; r.runTime = 120; r.kills = 40; r.earned = 600; g.state.meta.prestiges = 1;
    expect(g.replant()).toBe(0);
    const recs = readTelemetry();
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ run: 2, forced: false, wave: 12, seconds: 120, kills: 40, earned: 600, starlightPerMin: 300, heartwoodGained: 0, heartwoodTotal: 0 });
    // runRecord stamps `at` with `new Date()`, which the fixed Date.now does not reach: only its shape is pinned
    expect(recs[0]!.at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  });
  it('a Replant that is not open writes nothing', () => {
    const g = freshController(SEEDS.first);
    expect(g.replant()).toBe(0); expect(storage.data.has(TELEMETRY_KEY)).toBe(false);
  });
});

describe('F-044 telemetry in a shipped build', () => {
  it('F-044 current: with DEV false, Replant writes a run record and a save flushes the buffered loot records', () => {
    expect(import.meta.env.DEV).toBe(false);
    const g = freshController(SEEDS.first);
    g.state.meta.loot.items.push(item('a')); expect(g.equipItem('a')).toBe(true);
    expect(readLoot()).toEqual([{ kind: 'equip', wave: 1, run: 1, min: 0, rarity: 'epic', slot: 'bow', base: 'ashwood-bow' }]);
    expect(storage.data.get(LOOT_START_KEY)).toBe(String(START));
    g.state.run.wave = 12; g.replant();
    expect(readTelemetry()).toHaveLength(1);
  });
  it('F-044 current: every save rewrites the whole loot log', () => {
    const g = freshController(SEEDS.first);
    g.state.meta.loot.items.push(item('a'), item('b'));
    g.equipItem('a'); const first = storage.data.get(LOOT_LOG_KEY)!;
    g.equipItem('b'); const second = storage.data.get(LOOT_LOG_KEY)!;
    expect(second.startsWith(first.slice(0, -1))).toBe(true);
    expect(readLoot()).toHaveLength(2);
  });
  // intended (F-044 asks the owner whether shipped builds should log; this pins the "no" branch): nothing is written to the
  // telemetry keys when the only reader, the dev-build export button, is absent
  it.fails('F-044 intended: with DEV false, no telemetry key is written', () => {
    const g = freshController(SEEDS.first);
    g.state.meta.loot.items.push(item('a')); g.equipItem('a');
    g.state.run.wave = 12; g.replant();
    for (const k of [TELEMETRY_KEY, LOOT_LOG_KEY, LOOT_START_KEY]) expect(storage.data.has(k)).toBe(false);
  });
});
