/** Encampment upgrades (TB-188a): building levels, their Heartwood and material costs, and the upgrade intent. */
import { BUILDING, BUILDINGS, BuildingId } from '../data/camp';
import { EventBus } from './events';
import { hwSpendable } from './heartwood';
import { MetaState, SimState, recompute } from './state';

/** Elf encampment (TB-188a): permanent buildings, bought like the Heartwood tree (only while the run is fallen). */
export const campLevel = (m: MetaState, id: BuildingId): number => m.camp.levels[id] ?? 0;
/** Heartwood paid into buildings so far. */
export const campSpent = (m: MetaState): number =>
  BUILDINGS.reduce((sum, b) => sum + b.costs.slice(0, campLevel(m, b.id)).reduce((a, c) => a + c.hw, 0), 0);
/** Heartwood and material cost of building id's next level, or null at max level. */
export const campCost = (m: MetaState, id: BuildingId): { hw: number; mat: number } | null => BUILDING[id].costs[campLevel(m, id)] ?? null;
/** Upgrade allowed: the run has fallen (between runs), a next level exists, spendable Heartwood covers it, and the building's
 *  material stock covers its material cost. */
export function canUpgrade(s: SimState, id: BuildingId): boolean {
  if (!Object.hasOwn(BUILDING, id)) return false;   // an id outside the table is refused (F-052)
  const c = campCost(s.meta, id);
  return s.run.fallen && c !== null && hwSpendable(s) >= c.hw && (s.meta.camp.mats[BUILDING[id].mat] ?? 0) >= c.mat;
}
/** Raises building id one level when `canUpgrade` allows; spends the materials (Heartwood is spent implicitly, through
 *  `campSpent`), recomputes stats with heal, pushes `buildingUpgraded`. Returns false and changes nothing otherwise. */
export function upgradeBuilding(s: SimState, ev: EventBus, id: BuildingId): boolean {
  if (!canUpgrade(s, id)) return false;
  const c = campCost(s.meta, id)!, mat = BUILDING[id].mat, m = s.meta.camp;
  m.mats[mat] = (m.mats[mat] ?? 0) - c.mat;
  m.levels[id] = campLevel(s.meta, id) + 1;
  recompute(s, { heal: true });
  ev.push({ t: 'buildingUpgraded', id, level: m.levels[id]! });
  return true;
}
