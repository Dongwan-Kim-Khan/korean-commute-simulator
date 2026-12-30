/**
 * Before a bake: node assets_src/worlds/check.mjs [world ...]      (no browser, a few seconds per world)
 *
 *  1. two faces in one place. Painted differently, looking the same way, less than half a millimetre apart: they flicker
 *     against each other. Only those somebody could see: from just in front of them a third of the rays get further than 0.6 m.
 *     The undersides of cars and the outside of the office corridors may be in the list; nobody looks there.
 *  2. words with something standing right in front of them, a pole through a sign. How much of them, and how near.
 */
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['monday', 'office', 'alley', 'hill', 'store', 'train'];
const APART = 0.0005;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((q) => q / l);
};
/** Two directions along a face. */
const along = (n) => {
  const u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
  return [u, cross(n, u)];
};
const area = (p) => {
  let s = 0;
  for (let i = 0; i < p.length; i += 1) s += p[i][0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * p[i][1];
  return s / 2;
};
/** What two convex outlines have in common. */
const common = (a, b) => {
  let out = a;
  const way = area(b) > 0 ? 1 : -1;
  for (let i = 0; i < b.length && out.length > 0; i += 1) {
    const p = b[i];
    const q = b[(i + 1) % b.length];
    const side = (v) => way * ((q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]));
    const from = out;
    out = [];
    for (let k = 0; k < from.length; k += 1) {
      const v = from[k];
      const w = from[(k + 1) % from.length];
      const sv = side(v);
      const sw = side(w);
      if (sv >= 0) out.push(v);
      if ((sv > 0 && sw < 0) || (sv < 0 && sw > 0)) {
        const t = sv / (sv - sw);
        out.push([v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t]);
      }
    }
  }
  return out;
};
const hex = (m) => `#${m.rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
const at = (p) => p.map((v) => v.toFixed(2)).join(', ');

for (const name of names) {
  const world = (await import(pathToFileURL(path.join(HERE, `${name}.mjs`)).href)).default();
  const T = [];
  const add = (p, mat, chunk, of) => {
    const n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    if (Math.hypot(...n) > 1e-5) T.push({ p, n: unit(n), mat, chunk, of, i: T.length });
  };
  world.faces.forEach((f, i) => {
    add([f.p[0], f.p[1], f.p[2]], f.mat, f.chunk, i);
    add([f.p[0], f.p[2], f.p[3]], f.mat, f.chunk, i);
  });
  world.tris.forEach((q, i) => {
    const back = dot(cross(sub(q.p[1], q.p[0]), sub(q.p[2], q.p[0])), q.n[0]) < 0;
    add(back ? [q.p[0], q.p[2], q.p[1]] : q.p, q.mat, q.chunk, -1 - i);
  });

  // a grid over the ground plan, for rays
  const cells = new Map();
  const cell = (x, z) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const t of T) {
    const xs = t.p.map((q) => q[0]);
    const zs = t.p.map((q) => q[2]);
    for (let x = Math.floor(Math.min(...xs)); x <= Math.floor(Math.max(...xs)); x += 1) {
      for (let z = Math.floor(Math.min(...zs)); z <= Math.floor(Math.max(...zs)); z += 1) {
        const k = `${x},${z}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(t);
      }
    }
  }
  /** Metres to the first face, `far` if there is none. `front`: only faces that look back at the ray. */
  const ray = (o, d, far, front = false) => {
    let best = far;
    const keys = new Set();
    for (let s = 0; s <= far + 0.05; s += 0.1) keys.add(cell(o[0] + d[0] * s, o[2] + d[2] * s));
    for (const k of keys) {
      for (const t of cells.get(k) ?? []) {
        const e1 = sub(t.p[1], t.p[0]);
        const e2 = sub(t.p[2], t.p[0]);
        const h = cross(d, e2);
        const a = dot(e1, h);
        if (front ? a < 1e-9 : Math.abs(a) < 1e-9) continue;
        const s0 = sub(o, t.p[0]);
        const u = dot(s0, h) / a;
        if (u < 0 || u > 1) continue;
        const q = cross(s0, e1);
        const v = dot(d, q) / a;
        if (v < 0 || u + v > 1) continue;
        const r = dot(e2, q) / a;
        if (r > 1e-3 && r < best) best = r;
      }
    }
    return best;
  };

  // ---------------------------------------------------------------- two faces in one place
  const planes = new Map();
  for (const t of T) {
    const d = dot(t.n, t.p[0]);
    const key = t.n.map((v) => Math.round(v * 200)).join();
    for (const q of [Math.floor(d / 0.004), Math.floor(d / 0.004) + 1]) {
      const k = `${key}|${q}`;
      if (!planes.has(k)) planes.set(k, []);
      planes.get(k).push(t);
    }
  }
  const done = new Set();
  const spots = [];
  for (const list of planes.values()) {
    if (list.length < 2) continue;
    const { n } = list[0];
    const [U, V] = along(n);
    for (const t of list) {
      t.q = t.p.map((p) => [dot(p, U), dot(p, V)]);
      t.lo = [Math.min(...t.q.map((p) => p[0])), Math.min(...t.q.map((p) => p[1]))];
      t.hi = [Math.max(...t.q.map((p) => p[0])), Math.max(...t.q.map((p) => p[1]))];
    }
    list.sort((a, b) => a.lo[0] - b.lo[0]);
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      for (let j = i + 1; j < list.length && list[j].lo[0] < a.hi[0]; j += 1) {
        const b = list[j];
        if (a.of === b.of || b.lo[1] >= a.hi[1] || b.hi[1] <= a.lo[1]) continue;
        const key = a.i < b.i ? `${a.i},${b.i}` : `${b.i},${a.i}`;
        if (done.has(key)) continue;
        done.add(key);
        if (a.mat === b.mat || (hex(a.mat) === hex(b.mat) && a.mat.glow === b.mat.glow && a.mat.pattern === b.mat.pattern)) continue;
        if (Math.abs(dot(n, a.p[0]) - dot(n, b.p[0])) > APART) continue;
        const both = common(a.q, b.q);
        const size = both.length < 3 ? 0 : Math.abs(area(both));
        if (size < 0.0015) continue;
        const c = both.reduce((s, p) => [s[0] + p[0] / both.length, s[1] + p[1] / both.length], [0, 0]);
        const d = dot(n, a.p[0]);
        const p = [0, 1, 2].map((q) => U[q] * c[0] + V[q] * c[1] + n[q] * d);
        const eye = p.map((v, q) => v + n[q] * 0.02);
        let free = 0;
        for (let k = 0; k < 14; k += 1) {
          const up = 0.25 + 0.05 * k;
          const r = Math.sqrt(1 - up * up);
          const w = k * 2.4;
          if (ray(eye, [0, 1, 2].map((q) => n[q] * up + U[q] * r * Math.cos(w) + V[q] * r * Math.sin(w)), 0.6) >= 0.6) free += 1;
        }
        if (free < 5) continue;
        const same = spots.find((s) => s.a === hex(a.mat) && s.b === hex(b.mat) && dot(s.n, n) > 0.99 && Math.hypot(...sub(s.p, p)) < 3);
        if (same) same.size += size;
        else spots.push({ a: hex(a.mat), b: hex(b.mat), n, p, size, chunk: a.chunk });
      }
    }
  }
  console.log(`== ${name}: ${spots.length} place(s) where two faces share one plane`);
  for (const s of spots.sort((a, b) => b.size - a.size).slice(0, 30)) console.log(`   ${(s.size * 1e4).toFixed(0).padStart(6)} cm²  ${s.a} and ${s.b}  at ${at(s.p)}  facing ${s.n.map((v) => v.toFixed(1)).join(' ')}  in ${s.chunk}`);

  // ---------------------------------------------------------------- words behind something
  const hidden = [];
  for (const s of world.signs) {
    const pitch = s.pitch ?? 0;
    const f = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
    const right = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)];
    // leaning forward: the top comes toward the reader
    const up = [f[0] * Math.sin(pitch), Math.cos(pitch), f[2] * Math.sin(pitch)];
    const n = [f[0] * Math.cos(pitch), -Math.sin(pitch), f[2] * Math.cos(pitch)];
    const F = 0.35;
    let cover = 0;
    let near = F;
    for (let i = 0; i < 15; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        const a = ((i + 0.5) / 15 - 0.5) * s.w * 0.96;
        const b = ((j + 0.5) / 5 - 0.5) * s.h * 0.9;
        const r = ray([0, 1, 2].map((k) => s.p[k] + right[k] * a + up[k] * b + n[k] * F), n.map((v) => -v), F - 0.003, true);
        if (r >= F - 0.0031) continue;
        cover += 1 / 75;
        near = Math.min(near, F - r);
      }
    }
    if (cover > 0.05) hidden.push({ s, cover, near });
  }
  console.log(`   ${hidden.length} of ${world.signs.length} signs have something in front of them`);
  for (const { s, cover, near } of hidden.sort((a, b) => b.cover - a.cover).slice(0, 30)) console.log(`   ${(cover * 100).toFixed(0).padStart(4)}%  ${JSON.stringify(s.text)}  at ${at(s.p)}  in ${s.chunk}, from ${(near * 100).toFixed(1)} cm`);
}
