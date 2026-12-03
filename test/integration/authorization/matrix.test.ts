/** The access matrix as one table (intake:testing-authorization). Each row is a cell of the matrix in
 *  docs/security/authorization.md, named `<operation>-<column>`: OP-004 to OP-034 in every column, OP-001 to OP-003 in the
 *  player column. Then the object-level, field-level and transition rows the matrix implies.
 *
 *  The only principal is the local player, with no credentials; each column is a game state, entered through the real boot and
 *  intents (fixtures.ts). Every row re-reads the stored save from the localStorage double after the call, denied or allowed,
 *  and asserts the live state too. A row that pins a known finding is named `-<F-id>-current`; its intended-behaviour twin is
 *  `-<F-id>-intended`, marked `it.fails` (strict: it reports when the fix lands). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { GameController } from '../../../src/game';
import type { Save } from '../../../src/save/schema';
import { clearLoadFailed, SAVE_BACKUP_KEY, SAVE_KEY, saveLoadFailed } from '../../../src/save/storage';
import { LOOT_LOG_KEY, TELEMETRY_KEY } from '../../../src/save/telemetry';
import { freshMeta, freshRun } from '../../../src/sim/state';
import { defaultSettings } from '../../../src/save/schema';
import type { NodeId } from '../../../src/data/skillTree';
import type { HwId } from '../../../src/data/heartwood';
import type { PathId } from '../../../src/data/paths';
import type { CosmeticId } from '../../../src/data/achievements';
import type { SimEvent } from '../../../src/sim/events';
import { fixClock } from '../../helpers/clock';
import { freshController } from '../../helpers/controller';
import { installMemoryStorage, type MemoryStorage } from '../../helpers/memoryStorage';
import {
  baseSave, bootFrom, cell, enterRun, HTTPS_URL, importString, NON_HTTPS_URL, RUN_COLS, SAVE_COLS, SEED, UID, UNREADABLE_SAVE,
  WAVE_HIGH, WAVE_LOW, type RunCol, type SaveCol,
} from './fixtures';
import { DIST, loadMain, navEvent } from './electronDouble';

let storage: MemoryStorage, restoreStorage: () => void, restoreClock: () => void;
beforeEach(() => { ({ storage, restore: restoreStorage } = installMemoryStorage()); restoreClock = fixClock(1_700_000_000_000, 1); });
afterEach(() => { restoreClock(); restoreStorage(); clearLoadFailed(); });

type View = { run: Save['run']; meta: Save['meta']; settings: Save['settings'] };
type Out = 'allow' | 'deny' | 'inert' | 'read';
const live = (g: GameController): View => ({ run: g.state.run, meta: g.state.meta, settings: g.settings });
const stored = (): Save | null => { const r = storage.data.get(SAVE_KEY); if (r === undefined) return null; try { return JSON.parse(r) as Save; } catch { return null; } };
const snap = (x: unknown): string => JSON.stringify(x);
/** Arrows the elf looses over `n` ticks of 20 ms. */
const looses = (g: GameController, n: number): number => { let k = 0; for (let i = 0; i < n; i++) { g.tick(0.02); k += g.events.drain().filter((e) => e.t === 'loose').length; } return k; };
/** Positions of the live projectiles. */
const shotPositions = (g: GameController): string => snap(g.state.shots.items.filter((s) => s.live).map((s) => [s.x, s.y]));
const FELL: SimEvent = { t: 'barricadeFell', wave: 3, kills: 0, runTime: 0, heartwood: 0 };
const LOOT: SimEvent = { t: 'loot', x: 0, y: 0, uid: 'i9999', rarity: 'common', kept: false };

/** One matrix row: the call, the fields it writes (read from a live or a stored save), the outcome per run column, and what
 *  it does to the stored save when allowed. */
interface OpSpec {
  op: string;
  run: Record<RunCol, Out>;
  /** The run column the save-column rows use: one where the operation is allowed. */
  saveRun: RunCol;
  /** On an allowed call: writes the save (`yes`), leaves it (`no`), removes it (`wipe`), or clears the block and writes (`import`). */
  saves: 'yes' | 'no' | 'wipe' | 'import';
  pre?: (g: GameController) => void;
  call: (g: GameController) => unknown;
  probe?: (v: View) => unknown;
  /** Expected return value per run column (omitted: not asserted beyond the probe). */
  ret?: Partial<Record<RunCol, unknown>>;
  /** Expected return value in the load-failed column, when it differs from the run column's. */
  retLoadFailed?: unknown;
  after?: (g: GameController, out: Out, r: unknown) => void;
  /** Finding cited by the cell, per column, for the row id. */
  finding?: Partial<Record<RunCol | 'player', string>>;
}

const same = (o: Out): Record<RunCol, Out> => ({ standing: o, 'boss-wave': o, fallen: o });
const retAll = (v: unknown): Record<RunCol, unknown> => ({ standing: v, 'boss-wave': v, fallen: v });
const fallenOnly: Record<RunCol, Out> = { standing: 'deny', 'boss-wave': 'deny', fallen: 'allow' };
const aimed: Record<RunCol, Out> = { standing: 'allow', 'boss-wave': 'allow', fallen: 'inert' };
const bool = (r: Record<RunCol, Out>): Partial<Record<RunCol, unknown>> =>
  Object.fromEntries(RUN_COLS.map((c) => [c, r[c] === 'allow'])) as Partial<Record<RunCol, unknown>>;

