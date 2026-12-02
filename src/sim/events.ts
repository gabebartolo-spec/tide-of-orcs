/** Sim → render/audio events. Sim pushes; observers drain once per frame. */
import { EVENT_CAP } from '../data/balance';

/** What struck an orc's killing blow (TB-249): achievements count kills by source. Chained deaths (shatter, venom burst) are `other`. */
export type KillSrc = 'lob' | 'star' | 'arrow' | 'bounce' | 'knife' | 'bolt' | 'storm' | 'burn' | 'venom' | 'wolf' | 'hawk' | 'treant' | 'vanguard' | 'thorns' | 'other';
/** Everything the sim reports to render, audio, UI and achievements in a step, keyed by `t`. */
export type SimEvent =
  /** `champ`: it marched in a boss wave; `beats`: a war drummer's drum beats before it fell (0 for other kinds). */
  | { t: 'kill'; x: number; y: number; loot: number; kind: string; by: KillSrc; champ: boolean; beats: number }
  /** An item dropped (TB-094); `kept` is false when the loot filter salvaged it on the spot. */
  | { t: 'loot'; x: number; y: number; uid: string; rarity: string; kept: boolean }
  /** `src` says what struck (lob, arrow, knife, bolt) so render can pick the impact. */
  | { t: 'hit'; x: number; y: number; crit: boolean; src: string }
  /** An orc's swing lands on the wall or a vanguard; (tx, ty) is where. Render-only (TB-088). */
  | { t: 'orcSwing'; kind: string; x: number; y: number; tx: number; ty: number; r: number }
  /** A vanguard's swing connects; (tx, ty) is the first orc struck. Render-only (TB-088). */
  | { t: 'vanStrike'; type: string; x: number; y: number; tx: number; ty: number }
  /** An orc struck by a melee source with no projectile (vanguard, wolf, hawk, treant, storm). Render-only (TB-088). */
  | { t: 'bleed'; x: number; y: number; r: number }
  | { t: 'impact'; x: number; y: number; r: number }
  /** Set bonuses (TB-099): burn passed from a dying orc to (tx, ty); a bolt pinned an orc; Rootwarden's free rally opened. */
  | { t: 'burnSpread'; x: number; y: number; tx: number; ty: number }
  | { t: 'pinned'; x: number; y: number }
  | { t: 'freeRally'; secs: number }
  /** Mythics (TB-100): Thunder's Memory's stored bolt hit the whole wave; a Starfall struck; a stake was driven; the wall stood again. */
  | { t: 'thunder' }
  | { t: 'starCloak'; x: number; y: number }
  /** The elf looses a lob (`ignite` too when Fire Arrows is owned), or a throwing knife leaves the hand (audio only). */
  | { t: 'loose' }
  | { t: 'ignite' }
  | { t: 'knife' }
  | { t: 'wave'; wave: number }
  | { t: 'bossReady' }
  | { t: 'bossStart' }
  /** `secs`: seconds the boss wave ran. */
  | { t: 'bossEnd'; cleared: boolean; loot: number; hw: number; secs: number }
  | { t: 'tierUnlocked'; tier: number }
  | { t: 'storm'; pts: [number, number][] }
  /** Arrow enchantments (TB-089). `fireStrike`: a lob landed with Fire Arrows. `bounceHit`: a Rebound bolt struck. `shock`: lightning from (x, y) to each of pts. `stun`, `chill`: a strike stunned or chilled orcs. `shatter`: a chilled orc died and burst. `starfall`: the rain began. */
  | { t: 'fireStrike'; x: number; y: number; r: number }
  | { t: 'bounceHit'; x: number; y: number }
  | { t: 'shock'; x: number; y: number; pts: [number, number][] }
  | { t: 'stun'; x: number; y: number; r: number }
  | { t: 'chill'; x: number; y: number; r: number }
  | { t: 'shatter'; x: number; y: number; r: number }
  | { t: 'starfall' }
  /** Orc shaman (TB-127): a fireball leaves the staff at (x, y) for (tx, ty); it lands with strike radius r. Since TB-087 it
   *  carries damage (`shaman.ts::fireballLands`); the comment's old "render and audio only" no longer holds (F-021). */
  | { t: 'fireballCast'; x: number; y: number; tx: number; ty: number }
  | { t: 'fireballStrike'; x: number; y: number; r: number }
  /** A wolf rider leapt a vanguard (TB-087). */
  | { t: 'riderLeap'; x: number; y: number }
  | { t: 'drumBeat'; x: number; y: number }
  | { t: 'hawkDive'; x: number; y: number }
  | { t: 'treantStamp'; x: number; y: number }
  | { t: 'bite'; x: number; y: number }
  | { t: 'barricadeHit'; y: number; amount: number; frac: number }
  | { t: 'barricadeRegrow' }
  | { t: 'barricadeFell'; wave: number; kills: number; runTime: number; heartwood: number; chosen?: boolean }
  | { t: 'vanguardRallied'; type: string; x: number; y: number }
  | { t: 'vanguardHit'; x: number; y: number }
  | { t: 'vanguardFell'; type: string; x: number; y: number }
  | { t: 'bought'; id: string; firstRank: boolean }
  | { t: 'hwBought'; id: string }
  | { t: 'matDrop'; mat: string; x: number; y: number }
  | { t: 'buildingUpgraded'; id: string; level: number }
  | { t: 'replant'; heartwood: number; forced: boolean }
  /** Satchel and Replant intents (TB-249), for achievements: gear worn or taken off, an item salvaged by hand, an affix rerolled, a path picked. */
  | { t: 'equip' }
  | { t: 'salvage' }
  | { t: 'reroll' }
  | { t: 'pathChosen'; path: string | null }
  /** An achievement earned (TB-249): GameController pushes it after the sim's checks; the UI toasts it. */
  | { t: 'achievement'; id: string }
  /** Wipe or import swapped the whole game (TB-216b): field and audio drop the old game's transient state. */
  | { t: 'gameReset' };

/** Events only render and audio read (no achievement, panel or save logic): the first to go when a frame's buffer is full (TB-271). */
const FX_ONLY: ReadonlySet<SimEvent['t']> = new Set<SimEvent['t']>(['hit', 'orcSwing', 'vanStrike', 'bleed', 'bounceHit', 'fireStrike', 'chill', 'stun',
  'pinned', 'burnSpread', 'vanguardHit', 'fireballCast', 'fireballStrike', 'bite', 'hawkDive', 'drumBeat', 'riderLeap', 'starCloak', 'ignite', 'knife']);

/** The per-frame event buffer. `push` keeps every event up to `EVENT_CAP.fxCap`; past that only non-FX events, up to
 *  `EVENT_CAP.hardCap`; beyond that events are dropped silently (TB-271). `drain` returns the buffer and starts a new one. */
export class EventBus {
  private buf: SimEvent[] = [];
  /** Queue `e`, subject to the caps above. */
  push(e: SimEvent): void {
    const n = this.buf.length;
    if (n < EVENT_CAP.fxCap || (n < EVENT_CAP.hardCap && !FX_ONLY.has(e.t))) this.buf.push(e);
  }
  /** The step's events; the bus starts empty again. */
  drain(): SimEvent[] { const out = this.buf; this.buf = []; return out; }
}
