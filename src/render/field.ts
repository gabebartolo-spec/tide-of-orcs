/** The battlefield renderer: sky, treeline, ground, wall, actors, shots and every effect, drawn from sim state and the sim's
 *  events. Never mutates sim state. */
import { wallX } from '../sim/wallLine';
import { barFrac } from '../sim/barricade';
import { WallDamage } from './wallDamage';
import { wallCosmetics, wallDecorSprites, WallSprite } from './wallDecor';
import { Treeline } from './treeline';
import { elfLayers, stepAimMix } from './elfPose';
import { ARROWS, BARRICADE, FIELD, LOB, SOURCES, VANGUARD, WAVE_LEN } from '../data/balance';
import { FIREBALL, ORC_TYPES, OrcKind } from '../data/orcs';
import { SimEvent } from '../sim/events';
import { nearestOrc } from '../sim/combat';
import { Orc, Projectile, SimState, Vanguard, Wolf } from '../sim/state';
import { engagedVanguard } from '../sim/vanguard';
import { P } from './palette';
import { Particles } from './particles';
import { fmt } from '../ui/format';
import { STR } from '../data/strings';
import { Ceremony } from './ceremony';
import { plainPoint } from './viewMap';
import { Sprites } from './sprites';
import { orcClipT, orcState, strideT, swingClipT, vanState } from './actorState';
import { Ground, decorImg } from './ground';
import { Ambience } from './ambience';
import { Sky } from './sky';
import { depthScale, depthY, setMeadowTop, worldY } from './depth';
import { fitPostRows } from './postRows';
import { placeWall, wallFaceX, type PlacedWall } from './wallArt';
import { Interp } from './interp';
import { FIELD_VIEW, GAIT, SPIKES, PHONE_QUERY, QUALITY, WALL_ART, LOOT_VFX, ORC_SHADOW, ORC_SHADOW_BASE, ORC_SPRITE, SKY, TREELINE, VFX, FLIPBOOK_SIZE, dusk } from '../data/presentation';
import { Flipbooks } from './flipbook';
import { WaveStrip } from './waveStrip';
import { SLOTS } from '../data/loot';
import { BOSS_ROSTER } from '../data/bosses';
import { BOW_WOODS, CLOAK_DYES, TRAILS, type TrailStyle } from '../data/achievements';
import { vanPaint } from './vanPaint';
import { shotTint } from './shotTint';
import { quality, fitScale } from './quality';
import { setTiers } from '../sim/gear';

const IMPACT_LIFE = VFX.impactLife;
const FS = FLIPBOOK_SIZE;
/** Foot offset below an actor's centre, where its blood lands. */
const footOf = (r: number): number => r * 0.9;
/** In-place insertion sort by y (TB-218 P7): the draw order barely changes frame to frame, so this is near O(n) and allocates nothing. */
function sortByY(a: { y: number }[]): void {
  for (let i = 1; i < a.length; i++) {
    const v = a[i]!; let j = i - 1;
    while (j >= 0 && a[j]!.y > v.y) { a[j + 1] = a[j]!; j--; }
    a[j + 1] = v;
  }
}
/** Radius the elf and vanguard sprites are sized against (their vector bodies span ~12 units). */
const ACTOR_R = 12;
/** Feet of a 12-unit actor sprite below its anchor (the elf, archers and vanguard draw at +16). */
/** Drop beam and equip glow colour per rarity. */
const RAR_C: Record<string, string> = { common: P.cream, rare: P.spear, epic: P.lilac, legendary: P.starGold, mythic: P.rose };
const W = FIELD.w, H = FIELD.h, BAR_X = FIELD.barX, BAR_W = FIELD.barW, ELF_X = FIELD.elfX;

/** A copy of a sim event with its rows (y, ty, every point's y) moved to their drawn rows (TB-232 fake depth). */
function drawnEvent<E extends SimEvent>(e: E): E {
  const o = e as unknown as Record<string, unknown>, m: Record<string, unknown> = { ...o };
  if (typeof o.y === 'number') m.y = depthY(o.y);
  if (typeof o.ty === 'number') m.ty = depthY(o.ty);
  if (Array.isArray(o.pts)) m.pts = (o.pts as [number, number][]).map((q) => [q[0], depthY(q[1])]);
  return m as unknown as E;
}

/** Draws the field canvas. `consume` turns the step's sim events into effects; `draw` advances those effects by `dt` and paints
 *  the frame; `toWorld` maps a pointer to plain coordinates. */