/** Inert on a fallen run: further ticks leave the frozen run unchanged. */
const frozen = (g: GameController): void => { const t = g.state.run.runTime; looses(g, 10); expect(g.state.run.runTime).toBe(t); };

const OPS: OpSpec[] = [
  { op: 'OP-004', run: aimed, saveRun: 'standing', saves: 'no', call: (g) => g.setAim(500, 240),
    after: (g, out) => { expect(g.aim).toEqual({ x: 500, y: 240 }); if (out === 'allow') expect(looses(g, 100)).toBeGreaterThan(0); else { expect(looses(g, 100)).toBe(0); frozen(g); } } },
  { op: 'OP-005', run: aimed, saveRun: 'standing', saves: 'no', pre: (g) => g.setAim(500, 240), call: (g) => g.clearAim(),
    after: (g, out) => { expect(g.aim).toBeNull(); if (out === 'inert') frozen(g); } },
  { op: 'OP-006', run: aimed, saveRun: 'standing', saves: 'no', pre: (g) => g.setAim(500, 240), call: (g) => g.dropAim(),
    after: (g, out) => { expect(g.aim).toBeNull(); expect(looses(g, 1)).toBe(0); if (out === 'inert') frozen(g); } },
  { op: 'OP-007', run: aimed, saveRun: 'standing', saves: 'no', call: (g) => g.tick(0.02), probe: (v) => v.run.runTime },
  { op: 'OP-008', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.noteEvents([FELL]), probe: (v) => v.meta.ach.earned },
  { op: 'OP-009', run: fallenOnly, saveRun: 'fallen', saves: 'no', call: (g) => g.buy('sharp'), probe: (v) => [v.run.levels, v.run.starlight], ret: bool(fallenOnly) },
  { op: 'OP-010', run: same('read'), saveRun: 'standing', saves: 'no', call: (g) => g.previewNode('sharp'), probe: (v) => [v.run, v.meta],
    after: (_g, _o, r) => { const p = r as ReturnType<GameController['previewNode']>; expect(p.next.dmg).toBeGreaterThan(p.now.dmg); } },
  { op: 'OP-011', run: fallenOnly, saveRun: 'fallen', saves: 'yes', call: (g) => g.buyHw('hw_dawn'), probe: (v) => v.meta.hwLevels, ret: bool(fallenOnly) },
  { op: 'OP-012', run: fallenOnly, saveRun: 'fallen', saves: 'yes', call: (g) => g.upgradeBuilding('bowyer'), probe: (v) => v.meta.camp, ret: bool(fallenOnly) },
  { op: 'OP-013', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.equipItem(UID.spare), probe: (v) => v.meta.loot.equipped, ret: bool(same('allow')) },
  { op: 'OP-014', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.salvageItem(UID.spare), probe: (v) => [v.meta.loot.items.map((i) => i.uid), v.meta.loot.glimmer], ret: bool(same('allow')) },
  // F-038: the heirloom is named with no hw_heirloom rank (the fixture has none); the intended twins are below
  { op: 'OP-015', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.heirloomItem(UID.worn), probe: (v) => v.meta.loot.heirloom, ret: bool(same('allow')),
    finding: { player: 'F-038', standing: 'F-038', 'boss-wave': 'F-038', fallen: 'F-038' } },
  { op: 'OP-016', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.rerollItem(UID.worn, 0), probe: (v) => [v.meta.loot.items.find((i) => i.uid === UID.worn), v.meta.loot.glimmer], ret: bool(same('allow')) },
  { op: 'OP-017', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.lockItem(UID.spare), probe: (v) => v.meta.loot.items.find((i) => i.uid === UID.spare)?.locked ?? false, ret: bool(same('allow')) },
  { op: 'OP-018', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.setLootFilter('rare'), probe: (v) => v.meta.loot.lootFilter, ret: bool(same('allow')) },
  { op: 'OP-019', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.setTitle('slain_100'), probe: (v) => v.meta.ach.title, ret: bool(same('allow')) },
  { op: 'OP-020', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => g.wearCosmetic('trail', 'trail_leaf'), probe: (v) => v.meta.ach.worn, ret: bool(same('allow')) },
  { op: 'OP-021', run: { standing: 'allow', 'boss-wave': 'deny', fallen: 'deny' }, saveRun: 'standing', saves: 'no', call: (g) => g.summonBoss(),
    probe: (v) => [v.run.boss, v.run.bossDone], ret: { standing: true, 'boss-wave': false, fallen: false } },
  { op: 'OP-022', run: aimed, saveRun: 'standing', saves: 'no', call: (g) => g.castFireball(300, 240, 600, 240),
    after: (g, out) => { const before = shotPositions(g); expect(before).not.toBe('[]'); g.tick(0.02); if (out === 'allow') expect(shotPositions(g)).not.toBe(before); else expect(shotPositions(g)).toBe(before); } },
  { op: 'OP-023', run: same('read'), saveRun: 'standing', saves: 'no', call: (g) => g.canPullBack(), probe: (v) => [v.run, v.meta], ret: { standing: true, 'boss-wave': true, fallen: false } },
  { op: 'OP-024', run: { standing: 'allow', 'boss-wave': 'allow', fallen: 'deny' }, saveRun: 'standing', saves: 'no', call: (g) => g.pullBack(),
    probe: (v) => [v.run.fallen, v.meta.bestWave], ret: { standing: true, 'boss-wave': true, fallen: false } },
  { op: 'OP-025', run: same('read'), saveRun: 'standing', saves: 'no', call: (g) => g.canReplant(), probe: (v) => [v.run, v.meta], ret: { standing: true, 'boss-wave': true, fallen: true } },
  { op: 'OP-026', run: fallenOnly, saveRun: 'fallen', saves: 'yes', call: (g) => g.choosePath('serpent'), probe: (v) => v.run.path, ret: bool(fallenOnly) },
  { op: 'OP-027', run: same('allow'), saveRun: 'fallen', saves: 'yes', call: (g) => g.replant(), probe: (v) => [v.meta.prestiges, v.run.fallen, v.run.runTime], ret: retAll(0),
    after: (g) => { expect(g.state.run.fallen).toBe(false); const runs = JSON.parse(storage.data.get(TELEMETRY_KEY) ?? '[]') as unknown[]; expect(runs.length).toBe(1); } },
  { op: 'OP-028', run: same('allow'), saveRun: 'standing', saves: 'yes', pre: (g) => g.noteEvents([LOOT]), call: (g) => g.telemetry(),
    after: (_g, _o, r) => { expect((r as { loot: number }).loot).toBeGreaterThan(0); expect(JSON.parse(storage.data.get(LOOT_LOG_KEY) ?? '[]')).not.toEqual([]); } },
  { op: 'OP-029', run: same('read'), saveRun: 'standing', saves: 'no', call: (g) => g.toSave(), probe: (v) => [v.run, v.meta],
    after: (g, _o, r) => { expect((r as Save).run).toBe(g.state.run); expect((r as Save).meta).toBe(g.state.meta); } },
  { op: 'OP-030', run: same('allow'), saveRun: 'standing', saves: 'yes', pre: (g) => g.noteEvents([LOOT]), call: (g) => g.save(), ret: retAll(true), retLoadFailed: false,
    after: () => { expect(JSON.parse(storage.data.get(LOOT_LOG_KEY) ?? '[]')).not.toEqual([]); } },
  { op: 'OP-031', run: same('read'), saveRun: 'standing', saves: 'no', call: (g) => g.exportSave(), probe: (v) => [v.run, v.meta],
    after: (g, _o, r) => { expect((JSON.parse(atob(r as string)) as Save).run.wave).toBe(g.state.run.wave); } },
  { op: 'OP-032', run: same('allow'), saveRun: 'standing', saves: 'import', call: (g) => g.importSave(importString(baseSave({ run: { wave: 40 } }))), probe: (v) => v.run.wave,
    after: (g) => { expect(g.state.run.wave).toBe(40); expect(g.state.run.fallen).toBe(false); } },
  { op: 'OP-033', run: same('allow'), saveRun: 'standing', saves: 'wipe', call: (g) => g.wipe(), probe: (v) => [v.run.wave, v.meta.loot.items.length],
    after: (g) => { expect(g.state.run.wave).toBe(1); expect(g.state.meta.loot.items).toEqual([]); } },
  { op: 'OP-034', run: same('allow'), saveRun: 'standing', saves: 'yes', call: (g) => { g.settings.volume = 0.25; return g.save(); }, probe: (v) => v.settings.volume, ret: retAll(true), retLoadFailed: false },
];

