/** Combat: targeting, shots, lobs and impacts, enchantments, damage, kills and their drops (loot, materials), companions'
 *  volleys and fireballs. Pure sim; called from `step.ts`, `vanguard.ts`, `shaman.ts` and `src/game.ts` (castFireball). */
import { wallX } from './wallLine';
import { MAT_DROP, MAT_IDS } from '../data/camp';
import { ARROWS, FIELD, LOB, PLAYER, SIM_MISC } from '../data/balance';
import { FIREBALL } from '../data/orcs';
import { spawnOrc } from './step';
import { EventBus, KillSrc } from './events';
import { Orc, ProjectileKind, SimState, Zone, recompute } from './state';
import { UnitFx } from './stats';
import { ownedAffixes, rollDrop } from './lootRoll';
import { SPOILS_FX } from '../data/lootTables';
import { noteDrop, pickUp } from './loot';
import { lootMods } from './gear';
import { MYTHIC_FX, SET_FX } from '../data/lootTables';
import { PATH_FX } from '../data/paths';

/** The live orc closest to (x, y) that passes `filter`, or null when none does. Dead orcs are skipped. */
export function nearestOrc(s: SimState, x: number, y: number, filter?: (o: Orc) => boolean): Orc | null {
  let best: Orc | null = null, bd = Infinity;
  s.orcs.forEach((o) => {
    if (o.dead || (filter && !filter(o))) return;
    const d = (o.x - x) ** 2 + (o.y - y) ** 2;
    if (d < bd) { bd = d; best = o; }
  });
  return best;
}

/** Enchantment bits a shot carries (TB-111): each owned type rolls its own chance per shot. */
/** VENOM (TB-193a) is set only by the Fang's venom arrow, never rolled, and is not in ALL. */
export const FX = { FIRE: 1, FROST: 2, SHOCK: 4, BOUNCE: 8, MOON: 16, ALL: 31, VENOM: 32 } as const;
/** Rolls this shot's enchantments: each owned type (fire, frost, shock, rebound, moon) adds its FX bit with its per-shot
 *  chance from Stats. Draws from `s.rng` once per owned type. */
export function rollFx(s: SimState): number {
  const st = s.stats, r = (p: number): boolean => p > 0 && s.rng.next() < p;
  return (r(st.fireP) ? FX.FIRE : 0) | (r(st.frostP) ? FX.FROST : 0) | (r(st.shockP) ? FX.SHOCK : 0) | (r(st.rebP) ? FX.BOUNCE : 0) | (r(st.moonP) ? FX.MOON : 0);
}

/** A companion or vanguard strike: rolls the unit's own crit (TB-111). */
export const unitHit = (s: SimState, u: UnitFx, d: number): number => (u.crit > 0 && s.rng.next() < u.crit ? d * u.critMult : d);

/** Common orcs may drop one camp material (TB-188a), banked at once in meta so it survives the run. */
export function dropMat(s: SimState, ev: EventBus, o: Orc): void {
  if (o.champ || !MAT_DROP.kinds.includes(o.kind) || s.matRng.next() >= MAT_DROP.chance) return;
  const mat = MAT_IDS[Math.floor(s.matRng.next() * MAT_IDS.length)]!, m = s.meta.camp.mats;
  m[mat] = (m[mat] ?? 0) + 1;
  ev.push({ t: 'matDrop', mat, x: o.x, y: o.y });
}

