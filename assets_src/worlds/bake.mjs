/**
 * Light baker: node bake.mjs <world> [--fast] [--out dir]
 *
 * Traces rays on the CPU (own BVH, worker threads): direct light from every lamp with soft shadows, then sky
 * and two bounces. Flat faces go into one light map, curved ones keep their light per vertex, and a grid of
 * probes tells the game how bright and what colour it is where a person stands.
 *
 * B = irradiance / pi, so a surface is drawn as paint x B. Stored as sqrt(B / range) in 8 bits.
 */
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { cpus } from 'node:os';
import { pack } from './pack.mjs';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { lin } from './kit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// ------------------------------------------------------------------ BVH

function buildBvh(V, count) {
  const order = new Int32Array(count);
  const lo = new Float32Array(count * 3);
  const hi = new Float32Array(count * 3);
  const ce = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    order[i] = i;
    for (let k = 0; k < 3; k += 1) {
      const a = V[i * 9 + k], b = V[i * 9 + 3 + k], c = V[i * 9 + 6 + k];
      lo[i * 3 + k] = Math.min(a, b, c);
      hi[i * 3 + k] = Math.max(a, b, c);
      ce[i * 3 + k] = (lo[i * 3 + k] + hi[i * 3 + k]) / 2;
    }
  }
  const box = []; // 6 per node
  const meta = []; // [left | first, count (0 = inner)] per node
  const BINS = 16;
  const make = (from, to) => {
    const id = meta.length / 2;
    meta.push(0, 0);
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const cb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i += 1) {
      const t = order[i];
      for (let k = 0; k < 3; k += 1) {
        b[k] = Math.min(b[k], lo[t * 3 + k]);
        b[k + 3] = Math.max(b[k + 3], hi[t * 3 + k]);
        cb[k] = Math.min(cb[k], ce[t * 3 + k]);
        cb[k + 3] = Math.max(cb[k + 3], ce[t * 3 + k]);
      }
    }
    box.push(b[0] - 1e-4, b[1] - 1e-4, b[2] - 1e-4, b[3] + 1e-4, b[4] + 1e-4, b[5] + 1e-4);
    const n = to - from;
    let best = null;
    if (n > 3) {
      for (let k = 0; k < 3; k += 1) {
        const w = cb[k + 3] - cb[k];
        if (w < 1e-5) continue;
        const bn = Array.from({ length: BINS }, () => ({ n: 0, b: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }));
        for (let i = from; i < to; i += 1) {
          const t = order[i];
          const q = Math.min(BINS - 1, Math.floor(((ce[t * 3 + k] - cb[k]) / w) * BINS));
          bn[q].n += 1;
          for (let j = 0; j < 3; j += 1) {
            bn[q].b[j] = Math.min(bn[q].b[j], lo[t * 3 + j]);
            bn[q].b[j + 3] = Math.max(bn[q].b[j + 3], hi[t * 3 + j]);
          }
        }
        const area = (q) => {
          const x = q[3] - q[0], y = q[4] - q[1], z = q[5] - q[2];
          return x < 0 ? 0 : x * y + y * z + z * x;
        };
        const join = (p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3]), Math.max(p[4], q[4]), Math.max(p[5], q[5])];
        const left = [];
        let acc = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        let cn = 0;
        for (let i = 0; i < BINS - 1; i += 1) {
          acc = join(acc, bn[i].b);
          cn += bn[i].n;
          left.push([cn, area(acc)]);
        }
        acc = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        cn = 0;
        for (let i = BINS - 1; i > 0; i -= 1) {
          acc = join(acc, bn[i].b);
          cn += bn[i].n;
          const [ln, la] = left[i - 1];
          if (ln === 0 || cn === 0) continue;
          const cost = ln * la + cn * area(acc);
          if (!best || cost < best.cost) best = { cost, k, at: cb[k] + (w * i) / BINS };
        }
      }
      if (best && best.cost >= n * ((b[3] - b[0]) * (b[4] - b[1]) + (b[4] - b[1]) * (b[5] - b[2]) + (b[5] - b[2]) * (b[3] - b[0])) && n <= 8) best = null;
    }
    if (!best) {
      meta[id * 2] = from;
      meta[id * 2 + 1] = n;
      return id;
    }
    let i = from;
    let j = to - 1;
    while (i <= j) {
      if (ce[order[i] * 3 + best.k] < best.at) i += 1;
      else {
        const t = order[i];
        order[i] = order[j];
        order[j] = t;
        j -= 1;
      }
    }
    if (i === from || i === to) i = (from + to) >> 1;
    make(from, i); // left child = id + 1
    const right = make(i, to);
    meta[id * 2] = right;
    return id;
  };
  make(0, count);
  return { box: Float32Array.from(box), meta: Int32Array.from(meta), order };
}