/** Runs one run-column cell on a saved game and asserts the return, the live state and the stored save. */
function runCell(spec: OpSpec, col: RunCol): void {
  storage.data.clear();
  const g = cell(storage, col, 'saved'), out = spec.run[col];
  spec.pre?.(g);
  const beforeLive = spec.probe ? snap(spec.probe(live(g))) : null, beforeBytes = storage.data.get(SAVE_KEY);
  const r = spec.call(g);
  if (spec.ret && col in spec.ret) expect(r).toEqual(spec.ret[col]);
  if (spec.probe) {
    if (out === 'allow') expect(snap(spec.probe(live(g)))).not.toBe(beforeLive);
    else expect(snap(spec.probe(live(g)))).toBe(beforeLive);
  }
  if (out === 'allow' && (spec.saves === 'yes' || spec.saves === 'import')) {
    expect(storage.data.get(SAVE_KEY)).not.toBe(beforeBytes);
    const s = stored()!;
    if (spec.probe) expect(snap(spec.probe(s))).toBe(snap(spec.probe(live(g))));
    expect(s.run.wave).toBe(g.state.run.wave);
  } else if (out === 'allow' && spec.saves === 'wipe') expect(storage.data.has(SAVE_KEY)).toBe(false);
  else expect(storage.data.get(SAVE_KEY)).toBe(beforeBytes);
  spec.after?.(g, out, r);
}

