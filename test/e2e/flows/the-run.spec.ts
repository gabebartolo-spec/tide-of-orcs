/** Journey 2, the run (`docs/flows/user-flow.md` §2), UI flow layer (intake:testing-user-flows). Aim-to-play (CLAUDE.md
 *  rule 2): with the mouse resting on the plain the elf fires and orcs die; with no aim it holds fire. These tests run in real
 *  time on the live frame loop, so their windows are seconds long: a ranked-up bow (`flowSaves.ts::strongBow`) lands its first
 *  aimed kill after about 18 s here. The backend half is `test/integration/flows/the-run.test.ts`; the boss refusals are matrix
 *  rows OP-021-boss-wave and OP-021-fallen in `test/integration/authorization/matrix.test.ts`. */
import { expect, test } from '@playwright/test';
import { STR } from '../../../src/data/strings';
import { FLOW, bossReady, standingAt, strongBow } from '../../helpers/flowSaves';
import { GamePage } from './gamePage';

/** Real-time budget for the live-loop steps; the test timeout leaves room for page load around it. */
const LIVE = 45_000;

test.describe('journey 2: the run', () => {
  test('resting the mouse on the plain makes the elf kill orcs', async ({ page }) => {
    test.setTimeout(LIVE + 30_000);
    const g = new GamePage(page);
    await g.seed(strongBow());
    await g.open();
    await g.aimAtFieldMiddle();
    await expect.poll(async () => Number(await g.kills.textContent()), { timeout: LIVE }).toBeGreaterThan(0);
    expect((await g.flushAndRead())!.meta.lifetimeKills).toBeGreaterThan(0);
  });

  // Negative variant: the same run with the mouse never on the field. The elf holds fire until the wall falls
  test('with no aim the elf holds fire: the run falls with no kills', async ({ page }) => {
    test.setTimeout(LIVE + 30_000);
    const g = new GamePage(page);
    await g.seed(strongBow());
    await g.open();
    await expect(g.fallen).toBeVisible({ timeout: LIVE });
    await expect(g.kills).toHaveText('0');
    expect((await g.flushAndRead())!.meta.lifetimeKills).toBe(0);
  });

  // Parity, offered action changes state: the boss button summons the boss wave (OP-021)
  test('with a boss ready, the boss button starts the boss wave and the save carries it', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(bossReady());
    await g.open();
    await expect(g.bossButton).toBeVisible();
    await expect(g.bossButton).toContainText(STR.summonBoss);
    await g.bossButton.click();
    await expect(g.bossButton).toContainText(STR.bossRunning);
    expect((await g.flushAndRead())!.run.boss).not.toBeNull();
  });

  // Parity, hidden control: with no boss ready the button is hidden, and the run has no boss (server refusal: OP-021 rows)
  test('with no boss ready the boss button is hidden and no boss wave runs', async ({ page }) => {
    const g = new GamePage(page);
    await g.seed(standingAt(FLOW.savedWave));
    await g.open();
    await expect(g.wave).toHaveText(String(FLOW.savedWave));
    await expect(g.bossButton).toBeHidden();
    expect((await g.flushAndRead())!.run.boss).toBeNull();
  });
});
