/** Colour tokens. Mirrors docs/ART-STYLE.md. Render code uses these, never hex literals. */
export const P = {
  /** Canvas default shadowColor, restored by hand after a glow (TB-183). */
  noShadow: 'rgba(0, 0, 0, 0)',
  ink: '#161d15', ink2: '#1f281d', ink3: '#2a3527', line: '#3b4a37',
  cream: '#efe6d2', creamDim: '#b9b09c', text: '#ecdcb4', textDim: '#d2bd92',
  plain: '#7c9676', plainPatch: '#86a07e', plainLush: '#728d6c', plainWorn: '#8e9a72', plainBare: '#a09c80',
  plainSun: '#8eab7b',
  // meadow flowers (TB-166): petals and hearts
  daisy: '#f6f2e4', violet: '#9b7fd0', buttercup: '#f2c64c', blossom: '#e9a0bb', flowerHeart: '#e8b84a', flowerHeartPale: '#f6e7a8',
  // ambience (TB-166): fairy motes
  /** TB-278: the night multiply for sprites (day colour times this at full night), matched to the night target. */
  nightSprite: '#99ccf2',
  mote: '#d6efff', moteGlow: 'rgba(150,205,255,.28)',
  tuft: '#5e7858', tuftLight: '#a3b993', rock: '#8f9597', rockLight: '#b7bbb6',
  timber: '#8a6a46', timberDark: '#7a5c3c', timberSplinter: '#4e3a28', timberBand: '#5a4634', sand: '#c9b78a',
  amber: '#e2a85b', rose: '#c76f6f', lilac: '#cdbdea',
  orc: '#7f8f52', brute: '#6c7a44', elite: '#4f5a3a', boss: '#9a7a46', tusk: '#39412a',
  elfCloak: '#5f6f8a', archerCloak: '#8b9a7d', wolf: '#9aa3ad', bark: '#5a4634', knife: '#d9d4c3',
  treantTrunk: '#4e5e3f', treantLeaf: '#5f7d53', treantLeaf2: '#6f8f60', sage: '#8fa98a', grove: '#9fc48f',
  lamp: 'rgba(226,168,91,.2)', lampClear: 'rgba(226,168,91,0)',
  frost: '#bfe3ee', frostGlow: 'rgba(191,227,238,.45)', spark: '#f4eaa6', arcane: '#9b6bd6', arcaneCore: '#ece8ff',
  wallDust: '#cdbf9f',
  // flying wall chunks, sampled from each wall's render (TB-239)
  wallPalisade: '#6c4a33', wallPalisadeDark: '#553826', wallBattle: '#5e4333', wallBattleDark: '#4a3427', wallStone: '#6e614b', wallStoneDark: '#584e3c', wallHeart: '#50251f', wallHeartDark: '#401c17',
  fire: '#f2763a', fireTint: 'rgba(242,118,58,.5)', firePatch: 'rgba(242,118,58,.28)', frostTint: 'rgba(150,215,240,.6)', frostPatch: 'rgba(191,227,238,.35)',
  sparkGlow: 'rgba(244,234,166,.65)', arcaneGlow: 'rgba(155,107,214,.45)', starGold: '#ffd36b',
  /** Shaman fireball (TB-127): ember body, pale core, halo. */
  ember: '#ffb061', fireCore: '#fff1c8', fireGlow: 'rgba(242,118,58,.55)',
  spear: '#8fb7c9', blade: '#cdbdea',
  bloodOrc: '#7a4a2c', bloodElf: '#6e3a44',
  aimLine: 'rgba(239,230,210,.25)',
  aimFill: 'rgba(239,230,210,.08)',
  wallBar: '#c9a06a', nodeOwned: '#2b3448', nodeLabelLocked: '#a8997a',
  // arcane tree (TB-163): bark, its lit edge, the glow round grown wood
  treeWood: '#5c4630', treeWoodLit: '#9a7650', treeGlow: 'rgba(205,189,234,.22)',
  // skill-tree light (TB-190b): white-hot core and pulse heads, the still line of a locked link, the clear end of a glow gradient
  lightHot: '#fff8ec', linkDim: 'rgba(205,189,234,.26)', glowClear: 'rgba(0,0,0,0)',
  wallShade: 'rgba(18,24,16,.3)', burnGlow: 'rgba(226,168,91,.5)',
  // set-bonus ground (TB-099): Cinderground and Moonwells
  cinder: 'rgba(226,168,91,.22)', cinderEdge: 'rgba(199,111,111,.45)', moonwell: 'rgba(205,189,234,.2)', moonwellEdge: 'rgba(205,189,234,.6)',
  // mythic powers (TB-100): Oakspine's stake, Starfall's beam
  stake: '#8a6a45', starfall: 'rgba(205,189,234,.85)',
  // sky over the treeline (TB-232): zenith, low sky, the warm haze at the horizon (also the far-row haze), the wood's shade between the back trunks, soft clouds
  skyTop: '#9fbcc9', skyLow: '#c9d8cf', skyHaze: '#e3e2c8', woodDeep: '#2f4838',
  cloud: 'rgba(246,242,228,.9)', cloudShade: 'rgba(196,206,200,.55)', cloudClear: 'rgba(246,242,228,0)',
  shadow: 'rgba(18,24,16,.25)', dim: 'rgba(22,29,21,.6)', dim45: 'rgba(22,29,21,.45)',
} as const;

