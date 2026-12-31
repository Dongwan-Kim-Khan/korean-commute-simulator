// The simplest way of playing: run at whoever is there, Space + click, nothing else. How long does a villain last, and what does it cost?
// node spam.mjs <spam|mash|play|gmash|thumb> <id,id,…> [seconds] [seed] [json opts]      gmash, thumb: on a phone, hammering the one button / minding what is written on it
import { open } from './lib.mjs';
import { install, cineBot } from './bot.mjs';
import { thumbs } from './thumbs.mjs';
import { readFileSync } from 'node:fs';
// the beginner of day.mjs
const src = readFileSync(new URL('./day.mjs', import.meta.url), 'utf8').split(String.fromCharCode(13)).join(''); const from = src.indexOf('const beginner = ');
const beginner = eval('(' + src.slice(from + 17, src.indexOf(String.fromCharCode(10) + '};', from) + 2) + ')');
const [mode, ids, secs = '60', seed = '3', opts = '{}'] = process.argv.slice(2);
for (const id of ids.split(',')) {
  const glass = mode === 'gmash' || mode === 'thumb';
  const g = await open({ q: `&day=inf&fresh&nostory&lock=0&seed=${seed}${glass ? '&touch' : ''}`, mobile: glass && [393, 659] });
  await g.wait(300); await g.dbg('empty'); await g.dbg('zoneDo', 'quiet'); await g.look(Math.PI / 2, 0.1);
  await g.page.evaluate(() => { window.__K__ = []; });
  if (id.startsWith('*')) await g.dbg('star', id.slice(1), 5, { entrance: false, hp: 34, dmgK: 0.8, ...JSON.parse(opts) }); else await g.dbg('villain', id, 5, 0, JSON.parse(opts));
  if (glass) { await g.page.evaluate(cineBot); await g.page.evaluate(thumbs, [+(process.env.SKILL ?? 0.6), +seed, mode === 'gmash', false, 2]); }
  else if (mode === 'play') await install(g, { skill: 0.6, fast: 2, jumpy: 0.2, seed: +seed });
  else if (mode === 'new') { await g.page.evaluate(cineBot); await g.page.evaluate(beginner, [0.3, 2, +seed]); }
  else { await g.page.evaluate(cineBot); await g.page.evaluate((mode) => {
    const D = window.__TOEGEUN_DEBUG__; const down = new Set();
    const key = (c, on) => { if (on === down.has(c)) return; if (on) down.add(c); else down.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
    let n = 0; let q = 7; const rnd = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; D.fast(2); const ups = [];
    const tap = (c) => { key(c, false); key(c, true); ups.push([c, n + 2]); };
    D.bot(() => {
      n += 1; if (window.__THREE_GAME_DIAGNOSTICS__.phase !== 'play') return;
      while (ups.length && ups[0][1] <= n) key(ups.shift()[0], false);
      if (window.__CINE_BOT__({ D, n, tap, rnd, good: 0.7, pace: 8 })) { key('KeyW', false); return; }
      const me = D.body(); const f = D.foes().filter((q) => q.st !== 'ko' && q.npc !== 'gone' && q.npc !== 'flying').sort((a, b) => a.d - b.d)[0];
      key('KeyF', false); key('Space', false); if (!f) { key('KeyW', false); return; }
      D.look(Math.atan2(f.x - me.x, f.z - me.z), 0.12); key('KeyW', f.d > 0.9);
      if (mode === 'mash') { if (n % 8 === 0) key('KeyF', true); return; }
      if (mode === 'step') { key('KeyW', true); if (n % 8 === 0) key('Space', true); return; }
      key('ShiftLeft', false);
      if (me.move === 'walk' && n % 4 === 0) key('Space', true); else if (me.move === 'air' && n % 8 === 0) key('KeyF', true);
    });
  }, mode); }
  let s; const t0 = await g.dbg('time'); let hp = 1e9; let done = null;
  for (;;) {
    await g.wait(150);
    s = await g.page.evaluate(() => ({ t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, b: window.__TOEGEUN_DEBUG__.body(), f: window.__TOEGEUN_DEBUG__.foes() }));
    const f = s.f.find((q) => q.who === id.replace('*', '')); if (f) hp = f.hp;
    if (!f || f.st === 'ko' || f.npc === 'gone') { done = 'KO'; break; }
    if (s.ph !== 'play') { done = 'LOST'; break; }
    if (s.t - t0 > +secs) { done = 'time'; break; }
  }
  if (process.env.BLOWS) console.log(`  ${mode} blows`, JSON.stringify(await g.dbg('blows')).slice(0, 700), 'dealt', JSON.stringify(await g.dbg('dealt')).slice(0, 1200), glass ? JSON.stringify(await g.page.evaluate(() => window.__BOT__.taps)) : '');
  if (done === 'KO' && hp > 1) { console.log('  odd:', JSON.stringify({ ph: s.ph, b: s.b, f: s.f, car: await g.dbg('debug').catch(() => null) }).slice(0, 900)); await g.shot('odd_' + id.replace('*', '')); }
  console.log(mode.padEnd(5), id.padEnd(10), done.padEnd(5), `${(s.t - t0).toFixed(1)}s`.padStart(7), 'their hp', hp.toFixed(1), '| me', s.b.hp, 'hurt', s.b.hurt, 'counters', s.b.counters);
  await g.browser.close();
}
process.exit(0);
