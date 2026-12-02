/** Characterization tests (intake:testing-features): boss-wave readiness, summoning, restart on load, payout and tier unlock in
 *  `boss.ts`. */
import { describe, expect, it } from 'vitest';
import { EventBus } from './events';
import { SimState, createState } from './state';
import { bossStep, bossesReady, canSummonBoss, restartBoss, summonBoss } from './boss';
import { BOSS_WAVE, TIERS, bossHw, bossScript, tierHw } from '../data/bosses';

const SEED = 67;
const scriptSize = (tier: number): number => bossScript(tier).reduce((n, m) => n + m.ys.length, 0);
function atWave(w: number): SimState { const s = createState(SEED); s.run.wave = w; return s; }

describe('readiness', () => {
  it('one boss wave unlocks per BOSS_WAVE.every waves, less those already summoned', () => {
    expect(bossesReady(atWave(24))).toBe(0);
    expect(bossesReady(atWave(25))).toBe(1);
    const s = atWave(50); s.run.bossDone = 1; expect(bossesReady(s)).toBe(1);
  });
  it('canSummonBoss needs a standing run, no boss running and one unspent', () => {
    expect(canSummonBoss(atWave(25))).toBe(true);
    const fallen = atWave(25); fallen.run.fallen = true; expect(canSummonBoss(fallen)).toBe(false);
    const running = atWave(25); running.run.boss = { t: 0, next: 0, left: 1 }; expect(canSummonBoss(running)).toBe(false);
    const spent = atWave(25); spent.run.bossDone = 1; expect(canSummonBoss(spent)).toBe(false);
  });
});

describe('summonBoss and restartBoss', () => {
  it('summoning spends the charge and sets left to every orc in the tier script', () => {
    const s = atWave(25), ev = new EventBus(); s.run.tier = 2;
    expect(summonBoss(s, ev)).toBe(true);
    expect(s.run.bossDone).toBe(1); expect(s.run.boss).toEqual({ t: 0, next: 0, left: scriptSize(2) });
    expect(ev.drain()).toEqual([{ t: 'bossStart' }]);
    expect(summonBoss(s, ev)).toBe(false);
  });
  it('restartBoss starts a running challenge over and leaves the charge spent; with no boss it does nothing', () => {
    const s = atWave(25), ev = new EventBus(); summonBoss(s, ev); s.run.boss = { t: 40, next: 3, left: 2 };
    restartBoss(s); expect(s.run.boss).toEqual({ t: 0, next: 0, left: scriptSize(1) }); expect(s.run.bossDone).toBe(1);
    const idle = atWave(25); restartBoss(idle); expect(idle.run.boss).toBe(null);
  });
});

describe('bossStep payout', () => {
  it('a challenge that runs out of time pays no starlight and no Heartwood, and its stragglers stop being champions', () => {
    const s = atWave(25), ev = new EventBus(); summonBoss(s, ev); ev.drain();
    const star = s.run.starlight;
    bossStep(s, ev, BOSS_WAVE.secs);
    expect(s.run.boss).toBe(null); expect(s.run.starlight).toBe(star); expect(s.meta.heartwood).toBe(0);
    let champs = 0, orcs = 0; s.orcs.forEach((o) => { orcs++; if (o.champ) champs++; });
    expect(orcs).toBeGreaterThan(0); expect(champs).toBe(0);
    expect(ev.drain().find((e) => e.t === 'bossEnd')).toEqual({ t: 'bossEnd', cleared: false, loot: 0, hw: 0, secs: BOSS_WAVE.secs });
  });
  it('a cleared challenge pays bossHw × tierHw Heartwood into meta and the run tally', () => {
    const s = atWave(50), ev = new EventBus(); s.run.bossDone = 1; s.run.tier = 2; s.meta.tier = 3;
    summonBoss(s, ev); s.run.boss!.left = 0;
    bossStep(s, ev, 0.02);
    const hw = Math.floor(bossHw(50) * tierHw(2));
    expect(hw).toBe(12);
    expect(s.meta.heartwood).toBe(hw); expect(s.run.hwEarned).toBe(hw); expect(s.run.starlight).toBeGreaterThan(0);
  });
});

describe('tier unlock', () => {
  const clearAt = (runTier: number, metaTier: number): { s: SimState; ev: EventBus } => {
    const s = atWave(25), ev = new EventBus(); s.run.tier = runTier; s.meta.tier = metaTier;
    summonBoss(s, ev); s.run.boss!.left = 0; bossStep(s, ev, 0.02); return { s, ev };
  };
  it('clearing at the highest unlocked tier opens the next one', () => {
    const { s, ev } = clearAt(1, 1);
    expect(s.meta.tier).toBe(2); expect(ev.drain()).toContainEqual({ t: 'tierUnlocked', tier: 2 });
  });
  it('clearing below the highest tier, or at TIERS.max, opens nothing', () => {
    expect(clearAt(1, 2).s.meta.tier).toBe(2);
    expect(clearAt(TIERS.max, TIERS.max).s.meta.tier).toBe(TIERS.max);
  });
});
