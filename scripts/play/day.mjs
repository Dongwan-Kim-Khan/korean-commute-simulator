// node day.mjs <day> "<mode>,<skill>,<seed>[,extra]" …   somebody plays a day to its end, going on from the checkpoint after every fall.
// mode bot = bot.mjs; mode new = a beginner: walks at people and clicks, does what the hints say, jumps now and then
// mode thumb = a phone upright (PHONE=393x659), the stick and the one button; mash = the same, hammering the button all the time; drag = turns the view with a finger too
// prints falls, minutes in all, and every place where nothing moved on for 14 s (with a picture)
import { open } from './lib.mjs';
import { cineBot, install } from './bot.mjs';
import { thumbs } from './thumbs.mjs';
const [day, ...runs] = process.argv.slice(2);
const FAST = +(process.env.FAST ?? 2); const LIMIT = +(process.env.LIMIT ?? 420000); const SMALL = process.env.SMALL !== '0';
const beginner = ([skill, fast, seed]) => {
  const D = window.__TOEGEUN_DEBUG__; let r = seed * 7919 + 13; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const down = new Set();
  const key = (code, on) => { if (on === down.has(code)) return; if (on) down.add(code); else down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true })); };
  const taps = []; const tap = (c) => { key(c, false); key(c, true); taps.push([c, 2]); }; let seenT = null; let mix = 0;
  let n = 0; let yaw = null; let hold = 0; let click = 0; let seen = ''; let act = 0; let word = ''; let side = 0; let lx = 0; let lz = 0; let still = 0;
  window.__BOT__ = { events: [] }; let last = '';
  D.fast(fast);
  D.bot(() => {
    n += 1; const ph = window.__THREE_GAME_DIAGNOSTICS__.phase;
    if (ph !== 'play') { for (const c of [...down]) key(c, false); return; }
    for (let i = taps.length - 1; i >= 0; i -= 1) { taps[i][1] -= 1; if (taps[i][1] <= 0) { key(taps[i][0], false); taps.splice(i, 1); } }
    if (window.__CINE_BOT__({ D, n, tap, rnd, good: 0.55, pace: 12 })) { for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) key(c, false); return; }
    const me = D.body(); const z = D.zone?.() ?? {}; const st = D.stats();
    const tag = `${z.part ?? ''}${z.at ?? ''}${z.phase ?? ''}`; if (tag !== last) { last = tag; window.__BOT__.events.push([+D.time().toFixed(1), tag, 'hp' + me.hp]); }
    if (yaw === null) yaw = st.yaw;
    const turn = (a, rate = 3.6) => { let d = a - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += Math.max(-rate / 60, Math.min(rate / 60, d)); D.look(yaw, 0.12); return Math.abs(d); };
    // reads the line at the bottom, a moment later does it
    const h = document.getElementById('hint'); const text = h && !h.hidden ? h.textContent : '';
    if (text !== seen) { seen = text; act = 45; word = text; }
    if (act > 0) { act -= 1; if (act === 0) { if (/Space|점프/.test(word)) hold = /꾹|매달/.test(word) ? 70 : 14; else if (/Q|탕|전공책/.test(word)) { key('KeyQ', true); setTimeout(() => key('KeyQ', false), 60); } } }
    if (hold > 0) { hold -= 1; key('Space', hold > 0); } else if (rnd() < 0.0028) hold = 12;
    if (me.move === 'ride' || z.phase === 'ride') { key('KeyW', true); key('KeyA', Math.sin(n / 40 + seed) > 0.5); key('KeyD', Math.sin(n / 40 + seed) < -0.5); click -= 1; if (click <= 0) { click = 26; key('KeyF', true); } else key('KeyF', false); if (n % 50 === 0) hold = 10; return; }
    const foes = D.foes().filter((f) => (!f.wall || (f.d < 1.1 && z.crush?.on !== false)) && f.st !== 'ko' && f.npc !== 'gone' && f.npc !== 'flying' && (f.room === st.room || f.d < 4) && (f.awake || f.d < 3.4) && !(z.sleepers !== undefined && f.npc === 'seated' && !f.awake)).sort((a, b) => a.d - b.d);
    if (n % 40 === 0) { still = Math.hypot(me.x - lx, me.z - lz) < 0.15 && down.has('KeyW') ? still + 1 : 0; lx = me.x; lz = me.z; side = still > 2 ? (rnd() < 0.5 ? -1 : 1) : 0; }
    // a red field on the floor: sometimes a step out of it, in time
    const th = D.threat?.(0.55); if (!th) seenT = null; else if (seenT === null) { seenT = 1; if (rnd() < 0.3 + skill) { key('KeyW', false); tap('ShiftLeft'); return; } }
    if (mix > 0) mix -= 1; else if (rnd() < 0.006) { mix = 24; side = rnd() < 0.5 ? -1 : 1; } else if (mix === 0 && still === 0) side = 0;
    key('KeyA', side < 0); key('KeyD', side > 0);
    click -= 1; key('KeyF', false);
    const f = foes[0];
    if (f && f.d < 7) {
      const off = turn(Math.atan2(f.x - me.x, f.z - me.z)); key('KeyW', f.d > 1.35); key('ShiftLeft', false);
      // 1 in 3 blows seen in time
      if (click <= 0 && off < 0.5 && f.d < 2.1) { key('KeyF', true); click = f.st === 'wind' && rnd() < skill ? 6 : 16 + Math.floor(rnd() * 12); }
      return;
    }
    if (me.held && click <= 0) { key('KeyF', true); click = 12; return; }
    if (z.press) { const [bx, by, bz] = z.press; const d = Math.hypot(bx - me.x, bz - me.z); const off = turn(Math.atan2(bx - me.x, bz - me.z)); D.look(yaw, d < 1.6 ? Math.atan2(me.y + 1.6 - by, Math.max(0.3, d)) : 0.12); key('KeyW', d > 0.95); if (d < 1.4 && off < 0.08 && click <= 0) { key('KeyF', true); click = 40; } return; }
    // too many in the lift: a while later they see what is meant, and kick whoever is between them and the doors
    if (z.lift === 'full' && z.lt > 6 && z.riders?.length) {
      let to = null; let bs = 99;
      for (const [, x, q] of z.riders) { const d = Math.hypot(x - me.x, q - me.z); const l = Math.hypot(122.2 - x, 10.5 - q); const k = ((x - me.x) * (122.2 - x) + (q - me.z) * (10.5 - q)) / (d * l || 1); if (d - k * 1.5 < bs) { bs = d - k * 1.5; to = [x, q, d]; } }
      const off = turn(Math.atan2(to[0] - me.x, to[1] - me.z)); key('KeyW', to[2] > 1.0); if (to[2] < 1.6 && off < 0.4 && click <= 0) { key('KeyF', true); click = 26; } return;
    }
    // told to kick something: turns to it and does
    if (/기록기 차기/.test(text) && Math.hypot(35.45 - me.x, 2.45 - me.z) < 3.2) { const off = turn(Math.atan2(35.45 - me.x, 2.45 - me.z)); key('KeyW', Math.hypot(35.45 - me.x, 2.45 - me.z) > 1); if (off < 0.3 && click <= 0) { key('KeyF', true); click = 30; } return; }
    // the arrow over the next place: there, and up if it is higher than they are
    const gd = D.guide?.();
    if (gd) { window.__BOT__.led = (window.__BOT__.led ?? 0) + 1; const d = Math.hypot(gd.x - me.x, gd.z - me.z); turn(Math.atan2(gd.x - me.x, gd.z - me.z)); key('KeyW', d > 0.2); key('ShiftLeft', false); if (d < 1.5 && gd.y > me.y + 0.9 && gd.y < me.y + 1.7 && me.move === 'walk' && hold <= 0 && n % 12 === 0) hold = 16; return; }
    const goal = z.goal ?? null;
    if (goal) { const d = Math.hypot(goal[0] - me.x, goal[1] - me.z); turn(Math.atan2(goal[0] - me.x, goal[1] - me.z)); key('KeyW', d > (goal[2] ? 0.28 : 0.4)); key('ShiftLeft', d > 6); }
    else { turn(Math.PI / 2); key('KeyW', true); }
  });
};
await Promise.all(runs.map(async (r, i) => {
  const [mode, skill, seed = '1', extra = ''] = r.split(',');
  const glass = /thumb|mash|drag/.test(mode);
  const g = await open({ char: /student/.test(extra) ? 'student' : 'worker', q: `&day=${day}&fresh&nostory&lock=0&seed=${seed}${glass ? '&touch' : ''}${extra}`, w: SMALL ? 640 : 1280, h: SMALL ? 360 : 720, mobile: glass && (process.env.PHONE ?? '393x659').split('x').map(Number) });
  if (mode === 'new' || glass) await g.page.evaluate(cineBot);
  if (glass) await g.page.evaluate(thumbs, [+skill, +seed, mode === 'mash', mode === 'drag', FAST]); else
  if (mode === 'new') await g.page.evaluate(beginner, [+skill, FAST, +seed]); else await install(g, { skill: +skill, fast: FAST, jumpy: +skill * 0.3, seed: +seed });
  const t0 = Date.now(); const out = []; let falls = 0; let at = null; let atT = 0; let shots = 0; let total = 0; let end = ''; let led = 0; let quiet = ''; let quietT = 0;
  for (;;) {
    await g.wait(500);
    const s = await g.page.evaluate(() => ({ met: window.__TOEGEUN_DEBUG__.met?.().length, led: window.__BOT__.led ?? 0, sit: window.__TOEGEUN_DEBUG__.stats().seated, near: window.__TOEGEUN_DEBUG__.people().filter((n) => Math.hypot(n.x - window.__TOEGEUN_DEBUG__.body().x, n.z - window.__TOEGEUN_DEBUG__.body().z) < 1.3).map((n) => `${n.kind}/${n.state}/${n.x},${n.z}`), t: window.__TOEGEUN_DEBUG__.time(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, b: window.__TOEGEUN_DEBUG__.body(), z: window.__TOEGEUN_DEBUG__.zone?.() ?? {}, ev: window.__BOT__.events.splice(0), ob: window.__TOEGEUN_DEBUG__.objective(), hint: document.getElementById('hint').hidden ? '' : document.getElementById('hint').textContent, foes: window.__TOEGEUN_DEBUG__.foes().filter((f) => f.st !== 'ko' && f.d < 6 && f.awake).length, all: window.__TOEGEUN_DEBUG__.foes().filter((f) => f.st !== 'ko' && f.awake && f.d < 14).map((f) => Math.round((f.hp ?? 0) * 10)).join() }));
    if (process.env.TRACE && s.t > (g.tr ?? -9) + +process.env.TRACE) { g.tr = s.t; const gd = await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.guide?.()); console.log(`   ${s.t.toFixed(0)}s x${s.b.x} z${s.b.z} y${s.b.y} hp${s.b.hp} ${s.b.move} ${JSON.stringify(s.z).slice(0, 210)} "${s.ob}" ${s.hint ? `hint:"${s.hint}"` : ''} ${gd ? `-> ${gd.x.toFixed(1)},${gd.z.toFixed(1)}` : ''}`); }
    if (process.env.SHOTS && s.foes > 0 && s.t > (g.pic ?? -9) + +process.env.SHOTS) { g.pic = s.t; g.pics = (g.pics ?? 0) + 1; await g.page.screenshot({ path: `shots/fight_${day}_${String(g.pics).padStart(2, '0')}.png` }); }
    if (s.led > led + 5) { led = s.led; if (!out.at(-1)?.startsWith('arrow')) out.push(`arrow@${Math.round(s.t)}`); }
    for (const e of s.ev) out.push(`${e[1]}@${Math.round(e[0])}(${e[2]})`);
    if (s.ph === 'won') { total = s.t; end = 'won'; break; }
    if (Date.now() - t0 > LIMIT) { total = s.t; end = 'OUT OF TIME'; break; }
    if (s.ph === 'lost') {
      falls += 1; out.push(`FALL@${Math.round(s.t)}`);
      await g.page.waitForSelector('#btn-retry', { state: 'visible', timeout: 9000 }).catch(() => {});
      if (falls >= 14) { total = s.t; end = '14 falls'; break; }
      await g.wait(300);
      await g.page.click((await g.page.isVisible('#btn-next')) ? '#btn-next' : '#btn-retry').catch(() => {});
      await g.page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'play', null, { timeout: 20000 }).catch(() => {});
      at = null; continue;
    }
    if (!at || Math.hypot(s.b.x - at[0], s.b.z - at[1]) > 1.6 || s.foes > 0 || s.b.move === 'ride') { at = [s.b.x, s.b.z]; atT = s.t; }
    else if (s.t - atT > 14) {
      out.push(`STUCK ${JSON.stringify(s.z.part ?? s.z.phase ?? s.z.at)} x${s.b.x} z${s.b.z} "${s.ob}" hint:"${s.hint}"${s.sit ? " SEATED" : ""} near:${s.near.join(" ")}${s.z.cars ? ` ${s.z.cars.join(" ")}` : ""}`);
      out.push(`left: ${(await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.foes().filter((f) => f.st !== 'ko' && !f.wall && !f.calm && (f.awake || f.d < 9)).map((f) => `${f.who ?? f.style}/${f.st}/${f.npc}/${f.awake ? 'awake' : 'asleep'}/${f.room} ${f.x},${f.z}`))).slice(0, 8).join(' | ')}`);
      if (shots < 4) { shots += 1; await g.shot(`stuck_${day}_${mode}_${i}_${shots}`); }
      atT = s.t + 20;
    }
    // somebody is there, and nobody gets anywhere with anybody
    const calm = JSON.stringify([s.z.part ?? '', s.z.at ?? s.z.phase, s.z.act, s.b.hp, s.all]);
    if (calm !== quiet || s.foes === 0) { quiet = calm; quietT = s.t; }
    else if (s.t - quietT > 40) {
      out.push(`QUIET ${JSON.stringify(s.z.part ?? s.z.phase ?? s.z.at)}/${s.z.act ?? ''} x${s.b.x} z${s.b.z} y${s.b.y}: ${(await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.foes().filter((f) => f.st !== 'ko' && f.d < 14).map((f) => `${f.who ?? f.style}/${f.st}/${f.npc}/${f.awake ? 'awake' : 'asleep'}/${f.room}/hp${f.hp} ${f.x},${f.z}`))).slice(0, 8).join(' | ')}`);
      if (shots < 6) { shots += 1; await g.shot(`quiet_${day}_${mode}_${i}_${shots}`); }
      quietT = s.t + 60;
    }
  }
  console.log(`== ${day} ${mode} ${skill} seed ${seed}${extra}: ${end}, falls ${falls}, ${(total / 60).toFixed(1)} min in all | ${out.join(' ')}`);
  if (glass) console.log('   thumb', JSON.stringify(await g.page.evaluate(() => ({ taps: window.__BOT__.taps, missed: window.__BOT__.missed, drags: window.__BOT__.drags }))));
  console.log('   hurt by', JSON.stringify(Object.fromEntries(Object.entries(await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.blows?.() ?? {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v)]))));
  if (process.env.WHO) console.log('   met', JSON.stringify(await g.page.evaluate(() => window.__TOEGEUN_DEBUG__.met?.())));
  if (g.errors.length) console.log('   ERR', [...new Set(g.errors)].slice(0, 3));
  await g.browser.close();
}));
