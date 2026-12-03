/** All tuning constants and formulas. Mirrors docs/BALANCE.md `## Current` and docs/prototype.html. */

export const FIELD = { w: 900, h: 480, barX: 150, barW: 14, elfX: 64 } as const;
/** The slanted wall (TB-238, 33 degrees off the screen's vertical): ground line x at baseY, x gained per unit of y toward the forest, and the orc-side face's offset from the ground line. */
/** Seasoned Timber ranks at which the wall's look steps up a tier (director 9 Nov, TB-209): palisade, gate, ornate. */
export const WALL_TIER_RANKS = [3, 6, 10] as const;

export const WALL_LINE = { baseX: 110, baseY: 480, slope: 0.65, front: 22 } as const;
/** Sim literals that used to sit in systems code (TB-219): orc spawn margins, wobble phase span, shot flight time, hit flash.
 *  Orcs march in on rows `spawnTop`..H-`spawnYPad` only: the meadow every screen shows. Above it the treeline covers the field
 *  (its bush skirt reaches row 218 on a 360 px tall phone, plus the 30-row fade-in), and an orc there was never drawn but still hit the wall. */
export const SIM_MISC = { spawnXPad: 24, spawnYPad: 50, spawnTop: 250, tau: 6.28, shotLife: 2.2, hitFlash: 0.12 } as const;
/** Event buffer per frame (TB-271): past `fxCap` the render-only effects are dropped; every other event (fall, boss, loot, kill, achievement
 *  input) is kept up to `hardCap`, so a busy late-wave frame can never lose the fall or a boss result. */
export const EVENT_CAP = { fxCap: 2000, hardCap: 20000 } as const;
export const WAVE_LEN = 24;
/** Checkpoints (TB-159; every 5 since TB-172): clearing every `every`-th wave lets later runs start just past it (0 = off). */
export const CHECKPOINT = { every: 5 };
/** The wave a run starts at once `best` has been reached: one past the last checkpoint cleared. */
export const checkpointFor = (best: number): number => CHECKPOINT.every ? Math.floor((best - 1) / CHECKPOINT.every) * CHECKPOINT.every + 1 : 1;
export const ORC_CAP = 160;
export const STEP = 1 / 50;
/** Radians per second an orc's bob phase (`wob`) advances while it acts. The sprite clock is wob / ORC_WOB seconds (TB-133). */
export const ORC_WOB = 8;

export const PLAYER = { baseDmg: 9, baseFireRate: 1.2, arrowSpeed: 520, critMult: 3, fanRad: 0.09, aimHomingRadius: 70, homingTurn: 6 } as const;
/** The elf's arcing shot: fired only while the player aims; lands on the aim circle and hits every orc inside it. */
export const LOB = {
  cd: 1.25,         // seconds between shots before Quick Draw (TB-154, was 2.5)
  dmgMult: 1,       // × player damage, to every orc in the circle: 9 takes two shots for a wave-1 grunt (TB-154, was 3)
  radius: 20,       // circle radius before Wide Volley (40 hit 2–4 orcs per arrow at wave 1, TB-132)
  flight: 0.7,      // seconds in the air
  arc: 90,          // apex height, px
  pulseGap: 0.35,   // seconds between repeat strikes (Longshaft)
  splitSpread: 0.6, // Split Shot extra arrows land within this fraction of the radius
} as const;

export const BARRICADE = {
  baseHp: 150,          // TB-154 (director 1 Nov), was 400
  timberMult: 1.25,     // per Seasoned Timber rank
  regenPerRank: 0.02,   // fraction of max per second per Patient Hands rank
  spikesPerRank: 0.2,   // fraction of player dmg per second per Thornwall rank
  bulwarkFrac: 0.5,     // Deep Roots regrow fraction
  orcAtkFrac: 0.025,     // orc dps to vanguard = this × orc maxhp
  wallMult: 25,         // the wall takes this × an orc's hit per second: 6.25/s at wave 1 (TB-154, was 10)
  orcSwing: 35 / 15,    // seconds between orc swings = the orc attack clip, played once per swing (TB-161, was 1.0); a swing hits for atk × orcSwing
  maxHitFrac: 0.25,     // one hit takes at most this × the wall's max, so late orcs can't one-shot it (TB-125)
} as const;

