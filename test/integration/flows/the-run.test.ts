/** Journey 2, the run (`docs/flows/user-flow.md` §2), backend flow layer (intake:testing-user-flows). Drives the frame loop
 *  through `GameController.tick` (OP-007) with and without an aim (OP-004, OP-005) and the boss button's intent (OP-021), and
 *  asserts the run and the stored save. CLAUDE.md rule 2: the elf shoots only while the player aims. The UI half is
 *  `test/e2e/flows/the-run.spec.ts`. Server-side refusals the UI relies on are matrix rows in
 *  `test/integration/authorization/matrix.test.ts` (OP-021-boss-wave, OP-021-fallen). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fixClock } from '../../helpers/clock';
import { SEEDS } from '../../helpers/controller';
import { FLOW, MID_PLAIN, bossReady, fallen, standingAt, strongBow } from '../../helpers/flowSaves';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import { boot, play, stored } from './harness';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(); });
afterEach(() => { restoreClock(); restoreStorage(); });

/** Sim seconds of play in the aim tests: the strong bow's first aimed kill lands at about 11 s. */
const WINDOW = 20;

describe('journey 2: the run', () => {
  it('aiming at the plain makes the elf kill orcs and earn starlight, and the kills reach the save', () => {
    const g = boot(storage, strongBow(), SEEDS.first);
    play(g, WINDOW, MID_PLAIN);
    expect(g.state.run.kills).toBeGreaterThan(0);
    expect(g.state.run.starlight).toBeGreaterThan(0);
    expect(g.state.meta.lifetimeKills).toBe(g.state.run.kills);
    g.save();
    expect(stored(storage)!.meta.lifetimeKills).toBe(g.state.run.kills);
  });

  // Negative variant: the same run with no aim. The elf holds fire, so nothing dies and no starlight is earned
  it('with no aim the elf holds fire: the same run and seed kill nothing and earn nothing', () => {
    const g = boot(storage, strongBow(), SEEDS.first);
    const events = play(g, WINDOW, null);
    expect(g.state.run.kills).toBe(0);
    expect(g.state.run.starlight).toBe(0);
    expect(events.filter((e) => e.t === 'kill')).toEqual([]);
  });

  it('with a boss ready, summoning it (OP-021) starts the boss wave; the save carries it on the next write', () => {
    const g = boot(storage, bossReady(), SEEDS.second);
    expect(g.summonBoss()).toBe(true);
    expect(g.state.run.boss).not.toBeNull();
    expect(stored(storage)!.run.boss).toBeNull();
    g.save();
    expect(stored(storage)!.run.boss).not.toBeNull();
    // the boss button shows "running" now; a second summon is refused (matrix row OP-021-boss-wave)
    expect(g.summonBoss()).toBe(false);
  });

  it('with no boss ready the summon is refused and the run is unchanged (the UI hides the button)', () => {
    const g = boot(storage, standingAt(FLOW.savedWave), SEEDS.third);
    expect(g.summonBoss()).toBe(false);
    expect(g.state.run.boss).toBeNull();
    expect(g.state.run.bossDone).toBe(0);
  });

  it('a fallen run ignores the aim: ticks with an aim kill nothing and the clock stands still', () => {
    const g = boot(storage, fallen(0), SEEDS.first);
    const runTime = g.state.run.runTime, kills = g.state.run.kills;
    play(g, 2, MID_PLAIN);
    expect(g.state.run.runTime).toBe(runTime);
    expect(g.state.run.kills).toBe(kills);
  });
});
