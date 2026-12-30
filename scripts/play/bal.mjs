// node bal.mjs <day> <fast> <max> skill,seed skill,seed ...   : several bots one after the other in one page session each, short report
import { open } from './lib.mjs';
import { install } from './bot.mjs';
const [day, fast = '4', max = '500', ...runs] = process.argv.slice(2);
await Promise.all(runs.map(async (r) => {
  const [skill, seed = '1', extra = ''] = r.split(',');
  const g = await open({ q: `&day=${day}&fresh&nostory&lock=0&seed=${seed}${extra}`, w: 640, h: 360 });
  await install(g, { skill: +skill, fast: +fast, jumpy: +skill * 0.3, seed: +seed });
  const t0 = Date.now(); const ev = [];
  for (;;) {
    await g.wait(500);
    const s = await g.page.evaluate(() => ({ t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, b: window.__TOEGEUN_DEBUG__.body(), z: window.__TOEGEUN_DEBUG__.zone?.(), ev: window.__BOT__.events.splice(0) }));
    ev.push(...s.ev);
    if (s.ph !== 'play' || s.t > +max || Date.now() - t0 > +(process.env.LIMIT ?? 150000)) {
      console.log(`== skill ${skill} seed ${seed}: ${s.ph} ${s.t.toFixed(0)}s hp${s.b.hp} hurt${s.b.hurt} cnt${s.b.counters} best${s.b.best} | ` + ev.map((e) => `${e[1]}@${Math.round(e[0])}(${e[2]})`).join(' ') + ` | ${JSON.stringify(s.z).slice(0, 200)}`);
      break;
    }
  }
  if (g.errors.length) console.log('ERR', g.errors.slice(0, 3));
  await g.browser.close();
}));
