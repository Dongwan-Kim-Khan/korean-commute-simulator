// the little films of the list of moves, every picture stepped by hand (30 a second): node moves.mjs [names…] → artifacts/moves/<name>.mp4 (copy them to public/moves)
import { open } from './lib.mjs';
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const only = process.argv.slice(2);
const OUT = 'artifacts/moves'; fs.mkdirSync(OUT, { recursive: true });
const g = await open({ q: '&day=inf&fresh&nostory&lock=0&seed=3&fps=0&q=high', w: 720, h: 480 });
await g.wait(500);
await g.page.addStyleTag({ content: '#hud,#key-hints,#key-own,#hint,#cue,#banner,#crosshair,#prompt,#target-tag,#toasts,.hp-bar,.guide,#charge{visibility:hidden!important}' });
await g.page.evaluate(() => {
  const D = window.__TOEGEUN_DEBUG__; const down = new Set();
  const key = (c, on) => { if (on === down.has(c)) return; if (on) down.add(c); else down.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  window.K = { key, tap: (c) => { key(c, true); (window.UP ??= []).push([c, 2]); }, all: () => { for (const c of [...down]) key(c, false); } };
  window.STEP = (fn) => { D.tick(1 / 30); for (const u of window.UP ?? []) { u[1] -= 1; if (u[1] === 0) key(u[0], false); } window.UP = (window.UP ?? []).filter((u) => u[1] > 0); };
  D.zoneCall('quiet'); D.empty(); D.film(true); D.god(true);
});
// x, z of the player, where they look, who stands there [style, dist, turn, opts], what is pressed at which picture
const PI = Math.PI;
const far = { awake: false, sight: 0, speedK: 0 };
const S = {
  row: { n: 62, foes: [['shove', 1.15, 0, { ...far, hp: 5.4 }]], keys: { 5: 'KeyF', 13: 'KeyF', 21: 'KeyF', 29: 'KeyF', 38: 'KeyF' } },
  counter: { n: 240, foes: [['shove', 1.7, 0, { awake: true, hp: 3 }]], tokens: 1, on: `const c = document.getElementById('cue'); if (!M.hit && !c.hidden && c.className === 'tell-hit' && (M.w = (M.w ?? 0) + 1) > 1) { M.hit = i; K.tap('KeyF'); }`, trim: [26, 34] },
  bag: { n: 74, foes: [['shove', 1.5, -0.42, { ...far, hp: 3.4 }], ['shove', 1.6, 0.05, { ...far, hp: 3.4 }], ['shove', 1.5, 0.5, { ...far, hp: 3.4 }]], on: `if (i === 5) K.key('KeyF', true); if (i === 40) K.key('KeyF', false);` },
  hook: { n: 58, foes: [['shove', 1.35, 0.1, { ...far, hp: 5.2 }]], on: `if (i === 6) K.key('KeyD', true); if (i === 7) K.tap('KeyF'); if (i === 11) K.key('KeyD', false); if (i === 25) K.key('KeyA', true); if (i === 26) K.tap('KeyF'); if (i === 30) K.key('KeyA', false); ` },
  mule: { n: 48, foes: [['shove', 1.05, 0, { ...far, hp: 1.5 }]], on: `if (i === 7) K.key('KeyS', true); if (i === 8) K.tap('KeyF'); if (i === 18) K.key('KeyS', false);` },
  push: { n: 66, foes: [['shove', 1.3, 0, { ...far, hp: 4 }], ['shove', 3.0, 0.06, { ...far, hp: 1 }], ['shove', 3.8, -0.1, { ...far, hp: 1 }]], keys: { 5: 'KeyF', 13: 'KeyF', 21: 'KeyF', 30: 'KeyF' }, on: `K.key('KeyW', i > 25 && i < 34);` },
  fly: { n: 56, x: 1.6, foes: [['shove', 5.6, 0, { ...far, hp: 2 }]], on: `K.key('KeyW', i > 1 && i < 30); K.key('ShiftLeft', i > 1 && i < 22); if (i === 12) K.tap('Space'); if (i === 18) K.tap('KeyF');` },
  axe: { n: 60, foes: [['shove', 1.15, 0, { ...far, hp: 2 }], ['shove', 1.7, 0.75, { ...far, hp: 1 }], ['shove', 1.7, -0.75, { ...far, hp: 1 }]], keys: { 5: 'Space', 11: 'KeyF' }, pitch: 0.22 },
  slide: { n: 50, x: 1.6, foes: [['shove', 6.6, 0, { ...far, hp: 1 }]], on: `K.key('KeyW', i < 34); K.key('ShiftLeft', i < 34); if (!M.s && F[0] && F[0].d < 3.1) { M.s = 1; K.tap('KeyF'); }` },
  stomp: { n: 60, x: 3.2, foes: [['shove', 3.0, 0, { ...far, hp: 9 }], ['shove', 5.6, 0, { ...far, hp: 9 }]], on: `K.key('KeyW', i > 2 && i < 50); if (!M.j && F[0] && F[0].d < 2.0) { M.j = i; K.tap('Space'); } if (M.j && i === M.j + 7) K.tap('Space'); if (M.j && !M.q && i > M.j + 14 && F.some((f) => f.x > D.body().x && f.d < 1.7)) { M.q = i; if (D.body().move === 'walk') { K.tap('Space'); } } if (M.q && i === M.q + 7) K.tap('Space'); D.look(${PI / 2}, M.j ? Math.min(0.42, (M.p = (M.p ?? 0.1) + 0.03)) : 0.1);` },
  both: { n: 58, hang: true, foes: [['shove', 2.1, 0.12, { ...far, hp: 2 }], ['shove', 2.3, -0.25, { ...far, hp: 2 }]], on: `K.key('Space', i > 3 && i < 52); K.key('KeyW', i > 10 && i < 40); if (!M.k && i > 20 && D.body().swing > 0.35) { M.k = 1; K.tap('KeyF'); }` },
  return: { n: 260, foes: [['throw', 5.4, 0, { awake: true, hp: 1 }]], tokens: 1, on: `const c = document.getElementById('cue'); if (!M.hit && !c.hidden && c.className === 'tell-back') { M.hit = i; K.tap('KeyF'); } face(0);`, trim: [30, 34] },
  dash: { n: 240, foes: [['charge', 5.2, 0, { awake: true, hp: 9 }]], tokens: 1, on: `const f = F[0]; if (!M.hit && f && (f.st === 'strike') && f.d < 3.0) { M.hit = i; K.key('KeyD', true); K.key('ShiftLeft', true); } if (M.hit && i === M.hit + 5) { K.key('KeyD', false); K.key('ShiftLeft', false); }`, trim: [26, 26] },
};
for (const [name, s] of Object.entries(S)) {
  if (only.length && !only.includes(name)) continue;
  const dir = `${OUT}/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await g.page.evaluate(([s]) => {
    const D = window.__TOEGEUN_DEBUG__; K.all(); D.empty(); D.hp(100); D.tokens(s.tokens ?? 0);
    for (let i = 0; i < 45; i += 1) D.tick(1 / 30, 1);
    let [x, z] = [s.x ?? 6.2, s.z ?? 0];
    if (s.hang) { const r = D.rails()[0]; x = 6.2; z = (r.z0 + r.z1) / 2; }
    D.teleport(x, z); D.look(Math.PI / 2, s.pitch ?? 0.1); D.tick(1 / 30);
    for (const f of s.foes) D.foe(...f);
    for (let i = 0; i < 8; i += 1) { D.tick(1 / 30, 1); }
    D.teleport(x, z); window.M = {};
  }, [s]);
  let at = null;
  for (let i = 0; i < s.n; i += 1) {
    const r = await g.page.evaluate(([i, keys, on]) => {
      const D = window.__TOEGEUN_DEBUG__; const M = window.M; const F = D.foes().filter((f) => f.st !== 'ko' && f.npc !== 'gone' && f.npc !== 'flying').sort((a, b) => a.d - b.d);
      const face = (k) => { const f = F[k]; const b = D.body(); if (f) D.look(Math.atan2(f.x - b.x, f.z - b.z), 0.1); };
      if (keys?.[i]) K.tap(keys[i]);
      if (on) new Function('i', 'M', 'F', 'D', 'K', 'face', on)(i, M, F, D, K, face);
      STEP();
      return [M.hit ?? null, D.foes().map((f) => `${f.st}/${f.npc}/${f.hp.toFixed(1)}/${f.d}`), D.body().move, D.body().y, D.body().swing, JSON.stringify(D.blows())];
    }, [i, s.keys ?? null, s.on ?? null]);
    if (r[0] !== null && at === null) at = i;
    await g.page.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (process.env.LOG) console.log(name, i, JSON.stringify(r));
    if (s.trim && at !== null && i >= at + s.trim[1]) break;
  }
  let a = 0; const total = fs.readdirSync(dir).length;
  if (s.trim) a = Math.max(0, (at ?? total - 60) - s.trim[0]);
  execSync(`ffmpeg -v error -y -framerate 30 -start_number ${a} -i ${dir}/%03d.jpg -vf "scale=360:240:flags=lanczos,fps=24" -c:v libx264 -crf 29 -preset veryslow -pix_fmt yuv420p -an -movflags +faststart ${OUT}/${name}.mp4`);
  execSync(`ffmpeg -v error -y -framerate 30 -start_number ${a} -i ${dir}/%03d.jpg -vf "select='not(mod(n,5))',scale=300:-1,tile=6x2" -frames:v 1 ${OUT}/${name}.png`);
  console.log(name, 'from', a, 'hit', at, 'of', total, fs.statSync(`${OUT}/${name}.mp4`).size, 'bytes');
}
console.log(g.errors); await g.browser.close(); process.exit(0);