/** Runs one save-column cell, with the run in the spec's `saveRun` column, and asserts the stored save. */
function saveCell(spec: OpSpec, col: SaveCol): void {
  const g = cell(storage, spec.saveRun, col), out = spec.run[spec.saveRun];
  spec.pre?.(g);
  const beforeLive = spec.probe ? snap(spec.probe(live(g))) : null, beforeBytes = storage.data.get(SAVE_KEY);
  const r = spec.call(g);
  if (col === 'load-failed' && 'retLoadFailed' in spec) expect(r).toEqual(spec.retLoadFailed);
  else if (spec.ret && spec.saveRun in spec.ret) expect(r).toEqual(spec.ret[spec.saveRun]);
  if (spec.probe && out === 'allow') expect(snap(spec.probe(live(g)))).not.toBe(beforeLive);
  const writes = out === 'allow' && (spec.saves === 'yes' || spec.saves === 'import');
  if (col === 'noSave') {
    if (writes) { const s = stored()!; expect(s).not.toBeNull(); if (spec.probe) expect(snap(spec.probe(s))).toBe(snap(spec.probe(live(g)))); }
    else expect(storage.data.has(SAVE_KEY)).toBe(false);
  } else if (col === 'saved') {
    if (writes) { expect(storage.data.get(SAVE_KEY)).not.toBe(beforeBytes); if (spec.probe) expect(snap(spec.probe(stored()!))).toBe(snap(spec.probe(live(g)))); }
    else if (spec.saves === 'wipe') expect(storage.data.has(SAVE_KEY)).toBe(false);
    else expect(storage.data.get(SAVE_KEY)).toBe(beforeBytes);
  } else {
    expect(beforeBytes).toBe(UNREADABLE_SAVE);
    if (spec.saves === 'import') { expect(saveLoadFailed()).toBe(false); expect(stored()!.run.wave).toBe(g.state.run.wave); }
    else if (spec.saves === 'wipe') { expect(saveLoadFailed()).toBe(false); expect(storage.data.has(SAVE_KEY)).toBe(false); expect(storage.data.get(SAVE_BACKUP_KEY)).toBe(UNREADABLE_SAVE); }
    else { expect(saveLoadFailed()).toBe(true); expect(storage.data.get(SAVE_KEY)).toBe(UNREADABLE_SAVE); }
  }
  spec.after?.(g, out, r);
}

const rowId = (spec: OpSpec, col: RunCol | SaveCol | 'player'): string => {
  const f = spec.finding?.[col as RunCol | 'player'];
  return f ? `${spec.op}-${col}-${f}-current` : `${spec.op}-${col}`;
};

describe('access matrix: OP-004 to OP-034 by column', () => {
  for (const spec of OPS) {
    // player: no state held fixed, so the row runs the call in each run state and expects each column's outcome
    it(rowId(spec, 'player'), () => { for (const col of RUN_COLS) runCell(spec, col); });
    for (const col of RUN_COLS) it(rowId(spec, col), () => runCell(spec, col));
    for (const col of SAVE_COLS) it(rowId(spec, col), () => saveCell(spec, col));
  }
});

describe('access matrix: the run-state halves the table rows leave out', () => {
  it('OP-024-standing below wave 12: pull back is refused and nothing changes', () => {
    const g = bootFrom(storage, baseSave({ run: { wave: WAVE_LOW } })), before = storage.data.get(SAVE_KEY);
    expect(g.pullBack()).toBe(false);
    expect(g.state.run.fallen).toBe(false);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
  });
  it('OP-021-boss-wave with a second boss wave ready: summon is still refused while one runs', () => {
    const g = enterRun(bootFrom(storage, baseSave({ run: { wave: 50 } })), 'boss-wave'), boss = snap(g.state.run.boss), before = storage.data.get(SAVE_KEY);
    expect(g.state.run.bossDone).toBe(1);
    expect(g.summonBoss()).toBe(false);
    expect(snap(g.state.run.boss)).toBe(boss); expect(g.state.run.bossDone).toBe(1);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
  });
  it('OP-027-standing below wave 12: Replant returns 0, counts no prestige and records no run', () => {
    const g = bootFrom(storage, baseSave({ run: { wave: WAVE_LOW } })), before = storage.data.get(SAVE_KEY);
    expect(g.replant()).toBe(0);
    expect(g.state.meta.prestiges).toBe(0);
    expect(g.state.run.wave).toBe(WAVE_LOW);
    expect(storage.data.get(SAVE_KEY)).toBe(before);
    expect(storage.data.has(TELEMETRY_KEY)).toBe(false);
  });
});

