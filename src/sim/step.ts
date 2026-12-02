/** The fixed-step simulation tick (rule 7): wave clock, spawns, boss waves, orcs, the elf's aimed lob, companions, vanguard,
 *  shots and zones. `step` is called by `GameController.tick` and by the headless balance runner. */
import { wallX } from './wallLine';
import { ARROWS, BARRICADE, FIELD, SIM_MISC, VANGUARD, LOB, ORC_WOB, PLAYER, SOURCES, WAVE_LEN, checkpointFor, waveHP, waveInterval, waveLoot, waveSpeedMult } from '../data/balance';
import { FIREBALL, ORC_FX, ORC_KINDS, ORC_TYPES, OrcKind } from '../data/orcs';
import { EventBus } from './events';
import { Orc, Projectile, SimState, Wolf } from './state';
import { MYTHIC_FX, SET_FX } from '../data/lootTables';
import { PATH_FX } from '../data/paths';
import { FX, bounce, damage, drawMult, rootOrc, impact, lob, nearestOrc, rollFx, shoot, starfall, takenMult, unitHit, volley } from './combat';
import { barricadeHit, barricadeRegen } from './barricade';
import { bossStep } from './boss';
import { BOSS_FX, bossTrait, isBossWave, tierHp, tierLoot } from '../data/bosses';
import { engagedVanguard, hurtVanguard, vanguardStep } from './vanguard';
import { fireballLands, shamanCast, witchCast } from './shaman';

/** Player aim: the pointer's position on the field, or null when the player is not aiming. The elf only shoots while aimed. */
export interface Inputs { aim: { x: number; y: number } | null }
/** No aim: the elf holds fire. Used by tests. */
export const noInputs: Inputs = { aim: null };

const H = FIELD.h, W = FIELD.w, BAR_W = FIELD.barW, ELF_X = FIELD.elfX;
/** Euclidean distance between two points. */
const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

/** The spawn row at fraction `f` (0 back, 1 front) of the meadow band orcs march on; boss scripts place their lines with it too. */
export const spawnRow = (f: number): number => SIM_MISC.spawnTop + f * (H - SIM_MISC.spawnYPad - SIM_MISC.spawnTop);

/** The Hound-Master's call (TB-277): BOSS_FX.houndCall wolf riders spawn level with him, spread either side. */
function callHounds(s: SimState, o: Orc): void {
  for (let k = 0; k < BOSS_FX.houndCall; k++) {
    const h = spawnOrc(s, 'wolfrider', Math.min(H - o.r, Math.max(o.r, o.y + (k % 2 ? 1 : -1) * o.r * 2 * (1 + (k >> 1)))));
    if (h) h.x = o.x + o.r;
  }
}

/** March one orc in from the right edge, at height y (a random spawn row if omitted), scaled by wave, kind, summon nodes and
 *  boss tier. Returns the orc, or null when the orc pool is full (`ORC_CAP`); a champion that finds no slot still counts
 *  off the running boss wave's `left`, so the wave can clear. Draws from `s.rng`. Note: this comment used to say it returns
 *  false and sat on `callHounds` (F-022). */
export function spawnOrc(s: SimState, kind: OrcKind, y?: number, champ = false): Orc | null {
  const w = s.run.wave, F = s.stats.foes[kind];
  const o = s.orcs.alloc(); if (!o) { if (champ && s.run.boss) s.run.boss.left--; return null; }
  const T = ORC_TYPES[kind];
  const hp = waveHP(w) * T.hp * F.hp * tierHp(s.run.tier);
  o.kind = kind; o.x = W + SIM_MISC.spawnXPad; o.y = y ?? spawnRow(s.rng.next());
  o.hp = hp; o.maxhp = hp; o.spd = T.speed * waveSpeedMult(w); o.r = T.radius; o.atk = hp * BARRICADE.orcAtkFrac;
  o.loot = waveLoot(w) * T.loot * F.loot * tierLoot(s.run.tier);
  o.dead = false; o.burn = 0; o.bleed = 0; o.slow = 0; o.pin = 0; o.root = 0; o.chill = 0; o.stun = 0; o.poison = 0; o.poisonDps = 0; o.hitT = 0; o.wob = s.rng.next() * SIM_MISC.tau; o.walk = o.wob * o.r; o.swingT = s.rng.next(); o.champ = champ;
  o.gen++; o.leapt = false; o.castT = s.rng.next() * FIREBALL.every; o.drum = false; o.bossId = ''; o.beats = 0;
  return o;
}

