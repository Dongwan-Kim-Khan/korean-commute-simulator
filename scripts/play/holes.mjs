// Is there a hole in a world? A bot plays the day (nothing hurts), and every so often everything stops to look all round: pictures with much pure black are kept.
//   node holes.mjs mon,tue,wed,thu,fri [from] [seconds of play between looks 2.5]
import { fileURLToPath as here } from 'node:url';
import { open } from './lib.mjs'; import { install } from './bot.mjs'; import { mkdirSync } from 'node:fs';
const [days = 'mon', from = '', every = '2.5'] = process.argv.slice(2); const out = here(new URL('../../artifacts/holes', import.meta.url)); mkdirSync(out, { recursive: true });
for (const day of days.split(',')) {
  const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=4&fps=0${from ? `&from=${from}` : ''}`, w: 640, h: 480 });
  await g.dbg('god', true);
  await g.page.evaluate(() => { const D = window.__TOEGEUN_DEBUG__; const real = D.bot; D.bot = (fn) => real(fn && (() => { if (!window.__HOLD__) fn(); })); });
  await install(g, { skill: 0.9, fast: 2, jumpy: 0.2, seed: 4 });
  let last = -9; let looks = 0; let bad = 0; const t0 = Date.now(); const seen = {};
  while (Date.now() - t0 < 420000) {
    const s = await g.page.evaluate(() => ({ t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, b: window.__TOEGEUN_DEBUG__.body(), st: window.__TOEGEUN_DEBUG__.stats(), z: window.__TOEGEUN_DEBUG__.zone?.() ?? {} }));
    if (s.ph !== 'play') break;
    if (s.t < last + +every || s.b.move === 'ride') { await g.wait(60); continue; }
    last = s.t; looks += 1;
    const r = await g.page.evaluate(async (yaw) => {
      const D = window.__TOEGEUN_DEBUG__; window.__HOLD__ = true; D.fast(1); const out = [];
      const frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      for (let k = 0; k < 8; k += 1) { const a = yaw + (k * Math.PI) / 4; for (let i = 0; i < 3; i += 1) { D.look(a, 0.05); await frame(); } out.push([+a.toFixed(2), +D.black().toFixed(3)]); }
      return out;
    }, s.st.yaw);
    for (const [a, b] of r) if (b > 0.03) {
      const tag = `${s.st.room}`; seen[tag] = (seen[tag] ?? 0) + 1; bad += 1;
      if (seen[tag] <= 4) { for (let i = 0; i < 3; i += 1) { await g.dbg('look', a, 0.05); await g.wait(30); } const f = `${day}_${tag}_${seen[tag]}`; await g.page.screenshot({ path: `${out}/${f}.png` }); console.log(day, tag, `x${s.b.x} z${s.b.z} yaw ${a} black ${(b * 100).toFixed(0)}% -> ${f}`); }
    }
    await g.page.evaluate(() => { window.__HOLD__ = false; window.__TOEGEUN_DEBUG__.fast(2); });
  }
  console.log(`${day}: looked round ${looks} times, ${bad} pictures with a hole`, JSON.stringify(seen)); await g.browser.close();
}