describe('access matrix: rows citing a finding', () => {
  // F-038: OP-015 names a heirloom without the hw_heirloom node; the current rows are OP-015-*-F-038-current above
  for (const col of ['player', ...RUN_COLS] as const) {
    // F-038 intended: without the Heirloom node the call is refused and no heirloom is stored
    it.fails(`OP-015-${col}-F-038-intended`, () => {
      const g = cell(storage, col === 'player' ? 'standing' : col, 'saved');
      expect(g.heirloomItem(UID.worn)).toBe(false);
      expect(g.state.meta.loot.heirloom).toBeNull();
      expect(stored()!.meta.loot.heirloom).toBeNull();
    });
  }

  // F-037: a pull back at the first moment of a run, with no play, is allowed
  it('OP-024-standing-F-037-current: a run Replanted at the checkpoint can pull back before any play', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen');
    g.replant();
    expect(g.state.run.runTime).toBe(0);
    expect(g.pullBack()).toBe(true);
  });
  // F-037 intended: a pull back with no play in the run is refused
  it.fails('OP-024-standing-F-037-intended', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen');
    g.replant();
    expect(g.pullBack()).toBe(false);
  });
  it('OP-024-boss-wave-F-037-current: a boss wave summoned at run time 0 can pull back at once', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'boss-wave');
    expect(g.state.run.runTime).toBe(0);
    expect(g.pullBack()).toBe(true);
  });
  // F-037 intended: the same call with no play is refused
  it.fails('OP-024-boss-wave-F-037-intended', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'boss-wave');
    expect(g.pullBack()).toBe(false);
  });
  it('OP-027-fallen-F-037-current: Replant, pull back and Replant again with no play counts two prestiges', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen');
    g.replant(); g.pullBack(); g.replant();
    expect(g.state.meta.prestiges).toBe(2);
    expect(stored()!.meta.prestiges).toBe(2);
  });
  // F-037 intended: the second Replant, after a run with no play, counts no prestige
  it.fails('OP-027-fallen-F-037-intended', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen');
    g.replant(); g.pullBack(); g.replant();
    expect(g.state.meta.prestiges).toBe(1);
  });

  // F-027: OP-032 loads a rank above the node's max as stored, in every run column
  const overMax = (): string => importString(baseSave({ run: { levels: { root: 1, sharp: 99 } } }));
  for (const col of ['player', ...RUN_COLS] as const) {
    it(`OP-032-${col}-F-027-current: an imported rank above the node's max loads and is saved as stored`, () => {
      const g = cell(storage, col === 'player' ? 'standing' : col, 'saved');
      g.importSave(overMax());
      expect(g.state.run.levels.sharp).toBe(99);
      expect(stored()!.run.levels.sharp).toBe(99);
    });
    // F-027 intended: import refuses the save or clamps the rank to the node's max (20)
    it.fails(`OP-032-${col}-F-027-intended`, () => {
      const g = cell(storage, col === 'player' ? 'standing' : col, 'saved');
      let threw = false; try { g.importSave(overMax()); } catch { threw = true; }
      expect(threw || (g.state.run.levels.sharp ?? 0) <= 20).toBe(true);
    });
  }
});

describe('access matrix: desktop main process, player column (OP-001 to OP-003, under the Electron double)', () => {
  it('OP-001-player: app:// serves files under dist/ and answers 403 outside it', async () => {
    const sh = loadMain(), serve = sh.protocols.get('app')!;
    const ok = await serve({ url: 'app://tide/index.html' });
    expect(ok.status).toBe(200);
    expect(sh.fetched).toEqual([pathToFileURL(path.join(DIST, 'index.html')).toString()]);
    const escaped = await serve({ url: 'app://tide/..%2F..%2Fpackage.json' });
    expect(escaped.status).toBe(403);
    expect(await escaped.text()).toBe('forbidden');
    expect(sh.fetched).toHaveLength(1);
  });
  it('OP-001-player: the host is never read, so any app:// host serves the same dist/ file', async () => {
    const sh = loadMain(), serve = sh.protocols.get('app')!;
    expect((await serve({ url: 'app://another-host/index.html' })).status).toBe(200);
    expect(sh.fetched).toEqual([pathToFileURL(path.join(DIST, 'index.html')).toString()]);
  });
  it('OP-002-player-F-030-current: every window.open is denied in-app and its URL, https or not, goes to the OS', () => {
    const sh = loadMain();
    expect(sh.windowOpen!({ url: HTTPS_URL })).toEqual({ action: 'deny' });
    expect(sh.windowOpen!({ url: NON_HTTPS_URL })).toEqual({ action: 'deny' });
    expect(sh.openedExternally).toEqual([HTTPS_URL, NON_HTTPS_URL]);
  });
  // F-030 intended: a URL that is not https is denied and never reaches the OS opener
  it.fails('OP-002-player-F-030-intended', () => {
    const sh = loadMain();
    expect(sh.windowOpen!({ url: NON_HTTPS_URL })).toEqual({ action: 'deny' });
    expect(sh.openedExternally).toEqual([]);
  });
  it('OP-003-player: navigation off app://tide is prevented; app://tide and any URL starting with that text go through', () => {
    const sh = loadMain(), nav = sh.webContentsOn.get('will-navigate')!;
    const off = navEvent(); nav(off, HTTPS_URL); expect(off.prevented).toBe(true);
    const home = navEvent(); nav(home, 'app://tide/index.html'); expect(home.prevented).toBe(false);
    const prefix = navEvent(); nav(prefix, 'app://tidelike/index.html'); expect(prefix.prevented).toBe(false);
  });
});

