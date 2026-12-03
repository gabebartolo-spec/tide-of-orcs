/** Page object for the user-journey specs (intake:testing-user-flows). The production build exposes no handle on the game
 *  (`window.__tide` is dev-only), so a spec reads game state the way the game keeps it: the stored save in `localStorage`. An
 *  action that does not save by itself (a Grove buy, a boss summon, Pull back) is flushed with the app's own `pagehide` save
 *  trigger (`src/saveTriggers.ts::bindSaveTriggers`); no app code is touched. Saves are seeded once per test with an init script
 *  gated by `sessionStorage`, so a reload keeps whatever the game itself stored. Journeys: `docs/flows/user-flow.md`. */
import { expect, type Locator, type Page } from '@playwright/test';
import { SAVE_BACKUP_KEY, SAVE_KEY } from '../../../src/save/storage';
import type { Save } from '../../../src/save/schema';
import { STR } from '../../../src/data/strings';
import { CAMP_SCENE, CAMP_SPOTS } from '../../../src/data/presentation';
import type { BuildingId } from '../../../src/data/camp';

/** `sessionStorage` keys the init scripts use: one marks the seed as done, one makes the browser refuse save writes. */
const SEEDED = 'flows-seeded';
const REFUSE = 'flows-refuse-save-writes';

export class GamePage {
  readonly canvas: Locator;
  readonly wave: Locator;
  readonly kills: Locator;
  readonly toast: Locator;
  readonly settingsButton: Locator;
  readonly pullBack: Locator;
  readonly bossButton: Locator;
  readonly fallen: Locator;
  readonly fallenTitle: Locator;
  readonly toGrove: Locator;
  readonly panelTitle: Locator;
  readonly campGo: Locator;
  readonly backToField: Locator;
  readonly saveBox: Locator;
  readonly exportButton: Locator;
  readonly importButton: Locator;
  readonly wipeButton: Locator;
  readonly volume: Locator;
  readonly buyNode: Locator;

  constructor(readonly page: Page) {
    this.canvas = page.locator('canvas#game');
    this.wave = page.locator('#st-wave');
    this.kills = page.locator('#st-kills');
    // By id: the Settings sliders' <output> readouts are role=status too.
    this.toast = page.locator('#toast');
    this.settingsButton = page.getByRole('button', { name: STR.tabSettings, exact: true });
    // The Pull back button's label is the same word as the Replant tab and button, so it is found by id.
    this.pullBack = page.locator('#btn-pullback');
    this.bossButton = page.locator('#dep-boss');
    this.fallen = page.locator('#fallen');
    this.fallenTitle = page.locator('#fallen-title');
    this.toGrove = page.getByRole('button', { name: STR.fallenToCamp });
    this.panelTitle = page.locator('#camp-title');
    this.campGo = page.locator('#camp-go');
    this.backToField = page.getByRole('button', { name: STR.campClose });
    this.saveBox = page.locator('#set-blob');
    this.exportButton = page.getByRole('button', { name: STR.exportBtn });
    this.importButton = page.locator('#btn-import');
    this.wipeButton = page.locator('#btn-reset');
    this.volume = page.locator('#set-vol');
    this.buyNode = page.locator('#buy-btn');
  }

  /** Puts `save` (a save object, or raw text) under the save key before the first page script runs, once per test. */
  async seed(save: Save | string): Promise<void> {
    const raw = typeof save === 'string' ? save : JSON.stringify(save);
    await this.page.addInitScript(([key, value, flag]) => {
      if (sessionStorage.getItem(flag)) return;
      localStorage.setItem(key, value); sessionStorage.setItem(flag, '1');
    }, [SAVE_KEY, raw, SEEDED] as const);
  }

