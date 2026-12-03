/** Deterministic wall clock for tests that reach code reading `Date.now()` (the save's `savedAt`, clock reseeds in
 *  `src/game.ts::clockSeed`). The sim itself never reads the clock. */

/** Replaces `Date.now` with a clock that starts at `startMs` and advances `stepMs` on every read; returns a restore function. */
export function fixClock(startMs = 1_700_000_000_000, stepMs = 0): () => void {
  const real = Date.now;
  let t = startMs - stepMs;
  Date.now = (): number => (t += stepMs);
  return () => { Date.now = real; };
}