describe('object-level rows: ids the game state does not hold (fallen run, saved)', () => {
  type Row = [id: string, call: (g: GameController) => unknown, outcome: false | 'throws'];
  const rows: Row[] = [
    ['OP-009 unknown node id', (g) => g.buy('no_such_node' as NodeId), 'throws'],
    ['OP-009 node of a path the run has not chosen', (g) => g.buy('coil'), false],
    ['OP-009 node whose parent has no rank', (g) => g.buy('draw'), false],
    ['OP-011 unknown Heartwood id', (g) => g.buyHw('hw_no_such' as HwId), 'throws'],
    ['OP-011 Heartwood node with an unmet requirement', (g) => g.buyHw('hw_heirloom'), false],
    ['OP-012 building without its material', (g) => g.upgradeBuilding('forge'), false],
    ['OP-013 item uid not in the satchel', (g) => g.equipItem(UID.missing), false],
    ['OP-014 worn item', (g) => g.salvageItem(UID.worn), false],
    ['OP-014 locked item', (g) => g.salvageItem(UID.locked), false],
    ['OP-014 item uid not in the satchel', (g) => g.salvageItem(UID.missing), false],
    ['OP-015 item not worn', (g) => g.heirloomItem(UID.spare), false],
    ['OP-016 item not worn', (g) => g.rerollItem(UID.spare, 0), false],
    ['OP-016 affix index past the item\'s affixes', (g) => g.rerollItem(UID.worn, 7), false],
    ['OP-017 item uid not in the satchel', (g) => g.lockItem(UID.missing), false],
    ['OP-019 title not earned', (g) => g.setTitle('first_fall'), false],
    ['OP-019 earned achievement whose reward is not a title', (g) => g.setTitle('slain_1k'), false],
    ['OP-020 cosmetic not earned', (g) => g.wearCosmetic('cloak', 'cloak_ember' as CosmeticId), false],
    ['OP-020 earned cosmetic in another slot', (g) => g.wearCosmetic('cloak', 'trail_leaf'), false],
    ['OP-026 unknown path', (g) => g.choosePath('owl' as PathId), false],
  ];
  for (const [id, call, outcome] of rows) {
    it(`${id}: refused (${outcome === 'throws' ? 'TypeError' : 'false'}); live state and stored save unchanged`, () => {
      const g = cell(storage, 'fallen', 'saved'), beforeLive = snap(live(g)), beforeBytes = storage.data.get(SAVE_KEY);
      if (outcome === 'throws') expect(() => call(g)).toThrow(TypeError);
      else expect(call(g)).toBe(false);
      expect(snap(live(g))).toBe(beforeLive);
      expect(storage.data.get(SAVE_KEY)).toBe(beforeBytes);
    });
  }
});

describe('field-level rows: protected fields written through OP-032 import (F-027)', () => {
  type Case = { field: string; save: () => Save; read: (v: View) => unknown; current: unknown; inTable: (v: View) => boolean };
  const B = baseSave;
  const cases: Case[] = [
    { field: 'run.levels above the node max', save: () => B({ run: { levels: { root: 1, sharp: 99 } } }), read: (v) => v.run.levels.sharp, current: 99, inTable: (v) => (v.run.levels.sharp ?? 0) <= 20 },
    { field: 'meta.hwLevels above the node max', save: () => B({ meta: { hwLevels: { hw_dawn: 9 } } }), read: (v) => v.meta.hwLevels.hw_dawn, current: 9, inTable: (v) => (v.meta.hwLevels.hw_dawn ?? 0) <= 5 },
    { field: 'run.path not a path', save: () => B({ run: { path: 'owl' as PathId } }), read: (v) => v.run.path, current: 'owl', inTable: (v) => v.run.path === null || ['serpent', 'fox', 'magpie'].includes(v.run.path) },
    { field: 'run.tier above meta.tier', save: () => B({ run: { tier: 6 } }), read: (v) => v.run.tier, current: 6, inTable: (v) => v.run.tier <= v.meta.tier },
    { field: 'meta.tier above TIERS.max', save: () => B({ meta: { tier: 99 } }), read: (v) => v.meta.tier, current: 99, inTable: (v) => v.meta.tier <= 6 },
    { field: 'meta.camp.levels negative', save: () => B({ meta: { camp: { levels: { bowyer: -1 }, mats: {} } } }), read: (v) => v.meta.camp.levels.bowyer, current: -1, inTable: (v) => (v.meta.camp.levels.bowyer ?? 0) >= 0 },
    { field: 'meta.loot.nextUid at an existing uid', save: () => B({ meta: { loot: { ...B().meta.loot, nextUid: 9041 } } }), read: (v) => v.meta.loot.nextUid, current: 9041,
      inTable: (v) => v.meta.loot.items.every((i) => Number(i.uid.slice(1)) < v.meta.loot.nextUid) },
    { field: 'meta.loot.equipped item in another slot', save: () => B({ meta: { loot: { ...B().meta.loot, equipped: { charm: UID.worn } } } }), read: (v) => v.meta.loot.equipped.charm, current: UID.worn,
      inTable: (v) => Object.entries(v.meta.loot.equipped).every(([slot, uid]) => v.meta.loot.items.find((i) => i.uid === uid)?.slot === slot) },
    { field: 'meta.loot.glimmer negative', save: () => B({ meta: { loot: { ...B().meta.loot, glimmer: -500 } } }), read: (v) => v.meta.loot.glimmer, current: -500, inTable: (v) => v.meta.loot.glimmer >= 0 },
    { field: 'meta.ach.earned unknown id', save: () => B({ meta: { ach: { ...B().meta.ach, earned: ['slain_100', 'slain_1k', 'no_such_ach'] } } }), read: (v) => v.meta.ach.earned.includes('no_such_ach'), current: true,
      inTable: (v) => !v.meta.ach.earned.includes('no_such_ach') },
    { field: 'meta.ach.worn cosmetic not earned', save: () => B({ meta: { ach: { ...B().meta.ach, earned: ['slain_100'], worn: { trail: 'trail_leaf' } } } }), read: (v) => v.meta.ach.worn.trail, current: 'trail_leaf',
      inTable: (v) => v.meta.ach.worn.trail === undefined },
    { field: 'meta.ach.title not earned', save: () => B({ meta: { ach: { ...B().meta.ach, title: 'first_fall' } } }), read: (v) => v.meta.ach.title, current: 'first_fall', inTable: (v) => v.meta.ach.title !== 'first_fall' },
  ];
  for (const c of cases) {
    it(`OP-032-player ${c.field}-F-027-current: loads and is saved as written`, () => {
      const g = bootFrom(storage, baseSave());
      g.importSave(importString(c.save()));
      expect(c.read(live(g))).toEqual(c.current);
      expect(c.read(stored() as View)).toEqual(c.current);
    });
    // F-027 intended: import refuses the save, or loads the field within its data table
    it.fails(`OP-032-player ${c.field}-F-027-intended`, () => {
      const g = bootFrom(storage, baseSave());
      let threw = false; try { g.importSave(importString(c.save())); } catch { threw = true; }
      expect(threw || c.inTable(live(g))).toBe(true);
    });
  }
});