  /** From the next page load on, the browser refuses every write to the save key, as a full or blocked storage does. Takes effect
   *  only after the seed above, which runs first. */
  async refuseSaveWritesAfterLoad(): Promise<void> {
    await this.page.evaluate((flag) => sessionStorage.setItem(flag, '1'), REFUSE);
    await this.page.addInitScript(([key, flag]) => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k: string, v: string): void {
        if (k === key && sessionStorage.getItem(flag)) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        set.call(this, k, v);
      };
    }, [SAVE_KEY, REFUSE] as const);
  }

  /** Opens the game and waits for the field and the first HUD refresh. Every toast text is logged from the first load, because an
   *  achievement toast can replace a toast before a test reads it (`toastsSeen`). */
  async open(): Promise<void> {
    await this.page.addInitScript(() => {
      const w = window as unknown as { flowToasts?: string[] };
      w.flowToasts = [];
      addEventListener('DOMContentLoaded', () => {
        const el = document.getElementById('toast'); if (!el) return;
        new MutationObserver(() => { if (el.textContent) w.flowToasts!.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
      });
    });
    await this.page.goto('./');
    await expect(this.canvas).toBeVisible();
    await expect(this.wave).not.toHaveText('');
  }

  /** The stored save, parsed, or null when the key is empty. */
  async stored(): Promise<Save | null> {
    const raw = await this.page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
    return raw === null ? null : (JSON.parse(raw) as Save);
  }
  /** The raw text under the backup key, or null. */
  backup(): Promise<string | null> { return this.page.evaluate((k) => localStorage.getItem(k), SAVE_BACKUP_KEY); }

  /** Fires the app's own `pagehide` save trigger, then returns the stored save. */
  async flushAndRead(): Promise<Save | null> {
    await this.page.evaluate(() => dispatchEvent(new Event('pagehide')));
    return this.stored();
  }

  /** Reloads the page (its `beforeunload` trigger saves first) and waits for the field. */
  async reload(): Promise<void> {
    await this.page.reload();
    await expect(this.canvas).toBeVisible();
  }

  /** Every toast text shown since this page load, oldest first. */
  toastsSeen(): Promise<string[]> { return this.page.evaluate(() => (window as unknown as { flowToasts?: string[] }).flowToasts ?? []); }

  /** Clicks the middle of building `id` in the Camp tab's scene canvas, mapping scene units to the canvas box the way
   *  `src/render/campScene.ts::CampScene.resize` does, which opens that building's card. */
  async clickBuilding(id: BuildingId): Promise<void> {
    const box = await this.page.locator('#campview').boundingBox();
    if (!box) throw new Error('camp canvas has no box');
    const S = CAMP_SCENE, k = Math.max(box.width / S.w, box.height / (S.bottom - S.top));
    const ox = (box.width - S.w * k) / 2 - S.x0 * k, oy = (box.height - (S.bottom - S.top) * k) / 2 - S.top * k;
    const p = CAMP_SPOTS[id];
    await this.page.mouse.click(box.x + ox + p.x * k, box.y + oy + (p.y - p.h / 2) * k);
  }

  /** The current mode and tab, from `body[data-mode]` and `body[data-tab]`. */
  mode(): Promise<string | undefined> { return this.page.evaluate(() => document.body.dataset.mode); }

  /** Rests the mouse over the middle of the field, where orcs cross the plain. */
  async aimAtFieldMiddle(): Promise<void> {
    const box = await this.canvas.boundingBox();
    if (!box) throw new Error('field canvas has no box');
    await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }

  /** A tab of the Grove page, by its label. */
  tab(name: string): Locator { return this.page.getByRole('tab', { name }); }

  /** Settings pane from the header (run mode): opens the floating Settings overlay. */
  async openSettings(): Promise<void> {
    await this.settingsButton.click();
    await expect(this.saveBox).toBeVisible();
  }

  /** Pastes `str` into the save box and presses Import twice (the first press arms it). */
  async importString(str: string): Promise<void> {
    await this.saveBox.fill(str);
    await this.importButton.click();
    await expect(this.importButton).toHaveText(STR.importConfirm);
    await this.importButton.click();
  }

  /** Presses Wipe twice (the first press arms it). */
  async wipe(): Promise<void> {
    await this.wipeButton.click();
    await expect(this.wipeButton).toHaveText(STR.wipeConfirm);
    await this.wipeButton.click();
  }
}