/** Everything a tracing thread needs, on shared memory. */
class Tracer {
  constructor(s) {
    Object.assign(this, s);
    this.stack = new Int32Array(96);
    this.hitT = 0;
    this.hitTri = -1;
    this.hitU = 0;
    this.hitV = 0;
  }

  /** Nearest hit (any = just whether something is in the way). E = v0, e1, e2 per triangle in tree order. */
  cast(ox, oy, oz, dx, dy, dz, far, any) {
    const { box, meta, E, stack } = this;
    const ix = 1 / (Math.abs(dx) < 1e-9 ? 1e-9 : dx);
    const iy = 1 / (Math.abs(dy) < 1e-9 ? 1e-9 : dy);
    const iz = 1 / (Math.abs(dz) < 1e-9 ? 1e-9 : dz);
    let best = far;
    let hit = -1;
    let sp = 0;
    let node = 0;
    for (;;) {
      const q = node * 6;
      const ax = (box[q] - ox) * ix, bx = (box[q + 3] - ox) * ix;
      const ay = (box[q + 1] - oy) * iy, by = (box[q + 4] - oy) * iy;
      const az = (box[q + 2] - oz) * iz, bz = (box[q + 5] - oz) * iz;
      const t0 = Math.max(ax < bx ? ax : bx, ay < by ? ay : by, az < bz ? az : bz, 0);
      const t1 = Math.min(ax > bx ? ax : bx, ay > by ? ay : by, az > bz ? az : bz, best);
      if (t0 <= t1) {
        const n = meta[node * 2 + 1];
        if (n === 0) {
          stack[sp] = meta[node * 2];
          sp += 1;
          node += 1;
          continue;
        }
        const first = meta[node * 2];
        for (let i = first; i < first + n; i += 1) {
          const o = i * 9;
          const e1x = E[o + 3], e1y = E[o + 4], e1z = E[o + 5];
          const e2x = E[o + 6], e2y = E[o + 7], e2z = E[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-10 && det < 1e-10) continue;
          const inv = 1 / det;
          const tx = ox - E[o], ty = oy - E[o + 1], tz = oz - E[o + 2];
          const u = (tx * px + ty * py + tz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 1e-4 && t < best) {
            if (any) return true;
            best = t;
            hit = i;
            this.hitU = u;
            this.hitV = v;
          }
        }
      }
      if (sp === 0) break;
      sp -= 1;
      node = stack[sp];
    }
    this.hitT = best;
    this.hitTri = hit;
    return hit >= 0;
  }
}

// ------------------------------------------------------------------ sampling

