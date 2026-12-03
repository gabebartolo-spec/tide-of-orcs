/** Boss waves (TB-081, TB-148): readiness, summoning, the scripted challenge and its payout, including Heartwood (the only
 *  Heartwood source, P-142). Used by `step.ts`, `src/game.ts` and the UI's boss button through GameController. */
import { BOSS_WAVE, bossCount, bossFor, bossWaveAt, bossScript, TIERS, bossHw, tierHw, tierLoot } from '../data/bosses';
import { HW_FX } from '../data/heartwood';
import { hwRank } from './heartwood';
import { waveLoot } from '../data/balance';
import { EventBus } from './events';
import { SimState } from './state';
import { spawnOrc, spawnRow } from './step';

/** Boss waves unlocked so far this run and not yet summoned (one per BOSS_WAVE.every waves reached). */
export const bossesReady = (s: SimState): number => bossCount(s.run.wave) - s.run.bossDone;

/** A boss wave can start: the run stands, none is running, and at least one is unlocked and unspent. */
export const canSummonBoss = (s: SimState): boolean => !s.run.fallen && !s.run.boss && bossesReady(s) > 0;

/** Start a boss wave: a 60 s challenge of scripted mini-waves. Regular marching pauses until it ends. */
export function summonBoss(s: SimState, ev: EventBus): boolean {
  if (!canSummonBoss(s)) return false;
  s.run.bossDone++;
  s.run.boss = { t: 0, next: 0, left: bossScript(s.run.tier).reduce((n, m) => n + m.ys.length, 0) };
  ev.push({ t: 'bossStart' });
  return true;
}

/** A boss wave restored from a save (TB-216b): the field is not saved, so champions already marched are gone and would keep
 *  `left` from ever reaching 0. The challenge starts over from its first mini-wave instead; its charge was already spent. */
export function restartBoss(s: SimState): void {
  if (!s.run.boss) return;
  s.run.boss = { t: 0, next: 0, left: bossScript(s.run.tier).reduce((n, m) => n + m.ys.length, 0) };
}

/** Advance the running boss wave: march due mini-waves; end it when every orc is slain (cleared) or time runs out. */
export function bossStep(s: SimState, ev: EventBus, dt: number): void {
  const b = s.run.boss; if (!b) return;
  b.t += dt;
  const script = bossScript(s.run.tier);
  while (b.next < script.length && script[b.next]!.at <= b.t) {
    const m = script[b.next++]!;
    for (const y of m.ys) {
      const o = spawnOrc(s, m.kind, spawnRow(y), true);
      // the wave being played is the bossDone-th boss wave (summonBoss counted it) (TB-230, TB-277)
      if (o && m.kind === 'boss') o.bossId = bossFor(bossWaveAt(s.run.bossDone)).id;
    }
  }
  const cleared = b.left <= 0;
  if (!cleared && b.t < BOSS_WAVE.secs) return;
  const loot = cleared ? BOSS_WAVE.clearLoot * waveLoot(s.run.wave) * tierLoot(s.run.tier) * s.stats.starMult * (1 + HW_FX.bossPerRank * hwRank(s.meta, 'hw_boss')) : 0;
  // Heartwood drops only here (P-142), banked at once (Heartwood Splinter no longer halves it since TB-128)
  const hw = cleared ? Math.max(1, Math.floor(bossHw(s.run.wave) * tierHw(s.run.tier))) : 0;
  s.run.starlight += loot; s.run.earned += loot; s.run.boss = null; s.meta.heartwood += hw; s.run.hwEarned += hw;
  // stragglers of a failed challenge keep marching as ordinary orcs
  s.orcs.forEach((o) => { o.champ = false; });
  ev.push({ t: 'bossEnd', cleared, loot, hw, secs: b.t });
  // a boss beaten at the highest tier unlocked opens the next one for good (TB-148)
  if (cleared && s.run.tier >= s.meta.tier && s.meta.tier < TIERS.max) { s.meta.tier++; ev.push({ t: 'tierUnlocked', tier: s.meta.tier }); }
}