// TB-161: vanguard swing cd = its attack clip's length (frames / 15 fps), so the clip plays once per hit at real speed;
// dmg is scaled by the same factor so damage per second matches the old 0.8 s / 0.45 s swings.
export const VANGUARD = {
  baseCap: 2,
  poolCap: 12,   // pool slots: max line 7 (base 2, Close Ranks 3, Pack Tactics 2) + 2 Standing Orders + headroom (TB-219)
  hpPerShield: 1.3, dmgPerDrill: 1.3, mendPerRank: 0.03,
  walkSpeed: 60, standX: 44, laneGap: 70, engageRange: 18,
  respawn: 12,   // seconds before a fallen line vanguard returns (TB-167), × 0.85 per Swift Muster rank
  respawnPerRank: 0.85,
  spread: 26,   // vanguard closer than this push apart, so two never stack into one sprite (TB-173)
  closeIn: 0.8,  // a marching vanguard stops at this × its reach (+ the orc's radius) from its target (TB-156)
  spear: { cost: 6, hp: 5, dmg: 1.6 * (50 / 15) / 0.8, cd: 50 / 15, reach: 28, cleave: false },
  blade: { cost: 18, hp: 4, dmg: 1.4 * (55 / 15) / 0.45, cd: 55 / 15, reach: 34, cleave: true },
} as const;
/** Vanguard kinds: the spearman, and the cleaving blade (Bladedancer). */
export type VanType = 'spear' | 'blade';

export const SOURCES = {
  burnSecs: 3, burnFrac: 0.35,
  storm: { cd: 6, mult: 4, targets: 5, jump: 140, seekX: 200 },
  hawk: { cd: 4, mult: 2.5, radius: 60, orbitSpeed: 1.6, orbitYSpeed: 1.3, orbitX: 330, orbitRx: 120, orbitRy: 100, diveLift: 30 },
  treant: { cd: 3, mult: 3, range: 160 },
  ballista: { cd: 4, base: 40, speed: 760 },
  knives: { cd: 1.4, base: 5, speed: 640 },
  wolf: { base: 4, biteCd: 0.5, speed: 105, reach: 22 },  // TB-257 (director 12 Nov): 105 (was 210); the gallop cadence follows GAIT.strideR.wolf (2.1 strides/s at 105, TB-265)
  archerDmgFrac: 0.7, archerOffsetY: 90,
} as const;

/** Arrow enchantments (TB-089): effects on the elf's lob strikes. */
export const ARROWS = {
  /** Rebound: a magic bolt leaps from the strike to the nearest orc within `jump`, 1 + rank times; each hop deals `falloff` × the last. */
  bounce: { jump: 120, falloff: 0.6, speed: 420 },
  /** Shock Arrows: lightning from the struck orc to up to `targets` others within `jump`, `mult` × lob damage each. */
  shock: { targets: 3, mult: 0.3, jump: 90 },
  /** Thunderclap: struck orcs stop moving and swinging for `secs`. */
  stun: { secs: 0.5 },
  /** Frost Arrows: struck orcs move and swing slower for `secs`; slow = slow0 + slowPerRank × (rank − 1), 20% → 40% at rank 5. */
  frost: { secs: 3, slow0: 0.2, slowPerRank: 0.05 },
  /** Shatter: a chilled orc that dies deals `mult` × perRank^(rank − 1) × player damage to orcs within `radius`. */
  shatter: { radius: 50, mult: 1, perRank: 1.4 },
  /** Starfall: a lob that rolls Starfall also rains `arrows` arrows on orcs across the plain, each a small strike circle, falling `stagger` s apart. */
  starfall: { arrows: 12, r: 26, height: 260, flight: 0.6, stagger: 0.08 },
} as const;

/** Per-type shot nodes (TB-111). Fire, frost, shock, Rebound and Moonbow each roll per shot: `chance0` once owned, + `chancePerRank` per Quiver rank.
 *  Starfall rolls its own `starChance0` + `starChancePerRank`. Damage nodes multiply by `dmg` per rank. */
export const SHOT_FX = {
  chance0: 0.25, chancePerRank: 0.15, starChance0: 0.1, starChancePerRank: 0.1,
  dmg: 1.3, moonDmg: 1.2,
  burnSecsPerRank: 1, stunSecsPerRank: 0.25, homeReachPerRank: 0.25, starArrowsPerRank: 4,
  knivesPerRank: 1, boltRootSecs: 0.3, windlass: 0.9,
} as const;

