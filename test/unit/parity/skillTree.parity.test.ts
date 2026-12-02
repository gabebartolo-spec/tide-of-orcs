/** Doc-to-data parity (intake:testing-features): `docs/SKILL-TREE.md` says its node tables are "Mirrored exactly by
 *  `src/data/skillTree.ts`". These pin how far that holds today. Finding: F-007 (the timber effect text). */
import { describe, expect, it } from 'vitest';
import { NODES, type SkillNode } from '../../../src/data/skillTree';
import { RETIRED_NODE_IDS, RETIRED_V3, RETIRED_V4 } from '../../../src/save/schema';
import { readDoc, tableRows } from './mdTable';

const md = readDoc('SKILL-TREE.md');
/** The node tables: the main table (`effect`) and the path table (`effect per rank`); both have id and max columns. */
const rows = tableRows(md, (h) => h[0] === 'id' && h.includes('max'));
const byId = new Map(rows.map((r) => [r.id!, r]));
const PATH_IDS = NODES.filter((n) => n.path).map((n) => n.id);

describe('SKILL-TREE.md node tables against NODES', () => {
  it('the doc has one row per node, and no extra rows', () => {
    expect(rows).toHaveLength(NODES.length);
    expect(new Set(byId.keys())).toEqual(new Set(NODES.map((n) => n.id)));
  });
  it('name, branch, parent, max, base, growth, x, y and path match for every node', () => {
    const fields = (n: SkillNode): unknown[] => [n.name, n.branch, n.parent, n.max, n.base, n.growth, n.x, n.y, n.path ?? null];
    for (const n of NODES) {
      const r = byId.get(n.id)!;
      // a max-1 node's growth is never used, and the doc writes it as —
      const growth = r.growth === '—' ? n.growth : Number(r.growth);
      expect([r.name, r.branch, r.parent === '—' ? null : r.parent, +r.max!, +r.base!, growth, +r.x!, +r.y!, r.path ?? null], n.id).toEqual(fields(n));
    }
  });
  it('the main table effect equals the node desc for every non-path node except timber (F-007)', () => {
    const off = NODES.filter((n) => !n.path && byId.get(n.id)!.effect !== n.desc).map((n) => n.id);
    expect(off).toEqual(['timber']);
  });
  it('the path table "effect per rank" is a short summary that differs from the desc on all 15 path nodes', () => {
    expect(PATH_IDS).toHaveLength(15);
    expect(PATH_IDS.filter((id) => byId.get(id)!['effect per rank'] === NODES.find((n) => n.id === id)!.desc)).toEqual([]);
    expect(byId.get('venom')!['effect per rank']).toBe('Crits poison for 3 s at 50% of arrow damage per second');
    expect(NODES.find((n) => n.id === 'venom')!.desc).toBe('Your crits poison orcs for 3 s.');
  });
});

describe('F-007 timber effect text', () => {
  const timber = NODES.find((n) => n.id === 'timber')!;
  it('F-007 current: the doc adds the wall-look sentence the node desc lacks', () => {
    expect(byId.get('timber')!.effect).toBe("Barricade +25% health per rank. The wall's look upgrades at ranks 3, 6, 10.");
    expect(timber.desc).toBe('Barricade +25% health per rank.');
  });
  // intended (SKILL-TREE.md: "Mirrored exactly by src/data/skillTree.ts")
  it.fails('F-007 intended: the timber row mirrors the node desc exactly', () => {
    expect(byId.get('timber')!.effect).toBe(timber.desc);
  });
});

describe('SKILL-TREE.md deprecated ids', () => {
  it('the ids listed match the three retired lists in src/save/schema.ts', () => {
    const sec = md.slice(md.indexOf('## Deprecated ids'), md.indexOf('## Derived `Stats`'));
    const listed = (match: string): string[] => {
      const line = sec.split(/\r?\n/).find((l) => l.includes(match))!;
      return [...line.split('|')[1]!.matchAll(/`([a-z]+)`/g)].map((m) => m[1]!);
    };
    expect([...listed('River branch'), ...listed('Dreaming Roots')]).toEqual([...RETIRED_NODE_IDS]);
    expect(listed('Blood Banners')).toEqual([...RETIRED_V3]);
    expect(listed('Warboss summon')).toEqual([...RETIRED_V4]);
  });
  it('no retired id is a live node id', () => {
    const live = new Set<string>(NODES.map((n) => n.id));
    for (const id of [...RETIRED_NODE_IDS, ...RETIRED_V3, ...RETIRED_V4]) expect(live.has(id), id).toBe(false);
  });
});
