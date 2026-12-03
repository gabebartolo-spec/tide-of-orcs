/** GameController fixtures for the integration layer. `GameController` reads the stored save in its constructor, so install a
 *  storage double (`memoryStorage.ts`) first. Seeds differ per fixture so a test can't pass because two runs share one RNG. */
import { GameController } from '../../src/game';
import { clearLoadFailed } from '../../src/save/storage';

/** Distinct RNG seeds for the controllers in one test. */
export const SEEDS = { first: 101, second: 202, third: 303 } as const;

/** A controller on a clean module state: the save module's load-failed flag (module-level, TB-199) is cleared first. */
export function freshController(seed: number = SEEDS.first): GameController {
  clearLoadFailed();
  return new GameController(seed);
}
