/**
 * Local telemetry for testers (TB-070): one record per finished run, kept in its own localStorage key (not part of
 * the save schema) and exported as a JSON file from Settings. Nothing leaves the machine unless the tester sends it.
 */
import { SimState } from '../sim/state';

/** localStorage key of the finished-run records (a JSON array of `RunRecord`). */
export const TELEMETRY_KEY = 'tide-of-orcs-telemetry';
/** Oldest runs drop off past this many. */
export const TELEMETRY_CAP = 500;

/** One finished run, as `runRecord` builds it. `GameController.replant` overwrites `heartwoodGained` and `heartwoodTotal` with the
 *  values `replant` actually paid. `forced` is true when the wall fell; `run` is the 1-based run number (prestiges + 1). */
export interface RunRecord {
  at: string; run: number; forced: boolean; wave: number; seconds: number; kills: number;
  earned: number; starlightPerMin: number; heartwoodGained: number; heartwoodTotal: number;
  ranks: number; vanguardsOnField: number; hwLevels: Record<string, number>;
}

/** Snapshot of the run that is ending; call before replant resets it. */
export function runRecord(s: SimState, heartwoodGained: number, now = new Date()): RunRecord {
  const r = s.run, mins = r.runTime / 60;
  return {
    at: now.toISOString(), run: s.meta.prestiges + 1, forced: r.fallen, wave: r.wave, seconds: Math.round(r.runTime), kills: r.kills,
    earned: Math.round(r.earned), starlightPerMin: mins > 0 ? Math.round(r.earned / mins) : 0,
    heartwoodGained, heartwoodTotal: s.meta.heartwood + heartwoodGained,
    ranks: Object.values(r.levels).reduce((a, b) => a + (b ?? 0), 0), vanguardsOnField: s.vans.count, hwLevels: { ...s.meta.hwLevels },
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** The page's localStorage, or null when it is missing or access throws (tests, sandboxed frames). */
const store = (): Storage | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

/** All stored run records, oldest first. Returns [] when storage is missing, the key is empty, or the JSON is bad or not an array.
 *  Entries are not shape-checked. */
export function readTelemetry(st: Store | null = store()): RunRecord[] {
  try { const v: unknown = JSON.parse(st?.getItem(TELEMETRY_KEY) ?? '[]'); return Array.isArray(v) ? (v as RunRecord[]) : []; } catch { return []; }
}

/** Appends one run record and rewrites the key, keeping only the newest `TELEMETRY_CAP`. A failed write (storage full) is dropped
 *  silently. */
export function appendTelemetry(rec: RunRecord, st: Store | null = store()): void {
  const all = [...readTelemetry(st), rec].slice(-TELEMETRY_CAP);
  try { st?.setItem(TELEMETRY_KEY, JSON.stringify(all)); } catch { /* storage full: drop it */ }
}

/** Loot events (TB-107, loot plan §13): their own key, capped; `min` counts from the first one this browser logged (its own key, so the save schema is untouched). */
export const LOOT_LOG_KEY = 'tide-of-orcs-loot-log';
/** localStorage key holding the epoch ms of this browser's first logged loot event (see `lootStart`). */
export const LOOT_START_KEY = 'tide-of-orcs-telemetry-start';
/** Oldest loot records drop off past this many. */
export const LOOT_LOG_CAP = 5000;
/** What a loot record logs: a drop, an equip, a salvage, an affix reroll, or a new set tier reached. */
export type LootKind = 'drop' | 'equip' | 'salvage' | 'reroll' | 'set';

/** One loot event. `min` is minutes since `lootStart`, to one decimal; the optional fields describe the item where known. */
export interface LootRecord {
  kind: LootKind; wave: number; run: number; min: number;
  rarity?: string; slot?: string; base?: string; set?: string; kept?: boolean; affix?: number; tiers?: number;
}

/** When this browser first logged loot, set on the first call. */
export function lootStart(now: number, st: Store | null = store()): number {
  try {
    const v = Number(st?.getItem(LOOT_START_KEY));
    if (v > 0) return v;
    st?.setItem(LOOT_START_KEY, String(now));
  } catch { /* no storage: count from now */ }
  return now;
}

/** Builds a loot record for the current wave and run number (prestiges + 1), with `min` = (now - start) in minutes, rounded to
 *  0.1; `extra` fields are spread last and override. Pure. */
export function lootRecord(s: SimState, kind: LootKind, extra: Partial<LootRecord>, now: number, start: number): LootRecord {
  return { kind, wave: s.run.wave, run: s.meta.prestiges + 1, min: Math.round(((now - start) / 60000) * 10) / 10, ...extra };
}

/** All stored loot records, oldest first; [] when storage is missing or the JSON is bad or not an array. */
export function readLoot(st: Store | null = store()): LootRecord[] {
  try { const v: unknown = JSON.parse(st?.getItem(LOOT_LOG_KEY) ?? '[]'); return Array.isArray(v) ? (v as LootRecord[]) : []; } catch { return []; }
}

/** Appends the records (a no-op for an empty list) and rewrites the key, keeping the newest `LOOT_LOG_CAP`. A failed write is
 *  dropped silently. */
export function appendLoot(recs: LootRecord[], st: Store | null = store()): void {
  if (!recs.length) return;
  const all = [...readLoot(st), ...recs].slice(-LOOT_LOG_CAP);
  try { st?.setItem(LOOT_LOG_KEY, JSON.stringify(all)); } catch { /* storage full: drop it */ }
}

/** Removes the run records, the loot log and the loot start time, so a wiped game's export holds only the new game
 *  (F-036, director 3 Dec). A storage that refuses is ignored. */
export function clearTelemetry(st: Pick<Storage, 'removeItem'> | null = store()): void {
  for (const k of [TELEMETRY_KEY, LOOT_LOG_KEY, LOOT_START_KEY]) try { st?.removeItem(k); } catch { /* ignore */ }
}

/** The export file's contents. */
export const telemetryJson = (runs: RunRecord[], build = import.meta.env.MODE, loot: LootRecord[] = []): string =>
  JSON.stringify({ game: 'tide-of-orcs', build, exportedAt: new Date().toISOString(), runs, loot }, null, 2);