/** `by`: what struck the killing blow (TB-249 achievements); a lob or a Starfall arrow is the elf's own (The Magpie's Talon, TB-193a). */
export function kill(s: SimState, ev: EventBus, o: Orc, by: KillSrc = 'other'): void {
  if (o.dead) return;
  const byLob = by === 'lob' || by === 'star';
  o.dead = true;
  const st = s.stats;
  let loot = o.loot * st.starMult;
  // Magpie's Hoard 4: a bonus shard; the Talon steals more from an arrow kill (rolled on the loot stream, TB-193a)
  if (st.shardP && s.lootRng.next() < st.shardP) loot += o.loot * st.starMult * PATH_FX.shardMult;
  if (st.talon && byLob) loot += o.loot * st.starMult * PATH_FX.talonStar;
  s.run.kills++; s.meta.lifetimeKills++; s.run.starlight += loot; s.run.earned += loot;
  if (o.champ && s.run.boss) s.run.boss.left--;
  dropMat(s, ev, o);
  ev.push({ t: 'kill', x: o.x, y: o.y, loot, kind: o.kind, by, champ: o.champ, beats: o.beats });
  // Shatter: a chilled orc bursts and strikes those around it (which may shatter in turn; each orc dies once).
  if (o.chill > 0 && s.stats.shatter > 0) {
    const R = ARROWS.shatter.radius;
    ev.push({ t: 'shatter', x: o.x, y: o.y, r: R });
    s.orcs.forEach((q) => { if (!q.dead && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 < (R + q.r) ** 2) damage(s, ev, q, s.stats.dmg * s.stats.shatter); });
  }
  // Emberwright 4: a burning orc's flames pass to its nearest neighbours
  if (o.burn > 0) for (let i = 0; i < s.stats.burnSpread; i++) {
    const n = nearestOrc(s, o.x, o.y, (q) => q.burn <= 0 && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 < SET_FX.spreadReach ** 2);
    if (!n) break;
    n.burn = s.stats.burnSecs; ev.push({ t: 'burnSpread', x: o.x, y: o.y, tx: n.x, ty: n.y });
  }
  // Serpent's Coil 6: a poisoned orc bursts, striking and poisoning those around it
  if (o.poison > 0 && st.venomBurst) {
    const R = PATH_FX.burstReach, dps = o.poisonDps;
    s.orcs.forEach((q) => { if (!q.dead && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 < (R + q.r) ** 2) { poisonOrc(q, dps); damage(s, ev, q, st.dmg * PATH_FX.burst); } });
  }
  dropLoot(s, ev, o, st.talon && byLob && s.lootRng.next() < PATH_FX.talonDrop ? 1 : 0);
  // TB-087: a slain wolf rider's orc fights on afoot as a grunt (a boss-wave rider's grunt still counts toward the wave)
  if (o.kind === 'wolfrider') {
    const g = spawnOrc(s, 'grunt', o.y, o.champ);
    if (g) { g.x = o.x; if (g.champ && s.run.boss) s.run.boss.left++; }
    // spawnOrc already counted a failed champion spawn off `left`; this rider's own kill did too, so give one back (TB-198)
    else if (o.champ && s.run.boss) s.run.boss.left++;
  }
}

/** Roll this kill's drop (TB-094) and pick it up; re-derive stats if what is worn changed. */
/** `extra`: more rolls (the Talon's stolen drop). */
function dropLoot(s: SimState, ev: EventBus, o: Orc, extra = 0): void {
  const l = s.meta.loot, st = s.stats, boss = o.kind === 'boss';
  let worn: string | null = null; // snapshot only once a drop lands (TB-198)
  const mods = { ...lootMods(l, st), bump: boss && st.hoard ? 1 : 0, has: ownedAffixes(st), path: st.path };
  // Warboss Tithe: bosses drop twice; Trophy: kills on every tenth wave roll twice
  const rolls = (boss ? st.bossDrops : st.trophy && s.run.wave % SPOILS_FX.trophyEvery === 0 ? 2 : 1) + extra;
  for (let i = 0; i < rolls; i++) {
    // Magpie's Hoard 6: every Nth item dropped rolls one rarity higher
    const up = st.hoardEvery > 0 && (s.run.hoardN + 1) % st.hoardEvery === 0 ? 1 : 0;
    const it = rollDrop(s.lootRng, l, o.kind, s.run.wave, s.meta.prestiges, { ...mods, bump: mods.bump + up });
    if (!it) continue;
    if (st.hoardEvery > 0) s.run.hoardN++;
    worn ??= JSON.stringify(l.equipped);
    noteDrop(s.run, it);
    pickUp(l, it, s.lootPolicy, st.satchelCap, st);
    ev.push({ t: 'loot', x: o.x, y: o.y, uid: it.uid, rarity: it.rarity, kept: l.items.includes(it) });
  }
  if (worn !== null && JSON.stringify(l.equipped) !== worn) recompute(s);
}

/** Set-bonus damage taken: bleeding (Nightknife 4) and pinned (Siegebreaker 6) orcs take more from every source. */
/** Bossbane counts bosses and champions; Elitebane counts the elite kind (TB-201). Applies to every hit and to burn. */
export const takenMult = (s: SimState, o: Orc): number => (o.bleed > 0 ? 1 + s.stats.bleedAmp : 1) * (o.pin > 0 ? SET_FX.pinMult : 1)
  * (o.kind === 'boss' || o.champ ? s.stats.bossDmg : 1) * (o.kind === 'elite' ? s.stats.eliteDmg : 1);

/** Leave a patch of ground (TB-099); silently skipped when the zone pool is full. */
export function addZone(s: SimState, kind: Zone['kind'], x: number, y: number, r: number, life: number): void {
  const z = s.zones.alloc(); if (!z) return;
  z.kind = kind; z.x = x; z.y = y; z.r = r; z.life = life; z.used = false;
}

