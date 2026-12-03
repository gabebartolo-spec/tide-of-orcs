/** Journey 1, boot and load (`docs/flows/user-flow.md` §1), UI flow layer (intake:testing-user-flows). Each test seeds the
 *  stored save, loads the production build and checks the first screen, then re-reads storage. The backend half is
 *  `test/integration/flows/boot-and-load.test.ts`. Findings: F-035 (nothing on screen says saves are blocked after a failed
 *  load), F-026 (a save with a partial nested object stops the page at boot). */
import { expect, test } from '@playwright/test';
import { STR } from '../../../src/data/strings';
import { SAVE_KEY } from '../../../src/save/storage';
import { FLOW, UNREADABLE_SAVE, fallen, partialNested, standingAt } from '../../helpers/flowSaves';
import { GamePage } from './gamePage';

/** Any visible text about saving: what a notice that saves are blocked would have to say. */
const SAVE_WORDS = /\bsav(e|es|ed|ing)\b/i;

test.describe('journey 1: boot and load', () => {
  test('with no save, the field opens at wave 1 in run mode with no Grove page and no page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const g = new GamePage(page);
    await g.open();
    await expect(g.wave).toHaveText('1');
    expect(await g.mode()).toBe('run');
    await expect(g.fallen).toBeHidden();
    await expect(g.tab(STR.tabGrove)).toBeHidden();
    await expect(g.campGo).toBeHidden();
    expect((await g.flushAndRead())!.run.wave).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a stored standing run opens at its wave', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
    await expect(g.fallen).toBeHidden();
  });

  test('a stored fallen run opens on the field with the fallen overlay and its fall title', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(fallen(0));
    await g.open();
    await expect(g.fallen).toBeVisible();
    await expect(g.fallenTitle).toHaveText(STR.fallenTitle);
    expect(await g.mode()).toBe('run');
  });

  // Parity, offered action changes state: a settings change (OP-034) is stored and shown after a reload
  test('a number-format change is stored and still chosen after a reload', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await page.locator('#set-num').selectOption('sci');
    expect((await g.stored())!.settings.numberFormat).toBe('sci');
    await g.reload();
    await g.openSettings();
    await expect(page.locator('#set-num')).toHaveValue('sci');
  });

  // Negative variant (load-failed save state): a failed load starts a fresh game whose changes are never stored
  test('F-035 an unreadable save boots a fresh game whose setting change is lost on reload', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(UNREADABLE_SAVE);
    await g.open();
    await expect(g.wave).toHaveText('1');
    await expect(g.settingsButton).toHaveText(STR.tabSettings);
    expect(await g.backup()).toBe(UNREADABLE_SAVE);
    await g.openSettings();
    await page.locator('#set-num').selectOption('sci');
    await g.reload();
    expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBe(UNREADABLE_SAVE);
    await g.openSettings();
    await expect(page.locator('#set-num')).toHaveValue('short');
  });
  // F-035: after a failed load the screen says saves are blocked (director, 3 Dec: banner with Export, Import, Wipe)
  test('F-035 an unreadable save boots with a visible notice that the game is not being saved', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(UNREADABLE_SAVE);
    await g.open();
    await expect(page.getByText(SAVE_WORDS).filter({ visible: true }).first()).toBeVisible();
  });
  // F-035: the banner's Wipe arms the Settings wipe; once confirmed, saving works and the banner is gone
  test('F-035 the save-blocked banner offers Export, Import and Wipe, and leaves once a wipe unblocks saving', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(UNREADABLE_SAVE);
    await g.open();
    const banner = page.locator('#save-block');
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button')).toHaveText([STR.exportBtn, STR.importBtn, STR.saveBlockWipe]);
    await banner.getByRole('button', { name: STR.saveBlockWipe }).click();
    expect(await g.mode()).toBe('settings');
    await banner.getByRole('button', { name: STR.saveBlockWipe }).click();
    await expect(banner).toBeHidden();
  });

  // F-026: the same save boots a playable game, fresh or repaired (intended)
  test('F-026 a stored save missing meta.ach.earned still boots to a working field', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const g = new GamePage(page);
    await g.seed(partialNested());
    await page.goto('./');
    await expect(g.settingsButton).toHaveText(STR.tabSettings);
    expect(errors).toEqual([]);
  });
});
