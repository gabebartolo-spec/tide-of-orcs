/** The save schema (ARCHITECTURE.md §Save): the current version number, the save's shape, retired node ids the migrations drop,
 *  and the settings defaults and sanitizer. Read by `migrate.ts`, `storage.ts` and `src/game.ts`. */
import { MetaState, RunState } from '../sim/state';
import { VOLUME_MAX, VOLUME_MIN } from '../data/settings';
import { TEXT_SCALE_MAX, TEXT_SCALE_MIN } from '../render/textScale';

/** The schema version this build writes. Bump it with a new entry in `migrate.ts::migrations` and a fixture (rule 5). */
export const CURRENT_VERSION = 18;

/** Node ids removed from the tree; v1 to v2 drops them from saved levels. */
export const RETIRED_NODE_IDS = ['tide', 'current', 'flood', 'silt', 'roots'] as const;
/** v2 to v3: Blood Banners retired; one spawn clock became one per orc kind. */
export const RETIRED_V3 = ['banners'] as const;
/** v3 to v4: the Warboss summon and its nodes give way to boss waves (TB-081). */
export const RETIRED_V4 = ['warboss', 'bossfury', 'bossswarm', 'bounty'] as const;

/** The save as stored (JSON in localStorage): the live run and meta state as-is, plus player settings. `savedAt` is epoch ms. */
export interface SaveV18 {
  version: 18;
  savedAt: number;
  run: RunState;
  meta: MetaState;
  settings: { volume: number; reducedMotion: boolean | null; numberFormat: 'short' | 'sci'; textScale: number };
}
/** The current save shape; `migrate` returns it. Note: this comment used to say v1 had the same shape, but v2..v18 each added
 *  or moved fields (see `migrate.ts::migrations`) (F-018). */
export type Save = SaveV18;

/** Settings for a new game: 70 % volume, reduced motion follows the OS (null), short number format, 100 % text. */
export const defaultSettings = (): SaveV18['settings'] => ({ volume: 0.7, reducedMotion: null, numberFormat: 'short', textScale: 1 });

/** v clamped to [lo, hi] when it is a finite number, else the default d. */
const clampNum = (v: unknown, lo: number, hi: number, d: number): number => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
/** Imported or loaded settings, clamped and coerced field by field; anything unusable falls back to the default (TB-199). */
export function sanitizeSettings(raw: unknown): SaveV18['settings'] {
  const d = defaultSettings(), s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    volume: clampNum(s.volume, VOLUME_MIN, VOLUME_MAX, d.volume),
    reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : null,
    numberFormat: s.numberFormat === 'sci' ? 'sci' : 'short',
    textScale: clampNum(s.textScale, TEXT_SCALE_MIN, TEXT_SCALE_MAX, d.textScale),
  };
}