/* ---------- one fixed step ---------- */
/** Advances the sim by dt seconds with the given aim, pushing events to ev. Does nothing on a fallen run. Mutates s; all
 *  randomness comes from its seeded rngs. */
export function step(s: SimState, dt: number, inputs: Inputs, ev: EventBus): void {
  let st = s.stats; const run = s.run; // st is re-read where a kill can recompute the stats (TB-219)
  if (run.fallen) return;
  s.tick++; s.t += dt; run.runTime += dt;

  run.waveT += dt;
  if (run.waveT >= WAVE_LEN) { run.waveT -= WAVE_LEN; run.wave++; s.meta.bestWave = Math.max(s.meta.bestWave, run.wave); s.meta.checkpoint = Math.max(s.meta.checkpoint, checkpointFor(run.wave)); ev.push({ t: 'wave', wave: run.wave }); if (isBossWave(run.wave)) ev.push({ t: 'bossReady' }); }

  // each kind marches on its own clock from its join wave (TB-158); a boss wave pauses them all and plays its script instead
  bossStep(s, ev, dt);
  for (const k of ORC_KINDS) {
    const F = st.foes[k], from = ORC_TYPES[k].from; if (!from || run.wave < from || run.boss) continue;
    const iv = waveInterval(run.wave) * ORC_TYPES[k].every / F.spawn;
    run.foeT[k] = (run.foeT[k] ?? 0) + dt;
    while ((run.foeT[k] ?? 0) >= iv) { run.foeT[k]! -= iv; spawnOrc(s, k); }
  }

  barricadeRegen(s, dt);
  vanguardStep(s, ev, dt);
  zoneStep(s, dt);

  // orcs: a war drummer's beat quickens those near it (one drum's worth, never stacked)
  // TB-277: a late boss's trait (the War-Chief drums the whole field; the Fire-Witch quickens every shaman)
  let fieldDrum = false, witch = false;
  s.orcs.forEach((o) => { o.drum = false; if (!o.dead && o.bossId) { const t = bossTrait(o.bossId); if (t === 'drum') fieldDrum = true; else if (t === 'fire') witch = true; } });
  s.orcs.forEach((d) => {
    if (d.dead) return;
    if (fieldDrum && d.bossId && bossTrait(d.bossId) === 'drum') { d.castT = Math.min(d.castT, ORC_FX.drumEvery) - dt; if (d.castT <= 0) { d.castT += ORC_FX.drumEvery; ev.push({ t: 'drumBeat', x: d.x, y: d.y }); } }
    if (d.kind !== 'drummer') return;
    d.castT = Math.min(d.castT, ORC_FX.drumEvery) - dt; if (d.castT <= 0) { d.castT += ORC_FX.drumEvery; d.beats++; ev.push({ t: 'drumBeat', x: d.x, y: d.y }); }
    s.orcs.forEach((o) => { if (!o.dead && o !== d && (o.x - d.x) ** 2 + (o.y - d.y) ** 2 < ORC_FX.drumReach ** 2) o.drum = true; });
  });
  if (fieldDrum) s.orcs.forEach((o) => { if (!o.dead && !(o.bossId && bossTrait(o.bossId) === 'drum')) o.drum = true; });
  s.orcs.forEach((o) => {
    if (o.dead || run.fallen) return;
    o.wob += dt * ORC_WOB;
    if (o.burn > 0) { o.burn -= dt; o.hp -= st.dmg * SOURCES.burnFrac * st.burn * takenMult(s, o) * dt; if (o.hp <= 0) { damage(s, ev, o, 0, 'burn'); return; } }
    // Venom (TB-193a): poison ticks like a burn
    if (o.poison > 0) { o.poison -= dt; o.hp -= o.poisonDps * takenMult(s, o) * dt; if (o.hp <= 0) { damage(s, ev, o, 0, 'venom'); return; } }
    if (o.bleed > 0) o.bleed -= dt;
    if (o.slow > 0) o.slow -= dt;
    if (o.pin > 0) o.pin -= dt;
    if (o.root > 0) o.root -= dt;
    if (o.hitT > 0) o.hitT -= dt;
    // Thunderclap holds an orc still; Frost Arrows slow its march and its swing.
    if (o.stun > 0) { o.stun -= dt; return; }
    const pace = o.chill > 0 ? 1 - st.slow : 1;
    if (o.chill > 0) o.chill -= dt;
    // TB-087: a raging berserker runs and hits harder; a drum's beat quickens step and blow
    // TB-277: the Unbroken rages like a berserker, and harder again below rage2At
    const trait = o.bossId ? bossTrait(o.bossId) : null;
    const rage = (o.kind === 'berserker' || trait === 'rage') && o.hp < o.maxhp * ORC_FX.rageAt, drum = o.drum ? 1 + ORC_FX.drumBoost : 1;
    const rage2 = trait === 'rage' && o.hp < o.maxhp * BOSS_FX.rage2At ? BOSS_FX.rage2Hit : 1;
    const hit = o.atk * BARRICADE.orcSwing * drum * (rage ? ORC_FX.rageHit : 1) * rage2, walk = drum * (rage ? ORC_FX.rageSpeed : 1);
    // the shaman and the war drummer hold back from the wall (so do the Fire-Witch and the War-Chief); the shaman lobs fire, the drummer never strikes
    const halt = o.kind === 'shaman' || trait === 'fire' ? ORC_FX.shamanHalt : o.kind === 'drummer' || trait === 'drum' ? ORC_FX.drummerHalt : 0;
    const wx = wallX(o.y);
    // the Hound-Master calls wolf riders in beside him while he lives
    if (trait === 'hounds') { o.castT -= dt; if (o.castT <= 0) { o.castT = BOSS_FX.houndEvery; callHounds(s, o); } }
    if (halt && o.x <= wx + halt) {
      o.x = wx + halt;
      if (o.kind === 'shaman') { o.castT -= dt * pace * (witch ? BOSS_FX.shamanQuick : 1); if (o.castT <= 0) { o.castT = FIREBALL.every; shamanCast(s, ev, o); } }
      else if (trait === 'fire') { o.castT -= dt * pace; if (o.castT <= 0) { o.castT = BOSS_FX.fireEvery; witchCast(s, ev, o); } }
      return;
    }
    const v = halt ? null : engagedVanguard(s, o);
    if (v && o.kind === 'wolfrider' && !o.leapt) {
      // the rider's wolf leaps its first vanguard and lands beyond it
      o.leapt = true; o.x = Math.max(wx + o.r, v.x - o.r - VANGUARD.engageRange - 4); ev.push({ t: 'riderLeap', x: o.x, y: o.y });
      return;
    }
    if (v) {
      o.swingT += dt * pace;
      if (o.swingT >= BARRICADE.orcSwing) { o.swingT = 0; ev.push({ t: 'orcSwing', kind: o.kind, x: o.x, y: o.y, tx: v.x, ty: v.y, r: o.r }); hurtVanguard(s, ev, v, hit); }
      return;
    }
    if (o.x <= wx + o.r) {
      o.x = wx + o.r; o.swingT += dt * pace;
      if (o.swingT >= BARRICADE.orcSwing) { o.swingT = 0; ev.push({ t: 'orcSwing', kind: o.kind, x: o.x, y: o.y, tx: wx, ty: o.y, r: o.r }); barricadeHit(s, ev, hit * BARRICADE.wallMult, o.y); }
      if (st.spikes > 0) damage(s, ev, o, st.dmg * st.spikes * dt, 'thorns');
      return;
    }
    if (o.pin > 0 || o.root > 0) return;
    { const m = o.spd * walk * pace * (o.slow > 0 ? 1 - SET_FX.slow : 1) * dt; o.x -= m; o.walk += Math.abs(m); }
  });
  if (run.fallen) return;

  st = s.stats; // the orcs' hits and kills above may have recomputed the stats
  // archers
  const shooters: [number, number][] = [[ELF_X, H / 2], [ELF_X - 10, H / 2 - SOURCES.archerOffsetY], [ELF_X - 10, H / 2 + SOURCES.archerOffsetY]];
  // The elf: an arcing shot onto the aim circle, only while the player aims. The draw holds when ready; it never banks.
  // Thunder's Memory, the First Wolf and Heartwood Splinter quicken the draw (combat.drawMult)
  if (run.thunder > 0) run.thunder = Math.max(0, run.thunder - dt);
  const lobCd = st.lobCd * drawMult(s);
  run.shotT[0] = Math.min(lobCd, (run.shotT[0] ?? 0) + dt);
  if (run.shotT[0] >= lobCd && inputs.aim && inputs.aim.x > wallX(inputs.aim.y)) {
    let { x, y } = inputs.aim;
    // Each owned enchantment rolls its chance (TB-111). A moon shot's circle settles onto the nearest orc near the aim point.
    // Fang of the Coiled Serpent: every few shots is a venom arrow that splits into three (TB-193a)
    const fang = st.fang > 0 && ++s.fangN % PATH_FX.fangEvery === 0;
    const fx = rollFx(s) | (fang ? FX.VENOM : 0), moonShot = st.homing && (fx & FX.MOON) > 0;
    const home = moonShot ? nearestOrc(s, x, y, (o) => dist(o.x, o.y, x, y) < st.homeR) : null;
    if (home) { x = home.x; y = home.y; }
    run.shotT[0] = 0; lob(s, ELF_X, H / 2, x, y, fx, ev); ev.push({ t: 'loose' });
    if (fx & FX.FIRE) ev.push({ t: 'ignite' });
    if (st.starP > 0 && s.rng.next() < st.starP) starfall(s, ev);
    // Pale Moon: each moon shot costs wall, but never takes it below the floor
    if (moonShot && st.fullMoon) { const c = st.barMax * MYTHIC_FX.moonCost; if (run.barHp - c >= st.barMax * MYTHIC_FX.moonCostFloor) run.barHp -= c; }
    // Split Shot: extra arrows land at random inside the circle (the Fang's venom arrow splits into more).
    for (let k = 1; k < st.arrows + (fang ? PATH_FX.fangSplit : 0); k++) {
      const a = s.rng.next() * SIM_MISC.tau, d = s.rng.next() * st.radius * LOB.splitSpread;
      lob(s, ELF_X, H / 2, x + Math.cos(a) * d, y + Math.sin(a) * d, fx, ev);
    }
  }
  // Packlord 4: companions strike faster while an orc is near the wall (Rangers and Wardens too, TB-219)
  const haste = st.petHaste > 0 && nearestOrc(s, wallX(H / 2), H / 2, (o) => o.x < wallX(o.y) - BAR_W + SET_FX.nearWall) ? 1 + st.petHaste : 1;
  const pet = st.petDmg;
  // Rangers and wardens keep straight volleys at the nearest orc, each on its own unit nodes.
  for (let i = 1; i <= st.archers && i < 3; i++) {
    const U = st.units[i === 1 ? 'ranger' : 'warden'];
    run.shotT[i] = (run.shotT[i] ?? 0) + dt;
    if (run.shotT[i]! < 1 / (st.fireRate * U.rate * haste)) continue;
    const [sx, sy] = shooters[i]!;
    const tg = nearestOrc(s, sx, sy);
    if (tg) { run.shotT[i] = 0; volley(s, sx, sy, tg.x, tg.y, SOURCES.archerDmgFrac * st.kin * pet * U.dmg, tg, U); }
  }
  if (st.knives) { run.knifeT += dt; if (run.knifeT >= 1 / st.knives.rate) { const tg = nearestOrc(s, ELF_X, H / 2); if (tg) {
    run.knifeT = 0; ev.push({ t: 'knife' }); const ang = Math.atan2(tg.y - H / 2, tg.x - ELF_X);
    // Nightknife 6: every third throw is a Fan, a cone of knives; Knife Fan adds knives to every throw
    const fan = st.knifeFan > 0 && ++s.knifeN % SET_FX.fanEvery === 0, n = (fan ? SET_FX.fanKnives : 1) + st.knifeExtra;
    for (let i = 0; i < n; i++) shoot(s, 'knife', ELF_X, H / 2, ang + (i - (n - 1) / 2) * SET_FX.fanRad, SOURCES.knives.speed, st.knives.dmg, 0, i === (n - 1) / 2 ? tg : null);
  } } }
  if (st.ballista) { run.ballT += dt; if (run.ballT >= st.ballCd) { const tg = nearestOrc(s, ELF_X, H / 2); if (tg) { run.ballT = 0; shoot(s, 'bolt', ELF_X + 6, H / 2 - 40, Math.atan2(tg.y - H / 2 + 40, tg.x - ELF_X), SOURCES.ballista.speed, st.ballista, 99, null); } } }

  if (st.storm) {
    run.stormT += dt;
    if (run.stormT >= st.stormCd) {
      run.stormT = 0;
      const seen = new Set<Orc>(); const pts: [number, number][] = [];
      let cur = nearestOrc(s, wallX(H / 2) - BAR_W + SOURCES.storm.seekX, H / 2), cap = st.chain, reb = 0;
      while (cur && pts.length < cap) {
        const c = cur; seen.add(c); pts.push([c.x, c.y]); damage(s, ev, c, st.dmg * SOURCES.storm.mult * st.kin * st.stormDmg, 'storm');
        // Stormcaller 6: a killing link strikes again from the corpse
        if (c.dead && reb < st.rebound) { reb++; cap++; }
        cur = nearestOrc(s, c.x, c.y, (o) => !seen.has(o) && dist(o.x, o.y, c.x, c.y) < st.chainJump);
      }
      if (pts.length) {
        ev.push({ t: 'storm', pts });
        if (st.stormStore) { if (run.thunder <= 0) ev.push({ t: 'thunder' }); run.thunder = MYTHIC_FX.thunderDrawSecs * st.echo; }
      }
    }
  }

  if (st.wolf) {
    while (s.pack.length < st.extraWolves) s.pack.push({ ...s.wolf, y: s.wolf.y + SOURCES.wolf.reach * 2 * (s.pack.length + 1) });
    wolfStep(s, ev, s.wolf, dt, haste, st.wolf * pet);
    for (let i = 0; i < st.extraWolves; i++) wolfStep(s, ev, s.pack[i]!, dt, haste, st.wolf * pet);
  }
  // Foxfire Tail (TB-193a): a spectral fox hunts like the wolf, its bite grown by the companions in the field
  if (st.foxfire) wolfStep(s, ev, s.fox, dt, haste, st.foxfire * pet);

  if (st.hawk) {
    const hk = s.hawk, U = st.units.hawk; hk.a += dt * SOURCES.hawk.orbitSpeed; run.hawkT += dt * haste * U.rate;
    const O = SOURCES.hawk; hk.x = O.orbitX + Math.cos(hk.a) * O.orbitRx; hk.y = H / 2 + Math.sin(hk.a * O.orbitYSpeed) * O.orbitRy;
    if (run.hawkT >= SOURCES.hawk.cd) {
      run.hawkT = 0; let best: Orc | null = null, bn = -1;
      s.orcs.forEach((o) => { if (o.dead) return; let n = 0; s.orcs.forEach((p) => { if (!p.dead && dist(p.x, p.y, o.x, o.y) < SOURCES.hawk.radius) n++; }); if (n > bn) { bn = n; best = o; } });
      if (best) { const b = best as Orc; s.orcs.forEach((p) => { if (!p.dead && dist(p.x, p.y, b.x, b.y) < SOURCES.hawk.radius) damage(s, ev, p, unitHit(s, U, st.dmg * SOURCES.hawk.mult * st.kin * pet * U.dmg), 'hawk'); }); ev.push({ t: 'hawkDive', x: b.x, y: b.y }); hk.x = b.x; hk.y = b.y - SOURCES.hawk.diveLift; }
    }
  }

  if (st.treant) {
    const U = st.units.treant; run.treantT += dt * haste * U.rate;
    if (run.treantT >= SOURCES.treant.cd) {
      run.treantT = 0; let any = false;
      s.orcs.forEach((o) => { if (!o.dead && o.x < wallX(o.y) - BAR_W + SOURCES.treant.range) { damage(s, ev, o, unitHit(s, U, st.dmg * SOURCES.treant.mult * st.kin * pet * U.dmg), 'treant'); if (st.treantRoot) rootOrc(o, SET_FX.rootSecs); any = true; } });
      if (any) ev.push({ t: 'treantStamp', x: wallX(H / 2 + 30) + 36, y: H / 2 + 30 });
    }
  }

  // projectiles
  s.shots.forEach((a: Projectile) => {
    st = s.stats; // a kill earlier this step may have swapped the worn set (dropLoot -> recompute)
    if (s.run.fallen) return; // the run froze mid-loop (TB-216a): nothing else resolves
    if (a.kind === 'fireball') {
      // The shaman's fireball (TB-127): the lob's parabola on its own timings; burns every vanguard in its circle, or the wall (TB-087).
      a.t += dt; const u = Math.min(1, a.t / FIREBALL.flight);
      a.x = a.sx + (a.tx - a.sx) * u; a.y = a.sy + (a.ty - a.sy) * u; a.h = FIREBALL.arc * 4 * u * (1 - u);
      if (a.t >= FIREBALL.flight) { ev.push({ t: 'fireballStrike', x: a.tx, y: a.ty, r: a.r }); fireballLands(s, ev, a); s.shots.release(a); }
      return;
    }
    if (a.kind === 'lob') {
      // Flies a parabola to its landing point, strikes, then strikes again pulseGap later per Longshaft rank.
      a.t += dt; const u = Math.min(1, a.t / LOB.flight);
      a.x = a.sx + (a.tx - a.sx) * u; a.y = a.sy + (a.ty - a.sy) * u; a.h = LOB.arc * 4 * u * (1 - u);
      if (a.t >= LOB.flight) { impact(s, ev, a, a.first); a.first = false; if (a.pierce-- > 0) a.t -= LOB.pulseGap; else s.shots.release(a); }
      return;
    }
    if (a.kind === 'star') {
      a.t += dt; a.h = ARROWS.starfall.height * (1 - Math.max(0, Math.min(1, a.t / ARROWS.starfall.flight)));
      if (a.t >= ARROWS.starfall.flight) { impact(s, ev, a); s.shots.release(a); }
      return;
    }
    if (a.kind === 'bounce') {
      // Rebound: fly at the target; on reaching it strike, then leap on from there, softer each hop.
      const tg = a.target; a.life -= dt;
      if (!tg || !tg.live || tg.dead || tg.gen !== a.tgen || a.life <= 0) { s.shots.release(a); return; }
      const dx = tg.x - a.x, dy = tg.y - a.y, d = Math.hypot(dx, dy), m = ARROWS.bounce.speed * dt;
      a.vx = dx / (d || 1) * ARROWS.bounce.speed; a.vy = dy / (d || 1) * ARROWS.bounce.speed;
      if (d > tg.r + 4 + m) { a.x += dx / d * m; a.y += dy / d * m; return; }
      a.hit.add(tg); ev.push({ t: 'hit', x: tg.x, y: tg.y, crit: false, src: 'bounce' }); ev.push({ t: 'bounceHit', x: tg.x, y: tg.y });
      damage(s, ev, tg, a.dmg, 'bounce');
      if (a.pierce > 0) bounce(s, tg.x, tg.y, a.dmg * ARROWS.bounce.falloff, a.pierce - 1, a.hit);
      s.shots.release(a);
      return;
    }
    a.life -= dt;
    if (st.homing && a.kind === 'arrow' && a.target && a.target.live && !a.target.dead && a.target.gen === a.tgen) {
      const ang = Math.atan2(a.target.y - a.y, a.target.x - a.x), cur = Math.atan2(a.vy, a.vx);
      let d = ang - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
      const na = cur + d * Math.min(1, PLAYER.homingTurn * dt); a.vx = Math.cos(na) * PLAYER.arrowSpeed; a.vy = Math.sin(na) * PLAYER.arrowSpeed;
    }
    a.x += a.vx * dt; a.y += a.vy * dt;
    let spent = false;
    s.orcs.forEach((o) => {
      if (spent || o.dead || a.hit.has(o)) return;
      if (dist(o.x, o.y, a.x, a.y) < o.r + 4) {
        a.hit.add(o);
        let d = a.dmg; const crit = a.crit > 0 && s.rng.next() < a.crit; if (crit) d *= a.critX;
        // Siegebreaker 4: a bolt's first target takes more and is knocked back from the wall
        if (a.kind === 'bolt' && st.boltShove && a.hit.size === 1) { d *= 1 + SET_FX.boltFirst; o.x += SET_FX.boltShove; }
        ev.push({ t: 'hit', x: o.x, y: o.y, crit, src: a.kind });
        damage(s, ev, o, d, a.kind === 'knife' ? 'knife' : a.kind === 'bolt' ? 'bolt' : 'arrow');
        if (st.fire && a.fx & FX.FIRE) o.burn = st.burnSecs;
        // Pinning Bolts: every orc a bolt passes through is held still
        if (a.kind === 'bolt' && st.boltRoot > 0) rootOrc(o, st.boltRoot);
        if (a.kind === 'knife' && st.bleedAmp) o.bleed = SET_FX.bleedSecs;
        // The Last Knife: every knife that lands brings the elf's next arrow closer
        if (a.kind === 'knife' && st.knifeReturn) run.shotT[0] = (run.shotT[0] ?? 0) + MYTHIC_FX.knifeDraw * st.echo;
        if (a.kind === 'bolt') { a.target = o; a.tgen = o.gen; }
        if (a.pierce-- <= 0) spent = true;
      }
    });
    if (spent || a.life <= 0 || (a.back && a.x < wallX(a.y) - BAR_W) || a.x > W + 30 || a.y < -30 || a.y > H + 30) {
      // Siegebreaker 6: the last orc a bolt passed through is pinned
      if (a.kind === 'bolt' && st.boltPin && a.target && a.target.live && a.target.gen === a.tgen && !a.target.dead) { a.target.pin = SET_FX.pinSecs; ev.push({ t: 'pinned', x: a.target.x, y: a.target.y }); }
      s.shots.release(a);
    }
  });

  s.orcs.forEach((o) => { if (o.dead) s.orcs.release(o); });
}

