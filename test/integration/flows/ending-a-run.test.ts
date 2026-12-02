/** Journey 3, ending a run (`docs/flows/user-flow.md` §3), backend flow layer (intake:testing-user-flows). The run ends when
 *  the wall reaches 0 HP on a tick, or when the player presses Pull back (OP-024) from wave 12. Each test asserts the
 *  `barricadeFell` event the panel reacts to and the run the save keeps. The UI half is `test/e2e/flows/ending-a-run.spec.ts`.
 *  Refusals are matrix rows in `test/integration/authorization/matrix.test.ts` (OP-024-standing, OP-024-fallen).
 *  Finding: F-043 (the save keeps no pulled-back flag, so the overlay shows the fall title after a reload). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PRESTIGE } from '../../../src/data/balance';
import { SAVE_KEY } from '../../../src/save/storage';
import type { SimEvent } from '../../../src/sim/events';
import { fixClock } from '../../helpers/clock';
import { SEEDS } from '../../helpers/controller';
import { FLOW, fallen, standingAt, weakWall } from '../../helpers/flowSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import { boot, playUntilFallen, stored } from './harness';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

type Fell = Extract<SimEvent, { t: 'barricadeFell' }>;
const fellEvents = (events: readonly SimEvent[]): Fell[] => events.filter((e): e is Fell => e.t === 'barricadeFell');

describe('journey 3: ending a run', () => {
  it('Pull back opens at wave 12 (PRESTIGE.voluntaryWave), as the panel shows it', () => {
    expect(PRESTIGE.voluntaryWave).toBe(FLOW.pullBackWave);
  });

  it('the wall reaching 0 HP on a tick ends the run: one barricadeFell, not chosen, and the save keeps a fallen run with the wall at 0', () => {
    const g = boot(storage, weakWall(1), SEEDS.first);
    const { events, secs } = playUntilFallen(g, 60);
    expect(g.state.run.fallen).toBe(true);
    expect(secs).toBeLessThan(60);
    const fell = fellEvents(events);
    expect(fell).toHaveLength(1);
    expect(fell[0]!.chosen).toBeFalsy();
    g.save();
    expect(stored(storage)!.run.fallen).toBe(true);
    expect(stored(storage)!.run.barHp).toBe(0);
  });

  it('Pull back at wave 12 (OP-024) ends the run by choice: barricadeFell chosen, and the save keeps a fallen run with the wall standing', () => {
    const g = boot(storage, standingAt(FLOW.pullBackWave), SEEDS.second);
    expect(g.pullBack()).toBe(true);
    const fell = fellEvents(g.events.drain());
    expect(fell).toHaveLength(1);
    expect(fell[0]!.chosen).toBe(true);
    expect(g.state.meta.bestWave).toBe(FLOW.pullBackWave);
    // OP-024 does not save; the next write carries it
    expect(stored(storage)!.run.fallen).toBe(false);
    g.save();
    expect(stored(storage)!.run.fallen).toBe(true);
    expect(stored(storage)!.run.barHp).toBe(g.state.stats.barMax);
    expect(stored(storage)!.run.barHp).toBeGreaterThan(0);
  });

  // Negative variant (wrong state): below wave 12 the UI hides Pull back and the intent refuses (matrix row OP-024-standing)
  it('below wave 12 Pull back is refused: no event, the run stands, nothing changes in the save', () => {
    const g = boot(storage, standingAt(FLOW.belowPullBack), SEEDS.third);
    g.save(); const before = storage.data.get(SAVE_KEY);
    expect(g.pullBack()).toBe(false);
    expect(fellEvents(g.events.drain())).toEqual([]);
    expect(g.state.run.fallen).toBe(false);
    g.save();
    expect(stored(storage)!.run.fallen).toBe(false);
    expect(stored(storage)!.run.wave).toBe(JSON.parse(before!).run.wave);
  });

  it('a run that has already fallen cannot be pulled back again (matrix row OP-024-fallen)', () => {
    const g = boot(storage, fallen(0), SEEDS.first);
    expect(g.pullBack()).toBe(false);
    expect(fellEvents(g.events.drain())).toEqual([]);
  });

  // F-043: the pulled-back choice lives only on the live event; the stored run has no field for it (current)
  it('F-043 current: the stored run of a pulled-back game has no pulled-back flag, and reloading it pushes no barricadeFell', () => {
    const g = boot(storage, standingAt(FLOW.pullBackWave), SEEDS.second);
    g.pullBack(); g.save();
    const run = stored(storage)!.run as unknown as Record<string, unknown>;
    expect(Object.keys(run).filter((k) => /chosen|pulled|voluntary/i.test(k))).toEqual([]);
    const reloaded = boot(storage, storage.data.get(SAVE_KEY)!, SEEDS.third);
    expect(reloaded.state.run.fallen).toBe(true);
    expect(fellEvents(reloaded.events.drain())).toEqual([]);
  });

  // F-043: the stored wall HP already tells the two endings apart: 0 after a fall, above 0 after Pull back
  it('F-043 evidence: a fallen save has the wall at 0 and a pulled-back save has it above 0', () => {
    const fell = boot(storage, weakWall(1), SEEDS.first);
    playUntilFallen(fell, 60); fell.save();
    const fellHp = stored(storage)!.run.barHp;
    const pulled = boot(storage, standingAt(FLOW.pullBackWave), SEEDS.second);
    pulled.pullBack(); pulled.save();
    expect(fellHp).toBe(0);
    expect(stored(storage)!.run.barHp).toBeGreaterThan(0);
  });
});
