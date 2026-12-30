// how smooth is the way from the title into a day: node start.mjs <day>
import { open } from './lib.mjs';
const day = process.argv[2] ?? 'thu';
const g = await open({ q: `&day=${day}&fresh&lock=0&seed=4`, start: false });
await g.wait(3000);
await g.shot(`start_${day}_0`);
await g.page.evaluate(() => { window.__L = []; let last = performance.now(); const f = (t) => { const d = t - last; last = t; if (d > 60) window.__L.push([Math.round(t), Math.round(d), window.__THREE_GAME_DIAGNOSTICS__.phase]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
await g.page.click('#btn-start');
const t0 = Date.now();
await g.wait(1200); await g.shot(`start_${day}_1`);
// through the chats
for (let i = 0; i < 40; i += 1) { const ph = await g.page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.phase); if (ph === 'play') break; await g.page.mouse.click(640, 500); await g.wait(150); }
console.log('play after', Date.now() - t0);
await g.wait(800); await g.shot(`start_${day}_2`);
await g.wait(5000); await g.shot(`start_${day}_3`);
console.log(JSON.stringify(await g.page.evaluate(() => window.__L)));
console.log(JSON.stringify(await g.page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.perf)));
await g.close();
