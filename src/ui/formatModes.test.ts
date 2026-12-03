/** Characterization tests (intake:testing-features): the number-format setting and the edge cases of `format.ts::fmt`, beside
 *  the existing `format.test.ts`. */
import { afterEach, describe, expect, it } from 'vitest';
import { fmt, setNumberFormat } from './format';

afterEach(() => setNumberFormat('short'));

describe('fmt modes', () => {
  it('uses the short format until the setting changes, then the chosen one', () => {
    expect(fmt(1234)).toBe('1.23K');
    setNumberFormat('sci'); expect(fmt(1234)).toBe('1.23e3');
    expect(fmt(1234, 'short')).toBe('1.23K');
  });
  it('sci drops the plus sign of the exponent and keeps two decimals', () => {
    expect(fmt(2.5e9, 'sci')).toBe('2.50e9');
  });
});

describe('fmt edges', () => {
  it('below 1000 floors to a whole number, in either mode', () => {
    expect(fmt(999.9, 'short')).toBe('999'); expect(fmt(999.9, 'sci')).toBe('999'); expect(fmt(0.7)).toBe('0');
  });
  it('a non-finite number shows as the infinity sign', () => {
    expect(fmt(Infinity)).toBe('∞'); expect(fmt(NaN)).toBe('∞'); expect(fmt(-Infinity)).toBe('∞');
  });
  it('the Sp unit is the last: larger numbers keep growing in Sp', () => {
    expect(fmt(1e24, 'short')).toBe('1.00Sp');
    expect(fmt(1e27, 'short')).toBe('1000Sp');
  });
});
