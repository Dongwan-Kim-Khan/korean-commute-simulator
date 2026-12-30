// Does the picture stop for a moment when a boss comes in, loses his temper, is finished off? Walks in from the car before, at full size.
//   node perfstars.mjs [ids, or all] [w] [h]        run it with nothing else going on
import { open } from './lib.mjs';
import { install } from './bot.mjs';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../src/game/stars.ts', import.meta.url), 'utf8');
const ALL = /TRAIN_STARS = \[([^\]]+)\]/.exec(src)[1].match(/\w+/g);
const [ids = 'all', w = '1920', h = '1080'] = process.argv.slice(2);
const list = ids === 'all' ? ALL : ids.split(',');
const g = await open({ q: '&day=inf&fresh&nostory&lock=0&seed=7', w: +w, h: +h });
await install(g, { skill: 0.85, fast: 1, jumpy: 0.1, seed: 5 });
await g.page.evaluate(() => {
  const P = (window.__P__ = { id: '', long: [], all: [], from: 1e9 }); let last = performance.now(); let was = {};
  const f = (t) => {
    const dt = t - last; last = t; const R = window.__THREE_GAME_DIAGNOSTICS__.renderer ?? {}; const now = { p: R.programs, g: R.geometries, t: R.textures };
    if (t > P.from) { P.all.push(dt); if (dt > 40) { const D = window.__TOEGEUN_DEBUG__; const b = D.foes().find((q) => q.who === P.id); P.long.push(`${Math.round(dt)}ms at ${D.time().toFixed(1) - 0} car ${D.zone().at} ${b ? `${b.st}/${b.mv} hp ${b.hp.toFixed(0)}` : 'nobody'}${D.cine().on ? ' film' : ''} prog+${now.p - was.p} geo+${now.g - was.g} tex+${now.t - was.t}`); } }
    was = now; requestAnimationFrame(f);
  }; requestAnimationFrame(f);
});
let sum = 0;
for (const id of list) {
  await g.page.evaluate((id) => {
    const D = window.__TOEGEUN_DEBUG__; const P = window.__P__; P.from = 1e9; P.long = []; P.all = []; P.id = id;
    D.god(true); D.leap(2, id); P.t0 = D.time(); P.awake = 0; P.k = 0; P.next = 0;
    setTimeout(() => (P.from = performance.now()), 1800);
    clearInterval(window.__I__);
    window.__I__ = setInterval(() => {
      const z = D.zone(); const t = D.time() - P.t0; const f = D.foes().find((q) => q.who === P.id);
      if (z.at === 2 && t > 2) D.empty('awake');
      if (z.at === 4) { P.next ||= t; return; }
      if (f?.awake) P.awake ||= t;
      if (P.awake && t - P.awake > 5 && P.k === 0) { P.k = 1; D.worn(0.34); }
      if (P.awake && t - P.awake > 10 && P.k === 1) { P.k = 2; D.worn(0.05); }
      if (P.k === 2 && f && t - P.awake > 20) { P.k = 3; D.worn(0.02); }
    }, 60);
  }, id);
  const t0 = Date.now(); let s;
  for (;;) { await g.wait(400); s = await g.page.evaluate(() => ({ next: window.__P__.next, ph: window.__THREE_GAME_DIAGNOSTICS__.phase })); if (s.next || s.ph !== 'play' || Date.now() - t0 > 75000) break; }
  await g.wait(700);
  const r = await g.page.evaluate(() => { const a = window.__P__.all.slice().sort((x, y) => x - y); return { fps: (1000 * a.length) / a.reduce((x, y) => x + y, 0), p99: a[Math.floor(a.length * 0.99)], worst: a.at(-1), long: window.__P__.long }; });
  sum += r.long.filter((q) => parseInt(q) > 55).length;
  console.log(`${id.padEnd(7)} ${r.fps.toFixed(0)} fps p99 ${r.p99.toFixed(0)} worst ${r.worst.toFixed(0)}${s.next ? '' : ' (not over)'} ${r.long.join(' | ')}`);
}
console.log('over 55 ms:', sum);
await g.close(); process.exit(0);
