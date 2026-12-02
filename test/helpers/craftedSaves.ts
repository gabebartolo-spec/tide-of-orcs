/** Crafted save inputs for the OWASP tests (intake:testing-owasp). A save string is the one input another person can write
 *  (Settings › Import), and the stored save is read back at boot, so these build saves the way an outside author would: a
 *  valid v18 save with chosen fields replaced. The markup values only set a `data-owasp-*` marker on the page root; they
 *  load nothing from outside the page's own origin. Findings: F-041 (markup), F-027 (out-of-table values). */
import type { Item } from '../../src/data/loot';
import { CURRENT_VERSION, defaultSettings, type Save } from '../../src/save/schema';
import { freshMeta, freshRun } from '../../src/sim/state';

/** Marker attribute names on `document.documentElement`, one per sink, so an e2e test can tell which sink ran. */
export const MARKERS = { itemUid: 'owaspItemUid', hwRank: 'owaspHwRank', campMats: 'owaspCampMats' } as const;

/** Markup that sets `MARKERS[key]` when parsed into the page. `closeAttr` first closes a double-quoted attribute and its tag. */
const markup = (key: keyof typeof MARKERS, closeAttr = false): string =>
  `${closeAttr ? 'x">' : ''}<img src=owasp-missing.png onerror=document.documentElement.dataset.${MARKERS[key]}=1>`;

/** Field values that carry markup, by the save field they go in. */
export const MARKUP = {
  itemUid: markup('itemUid', true),
  itemBase: '<b data-owasp="base">base</b>',
  itemRarity: 'common"><b data-owasp="rarity">',
  itemMythic: '<b data-owasp="mythic">mythic</b>',
  affixId: '<b data-owasp="affix">affix</b>',
  hwRank: markup('hwRank'),
  campMats: markup('campMats'),
} as const;

/** A fresh, valid current-version save object (deep, independent copy). */
export function baseSave(): Save {
  return JSON.parse(JSON.stringify({ version: CURRENT_VERSION, savedAt: 1_700_000_000_000, run: freshRun(), meta: freshMeta(), settings: defaultSettings() })) as Save;
}

/** A plain, valid satchel item (in no data table only where a test overrides a field). */
export function plainItem(over: Partial<Item> = {}): Item {
  return { uid: 'i900', base: 'ashwood-bow', slot: 'bow', rarity: 'common', ilvl: 1, affixes: [{ id: 'might', value: 0.05 }], ...over };
}

/** Encodes a save object (or raw JSON text) the way `src/save/storage.ts::exportSave` does: base64 of UTF-8 JSON. */
export function encodeSave(save: object | string): string {
  const json = typeof save === 'string' ? save : JSON.stringify(save);
  return btoa(unescape(encodeURIComponent(json)));
}

/** A fallen-run save whose spare satchel item has a markup uid (F-041, satchel grid sink). */
export function itemUidSave(): Save {
  const s = baseSave();
  s.run.fallen = true;
  s.meta.loot.items = [plainItem({ uid: MARKUP.itemUid })];
  return s;
}

/** A save whose Heartwood rank value is markup instead of a number (F-041, Replant tab sink). */
export function hwRankSave(): Save {
  const s = baseSave();
  (s.meta.hwLevels as Record<string, unknown>).hw_glimmer = MARKUP.hwRank;
  return s;
}

/** A save whose material count is markup instead of a number (F-041, camp materials sink). */
export function campMatsSave(): Save {
  const s = baseSave();
  (s.meta.camp.mats as Record<string, unknown>).hide = MARKUP.campMats;
  return s;
}

/** A save whose Standing Orders rank is far past its table max (F-027). */
export function hugeRankSave(rank: number): Save {
  const s = baseSave();
  s.meta.hwLevels.hw_orders = rank;
  return s;
}

/** Raw JSON text of a valid save with an own `__proto__` key (an object literal can't hold one) at each nesting level. */
export function protoKeySaveJson(): string {
  const s = baseSave() as unknown as Record<string, Record<string, unknown>>;
  const probe = { owaspPolluted: 'yes' };
  const K = '__OWASP_PROTO_KEY__';
  s[K] = probe;
  s.run![K] = probe;
  (s.run!.levels as Record<string, unknown>)[K] = probe;
  s.meta![K] = probe;
  (s.meta!.loot as Record<string, unknown>)[K] = probe;
  (s.meta!.hwLevels as Record<string, unknown>)[K] = probe;
  (s.settings as Record<string, unknown>)[K] = probe;
  return JSON.stringify(s).split(`"${K}"`).join('"__proto__"');
}

/** Import strings that must be refused, each with the error the current code throws for it. */
export const MALFORMED_IMPORTS: readonly { name: string; str: string; error: RegExp }[] = [
  { name: 'not base64', str: '%%% not base64 %%%', error: /Invalid character|not correctly encoded/ },
  { name: 'base64 of invalid UTF-8', str: btoa('\xff\xfe\xfd'), error: /URI malformed/ },
  { name: 'base64 of non-JSON text', str: encodeSave('not json at all'), error: /JSON/ },
  { name: 'JSON null', str: encodeSave('null'), error: /not a save/ },
  { name: 'JSON number', str: encodeSave('42'), error: /not a save/ },
  { name: 'JSON string', str: encodeSave('"a save"'), error: /not a save/ },
  { name: 'JSON array', str: encodeSave('[]'), error: /not a save/ },
  { name: 'version as a string', str: encodeSave({ ...baseSave(), version: '18' }), error: /not a save/ },
  { name: 'version newer than the build', str: encodeSave({ ...baseSave(), version: CURRENT_VERSION + 1 }), error: /newer than this build/ },
  { name: 'version 0', str: encodeSave({ ...baseSave(), version: 0 }), error: /no migration from v0/ },
  { name: 'negative version', str: encodeSave({ ...baseSave(), version: -1 }), error: /no migration from v-1/ },
  { name: 'fractional version', str: encodeSave({ ...baseSave(), version: 1.5 }), error: /no migration from v1.5/ },
];
