// one picture of the running game (npm run dev):   node scripts/snap.mjs <file.png> <query> [w h] [js to run after loading] [ms to wait]
import { chromium } from '@playwright/test';
const [out, q, w = '1280', h = '720', js = '', waitMs = '2500'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chromium', args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] });
const mobile = Number(w) < 500;
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5190}/` + q);
await page.waitForTimeout(1800);
if (js) await page.evaluate(js);
await page.waitForTimeout(+waitMs);
await page.screenshot({ path: out });
const d = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
console.log(out.split('/').pop(), 'calls', d?.renderer?.calls, 'tris', d?.renderer?.triangles, 'fps', d?.fps?.toFixed(0), JSON.stringify(errs));
await browser.close();
