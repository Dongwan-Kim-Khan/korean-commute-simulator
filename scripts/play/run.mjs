// node run.mjs <day> <skill> <fast> [maxGameSeconds] [seed] [extra query]
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [day, skill = '0.5', fast = '4', max = '400', seed = '1', extra = ''] = process.argv.slice(2);
const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=${seed}${extra}` });
await install(g, { skill: +skill, fast: +fast, jumpy: +skill * 0.3, seed: +seed });
const t0 = Date.now();
let last = 0;
for (;;) {
  await g.wait(400);
  const s = await g.page.evaluate(() => ({ t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, b: window.__TOEGEUN_DEBUG__.body(), z: window.__TOEGEUN_DEBUG__.zone?.(), ev: window.__BOT__.events.splice(0) }));
  for (const e of s.ev) console.log(e.join(' '));
  if (s.ph !== 'play' || s.t > +max || Date.now() - t0 > 230000) { console.log('END', s.ph, s.t.toFixed(1), JSON.stringify(s.b), JSON.stringify(s.z)); break; }
  if (s.t - last > 30) { last = s.t; console.log('  ..', s.t.toFixed(0), JSON.stringify(s.b), JSON.stringify(s.z), JSON.stringify((await g.dbg('foes')).filter((f) => f.st !== 'ko').map((f) => [f.style, f.st, f.npc, f.d, f.room, f.awake]))); }
}
console.log(JSON.stringify(await g.result()));
await g.close();
