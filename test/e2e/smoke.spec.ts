/** E2E layer smoke test (intake:testing-setup): the production build loads in Chromium from the loopback preview server,
 *  draws the battlefield canvas and shows the HUD at wave 1 on a fresh (empty) storage, with no uncaught page error. */
import { expect, test } from '@playwright/test';

test('the game screen loads: canvas drawn, HUD at wave 1, no page errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page).toHaveTitle("Let's Hunt Some Orc!");
  const canvas = page.locator('canvas#game');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box!.width).toBeGreaterThan(0);
  expect(box!.height).toBeGreaterThan(0);
  await expect(page.locator('#st-wave')).toHaveText('1');
  expect(errors).toEqual([]);
});
