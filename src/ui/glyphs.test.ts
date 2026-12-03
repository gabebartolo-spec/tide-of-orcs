/** Characterization tests (intake:testing-features): the item glyph frame in `glyphs.ts`, for items built from the data tables.
 *  Escaping of save-supplied fields belongs to F-041 (intake:testing-owasp). */
import { describe, expect, it } from 'vitest';
import { glyph } from './glyphs';
import { Item } from '../data/loot';
import { itemIconId } from '../data/itemArt';

const bow = (rarity: Item['rarity']): Item => ({ uid: 'i1', base: 'ashwood-bow', slot: 'bow', rarity, ilvl: 5, affixes: [] });

describe('glyph', () => {
  it('an empty slot gets the none frame and the vector slot icon', () => {
    const g = glyph('quiver');
    expect(g.startsWith('<span class="glyph none" aria-hidden="true">')).toBe(true);
    expect(g).toContain('<svg viewBox="0 0 24 24"');
  });
  it('an item gets its rarity frame and its base icon image', () => {
    const g = glyph('bow', bow('epic'));
    expect(g).toContain('class="glyph r-epic"');
    expect(g).toContain(`${import.meta.env.BASE_URL}items/ashwood-bow.webp`); expect(g).not.toContain('<svg');
  });
  it('an item whose base has no icon file keeps the vector slot icon inside its rarity frame', () => {
    const it = { ...bow('legendary'), base: 'no-icon-base' };
    expect(itemIconId(it)).toBe(null);
    const g = glyph('bow', it);
    expect(g).toContain('class="glyph r-legendary"'); expect(g).toContain('<svg');
  });
  it('big adds the big class', () => {
    expect(glyph('bow', bow('rare'), true)).toContain('class="glyph r-rare big"');
    expect(glyph('bow', undefined, true)).toContain('class="glyph none big"');
  });
});
