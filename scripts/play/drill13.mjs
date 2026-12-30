// can all thirteen be done on the dummies of the practice car?   node drill13.mjs [names…]
import { open } from './lib.mjs';
const only = process.argv.slice(2);
const g = await open({ q: '&day=drill&fresh&nostory&lock=0&seed=3&fps=0', w: 640, h: 360 });
await g.wait(500);
await g.page.evaluate(() => {
  const D = window.__TOEGEUN_DEBUG__; const down = new Set();
  const key = (c, on) => { if (on === down.has(c)) return; if (on) down.add(c); else down.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  window.K = { key, tap: (c) => { key(c, true); (window.UP ??= []).push([c, 2]); }, all: () => { for (const c of [...down]) key(c, false); } };
  window.STEP = () => { D.tick(1 / 30); for (const u of window.UP ?? []) { u[1] -= 1; if (u[1] === 0) key(u[0], false); } window.UP = (window.UP ?? []).filter((u) => u[1] > 0); };
  D.film(true);
});
const cue = (c) => `const c = document.getElementById('cue'); if (!c.hidden && c.className === '${c}' && (M.w = (M.w ?? 0) + 1) > 1) { M.w = -40; K.tap('KeyF'); }`;
const S = {
  row: { x: 3.5, z: -0.35, n: 120, on: `if (i % 8 === 5) K.tap('KeyF');` },
  counter: { x: 5.7, z: 0.35, who: 7.4, n: 400, on: cue('tell-hit') },
  bag: { x: 3.4, z: -0.35, n: 80, on: `if (i === 5) K.key('KeyF', true); if (i === 40) K.key('KeyF', false);` },
  hook: { x: 3.4, z: -0.35, n: 60, on: `if (i === 6) K.key('KeyD', true); if (i === 7) K.tap('KeyF'); if (i === 11) K.key('KeyD', false);` },
  mule: { x: 3.5, z: -0.35, n: 60, on: `if (i === 7) K.key('KeyS', true); if (i === 8) K.tap('KeyF'); if (i === 18) K.key('KeyS', false);` },
  push: { x: 3.2, z: -0.35, n: 100, on: `K.key('KeyW', i > 3 && i < 60); if ([8, 17, 26, 35, 44, 53].includes(i)) K.tap('KeyF');` },
  fly: { x: 1.2, z: -0.35, n: 80, on: `K.key('KeyW', i > 1 && i < 30); K.key('ShiftLeft', i > 1 && i < 22); if (i === 9) K.tap('Space'); if (i === 15) K.tap('KeyF');` },
  axe: { x: 3.4, z: -0.35, n: 60, on: `if (i === 5) K.tap('Space'); if (i === 11) K.tap('KeyF');` },
  slide: { x: 1.0, z: -0.35, n: 80, on: `K.key('KeyW', i < 40); K.key('ShiftLeft', i < 40); if (!M.s && F[0] && F[0].d < 2.2) { M.s = 1; K.tap('KeyF'); }` },
  stomp: { x: 2.4, z: -0.35, n: 80, on: `K.key('KeyW', i > 2 && i < 50); if (!M.j && F[0] && F[0].d < 2.0) { M.j = i; K.tap('Space'); } if (M.j && i === M.j + 7) K.tap('Space');` },
  both: { x: 2.4, rail: true, n: 90, on: `K.key('Space', i > 3 && i < 62); K.key('KeyW', i > 10 && i < 50); if (!M.k && i > 20 && D.body().swing > 0.3) { M.k = 1; K.tap('KeyF'); }` },
  return: { x: 11.4, z: -0.2, who: 14.2, n: 400, on: cue('tell-back') },
  dash: { x: 3.0, z: 0, n: 40, on: `if (i === 5) { K.key('KeyD', true); K.key('ShiftLeft', true); } if (i === 10) { K.key('KeyD', false); K.key('ShiftLeft', false); }` },
};
let ok = 0; let all = 0;
for (const [name, s] of Object.entries(S)) {
  if (only.length && !only.includes(name)) continue;
  const r = await g.page.evaluate(([name, s]) => {
    const D = window.__TOEGEUN_DEBUG__; K.all();
    for (let i = 0; i < 110; i += 1) D.tick(1 / 30, 1); // whoever is down gets up again
    let { x, z = 0 } = s;
    if (s.rail) { const q = D.rails()[0]; z = (q.z0 + q.z1) / 2; }
    D.teleport(x, z); const who = s.who ?? 4.6; const f0 = D.foes().find((f) => Math.abs(f.x - who) < 0.8);
    D.look(f0 ? Math.atan2(f0.x - x, f0.z - z) : Math.PI / 2, 0.1);
    for (let i = 0; i < 4; i += 1) STEP();
    window.M = {}; const M = window.M; const fn = new Function('i', 'M', 'F', 'D', 'K', s.on);
    for (let i = 0; i < s.n; i += 1) {
      const F = D.foes().filter((f) => f.st !== 'ko' && f.npc === 'stand').sort((a, b) => a.d - b.d);
      fn(i, M, F, D, K); STEP();
    }
    K.all();
    return [D.save?.()?.hints ?? JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => localStorage[k].includes('hints'))) ?? '{}').hints, D.objective(), D.body().hp];
  }, [name, s]);
  const got = (r[0] ?? []).includes(`trick-${name}`);
  all += 1; if (got) ok += 1;
  console.log(name.padEnd(8), got ? 'ok' : 'NO', r[1], r[2]);
}
await g.page.screenshot({ path: 'shots/drill13.png' });
console.log(ok, 'of', all, g.errors); await g.browser.close(); process.exit(0);
