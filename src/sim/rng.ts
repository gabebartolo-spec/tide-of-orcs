/** mulberry32: small, fast, seedable. Sim must only use this, never Math.random. */
export interface Rng { next(): number; readonly seed: number }

/** A mulberry32 generator seeded with seed (coerced to uint32); `next()` returns a float in [0, 1). The same seed always gives
 *  the same sequence. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    seed,
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}
