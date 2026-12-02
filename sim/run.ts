/**
 * Headless balance runner. `npm run balance -- --minutes 30 --policy greedy [--loot greedy|hoarder] [--hw hw_find:2,hw_fortune:1] [--bare] [--seed 1] [--quiet]`
 * Loot targets (TB-108, BALANCE.md §Loot): first drop minute, first of each rarity (run, minute, bosses), first 6-piece set, gear and mythic power ratios.
 * --bare never wears gear (the baseline for waves gained); --hw starts with those Heartwood ranks.
 * --tune 'BOSS_WAVE.every=50,RARITY.weights.legendary.1=5' overrides data constants for a sweep (never written back).
 * The loot policy also chases sets: once four or more slots of one set are owned, it wears them.
 * --mythic last-knife wears that mythic from the start (affixes rolled at the ilvl cap) and reports waves with its power off (TB-128).
 * --reroll spends Glimmer each minute rerolling the lowest affix on worn items while affordable (TB-128).
 * --hwbuy spends Heartwood after each fall on the cheapest affordable node (TB-146). The milestones line reports the first
 * Heartwood purchase (affordable, and bought when --hwbuy) and the first boss reached and cleared: run, run minute, play minute.
 * Boss tiers (TB-148): Replant marches at the highest tier unlocked after a run that cleared a boss, else one tier lower
 * (--tiertop: always the highest); tune TIERS.max/hp/loot/hw to turn them on. The tiers line
 * reports when each tier unlocked, and each fall shows its tier (wave@minutes/tier).
 * --cost draw=12,crit=60 sets those run-tree nodes' base price for a sweep (TB-151).
 * Plays the pure sim with a scripted buy/rally policy and prints a per-minute markdown table.
 * --load file.json starts as that saved player, fallen, replanting at its highest tier (TB-184).
 * --save file.json writes the player as they first reached their best wave, for `npm run arena -- --load file.json`.
 * Writes sim/out/<policy>-<date>.md unless --quiet.
 */
import { ORC_TYPES, ORC_FX, FIREBALL, FOE_FX } from '../src/data/orcs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SimState, createState } from '../src/sim/state';
import { EventBus } from '../src/sim/events';
import { step } from '../src/sim/step';

import { buy, canBuy, costOf } from '../src/sim/tree';
import { canReplant, choosePath, replant } from '../src/sim/prestige';
import { upgradeBuilding } from '../src/sim/camp';
import { BUILDINGS, BuildingId } from '../src/data/camp';
import { PATH_FX, PATH_IDS, PathId } from '../src/data/paths';
import { NODES, NodeId } from '../src/data/skillTree';
import { ARROWS, BARRICADE, CHECKPOINT, COST_WAVE, HP_RAMP, LOB, NODE_FX, PLAYER, SHOT_FX, SOURCES, STACKING, STEP, UNIT_FX, VANGUARD, waveHP } from '../src/data/balance';
import { BOSS_WAVE, TIERS } from '../src/data/bosses';
import { AFFIX, DROP, MYTHIC_FX, MYTHICS, RARITY } from '../src/data/lootTables';
import { SLOTS } from '../src/data/loot';
import { barFrac } from '../src/sim/barricade';
import { EquipPolicy, equippedItems, itemScore, reroll, rerollCost } from '../src/sim/loot';
import { ownedAffixes, rollAffixes } from '../src/sim/lootRoll';
import { summonBoss } from '../src/sim/boss';
import { setCounts } from '../src/sim/gear';
import { recompute } from '../src/sim/state';
import { HW_NODES, HwId } from '../src/data/heartwood';
import { buyHw, canBuyHw, hwCost, hwSpendable } from '../src/sim/heartwood';

import { applyTune, pickChoice } from './cli';

const POLICIES = ['greedy', 'wall', 'dps', 'nobuy'] as const; type Policy = typeof POLICIES[number];
const EQUIP_POLICIES: readonly EquipPolicy[] = ['player', 'greedy', 'hoarder'];
const args = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] ?? d : d; };
const minutes = Number(arg('minutes', '30')), policy: Policy = pickChoice('policy', arg('policy', 'greedy'), POLICIES), seed = Number(arg('seed', '1')), quiet = args.includes('--quiet');
/** Loot (TB-093/094): the sim rolls drops on its own RNG; the runner picks the equip policy. */
const lootPolicy = pickChoice('loot', arg('loot', 'greedy'), EQUIP_POLICIES); let drops = 0;

