/** OWASP Top 10:2025 A05 Injection, the string builders behind the UI's `innerHTML` sinks (intake:testing-owasp). Each helper
 *  below returns markup that a pane assigns with `innerHTML`; these pin that a save-supplied value passes through unescaped
 *  (F-041). The fix-agnostic intended tests (no injected markup runs in the page) are in `test/e2e/owasp/a05-save-xss.spec.ts`,
 *  since a fix may validate on import instead of escaping here. */
import { describe, expect, it } from 'vitest';
import { STR } from '../../../src/data/strings';
import { cmpSide } from '../../../src/ui/compare';
import { glyph } from '../../../src/ui/glyphs';
import { affixText, itemName } from '../../../src/ui/satchel';
import { MARKUP, plainItem } from '../../helpers/craftedSaves';
import type { Rarity } from '../../../src/data/loot';

describe('A05:2025 save values reach markup builders unescaped', () => {
  it('control: a known item renders its table name, not its stored id', () => {
    expect(itemName(plainItem())).toBe('Ashwood Bow');
    expect(affixText({ id: 'might', value: 0.05 })).toMatch(/^\+5\.0% /);
  });

  // F-041: an item base that matches no table entry is returned as stored (current)
  it('F-041 itemName returns an unknown base verbatim (current)', () => {
    expect(itemName(plainItem({ base: MARKUP.itemBase }))).toBe(MARKUP.itemBase);
  });
  // F-041: an unknown mythic id is returned as stored (current)
  it('F-041 itemName returns an unknown mythic id verbatim (current)', () => {
    expect(itemName(plainItem({ mythic: MARKUP.itemMythic }))).toBe(MARKUP.itemMythic);
  });
  // F-041: an unknown affix id is returned as stored (current)
  it('F-041 affixText returns an unknown affix id verbatim (current)', () => {
    expect(affixText({ id: MARKUP.affixId, value: 1 })).toBe(MARKUP.affixId);
  });
  // F-041: the stored rarity lands inside the glyph's class attribute (current)
  it('F-041 glyph puts the stored rarity into its class attribute unescaped (current)', () => {
    const out = glyph('bow', plainItem({ rarity: MARKUP.itemRarity as Rarity }));
    expect(out).toContain(`class="glyph r-${MARKUP.itemRarity}`);
  });
  // F-041: the compare plate carries the raw name and rarity (current)
  it('F-041 cmpSide carries the raw item name, rarity and affix line (current)', () => {
    const it = plainItem({ base: MARKUP.itemBase, rarity: MARKUP.itemRarity as Rarity, affixes: [{ id: MARKUP.affixId, value: 1 }] });
    const side = cmpSide(it, itemName(it), affixText);
    expect(side.name).toBe(MARKUP.itemBase);
    expect(side.rarity).toBe(MARKUP.itemRarity);
    expect(side.lines).toContain(MARKUP.affixId);
  });
  // F-041: the loot banner text wraps the raw name (current)
  it('F-041 STR.lootFound wraps the raw item name (current)', () => {
    expect(STR.lootFound(MARKUP.itemBase)).toBe(`${MARKUP.itemBase} found`);
  });
  // F-041: numeric save fields are not type-checked, so a string rank reaches the rank labels (current)
  it('F-041 STR.hwRank and STR.rank interpolate a non-numeric rank verbatim (current)', () => {
    const rank = MARKUP.hwRank as unknown as number;
    expect(STR.hwRank(rank, 3)).toBe(`rank ${MARKUP.hwRank} / 3`);
    expect(STR.rank(rank, 20)).toBe(`rank ${MARKUP.hwRank} / 20`);
  });
});
