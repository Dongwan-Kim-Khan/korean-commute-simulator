// Every boss of the endless train in its own car, as in a real run: comes in, is worn down, falls, the door opens, on to the next car.
//   node stars.mjs [ids, or all] [skill] [fast]      (nobody gets hurt: this is about getting stuck, not about winning)
import { open } from './lib.mjs';
import { install } from './bot.mjs';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../src/game/stars.ts', import.meta.url), 'utf8');
const ALL = /TRAIN_STARS = \[([^\]]+)\]/.exec(src)[1].match(/\w+/g);
const [ids = 'all', skill = '0.75', fast = '3'] = process.argv.slice(2);
const list = ids === 'all' ? ALL : ids.split(',');
const g = await open({ q: '&day=inf&fresh&nostory&lock=0&lite=1&seed=7', w: 960, h: 540 });
await install(g, { skill: +skill, fast: +fast, jumpy: 0.1, seed: 5 });
let bad = 0;
for (const id of list) {
  await g.page.evaluate((id) => {
    const D = window.__TOEGEUN_DEBUG__; D.god(true); D.leap(3, id);
    const w = { id, t0: D.time(), awake: 0, k: 0, lo: 99, hi: -99, me0: 99, me1: -99, blows: 0, won: 0, next: 0, shut: 0, rooms: new Set() };
    window.__W__ = w; clearInterval(window.__I__);
    window.__I__ = setInterval(() => {
      const z = D.zone(); const t = D.time() - w.t0; const b = D.body(); const x0 = 3 * 16.6; const f = D.foes().find((q) => q.style === 'boss');
      if (z.at === 4) { if (!w.next) { w.next = t; clearInterval(window.__I__); } return; }
      if (z.phase === 'clear' && !w.won) w.won = t;
      if (f && f.st !== 'ko' && !D.cine().on) { if (f.awake) { w.awake ||= t; } if (w.awake) { w.lo = Math.min(w.lo, f.x - x0); w.hi = Math.max(w.hi, f.x - x0); w.me0 = Math.min(w.me0, b.x - x0); w.me1 = Math.max(w.me1, b.x - x0); w.rooms.add(f.room); } }
      if (w.awake && t - w.awake > 5 && w.k === 0) { w.k = 1; D.worn(0.34); }
      if (w.awake && t - w.awake > 12 && w.k === 1) { w.k = 2; D.worn(0.05); }
      if (w.k === 2 && f && f.hp > 0 && t - w.awake > 26) { w.k = 3; D.worn(0.02); }
    }, 40);
  }, id);
  const t0 = Date.now(); let w;
  for (;;) {
    await g.wait(250);
    w = await g.page.evaluate(() => ({ ...window.__W__, rooms: [...window.__W__.rooms], now: window.__TOEGEUN_DEBUG__.time() - window.__W__.t0, ph: window.__THREE_GAME_DIAGNOSTICS__.phase }));
    if (w.next || w.now > 75 || w.ph !== 'play' || Date.now() - t0 > 60000) break;
  }
  const r = (v) => (+v).toFixed(1);
  const ok = w.next > 0; if (!ok) { bad += 1; await g.shot(`stars_${id}`); }
  console.log(`${ok ? 'ok   ' : 'STUCK'} ${id.padEnd(7)} awake ${r(w.awake)} beaten ${r(w.won)} next car ${r(w.next)} | boss ${r(w.lo)}..${r(w.hi)} me ${r(w.me0)}..${r(w.me1)} | ${w.rooms.join(' ')}${ok ? '' : ' ' + JSON.stringify(await g.page.evaluate(() => ({ z: window.__TOEGEUN_DEBUG__.zone(), f: window.__TOEGEUN_DEBUG__.foes().filter((q) => q.style === 'boss'), b: window.__TOEGEUN_DEBUG__.body(), c: window.__TOEGEUN_DEBUG__.cine() }))).slice(0, 1500)}`);
}
console.log(`${list.length - bad} of ${list.length}`);
await g.close(); process.exit(0);
