/** Journey 3, ending a run (`docs/flows/user-flow.md` §3), UI flow layer (intake:testing-user-flows). Pull back from wave 12,
 *  the wall falling on a live tick, the fallen overlay and its "To the grove" button. The backend half is
 *  `test/integration/flows/ending-a-run.test.ts`; Pull back's refusals are matrix rows OP-024-standing and OP-024-fallen in
 *  `test/integration/authorization/matrix.test.ts`. Finding: F-043 (a pulled-back run shows the fall title after a reload or an
 *  import). */
import { expect, test } from '@playwright/test';
import { STR } from '../../../src/data/strings';
import { FLOW, standingAt, weakWall } from '../../helpers/flowSaves';
import { GamePage } from './gamePage';

test.describe('journey 3: ending a run', () => {
  // Parity, offered action changes state: Pull back (OP-024) ends the run, and the overlay leads to the Grove page
  test('Pull back at wave 12 opens the overlay with the pulled-back title, stores a fallen run, and leads to the Grove tab', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.pullBackWave));
    await g.open();
    await expect(g.pullBack).toBeVisible();
    await expect(g.pullBack).toHaveText(STR.pullBack);
    await g.pullBack.click();
    await expect(g.fallen).toBeVisible();
    await expect(g.fallenTitle).toHaveText(STR.pulledTitle);
    await expect(g.pullBack).toBeHidden();
    const s = (await g.flushAndRead())!;
    expect(s.run.fallen).toBe(true);
    expect(s.run.barHp).toBeGreaterThan(0);
    await g.toGrove.click();
    expect(await g.mode()).toBe('camp');
    await expect(g.tab(STR.tabGrove)).toHaveAttribute('aria-selected', 'true');
    await expect(g.panelTitle).toHaveText(STR.tabGrove);
    await expect(g.campGo).toHaveText(STR.campGo);
  });

  // Negative variant (wrong state) and parity, hidden control: below wave 12 there is no Pull back (server refusal: OP-024-standing)
  test('at wave 11 Pull back is not offered and the stored run stays standing', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.belowPullBack));
    await g.open();
    await expect(g.wave).toHaveText(String(FLOW.belowPullBack));
    await expect(g.pullBack).toBeHidden();
    expect((await g.flushAndRead())!.run.fallen).toBe(false);
  });

  test('the wall falling on a live tick opens the overlay with the fall title and stores a fallen run with the wall at 0', async ({ page }) => {
    test.setTimeout(60_000);
    const g = new GamePage(page);
    await g.seed(weakWall(1));
    await g.open();
    await expect(g.fallen).toBeVisible({ timeout: 30_000 });
    await expect(g.fallenTitle).toHaveText(STR.fallenTitle);
    const s = (await g.flushAndRead())!;
    expect(s.run.fallen).toBe(true);
    expect(s.run.barHp).toBe(0);
  });

  test('Settings opened over the overlay returns to the field with the overlay still up', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.pullBackWave));
    await g.open();
    await g.pullBack.click();
    await expect(g.fallen).toBeVisible();
    await g.openSettings();
    expect(await g.mode()).toBe('settings');
    await g.backToField.click();
    expect(await g.mode()).toBe('run');
    await expect(g.fallen).toBeVisible();
  });

  // F-043: after a reload the pulled-back run shows the fall title (current)
  test('F-043 a pulled-back run shows the fall title after a reload (current)', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.pullBackWave));
    await g.open();
    await g.pullBack.click();
    await expect(g.fallenTitle).toHaveText(STR.pulledTitle);
    await g.reload();
    await expect(g.fallen).toBeVisible();
    await expect(g.fallenTitle).toHaveText(STR.fallenTitle);
  });
  // F-043: after an export and import the pulled-back run shows the fall title (current)
  test('F-043 a pulled-back run shows the fall title after it is exported and imported (current)', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.pullBackWave));
    await g.open();
    await g.pullBack.click();
    await g.openSettings();
    await g.exportButton.click();
    const blob = await g.saveBox.inputValue();
    await g.importString(blob);
    await expect.poll(() => g.toastsSeen()).toContain(STR.imported);
    // a fallen import opens the Grove page; the overlay under it has been re-titled
    expect(await g.mode()).toBe('camp');
    await expect(g.fallenTitle).toHaveText(STR.fallenTitle);
  });
  // F-043: a pulled-back run keeps its title after a reload (intended)
  test.fail('F-043 a pulled-back run keeps the pulled-back title after a reload (intended)', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.pullBackWave));
    await g.open();
    await g.pullBack.click();
    await expect(g.fallenTitle).toHaveText(STR.pulledTitle);
    await g.reload();
    await expect(g.fallenTitle).toHaveText(STR.pulledTitle);
  });
  // F-043: a wall that fell keeps the fall title after a reload, so a fix can't just show the pulled-back title for every save
  test('F-043 guard: a run whose wall fell still shows the fall title after a reload', async ({ page }) => {
    test.setTimeout(60_000);
    const g = new GamePage(page);
    await g.seed(weakWall(1));
    await g.open();
    await expect(g.fallen).toBeVisible({ timeout: 30_000 });
    await g.reload();
    await expect(g.fallenTitle).toHaveText(STR.fallenTitle);
  });
});
