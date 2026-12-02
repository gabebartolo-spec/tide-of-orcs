/** Journey 4, between runs (`docs/flows/user-flow.md` §4), UI flow layer (intake:testing-user-flows). From a stored fallen
 *  run, "To the grove" opens the Grove page; each test uses one control and re-reads the stored save (parity: an offered action
 *  changes state), and the hidden and disabled controls are checked against what the intents refuse. The Heartwood, camp, path,
 *  satchel and deeds buttons are rebuilt with `innerHTML` and several share a label ("2 Heartwood", "Build"), so they are found
 *  by their `data-*` id. The backend half is `test/integration/flows/between-runs.test.ts`; the refusals are matrix rows
 *  OP-009-standing, OP-011-standing, OP-012-standing, OP-026-standing and OP-027-standing in
 *  `test/integration/authorization/matrix.test.ts`. Findings: F-042 (two UI strings never reach the screen), F-038 (UI half:
 *  the satchel hides "Make heirloom" without the Heirloom node, though OP-015 accepts it). */
import { expect, test, type Page } from '@playwright/test';
import { HW_NODE } from '../../../src/data/heartwood';
import { STR } from '../../../src/data/strings';
import { FLOW, UIDS, campReady, heirloomReady, standingAt } from '../../helpers/flowSaves';
import type { Save } from '../../../src/save/schema';
import { GamePage } from './gamePage';

/** Seeds `save`, opens the game on its fallen overlay and goes to the Grove tab. */
async function toGrovePage(page: Page, save: Save): Promise<GamePage> {
  const g = new GamePage(page);
  await g.seed(save);
  await g.open();
  await g.toGrove.click();
  expect(await g.mode()).toBe('camp');
  return g;
}

