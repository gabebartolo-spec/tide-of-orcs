/** Backend flow harness for the user-journey tests (intake:testing-user-flows). The game has no server: its backend is
 *  `GameController` over browser `localStorage`, so a journey boots a controller over the in-memory storage double with a seeded
 *  save, drives the intents a screen calls, and re-reads the stored save. A "reload" is a new controller over the same storage. */
import type { GameController } from '../../../src/game';
import { SAVE_KEY } from '../../../src/save/storage';
import type { Save } from '../../../src/save/schema';
import type { SimEvent } from '../../../src/sim/events';
import { freshController } from '../../helpers/controller';
import type { MemoryStorage } from '../../helpers/memoryStorage';

/** One sim step at the frame loop's fixed rate. */
export const STEP = 1 / 60;

/** Puts `save` (an object, raw text, or nothing) under the save key and boots a controller with `seed`, as a page load does. */
export function boot(storage: MemoryStorage, save: Save | string | null, seed: number): GameController {
  if (save === null) storage.removeItem(SAVE_KEY);
  else storage.setItem(SAVE_KEY, typeof save === 'string' ? save : JSON.stringify(save));
  return freshController(seed);
}

/** The stored save, parsed, or null. */
export function stored(storage: MemoryStorage): Save | null {
  const raw = storage.data.get(SAVE_KEY);
  return raw === undefined ? null : (JSON.parse(raw) as Save);
}

/** Runs the frame loop for `secs` of sim time, aiming at `aim` every frame (or holding fire), and returns every event drained. */
export function play(game: GameController, secs: number, aim: { x: number; y: number } | null = null): SimEvent[] {
  const out: SimEvent[] = [];
  for (let t = 0; t < secs; t += STEP) {
    if (aim) game.setAim(aim.x, aim.y); else game.clearAim();
    game.tick(STEP);
    out.push(...game.events.drain());
  }
  return out;
}

/** Runs the frame loop with no aim until the run falls or `maxSecs` pass; returns the events and the sim seconds it took. */
export function playUntilFallen(game: GameController, maxSecs: number): { events: SimEvent[]; secs: number } {
  const events: SimEvent[] = [];
  let secs = 0;
  while (!game.state.run.fallen && secs < maxSecs) { game.clearAim(); game.tick(STEP); events.push(...game.events.drain()); secs += STEP; }
  return { events, secs };
}