/** Deals amt × `takenMult` to orc o, flashes it, and kills it (`kill`, credited to `by`) when HP reaches 0. A no-op on a
 *  dead orc. */
export function damage(s: SimState, ev: EventBus, o: Orc, amt: number, by: KillSrc = 'other'): void {
  if (o.dead) return;
  o.hp -= amt * takenMult(s, o); o.hitT = SIM_MISC.hitFlash;
  if (o.hp <= 0) kill(s, ev, o, by);
}

/** Poison (TB-193a): a fresh dose resets the clock and keeps the stronger dose. */
export function poisonOrc(o: Orc, dps: number): void { o.poisonDps = Math.max(dps, o.poison > 0 ? o.poisonDps : 0); o.poison = PATH_FX.venomSecs; }

/** Fires a straight projectile of `kind` from (x, y) at angle `ang` (radians) and `speed`, with damage, pierce, an optional
 *  homing target and the rolled fx/crit. Silently dropped when the shot pool (600) is full. */
export function shoot(s: SimState, kind: ProjectileKind, x: number, y: number, ang: number, speed: number, dmg: number, pierce: number, target: Orc | null, fx = 0, crit = 0, critX = 1): void {
  const p = s.shots.alloc(); if (!p) return;
  p.kind = kind; p.x = x; p.y = y; p.vx = Math.cos(ang) * speed; p.vy = Math.sin(ang) * speed;
  p.dmg = dmg; p.pierce = pierce; p.life = SIM_MISC.shotLife; p.target = target; p.tgen = target ? target.gen : 0; p.hit.clear(); p.back = false; p.fx = fx; p.crit = crit; p.critX = critX;
}

/** The elf's arcing shot: lands at (tx, ty) after LOB.flight and strikes every orc within the circle, 1 + pierce times.
 *  `fx` is what it rolled (rollFx); a moon shot deals moonMult. */
export function lob(s: SimState, sx: number, sy: number, tx: number, ty: number, fx: number = FX.ALL, ev?: EventBus): void {
  const p = s.shots.alloc(); if (!p) return;
  p.kind = 'lob'; p.sx = p.x = sx; p.sy = p.y = sy; p.tx = tx; p.ty = ty; p.t = 0; p.h = 0; p.vx = p.vy = 0;
  p.r = s.stats.radius; p.dmg = s.stats.dmg * LOB.dmgMult * (s.stats.homing && fx & FX.MOON ? s.stats.moonMult : 1); p.fx = fx; p.pierce = s.stats.pierce; p.life = Infinity; p.target = null; p.first = true; p.hit.clear();
  // Starfall Cloak: some arrows fall as stars, harder and wider
  if (s.stats.starCloak && s.rng.next() < Math.min(1, MYTHIC_FX.starfallChance * s.stats.echo)) {
    p.dmg *= MYTHIC_FX.starfallMult; p.r *= MYTHIC_FX.starfallRadius; ev?.push({ t: 'starCloak', x: tx, y: ty });
  }
}

/** The draw-quickening mythics (TB-128 reach, BALANCE P-128): the elf's draw time × this (below 1 is faster).
 *  Mythic Echo (`echo`) makes each one trigger sooner or last longer, never draw faster. */
export function drawMult(s: SimState): number {
  const st = s.stats, e = st.echo, M = MYTHIC_FX;
  let m = 1;
  // Thunder's Memory: for a while after each storm
  if (st.stormStore && s.run.thunder > 0) m *= M.thunderDraw;
  // The First Wolf: quicker with every few seconds of the wave
  if (st.petReturn) m /= 1 + M.wolfDraw * Math.min(M.wolfMax, Math.floor(s.run.waveT * e / M.wolfEvery));
  // Heartwood Splinter: the lower the wall, the quicker the draw (full at the floor)
  if (st.wallSplinter && st.barMax > 0) {
    const lost = Math.min(1, Math.max(0, (1 - s.run.barHp / st.barMax) / (1 - M.splinterFloor) * e));
    m /= 1 + (M.splinterDraw - 1) * lost;
  }
  return m;
}

/** Orc shaman (TB-127): a fireball lobbed from the staff at (sx, sy) onto (tx, ty). Flies like the elf's lob on FIREBALL's
 *  timings and lands as a `fireballStrike` dealing `dmg` (TB-087, shaman.ts). */
