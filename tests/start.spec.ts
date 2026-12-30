import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

/** Is there a picture at all? Counts the colours on the canvas. */
function colours(png: PNG): number {
  const seen = new Set<string>();
  const step = Math.max(1, Math.floor((png.width * png.height) / 4096));
  for (let i = 0; i < png.width * png.height; i += step) {
    const o = i * 4;
    seen.add(`${png.data[o] >> 4},${png.data[o + 1] >> 4},${png.data[o + 2] >> 4}`);
  }
  return seen.size;
}

for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'inf', 'drill']) {
  test(`${day}: starts, shows something, and the player can walk`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));

    // fresh: whatever is saved in this browser is left alone; nostory: without the chat before the day
    await page.goto(`/?day=${day}&fresh&nostory&lock=0&seed=3`);
    await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.perf?.ready, null, { timeout: 60_000 });
    await page.click('#btn-start');
    await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.phase === 'play', null, { timeout: 60_000 });

    const where = () => page.evaluate(() => ({ ...window.__THREE_GAME_DIAGNOSTICS__!.player.position }));
    const from = await where();
    await page.keyboard.down('KeyW');
    await expect.poll(async () => { const at = await where(); return Math.hypot(at.x - from.x, at.z - from.z); }, { timeout: 20_000 }).toBeGreaterThan(0.3);
    await page.keyboard.up('KeyW');

    expect(colours(PNG.sync.read(await page.locator('#game-canvas').screenshot()))).toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });
}
