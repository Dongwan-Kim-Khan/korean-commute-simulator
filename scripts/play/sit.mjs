// sits down right after the last boss, before the game asks for it: does the day end all the same?   node sit.mjs <fri|mon> <stay|up|early|wait>
import { open } from './lib.mjs'; import { install } from './bot.mjs';
const [day = 'fri', how = 'stay'] = process.argv.slice(2);
const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&lite=1&seed=2&from=${day === 'fri' ? 'car-7' : 'boss'}`, w: 640, h: 360 });
await install(g, { skill: 0.9, fast: 2, seed: 2 }); await g.dbg('god', true);
const st = () => g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; const z = D.zone(); return { ph: window.__THREE_GAME_DIAGNOSTICS__.phase, zp: z.phase, t: +D.time().toFixed(1), cine: D.cine().on, foes: D.foes().filter((f) => f.awake && f.st !== 'ko').length, sitting: D.sitting?.(), b: D.body(), obj: D.objective(), guide: D.guide() }; });
let s = await st(); const t0 = Date.now(); let worn = 0;
while (Date.now() - t0 < 150000) { s = await st(); if (s.ph !== 'play') break; if (day === 'fri' ? s.zp !== 'boss' && s.zp !== 'enter' : s.zp !== 'boss' && s.zp !== 'car') break; if (s.foes > 0 && Date.now() - worn > 4000) { worn = Date.now(); await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.worn(0.03)); } if (day === 'mon' && s.foes === 0 && worn) break; await g.wait(100); }
console.log('beaten', JSON.stringify(s));
while (s.cine && Date.now() - t0 < 170000) { await g.wait(60); s = await st(); }
await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; D.bot(null); D.fast(1); for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space', 'KeyF', 'KeyC']) window.dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true })); });
const seat = await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; const b = D.body(); const l = D.seatKinds().filter((q) => q.kind === 'free' || q.kind === 'bench').sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x)); const q = l[0]; if (q) D.teleport(q.x, q.z > 0 ? 0.8 : -0.8); return q; });
console.log('seat', JSON.stringify(seat));
let up = false; let was = '';
const t1 = Date.now();
while (Date.now() - t1 < (how === 'wait' ? 40000 : 26000)) {
  s = await st(); const line = `${s.zp} ${s.ph} x${s.b.x} z${s.b.z} ${s.b.move} ${s.obj} guide ${s.guide ? s.guide.x.toFixed(1) + ',' + s.guide.z.toFixed(1) : '-'}`;
  if (line !== was) { console.log(`${((Date.now() - t1) / 1000).toFixed(1)}s`.padStart(6), line); was = line; }
  if (s.ph !== 'play') break;
  if (how === 'early' && !up && s.zp === 'after' && Math.abs(s.b.z) > 1.2) { up = true; await g.page.keyboard.down('KeyW'); await g.wait(90); await g.page.keyboard.up('KeyW'); await g.page.evaluate((q) => window.__TOEGEUN_DEBUG__.teleport(q.x, q.z > 0 ? 0.8 : -0.8), seat); console.log('       up again, in front of the same seat'); }
  if (how === 'up' && !up && (s.zp === 'seat')) { up = true; await g.wait(800); await g.page.keyboard.down('KeyW'); await g.wait(250); await g.page.keyboard.up('KeyW'); const at = await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; const w = D.guide(); if (w) D.teleport(w.x, w.z > 0 ? 0.8 : -0.8); return w; }); console.log('       up, in front of', JSON.stringify(at)); }
  await g.wait(200);
}
console.log(`${day} ${how}: ${s.ph === 'won' ? 'OK' : 'NOT ENDED'}`); await g.page.screenshot({ path: `shots/sit_${day}_${how}.png` }); await g.close(); process.exit(0);