export function castFireball(s: SimState, ev: EventBus, sx: number, sy: number, tx: number, ty: number, dmg = 0, r: number = FIREBALL.radius): void {
  const p = s.shots.alloc(); if (!p) return;
  p.kind = 'fireball'; p.sx = p.x = sx; p.sy = p.y = sy; p.tx = tx; p.ty = ty; p.t = 0; p.h = 0; p.vx = p.vy = 0;
  p.r = r; p.dmg = dmg; p.fx = 0; p.crit = 0; p.critX = 1; p.pierce = 0; p.life = Infinity; p.target = null; p.hit.clear(); p.back = false;
  ev.push({ t: 'fireballCast', x: sx, y: sy, tx, ty });
}

/** Strike every live orc inside the lob's circle. Each orc rolls its own crit; fire, frost and Thunderclap mark them all.
 *  Only the enchantments the shot rolled (p.fx, TB-111) apply; with no fx given every owned one does.
 *  Moonveil: a moon shot always crits at 4 pieces (a rolled crit still wins) and leaves a Moonwell at 6.
 *  Emberwright 6: fire lobs leave Cinderground.
 *  `first` (a lob's first strike, not a Longshaft repeat or a Starfall arrow) also looses Shock Arrows and Rebound. */
export function impact(s: SimState, ev: EventBus, p: { tx: number; ty: number; r: number; dmg: number; fx?: number; kind?: string }, first = false): void {
  const st = s.stats, f = p.fx ?? FX.ALL;
  const fire = st.fire && (f & FX.FIRE) > 0, frost = st.slow > 0 && (f & FX.FROST) > 0, shock = (f & FX.SHOCK) > 0, moonShot = st.homing && (f & FX.MOON) > 0;
  const moon = moonShot && st.moonCrit > 0, stun = st.stun && shock;
  let core: Orc | null = null, cd = Infinity;
  const struck = new Set<Orc>();
  s.orcs.forEach((o) => {
    const d = (o.x - p.tx) ** 2 + (o.y - p.ty) ** 2;
    // Heart of the Kiln: a burning orc is caught farther from the centre
    const r = p.r * (st.burnRamp && o.burn > 0 ? MYTHIC_FX.kilnReach : 1);
    if (o.dead || d > (r + o.r) ** 2) return;
    if (d < cd) { cd = d; core = o; }
    struck.add(o);
    const crit = s.rng.next() < st.crit;
    ev.push({ t: 'hit', x: o.x, y: o.y, crit: crit || moon, src: 'lob' });
    if (fire) o.burn = st.burnSecs;
    if (frost) o.chill = ARROWS.frost.secs;
    if (stun) stunOrc(o, st.stunSecs);
    if (st.stakes) rootOrc(o, MYTHIC_FX.oakRootSecs * st.echo);
    // Venom: crits poison; the Fang's venom arrow poisons everything it strikes (TB-193a)
    if (crit && st.venom > 0) poisonOrc(o, st.dmg * st.venom * st.venomMult);
    if (f & FX.VENOM) poisonOrc(o, st.dmg * Math.max(st.venom, PATH_FX.fangVenom) * st.venomMult);
    damage(s, ev, o, p.dmg * (crit ? st.critMult : moon ? SET_FX.moonCritMult : 1), p.kind === 'star' ? 'star' : 'lob');
  });
  ev.push({ t: 'impact', x: p.tx, y: p.ty, r: p.r });
  if (fire && st.cinder) addZone(s, 'cinder', p.tx, p.ty, p.r, SET_FX.cinderSecs);
  if (moonShot && st.moonwell) addZone(s, 'moonwell', p.tx, p.ty, p.r, SET_FX.wellSecs);
  if (fire) ev.push({ t: 'fireStrike', x: p.tx, y: p.ty, r: p.r });
  if (frost) ev.push({ t: 'chill', x: p.tx, y: p.ty, r: p.r });
  if (stun && core) ev.push({ t: 'stun', x: p.tx, y: p.ty, r: p.r });
  if (!first) return;
  const c = core as Orc | null;
  if (st.shock && shock && c) {
    // Lightning from the orc nearest the strike's centre to the nearest orcs outside the circle.
    const pts: [number, number][] = [], seen = new Set<Orc>();
    const out = (o: Orc): boolean => (o.x - p.tx) ** 2 + (o.y - p.ty) ** 2 > (p.r + o.r) ** 2 && !seen.has(o) && (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < ARROWS.shock.jump ** 2;
    for (let i = 0; i < ARROWS.shock.targets; i++) {
      const o = nearestOrc(s, c.x, c.y, out); if (!o) break;
      seen.add(o); pts.push([o.x, o.y]); damage(s, ev, o, p.dmg * st.shockMult);
    }
    ev.push({ t: 'shock', x: c.x, y: c.y, pts });
  }
  if (st.bounce && f & FX.BOUNCE) bounce(s, p.tx, p.ty, p.dmg * ARROWS.bounce.falloff * st.rebMult, st.bounce - 1, struck);
}

/** Rebound: a magic bolt from (x, y) seeking the nearest unstruck orc within reach; `hops` more after this one. */
export function bounce(s: SimState, x: number, y: number, dmg: number, hops: number, hit: Set<Orc>): void {
  const tg = nearestOrc(s, x, y, (o) => !hit.has(o) && (o.x - x) ** 2 + (o.y - y) ** 2 < ARROWS.bounce.jump ** 2);
  if (!tg) return;
  const p = s.shots.alloc(); if (!p) return;
  p.kind = 'bounce'; p.x = x; p.y = y; p.vx = p.vy = 0; p.dmg = dmg; p.pierce = hops; p.life = SIM_MISC.shotLife; p.target = tg; p.tgen = tg.gen;
  p.hit.clear(); hit.forEach((o) => p.hit.add(o));
}

/** Starfall: arrows fall straight down on up to `starArrows` random orcs across the plain (random ground where there are fewer), `stagger` s apart. */
export function starfall(s: SimState, ev: EventBus): void {
  const S = ARROWS.starfall, foes: Orc[] = [];
  s.orcs.forEach((o) => { if (!o.dead && o.x > wallX(o.y) && o.x < FIELD.w) foes.push(o); });
  for (let i = 0; i < s.stats.starArrows; i++) {
    const p = s.shots.alloc(); if (!p) return;
    let tx: number, ty: number;
    if (foes.length) { const o = foes.splice(Math.floor(s.rng.next() * foes.length), 1)[0]!; tx = Math.max(wallX(o.y) + o.r, o.x - o.spd * (S.flight + i * S.stagger)); ty = o.y; }
    else { ty = 40 + s.rng.next() * (FIELD.h - 80); const x0 = wallX(ty) + 46; tx = x0 + s.rng.next() * (FIELD.w - 40 - x0); }
    p.kind = 'star'; p.sx = p.x = p.tx = tx; p.sy = p.y = p.ty = ty; p.t = -i * S.stagger; p.h = S.height; p.vx = p.vy = 0;
    p.r = S.r; p.dmg = s.stats.dmg * LOB.dmgMult * s.stats.starDmg; p.fx = rollFx(s); p.pierce = 0; p.life = Infinity; p.target = null; p.hit.clear();
  }
  ev.push({ t: 'starfall' });
}

/** Where a player would drop the circle: the orc with the most others inside radius r. A player model for tests and the balance sim; the game itself never aims for the player. */
export function crowdAim(s: SimState, r: number): { x: number; y: number } | null {
  let best: Orc | null = null, bn = -1;
  s.orcs.forEach((o) => { if (o.dead) return; let n = 0; s.orcs.forEach((q) => { if (!q.dead && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 < r * r) n++; }); if (n > bn) { bn = n; best = o; } });
  const b = best as Orc | null;
  return b ? { x: b.x, y: b.y } : null;
}

/** A straight fan of arrows; each rolls fire on its own and crits by the shooter's unit nodes (or Keen Eye without one). */
export function volley(s: SimState, sx: number, sy: number, tx: number, ty: number, mult: number, target: Orc | null, u?: UnitFx): void {
  const st = s.stats, n = st.arrows;
  for (let i = 0; i < n; i++) {
    const ang = Math.atan2(ty - sy, tx - sx) + (i - (n - 1) / 2) * PLAYER.fanRad;
    const fx = st.fireP > 0 && s.rng.next() < st.fireP ? FX.FIRE : 0;
    shoot(s, 'arrow', sx, sy, ang, PLAYER.arrowSpeed, st.dmg * mult, st.pierce, target, fx, u ? u.crit : st.crit, u ? u.critMult : st.critMult);
  }
}

/** Thunderclap and roots can't be topped up while they hold (TB-126): a fresh one lands only once the orc has broken free.
 *  Before this, shots faster than the stun, or treant stamps faster than the root, froze the pile at the cap and nothing new spawned. */
export function stunOrc(o: Orc, secs: number): void { if (o.stun <= 0) o.stun = secs; }
/** Roots o for secs, unless it is already rooted (a running root is not extended). */
export function rootOrc(o: Orc, secs: number): void { if (o.root <= 0) o.root = secs; }
