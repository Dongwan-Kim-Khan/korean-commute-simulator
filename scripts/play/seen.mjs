// A bot plays; in every picture of every film rays go from the camera to whom it is about: is a wall, a shelf, a car, or the player's own back in between?
//   node seen.mjs "<query>" <name> [seconds] [skill] [seed]     prints each film with the share of pictures in which they cannot be seen, pictures of the worst
import { fileURLToPath as here } from 'node:url';
import { open } from './lib.mjs';
import { install } from './bot.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [q, name, secs = '200', skill = '0.75', seed = '3'] = process.argv.slice(2);
const out = here(new URL('../../artifacts/seen', import.meta.url));
mkdirSync(out, { recursive: true });
const g = await open({ q: `${q.startsWith('&') ? '' : '&'}${q}&fresh&nostory&lock=0&seed=${seed}`, w: 800, h: 450 });
await install(g, { skill: +skill, fast: 1, seed: +seed, jumpy: 0.25 }); await g.dbg('god', true);
await g.page.evaluate(async () => {
  window.__NOSKIP__ = true;
  const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n)) ?? '/node_modules/three/build/three.module.js';
  const T = await import(url); const D = window.__TOEGEUN_DEBUG__; const ray = new T.Raycaster(); const A = new T.Vector3(); const B = new T.Vector3();
  let solid = []; let stamp = 0;
  const what = (o) => { const n = []; for (let p = o; p && n.length < 4; p = p.parent) if (p.name) n.push(p.name.replace(/\s+/g, '_')); const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; const m = Array.isArray(o.material) ? o.material[0] : o.material; return `${n.join('<') || g.type}[${[b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => v.toFixed(1)).join('x')},${m.color ? m.color.getHexString() : m.type}]`; };
  const collect = () => {
    const people = new Set(window.__THREE_GAME_TEST_HOOKS__.npcs().map((n) => n.person.root)); const mine = D.view().body; solid = [];
    const walk = (o) => {
      if (!o.visible || people.has(o) || o.uuid === mine || o.isSprite || o.isPoints || o.isInstancedMesh || o.isLine) return;
      if (o.isMesh && o.geometry.attributes.position?.count > 3 && o.geometry.attributes.position.isBufferAttribute) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m.transparent && m.depthWrite !== false && !o.userData.person) solid.push(o); }
      for (const c of o.children) walk(c);
    };
    walk(D.scene());
  };
  const near = (p, o, d, len, r) => { const t = Math.max(0, Math.min(len, (p[0] - o.x) * d.x + (p[1] - o.y) * d.y + (p[2] - o.z) * d.z)); return Math.hypot(o.x + d.x * t - p[0], o.y + d.y * t - p[1], o.z + d.z * t - p[2]) < r && t < len - 0.25; };
  window.__seen = () => {
    const c = D.cine(); if (!c.on) return null; const v = D.view(); if (!v.him || v.state === 'gone') return { on: true };
    const now = performance.now(); if (now - stamp > 400) { stamp = now; collect(); }
    A.set(v.m[12], v.m[13], v.m[14]); const F = [-v.m[8], -v.m[9], -v.m[10]];
    const test = (p, body) => {
      B.set(p[0] - A.x, p[1] - A.y, p[2] - A.z); const len = B.length(); B.normalize(); const cos = B.x * F[0] + B.y * F[1] + B.z * F[2];
      if (cos < 0.15) return 'away';
      ray.set(A, B); ray.near = v.near / Math.max(0.3, cos); ray.far = len - 0.3; const h = ray.far > ray.near ? ray.intersectObjects(solid, false)[0] : null;
      if (h) return `wall ${h.distance.toFixed(2)} ${what(h.object)}`;
      if (body && v.me) { const b = [v.me[0], v.me[1] - 0.5, v.me[2]]; if (near(v.me, A, B, len, 0.2) || near(b, A, B, len, 0.2)) return 'behind me'; }
      const star = window.__THREE_GAME_TEST_HOOKS__.npcs()[v.star];
      if (body) for (const n of window.__THREE_GAME_TEST_HOOKS__.npcs()) {
        const root = n.person.root; if (!root.visible || n === star || n.state === 'gone') continue;
        const wx = p[0] - A.x; const wz = p[2] - A.z; const t = ((n.pos.x - A.x) * wx + (n.pos.y - A.z) * wz) / (wx * wx + wz * wz || 1); if (t < 0.02 || t > 0.94) continue;
        if (Math.hypot(A.x + wx * t - n.pos.x, A.z + wz * t - n.pos.y) < 0.22 && A.y + (p[1] - A.y) * t - root.position.y < 1.5 * (n.person.look.height ?? 1)) return `other ${n.kind ?? ''}`;
      }
      return '';
    };
    const him = v.him; const chest = [him[0], him[1] - 0.45, him[2]];
    return { on: true, him: test(him, true), chest: test(chest, true), me: v.me ? test(v.me, false) : '', want: c.want, room: v.room };
  };
}).catch((e) => { console.log('setup', e.message); });
const t0 = Date.now(); let film = null; const films = []; let n = 0; let ended = '';
while (Date.now() - t0 < +secs * 1000) {
  const s = await g.page.evaluate(() => ({ s: window.__seen(), ph: window.__THREE_GAME_DIAGNOSTICS__.phase, z: (() => { const z = window.__TOEGEUN_DEBUG__.zone(); return z.phase ?? z.stage ?? z.at; })() })).catch((e) => ({ err: e.message }));
  if (s.err) { console.log(s.err.slice(0, 200)); break; }
  if (s.ph !== 'play') { ended = s.ph; break; }
  if (s.s) {
    if (!film) { film = { at: ((Date.now() - t0) / 1000).toFixed(0), z: s.z, n: 0, him: 0, me: 0, why: {}, pic: null, all: [] }; films.push(film); }
    film.n += 1; const hid = s.s.him && s.s.chest; const wall = /^(wall|other)/.test(String(s.s.him)) && /^(wall|other)/.test(String(s.s.chest));
    if (hid) { film.him += 1; const k = `${String(s.s.him).split(' ').slice(0, 1)}${s.s.him.startsWith('wall') ? ' ' + s.s.him.split(' ')[2] : ''}`; film.why[k] = (film.why[k] ?? 0) + 1; }
    if (String(s.s.me).startsWith('wall')) film.me += 1;
    if ((wall || String(s.s.me).startsWith('wall')) && !film.pic) { film.pic = `${name}_${String(n).padStart(3, '0')}`; n += 1; }
    if (film.all.length < 60) film.all.push([hid ? 'x' : String(s.s.me).startsWith('wall') ? 'm' : 'o', await g.page.screenshot({ type: 'jpeg', quality: 74 })]);
  } else film = null;
  await g.wait(70);
}
let bad = 0;
for (const f of films) { const share = f.him / f.n; if (f.pic || share > 0.4) { bad += 1; for (const [i, [w, b]] of f.all.entries()) writeFileSync(`${out}/${name}_${String(f.at).padStart(3, '0')}s_${String(i).padStart(2, '0')}${w}.jpg`, b); console.log(`${name} ${f.at}s ${f.z} pics ${f.n} hidden ${Math.round(share * 100)}% me ${Math.round((f.me / f.n) * 100)}% ${JSON.stringify(f.why)} ${f.pic ?? ''}`); } }
console.log(`${name}: ${films.length} films, ${bad} to look at, ${ended || 'time is up'}`);
await g.close(); process.exit(0);
