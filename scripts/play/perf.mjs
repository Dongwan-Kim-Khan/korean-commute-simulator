// node perf.mjs <day> <cpu slowdown> <seconds> [w] [h] [extra]   how smooth a day is, part by part, and where it stops for a moment
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [day = 'mon', rate = '1', secs = '170', w = '1920', h = '1080', extra = ''] = process.argv.slice(2);
const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=3${extra}`, w: +w, h: +h });
if (+rate > 1) { const c = await g.page.context().newCDPSession(g.page); await c.send('Emulation.setCPUThrottlingRate', { rate: +rate }); }
await install(g, { skill: 0.9, fast: 1, jumpy: 0.2, seed: 3 });
await g.page.evaluate(() => {
  const D = window.__TOEGEUN_DEBUG__; const P = (window.__P__ = { by: {}, long: [], scale: [] }); let last = performance.now(); let was = ''; let r0 = { p: 0, g: 0, t: 0, n: 0 };
  D.god(true);
  const f = (t) => {
    const dt = t - last; last = t; const R = window.__THREE_GAME_DIAGNOSTICS__.renderer ?? {}; const r1 = { p: R.programs, g: R.geometries, t: R.textures, n: D.people().length }; const z = D.zone?.() ?? {}; const tag = `${z.part ?? ''}${z.phase ?? ''}${z.at ?? ''}`;
    if (window.__THREE_GAME_DIAGNOSTICS__.phase === 'play') { (P.by[tag] ??= []).push(dt); if (dt > 55) P.long.push([+D.time().toFixed(1), tag, Math.round(dt), `prog+${r1.p - r0.p} geo+${r1.g - r0.g} tex+${r1.t - r0.t} ppl+${r1.n - r0.n}`]); }
    was = tag; r0 = r1; requestAnimationFrame(f);
  }; requestAnimationFrame(f);
  setInterval(() => { const q = window.__THREE_GAME_DIAGNOSTICS__; P.scale.push(q.quality?.scale ?? q.perf?.scale ?? 0); }, 5000);
});
const t0 = Date.now(); let end = '';
while (Date.now() - t0 < +secs * 1000) { await g.wait(1000); const ph = await g.page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.phase); if (ph !== 'play') { end = ph; break; } }
const r = await g.page.evaluate(() => window.__P__);
console.log(`== ${day} cpu/${rate} ${w}x${h} ${end || 'time up'}`);
for (const [k, a] of Object.entries(r.by)) { a.sort((x, y) => x - y); const s = a.reduce((x, y) => x + y, 0); console.log('  ', k.padEnd(12), `${(1000 * a.length / s).toFixed(0)} fps`, `median ${a[a.length >> 1].toFixed(1)}`, `p95 ${a[Math.floor(a.length * 0.95)].toFixed(1)}`, `worst ${a.at(-1).toFixed(0)}`, `${(s / 1000).toFixed(0)}s`); }
console.log('   long frames', JSON.stringify(r.long.slice(0, 60)));
console.log('   game log', JSON.stringify((await g.page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.perf?.longFrames ?? [])).slice(-40)));
console.log('   scale', JSON.stringify(r.scale), JSON.stringify(await g.page.evaluate(() => ({ q: window.__THREE_GAME_DIAGNOSTICS__.quality, r: window.__THREE_GAME_DIAGNOSTICS__.renderer }))));
await g.close();
