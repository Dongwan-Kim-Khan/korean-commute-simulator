// everybody beside each other, from all sides (lineup.html, npm run dev has to be running):   node scripts/lineup.mjs [name]
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chromium', args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] });
const page = await (await browser.newContext({ viewport: { width: 1400, height: 760 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const tag = process.argv[2] ?? 'v2';
for (const [q, name] of [['', `lineup_${tag}`], ['?glance=1', `lineup_${tag}_glance`], ['?close=1', `lineup_${tag}_close`], ['?close=1&glance=1&cx=0.4', `lineup_${tag}_close_glance`], ['?walk=1&still=1&side=1', `lineup_${tag}_walk`], ['?close=1&walk=1&still=1&side=1&cx=-1.2', `lineup_${tag}_walk_close`], ['?sit=1&arms=1', `lineup_${tag}_sit_arms`]]) {
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5190}/lineup.html` + q);
  await page.waitForFunction(() => (window.__frame ?? 0) > 20);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `artifacts/shots/${name}.png` });
}
console.log('errors', JSON.stringify(errs));
await browser.close();