/** One wolf (or the Foxfire fox): run to the nearest orc and bite for `bite` on its cooldown. */
function wolfStep(s: SimState, ev: EventBus, wf: Wolf, dt: number, haste: number, bite: number): void {
  const tg = nearestOrc(s, wf.x, wf.y, (o) => o.x < W - 40);
  if (tg) { wf.tx = tg.x; wf.ty = tg.y; }
  const dx = wf.tx - wf.x, dy = wf.ty - wf.y, d = Math.hypot(dx, dy);
  const U = s.stats.units.wolf;
  if (d > 2) { const m = Math.min(d, SOURCES.wolf.speed * U.spd * dt); wf.x += dx / d * m; wf.y += dy / d * m; wf.walk += m; }
  wf.biteT += dt * haste * U.rate;
  if (tg && d < SOURCES.wolf.reach && wf.biteT > SOURCES.wolf.biteCd) { wf.biteT = 0; damage(s, ev, tg, unitHit(s, U, bite), 'wolf'); ev.push({ t: 'bite', x: tg.x, y: tg.y }); }
}

/** Cinderground and Moonwells (TB-099): tick down, burn or slow the orcs inside; Moonwells mend the wall. */
function zoneStep(s: SimState, dt: number): void {
  s.zones.forEach((z) => {
    z.life -= dt;
    if (z.life <= 0) { s.zones.release(z); return; }
    if (z.kind === 'moonwell') s.run.barHp = Math.min(s.stats.barMax, s.run.barHp + s.stats.barMax * SET_FX.wellHeal * dt);
    s.orcs.forEach((o) => {
      if (o.dead || (o.x - z.x) ** 2 + (o.y - z.y) ** 2 > (z.r + o.r) ** 2) return;
      // the slow lingers one extra step so it holds while the orc stands inside
      o.slow = Math.max(o.slow, dt * 2);
      if (z.kind === 'cinder') o.burn = Math.max(o.burn, s.stats.burnSecs);
    });
  });
}