/** Skill-tree light per branch (TB-190b): the saturated glow colour of owned links, their bloom, motes and light pools. */
export const BRANCH_LIGHT: Readonly<Record<'Bow' | 'Companions' | 'Armoury' | 'Grove' | 'Barricade' | 'Vanguard' | 'Spoils', string>> = {
  Bow: '#b98cff', Companions: '#ffb35a', Armoury: '#ff6f5e', Grove: '#8ff07a', Barricade: '#ffc46e', Vanguard: '#6fd2ff', Spoils: '#ffe98a',
};

/** Specialisation paths (TB-193c). colour: node rings, labels, card rims; light: the neon of owned links and the chosen card's glow;
 *  deep: the sigil's shaded body; pale: its lit marks. Mirrored in style.css as --path-<id> and --path-<id>-light. */
export const PATH_TINT: Readonly<Record<'serpent' | 'fox' | 'magpie', { colour: string; light: string; deep: string; pale: string }>> = {
  serpent: { colour: '#86c79a', light: '#5dffa8', deep: '#2f5a3e', pale: '#d8f5c8' },
  fox: { colour: '#e39a5c', light: '#ff8a3d', deep: '#7a3f1e', pale: '#fbe3c4' },
  magpie: { colour: '#a8bde0', light: '#7fb4ff', deep: '#28324a', pale: '#f2f4fa' },
};

/** Sky through the day (TB-261): the open sky, clouds and far haze at midday, golden hour and deepest dusk, keyed by `dusk()` 0 / `SKY.gold` / 1.
 *  Only the sky strip, the clouds and the existing aerial haze take these; the plain gets no wash (TB-174). Day is the TB-232 sky. */
export const SKY_TONE = {
  day: { top: '#9fbcc9', low: '#c9d8cf', haze: '#e3e2c8', cloud: '#f6f2e4', shade: '#c4cec8' },
  gold: { top: '#9fb3c4', low: '#e8cfa4', haze: '#ecd3a2', cloud: '#f7e3bf', shade: '#cdb7a2' },
  dusk: { top: '#56628a', low: '#d39c86', haze: '#dcae8c', cloud: '#eebfa4', shade: '#7f7896' },
} as const;
/** One set of sky colours (the keys of SKY_TONE.day), as `#rrggbb` strings. */
export type SkyTone = { -readonly [K in keyof typeof SKY_TONE.day]: string };

/** Two `#rrggbb` tokens mixed `t` (0 = a, 1 = b), as `#rrggbb`. */
export function mixHex(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1, 7), 16), y = parseInt(b.slice(1, 7), 16), k = Math.min(1, Math.max(0, t));
  const c = (s: number): number => Math.round(((x >> s) & 255) * (1 - k) + ((y >> s) & 255) * k);
  return '#' + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0');
}

/** A `#rrggbb` palette token at alpha `a`, as an rgba() string (for gradients whose stops fade one token). */
export function withAlpha(token: string, a: number): string {
  const n = parseInt(token.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.round(Math.min(1, Math.max(0, a)) * 1000) / 1000})`;
}
