// Pictures of the touch screen layout: title, first seconds, a fight.   node glass.mjs <out folder> [w] [h]
import { open } from './lib.mjs';
const [out, w = '393', h = '659', day = 'mon'] = process.argv.slice(2);
const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=3&touch`, mobile: [+w, +h], start: false, out });
const cdp = await g.page.context().newCDPSession(g.page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
await g.wait(1200);
await g.page.screenshot({ path: `${out}/title_${w}x${h}.png` });
console.log('phone', await g.page.evaluate(() => [window.__PHONE__, document.documentElement.className, innerWidth, innerHeight]));
await g.page.tap('#btn-start');
await g.page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 60000 });
await g.wait(2500);
await g.page.screenshot({ path: `${out}/play0_${w}x${h}.png` });
console.log('thumb', JSON.stringify(await g.dbg('thumb')), JSON.stringify(await g.dbg('body')));
// the left thumb pushes the stick up
const r = await g.page.evaluate(() => { const b = document.getElementById('stick').getBoundingClientRect(); const a = document.getElementById('btn-act').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width, a.left + a.width / 2, a.top + a.height / 2, a.width]; });
console.log('stick/btn', r.map((x) => Math.round(x)).join(' '));
const [sx, sy, sw, ax, ay] = r;
const b0 = await g.dbg('body');
await touch('touchStart', [{ x: sx, y: sy, id: 1 }]);
for (let i = 1; i <= 8; i += 1) { await touch('touchMove', [{ x: sx, y: sy - (sw * 0.4 * i) / 8, id: 1 }]); await g.wait(16); }
await g.wait(900);
await g.page.screenshot({ path: `${out}/walk_${w}x${h}.png` });
const b1 = await g.dbg('body');
console.log('walked', (b1.x - b0.x).toFixed(2), (b1.z - b0.z).toFixed(2));
// and the right one taps while the left one still pushes
await touch('touchStart', [{ x: sx, y: sy - sw * 0.4, id: 1 }, { x: ax, y: ay, id: 2 }]);
await g.wait(60);
await g.page.screenshot({ path: `${out}/tap_${w}x${h}.png` });
await touch('touchEnd', [{ x: sx, y: sy - sw * 0.4, id: 1 }]);
await g.wait(200);
await touch('touchEnd', []);
await g.wait(300);
console.log('after', JSON.stringify(await g.dbg('body')).slice(0, 300), JSON.stringify(await g.st()));
await g.close();
process.exit(0);
