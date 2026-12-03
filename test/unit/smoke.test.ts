/** Unit layer smoke test (intake:testing-setup): pure sim code runs under the unit project with no DOM. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/sim/rng';
import { createState } from '../../src/sim/state';

describe('unit layer smoke', () => {
  it('the seeded RNG repeats its sequence for one seed and differs for another', () => {
    const a = createRng(42), b = createRng(42), c = createRng(43);
    const seq = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(seq);
    expect(c.next()).not.toBe(seq[0]);
    for (const v of seq) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('a fresh sim state starts at wave 1, not fallen', () => {
    const s = createState(7);
    expect(s.run.wave).toBe(1);
    expect(s.run.fallen).toBe(false);
  });
});