describe('field-level rows: run.tier, run.path and settings through their own operations', () => {
  it('OP-027-fallen tier above meta.tier: clamped to meta.tier and saved', () => {
    const g = cell(storage, 'fallen', 'saved'); g.replant(99);
    expect(g.state.run.tier).toBe(3); expect(stored()!.run.tier).toBe(3);
  });
  it('OP-027-fallen tier below 1: clamped to 1 and saved', () => {
    const g = cell(storage, 'fallen', 'saved'); g.replant(0);
    expect(g.state.run.tier).toBe(1); expect(stored()!.run.tier).toBe(1);
  });
  it('OP-027-fallen tier not a number-F-045-current: the clamp passes NaN into run.tier, saved as null', () => {
    const g = cell(storage, 'fallen', 'saved'); g.replant(Number.NaN);
    expect(g.state.run.tier).toBeNaN(); expect(stored()!.run.tier).toBeNull();
  });
  // F-045 intended: whatever tier is passed, the run's tier is a whole number from 1 to meta.tier
  it.fails('OP-027-fallen tier not a number-F-045-intended', () => {
    const g = cell(storage, 'fallen', 'saved'); g.replant(Number.NaN);
    expect(Number.isInteger(g.state.run.tier) && g.state.run.tier >= 1 && g.state.run.tier <= g.state.meta.tier).toBe(true);
  });
  it('OP-027-fallen path not a path: stored as null', () => {
    const g = cell(storage, 'fallen', 'saved'); g.replant(undefined, 'owl' as PathId);
    expect(g.state.run.path).toBeNull(); expect(stored()!.run.path).toBeNull();
  });
  it('OP-034-player volume out of range: saved as written, clamped only at the next load', () => {
    const g = bootFrom(storage, baseSave()); g.settings.volume = 5; g.save();
    expect(stored()!.settings.volume).toBe(5);
    expect(freshController(SEED.second).settings.volume).toBe(1);
  });
});

