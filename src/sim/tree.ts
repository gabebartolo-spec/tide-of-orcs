/** The run's skill tree (rule 4): ranks, starlight costs, unlock rules and the buy intent. */
import { NODE, NodeId, SkillNode } from '../data/skillTree';
import { costWave, nodeCost } from '../data/balance';
import { EventBus } from './events';
import { SimState, recompute } from './state';

/** Ranks bought of node id this run (0 if none). */
export const rankOf = (s: SimState, id: NodeId): number => s.run.levels[id] ?? 0;
/** Starlight cost of node n's next rank: `nodeCost` at the current rank × `costWave` for the current wave, rounded. */
export const costOf = (s: SimState, n: SkillNode): number => Math.round(nodeCost(n.base, n.growth, rankOf(s, n.id)) * costWave(s.run.wave));
/** A path node whose path is not this run's (TB-193c): the tree draws it locked, with a hint to choose its path at Replant. */
export const pathLocked = (s: SimState, n: SkillNode): boolean => !!n.path && n.path !== (s.run.path ?? null);
/** Whether n may be bought: a path node (TB-193a) only while its path is the run's, and a child only once its parent has a rank. */
export const unlocked = (s: SimState, n: SkillNode): boolean => (!n.path || n.path === s.run.path) && (n.parent === null || rankOf(s, n.parent) > 0);
/** Buy allowed: the run has fallen (the tree is bought only between runs, TB-136), n is below max rank, unlocked, and the
 *  run's starlight covers its cost. */
export const canBuy = (s: SimState, n: SkillNode): boolean =>
  s.run.fallen && rankOf(s, n.id) < n.max && unlocked(s, n) && s.run.starlight >= costOf(s, n);

/** Buys one rank of node id when `canBuy` allows: spends starlight, recomputes stats with heal, pushes `bought`. Returns false
 *  and changes nothing otherwise. */
export function buy(s: SimState, ev: EventBus, id: NodeId): boolean {
  const n = NODE[id];
  if (!canBuy(s, n)) return false;
  const r = rankOf(s, id);
  s.run.starlight -= costOf(s, n);
  s.run.levels[id] = r + 1;
  recompute(s, { heal: true });
  ev.push({ t: 'bought', id, firstRank: r === 0 });
  return true;
}
