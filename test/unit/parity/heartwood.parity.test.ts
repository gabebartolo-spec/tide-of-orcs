/** Doc-to-data parity (intake:testing-features): the `docs/BALANCE.md` Heartwood tree table against `src/data/heartwood.ts::HW_NODES`. */
import { describe, expect, it } from 'vitest';
import { HW_NODES } from '../../../src/data/heartwood';
import { readDoc, tableRows } from './mdTable';

const rows = tableRows(readDoc('BALANCE.md'), (h) => h.join('|') === 'id|name|max|cost|effect');

describe('BALANCE.md Heartwood table against HW_NODES', () => {
  it('lists the same ids in the same order', () => {
    expect(rows.map((r) => r.id)).toEqual(HW_NODES.map((n) => n.id));
  });
  it('name, max rank and the cost of every rank match', () => {
    for (const n of HW_NODES) {
      const r = rows.find((x) => x.id === n.id)!;
      expect([r.name, Number(r.max), r.cost!.split(',').map(Number)], n.id).toEqual([n.name, n.costs.length, [...n.costs]]);
    }
  });
  it('each "Needs" note names the nodes and ranks in req (a name may be shortened: "Fortune"; no rank means rank 1)', () => {
    for (const n of HW_NODES) {
      const needs = /Needs (.+)$/.exec(rows.find((x) => x.id === n.id)!.effect!)?.[1];
      const parsed = (needs?.split(', ') ?? []).map((part) => {
        const [, label, rank] = /^(.+?)(?: (\d+))?$/.exec(part)!;
        return [HW_NODES.find((x) => x.name.startsWith(label!))?.id, rank ? Number(rank) : 1];
      });
      expect(parsed, n.id).toEqual((n.req ?? []).map(([id, rank]) => [id, rank]));
    }
  });
});
