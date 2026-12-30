// node tour.mjs <day> <prefix> <skill> <seconds between shots> <max shots> [fast] [extra]
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [day, pre, skill = '0.5', gap = '3', max = '12', fast = '2', extra = ''] = process.argv.slice(2);
const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=4${extra}` });
await install(g, { skill: +skill, fast: +fast, jumpy: 0.2, seed: 4 });
let last = 0; let k = 0; const names = [];
const t0 = Date.now();
while (k < +max && Date.now() - t0 < 100000) {
  await g.wait(120);
  const s = await g.page.evaluate(() => ({ t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase }));
  if (s.ph !== 'play') break;
  if (s.t - last > +gap) { last = s.t; k += 1; const n = `${pre}${String(k).padStart(2, '0')}`; names.push(n); await g.shot(n); }
}
console.log(names.length, 'shots', JSON.stringify(await g.dbg('zone')));
await g.close();