const hash = (n) => {
  let x = (n * 374761393 + 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const fract = (v) => v - Math.floor(v);

/** Light every sample point: S = [x, y, z, nx, ny, nz, flags] * n → out rgb (B), valid. */
function work(d) {
  const T = new Tracer(d);
  const { S, dir, ind, valid, next, counts, N, lights, triSurf, surfRgb, triTex, triB, texB, vertB, W, sky, triN, mode, rays, ls } = d;
  const skyAt = sky ? new Function('x', 'y', 'z', `return (${sky})(x, y, z)`) : null;
  const golden = 0.6180339887;
  for (;;) {
    const from = Atomics.add(next, 0, 256);
    if (from >= N) break;
    const to = Math.min(N, from + 256);
    for (let i = from; i < to; i += 1) {
      const px = S[i * 7], py = S[i * 7 + 1], pz = S[i * 7 + 2];
      const nx = S[i * 7 + 3], ny = S[i * 7 + 4], nz = S[i * 7 + 5];
      const probe = S[i * 7 + 6] === 1; // light from all round instead of a half space
      const ox = px + nx * 0.004, oy = py + ny * 0.004, oz = pz + nz * 0.004;
      const seed = hash(i * 3 + 11);
      const seed2 = hash(i * 7 + 5);
      if (mode === 0) {
        let r = 0, g = 0, b = 0;
        for (const L of lights) {
          const cx = L.c[0] - ox, cy = L.c[1] - oy, cz = L.c[2] - oz;
          const cd = Math.hypot(cx, cy, cz);
          if (cd > L.far) continue;
          const lum = Math.max(L.e[0], L.e[1], L.e[2]);
          if (L.r) {
            const area = Math.PI * L.r * L.r;
            const guess = (lum * area) / (cd * cd + 0.01) / Math.PI;
            if (guess < 0.0015) continue;
            const n = guess > 0.05 ? ls : Math.max(2, ls >> 1);
            let sum = 0;
            for (let k = 0; k < n; k += 1) {
              // a disc turned to the point
              const a = 2 * Math.PI * fract((k + seed) * golden + seed2);
              const q = Math.sqrt((k + seed) / n) * L.r;
              const ux = -cz / (Math.hypot(cx, cz) || 1), uz = cx / (Math.hypot(cx, cz) || 1);
              const wx = (cy * uz) / cd, wy = (cz * ux - cx * uz) / cd, wz = (-cy * ux) / cd;
              const lx = cx + (ux * Math.cos(a) + wx * Math.sin(a)) * q, ly = cy + wy * Math.sin(a) * q, lz = cz + (uz * Math.cos(a) + wz * Math.sin(a)) * q;
              const dd = Math.hypot(lx, ly, lz) || 1e-3;
              const cs = probe ? 0.5 : (lx * nx + ly * ny + lz * nz) / dd;
              if (cs <= 0) continue;
              if (!T.cast(ox, oy, oz, lx / dd, ly / dd, lz / dd, dd - L.r * 0.9 - 0.01, true)) sum += cs / (dd * dd);
            }
            const f = (sum / n) * area / Math.PI;
            r += L.e[0] * f;
            g += L.e[1] * f;
            b += L.e[2] * f;
          } else {
            const back = -(cx * L.n[0] + cy * L.n[1] + cz * L.n[2]);
            const area = 4 * L.a;
            const reach = Math.hypot(L.u[0], L.u[1], L.u[2]) + Math.hypot(L.v[0], L.v[1], L.v[2]);
            if (back <= -reach) continue;
            const guess = (lum * area) / (cd * cd + area * 0.3) / Math.PI;
            if (guess < 0.0015) continue;
            const n = guess > 0.04 ? ls : Math.max(3, ls >> 1);
            // long strips are cut into cells so every part of them is asked
            const nu = Math.max(1, Math.round(Math.sqrt((n * Math.hypot(...L.u)) / Math.max(1e-3, Math.hypot(...L.v)))));
            const nv = Math.max(1, Math.round(n / nu));
            let sum = 0;
            for (let iu = 0; iu < nu; iu += 1) {
              for (let iv = 0; iv < nv; iv += 1) {
                const su = ((iu + fract(seed + iv * golden)) / nu) * 2 - 1;
                const sv = ((iv + fract(seed2 + iu * golden)) / nv) * 2 - 1;
                const lx = cx + L.u[0] * su + L.v[0] * sv, ly = cy + L.u[1] * su + L.v[1] * sv, lz = cz + L.u[2] * su + L.v[2] * sv;
                const dd = Math.hypot(lx, ly, lz) || 1e-3;
                const cs = probe ? 0.5 : (lx * nx + ly * ny + lz * nz) / dd;
                const cl = -(lx * L.n[0] + ly * L.n[1] + lz * L.n[2]) / dd;
                if (cs <= 0 || cl <= 0) continue;
                if (!T.cast(ox, oy, oz, lx / dd, ly / dd, lz / dd, dd - 0.012, true)) sum += (cs * cl) / (dd * dd);
              }
            }
            const f = ((sum / (nu * nv)) * area) / Math.PI;
            r += L.e[0] * f;
            g += L.e[1] * f;
            b += L.e[2] * f;
          }
        }
        dir[i * 3] = r;
        dir[i * 3 + 1] = g;
        dir[i * 3 + 2] = b;
      } else {
        // sky and bounce: a cosine-weighted half dome
        const s = nz >= 0 ? 1 : -1;
        const a0 = -1 / (s + nz), b0 = nx * ny * a0;
        const tx = 1 + s * nx * nx * a0, ty = s * b0, tz = -s * nx;
        const ux = b0, uy = s + ny * ny * a0, uz = -ny;
        let r = 0, g = 0, b = 0, inside = 0;
        for (let k = 0; k < rays; k += 1) {
          const q = (k + seed) / rays;
          const a = 2 * Math.PI * fract(k * golden + seed2);
          let dx, dy, dz;
          if (probe) {
            dy = 1 - 2 * q;
            const h = Math.sqrt(Math.max(0, 1 - dy * dy));
            dx = Math.cos(a) * h;
            dz = Math.sin(a) * h;
          } else {
            const h = Math.sqrt(q), c = Math.sqrt(1 - q);
            const x = Math.cos(a) * h, y = Math.sin(a) * h;
            dx = tx * x + ux * y + nx * c;
            dy = ty * x + uy * y + ny * c;
            dz = tz * x + uz * y + nz * c;
          }
          if (T.cast(ox, oy, oz, dx, dy, dz, 200, false)) {
            const t = T.hitTri;
            if (dx * triN[t * 3] + dy * triN[t * 3 + 1] + dz * triN[t * 3 + 2] > 0) {
              if (T.hitT < 1.2) inside += 1;
              continue;
            }
            const u = T.hitU, v = T.hitV, w = 1 - u - v;
            let R, G, B;
            if (triTex[t * 6] >= 0) {
              const x = Math.round(triTex[t * 6] * w + triTex[t * 6 + 2] * u + triTex[t * 6 + 4] * v);
              const y = Math.round(triTex[t * 6 + 1] * w + triTex[t * 6 + 3] * u + triTex[t * 6 + 5] * v);
              const o = (y * W + x) * 3;
              R = texB[o];
              G = texB[o + 1];
              B = texB[o + 2];
            } else {
              const v0 = triB[t] * 3;
              R = vertB[v0] * w + vertB[v0 + 3] * u + vertB[v0 + 6] * v;
              G = vertB[v0 + 1] * w + vertB[v0 + 4] * u + vertB[v0 + 7] * v;
              B = vertB[v0 + 2] * w + vertB[v0 + 5] * u + vertB[v0 + 8] * v;
            }
            const m = triSurf[t] * 3;
            r += surfRgb[m] * R;
            g += surfRgb[m + 1] * G;
            b += surfRgb[m + 2] * B;
          } else if (skyAt) {
            const c = skyAt(dx, dy, dz);
            r += c[0];
            g += c[1];
            b += c[2];
          }
        }
        ind[i * 3] = r / rays;
        ind[i * 3 + 1] = g / rays;
        ind[i * 3 + 2] = b / rays;
        valid[i] = inside > rays * 0.3 ? 0 : 1;
      }
    }
    Atomics.add(counts, 0, to - from);
  }
}

if (!isMainThread) {
  work(workerData);
  parentPort.postMessage('done');
}

const shared = (Type, n) => new Type(new SharedArrayBuffer(n * Type.BYTES_PER_ELEMENT));
const share = (a) => {
  const s = shared(a.constructor, a.length);
  s.set(a);
  return s;
};

async function run(data) {
  Atomics.store(data.next, 0, 0);
  const n = Math.max(1, cpus().length - 2);
  await Promise.all(
    Array.from({ length: n }, () => new Promise((ok, no) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: data });
      w.on('message', ok);
      w.on('error', no);
    })),
  );
}