/** Per-unit nodes (TB-111) for companions and vanguard: damage ×dmg, rate ×rate, crit chance +critPerRank (a crit deals critMult0 + critxPerRank × Crit-damage rank), move speed ×spd, per rank. */
export const UNIT_FX = { dmg: 1.3, rate: 1.15, critPerRank: 0.05, critMult0: 2, critxPerRank: 0.5, spd: 1.15 } as const;
/** The elf's crits: PLAYER.critMult + deadlyPerRank × Deadly Aim rank. */
export const ELF_FX = { deadlyPerRank: 0.5 } as const;

/** How a node line's ranks stack (TB-147, sim-only switch): add 0 multiplies per rank (m^r, today's rule); add 1 adds
 *  inside the stat (1 + (m − 1) × r: two +25% ranks make +50%). Foe Fury and Swarm always multiply. */
export const STACKING = { add: 0 };

/** Per-rank multipliers and flat effects of tree nodes (SKILL-TREE.md effect column). */
export const NODE_FX = {
  sharpDmg: 1.25, moonDmg: 1.6, drawRate: 1.15, critPerRank: 0.08, gleanLoot: 1.08, kinship: 1.4,
  wideRadius: 1.2,
  fangsDmg: 1.4, knifeRate: 1.2, boltDmg: 1.7,
} as const;

/** A fall (or a voluntary replant) pays no Heartwood: it drops only from cleared bosses (director 2 Nov, TB-171). */
export const PRESTIGE = { voluntaryWave: 12, fallGain: 0 } as const;

/** TB-277: past lateFrom (0 = off) orc HP grows by lateRate per wave instead of rate (sweep knob; BALANCE P-277). */
export const HP_RAMP = { from: 15, rate: 1.2, lateFrom: 65, lateRate: 1.1 } as const;
/** A grunt's base HP at wave w: 10 × 1.17^(w−1) up to HP_RAMP.from, then × HP_RAMP.rate per wave, then × lateRate past lateFrom.
 *  Pinned by tests at waves 1, 10, 25, 50 (BALANCE.md). */
export const waveHP = (w: number): number => {
  const late = HP_RAMP.lateFrom > 0 ? Math.max(0, w - HP_RAMP.lateFrom) : 0;
  return 10 * Math.pow(1.17, Math.min(w, HP_RAMP.from) - 1) * Math.pow(HP_RAMP.rate, Math.max(0, w - HP_RAMP.from) - late) * Math.pow(HP_RAMP.lateRate, late);
};
/** Starlight per grunt kill at wave w: 2 × 1.13^(w−1). Also scales vanguard and boss-wave payouts. */
export const waveLoot = (w: number): number => 2 * Math.pow(1.13, w - 1);
/** Seconds between grunt spawns at wave w: 2 × 0.93^(w−1), floored at 0.3. Other kinds scale it by their `every`. */
export const waveInterval = (w: number): number => Math.max(0.3, 2.0 * Math.pow(0.93, w - 1));
/** Orc walk-speed multiplier at wave w: 1 + 0.008 w. */
export const waveSpeedMult = (w: number): number => 1 + 0.008 * w;

export const COST_WAVE = { from: 10, rate: 1.1 } as const;
/** Multiplier on every node price, by the wave at purchase (P-001). */
export const costWave = (w: number): number => Math.pow(COST_WAVE.rate, Math.max(0, w - COST_WAVE.from));

/** A skill node's starlight price at `rank` (ranks already bought): base × growth^rank, rounded; a base of 0 is free. */
export const nodeCost = (base: number, growth: number, rank: number): number =>
  base === 0 ? 0 : Math.round(base * Math.pow(growth, rank));

/** A vanguard's starlight cost by wave. Used only by the `sim/spearman.ts` balance study. */
export const vanCost = (type: VanType, wave: number): number => VANGUARD[type].cost * waveLoot(wave);
/** A vanguard's base HP at wave w (its type's hp × `waveHP`), before the Shield nodes. */
export const vanBaseHp = (type: VanType, wave: number): number => VANGUARD[type].hp * waveHP(wave);
