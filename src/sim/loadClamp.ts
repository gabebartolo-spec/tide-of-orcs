import { NODE } from '../data/skillTree';
import { HW_NODE } from '../data/heartwood';
import { BUILDING } from '../data/camp';
import { isPath } from '../data/paths';
import { TIERS } from '../data/bosses';
import { SLOTS, type Slot } from '../data/loot';
import { ACH, COSMETIC_SLOT, type CosmeticId, type CosmeticSlot } from '../data/achievements';
import type { MetaState, RunState } from './state';

/** A whole number in [lo, hi]; anything that is not a finite number becomes lo. */
const within = (v: unknown, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo;

/** Ranks or levels kept only for ids in the table, each cut into [0, its max]. */
function levelsIn<T>(saved: Record<string, unknown>, table: Readonly<Record<string, T>>, max: (e: T) => number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(saved)) if (Object.hasOwn(table, id)) out[id] = within(v, 0, max(table[id]!));
  return out;
}

/** Corrects a loaded save's values into their data tables (F-027, director 3 Dec): skill ranks, Heartwood ranks and
 *  building levels cut into [0, max] with unknown ids dropped; meta.tier in [1, TIERS.max] and run.tier in [1, meta.tier];
 *  an unknown path becomes none; Glimmer at least 0; nextUid past every item uid; an item worn only in its own slot;
 *  unknown achievement ids dropped; a worn cosmetic or a title kept only when earned. Mutates run and meta in place.
 *  Runs after the nested fill in `game.ts::loadState`, so every object it reads exists. */
export function clampLoaded(run: RunState, meta: MetaState): void {
  run.levels = levelsIn(run.levels, NODE, (n) => n.max) as RunState['levels'];
  meta.hwLevels = levelsIn(meta.hwLevels, HW_NODE, (n) => n.costs.length) as MetaState['hwLevels'];
  meta.camp.levels = levelsIn(meta.camp.levels, BUILDING, (b) => b.costs.length) as MetaState['camp']['levels'];
  meta.tier = within(meta.tier, 1, TIERS.max);
  run.tier = within(run.tier, 1, meta.tier);
  if (run.path !== null && !isPath(run.path)) run.path = null;

  const loot = meta.loot;
  loot.glimmer = Number.isFinite(loot.glimmer) ? Math.max(0, loot.glimmer) : 0;
  const top = loot.items.reduce((m, i) => Math.max(m, Number(i.uid.slice(1)) || 0), 0);
  loot.nextUid = Math.max(within(loot.nextUid, 1, Number.MAX_SAFE_INTEGER), top + 1);
  const equipped: Partial<Record<Slot, string>> = {};
  for (const slot of SLOTS) {
    const uid = loot.equipped[slot];
    if (uid !== undefined && loot.items.some((i) => i.uid === uid && i.slot === slot)) equipped[slot] = uid;
  }
  loot.equipped = equipped;

  const ach = meta.ach;
  ach.earned = ach.earned.filter((id) => Object.hasOwn(ACH, id));
  const owned = new Set(ach.earned.map((id) => ACH[id]!.cosmetic).filter((c) => c !== undefined));
  const worn: Partial<Record<CosmeticSlot, CosmeticId>> = {};
  for (const [slot, id] of Object.entries(ach.worn) as [CosmeticSlot, CosmeticId][]) if (COSMETIC_SLOT[id] === slot && owned.has(id)) worn[slot] = id;
  ach.worn = worn;
  if (ach.title !== null && (!ach.earned.includes(ach.title) || !ACH[ach.title]?.title)) ach.title = null;
}
