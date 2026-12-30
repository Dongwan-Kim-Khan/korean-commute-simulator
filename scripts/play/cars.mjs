// car after car of the endless train, each by itself, the bot in it: which ones never come to an end?   node cars.mjs <seed> [real sec] [skill] [first car] [last car] [part of the theme]
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [seed = '1', most = '200', skill = '0.85', lo = '4', hi = '26', theme = ''] = process.argv.slice(2);
const g = await open({ q: `&day=inf&fresh&nostory&lock=0&lite=1&seed=${seed}`, w: 960, h: 540 });
await g.page.evaluate((s) => window.__THREE_GAME_TEST_HOOKS__.seed(s), +seed * 977 + 5);
await install(g, { skill: +skill, fast: 3, jumpy: 0.2, seed: +seed }); await g.dbg('god', true);
const t0 = Date.now(); let n = 0; let bad = 0; let i = +lo; const took = [];
while (Date.now() - t0 < +most * 1000) {
  // (not the car before a boss either: what the boss had planned would go on in the next leap)
  while (i % 4 > 1) i += 1; if (i > +hi) i = +lo; const at = i; i += 1;
  await g.page.evaluate(async ([k, theme]) => { const D = window.__TOEGEUN_DEBUG__; for (let q = 0; q < 80; q += 1) { D.leap(k); if (!theme || String(D.zone().sub).includes(theme)) break; await new Promise((ok) => setTimeout(ok, 30)); } window.__T__ = D.time(); }, [at, theme]); await g.wait(300); n += 1; let done = false;
  while (Date.now() - t0 < (+most + 60) * 1000) {
    await g.wait(250);
    const s = await g.page.evaluate((k) => { const D = window.__TOEGEUN_DEBUG__; const z = D.zone(); return { at: z.at, left: z.left, cr: !!z.crush?.on, phase: z.phase, t: D.time() - window.__T__, sub: z.sub, ph: window.__THREE_GAME_DIAGNOSTICS__.phase }; }, at);
    if (s.ph !== 'play') { console.log('over', s); break; }
    if (s.at !== at || (s.left === 0 && !s.cr && s.phase !== 'fight')) { took.push(s.t); done = true; break; }
    if (s.t > 80) { bad += 1; const f = `st38_${seed}_${n}`;
      const d = await g.page.evaluate((k) => { const D = window.__TOEGEUN_DEBUG__; const me = D.body(); const near = (r) => r === `train-${k}` || r === `train-${k - 1}` || r === `train-${k - 1}-gate`; return { zone: { ...D.zone(), cars: 0 }, me: { x: me.x, z: me.z, y: me.y, move: me.move, hp: me.hp }, foes: D.foes().filter((q) => near(q.room) && q.st !== 'ko'), people: D.people().filter((q) => near(q.room) && q.state !== 'seated').length }; }, at);
      console.log(`LONG car ${at + 1} "${s.sub}" left ${s.left}`, JSON.stringify(d.zone).slice(0, 260), '\n   me', JSON.stringify(d.me), 'people', d.people); for (const q of d.foes) console.log('   ', JSON.stringify(q)); await g.shot(f); break; }
  }
}
took.sort((a, b) => a - b); console.log(`seed ${seed}: ${n} cars, ${bad} never ended; sec per car median ${took[took.length >> 1]?.toFixed(0)} max ${took.at(-1)?.toFixed(0)}`); await g.close(); process.exit(0);
