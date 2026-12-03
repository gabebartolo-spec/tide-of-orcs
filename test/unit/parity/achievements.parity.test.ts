/** Doc-to-data parity (intake:testing-features): the `docs/ACHIEVEMENTS.md` group tables against
 *  `src/data/achievements.ts::ACHIEVEMENTS` (ids, names, group and the count in each group heading). */
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../../src/data/achievements';
import { readDoc } from './mdTable';

const md = readDoc('ACHIEVEMENTS.md');
/** Each `## Group (n)` section with the id and name of every row under it. */
const groups = [...md.matchAll(/^## (\w+) \((\d+)\)$/gm)].map((m, i, all) => {
  const body = md.slice(m.index, all[i + 1]?.index ?? md.length);
  const rows = [...body.matchAll(/^\| \d+ \| `([a-z0-9_]+)` \| ([^|]+)\|/gm)].map((r) => ({ id: r[1]!, name: r[2]!.trim() }));
  return { group: m[1]!.toLowerCase(), count: Number(m[2]), rows };
});

describe('ACHIEVEMENTS.md against ACHIEVEMENTS', () => {
  it('the five group headings and their counts', () => {
    expect(groups.map((g) => [g.group, g.count])).toEqual([['progress', 28], ['collection', 34], ['challenge', 18], ['fun', 12], ['secret', 8]]);
  });
  it('each heading count equals its rows, and the code has the same number in that group', () => {
    for (const g of groups) {
      expect(g.rows.length, g.group).toBe(g.count);
      expect(ACHIEVEMENTS.filter((a) => a.group === g.group).length, g.group).toBe(g.count);
    }
  });
  it('every row has the code id, name and group, in the code order, and there are 100', () => {
    const doc = groups.flatMap((g) => g.rows.map((r) => [r.id, r.name, g.group]));
    expect(doc).toHaveLength(100);
    expect(doc).toEqual(ACHIEVEMENTS.map((a) => [a.id, a.name, a.group]));
  });
});
