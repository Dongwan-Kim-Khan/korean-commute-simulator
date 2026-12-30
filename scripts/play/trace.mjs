// What the browser does in the frames of the last blow: node trace.mjs <id> [finish] [w] [h]
//   walks into that boss's car, one hit from the end, and records everything from there until the name has gone
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [id = 'danso', way = '', w = '1920', h = '1080'] = process.argv.slice(2);
const g = await open({ q: '&day=inf&fresh&nostory&lock=0&seed=7', w: +w, h: +h });
await install(g, { skill: 0.85, fast: 1, jumpy: 0.1, seed: 5 });
await g.page.evaluate(([id, way]) => { const D = window.__TOEGEUN_DEBUG__; D.god(true); if (way) D.finish(way); D.leap(3, id); window.__K__ = 0; window.__I__ = setInterval(() => { const f = D.foes().find((q) => q.who === id); if (f?.awake && !window.__K__ && !D.cine().on) { window.__K__ = 1; D.worn(0.05); } }, 60); }, [id, way]);
const c = await g.page.context().newCDPSession(g.page);
for (let i = 0; i < 400; i += 1) { await g.wait(50); if (await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; return window.__K__ && D.cine().on && ['jump', 'hit'].includes(D.cine().want); })) break; }
const ev = []; c.on('Tracing.dataCollected', (d) => ev.push(...d.value));
await c.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'v8.execute', 'blink.user_timing', 'gpu', 'cc', 'viz'] } });
await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; let last = performance.now(); window.__F__ = []; const f = (t) => { const dt = t - last; last = t; if (dt > 26) { performance.mark(`long ${Math.round(dt)}`); window.__F__.push([Math.round(t), Math.round(dt), JSON.stringify(D.cine()), D.foes().find((q) => q.style)?.st]); } requestAnimationFrame(f); }; requestAnimationFrame(f); });
await g.wait(9000);
const done = new Promise((ok) => c.once('Tracing.tracingComplete', ok)); await c.send('Tracing.end'); await done;
const F = await g.page.evaluate(() => window.__F__); console.log(id, way, 'long frames', JSON.stringify(F));
const marks = ev.filter((e) => e.name?.startsWith?.('long ') && e.cat.includes('user_timing')).map((e) => [e.ts, +e.name.slice(5)]);
for (const [ts, ms] of marks.slice(0, 8)) {
  const from = ts - ms * 1000 - 8000; const inside = ev.filter((e) => e.ph === 'X' && e.dur > 3000 && e.ts < ts && e.ts + e.dur > from);
  const by = new Map(); for (const e of inside) { const k = `${e.name}`; const q = by.get(k) ?? [0, 0]; by.set(k, [q[0] + 1, Math.max(q[1], e.dur / 1000)]); }
  console.log(`-- ${ms} ms: ` + [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([k, [n, d]]) => `${k} ${d.toFixed(0)}${n > 1 ? 'x' + n : ''}`).join(' | '));
}
for (const [ts, ms] of marks.slice(0, 4)) {
  const inside = ev.filter((e) => e.ts < ts + 2000 && e.ts > ts - ms * 1000 - 60000);
  console.log('   painted', JSON.stringify(inside.filter((e) => e.name === 'Paint').slice(0, 30).map((e) => [e.args?.data?.nodeName, e.args?.data?.clip?.filter((_, i) => [0, 1, 4, 5].includes(i)).map((v) => Math.round(v)).join(',')])));
  console.log('   raster', JSON.stringify(inside.filter((e) => e.name === 'RasterTask').map((e) => [Math.round((e.dur ?? 0) / 1000), e.args?.tileData?.layerId, e.args?.tileData?.tileResolution])).slice(0, 500));
  console.log('   programs', JSON.stringify(inside.filter((e) => /Shader|Program|Compile|Pipeline/.test(e.name) && (e.dur ?? 0) > 500).map((e) => [e.name, Math.round(e.dur / 1000)])).slice(0, 700));
}
await g.close(); process.exit(0);