// ------------------------------------------------------------------ PNG

const crcT = Int32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y += 1) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const part = (type, body) => {
    const b = Buffer.alloc(body.length + 12);
    b.writeUInt32BE(body.length, 0);
    b.write(type, 4, 'latin1');
    body.copy(b, 8);
    let c = -1;
    for (let i = 4; i < 8 + body.length; i += 1) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8);
    b.writeInt32BE(c ^ -1, body.length + 8);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw, { level: 6 })), part('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------ main

export async function bake(world, { fast = false, out }) {
  const t0 = Date.now();
  const say = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`.padStart(7), m);
  const { faces, tris } = world;
  const W = world.width;

  // ---- charts: every flat face gets its own patch, its corner texels exactly on the corners
  const k0 = fast ? 0.5 : 1;
  for (const f of faces) {
    const d = (f.d ?? world.density) * k0;
    f.tw = Math.min(W, Math.max(2, Math.round(f.w * d) + 1));
    f.th = Math.min(W, Math.max(2, Math.round(f.h * d) + 1));
    f.turn = f.th > f.tw; // lay tall ones down: shelves pack better
    f.cw = f.turn ? f.th : f.tw;
    f.ch = f.turn ? f.tw : f.th;
  }
  const byH = [...faces].sort((a, b) => b.ch - a.ch || b.cw - a.cw);
  let sx = 0, sy = 0, sh = 0;
  const shelves = [];
  for (const f of byH) {
    // the first shelf with room left whose height is not much too big
    let s = shelves.find((q) => q.x + f.cw <= W && f.ch <= q.h && f.ch >= q.h * 0.72);
    if (!s) {
      s = { x: 0, y: sy + sh, h: f.ch };
      sy = s.y;
      sh = s.h;
      shelves.push(s);
    }
    f.cx = s.x;
    f.cy = s.y;
    s.x += f.cw;
  }
  void sx;
  const H = Math.ceil((sy + sh) / 4) * 4;

  // ---- triangles for the tracer
  const nt = faces.length * 2 + tris.length;
  const V = new Float32Array(nt * 9);
  const surf = [];
  const surfId = new Map();
  const idOf = (m) => {
    const key = m.rgb.join();
    if (!surfId.has(key)) {
      surfId.set(key, surf.length / 3);
      // paint never bounces everything back
      surf.push(...lin(m.rgb).map((v) => Math.min(0.85, v)));
    }
    return surfId.get(key);
  };
  const tex = new Float32Array(nt * 6).fill(-1);
  const triSurf = new Int32Array(nt);
  const triB = new Int32Array(nt).fill(-1);
  const N3 = new Float32Array(nt * 3);
  const solid = new Uint8Array(nt);
  let t = 0;
  for (const f of faces) {
    const at = (u, v) => (f.turn ? [f.cx + v * (f.th - 1), f.cy + u * (f.tw - 1)] : [f.cx + u * (f.tw - 1), f.cy + v * (f.th - 1)]);
    f.at = at;
    const uv = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      V.set([...f.p[a], ...f.p[b], ...f.p[c]], t * 9);
      tex.set([...uv[a], ...uv[b], ...uv[c]], t * 6);
      N3.set(f.n, t * 3);
      triSurf[t] = idOf(f.mat);
      solid[t] = f.shadow && f.mat.glow < 0.5 ? 1 : 0;
      t += 1;
    }
  }
  tris.forEach((q, i) => {
    V.set([...q.p[0], ...q.p[1], ...q.p[2]], t * 9);
    N3.set([q.n[0][0] + q.n[1][0] + q.n[2][0], q.n[0][1] + q.n[1][1] + q.n[2][1], q.n[0][2] + q.n[1][2] + q.n[2][2]], t * 3);
    triSurf[t] = idOf(q.mat);
    triB[t] = i * 3;
    solid[t] = q.shadow && q.mat.glow < 0.5 ? 1 : 0;
    t += 1;
  });
  // only what throws shadows goes into the tree (glowing panels would shade their own lamps)
  const keep = [];
  for (let i = 0; i < nt; i += 1) if (solid[i]) keep.push(i);
  const VK = new Float32Array(keep.length * 9);
  keep.forEach((o, i) => VK.set(V.subarray(o * 9, o * 9 + 9), i * 9));
  const bvh = buildBvh(VK, keep.length);
  const E = shared(Float32Array, keep.length * 9);
  const pick = (src, n) => {
    const a = shared(src.constructor, keep.length * n);
    for (let i = 0; i < keep.length; i += 1) for (let k = 0; k < n; k += 1) a[i * n + k] = src[keep[bvh.order[i]] * n + k];
    return a;
  };
  for (let i = 0; i < keep.length; i += 1) {
    const o = bvh.order[i] * 9;
    for (let k = 0; k < 3; k += 1) {
      E[i * 9 + k] = VK[o + k];
      E[i * 9 + 3 + k] = VK[o + 3 + k] - VK[o + k];
      E[i * 9 + 6 + k] = VK[o + 6 + k] - VK[o + k];
    }
  }

  // ---- sample points: texels, vertices, probes
  const pts = [];
  const back = [];
  for (const f of faces) {
    const [A, B, , D] = f.p;
    const C = f.p[2];
    for (let j = 0; j < f.th; j += 1) {
      for (let i = 0; i < f.tw; i += 1) {
        // corner texels sit on the edge: asked a little inside, so a wall standing there does not swallow them
        const iu = Math.min(0.4 / (f.tw - 1), 0.024 / Math.max(f.w, 1e-3));
        const iv = Math.min(0.4 / (f.th - 1), 0.024 / Math.max(f.h, 1e-3));
        const u = Math.min(1 - iu, Math.max(iu, i / (f.tw - 1)));
        const v = Math.min(1 - iv, Math.max(iv, j / (f.th - 1)));
        const P = [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v);
        let nn = f.n;
        if (f.ns) {
          const q = [0, 1, 2].map((k) => (f.ns[0][k] * (1 - u) + f.ns[1][k] * u) * (1 - v) + (f.ns[3][k] * (1 - u) + f.ns[2][k] * u) * v);
          const l = Math.hypot(q[0], q[1], q[2]) || 1;
          nn = [q[0] / l, q[1] / l, q[2] / l];
        }
        pts.push(P[0], P[1], P[2], nn[0], nn[1], nn[2], 0);
        const [x, y] = f.at(i / (f.tw - 1), j / (f.th - 1));
        back.push(Math.round(y) * W + Math.round(x));
      }
    }
  }
  const nTex = back.length;
  for (const q of tris) {
    const c = [0, 1, 2].map((k) => (q.p[0][k] + q.p[1][k] + q.p[2][k]) / 3);
    for (let i = 0; i < 3; i += 1) {
      // a touch toward the middle of the triangle, off the corner
      const p = q.p[i].map((v, k) => v + (c[k] - v) * 0.06);
      pts.push(p[0], p[1], p[2], q.n[i][0], q.n[i][1], q.n[i][2], 0);
    }
  }
  const nVert = tris.length * 3;
  const grids = world.probes.map((g) => ({ ...g, nx: Math.max(2, Math.round((g.x1 - g.x0) / g.step) + 1), nz: Math.max(2, Math.round((g.z1 - g.z0) / g.step) + 1) }));
  let nProbe = 0;
  for (const g of grids) {
    g.first = nProbe;
    for (let j = 0; j < g.nz; j += 1) {
      for (let i = 0; i < g.nx; i += 1) {
        const x = g.x0 + ((g.x1 - g.x0) * i) / (g.nx - 1), z = g.z0 + ((g.z1 - g.z0) * j) / (g.nz - 1);
        pts.push(x, typeof g.y === 'function' ? g.y(x, z) : g.y, z, 0, 1, 0, 1);
        nProbe += 1;
      }
    }
  }
  const N = nTex + nVert + nProbe;
  say(`${faces.length} faces, ${tris.length} tris, ${world.lights.length} lamps, map ${W}x${H} (${Math.round((nTex / (W * H)) * 100)}% used), ${N} points`);

  const texB = shared(Float32Array, W * H * 3);
  const vertB = shared(Float32Array, Math.max(3, nVert * 3));
  const data = {
    box: share(bvh.box), meta: share(bvh.meta), E, triSurf: pick(triSurf, 1), triTex: pick(tex, 6), triB: pick(triB, 1), triN: pick(N3, 3), surfRgb: share(Float32Array.from(surf)),
    S: share(Float32Array.from(pts)), N, W, texB, vertB,
    dir: shared(Float32Array, N * 3), ind: shared(Float32Array, N * 3), valid: shared(Uint8Array, N), next: shared(Int32Array, 1), counts: shared(Int32Array, 1),
    lights: world.lights.map((l) => ({ ...l, a: l.r ? 0 : Math.hypot(l.u[1] * l.v[2] - l.u[2] * l.v[1], l.u[2] * l.v[0] - l.u[0] * l.v[2], l.u[0] * l.v[1] - l.u[1] * l.v[0]) })),
    sky: world.sky ? world.sky.toString() : null,
    ls: fast ? 6 : 16, rays: fast ? 32 : 144, mode: 0,
  };
  await run(data);
  say('direct');

  const D = data.dir;
  const I = data.ind;
  const spread = (from) => {
    for (let i = 0; i < nTex; i += 1) for (let k = 0; k < 3; k += 1) texB[back[i] * 3 + k] = D[i * 3 + k] + (from ? I[i * 3 + k] : 0);
    for (let i = 0; i < nVert; i += 1) for (let k = 0; k < 3; k += 1) vertB[i * 3 + k] = D[(nTex + i) * 3 + k] + (from ? I[(nTex + i) * 3 + k] : 0);
  };
  spread(false);
  data.mode = 1;
  for (let b = 0; b < (fast ? 1 : 2); b += 1) {
    await run(data);
    clean(faces, D, I, data.valid);
    spread(true);
    say(`bounce ${b + 1}`);
  }

  // ---- write
  const range = world.range;
  const enc = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / range) * 255)));
  const img = Buffer.alloc(W * H * 3);
  let top = 0;
  for (let i = 0; i < W * H * 3; i += 1) {
    top = Math.max(top, texB[i]);
    img[i] = enc(texB[i]);
  }
  const chunks = [...new Set([...faces, ...tris].map((f) => f.chunk))];
  const vtx = [];
  const idx = [];
  const meta = [];
  const u8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const STRIDE = 28;
  const put = (p, m, light, uv) => {
    const b = Buffer.alloc(STRIDE);
    b.writeFloatLE(p[0], 0);
    b.writeFloatLE(p[1], 4);
    b.writeFloatLE(p[2], 8);
    b[12] = u8(m.rgb[0]);
    b[13] = u8(m.rgb[1]);
    b[14] = u8(m.rgb[2]);
    b[15] = u8(m.glow);
    b[16] = light ? enc(light[0]) : 0;
    b[17] = light ? enc(light[1]) : 0;
    b[18] = light ? enc(light[2]) : 0;
    b[19] = light ? 0 : 255;
    b.writeUInt16LE(uv ? Math.round((uv[0] / W) * 65535) : 0, 20);
    b.writeUInt16LE(uv ? Math.round((uv[1] / H) * 65535) : 0, 22);
    b[24] = m.pattern;
    b[25] = u8(m.gloss);
    b[26] = m.flick;
    vtx.push(b);
  };
  for (const c of chunks) {
    const v0 = vtx.length;
    const i0 = idx.length;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const grow = (p) => p.forEach((v, k) => {
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v);
    });
    for (const f of faces) {
      if (f.chunk !== c) continue;
      const o = vtx.length - v0;
      const uv = [f.at(0, 0), f.at(1, 0), f.at(1, 1), f.at(0, 1)];
      f.p.forEach((p, k) => {
        put(p, f.mat, null, [uv[k][0] + 0.5, uv[k][1] + 0.5]);
        grow(p);
      });
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    // vertices of curved things are shared where place, paint and light agree
    const seen = new Map();
    tris.forEach((q, i) => {
      if (q.chunk !== c) return;
      for (let k = 0; k < 3; k += 1) {
        const l = [0, 1, 2].map((a) => vertB[(i * 3 + k) * 3 + a]);
        const key = q.p[k].map((v) => v.toFixed(4)).join() + q.n[k].map((v) => v.toFixed(2)).join() + q.mat.rgb.join() + q.mat.glow + q.mat.gloss + q.mat.pattern + q.mat.flick;
        let id = seen.get(key);
        if (id === undefined) {
          id = vtx.length - v0;
          seen.set(key, id);
          put(q.p[k], q.mat, l, null);
          grow(q.p[k]);
        }
        idx.push(id);
      }
    });
    meta.push({ id: c, v: [v0, vtx.length - v0], i: [i0, idx.length - i0], lo: lo.map((v) => +v.toFixed(3)), hi: hi.map((v) => +v.toFixed(3)) });
  }
  const bin = pack(Buffer.concat(vtx), vtx.length, idx);
  mkdirSync(out, { recursive: true });
  const base = path.join(out, world.name);
  writeFileSync(`${base}.bin`, bin);
  const tmp = `${base}.tmp.png`;
  writeFileSync(tmp, png(W, H, img));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-c:v', 'libwebp', '-quality', '92', '-compression_level', '6', '-preset', 'picture', `${base}.webp`]);
  unlinkSync(tmp);
  const probes = grids.map((g) => {
    const rgb = Buffer.alloc(g.nx * g.nz * 3);
    for (let i = 0; i < g.nx * g.nz; i += 1) {
      const s = nTex + nVert + g.first + i;
      for (let k = 0; k < 3; k += 1) rgb[i * 3 + k] = enc(D[s * 3 + k] + I[s * 3 + k]);
    }
    return { id: g.id, x0: g.x0, x1: g.x1, z0: g.z0, z1: g.z1, nx: g.nx, nz: g.nz, rgb: rgb.toString('base64') };
  });
  const json = {
    name: world.name, range, lm: [W, H], verts: vtx.length, chunks: meta, rooms: world.rooms, signs: world.signs, glows: world.glows, marks: world.marks, probes, data: world.data,
  };
  writeFileSync(`${base}.json`, JSON.stringify(json));
  say(`brightest ${top.toFixed(2)} (range ${range}); ${vtx.length} vertices, ${idx.length / 3} triangles, bin ${(bin.length / 1024).toFixed(0)} KB`);
}

/** Points swallowed by furniture take their neighbours' light; the noise of the bounce is smoothed inside each face. */
function clean(faces, D, I, valid) {
  let o = 0;
  for (const f of faces) {
    const w = f.tw, h = f.th;
    const at = (x, y) => o + y * w + x;
    for (let pass = 0; pass < 6; pass += 1) {
      const fix = [];
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (valid[at(x, y)]) continue;
          let n = 0;
          const a = [0, 0, 0, 0, 0, 0];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const X = x + dx, Y = y + dy;
            if (X < 0 || Y < 0 || X >= w || Y >= h || !valid[at(X, Y)]) continue;
            n += 1;
            for (let k = 0; k < 3; k += 1) {
              a[k] += D[at(X, Y) * 3 + k];
              a[k + 3] += I[at(X, Y) * 3 + k];
            }
          }
          if (n > 0) fix.push([at(x, y), a.map((v) => v / n)]);
        }
      }
      if (fix.length === 0) break;
      for (const [i, a] of fix) {
        for (let k = 0; k < 3; k += 1) {
          D[i * 3 + k] = a[k];
          I[i * 3 + k] = a[k + 3];
        }
        valid[i] = 1;
      }
    }
    // 5-tap both ways on the bounce, 3-tap on the direct light
    for (const [A, wide] of [[I, 2], [D, 1]]) {
      const tmp = new Float32Array(w * h * 3);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            for (let k = 0; k < 3; k += 1) {
              let s = 0, n = 0;
              for (let q = -wide; q <= wide; q += 1) {
                const X = x + dx * q, Y = y + dy * q;
                if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
                const g = q === 0 ? 1 : wide === 2 ? (Math.abs(q) === 1 ? 0.7 : 0.35) : 0.35;
                s += A[at(X, Y) * 3 + k] * g;
                n += g;
              }
              tmp[(y * w + x) * 3 + k] = s / n;
            }
          }
        }
        for (let i = 0; i < w * h * 3; i += 1) A[o * 3 + i] = tmp[i];
      }
    }
    o += w * h;
  }
}

if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const name = process.argv[2];
  const fast = process.argv.includes('--fast');
  const mod = await import(pathToFileURL(path.join(HERE, `${name}.mjs`)).href);
  await bake(mod.default(), { fast, out: path.join(HERE, '../../public/worlds') });
}