describe('transition rows (docs/domain/user-model.md, Transitions)', () => {
  it('standing -> fallen on a tick (OP-007): the wall falls with no aim and no Bulwark', () => {
    const g = bootFrom(storage, baseSave());
    for (let i = 0; i < 120_000 && !g.state.run.fallen; i++) g.tick(1 / 30);
    expect(g.state.run.fallen).toBe(true);
    expect(g.state.run.barHp).toBe(0);
  });
  it('standing (wave 25) -> fallen by OP-024', () => {
    const g = bootFrom(storage, baseSave()); expect(g.pullBack()).toBe(true);
    expect(g.state.run.fallen).toBe(true); expect(g.events.drain()).toContainEqual(expect.objectContaining({ t: 'barricadeFell', chosen: true }));
  });
  it('boss-wave -> fallen by OP-024: the boss wave stays set on the fallen run', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'boss-wave'); expect(g.pullBack()).toBe(true);
    expect(g.state.run.fallen).toBe(true); expect(g.state.run.boss).not.toBeNull();
  });
  it('fallen -> standing by OP-027: a fresh run at the checkpoint wave, one prestige more', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen'); g.replant();
    expect(g.state.run.fallen).toBe(false); expect(g.state.run.wave).toBe(WAVE_HIGH); expect(g.state.meta.prestiges).toBe(1);
    expect(stored()!.run.fallen).toBe(false);
  });
  it('standing (wave 25) -> standing by OP-027: Replant without falling starts a fresh run', () => {
    const g = bootFrom(storage, baseSave()); g.tick(0.5); g.replant();
    expect(g.state.run.runTime).toBe(0); expect(g.state.meta.prestiges).toBe(1);
  });
  it('boss-wave -> standing by OP-027: Replant clears the running boss wave', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'boss-wave'); g.replant();
    expect(g.state.run.boss).toBeNull(); expect(g.state.run.fallen).toBe(false);
  });
  it('standing -> boss-wave by OP-021', () => {
    const g = bootFrom(storage, baseSave()); expect(g.summonBoss()).toBe(true);
    expect(g.state.run.boss).not.toBeNull(); expect(g.state.run.bossDone).toBe(1);
  });
  it('boss-wave -> standing on a tick when the boss wave ends (a built-up wall and bow, aimed at the field)', () => {
    const levels = { root: 1, timber: 20, repair: 5, spikes: 5, sharp: 20, draw: 8, wide: 5, crit: 5, multi: 3 };
    const g = enterRun(bootFrom(storage, baseSave({ run: { levels }, meta: { hwLevels: { hw_timber: 3 } } })), 'boss-wave');
    for (let i = 0; i < 4000 && g.state.run.boss && !g.state.run.fallen; i++) { g.setAim(700, 240); g.tick(1 / 30); }
    expect(g.state.run.fallen).toBe(false); expect(g.state.run.boss).toBeNull();
  });
  it('saved -> noSave by OP-033: the key goes and a fresh game starts', () => {
    const g = bootFrom(storage, baseSave()); g.wipe();
    expect(storage.data.has(SAVE_KEY)).toBe(false); expect(g.state.run.wave).toBe(1);
  });
  it('load-failed -> noSave by OP-033: the block clears, the key goes, the backup stays', () => {
    storage.setItem(SAVE_KEY, UNREADABLE_SAVE); const g = freshController(SEED.main);
    expect(saveLoadFailed()).toBe(true); g.wipe();
    expect(saveLoadFailed()).toBe(false); expect(storage.data.has(SAVE_KEY)).toBe(false); expect(storage.data.get(SAVE_BACKUP_KEY)).toBe(UNREADABLE_SAVE);
  });
  it('fallen -> the imported state by OP-032', () => {
    const g = enterRun(bootFrom(storage, baseSave()), 'fallen'); g.importSave(importString(baseSave({ run: { wave: 40 } })));
    expect(g.state.run.fallen).toBe(false); expect(g.state.run.wave).toBe(40); expect(stored()!.run.wave).toBe(40);
  });
  it('load-failed -> saved by OP-032: the block clears and the imported save is written', () => {
    storage.setItem(SAVE_KEY, UNREADABLE_SAVE); const g = freshController(SEED.main);
    g.importSave(importString(baseSave({ run: { wave: 40 } })));
    expect(saveLoadFailed()).toBe(false); expect(stored()!.run.wave).toBe(40);
  });
  it('load-failed stays load-failed when OP-032 throws', () => {
    storage.setItem(SAVE_KEY, UNREADABLE_SAVE); const g = freshController(SEED.main);
    expect(() => g.importSave('%%%')).toThrow(); expect(saveLoadFailed()).toBe(true); expect(storage.data.get(SAVE_KEY)).toBe(UNREADABLE_SAVE);
  });
  it('boot -> the saved state', () => {
    const g = bootFrom(storage, baseSave()); expect(g.state.run.wave).toBe(WAVE_HIGH); expect(saveLoadFailed()).toBe(false);
  });
  it('boot of a saved boss wave -> the boss wave restarts from its first mini-wave', () => {
    const g = bootFrom(storage, baseSave({ run: { bossDone: 1, boss: { t: 30, next: 3, left: 2 } } }));
    expect(g.state.run.boss).not.toBeNull(); expect(g.state.run.boss!.t).toBe(0);
  });
  it('boot of a save that does not parse -> load-failed, raw copied to the backup key, fresh game', () => {
    storage.setItem(SAVE_KEY, UNREADABLE_SAVE); const g = freshController(SEED.main);
    expect(saveLoadFailed()).toBe(true); expect(storage.data.get(SAVE_BACKUP_KEY)).toBe(UNREADABLE_SAVE); expect(g.state.run.wave).toBe(1);
  });
  it('boot of a save that migrates but fails to load -> load-failed, and later saves are refused', () => {
    const bad = { ...baseSave(), meta: { ...baseSave().meta, loot: null } };
    storage.setItem(SAVE_KEY, JSON.stringify(bad)); const raw = storage.data.get(SAVE_KEY); const g = freshController(SEED.main);
    expect(saveLoadFailed()).toBe(true); expect(storage.data.get(SAVE_BACKUP_KEY)).toBe(raw);
    expect(g.save()).toBe(false); expect(storage.data.get(SAVE_KEY)).toBe(raw);
  });
  it('boot of a v3 save -> migration 3 to 4 sets boss to null', () => {
    const v3 = { version: 3, savedAt: 0, run: { ...freshRun(), bossDone: undefined, boss: undefined }, meta: freshMeta(), settings: defaultSettings() };
    storage.setItem(SAVE_KEY, JSON.stringify(v3)); const g = freshController(SEED.main);
    expect(saveLoadFailed()).toBe(false); expect(g.state.run.boss).toBeNull();
  });
  it('load-failed -> load-failed again on reload while the stored save is still bad', () => {
    storage.setItem(SAVE_KEY, UNREADABLE_SAVE); freshController(SEED.main); freshController(SEED.third);
    expect(saveLoadFailed()).toBe(true); expect(storage.data.get(SAVE_KEY)).toBe(UNREADABLE_SAVE);
  });
  it('noSave -> saved by OP-030', () => {
    const g = freshController(SEED.main); expect(storage.data.has(SAVE_KEY)).toBe(false);
    expect(g.save()).toBe(true); expect(stored()!.run.wave).toBe(g.state.run.wave);
  });
  it.skip('n/a: any -> any by direct field writes through window.__tide (dev builds only; src/main.ts is not loaded by the integration layer)', () => undefined);
});