test.describe('journey 4: between runs', () => {
  test('Grove: the detail card buys a rank of Sharpened Tips (OP-009); the next save keeps it', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await expect(g.buyNode).toHaveText(STR.learn);
    await g.buyNode.click();
    await expect(g.buyNode).toHaveText(STR.improve);
    const s = (await g.flushAndRead())!;
    expect(s.run.levels.sharp).toBe(1);
    expect(s.run.starlight).toBeLessThan(FLOW.starlight);
  });

  test('Replant tab: buying Early Dawn (OP-011) toasts and stores the rank', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabReplant).click();
    await page.locator('[data-hw="hw_dawn"]').click();
    await expect.poll(() => g.toastsSeen()).toContain(STR.hwBought(HW_NODE.hw_dawn.name));
    expect((await g.stored())!.meta.hwLevels.hw_dawn).toBe(1);
  });

  // The building card opens from a click on the scene canvas; the click point is computed from the scene layout data
  test('Camp tab: building the Bowyer from its card (OP-012) stores its level and spends the sinew', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabCamp).click();
    await g.clickBuilding('bowyer');
    await page.locator('#bcard button[data-camp="bowyer"]').click();
    await expect.poll(async () => (await g.stored())!.meta.camp.levels.bowyer).toBe(1);
    expect((await g.stored())!.meta.camp.mats.sinew).toBe(FLOW.sinew - 10);
  });

  test('Replant tab: choosing the Path of the Fox (OP-026) stores the path', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabReplant).click();
    await page.locator('button[data-path="fox"]').click();
    await expect(page.locator('button[data-path="fox"]')).toHaveAttribute('aria-pressed', 'true');
    expect((await g.stored())!.run.path).toBe('fox');
  });

  test('Satchel: wearing the spare bow (OP-013) stores it in the bow pocket', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabSatchel).click();
    await page.locator(`#sat-grid [data-uid="${UIDS.spareBow}"]`).click();
    await page.getByRole('button', { name: STR.equip, exact: true }).click();
    await expect.poll(async () => (await g.stored())!.meta.loot.equipped.bow).toBe(UIDS.spareBow);
  });

  test('Deeds: wearing the earned title (OP-019) stores it', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabDeeds).click();
    await page.locator('[data-wear="first_blood"]').click();
    await expect.poll(async () => (await g.stored())!.meta.ach.title).toBe('first_blood');
  });

  test('March again (OP-027) returns to the field with a standing run, stored with the prestige counted', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await expect(g.campGo).toHaveText(STR.campGo);
    await g.campGo.click();
    expect(await g.mode()).toBe('run');
    await expect(g.fallen).toBeHidden();
    await expect.poll(() => g.toastsSeen()).toContain(STR.replanted(0));
    const s = (await g.stored())!;
    expect(s.run.fallen).toBe(false);
    expect(s.meta.prestiges).toBe(1);
    expect(s.run.wave).toBeLessThan(FLOW.fallenWave);
  });

  test('the Replant tab names its button "Replant"; every other tab says "March again"', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    await g.tab(STR.tabReplant).click();
    await expect(g.campGo).toHaveText(STR.replantBtn);
    await g.tab(STR.tabSatchel).click();
    await expect(g.campGo).toHaveText(STR.campGo);
  });

  // Negative variant (wrong state) and parity, hidden control: no Heartwood banked, so the buy is disabled and nothing is stored
  test('with no Heartwood the Heartwood buttons are disabled and the stored ranks stay empty', async ({ page }) => {
    const save = campReady(); save.meta.heartwood = 0;
    const g = await toGrovePage(page, save);
    await g.tab(STR.tabReplant).click();
    await expect(page.locator('[data-hw="hw_dawn"]')).toBeDisabled();
    expect((await g.flushAndRead())!.meta.hwLevels).toEqual({});
  });

  test('with no starlight the Grove buy button is disabled and the stored tree is unchanged', async ({ page }) => {
    const save = campReady(); save.run.starlight = 0;
    const g = await toGrovePage(page, save);
    await expect(g.buyNode).toBeDisabled();
    expect((await g.flushAndRead())!.run.levels.sharp).toBeUndefined();
  });

  // Parity, hidden control: a standing run never shows the Grove page (server refusals: the matrix rows named above)
  test('on a standing run the Grove page, its tabs and March again are not on screen', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
    for (const t of [STR.tabGrove, STR.tabSatchel, STR.tabCamp, STR.tabReplant, STR.tabDeeds]) await expect(g.tab(t)).toBeHidden();
    await expect(g.campGo).toBeHidden();
    await expect(g.buyNode).toBeHidden();
  });

  // F-038, UI half: without the Heirloom node the satchel hides "Make heirloom" (OP-015 still accepts it, matrix rows F-038)
  test('F-038 the satchel offers no "Make heirloom" on a worn item without the Heirloom node (current)', async ({ page }) => {
    const save = heirloomReady(); save.meta.hwLevels = {};
    const g = await toGrovePage(page, save);
    await g.tab(STR.tabSatchel).click();
    await page.locator(`#sat-worn [data-uid="${UIDS.wornQuiver}"]`).click();
    await expect(page.locator('#sat-detail')).toBeVisible();
    await expect(page.getByRole('button', { name: STR.heirloom })).toHaveCount(0);
  });

  test('with the Heirloom node, "Make heirloom" on the worn quiver (OP-015) stores the heirloom', async ({ page }) => {
    const g = await toGrovePage(page, heirloomReady());
    await g.tab(STR.tabSatchel).click();
    await page.locator(`#sat-worn [data-uid="${UIDS.wornQuiver}"]`).click();
    await page.getByRole('button', { name: STR.heirloom }).click();
    await expect.poll(async () => (await g.stored())!.meta.loot.heirloom).toBe(UIDS.wornQuiver);
  });

  // F-042: the panel title shows only tab names, never STR.campTitle, and the fallen overlay never shows STR.fallenBtn (current).
  // The same words "Replant the grove" are the Replanted achievement's rule on the Deeds tab, so the check is scoped to the overlay
  test('F-042 the panel title never reads "Between runs" and "Replant the grove" never appears (current)', async ({ page }) => {
    const g = await toGrovePage(page, campReady());
    for (const t of [STR.tabGrove, STR.tabSatchel, STR.tabCamp, STR.tabReplant, STR.tabDeeds, STR.tabSettings]) {
      await g.tab(t).click();
      await expect(g.panelTitle).toHaveText(t);
      await expect(g.panelTitle).not.toHaveText(STR.campTitle);
    }
    await expect(g.fallen.getByText(STR.fallenBtn)).toHaveCount(0);
  });
  // F-042: each of the two strings is either removed from STR or shown where it was meant to be (intended)
  test.fail('F-042 "Between runs" and "Replant the grove" are shown, or no longer defined (intended)', async ({ page }) => {
    const strings = STR as unknown as Record<string, unknown>;
    const g = new GamePage(page);
    await g.seed(campReady());
    await g.open();
    if (typeof strings.fallenBtn === 'string') await expect(g.fallen.getByText(strings.fallenBtn)).toBeVisible();
    await g.toGrove.click();
    if (typeof strings.campTitle === 'string') await expect(g.panelTitle).toHaveText(strings.campTitle);
  });
});
