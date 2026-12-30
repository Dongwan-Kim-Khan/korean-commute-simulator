// node sibi.mjs <day> "<mode>,<skill>,<seed>[,extra]" …   how often somebody starts something with the player, and what one kick brings on
// mode new = beginner of day.mjs who kicks whoever is near; calm = one who only kicks people that are after them
import { open } from './lib.mjs';
import { readFileSync } from 'node:fs';
const [day, ...runs] = process.argv.slice(2);
const FAST = +(process.env.FAST ?? 2); const LIMIT = +(process.env.LIMIT ?? 420000);
// the beginner is written down in day.mjs
const src = readFileSync(new URL('./day.mjs', import.meta.url), 'utf8');
const beginner = src.slice(src.indexOf('const beginner = ') + 17, src.indexOf('\nawait Promise.all(')).trim().replace(/;$/, '');
const watch = () => {
  const D = window.__TOEGEUN_DEBUG__;
  const W = (window.__W__ = { by: {}, kicks: [], start: [], max: 0 });
  const seen = new Map(); let lastHurt = 0; let lastT = -1; let kicked = null; let was = {};
  const f = () => {
    requestAnimationFrame(f);
    if (window.__THREE_GAME_DIAGNOSTICS__.phase !== 'play') { seen.clear(); lastT = -1; return; }
    const t = D.time(); const dt = lastT < 0 || t < lastT ? 0 : t - lastT; lastT = t;
    const z = D.zone?.() ?? {}; const tag = `${z.part ?? ''}${z.at ?? ''}${z.phase ?? ''}` || '-';
    const b = (W.by[tag] ??= { sec: 0, came: 0, hitFirst: 0, winds: 0, hits: 0, lost: 0, crowd: 0, fight: 0 });
    b.sec += dt;
    const hp = D.body().hp;
    if (was.hp !== undefined && hp < was.hp - 0.8 && hp > was.hp - 60) { b.hits += 1; b.lost += was.hp - hp; }
    was.hp = hp;
    let up = 0;
    for (const n of D.foes()) {
      const o = seen.get(n.i);
      if (n.st === 'ko' || n.npc === 'gone') { if (o) o.st = 'ko'; continue; }
      if (n.awake) up += 1;
      if (!o) { seen.set(n.i, { hp: n.hp, awake: n.awake, st: n.st, hp0: n.hp }); if (n.awake) b.came += 1; continue; }
      if (n.awake && !o.awake) {
        if (n.hp >= o.hp0 - 0.01 && n.npc !== 'flying' && n.npc !== 'down' && n.st !== 'stagger') { b.came += 1; W.start.push([+t.toFixed(1), tag, n.who]); } else { b.hitFirst += 1; }
      }
      if (n.st === 'wind' && o.st !== 'wind') b.winds += 1;
      o.awake = n.awake; o.st = n.st; o.hp = n.hp;
    }
    W.max = Math.max(W.max, up); b.crowd += up * dt; if (up > 0) b.fight += dt;
  };
  requestAnimationFrame(f);
};
await Promise.all(runs.map(async (r, i) => {
  const [mode, skill, seed = '1', extra = ''] = r.split(',');
  const g = await open({ char: /student/.test(extra) ? 'student' : 'worker', q: `&day=${day}&fresh&nostory&lock=0&seed=${seed}${extra}`, w: 640, h: 360 });
  let code = beginner;
  if (mode === 'calm') code = code.replace("(f.awake || f.d < 3.4)", '(f.awake)');
  await g.page.evaluate(`(${code})([${+skill}, ${FAST}, ${+seed}])`);
  await g.page.evaluate(watch);
  const t0 = Date.now(); let falls = 0; let end = ''; const at = [];
  for (;;) {
    await g.wait(500);
    const s = await g.page.evaluate(() => ({ ph: window.__THREE_GAME_DIAGNOSTICS__.phase, t: window.__TOEGEUN_DEBUG__.time(), z: window.__TOEGEUN_DEBUG__.zone?.() ?? {}, b: window.__TOEGEUN_DEBUG__.body() }));
    if (s.ph === 'won') { end = `won ${(s.t / 60).toFixed(1)}min hp${s.b.hp}`; break; }
    if (Date.now() - t0 > LIMIT) { end = `OUT OF TIME ${s.z.phase}`; break; }
    if (s.ph === 'lost') {
      falls += 1; at.push(`${s.z.phase ?? s.z.at}@${Math.round(s.t)}`);
      if (falls >= 12) { end = '12 falls'; break; }
      await g.page.waitForSelector('#btn-retry', { state: 'visible', timeout: 9000 }).catch(() => {});
      await g.wait(300);
      await g.page.click((await g.page.isVisible('#btn-next')) ? '#btn-next' : '#btn-retry').catch(() => {});
      await g.page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 20000 }).catch(() => {});
    }
  }
  const w = await g.page.evaluate(() => window.__W__);
  const sum = { sec: 0, came: 0, hitFirst: 0, winds: 0, hits: 0, lost: 0, crowd: 0, fight: 0 };
  console.log(`== ${day} ${r}   falls ${falls} ${at.join(' ')}   ${end}`);
  for (const [k, b] of Object.entries(w.by)) {
    for (const q of Object.keys(sum)) sum[q] += b[q];
    console.log('  ', k.padEnd(7), `${Math.round(b.sec)}s`.padEnd(6), `먼저 덤빔 ${b.came}`.padEnd(11), `맞고 덤빔 ${b.hitFirst}`.padEnd(11), `공격 ${b.winds}`.padEnd(8), `맞음 ${b.hits}`.padEnd(7), `-${Math.round(b.lost)}`.padEnd(6), `동시에 ${(b.crowd / Math.max(0.1, b.fight)).toFixed(1)}`);
  }
  console.log('   합', `${Math.round(sum.sec)}s`, `먼저 덤빔 ${sum.came}`, `맞고 덤빔 ${sum.hitFirst}`, `공격 ${sum.winds} (분당 ${(sum.winds * 60 / sum.sec).toFixed(1)})`, `맞음 ${sum.hits}`, `체력 -${Math.round(sum.lost)}`, `싸우는 시간 ${Math.round(100 * sum.fight / sum.sec)}%`, `동시에 최대 ${w.max}`);
  console.log('    맞은 것', JSON.stringify(Object.fromEntries(Object.entries(await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.blows?.() ?? {})).sort((x, y) => y[1] - x[1]).map(([k, v]) => [k, Math.round(v)]))));
  if (process.env.WHO) console.log('   ', w.start.map((q) => q.join(' ')).join(' | '));
  if (g.errors.length) console.log('   ERR', JSON.stringify(g.errors.slice(0, 4)));
  await g.browser.close();
}));
process.exit(0);
