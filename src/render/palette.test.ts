/** Characterization tests (intake:testing-features): the palette colour helpers in `palette.ts`. */
import { describe, expect, it } from 'vitest';
import { P, mixHex, withAlpha } from './palette';

describe('withAlpha', () => {
  it('turns a #rrggbb token into rgba with alpha clamped to 0..1 and rounded to 3 places', () => {
    expect(withAlpha(P.ink, 0.5)).toBe('rgba(22,29,21,0.5)');
    expect(withAlpha('#ffffff', 2)).toBe('rgba(255,255,255,1)');
    expect(withAlpha('#000000', -1)).toBe('rgba(0,0,0,0)');
    expect(withAlpha('#102030', 1 / 3)).toBe('rgba(16,32,48,0.333)');
  });
});

describe('mixHex', () => {
  it('returns either end at t 0 and 1, clamps t outside them, and rounds each channel', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', 5)).toBe('#ffffff');
    expect(mixHex('#000000', '#ffffff', -5)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});