export class FieldRenderer {
  private g: CanvasRenderingContext2D;
  private fx = new Particles();
  /** One-shot flipbooks: lit Cycles strips (TB-262) for the arrow strike, shatter, orc death, wall dust and boss slam; pixel lightning (TB-240). */
  private books = new Flipbooks();
  /** The wave progress strip: a carved rail lit like the HUD (TB-263). */
  private strip = new WaveStrip();
  private shake = 0;
  private storms: { pts: [number, number][]; life: number; c: string }[] = [];
  private impacts: { x: number; y: number; r: number; life: number }[] = [];
  /** Fire puffs where a fireball landed (TB-127): discs that rise, swell and cool from pale core to ember to fire as they fade. */
  private puffs: { x: number; y: number; r: number; vy: number; life: number; max: number }[] = [];
  /** Fire and frost ground patches left by an enchanted strike (TB-089). */
  private patches: { x: number; y: number; r: number; life: number; c: string; fire: boolean }[] = [];
  /** Colour of the elf's lob this frame: its first enchantment, or '' for plain cream. */
  reducedMotion = false;
  readonly ceremony = new Ceremony();
  readonly sprites = new Sprites();
  /** Draws movers between sim steps (TB-194); main.ts snaps it and sets alpha. */
  readonly interp = new Interp();
  private ground = new Ground();
  private ambience = new Ambience(BAR_X + BAR_W);
  private wallDamage = new WallDamage();
  /** Animation clock for sprite frames. */
  private clock = 0;
  /** Elf shot loop (TB-202): idle<->draw mix (0 idle, 1 draw), clock at the last elf draw, last aimed charge, current lob cooldown. */
  private aimMix = 0; private elfClock = 0; private lastCharge = 0; private lobCd = 1;
  /** Reused draw-order buffers and wind-up scratch (no per-frame allocation). */
  private vanBuf: Vanguard[] = [];
  private orcBuf: Orc[] = []; private orcsIn = 0; private emergeAt = 0;  // orcs [0, orcsIn) were drawn inside the forest
  private wind = { dx: 0, dy: 0 };
  private sim: SimState | null = null;
  /** This frame's base transform (scale and shake offset): actors set theirs from it instead of save/translate/restore (TB-183). */
  private base = { sx: 1, sy: 1, ex: 0, ey: 0 };
  /** The canvas fills the window (TB-207): one scale k for both axes, the 900x480 plain fitted to the width and set on
   *  the bottom edge (or to the height and centred on wider screens); (ox, oy) is its top-left in CSS px. The rest of the
   *  window shows more meadow. */
  readonly view = { k: 1, ox: 0, oy: 0 };
  private treeline = new Treeline();
  private sky = new Sky();
  /** World y of the HUD band's foot, of the crown line (the open sky's foot) and of the wall's top, as last drawn. */
  private skyBand = -Infinity; private skyLine = -Infinity; private wallTop = -Infinity;
  /** The wall art placed for this view (TB-268). */
  private wall: PlacedWall = placeWall(WALL_ART[0], NaN);
  /** The wall banner sprites drawn this frame (field rects; read by tools/wallbanner-capture.mjs). */
  wallStandards: readonly WallSprite[] = [];
  /** Drawn rows of the elf's post (TB-232): the first and last sim rows of the post and where they are drawn this frame. */
  private postRows = { a: H / 2 - SOURCES.archerOffsetY, b: H / 2 + SOURCES.archerOffsetY, lo: depthY(H / 2 - SOURCES.archerOffsetY), hi: depthY(H / 2 + SOURCES.archerOffsetY) };
  /** Drawn row of a member of the elf's post (elf, companion archers, ballista) standing on sim row `y`: the post's rows are spread over
   *  the meadow, its back member's feet `DEPTH.postClear` below the bush skirt, so nobody on the post stands on the skirt or in the wood. */
  private postY(y: number): number { const r = this.postRows; return r.lo + ((y - r.a) / (r.b - r.a)) * (r.hi - r.lo); }
  /** Depth scale for an actor on post row `y`, read at the row it is drawn on. */
  private postK(y: number): number { return depthScale(worldY(this.postY(y))); }
  private hudPx = 0; private hudT = 0;
  /** Client px to plain coordinates; null off the plain unless `clamp` pins it to the edge (TB-216c). */
  toWorld(cx: number, cy: number, clamp: boolean): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const p = plainPoint(cx - r.left, cy - r.top, this.view, clamp);
    if (p) p.y = worldY(p.y);  // the pointer is over a drawn row: back to the sim row (TB-232 fake depth)
    return p;
  }
  /** Visible world rect this frame. */
  private vis: { x0: number; y0: number; x1: number; y1: number } = { x0: 0, y0: 0, x1: W, y1: H };
  /** Sprite keys per orc kind, built once so the draw loop builds no strings (TB-183). */
  private orcKeys = new Map<string, { key: string; atk: string }>();
  /** Loot moments (TB-105): drop beams, the equip glow on the bow, the set-bonus leaf ring, the mythic screen-edge shimmer and slow-motion clock. */
  private beams: { x: number; y: number; life: number; max: number; c: string; ground: boolean; spiral: boolean; k: number }[] = [];
  /** Legendary/mythic field flash (TB-192): seconds left, peak alpha, colour. */
  private flash = 0; private flashA = 0; private flashC: string = P.cream;
  private glow = { t: 0, c: P.cream as string };
  private leaves = 0; private edge = 0; private slow = 0; private tiers = -1;
  private worn: Partial<Record<string, string>> = {};

  /** Sim speed for the main loop: a mythic drop holds the field still, then runs it at 0.6× (never under reduced motion). */
  get timeScale(): number { const M = LOOT_VFX.mythic; return this.slow <= 0 ? 1 : this.slow > M.slow ? 0 : M.slowScale; }

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.resize();
    // the canvas fills the window and its box changes with the HUD mode and full screen, not only on window resize
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.resizeSoon()).observe(canvas);
  }

  private resizeTimer = 0;
  /** A URL-bar slide or rotation fires many size callbacks: wait until the box has held still for `QUALITY.resizeSettleMs`, then resize once (TB-218).
   *  The canvas box is CSS-sized, so it stays stretched to the window meanwhile. */
  resizeSoon(): void {
    if (quality.tier !== 'phone') { this.resize(); return; }
    clearTimeout(this.resizeTimer); this.resizeTimer = window.setTimeout(() => this.resize(), QUALITY.resizeSettleMs);
  }

  /** Resizing clears the canvas and reallocates its backing store, so a URL-bar animation (many equal-size callbacks) must not redo it (TB-218). */
  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    // phone tier: the governor's scale, held under QUALITY.fieldMp megapixels; desktop keeps the device ratio capped at 2 (TB-218 P2)
    const dpr = quality.tier === 'phone' ? fitScale(window.devicePixelRatio || 1, quality.q.scale, r.width, r.height, QUALITY.fieldMp) : Math.min(QUALITY.desktopScale, window.devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    this.phone = typeof matchMedia === 'function' && matchMedia(PHONE_QUERY).matches;
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w; this.canvas.height = h; this.resizes++;
    this.sprites.clearBakes();   // bakes are in device px: a new scale needs new ones
  }
  /** TB-267: after a draw threw part way, point back at the field's own context and clear any transform, alpha, blend, shadow or clip left set. */
  recover(): void {
    const g = this.canvas.getContext('2d')!; this.g = g;
    const r = (g as { reset?: () => void }).reset; if (r) r.call(g); else { const w = this.canvas.width; this.canvas.width = w; }
  }
  /** Phone landscape layout (coarse pointer, short screen). */
  phone = false;
  /** Backing-store reallocations, for the resize regression check. */
  resizes = 0;

  /** Turn sim events into particles, strokes, blood, text and shake. */
  consume(events: SimEvent[], s: SimState): void {
    const fx = this.fx, B = VFX.blood, A = VFX.arrows, F = VFX.fireball;
    for (const e0 of events) {
      const e = drawnEvent(e0);  // effects live in drawn rows (TB-232 fake depth): a flame, bolt or puff starts where its unit is drawn
      switch (e.t) {
        case 'kill': {
          const r = ORC_TYPES[e.kind as OrcKind]?.radius ?? ACTOR_R;
          fx.burst(e.x, e.y, P.orc, VFX.kill[0], VFX.kill[1]); fx.blood(e.x, e.y, footOf(r), P.bloodOrc, B.kill, 0); fx.splat(e.x, e.y + footOf(r), r * B.killSplat, P.bloodOrc);
          this.books.spawn('death', e.x, e.y, r * FS.deathPerR);
          fx.text(e.x, e.y - 14, '+' + fmt(e.loot), P.amber); break;
        }
        case 'hit': fx.burst(e.x, e.y, P.cream, VFX.hit[0], VFX.hit[1]); fx.blood(e.x, e.y, footOf(ACTOR_R), P.bloodOrc, B.hit, e.src === 'lob' ? 0 : 1); if (e.crit) fx.text(e.x, e.y - 22, 'crit', P.cream); break;
        case 'bleed': fx.blood(e.x, e.y, footOf(e.r), P.bloodOrc, B.hit, 1); break;
        case 'bite': fx.burst(e.x, e.y, P.cream, VFX.bite[0], VFX.bite[1]); fx.blood(e.x, e.y, footOf(ACTOR_R), P.bloodOrc, B.hit, 0); break;
        case 'hawkDive': fx.burst(e.x, e.y, P.cream, VFX.hawk[0], VFX.hawk[1]); fx.blood(e.x, e.y, footOf(ACTOR_R), P.bloodOrc, B.kill, 0); break;
        case 'treantStamp': fx.burst(e.x, e.y, P.sage, VFX.treant[0], VFX.treant[1]); fx.blood(e.x + 30, e.y - 20, footOf(ACTOR_R), P.bloodOrc, B.hit, 1); this.shake = Math.min(1, this.shake + VFX.treantShake); break;
        case 'storm': this.storms.push({ pts: e.pts, life: VFX.stormLife, c: P.lilac }); for (let i = 1; i < e.pts.length; i++) { const [px, py] = e.pts[i]!; fx.blood(px, py, footOf(ACTOR_R), P.bloodOrc, B.hit, 0); this.books.spawn('lightning', px, py + footOf(ACTOR_R), ACTOR_R * FS.lightningPerR); } break;
        case 'burnSpread': fx.burst(e.tx, e.ty, P.amber, VFX.hit[0], VFX.hit[1]); break;
        case 'pinned': fx.burst(e.x, e.y, P.cream, VFX.hit[0], VFX.hit[1]); fx.text(e.x, e.y - 22, STR.pinned, P.cream); break;
        case 'freeRally': fx.burst(wallX(H / 2), H / 2, P.grove, VFX.regrow[0], VFX.regrow[1]); fx.text(wallX(H / 2) + 46, H / 2 - 40, STR.freeRally, P.grove); break;
        case 'thunder': fx.burst(W / 2, H / 2, P.cream, VFX.regrow[0], VFX.regrow[1]); fx.text(W / 2, H / 2 - 40, STR.thunder, P.cream); break;
        case 'starCloak': fx.burst(e.x, e.y, P.starfall, VFX.hit[0], VFX.hit[1]); break;
        case 'impact': if (this.books.ready('impact')) this.books.spawn('impact', e.x, e.y, e.r * FS.impactPerR); else { this.impacts.push({ x: e.x, y: e.y, r: e.r, life: IMPACT_LIFE }); fx.burst(e.x, e.y, P.cream, VFX.impact[0], VFX.impact[1]); fx.ring(e.x, e.y, e.r * VFX.lobDust.r, P.sand, 2, VFX.lobDust.life); } break;  // the lit strip (TB-262) carries its own dust ring
        case 'fireStrike': this.patches.push({ x: e.x, y: e.y, r: e.r, life: A.patchLife, c: P.firePatch, fire: true }); fx.ring(e.x, e.y, e.r, P.fire, 3, A.ringLife); for (let i = 0; i < A.fire[0] * 3; i++) fx.flame(e.x + (Math.random() - 0.5) * e.r * 1.6, e.y + (Math.random() - 0.5) * e.r * 0.8, i % 2 ? P.fire : P.amber); fx.burst(e.x, e.y, P.fire, A.fire[0] * 2, A.fire[1]); break;
        case 'fireballCast': fx.burst(e.x, e.y, P.ember, F.cast[0], F.cast[1], Math.atan2(e.ty - e.y, e.tx - e.x), F.castSpread); for (let i = 0; i < F.castFlames; i++) fx.flame(e.x + (Math.random() - 0.5) * F.r, e.y, i % 2 ? P.fire : P.ember); break;
        case 'fireballStrike':
          this.patches.push({ x: e.x, y: e.y, r: e.r, life: F.patchLife, c: P.firePatch, fire: true });
          this.puffs.push({ x: e.x, y: e.y, r: e.r * F.flash, vy: 0, life: F.flashLife, max: F.flashLife });
          for (let i = 0; i < F.puffs; i++) { const life = F.puffLife * (0.7 + Math.random() * 0.6); this.puffs.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y + (Math.random() - 0.5) * e.r * 0.4, r: e.r * F.puffR * (0.6 + Math.random() * 0.6), vy: F.puffRise * (0.6 + Math.random() * 0.8), life, max: life }); }
          fx.ring(e.x, e.y, e.r * F.ring, P.sand, F.ringW, F.ringLife); fx.burst(e.x, e.y, P.ember, F.burst[0], F.burst[1], -1.57, F.burstSpread); fx.burst(e.x, e.y, P.fire, F.fireBurst[0], F.fireBurst[1], -1.57, F.burstSpread);
          for (let i = 0; i < F.flames; i++) fx.flame(e.x + (Math.random() - 0.5) * e.r * 1.6, e.y + (Math.random() - 0.5) * e.r * 0.8, i % 2 ? P.fire : P.ember);
          this.shake = Math.min(1, this.shake + F.shake); break;
        case 'chill': this.patches.push({ x: e.x, y: e.y, r: e.r, life: A.patchLife, c: P.frostPatch, fire: false }); fx.ring(e.x, e.y, e.r, P.frost, 3, A.ringLife); this.shards(e.x, e.y, e.r); fx.burst(e.x, e.y, P.frost, A.frost[0] * 2, A.frost[1]); break;
        case 'stun': fx.burst(e.x, e.y, P.spark, A.stun[0], A.stun[1]); break;
        case 'shatter': fx.ring(e.x, e.y, e.r, P.frost, 3, A.shatterLife); this.shards(e.x, e.y, e.r * 0.8); fx.burst(e.x, e.y, P.frost, A.shatter[0], A.shatter[1]); fx.burst(e.x, e.y, P.cream, A.shatter[0] / 2, A.shatter[1]); this.books.spawn('shatter', e.x, e.y, e.r * FS.shatterPerR); break;
        case 'bounceHit': fx.ring(e.x, e.y, A.hopRing, P.arcane, 3, A.ringLife); fx.burst(e.x, e.y, P.arcane, A.bounce[0] * 2, A.bounce[1]); break;
        case 'shock': for (const q of e.pts) { this.storms.push({ pts: [[e.x, e.y], q], life: VFX.stormLife, c: P.spark }); fx.burst(q[0], q[1], P.spark, A.stun[0], A.stun[1]); this.books.spawn('lightning', q[0], q[1] + footOf(ACTOR_R), ACTOR_R * FS.lightningPerR); } break;
        case 'orcSwing': this.orcSwing(e.kind, e.x, e.y, e.tx, e.ty, e.r, e0.t === 'orcSwing' && e0.tx === wallX(e0.ty)); break;   // the wall test reads the sim row: drawn ty no longer lies on the wall line (TB-240)
        case 'vanStrike': this.vanStrike(e.type, e.x, e.y, e.tx, e.ty); break;
        case 'barricadeHit': this.shake = Math.min(1, this.shake + (e.amount / s.stats.barMax) * 4); break;
        case 'barricadeRegrow': fx.burst(wallX(H / 2), H / 2, P.grove, VFX.regrow[0], VFX.regrow[1]); break;
        case 'vanguardRallied': fx.burst(e.x + 20, e.y, P.cream, VFX.rally[0], VFX.rally[1]); break;
        case 'vanguardHit': fx.blood(e.x, e.y, footOf(ACTOR_R) + 4, P.bloodElf, B.vanHit, -1); break;
        case 'vanguardFell': fx.burst(e.x, e.y, P.spear, VFX.vanFell[0], VFX.vanFell[1]); fx.blood(e.x, e.y, footOf(ACTOR_R) + 4, P.bloodElf, B.vanFell, 0); fx.splat(e.x, e.y + 16, B.vanSplat, P.bloodElf); break;
        case 'replant': this.ceremony.start(this.reducedMotion); break;
        case 'gameReset': this.ceremony.skip(); this.slow = 0; this.edge = 0; this.flash = 0; this.beams.length = 0; this.books.clear(); break;
        case 'loot': this.lootDrop(e.x, e.y, e.rarity); break;
        default: break;
      }
    }
  }

  /** A drop (TB-192): every rarity stands a pillar in its colour, taller and wider by rarity; common also glints, epic gets a mote spiral,
   *  legendary and mythic a lit ground ring, a screen shake and a field flash; mythic also holds, slows and shimmers the screen edge. */
  private lootDrop(x: number, y: number, rarity: string): void {
    const L = LOOT_VFX, c = RAR_C[rarity] ?? P.cream, r = rarity as keyof typeof L.scale;
    const life = L.beam[r] ?? L.beam.rare, ground = rarity === 'legendary' || rarity === 'mythic';
    this.beams.push({ x, y: y + L.foot, life, max: life, c, ground, spiral: rarity === 'epic', k: L.scale[r] ?? 1 });
    if (rarity === 'common') this.fx.burst(x, y - 6, c, L.glint[0], L.glint[1]);
    if (ground) { const g = r as keyof typeof L.flash; this.flash = L.flashLife; this.flashA = L.flash[g]; this.flashC = c; }
    if (this.reducedMotion) return;
    this.fx.burst(x, y, c, L.motes[r] ?? 0, L.moteSpeed);
    if (ground) { this.fx.ring(x, y + L.foot, L.ringR * L.scale[r], c, 3, life * 0.5); this.shake = Math.min(1, this.shake + L.shake[r as keyof typeof L.shake]); }
    if (rarity === 'mythic') { this.edge = L.mythic.edge; this.slow = L.mythic.hold + L.mythic.slow; }
  }

  /** Watch what is worn: a newly equipped item glows the bow in its colour; a rise in set tiers rings the elf with leaves. Reads sim, never writes. */
  private watchGear(s: SimState): void {
    const l = s.meta.loot, first = this.tiers < 0;
    let changed = false;
    for (const slot of SLOTS) {
      const uid = l.equipped[slot];
      if (uid === this.worn[slot]) continue;
      this.worn[slot] = uid; changed = true;
      const it = uid && !first ? l.items.find((i) => i.uid === uid) : undefined;
      if (it) this.glow = { t: LOOT_VFX.equip, c: RAR_C[it.rarity] ?? P.cream };
    }
    if (!changed && !first) return;
    const t = setTiers(l, s.stats.setBoost);
    if (!first && t > this.tiers) this.leaves = LOOT_VFX.leafLife;
    this.tiers = t;
  }

  /** An orc's blow lands: crescent swipe (an X for elites, a ground slam for the boss); on the wall, timber and cream chips. Vanguard blood comes from vanguardHit. */
  private orcSwing(kind: string, x: number, y: number, tx: number, ty: number, r: number, wall: boolean): void {
    const fx = this.fx, S = VFX.orcSwipe, Wh = VFX.wallHit, ang = Math.atan2(ty - y, tx - x);
    if (kind === 'boss') { fx.ring(x - r * 0.6, y + footOf(r), r * S.slam, P.cream, S.widthBrute, S.slamLife); this.books.spawn('slam', x - r * 0.6, y + footOf(r), r * FS.slamPerR); }
    else {
      const rr = r * S.r * (kind === 'runner' ? S.runner : 1), w = kind === 'brute' ? S.widthBrute : S.width, elite = kind === 'elite';
      fx.arc(x, y, rr, ang, S.half, P.cream, P.cream, w, S.life);
      if (elite) fx.arc(x, y, rr * S.elite, ang, S.half, P.cream, P.cream, w, S.life);
    }
    if (!wall) return;
    if (!this.reducedMotion) { const dy = Math.max(ty, this.wallTop + Wh.capPad); this.wallDamage.dust(wallX(dy), dy); }
    ty = Math.max(ty, this.wallTop + Wh.capPad);  // an orc still in the wood strikes the wall's hidden length: its chips fly from the visible top
    this.books.spawn('walldust', wallX(ty) + FS.wallDustDx, ty, FS.wallDust);
    const chips = kind === 'boss' ? Wh.chipsBoss : kind === 'brute' ? Wh.chipsBrute : Wh.chips;
    fx.burst(tx, ty, P.timber, chips, Wh.speed, Wh.chipAng, Wh.chipSpread); fx.burst(tx, ty, P.cream, Wh.cream, Wh.speed, Wh.chipAng, Wh.chipSpread);
    if (!this.reducedMotion) this.shake = Math.min(1, this.shake + (kind === 'boss' ? Wh.shakeBoss : kind === 'brute' ? Wh.shakeBrute : 0));
  }

  /** A vanguard's blow connects: a spear thrust streak, or two bladedancer slashes. */
  private vanStrike(type: string, x: number, y: number, tx: number, ty: number): void {
    const ang = Math.atan2(ty - y, tx - x), cx = Math.cos(ang), cy = Math.sin(ang);
    if (type === 'spear') { const Sp = VFX.spear, reach = VANGUARD.spear.reach + 10; this.fx.line(x + cx * 10, y + cy * 10, x + cx * reach, y + cy * reach, P.cream, Sp.width, Sp.life); return; }
    const Bl = VFX.blade;
    this.fx.arc(x, y - 4, Bl.r, ang - 0.25, Bl.half, P.blade, P.cream, Bl.width, Bl.life);
    this.fx.arc(x, y + 4, Bl.r, ang + 0.25, Bl.half, P.blade, P.cream, Bl.width, Bl.life);
  }

  /** Advance the render-side effects by `dt` seconds and paint one frame of state `s`; `aim` is the strike circle's centre, or null
   *  when the player is not aiming. */
  draw(s: SimState, dt: number, aim: { x: number; y: number } | null = null): void {
    const g = this.g; this.sim = s;
    this.fx.update(dt); this.clock += dt;
    for (let i = this.storms.length - 1; i >= 0; i--) { this.storms[i]!.life -= dt; if (this.storms[i]!.life <= 0) this.storms.splice(i, 1); }
    this.books.update(dt);
    for (let i = this.impacts.length - 1; i >= 0; i--) { this.impacts[i]!.life -= dt; if (this.impacts[i]!.life <= 0) this.impacts.splice(i, 1); }
    for (let i = this.puffs.length - 1; i >= 0; i--) { const pf = this.puffs[i]!; pf.life -= dt; pf.y -= pf.vy * dt; if (pf.life <= 0) this.puffs.splice(i, 1); }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    this.watchGear(s);
    this.glow.t = Math.max(0, this.glow.t - dt); this.leaves = Math.max(0, this.leaves - dt); this.edge = Math.max(0, this.edge - dt); this.slow = Math.max(0, this.slow - dt);
    // TB-267: the first frame back from the camp pages can run before the ResizeObserver has sized the canvas: a zero-size canvas has no view to
    // draw (its scale is 0 and every view edge NaN), so size it now, and skip the frame if it is still empty
    if (!this.canvas.width || !this.canvas.height) { this.resize(); if (!this.canvas.width || !this.canvas.height) return; }
    const cw = this.canvas.width, ch = this.canvas.height, dpr = cw / Math.max(1, this.canvas.clientWidth || cw);
    const k = cw / ch <= W / H ? cw / W : ch / H, ox = (cw - W * k) / 2, oy = ch - H * k;
    const vw = this.view; vw.k = k / dpr; vw.ox = ox / dpr; vw.oy = oy / dpr;
    const sx = k, sy = k, vis = this.vis; vis.x0 = -ox / k; vis.y0 = -oy / k; vis.x1 = W + ox / k; vis.y1 = H;
    const sh = this.reducedMotion ? 0 : this.shake;
    const shx = sh ? (Math.random() - 0.5) * 6 * sh : 0, shy = sh ? (Math.random() - 0.5) * 4 * sh : 0;
    g.setTransform(sx, 0, 0, sy, ox + shx * sx, oy + shy * sy);
    const bt = this.base; bt.sx = sx; bt.sy = sy; bt.ex = ox + shx * sx; bt.ey = oy + shy * sy;

    // the elf's post stands on the meadow, clear of the skirt (TB-232); fitted before anything reads postY (the dusk lamp below does)
    fitPostRows(this.postRows, this.treeline.skirtBase(vis.y0), H);
    // the wall's finished far end stands on the meadow in front of the bush skirt (TB-268)
    this.wall = placeWall(WALL_ART[s.stats.wallTier] ?? WALL_ART[0], this.treeline.skirtBase(vis.y0));
    this.wallDamage.update(dt, barFrac(s), this.wall, this.fx, this.reducedMotion);

    // plain (and the meadow beyond it, wherever the window reaches past the plain)
    const n = dusk(this.clock);
    this.sprites.night = this.ground.plate() ? n : 0;  // TB-278: characters cool with the night plate
    this.ground.draw(g, k, vis.x0, vis.y0, vis.x1, vis.y1, n);
    if (n > 0.01) { const lg = g.createRadialGradient(ELF_X, this.postY(H / 2), 0, ELF_X, this.postY(H / 2), SKY.lampR); lg.addColorStop(0, P.lamp); lg.addColorStop(1, P.lampClear); g.globalAlpha = n; g.fillStyle = lg; g.fillRect(ELF_X - SKY.lampR, this.postY(H / 2) - SKY.lampR, SKY.lampR * 2, SKY.lampR * 2); g.globalAlpha = 1; }

    // the forest edge stands behind the barricade, so the palisade is drawn over it and shows its own capped top. Orcs still inside the
    // forest (feet above the bush skirt) are drawn between its rows, so a walker is behind the trunks in front of it, never over them.
    const orcs = this.orcBuf; orcs.length = 0; for (const o of s.orcs.items) if (o.live && !o.dead) orcs.push(o);
    sortByY(orcs);
    this.forest(orcs);

    // barricade: drawn whole, over the forest edge and its bush skirt (it is nearer than both)
    const top = Math.max(vis.y0, this.wall.y); this.wallTop = Math.max(vis.y0, this.wall.foot - TREELINE.cap.up);
    // earned wall banners (TB-250): a wall1-3 post and its standard stand behind the wall, wall0's standards on its post caps over it
    this.wallStandards = wallDecorSprites(wallCosmetics(s.meta.ach.earned), this.wall, s.stats.wallTier, this.wallDamage.stage);
    // TB-278: the director's wall and watchtowers (with their stakes) from the backdrop plate's frame, else the tiered wall sprites
    const plateWall = this.ground.wall(g, n);
    if (!plateWall) { this.wallSprites(true); this.fencePanels(top, H); this.wallSprites(false); }
    // Thornwall spikes (TB-274): along the drawn wall's face, from its far end on the meadow to the near edge; the sim's wall line ran past the art into the sky
    if (s.stats.spikes && !plateWall) { g.fillStyle = P.cream; const y0 = Math.max(top, this.wall.foot); for (let y = y0 + ((SPIKES.gap - (y0 % SPIKES.gap)) % SPIKES.gap); y < H; y += SPIKES.gap) { const wx = wallFaceX(y); g.beginPath(); g.moveTo(wx, y); g.lineTo(wx + SPIKES.len, y + SPIKES.half); g.lineTo(wx, y + 2 * SPIKES.half); g.closePath(); g.fill(); } }

    this.fx.drawGround(g);
    s.zones.forEach((z) => {
      const cin = z.kind === 'cinder';
      g.globalAlpha = Math.min(1, z.life / VFX.zoneFade); g.fillStyle = cin ? P.cinder : P.moonwell; g.strokeStyle = cin ? P.cinderEdge : P.moonwellEdge; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(z.x, depthY(z.y), z.r, z.r * VFX.zoneSquash, 0, 0, 6.28); g.fill(); g.stroke(); g.globalAlpha = 1;
    });

    if (s.stats.treant && !this.ground.plate()) { this.depthAt(wallX(H / 2) + 33, H / 2 + 44); g.fillStyle = P.treantTrunk; g.fillRect(wallX(H / 2) + 26, H / 2 + 10, 14, 34); g.fillStyle = P.treantLeaf; g.beginPath(); g.arc(wallX(H / 2) + 33, H / 2 + 2, 22, 0, 6.28); g.fill(); g.fillStyle = P.treantLeaf2; g.beginPath(); g.arc(wallX(H / 2) + 26, H / 2 - 6, 14, 0, 6.28); g.fill(); this.at(0, 0, false); }

    this.lobCd = s.stats.lobCd;
    const drawn = Math.min(1, (s.run.shotT[0] ?? 0) / s.stats.lobCd), aiming = aim !== null && aim.x > wallX(aim.y) && !s.run.fallen;
    this.elf(ELF_X, H / 2, aiming ? drawn : -1);
    this.gearFx();
    if (aim && aiming) this.reticle(aim.x, depthY(aim.y), s.stats.radius, drawn);
    for (let i = 1; i <= s.stats.archers && i < 3; i++) this.archer(s, i, ELF_X - 10, H / 2 + (i === 1 ? -SOURCES.archerOffsetY : SOURCES.archerOffsetY));
    if (s.stats.ballista) { this.postAt(ELF_X, H / 2); g.fillStyle = P.bark; g.fillRect(ELF_X - 10, H / 2 - 48, 30, 10); g.fillStyle = P.cream; g.fillRect(ELF_X + 10, H / 2 - 45, 22, 3); this.at(0, 0, false); }
    if (s.stats.wolf) { this.wolf(s, s.wolf); for (let i = 0; i < s.stats.extraWolves && i < s.pack.length; i++) this.wolf(s, s.pack[i]!); }

    const A = VFX.arrows;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const pt = this.patches[i]!; pt.life -= dt; if (pt.life <= 0) { this.patches.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, pt.life / (A.patchLife * 0.4)); g.fillStyle = pt.c; g.beginPath(); g.ellipse(pt.x, pt.y, pt.r, pt.r * 0.45, 0, 0, 6.28); g.fill(); g.globalAlpha = 1;
      if (pt.fire && !this.reducedMotion && Math.random() < A.flameRate * dt) this.fx.flame(pt.x + (Math.random() - 0.5) * pt.r * 1.6, pt.y + (Math.random() - 0.5) * pt.r * 0.8 + 6, P.fire);
    }
    const vans = this.vanBuf; vans.length = 0;
    for (const v of s.vans.items) if (v.live) vans.push(v);
    sortByY(vans); for (const v of vans) this.van(s, v);
    // the bush skirt is already down (behind every orc), so no walker's feet or legs are ever hidden
    const a0 = g.globalAlpha;
    for (let i = this.orcsIn; i < orcs.length; i++) {
      const o = orcs[i]!; g.globalAlpha = a0 * Math.min(1, (o.y - this.emergeAt) / SKY.emerge); this.orcDraw(s, o, dt);
    }
    g.globalAlpha = a0;
    this.treeline.end(g);
    // aerial haze over the wood and the back rows, on top of every actor there, so a far orc is as soft as the trees behind it (TB-232)
    // the barricade takes the same haze as the trees and orcs at its far end (TB-268): it is drawn in perspective, not as the nearest prop
    if (!this.ground.plate()) this.sky.haze(g, vis.x0, this.skyLine, vis.x1);  // TB-278: the backdrop plate carries its own depth

    // effects never rise into the sky band over the HUD: the world effects are clipped to the field below the crown line
    g.save(); g.beginPath(); g.rect(vis.x0 - 50, this.skyBand, vis.x1 - vis.x0 + 100, H - this.skyBand + 50); g.clip();
    this.drawBeams(dt);
    s.shots.forEach((a) => { const d = this.interp.off(a), dy = d.dy + depthY(a.y + d.dy) - (a.y + d.dy); g.translate(d.dx, dy); this.shot(a, dt); g.translate(-d.dx, -dy); });
    if (this.puffs.length) {
      const blur = !quality.q.cheap;   // phone tier: no shadowBlur pass (TB-218 P2)
      if (blur) { g.shadowColor = P.fireGlow; g.shadowBlur = VFX.fireball.glow; }  // set and cleared by hand: restore() with a shadow set is dear (TB-183)
      for (const pf of this.puffs) { const k = pf.life / pf.max, r = pf.r * (1.4 - 0.5 * k); g.globalAlpha = Math.min(1, k * 1.5); g.fillStyle = k > 0.66 ? P.fireCore : k > 0.33 ? P.ember : P.fire; g.beginPath(); g.arc(pf.x, pf.y, r, 0, 6.28); g.fill(); }
      if (blur) { g.shadowBlur = 0; g.shadowColor = P.noShadow; }
      g.globalAlpha = 1;
    }
    this.books.draw(g);
    for (const im of this.impacts) { const k = im.life / IMPACT_LIFE; g.globalAlpha = k; g.strokeStyle = P.cream; g.lineWidth = 2; g.beginPath(); g.arc(im.x, im.y, im.r * (1.15 - 0.15 * k), 0, 6.28); g.stroke(); g.globalAlpha = 1; }
    for (const sm of this.storms) {
      if (sm.c === P.lilac) { g.globalAlpha = sm.life / VFX.stormLife; g.strokeStyle = sm.c; g.lineWidth = 2; g.beginPath(); sm.pts.forEach((p, i) => (i ? g.lineTo(p[0] + (Math.random() - 0.5) * 6, p[1] + (Math.random() - 0.5) * 6) : g.moveTo(p[0], p[1]))); g.stroke(); g.globalAlpha = 1; continue; }
      // Shock: a thick jagged bolt with a glow, re-jagged every frame.
      g.beginPath();
      for (let i = 0; i < sm.pts.length; i++) {
        const p = sm.pts[i]!; if (!i) { g.moveTo(p[0], p[1]); continue; }
        const q = sm.pts[i - 1]!;
        for (let k = 1; k < 4; k++) g.lineTo(q[0] + ((p[0] - q[0]) * k) / 4 + (Math.random() - 0.5) * A.boltJag, q[1] + ((p[1] - q[1]) * k) / 4 + (Math.random() - 0.5) * A.boltJag);
        g.lineTo(p[0], p[1]);
      }
      g.globalAlpha = sm.life / VFX.stormLife; g.strokeStyle = P.sparkGlow; g.lineWidth = A.boltGlow; g.stroke(); g.strokeStyle = P.spark; g.lineWidth = A.boltW; g.stroke(); g.globalAlpha = 1;
    }
    if (s.stats.hawk) {  // TB-068: flapping hawk sprite centred on the bird, facing its heading (x moves by -sin a); bark diamond until the sheet loads
      const h = s.hawk, i = this.interp.off(h); g.save(); const hy = h.y + i.dy, hk = depthScale(hy); g.translate(h.x + i.dx, depthY(hy)); g.scale(hk, hk); if (Math.sin(h.a) > 0) g.scale(-1, 1);
      if (!this.sprites.draw(g, 'hawk', this.clock, 0, 0, ACTOR_R)) { g.fillStyle = P.bark; g.beginPath(); g.moveTo(-12, 0); g.lineTo(0, -3); g.lineTo(12, 0); g.lineTo(0, 3); g.closePath(); g.fill(); }
      g.restore();
    }

    this.ambience.motesDraw(g, this.clock, n, this.reducedMotion, Math.max(this.vis.y0, this.treeline.skirtBase(this.vis.y0)));  // the meadow only: no glow points over the trees
    this.wallDamage.draw(g, this.clock);
    this.fx.draw(g);
    g.restore();

    // HUD overlays (no shake)
    g.setTransform(sx, 0, 0, sy, ox, oy);
    // The wall bar, barricade and vanguard counts are the DOM HUD now (TB-195b, src/ui/hud.ts); the wave strip stays on the field.
    // TB-207: the strip floats inside the field (inset clear of the full-screen side crop); TB-263 carves it like the wall bar
    const wx = BAR_X + BAR_W / 2 + FIELD_VIEW.reach + 12, wy = H - 15 - (this.phone ? FIELD_VIEW.phoneStripLift : 0), ww = W - 40 - wx, wh = 6, wt = Math.min(1, s.run.waveT / WAVE_LEN);
    this.strip.draw(g, wx, wy, ww, wh, wt);  // TB-263: a carved rail with the lit heartwood fill
    if (this.flash > 0) { this.flash -= dt; g.globalAlpha = Math.max(0, this.flash / LOOT_VFX.flashLife) * this.flashA; g.fillStyle = this.flashC; g.fillRect(this.vis.x0, this.vis.y0, this.vis.x1 - this.vis.x0, H - this.vis.y0); g.globalAlpha = 1; }
    if (this.edge > 0) { const M = LOOT_VFX.mythic; g.globalAlpha = (this.edge / M.edge) * (0.6 + 0.4 * Math.sin(this.clock * M.flicker)); g.strokeStyle = P.rose; g.lineWidth = M.edgeW; g.strokeRect(this.vis.x0 + M.edgeW / 2, this.vis.y0 + M.edgeW / 2, this.vis.x1 - this.vis.x0 - M.edgeW, H - this.vis.y0 - M.edgeW); g.globalAlpha = 1; }
    this.ceremony.draw(g, dt, this.vis.x0, this.vis.y0, this.vis.x1, H);
  }

  /** Light columns over drops, fading over their life; a lit ground ellipse under legendary and mythic; motes spiralling up an epic beam. */
  private drawBeams(dt: number): void {
    const g = this.g, L = LOOT_VFX, rm = this.reducedMotion;
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]!; b.life -= dt; if (b.life <= 0) { this.beams.splice(i, 1); continue; }
      const k = b.life / b.max, h = L.beamH * b.k, w = L.beamW * b.k * (rm ? 1 : 1 + 0.25 * Math.sin(this.clock * L.pulse)), a = Math.min(1, k * 2);
      if (b.ground) { g.globalAlpha = L.groundAlpha * k; g.fillStyle = b.c; g.beginPath(); g.ellipse(b.x, b.y, L.ringR * b.k, L.ringR * b.k * 0.4, 0, 0, 6.28); g.fill(); }
      const gr = g.createLinearGradient(0, b.y, 0, b.y - h); gr.addColorStop(0, b.c); gr.addColorStop(1, 'transparent');
      g.globalAlpha = a * L.beamAlpha; g.fillStyle = gr; g.fillRect(b.x - w / 2, b.y - h, w, h);
      // a bright core down the middle so the pillar reads against any ground
      g.globalAlpha = a * L.beamAlpha; g.fillStyle = P.cream; g.fillRect(b.x - (w * L.core) / 2, b.y - h * 0.8, w * L.core, h * 0.8);
      if (b.spiral && !rm) { g.fillStyle = b.c; for (let j = 0; j < L.spiral; j++) { const t = this.clock * L.spin + (j * 6.28) / L.spiral, yy = b.y - ((this.clock * L.rise + (j * h) / L.spiral) % h); g.fillRect(b.x + Math.cos(t) * w - 1.5, yy - 1.5, 3, 3); } }
      g.globalAlpha = 1;
    }
  }

  /** The equip glow along the elf's bow and the set-bonus ring of leaves (static under reduced motion). */
  private gearFx(): void {
    const x = ELF_X, y = H / 2;
    this.postAt(x, y); this.gearFxAt(this.g, LOOT_VFX, x, y); this.at(0, 0, false);
  }
  private gearFxAt(g: CanvasRenderingContext2D, L: typeof LOOT_VFX, x: number, y: number): void {
    if (this.glow.t > 0) { g.globalAlpha = this.glow.t / L.equip; g.strokeStyle = this.glow.c; g.lineWidth = L.equipW; g.beginPath(); g.arc(x + 12, y, 16, -1.3, 1.3); g.stroke(); g.globalAlpha = 1; }
    if (this.leaves <= 0) return;
    const spin = this.reducedMotion ? 0 : this.clock * L.leafSpin;
    g.globalAlpha = Math.min(1, (this.leaves / L.leafLife) * 2);
    for (let j = 0; j < L.leafN; j++) {
      const a = spin + (j * 6.28) / L.leafN;
      g.fillStyle = j % 2 ? P.grove : P.treantLeaf; g.beginPath(); g.ellipse(x + Math.cos(a) * L.leafR, y + Math.sin(a) * L.leafR * 0.6, 5, 2.5, a + 1.57, 0, 6.28); g.fill();
    }
    g.globalAlpha = 1;
  }


  private wallSprites(behind: boolean): void {
    for (const b of this.wallStandards) { const im = b.behind === behind ? decorImg(b.id) : null; if (im) this.g.drawImage(im, b.x, b.y, b.w, b.h); }
  }

  /** The barricade: one image of the whole slanted run down to `yMax` (or the plank fallback from `top`). It stays solid at any health; the HUD bar shows damage. */
  private fencePanels(top: number, yMax: number): void {
    const g = this.g, L = this.wall, fence = decorImg(`${L.key}_${this.wallDamage.stage}`) ?? decorImg(`${L.key}_0`);
    if (fence) {
      const k = fence.width / L.w, a = Math.max(L.y, top), h = Math.min(yMax, L.y + L.h) - a;
      if (h > 0) g.drawImage(fence, 0, (a - L.y) * k, fence.width, h * k, L.x, a, L.w, h);
    } else for (let y = top - ((top % 18) + 18) % 18; y < yMax; y += 18) {
      const wx = wallX(y) - BAR_W;
      g.fillStyle = y % 36 ? P.timber : P.timberDark;
      g.fillRect(wx, y, BAR_W, 16);
      g.fillStyle = P.timberBand; g.fillRect(wx + 2, y - 2, BAR_W - 4, 3);
    }
  }


  /** The forest edge along the top of the view (TB-220): the tree rows and the bush skirt first, then every orc still walking inside the forest, so each one is drawn whole and in front (never cut to an ear, an axe or a leg by a crown); the wall follows. */
  private forest(orcs: Orc[]): void {
    const { x0, y0, x1 } = this.vis, tl = this.treeline, g = this.g;
    const hud = y0 + this.hudBand() / this.view.k;
    // an open strip of sky under the HUD band, kept clear of crowns by shortening the tallest trees; the meadow never moves (TB-232)
    const open = Math.max(SKY.open.min, SKY.open.frac * this.canvas.clientHeight) / this.view.k;
    tl.begin(g, y0, hud - y0, open); const band = hud + open; this.skyBand = hud; this.skyLine = band;
    setMeadowTop(tl.skirtBase(y0));  // the depth curve starts on the meadow's back row for this view
    const edge = tl.skirtEdge(y0), wood = band + (hud + TREELINE.first - band) * SKY.wood;
    // the sky runs behind the rows down to the skirt, deepening into the wood's shade under the crowns: no pale strip between trunks
    this.sky.tone(dusk(this.clock));  // TB-261: the sky, clouds and far haze follow the day
    // TB-278: the backdrop plate already holds the sky and the forest
    if (!this.ground.plate()) {
      this.sky.draw(g, this.clock, x0, y0, x1, hud, band, wood, edge - SKY.fade, tl.skirtBase(y0) + SKY.fade, this.reducedMotion);
      tl.treesUpTo(g, y0, x0, x1, Infinity); tl.skirtUpTo(g, y0, x0, x1, Infinity);  // the bush skirt stands behind the barricade's far end (TB-268)
    }
    tl.orcsStart();
    // orcs never show among the trees (director, 5 Nov): an orc is not drawn at all until its feet clear the bush skirt, then fades in
    // over its first `SKY.emerge` units of meadow, so it appears out on the field, never in front of a trunk or crown
    let i = 0; while (i < orcs.length && orcs[i]!.y < edge) i++;
    this.emergeAt = edge;
    this.orcsIn = i;
  }


  /** CSS px from the view top kept clear of crowns: the lowest HUD control plus `hudGap` (re-measured about twice a second), else `hudFrac` of the canvas height; a fixed strip on a phone. */
  private hudBand(): number {
    if (this.phone) return FIELD_VIEW.phoneHud;
    if (--this.hudT <= 0 && typeof document !== 'undefined') {
      this.hudT = 30; let b = 0;
      document.querySelectorAll('#hud .hud-wallbox, #hud .hud-wall, #hud .hud-wave, #hud .hud-star, #hud button, #hud .stats').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width > 1) b = Math.max(b, r.bottom); });
      this.hudPx = b > 0 ? b + TREELINE.hudGap : 0;
    }
    return this.hudPx || FIELD_VIEW.hudFrac * this.canvas.clientHeight;
  }

  /** One orc and the flames it sheds when burning. */
  private orcDraw(s: SimState, o: Orc, dt: number): void {
    const A = VFX.arrows; this.orc(s, o);
    if (o.burn > 0 && !this.reducedMotion && Math.random() < A.flameRate * dt) this.fx.flame(o.x + (Math.random() - 0.5) * o.r, depthY(o.y), Math.random() < 0.5 ? P.fire : P.amber);
  }

  /** Aim circle: dotted flight arc from the elf, the strike circle, and a ring that fills as the bow draws. */
  private reticle(x: number, y: number, r: number, ready: number): void {
    const g = this.g, sx = ELF_X, sy = this.postY(H / 2);
    g.strokeStyle = P.aimLine; g.lineWidth = 1; g.setLineDash([4, 6]); g.beginPath();
    for (let i = 0; i <= 16; i++) { const u = i / 16; const px = sx + (x - sx) * u, py = sy + (y - sy) * u - LOB.arc * 4 * u * (1 - u); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke(); g.setLineDash([]);
    g.fillStyle = P.aimFill; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill();
    g.strokeStyle = P.aimLine; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.stroke();
    g.strokeStyle = P.cream; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + ready * 6.28); g.stroke();
    if (this.sim?.meta.ach.worn.ring === 'ring_rune') this.runeRing(x, y, r, ready);
  }

  /** Rune ring (TB-250): carved runes turning slowly round the strike circle, brightening as the bow draws. Each glyph is
   *  two or three short strokes picked by its index, so the ring reads as writing without any text. */
  private runeRing(x: number, y: number, r: number, ready: number): void {
    const g = this.g, R = VFX.cosmetic.rune, rr = r + R.gap, s = R.size, turn = this.reducedMotion ? 0 : this.clock * R.spin;
    g.strokeStyle = P.starGold; g.lineWidth = R.w; g.lineCap = 'round';
    g.globalAlpha = R.alpha * (1 - R.readyGlow + R.readyGlow * Math.max(0, ready));
    for (let i = 0; i < R.n; i++) {
      const a = turn + (i / R.n) * 6.28, cx = x + Math.cos(a) * rr, cy = y + Math.sin(a) * rr;
      g.save(); g.translate(cx, cy); g.rotate(a + Math.PI / 2); g.beginPath();
      g.moveTo(0, -s); g.lineTo(0, s);                                         // every rune has a stave
      if (i % 3 === 0) { g.moveTo(0, -s); g.lineTo(s * 0.7, -s * 0.3); g.moveTo(0, 0); g.lineTo(s * 0.7, s * 0.4); }
      else if (i % 3 === 1) { g.moveTo(-s * 0.6, -s * 0.5); g.lineTo(s * 0.6, s * 0.1); }
      else { g.moveTo(0, -s * 0.2); g.lineTo(-s * 0.6, s * 0.5); g.moveTo(0, -s * 0.2); g.lineTo(s * 0.6, s * 0.5); }
      g.stroke(); g.restore();
    }
    g.globalAlpha = 1; g.lineCap = 'butt';
  }

  /** An arcing arrow: shadow on the ground, shaft in the air pointing along its flight. A worn trail (TB-250) replaces the ghost shafts. */
  private lob(a: Projectile, dt: number): void {
    const g = this.g, u = Math.min(1, a.t / LOB.flight);
    if (u >= 1) return;
    const tint = shotTint(this.sim?.stats ?? null, a.fx);  // only the enchantment this shot rolled, as impact() applies it
    const dx = a.tx - a.sx, dy = a.ty - a.sy - LOB.arc * 4 * (1 - 2 * u), n = Math.hypot(dx, dy) || 1, ay = a.y - a.h;
    g.fillStyle = P.shadow; g.beginPath(); g.ellipse(a.x, a.y, 4, 1.5, 0, 0, 6.28); g.fill();
    g.strokeStyle = tint || P.cream; g.lineWidth = tint ? VFX.arrows.lobW : 1.5;
    if (tint) { g.fillStyle = tint; g.beginPath(); g.arc(a.x, ay, VFX.arrows.headR, 0, 6.28); g.fill(); }
    const worn = this.sim?.meta.ach.worn.trail, style = worn ? TRAILS[worn as keyof typeof TRAILS] : undefined;
    if (!this.reducedMotion && style) this.cosmeticTrail(a, style, ay, dt);
    else if (!this.reducedMotion) {
      const T = VFX.trail;
      for (let i = 1; i <= T.lob; i++) {
        const v = Math.max(0, (a.t - T.gap * T.lobSpacing * i) / LOB.flight), gx = a.sx + (a.tx - a.sx) * v, gy = a.sy + (a.ty - a.sy) * v - LOB.arc * 4 * v * (1 - v);
        g.globalAlpha = T.alpha * (1 - (i - 1) / T.lob); g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - (dx / n) * 14, gy - (dy / n) * 14); g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = tint || P.cream; g.lineWidth = tint ? VFX.arrows.lobW : 1.5;
    g.beginPath(); g.moveTo(a.x, ay); g.lineTo(a.x - (dx / n) * 14, ay - (dy / n) * 14); g.stroke();
  }

  /** A worn arrow trail (TB-250) along the lob's own arc: ember sparks, twinkling gold stars, or spinning leaves. */
  private cosmeticTrail(a: Projectile, style: TrailStyle, ay: number, dt: number): void {
    const g = this.g, C = VFX.cosmetic[style], gap = VFX.trail.gap * C.spacing;
    for (let i = 1; i <= C.n; i++) {
      const v = Math.max(0, (a.t - gap * i) / LOB.flight), gx = a.sx + (a.tx - a.sx) * v, gy = a.sy + (a.ty - a.sy) * v - LOB.arc * 4 * v * (1 - v);
      const k = 1 - (i - 1) / C.n; g.globalAlpha = C.alpha * k;
      if (style === 'ember') {
        const E = VFX.cosmetic.ember, r = E.r * (0.5 + 0.5 * k);
        g.fillStyle = P.fireGlow; g.beginPath(); g.arc(gx, gy, r * E.glow, 0, 6.28); g.fill();
        g.fillStyle = i < 2 ? P.fireCore : i < 4 ? P.ember : P.fire; g.beginPath(); g.arc(gx, gy, r, 0, 6.28); g.fill();
      } else if (style === 'star') {
        const S = VFX.cosmetic.star, r = S.r * k * (0.75 + 0.25 * Math.sin(this.clock * S.twinkle + i * 1.7));
        g.fillStyle = P.starGold; g.beginPath();
        g.moveTo(gx, gy - r); g.lineTo(gx + r * 0.3, gy - r * 0.3); g.lineTo(gx + r, gy); g.lineTo(gx + r * 0.3, gy + r * 0.3);
        g.lineTo(gx, gy + r); g.lineTo(gx - r * 0.3, gy + r * 0.3); g.lineTo(gx - r, gy); g.lineTo(gx - r * 0.3, gy - r * 0.3); g.closePath(); g.fill();
      } else {
        const L = VFX.cosmetic.leaf; g.fillStyle = i % 3 === 0 ? P.ember : i % 3 === 1 ? P.amber : P.fire;
        g.beginPath(); g.ellipse(gx, gy, L.len * (0.6 + 0.4 * k), L.wide, this.clock * L.spin + i * 1.3, 0, 6.28); g.fill();
      }
    }
    g.globalAlpha = 1;
    if (style === 'ember' && Math.random() < VFX.cosmetic.ember.sparks * dt) this.fx.flame(a.x, ay, Math.random() < 0.5 ? P.ember : P.fire);
  }

  /** The shaman's fireball (TB-127): a shadow on the ground, a glowing ball (pale core, ember body, fire rim and halo) along its arc,
   *  a comet tail of ghost balls behind it and embers rising off it. */
  private fireball(a: Projectile, dt: number): void {
    const g = this.g, F = VFX.fireball, T = VFX.trail, u = Math.min(1, a.t / FIREBALL.flight);
    if (u >= 1) return;
    const ay = a.y - a.h;
    g.fillStyle = P.shadow; g.beginPath(); g.ellipse(a.x, a.y, F.r, F.r * F.shadow, 0, 0, 6.28); g.fill();
    if (!this.reducedMotion) {
      g.fillStyle = P.fire;
      for (let i = 1; i <= F.trail; i++) {
        const v = Math.max(0, (a.t - T.gap * i) / FIREBALL.flight), gx = a.sx + (a.tx - a.sx) * v, gy = a.sy + (a.ty - a.sy) * v - FIREBALL.arc * 4 * v * (1 - v);
        g.globalAlpha = T.alpha * (1 - (i - 1) / F.trail); g.beginPath(); g.arc(gx, gy, F.r * (0.9 - (0.7 * i) / (F.trail + 1)), 0, 6.28); g.fill();
      }
      g.globalAlpha = 1;
      if (Math.random() < F.embers * dt) this.fx.flame(a.x + (Math.random() - 0.5) * F.r, ay, Math.random() < 0.5 ? P.fire : P.ember);
    }
    if (quality.q.cheap) {   // phone tier: a plain halo disc instead of a shadowBlur pass
      g.fillStyle = P.fireGlow; g.beginPath(); g.arc(a.x, ay, F.r + F.glow * QUALITY.haloK, 0, 6.28); g.fill();
      g.fillStyle = P.fire; g.beginPath(); g.arc(a.x, ay, F.r, 0, 6.28); g.fill();
    } else { g.shadowColor = P.fireGlow; g.shadowBlur = F.glow; g.fillStyle = P.fire; g.beginPath(); g.arc(a.x, ay, F.r, 0, 6.28); g.fill(); g.shadowBlur = 0; g.shadowColor = P.noShadow; }
    g.fillStyle = P.ember; g.beginPath(); g.arc(a.x, ay, F.r * 0.65, 0, 6.28); g.fill();
    g.fillStyle = P.fireCore; g.beginPath(); g.arc(a.x - F.r * 0.1, ay - F.r * 0.1, F.r * 0.35, 0, 6.28); g.fill();
  }

  /** Frost: ice shards radiating from a strike. */
  private shards(x: number, y: number, r: number): void {
    const A = VFX.arrows;
    for (let i = 0; i < A.shards; i++) {
      const t = (i / A.shards) * 6.28 + Math.random() * 0.3, l = r * A.shardLen * (0.6 + Math.random() * 0.4);
      this.fx.line(x + Math.cos(t) * r * 0.2, y + Math.sin(t) * r * 0.1, x + Math.cos(t) * l, y + Math.sin(t) * l * 0.45, i % 2 ? P.frost : P.cream, 3, A.shardLife);
    }
  }

  /** A Starfall arrow: shadow growing on the ground, shaft falling point-down onto it. Hidden until its stagger elapses. */
  private star(a: Projectile): void {
    if (a.t < 0) return;
    const g = this.g, L = VFX.arrows.starLen, k = 1 - a.h / ARROWS.starfall.height;
    g.fillStyle = P.shadow; g.beginPath(); g.ellipse(a.x, a.y, 3 + 3 * k, 1.5 + k, 0, 0, 6.28); g.fill();
    g.strokeStyle = P.starGold; g.lineWidth = VFX.arrows.starW; g.beginPath(); g.moveTo(a.x, a.y - a.h); g.lineTo(a.x, a.y - a.h - L); g.stroke();
    g.fillStyle = P.starGold; g.beginPath(); g.arc(a.x, a.y - a.h, VFX.arrows.headR * 0.8, 0, 6.28); g.fill();
    if (!this.reducedMotion) { g.globalAlpha = VFX.trail.alpha; g.beginPath(); g.moveTo(a.x, a.y - a.h - L); g.lineTo(a.x, a.y - a.h - L * 5); g.stroke(); g.globalAlpha = 1; }
  }

  /** One projectile at its sim position (the caller offsets it for interpolation). */
  private shot(a: Projectile, dt: number): void {
    const g = this.g, A = VFX.arrows;
    if (a.kind === 'lob') { this.lob(a, dt); return; }
    if (a.kind === 'fireball') { this.fireball(a, dt); return; }
    if (a.kind === 'star') { this.star(a); return; }
    if (a.kind === 'bounce') { g.fillStyle = P.arcaneGlow; g.beginPath(); g.arc(a.x, a.y, A.orbR * 2.2, 0, 6.28); g.fill(); g.fillStyle = P.arcane; g.beginPath(); g.arc(a.x, a.y, A.orbR * 1.4, 0, 6.28); g.fill(); g.fillStyle = P.arcaneCore; g.beginPath(); g.arc(a.x, a.y, A.orbR * 0.7, 0, 6.28); g.fill(); }
    const l = a.kind === 'bolt' ? 22 : a.kind === 'knife' ? 8 : a.kind === 'bounce' ? VFX.arrows.boltLen : 14, n = Math.hypot(a.vx, a.vy) || 1, ux = a.vx / n, uy = a.vy / n;
    g.strokeStyle = a.kind === 'bolt' ? P.bark : a.kind === 'knife' ? P.knife : a.kind === 'bounce' ? P.arcane : P.cream; g.lineWidth = a.kind === 'bolt' || a.kind === 'bounce' ? 3 : 1.5;
    if (!this.reducedMotion) {
      const T = VFX.trail, ghosts = T[a.kind], step = n * T.gap;
      for (let i = 1; i <= ghosts; i++) { const bx = a.x - ux * step * i, by = a.y - uy * step * i; g.globalAlpha = T.alpha * (1 - (i - 1) / ghosts); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - ux * l, by - uy * l); g.stroke(); }
      g.globalAlpha = 1;
    }
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x - ux * l, a.y - uy * l); g.stroke();
  }

  private orc(s: SimState, o: Orc): void {
    // Orcs draw at their world position under the frame's base transform: no per-orc setTransform (TB-218 P7), which dominated a 160-orc frame.
    const g = this.g, wind = this.windUp(o), d = this.interp.off(o), x = o.x + d.dx + wind.dx, wy = o.y + d.dy, y = depthY(wy);
    const or = o.r * depthScale(wy);  // fake depth (TB-232): drawn row and size come from the world row; the sim keeps o.r
    const osh = ORC_SHADOW[o.kind] ?? ORC_SHADOW_BASE, shx = x + or * osh.dx;  // the wolf rider's shadow sits back under the wolf (TB-210)
    let k = o.bossId ? undefined : this.orcKeys.get(o.kind);
    if (!k) {
      let key = `orc.${ORC_SPRITE[o.kind] ?? o.kind}`;
      // TB-230: a roster boss uses its own art when the atlas has it, else exactly the Warboss's; it re-resolves each frame
      // (one on screen) since its art may load after the first draw
      const r = o.bossId ? BOSS_ROSTER.find((b) => b.id === o.bossId) : undefined;
      if (r && this.sprites.has(`orc.${r.sprite}`)) key = `orc.${r.sprite}`;
      k = { key, atk: key + '.attack' };
      if (!o.bossId) this.orcKeys.set(o.kind, k);
    }
    // TB-253: re-lit sprites bring their own shadow; asked of the drawn key, so a roster boss follows its own art, not the Warboss's
    if (this.sprites.lit(k.key)) { /* shadow baked into the frames */ } else if (quality.q.cheap) { const sh = this.shadowBlit(); g.drawImage(sh, shx - or * osh.rx, y + or * (0.9 - osh.ry), or * osh.rx * 2, or * osh.ry * 2); }   // phone tier: one prebaked blit
    else { g.fillStyle = P.shadow; g.beginPath(); g.ellipse(shx, y + or * 0.9, or * osh.rx, or * osh.ry, 0, 0, 6.28); g.fill(); }
    // Burning or chilled: the orc's own body takes the colour and a soft rim of it, so shading still reads (TB-089).
    const tint = o.burn > 0 ? P.fireTint : o.chill > 0 ? P.frostTint : '', glow = o.burn > 0 ? P.fire : o.chill > 0 ? P.frost : '';
    const ost = orcState(s, o), ot = orcClipT(o, ost, this.sprites.duration(k.atk), k.key === 'orc.ogre' ? VFX.strike.ogre : k.key === 'orc.wolfrider' ? VFX.strike.wolfrider : VFX.strike.orc, this.sprites.duration(k.key), (GAIT.strideR[k.key] ?? (o.bossId ? GAIT.boss : 0)) * (or / o.r));  // stride by drawn size: back rows draw smaller (TB-232)
    this.sprites.drawActor(g, k.key, ost === 'idle' ? 'attack' : ost, ost === 'idle' ? 0 : ot, x, y + or * 0.9, or, o.hitT > 0, tint, glow, VFX.arrows.rimBlur);  // a halted rider stands on attack frame 0, never a frozen gallop (TB-237)
    this.orcBars(o, x, y, or);
  }

  /** The orc's ground shadow as a small canvas (ellipse in P.shadow), built once; a blit is cheaper than a path fill (TB-218 P2). */
  private shadowCanvas: HTMLCanvasElement | null = null;
  private shadowBlit(): HTMLCanvasElement {
    if (!this.shadowCanvas) {
      const c = document.createElement('canvas'), n = QUALITY.shadowPx; c.width = n; c.height = Math.round(n * 0.35 / 0.9 / 2) * 2 || 1;
      const cg = c.getContext('2d')!; cg.fillStyle = P.shadow; cg.beginPath(); cg.ellipse(n / 2, c.height / 2, n / 2, c.height / 2, 0, 0, 6.28); cg.fill();
      this.shadowCanvas = c;
    }
    return this.shadowCanvas;
  }

  /** Set the transform to the frame's base translated to (x, y), mirrored when `flip`: the same matrix save/translate/scale
   *  would build, without the per-actor save/restore cost (TB-183). (0, 0, false) puts the base back. */
  private at(x: number, y: number, flip: boolean, k = 1): void {
    const b = this.base, g = this.g; g.setTransform(b.sx, 0, 0, b.sy, b.ex, b.ey);
    if (x || y) g.translate(x, y);
    if (k !== 1) g.scale(k, k);
    if (flip) g.scale(-1, 1);
  }
  /** Base transform with a prop drawn in world coordinates about its foot (x, y) moved to its drawn row and scaled for depth (TB-232). */
  private depthAt(x: number, y: number): void {
    this.at(x, depthY(y), false, depthScale(y)); this.g.translate(-x, -y);
  }
  /** The same for the elf's post (its own drawn rows, `postY`). */
  private postAt(x: number, y: number): void {
    this.at(x, this.postY(y), false, this.postK(y)); this.g.translate(-x, -y);
  }

  /** Wind-up: an engaged orc leans away from its target (the boss rises) over the last part of its swing. Zero while walking or under reduced motion. Reads sim, never writes. */
  private windUp(o: Orc): { dx: number; dy: number } {
    const w = this.wind; w.dx = 0; w.dy = 0;
    if (this.reducedMotion || !this.sim) return w;
    if (o.x > wallX(o.y) + o.r + 0.01 && !engagedVanguard(this.sim, o)) return w;
    const Wd = VFX.orcWind, u = (o.swingT / BARRICADE.orcSwing - (1 - Wd.from)) / Wd.from;
    if (u <= 0) return w;
    const k = Math.min(1, u) * o.r;
    if (o.kind === 'boss') w.dy = k * Wd.liftBoss; else w.dx = k * (o.kind === 'brute' ? Wd.leanBrute : Wd.lean);
    return w;
  }

  /** Companion wolf (TB-160): runs while it closes on its target, the bite clip scrubbed by the bite cooldown; faces its target. */
  private wolf(s: SimState, w: Wolf): void {
    const g = this.g, i = this.interp.off(w); g.save(); const wy = w.y + i.dy, wk = depthScale(wy); g.translate(w.x + i.dx, depthY(wy)); g.scale(wk, wk);
    if (!this.sprites.lit('wolf')) { g.fillStyle = P.shadow; g.beginPath(); g.ellipse(0, 8, 12, 4, 0, 0, 6.28); g.fill(); }  // TB-253: lit frames carry their own
    // facing left: the left-facing render when the atlas has it (a mirrored lit sheet would throw its baked shadow to the wrong side, TB-253)
    const left = w.tx < w.x - 2, key = left && this.sprites.has('wolf.l') ? 'wolf.l' : 'wolf';
    if (left && key === 'wolf') g.scale(-1, 1);
    const d = Math.hypot(w.tx - w.x, w.ty - w.y), near = !!nearestOrc(s, w.x, w.y, (o) => Math.hypot(o.x - w.x, o.y - w.y) < SOURCES.wolf.reach), runs = d > 2 && !s.run.fallen, t = near ? Math.min(1, w.biteT / SOURCES.wolf.biteCd) * this.sprites.duration('wolf.attack') * 0.999 : strideT(w.walk, (GAIT.strideR['wolf'] ?? 0) * ACTOR_R * wk, this.sprites.duration('wolf'));
    // the run clip has no standing frame (frame 0 is airborne): a wolf at rest stands on the bite clip's frame 0, all paws down (TB-237)
    this.sprites.drawActor(g, key, near || !runs ? 'attack' : 'walk', near || runs ? t : 0, 0, 8, ACTOR_R); g.restore();
  }

  /** Thunderclap sparks, set-bonus marks (bleed, pin, root) and health bar. */
  private orcBars(o: Orc, x: number, y: number, r: number): void {
    const g = this.g;
    if (o.stun > 0 || o.bleed > 0 || o.root > 0 || o.pin > 0) {   // rare marks draw in the orc's local frame
      this.at(x, y, false);
      if (o.stun > 0) { const A = VFX.arrows, sp = this.reducedMotion ? 0 : this.clock * A.stunSpin; g.fillStyle = P.spark; for (let i = 0; i < 3; i++) { const t = sp + i * 2.09; g.fillRect(Math.cos(t) * A.stunOrbit * 1.6 - 1.5, -r - 6 + Math.sin(t) * A.stunOrbit * 0.5 - 1.5, 3, 3); } }
      if (o.bleed > 0) { g.fillStyle = P.rose; g.beginPath(); g.arc(r * 0.5, -r * 0.2, 2.5, 0, 6.28); g.fill(); }
      if (o.root > 0) { g.strokeStyle = P.sage; g.lineWidth = 2; g.beginPath(); g.ellipse(0, r * 0.9, r, r * 0.35, 0, 0, 6.28); g.stroke(); }
      if (o.pin > 0) { g.strokeStyle = P.cream; g.lineWidth = 3; g.beginPath(); g.moveTo(-r * 0.6, -r); g.lineTo(r * 0.3, r * 1.1); g.stroke(); }
      this.at(0, 0, false);
    }
    if (o.hp < o.maxhp) { g.fillStyle = P.dim; g.fillRect(x - r, y - r - 8, r * 2, 3); g.fillStyle = P.rose; g.fillRect(x - r, y - r - 8, r * 2 * Math.max(0, o.hp / o.maxhp), 3); }
  }

  /** The elf's sprite key: `elf.<dye>` for the worn cloak dye once its sheet is in, else `elf` (TB-250). Keys built once. */
  private elfKeys = new Map<string, string>(); private elfAtk = new Map<string, string>([['elf', 'elf.attack']]);
  private elfKey(): string {
    const worn = this.sim?.meta.ach.worn.cloak, dye = worn && CLOAK_DYES[worn as keyof typeof CLOAK_DYES];
    if (!dye) return 'elf';
    let key = this.elfKeys.get(dye);
    if (!key) { key = `elf.${dye}`; this.elfKeys.set(dye, key); this.elfAtk.set(key, key + '.attack'); }
    return this.sprites.want(key) && this.sprites.want(this.elfAtk.get(key)!) ? key : 'elf';
  }

  /** The worn bow wood's overlay key `elfbow.<wood>` once its sheet is in, else '' (the elf's own bow, nothing drawn over it). Its
   *  bow-only frames match the elf's frame for frame, so drawn over any cloak's elf they hide the default wood (TB-250). */
  private bowKeys = new Map<string, string>();
  private bowKey(): string {
    const worn = this.sim?.meta.ach.worn.bow, wood = worn && BOW_WOODS[worn as keyof typeof BOW_WOODS];
    if (!wood) return '';
    let key = this.bowKeys.get(wood);
    if (!key) { key = `elfbow.${wood}`; this.bowKeys.set(wood, key); this.elfAtk.set(key, key + '.attack'); }
    return this.sprites.want(key) && this.sprites.want(this.elfAtk.get(key)!) ? key : '';
  }

  /** `draw` is the bow's charge (0..1) while the player aims, -1 otherwise. The sprite elf plays its idle loop (`elf`) at rest
   *  and its draw clip (`elf.attack`) in step with the charge, so the string is at full draw as the lob leaves. */
  private elf(x: number, y: number, draw = -1): void {
    const g = this.g, k = this.postK(y); g.save(); g.translate(x, this.postY(y)); g.scale(k, k);
    const key = this.elfKey(), bow = this.bowKey(), aiming = draw >= 0;
    if (!this.sprites.lit(key)) { g.fillStyle = P.shadow; g.beginPath(); g.ellipse(0, 16, 12, 4, 0, 0, 6.28); g.fill(); }
    this.aimMix = stepAimMix(this.aimMix, aiming, this.clock - this.elfClock, VFX.elfShot.aim); this.elfClock = this.clock;
    if (aiming) this.lastCharge = draw;
    const a0 = g.globalAlpha;
    for (const l of elfLayers(this.lastCharge, this.lastCharge * this.lobCd, this.aimMix, this.sprites.duration(this.elfAtk.get(key) ?? 'elf.attack'), VFX.elfShot.release)) {
      const t = l.state === 'walk' ? this.clock : l.t;
      g.globalAlpha = a0 * l.alpha; this.sprites.drawActor(g, key, l.state, t, 0, 16, ACTOR_R);
      if (bow) this.sprites.drawActor(g, bow, l.state, t, 0, 16, ACTOR_R);
    }
    g.restore();
  }

  /** Companion archer i (TB-203): its idle loop (`archer`), and its draw clip (`archer.attack`) timed off its volley timer so the
   *  string releases as the volley leaves. With no orc in range its timer runs past the interval and it stands at idle. */
  private archer(s: SimState, i: number, x: number, y: number): void {
    const g = this.g, k = this.postK(y); g.save(); g.translate(x, this.postY(y)); g.scale(k, k); g.globalAlpha = 0.85;
    if (!this.sprites.lit('archer')) { g.fillStyle = P.shadow; g.beginPath(); g.ellipse(0, 16, 12, 4, 0, 0, 6.28); g.fill(); }
    const U = s.stats.units[i === 1 ? 'ranger' : 'warden'], cd = 1 / (s.stats.fireRate * U.rate), shotT = s.run.shotT[i] ?? 0;
    const dur = this.sprites.duration('archer.attack'), shooting = dur > 0 && shotT < cd;
    this.sprites.drawActor(g, 'archer', shooting ? 'attack' : 'walk', shooting ? swingClipT(shotT, cd, dur, VFX.strike.archer) : this.clock, 0, 16, ACTOR_R);
    g.restore();
  }

  /** `van.<type>` and its attack key, built once per type so drawing builds no strings (TB-218). */
  private vanKeys = new Map<string, { key: string; atk: string }>();
  private vanKey(type: string): { key: string; atk: string } {
    let k = this.vanKeys.get(type);
    if (!k) { const key = `van.${type}`; k = { key, atk: key + '.attack' }; this.vanKeys.set(type, k); }
    return k;
  }

  private van(s: SimState, v: Vanguard): void {
    const g = this.g, T = VANGUARD[v.type]; const i = this.interp.off(v), wy = v.y + i.dy; this.at(v.x + i.dx, depthY(wy), v.face < 0, depthScale(wy));
    if (!this.sprites.lit(this.vanKey(v.type).key)) { g.fillStyle = P.shadow; g.beginPath(); g.ellipse(0, 16, 12, 4, 0, 0, 6.28); g.fill(); }
    const vk = this.vanKey(v.type), vst = vanState(s, v), vt = vst === 'attack' ? swingClipT(v.swingT, T.cd, this.sprites.duration(vk.atk), VFX.strike[v.type]) : vst === 'walk' ? strideT(v.walk, (GAIT.strideR[vk.key] ?? 0) * ACTOR_R * depthScale(wy), this.sprites.duration(vk.key)) : this.clock;
    const drew = this.sprites.drawActor(g, vk.key, vst, vt, 0, 16, ACTOR_R, v.hitT > 0);
    const paint = drew ? vanPaint(v.type, s.meta.ach.earned) : null;   // TB-250 fox tabards: paint-only frames over the spearman's, same clip time (never over the vector stand-in while sheet_van loads)
    if (paint && this.sprites.want(paint.key) && this.sprites.want(paint.atk)) this.sprites.drawActor(g, paint.key, vst, vt, 0, 16, ACTOR_R, v.hitT > 0);
    this.vanBar(v); this.at(0, 0, false);
  }

  private vanBar(v: Vanguard): void {
    const g = this.g;
    if (v.face < 0) g.scale(-1, 1);  // undo van()'s facing flip so the bar drains right to left
    if (v.hp < v.maxhp) { g.fillStyle = P.dim; g.fillRect(-12, -26, 24, 3); g.fillStyle = P.spear; g.fillRect(-12, -26, 24 * Math.max(0, v.hp / v.maxhp), 3); }
  }
}
