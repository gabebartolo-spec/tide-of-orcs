/** Loot tables (TB-091): rarity weights, drop constants, affixes, bases, sets, mythics. Numbers mirror BALANCE §Loot. */
import { Rarity, Slot } from './loot';
import { PATH_FX, PathId } from './paths';

/** Rarity weights (normal / boss) and affix counts. Each weight is shifted by (1+luck)^rank and (1 + tierShift·(lootTier−1))^rank. */
export const RARITY = {
  weights: { common: [70.47, 0], rare: [25, 45.1], epic: [4.5, 45], legendary: [0.03, 9], mythic: [0, 0.9] } as Record<Rarity, [number, number]>,
  affixes: { common: 1, rare: 2, epic: 3, legendary: 4, mythic: 4 } as Record<Rarity, number>,
  tierShift: 0.15,
} as const;
/** P(drop) = min(cap, base · lootTier^tierExp · (1 + itemFind)). Item level = wave, capped at ilvlCap + ilvlPerPrestige × prestiges. */
export const DROP = { base: 0.008, tierExp: 1.5, cap: 0.6, ilvlCap: 20, ilvlPerPrestige: 10, commonsEndAt: 3, raresEndAt: 8, legendaryPity: 0.1, mythicPity: 25 } as const;
/** Rarities that show the drop banner when kept: all of them since TB-192 (director: a drop must be impossible to miss). */
export const LOOT_TOAST: readonly string[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
/** Reroll (TB-102), BALANCE P-102: Glimmer cost = base × growth^(rerolls on the item) × Glimmerwork, at least 1. */
export const REROLL = { base: 2, growth: 2 } as const;
export const SATCHEL = { base: 40, deep: 80, maxArrowAffixes: 2 } as const;
/** Spoils branch (TB-101), BALANCE P-101. trophyEvery: waves whose kills roll twice; echo: mythic power ×1.25 more often or longer. */
export const SPOILS_FX = { hunterCrit: 0.05, scavenger: 1.5, trophyEvery: 10, sharpFind: 0.1, resonance: 1, echo: 1.25 } as const;
/** Affix ranges grow by gain × (1 + perIlvl × item level). gain is the TB-108 power lever. */
export const AFFIX = { gain: 0.75, perIlvl: 0.03 };
/** Affix value scale at item level ilvl: AFFIX.gain × (1 + AFFIX.perIlvl × ilvl). */
export const affixScale = (ilvl: number): number => AFFIX.gain * (1 + AFFIX.perIlvl * ilvl);

/** Arrow-typed affix families; an item holds at most two arrow affixes, of one type. */
export type ArrowType = 'fire' | 'storm' | 'moon';
/** `stat`: the gear stat the affix feeds; `op`: mul (+x as a fraction) or add. */
export interface AffixDef { id: string; stat: string; op: 'mul' | 'add'; min: number; max: number; arrow?: ArrowType }
const A = (id: string, stat: string, op: 'mul' | 'add', min: number, max: number, arrow?: ArrowType): AffixDef => (arrow ? { id, stat, op, min, max, arrow } : { id, stat, op, min, max });
export const AFFIXES: readonly AffixDef[] = [
  A('might', 'dmg', 'mul', 0.04, 0.1), A('haste', 'fireRate', 'mul', 0.03, 0.08), A('reach', 'radius', 'mul', 0.03, 0.07),
  A('keen', 'crit', 'add', 0.01, 0.03), A('pierce', 'pierce', 'add', 0.4, 0.9), A('volley', 'arrows', 'add', 0.3, 0.7),
  A('greed', 'starMult', 'mul', 0.03, 0.08), A('kinship', 'kin', 'mul', 0.04, 0.1), A('packbond', 'wolf', 'mul', 0.05, 0.12),
  A('talons', 'hawkDmg', 'mul', 0.06, 0.14), A('roots', 'treantDmg', 'mul', 0.06, 0.14), A('blades', 'knifeDmg', 'mul', 0.05, 0.12),
  A('ballistae', 'ballista', 'mul', 0.05, 0.12), A('timber', 'barMax', 'mul', 0.04, 0.1), A('sap', 'barRegen', 'mul', 0.05, 0.12),
  A('thorns', 'spikes', 'mul', 0.05, 0.12), A('banner', 'vanDmg', 'mul', 0.05, 0.12), A('mail', 'vanHp', 'mul', 0.05, 0.12),
  A('mending', 'vanMend', 'mul', 0.05, 0.12), A('find', 'itemFind', 'add', 0.03, 0.08), A('luck', 'luck', 'add', 0.02, 0.05),
  A('gleam', 'glimmerMult', 'mul', 0.05, 0.12), A('bossbane', 'bossDmg', 'mul', 0.06, 0.15), A('elitebane', 'eliteDmg', 'mul', 0.05, 0.12),
  A('emberhead', 'fireDmg', 'mul', 0.08, 0.18, 'fire'), A('kindling', 'burnDur', 'mul', 0.08, 0.18, 'fire'),
  A('thunderhead', 'stormDmg', 'mul', 0.08, 0.18, 'storm'), A('chain', 'stormChain', 'add', 0.4, 0.9, 'storm'),
  A('moonhead', 'homingDmg', 'mul', 0.08, 0.18, 'moon'), A('paleglow', 'critDmg', 'mul', 0.08, 0.18, 'moon'),
];
/** Features an affix scales (TB-114): it rolls only while the player owns that feature. Arrow-typed affixes need their arrow; affixes not listed always roll. */
export type Feature = 'companion' | 'wolf' | 'hawk' | 'treant' | 'knives' | 'ballista' | 'spikes' | 'vanguard' | 'elites' | 'regen' | 'mend' | ArrowType;
export const AFFIX_NEEDS: Readonly<Record<string, Feature>> = {
  kinship: 'companion', packbond: 'wolf', talons: 'hawk', roots: 'treant', blades: 'knives', ballistae: 'ballista',
  thorns: 'spikes', banner: 'vanguard', mail: 'vanguard', mending: 'mend', sap: 'regen', elitebane: 'elites',
};

/** An item base: id (from its name), slot and display name. */
export interface BaseDef { id: string; slot: Slot; name: string }
const B = (slot: Slot, ...names: string[]): BaseDef[] => names.map((name) => ({ id: name.toLowerCase().replace(/[^a-z]+/g, '-'), slot, name }));
export const BASES: readonly BaseDef[] = [
  ...B('bow', 'Ashwood Bow', 'Yew Longbow', 'Hornbow', 'Ironbark Recurve'),
  ...B('quiver', 'Hide Quiver', 'Birch Quiver', 'Woven Quiver', 'Gilded Quiver'),
  ...B('bracer', 'Leather Bracer', 'Bark Bracer', 'Scaled Bracer', 'Silver Bracer'),
  ...B('cloak', 'Moss Cloak', 'Wool Cloak', 'Feather Cloak', 'Dusk Cloak'),
  ...B('boots', 'Soft Boots', 'Root Boots', 'Ranger Boots', 'Windstep Boots'),
  ...B('charm', 'Acorn Charm', 'Bone Charm', 'Amber Charm', 'Star Charm'),
  ...B('dagger', 'Bone Knife', 'Flint Dagger', 'Bronze Dirk', 'Silver Stiletto'),
];

/** One gear line on a Stats field: a multiplier fraction (`mul`) or a flat amount (`add`). */
export interface StatLine { stat: string; op: 'mul' | 'add'; value: number }
/** Set bonuses at 2, 4 and 6 pieces worn. */
/** `path` (TB-193a): a path set drops only while that path is the run's chosen path. */
export interface SetDef { id: string; name: string; bonus: Record<2 | 4 | 6, StatLine[]>; path?: PathId }
/** Set effect numbers (TB-099, BALANCE ## Proposed P-099). Field distances are in field px (~20 px per metre). */
/** Chance a legendary drop rolls as a set piece (TB-219; was inline in lootRoll). */
export const SET_CHANCE = 0.5;
export const SET_FX = {
  knifeRate: 0.25, bleedAmp: 0.3, bleedSecs: 3, fanEvery: 3, fanKnives: 5, fanRad: 0.18,
  burn: 0.3, burnSpread: 2, spreadReach: 90, cinderSecs: 4, slow: 0.25,
  chain: 1, chainReach: 0.5, rebound: 3, stormRate: 0.3,
  ballRate: 0.25, boltFirst: 0.5, boltShove: 30, pinSecs: 2, pinMult: 2,
  moonRate: 0.25, moonCritMult: 1.5, wellSecs: 3, wellHeal: 0.02,
  petDmg: 0.2, petHaste: 0.25, nearWall: 220, extraWolves: 1, rootSecs: 1.5,
  barMax: 0.15, barRegen: 0.005, freeRallyBelow: 0.25,
  /** Most Cinderground patches and Moonwells alive at once. */
  zoneCap: 48,
} as const;

const F = SET_FX;
const on = (stat: string, value = 1): StatLine => ({ stat, op: 'add', value });
const mul = (stat: string, value: number): StatLine => ({ stat, op: 'mul', value });
/** Each line names the Stats field it changes; systems read those fields, never set ids. */
export const SETS: readonly SetDef[] = [
  { id: 'nightknife', name: 'Nightknife', bonus: { 2: [mul('knifeRate', F.knifeRate)], 4: [on('bleedAmp', F.bleedAmp)], 6: [on('knifeFan')] } },
  { id: 'emberwright', name: 'Emberwright', bonus: { 2: [mul('burn', F.burn)], 4: [on('burnSpread', F.burnSpread)], 6: [on('cinder')] } },
  { id: 'stormcaller', name: 'Stormcaller', bonus: { 2: [on('chain', F.chain)], 4: [mul('chainJump', F.chainReach)], 6: [on('rebound', F.rebound), mul('stormRate', F.stormRate)] } },
  { id: 'siegebreaker', name: 'Siegebreaker', bonus: { 2: [mul('ballRate', F.ballRate)], 4: [on('boltShove')], 6: [on('boltPin')] } },
  { id: 'moonveil', name: 'Moonveil', bonus: { 2: [mul('moonRate', F.moonRate)], 4: [on('moonCrit')], 6: [on('moonwell')] } },
  { id: 'packlord', name: 'Packlord', bonus: { 2: [mul('petDmg', F.petDmg)], 4: [on('petHaste', F.petHaste)], 6: [on('extraWolves', F.extraWolves), on('treantRoot')] } },
  { id: 'rootwarden', name: 'Rootwarden', bonus: { 2: [mul('barMax', F.barMax)], 4: [on('barRegen', F.barRegen)], 6: [on('freeRally')] } },
  // Path sets (TB-193a, BALANCE P-193 placeholders)
  { id: 'serpents-coil', name: "Serpent's Coil", path: 'serpent', bonus: { 2: [on('crit', PATH_FX.setCrit)], 4: [on('venom', PATH_FX.setVenom)], 6: [on('venomBurst')] } },
  { id: 'foxfire-pack', name: 'Foxfire Pack', path: 'fox', bonus: { 2: [mul('vanDmg', PATH_FX.setFoxDmg), mul('petDmg', PATH_FX.setFoxDmg)], 4: [mul('vanRespawn', -PATH_FX.setReturn)], 6: [on('packBuff', PATH_FX.packBuff)] } },
  { id: 'magpies-hoard', name: "Magpie's Hoard", path: 'magpie', bonus: { 2: [mul('starMult', PATH_FX.setStar)], 4: [on('shardP', PATH_FX.shardP)], 6: [on('hoardEvery', PATH_FX.hoardEvery)] } },
];
/** Sets and mythics that may drop on a run with this path: every unpathed one, plus the path's own (TB-193a). */
export const forPath = <T extends { path?: PathId }>(xs: readonly T[], path: PathId | null | undefined): readonly T[] =>
  xs.some((x) => x.path && x.path !== path) ? xs.filter((x) => !x.path || x.path === path) : xs;

/** Mythics: one power and one cost each (powers wired in TB-100). */
/** A mythic's power switches on a Stats field through `lines`, as set bonuses do (TB-100); its numbers live in MYTHIC_FX. */
export interface MythicDef { id: string; name: string; slot: Slot; lines: StatLine[]; path?: PathId }
export const MYTHICS: readonly MythicDef[] = [
  { id: 'last-knife', name: 'The Last Knife', slot: 'dagger', lines: [on('knifeReturn')] },
  { id: 'heart-of-kiln', name: 'Heart of the Kiln', slot: 'quiver', lines: [on('burnRamp')] },
  { id: 'thunders-memory', name: "Thunder's Memory", slot: 'bracer', lines: [on('stormStore')] },
  { id: 'oakspine', name: 'Oakspine', slot: 'bow', lines: [on('stakes')] },
  { id: 'pale-moon', name: 'Sliver of the Pale Moon', slot: 'charm', lines: [on('fullMoon')] },
  { id: 'first-wolf', name: 'The First Wolf', slot: 'boots', lines: [on('petReturn')] },
  { id: 'heartwood-splinter', name: 'Heartwood Splinter', slot: 'charm', lines: [on('wallSplinter')] },
  { id: 'starfall-cloak', name: 'Starfall Cloak', slot: 'cloak', lines: [on('starCloak'), on('itemFind', 0.15)] },
  // Path mythics (TB-193a): numbers in PATH_FX (BALANCE P-193)
  { id: 'serpent-fang', name: 'Fang of the Coiled Serpent', slot: 'bow', path: 'serpent', lines: [on('fang')] },
  { id: 'foxfire-tail', name: 'Foxfire Tail', slot: 'charm', path: 'fox', lines: [on('foxfire')] },
  { id: 'magpies-talon', name: "The Magpie's Talon", slot: 'quiver', path: 'magpie', lines: [on('talon')] },
];

/** Mythic power numbers (TB-100). Since TB-128 each one widens the elf's circle or quickens her draw (BALANCE P-128). */
export const MYTHIC_FX = {
  knifeDraw: 0.25,
  kilnReach: 2,
  thunderDrawSecs: 15, thunderDraw: 0.4,
  oakRadius: 1.5, oakRootSecs: 0.5,
  moonDraw: 0.5, moonCost: 0.02, moonCostFloor: 0.1,
  wolfEvery: 3, wolfDraw: 0.5, wolfMax: 4,
  splinterDraw: 4, splinterFloor: 0.5,
  starfallChance: 0.5, starfallMult: 5, starfallRadius: 1.5,
} as const;