/** --load file.json (TB-184): start as a player saved with --save (tree, tier, Heartwood, gear), fallen, so the first act is a Replant. */
const loaded = arg('load', '') ? JSON.parse(readFileSync(arg('load', ''), 'utf-8')) as { tier: number; levels: SimState['run']['levels']; meta: SimState['meta'] } : null;
const s = createState(seed, undefined, loaded ? loaded.meta : undefined); const ev = new EventBus(); s.lootPolicy = lootPolicy;
const bare = args.includes('--bare');
/** Build levers (TB-246). --path serpent|fox|magpie picks that path at every Replant; --focus Bow,Grove halves those branches' prices in the shop
 *  (the buy order leans to them); --camp all|forge,bowyer upgrades those buildings in that order whenever affordable; --hwfocus hw_find,hw_boss buys
 *  those Heartwood nodes first (then the cheapest); --set nightknife wears that set's pieces as soon as any drop. */
const pathArg = pickChoice('path', arg('path', 'none'), ['none', ...PATH_IDS] as const);
const focusBranches = arg('focus', '').split(',').filter(Boolean);
const campOrder: BuildingId[] = arg('camp', '') === 'all' ? BUILDINGS.map((b) => b.id) : arg('camp', '').split(',').filter(Boolean).map((id) => { if (!BUILDINGS.some((b) => b.id === id)) throw new Error(`unknown building ${id}`); return id as BuildingId; });
const hwFocus = arg('hwfocus', '').split(',').filter(Boolean);
const setArg = arg('set', '');
const human = Math.max(1, Number(arg('human', '1')) || 1); // TB-247: slow-player factor (1 = script)
const TUNE: Record<string, unknown> = { ARROWS, SOURCES, VANGUARD, BOSS_WAVE, TIERS, RARITY, DROP, AFFIX, MYTHIC_FX, PLAYER, LOB, BARRICADE, NODE_FX, COST_WAVE, STACKING, SHOT_FX, UNIT_FX, CHECKPOINT, ORC_TYPES, ORC_FX, FIREBALL, HP_RAMP, FOE_FX, PATH_FX };
applyTune(TUNE, arg('tune', ''));
/** --rankmult 2 [--ranknodes sharp,bond]: sweep for pacing the tree to the waves (TB-277): those nodes' max ranks × k (never written back). */
const rankMult = Number(arg('rankmult', '1'));
if (rankMult !== 1) for (const id of arg('ranknodes', 'sharp,fangs,bond,knifedmg,bolt,timber,shield,drill,rebdmg,moondmg,stardmg,kindle').split(',')) { const nd = NODES.find((x) => x.id === id); if (nd) (nd as { max: number }).max = Math.round(nd.max * rankMult); }
for (const kv of arg('cost', '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (NODES.find((x) => x.id === k) as { base: number }).base = Number(v); }
for (const kv of arg('hw', '').split(',').filter(Boolean)) { const [k, v] = kv.split(':'); s.meta.hwLevels[k as HwId] = Number(v); }
/** --mythic: a forced mythic, kept worn and locked so the equip policy never swaps it out. */
const forced = MYTHICS.find((m) => m.id === arg('mythic', '')), doReroll = args.includes('--reroll');
let rerolls = 0, glimmerSpent = 0, clearedRunInit = false;
if (forced) {
  const l = s.meta.loot, uid = `i${l.nextUid++}`;
  l.items.push({ uid, base: 'forced', slot: forced.slot, rarity: 'mythic', ilvl: DROP.ilvlCap, mythic: forced.id, locked: true, affixes: rollAffixes(s.lootRng, RARITY.affixes.mythic, DROP.ilvlCap) });
  l.equipped[forced.slot] = uid;
}
/** --mythic: put the forced mythic back on if something replaced it. */
const keepForced = () => { if (forced) { const it = s.meta.loot.items.find((x) => x.mythic === forced.id && x.base === 'forced')!; if (s.meta.loot.equipped[it.slot] !== it.uid) { s.meta.loot.equipped[it.slot] = it.uid; recompute(s); } } };
/** --reroll: lowest affix on the cheapest worn item first, while Glimmer lasts. Results are kept even when worse, as in play. */
function rerollWorn(): void {
  const l = s.meta.loot; let changed = false;
  for (;;) {
    const it = equippedItems(l).filter((x) => x.affixes.length).sort((a, b) => rerollCost(a, s.stats.rerollMult) - rerollCost(b, s.stats.rerollMult))[0];
    if (!it) break;
    const cost = rerollCost(it, s.stats.rerollMult), i = it.affixes.reduce((m, x, k, a) => (x.value < a[m]!.value ? k : m), 0);
    if (!reroll(l, it.uid, i, s.lootRng, s.stats.rerollMult, ownedAffixes(s.stats))) break;
    rerolls++; glimmerSpent += cost; changed = true;
  }
  if (changed) recompute(s);
}
if (loaded) { s.run.levels = loaded.levels; s.run.tier = loaded.tier; s.run.fallen = true; clearedRunInit = true; }
recompute(s);
/** Player model (TB-164): aim at the orc nearest the wall, led by its walk over the lob's flight, as the director plays.
 *  The old densest-crowd aim shot the spawn edge and landed behind moving orcs: the wall took hits from wave 1
 *  where the director's first hit is wave 3. */
function frontAim(st: SimState): { x: number; y: number } | null {
  let b: { x: number; y: number; spd: number } | null = null;
  st.orcs.forEach((o) => { if (!o.dead && (!b || o.x < b.x)) b = o; });
  const f = b as { x: number; y: number; spd: number } | null;
  return f ? { x: f.x - f.spd * LOB.flight, y: f.y } : null;
}
/** Loot milestones: rarity → "run r, min m, boss b"; the first 6-piece set; bosses fought. */
const firsts: Record<string, string> = {}; let bosses = 0, firstDrop = '-', firstSix = '-';
const at = (i: number) => (i * STEP / 60).toFixed(1);
const snap = () => ({ run: structuredClone(s.run), meta: structuredClone(s.meta), tick: s.tick });
let runStart = snap();
/** Wave the current run falls at with the worn gear changed by `strip`, played on from a copy with no more buys (bosses skipped).
 *  Starlight over a window was useless here: kills are capped by spawns, so gear barely moved it. */
function gearTrial(strip: (l: SimState['meta']['loot']) => void): number {
  // replay the last run from its start (TB-128): the end-of-sim state is often a half-broken wall that falls whatever the gear
  const meta = structuredClone(runStart.meta); meta.loot = structuredClone(s.meta.loot); strip(meta.loot);
  const t = createState(seed * 7919 + runStart.tick, structuredClone(runStart.run), meta), bus = new EventBus();
  const n = Math.round(7200 / STEP);
  for (let i = 0; i < n && !t.run.fallen; i++) { step(t, STEP, { aim: frontAim(t) }, bus); bus.drain(); }
  return t.run.wave;
}
/** Sim-only set chase: wear the best owned piece in each slot of the set with the most owned slots, once that is four or more. */
function chaseSet(): void {
  const l = s.meta.loot, by: Record<string, Record<string, string>> = {};
  for (const it of l.items) if (it.set) { const m = (by[it.set] ??= {}), cur = l.items.find((x) => x.uid === m[it.slot]); if (!cur || itemScore(it) > itemScore(cur)) m[it.slot] = it.uid; }
  const best = setArg ? by[setArg] : Object.values(by).sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0];
  if (!best || (!setArg && Object.keys(best).length < 4)) return;
  let changed = false;
  for (const slot of SLOTS) if (best[slot] && l.equipped[slot] !== best[slot]) { l.equipped[slot] = best[slot]; changed = true; }
  if (changed) recompute(s);
}
const rows: string[] = []; let falls = 0, fallWave = '-', lastKills = 0;
const fallWaves: number[] = [], fallMins: number[] = [], fallTiers: number[] = [], tierAt: string[] = [];
const tierTop = args.includes('--tiertop');
let clearedRun = clearedRunInit;

/**
 * dps policy (TB-040): starlight earned over a lookahead with this node bought, minus without, per starlight spent.
 * Each trial replants a copy of the fallen run and meta (the next run), with greedy rallying and no other buys.
 */
const DPS = { lookahead: 120, candidates: 6 } as const;
/** Starlight earned over DPS.lookahead seconds of the next run on a copy of the state, after buying `buyId` (or nothing) and replanting. */
function trial(buyId: NodeId | null): number {
  const t = createState(seed * 7919 + s.tick, structuredClone(s.run), structuredClone(s.meta)), bus = new EventBus();
  if (buyId) buy(t, bus, buyId);
  replant(t, bus); // the tree is bought between runs (TB-136), so the trial plays the next run
  const e0 = t.run.earned, n = Math.round(DPS.lookahead / STEP);
  for (let i = 0; i < n && !t.run.fallen; i++) { step(t, STEP, { aim: frontAim(t) }, bus); bus.drain(); }
  return t.run.earned - e0;
}
/** The dps policy's pick: among the DPS.candidates cheapest buyable nodes, the best starlight gain per cost over `trial`, else the cheapest. */
function dpsChoose(): NodeId | null {
  const opts = NODES.filter((n) => canBuy(s, n)).sort((a, b) => costOf(s, a) - costOf(s, b)).slice(0, DPS.candidates);
  if (!opts.length) return null;
  const base = trial(null);
  let best: NodeId | null = null, bestV = 0;
  for (const n of opts) { const v = (trial(n.id) - base) / Math.max(1, costOf(s, n)); if (v > bestV) { bestV = v; best = n.id; } }
  // nothing pays back in starlight within the lookahead (wall and vanguard nodes): fall back to the cheapest
  return best ?? opts[0]!.id;
}

/** Spend the fallen run's starlight: nodes are bought only between runs (TB-136), so the whole buy policy runs here. */
function shop(): void {
  if (policy === 'nobuy') return;
  if (policy === 'dps') {
    for (let pick = dpsChoose(); pick && buy(s, ev, pick); pick = dpsChoose());
    return;
  }
  // cheapest affordable node, with branch weighting, until nothing is affordable
  const weight = (b: string) => (policy === 'wall' && (b === 'Barricade' || b === 'Vanguard') ? 0.5 : 1) * (focusBranches.includes(b) ? 0.5 : 1);
  for (;;) {
    const opts = NODES.filter((n) => canBuy(s, n)).sort((a, b) => costOf(s, a) * weight(a.branch) - costOf(s, b) * weight(b.branch));
    if (!opts[0] || !buy(s, ev, opts[0].id)) return;
  }
}

/** TB-146 milestones: "run r, run min m, play min p". */
const doHwBuy = args.includes('--hwbuy'), cheapestHw = Math.min(...HW_NODES.map((n) => n.costs[0]!));
const ms: Record<'hwAfford' | 'hwBuy' | 'bossReady' | 'bossClear', string> = { hwAfford: '-', hwBuy: '-', bossReady: '-', bossClear: '-' };
let hwBought = 0, campBought = 0;
const mark = (k: keyof typeof ms, i: number) => { if (ms[k] === '-') ms[k] = `run ${falls + 1}, run min ${(s.run.runTime / 60).toFixed(1)}, play min ${at(i)}`; };
/** --hwbuy: buy Heartwood nodes until none is affordable, those listed in --hwfocus first (in that order), then the cheapest. */
function spendHw(): void {
  for (;;) {
    const rankOf = (id: string) => { const k = hwFocus.indexOf(id); return k < 0 ? hwFocus.length : k; };
    const n = HW_NODES.filter((x) => canBuyHw(s, x.id)).sort((a, b) => rankOf(a.id) - rankOf(b.id) || hwCost(s.meta, a.id)! - hwCost(s.meta, b.id)!)[0];
    if (!n || !buyHw(s, ev, n.id)) return;
    hwBought++;
  }
}

/** One policy turn at step i. On a fallen run: the shop, camp buildings, Heartwood (--hwbuy), the path, then Replant. On a standing run, --bare strips any worn gear. */
function decide(i: number): void {
  if (s.run.fallen) {
    shop();
    // Heartwood is spent only at a prestige (TB-149): on the fallen run, before Replant starts the next one
    // --camp spends Heartwood on buildings before the tree nodes
    for (let up = true; up;) { up = false; for (const id of campOrder) if (upgradeBuilding(s, ev, id)) { campBought++; up = true; break; } }
    if (hwSpendable(s) >= cheapestHw) mark('hwAfford', i);
    if (doHwBuy) { const before = hwBought; spendHw(); if (hwBought > before) mark('hwBuy', i); }
    if (pathArg !== 'none') choosePath(s, pathArg as PathId);
    if (canReplant(s)) { replant(s, ev, tierTop || clearedRun ? s.meta.tier : s.run.tier - 1); falls++; runStart = snap(); lastKills = 0; hitRun = false; clearedRun = false; }
    return;
  }
  if (bare && Object.keys(s.meta.loot.equipped).length) { s.meta.loot.equipped = {}; recompute(s); }
}

const total = Math.round((minutes * 60) / STEP);
/** --save file.json: the player as they first reached their best wave (run tree, tier, Heartwood, gear), for `npm run arena -- --load`. */
const savePath = arg('save', ''); let savedWave = 0, saved = '';
/** TB-087 late orcs: what each new kind did this session (kills, swings landed, fireballs, leaps) and the share of live orcs drummed. */
const LATE = ['berserker', 'wolfrider', 'shaman', 'drummer'] as const;
const kinds: Record<string, { kills: number; swings: number }> = Object.fromEntries(LATE.map((k) => [k, { kills: 0, swings: 0 }]));
const firstSeen: Record<string, number> = {}; let fireballs = 0, fireHits = 0, leaps = 0, vanFell = 0, drumSamples = 0, drummed = 0;
function tallyKinds(evs: ReturnType<EventBus['drain']>): void {
  for (const e of evs) {
    if ((e.t === 'kill' || e.t === 'orcSwing') && kinds[e.kind]) { kinds[e.kind]![e.t === 'kill' ? 'kills' : 'swings']++; firstSeen[e.kind] ??= s.run.wave; }
    else if (e.t === 'fireballCast') fireballs++; else if (e.t === 'fireballStrike') fireHits++;
    else if (e.t === 'riderLeap') leaps++; else if (e.t === 'vanguardFell') vanFell++;
  }
  s.orcs.forEach((o) => { drumSamples++; if (o.drum) drummed++; });
}
const firstHits: number[] = []; let hitRun = false; let aimNow: ReturnType<typeof frontAim> = null;
for (let i = 0; i < total; i++) {
  if (i % Math.round(30 * human) === 0) aimNow = frontAim(s); // human reaction: aim refreshed every ~0.5 s x factor
  step(s, STEP, { aim: aimNow }, ev); // player model: frontAim
  if (!hitRun && s.run.barHp < s.stats.barMax) { hitRun = true; firstHits.push(s.run.wave); } // TB-154: wave the wall first takes damage, per run
  if (i % Math.round(25 * human) === 0) decide(i);
  if (savePath && s.run.wave > savedWave) { savedWave = s.run.wave; saved = JSON.stringify({ wave: s.run.wave, tier: s.run.tier, levels: s.run.levels, meta: s.meta }); }
  const evs = ev.drain(); tallyKinds(evs);
  for (const e of evs) if (e.t === 'bossReady') { mark('bossReady', i); summonBoss(s, ev); } else if (e.t === 'bossEnd') { bosses++; if (e.cleared) { mark('bossClear', i); clearedRun = true; } } else if (e.t === 'loot') {
    drops++; if (firstDrop === '-') firstDrop = at(i);
    firsts[e.rarity] ??= `run ${falls + 1}, min ${at(i)}, boss ${bosses}`;
  } else if (e.t === 'barricadeFell') { if (fallWave === '-') fallWave = String(e.wave); fallWaves.push(e.wave); fallMins.push(Math.round(e.runTime / 6) / 10); fallTiers.push(s.run.tier); }
  else if (e.t === 'tierUnlocked') tierAt.push(`${e.tier} at run ${falls + 1}, play min ${at(i)}`);
  if (i % Math.round(60 / STEP) === 0) {
    if (!bare) chaseSet();
    keepForced(); if (doReroll && !bare) rerollWorn();
    if (firstSix === '-' && Object.values(setCounts(s.meta.loot)).some((n) => n >= 6)) firstSix = at(i);
    const m = Math.round(i * STEP / 60);
    const owned = Object.values(s.run.levels).reduce((a, b) => a + (b ?? 0), 0) - 1;
    rows.push(`| ${m} | ${s.run.wave} | ${Math.floor(s.run.starlight)} | ${s.run.kills - lastKills} | ${s.run.kills} | ${Math.round(barFrac(s) * 100)}% | ${s.vans.count} | ${owned} | ${s.meta.heartwood} | ${falls} | ${drops} | ${s.meta.loot.items.length} | ${equippedItems(s.meta.loot).reduce((a, x) => a + itemScore(x), 0).toFixed(2)} |`);
    lastKills = s.run.kills;
  }
}

const header = `# Balance run · policy=${policy} loot=${lootPolicy} seed=${seed} minutes=${minutes}\n\n| min | wave | starlight | kills/min | kills | wall | vanguard | nodes | HW | falls | drops | satchel | gear |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
const summary = `
First fall at wave ${fallWave}. Falls (wave@run minutes): ${fallWaves.length ? fallWaves.map((w, i) => `${w}@${fallMins[i]}${fallTiers[i]! > 1 ? '/t' + fallTiers[i] : ''}`).join(', ') : '-'}. Replants: ${falls}. First wall damage (wave, per run): ${firstHits.join(', ') || '-'}. Heartwood: ${s.meta.heartwood}. Best wave: ${s.meta.bestWave}.
Late orcs (TB-087): ${LATE.map((k) => `${k} ${kinds[k]!.kills} slain / ${kinds[k]!.swings} swings (first wave ${firstSeen[k] ?? '-'})`).join('; ')}. Fireballs ${fireballs} cast, ${fireHits} struck; rider leaps ${leaps}; vanguard fallen ${vanFell}; drummed share of live orcs ${drumSamples ? Math.round((1000 * drummed) / drumSamples) / 10 : 0}%.
Build (TB-246): human ${human}, path ${pathArg}, focus ${focusBranches.join('+') || '-'}, camp upgrades ${campBought} (levels ${JSON.stringify(s.meta.camp.levels)}), set ${setArg || '-'}, mythic ${forced?.id ?? '-'}, hw order ${hwFocus.join('+') || 'cheapest'}, hw ranks ${JSON.stringify(s.meta.hwLevels)}.
Milestones (TB-146): first Heartwood purchase affordable: ${ms.hwAfford}. First bought${doHwBuy ? '' : ' (no --hwbuy)'}: ${ms.hwBuy}. Heartwood nodes bought: ${hwBought}. First boss reached: ${ms.bossReady}. First boss cleared: ${ms.bossClear}.
Tiers (TB-148): ${tierAt.length ? tierAt.join('; ') : 'none unlocked'}. Starlight earned per run minute, last run: ${Math.round(s.run.earned / Math.max(1, s.run.runTime / 60))}. Sources owned, last run: ${(['wolf', 'knives', 'fire', 'storm', 'ballista', 'moon'] as const).filter((k) => runStart.run.levels[k]).join(' ') || '-'}.
`;
const worn = equippedItems(s.meta.loot), withGear = gearTrial(() => {}), noGear = gearTrial((l) => { l.equipped = {}; });
const myth = worn.filter((x) => x.rarity === 'mythic'), noMyth = myth.length ? gearTrial((l) => { for (const x of myth) delete l.equipped[x.slot]; }) : 0;
const powerOff = forced ? gearTrial((l) => { for (const x of l.items) if (x.mythic === forced.id) delete x.mythic; }) : 0;
/** a over b as a signed percent change, or '-' when b is not positive. */
const ratio = (a: number, b: number) => (b > 0 ? `${Math.round((a / b - 1) * 100)}%` : '-');
const lootSummary = `
Loot (TB-108)${bare ? ' [bare]' : ''}: first drop min ${firstDrop}. ${['rare', 'epic', 'legendary', 'mythic'].map((r) => `First ${r}: ${firsts[r] ?? '-'}`).join('. ')}. First 6-piece set: min ${firstSix}. Bosses: ${bosses}.
Worn at end: ${worn.map((x) => x.rarity[0]).join('') || '-'}. Run played on to its fall: wave ${withGear} worn, ${noGear} bare (+${withGear - noGear} waves; orc HP held ${ratio(waveHP(withGear), waveHP(noGear))})${myth.length ? `, ${noMyth} without the mythic (orc HP ${ratio(waveHP(withGear), waveHP(noMyth))})` : ''}.
${forced ? `Forced mythic ${forced.id}: power off, affixes kept: wave ${powerOff} (power worth +${withGear - powerOff} waves).
` : ''}${doReroll ? `Rerolls: ${rerolls}, Glimmer spent ${glimmerSpent}, Glimmer left ${s.meta.loot.glimmer}.
` : ''}`;
const report = header + rows.join('\n') + '\n' + summary + lootSummary;
console.log(report);
if (savePath) { writeFileSync(savePath, saved); console.log(`saved the wave-${savedWave} player to ${savePath}`); }
if (!quiet) {
  mkdirSync('sim/out', { recursive: true });
  const f = `sim/out/${policy}-${new Date().toISOString().slice(0, 10)}.md`;
  writeFileSync(f, report); console.log(`wrote ${f}`);
}
