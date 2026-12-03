/** OWASP Top 10:2025 A05 Injection, in the built page (intake:testing-owasp). A save written by someone else reaches the
 *  page through Settings › Import and through the stored save read at boot; each crafted save below carries markup in one
 *  field that a pane renders with `innerHTML` (F-041). A marker on the page root shows whether that markup ran. Each sink has
 *  a characterization test (current) and a `test.fixme` intended twin that any fix must pass, whether it escapes on render or
 *  validates on load. Also checks that the production build exposes no dev handle. */
import { expect, test, type Page } from '@playwright/test';
import { SAVE_KEY } from '../../../src/save/storage';
import { MARKERS, MARKUP, baseSave, campMatsSave, encodeSave, itemUidSave } from '../../helpers/craftedSaves';

type Marker = (typeof MARKERS)[keyof typeof MARKERS];
const marker = (page: Page, m: Marker): Promise<string | null> => page.evaluate((k) => document.documentElement.dataset[k] ?? null, m);

/** Pastes a save string into Settings and presses Import twice (the first press arms it). */
async function importViaSettings(page: Page, str: string): Promise<void> {
  await page.goto('./');
  await page.locator('#btn-settings').click();
  await page.locator('#set-blob').fill(str);
  await page.locator('#btn-import').click();
  await page.locator('#btn-import').click();
}
/** Opens the game with `json` already in storage under the save key. */
async function bootWithStored(page: Page, json: string): Promise<void> {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('owasp-seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('owasp-seeded', '1'); } }, [SAVE_KEY, json] as const);
  await page.goto('./');
  await expect(page.locator('canvas#game')).toBeVisible();
}
/** Gives the page time to run anything the render queued. */
/** The rank markup on a multi-rank Heartwood node: a one-rank node shows "learned", not its rank, so its label never shows the value. */
const hwRankSave = (): ReturnType<typeof baseSave> => {
  const s = baseSave();
  (s.meta.hwLevels as Record<string, unknown>).hw_find = MARKUP.hwRank;
  return s;
};
const settle = (page: Page): Promise<void> => page.waitForTimeout(500);

test.describe('A05:2025 save fields rendered as markup', () => {
  // F-041: an imported Heartwood rank carrying markup runs when the Heartwood tree renders (current)
  test('F-041 an imported Heartwood rank with markup runs in the page (current)', async ({ page }) => {
    await importViaSettings(page, encodeSave(hwRankSave()));
    await expect.poll(() => marker(page, MARKERS.hwRank)).toBe('1');
  });
  // F-041: no save field runs as markup on import (intended)
  test.fixme('F-041 an imported Heartwood rank with markup never runs in the page (intended)', async ({ page }) => {
    await importViaSettings(page, encodeSave(hwRankSave()));
    await settle(page);
    expect(await marker(page, MARKERS.hwRank)).toBeNull();
  });

  // F-041: an imported item uid carrying markup runs when the satchel renders (current)
  test('F-041 an imported item uid with markup runs when the satchel opens (current)', async ({ page }) => {
    await importViaSettings(page, encodeSave(itemUidSave()));
    await page.locator('#tab-satchel').click();
    await expect.poll(() => marker(page, MARKERS.itemUid)).toBe('1');
  });
  // F-041: no item field runs as markup in the satchel (intended)
  test.fixme('F-041 an imported item uid with markup never runs when the satchel opens (intended)', async ({ page }) => {
    await importViaSettings(page, encodeSave(itemUidSave()));
    await page.locator('#tab-satchel').click();
    await settle(page);
    expect(await marker(page, MARKERS.itemUid)).toBeNull();
  });

  // F-041: a stored save whose material count carries markup runs at boot (current)
  test('F-041 a stored material count with markup runs at boot (current)', async ({ page }) => {
    await bootWithStored(page, JSON.stringify(campMatsSave()));
    await expect.poll(() => marker(page, MARKERS.campMats)).toBe('1');
  });
  // F-041: the stored save never runs as markup at boot (intended)
  test.fixme('F-041 a stored material count with markup never runs at boot (intended)', async ({ page }) => {
    await bootWithStored(page, JSON.stringify(campMatsSave()));
    await settle(page);
    expect(await marker(page, MARKERS.campMats)).toBeNull();
  });
});

test.describe('A02:2025 production build', () => {
  test('exposes no dev handle on window', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('canvas#game')).toBeVisible();
    expect(await page.evaluate(() => '__tide' in window)).toBe(false);
  });
});
