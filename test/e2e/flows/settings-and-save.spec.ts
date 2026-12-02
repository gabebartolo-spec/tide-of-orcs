/** Journey 5, settings and the save (`docs/flows/user-flow.md` §5), UI flow layer (intake:testing-user-flows). The header
 *  Settings button, export, import (two presses) and wipe (two presses), each re-read from storage. The backend half is
 *  `test/integration/flows/settings-and-save.test.ts`. Finding: F-048 (UI half: the import toast when the save is not stored;
 *  the backend half is `test/integration/owasp/a10-exceptional.test.ts`). */
import { expect, test } from '@playwright/test';
import { STR } from '../../../src/data/strings';
import { FLOW, fallen, standingAt } from '../../helpers/flowSaves';
import { GamePage } from './gamePage';

/** Decodes an exported save string the way the import does: base64 of the save JSON. */
const decode = (blob: string): { run: { wave: number } } => JSON.parse(Buffer.from(blob, 'base64').toString('utf8'));
/** The export string for `save`, made the same way `src/save/storage.ts::exportSave` makes it. */
const encode = (save: unknown): string => Buffer.from(JSON.stringify(save), 'utf8').toString('base64');

test.describe('journey 5: settings and the save', () => {
  test('the header Settings button opens Settings, and "Back to the field" returns to the run', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    expect(await g.mode()).toBe('settings');
    await g.backToField.click();
    expect(await g.mode()).toBe('run');
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
  });

  test('Export (OP-031) fills the box with the current save', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await g.exportButton.click();
    const blob = await g.saveBox.inputValue();
    expect(decode(blob).run.wave).toBe(FLOW.savedWave);
  });

  // Parity, offered action changes state: an import (OP-032) replaces the game and is stored at once
  test('importing a standing run shows it, toasts, and stores it', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await g.importString(encode(standingAt(FLOW.pullBackWave)));
    await expect.poll(() => g.toastsSeen()).toContain(STR.imported);
    await expect(g.wave).toHaveText(String(FLOW.pullBackWave));
    expect((await g.stored())!.run.wave).toBe(FLOW.pullBackWave);
  });

  test('importing a fallen run opens the Grove page and stores the fallen run', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await g.importString(encode(fallen(0)));
    await expect.poll(() => g.toastsSeen()).toContain(STR.imported);
    expect(await g.mode()).toBe('camp');
    expect((await g.stored())!.run.fallen).toBe(true);
  });

  // Parity, offered action changes state: two presses of Wipe (OP-033) start a fresh game and remove the save
  test('pressing Wipe twice starts a fresh game at wave 1 and removes the stored save', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await g.wipe();
    await expect.poll(() => g.toastsSeen()).toContain(STR.freshDawn);
    expect(await g.mode()).toBe('run');
    await expect(g.wave).toHaveText('1');
    expect(await g.stored()).toBeNull();
  });

  // Negative variant (bad input): an unreadable import string is refused and nothing changes
  test('importing an unreadable string toasts the error and leaves the game and the stored save unchanged', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    const before = await g.flushAndRead();
    await g.importString('not a save');
    await expect.poll(() => g.toastsSeen()).toContain(STR.importBad);
    await g.backToField.click();
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
    expect((await g.stored())!.run.wave).toBe(before!.run.wave);
  });

  // Negative variant (confirmation not given): one press of Wipe only arms it
  test('one press of Wipe asks for a second press and keeps the save', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.openSettings();
    await g.wipeButton.click();
    await expect(g.wipeButton).toHaveText(STR.wipeConfirm);
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
    expect((await g.stored())!.run.wave).toBe(FLOW.savedWave);
  });

  // F-048, UI half: when the browser does not store the imported save, the toast still reads "Save imported" (current)
  test('F-048 an import the browser does not store still toasts "Save imported", and a reload brings the old run back (current)', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.refuseSaveWritesAfterLoad();
    await g.reload();
    await g.openSettings();
    await g.importString(encode(standingAt(FLOW.pullBackWave)));
    await expect.poll(() => g.toastsSeen()).toContain(STR.imported);
    await expect(g.wave).toHaveText(String(FLOW.pullBackWave));
    expect((await g.stored())!.run.wave).toBe(FLOW.savedWave);
    await g.reload();
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
  });
  // F-048: an import that was not stored is reported as not stored (intended)
  test.fail('F-048 an import the browser does not store is not reported as imported (intended)', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await g.refuseSaveWritesAfterLoad();
    await g.reload();
    await g.openSettings();
    await g.importString(encode(standingAt(FLOW.pullBackWave)));
    await expect.poll(() => g.toastsSeen()).toContainEqual(expect.stringMatching(new RegExp(`^(${STR.imported}|${STR.importBad})$`)));
    expect(await g.toastsSeen()).not.toContain(STR.imported);
  });
});
