/**
 * Building blocks for the baked worlds (office, alley, hill, last train).
 *
 * A world is plain code: boxes, walls with holes, tubes, rounded things. Flat faces get a patch of a light map,
 * curved and small ones get their light per vertex; bake.mjs traces both (soft shadows, coloured lamps, two
 * bounces) and writes public/worlds/<name>.{json,bin,webp}. The same file also carries what the game needs to
 * walk in it: rooms, solid boxes, bars to hang from, signs, named places.
 *
 * Units: metres, y up. Colours are the paint, as seen in white light (sRGB hex).
 */
export const PATTERN = { none: 0, tile: 1, brick: 2, plank: 3, asphalt: 4, carpet: 5, snow: 6, panel: 7, paving: 8, speckle: 9, rib: 10 };

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const lin = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A material: paint, and optionally pattern, gloss (0..1), glow (0..1: shows its own colour), light-map density; cast false = no shadow. */
export function M(color, o = {}) {
  return { rgb: hex(color), pattern: PATTERN[o.pattern ?? 'none'], gloss: o.gloss ?? 0, glow: o.glow ?? 0, d: o.d, flick: o.flick ?? 0, cast: o.cast ?? true };
}

export class World {
  constructor(name, o = {}) {
    this.name = name;
    /** Texels per metre of the light map. */
    this.density = o.density ?? 10;
    this.width = o.width ?? 1024;
    this.sky = o.sky ?? null; // (dx, dy, dz) => [r, g, b] radiance, or null = closed
    this.range = o.range ?? 4;
    this.probeY = o.probeY ?? 1.15;
    this.faces = [];
    this.tris = [];
    this.lights = [];
    this.rooms = [];
    this.signs = [];
    this.glows = [];
    this.marks = {};
    this.probes = [];
    this.data = {};
    this.chunk = 'main';
    this.xf = null; // current transform
    this.warp = null; // bends whatever is placed: ([x, y, z]) => [x, y, z]
    this.shadow = true;
  }

  // ---------------------------------------------------------------- placing

  /** Run fn with everything turned by yaw (about y) and moved. */
  at(x, y, z, yaw, fn) {
    const keep = this.xf;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const here = (p) => [x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c];
    this.xf = keep ? (p) => keep(here(p)) : here;
    try {
      fn();
    } finally {
      this.xf = keep;
    }
    return this;
  }

  in(chunk, fn) {
    const keep = this.chunk;
    this.chunk = chunk;
    try {
      fn();
    } finally {
      this.chunk = keep;
    }
    return this;
  }

  p(v) {
    const q = this.xf ? this.xf(v) : v;
    return this.warp ? this.warp(q) : q;
  }

  /** Run fn on ground that bends: long flat things must be cut into pieces themselves (strip). */
  bend(warp, fn) {
    const keep = this.warp;
    this.warp = warp;
    try {
      fn();
    } finally {
      this.warp = keep;
    }
    return this;
  }

  /** A stiff thing standing on bent ground: placed as a whole where (x, z) ends up. */
  on(x, z, yaw, fn, y = 0) {
    const P = this.warp ? this.warp([x, y, z]) : [x, y, z];
    const keep = this.warp;
    this.warp = null;
    try {
      this.at(P[0], P[1], P[2], yaw, fn);
    } finally {
      this.warp = keep;
    }
    return this;
  }

  /** Ground from x0 to x1 in pieces of about `step`, across the points of the profile [[z, y], …] (z rising). */
  strip(x0, x1, profile, mat, step = 2, o) {
    const n = Math.max(1, Math.round((x1 - x0) / step));
    // which way the ground looks at its corners, so that the light runs on from one piece into the next
    const up = (x, k) => {
      const [z, y] = profile[k];
      const here = this.p([x, y, z]);
      const along = sub(this.p([x + 0.4, y, z]), this.p([x - 0.4, y, z]));
      const l = profile[k - 1], r = profile[k + 1];
      const a = l ? norm(sub(here, this.p([x, l[1], l[0]]))) : [0, 0, 0];
      const b = r ? norm(sub(this.p([x, r[1], r[0]]), here)) : [0, 0, 0];
      return norm(cross([a[0] + b[0], a[1] + b[1], a[2] + b[2]], along));
    };
    for (let i = 0; i < n; i += 1) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      for (let k = 0; k + 1 < profile.length; k += 1) {
        const [z0, y0] = profile[k];
        const [z1, y1] = profile[k + 1];
        this.quad([a, y1, z1], [b, y1, z1], [b, y0, z0], [a, y0, z0], Array.isArray(mat) ? mat[k] : mat, { ...o, ns: [up(a, k + 1), up(b, k + 1), up(b, k), up(a, k)] });
      }
    }
    return this;
  }

  // ---------------------------------------------------------------- flat faces

  /** Four corners, counter-clockwise seen from the front. */
  quad(a, b, c, d, mat, o = {}) {
    const P = [a, b, c, d].map((v) => this.p(v));
    const n = norm(cross(sub(P[1], P[0]), sub(P[3], P[0])));
    this.faces.push({ p: P, n, mat, w: len(sub(P[1], P[0])), h: len(sub(P[3], P[0])), d: o.d ?? mat.d, chunk: this.chunk, shadow: this.shadow && mat.cast && o.shadow !== false, ns: o.ns });
    return this;
  }

  floor(x0, x1, z0, z1, y, mat, o) {
    return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], mat, o);
  }

  ceil(x0, x1, z0, z1, y, mat, o) {
    return this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], mat, o);
  }

  /** Wall in the plane z, facing dir (+1 = +z). Holes: [[x0, x1, y0, y1], …]. */
  wallZ(z, x0, x1, y0, y1, dir, mat, holes = [], o) {
    for (const [a, b, c, d] of cut(x0, x1, y0, y1, holes)) {
      if (dir > 0) this.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z], mat, o);
      else this.quad([b, c, z], [a, c, z], [a, d, z], [b, d, z], mat, o);
    }
    return this;
  }

  /** Wall in the plane x, facing dir (+1 = +x). Holes: [[z0, z1, y0, y1], …]. */
  wallX(x, z0, z1, y0, y1, dir, mat, holes = [], o) {
    for (const [a, b, c, d] of cut(z0, z1, y0, y1, holes)) {
      if (dir > 0) this.quad([x, c, b], [x, c, a], [x, d, a], [x, d, b], mat, o);
      else this.quad([x, c, a], [x, c, b], [x, d, b], [x, d, a], mat, o);
    }
    return this;
  }

  /**
   * A box. r = chamfer (its strips are lit per vertex), skip = faces left out ('-y' = the bottom …),
   * small = all of it per vertex, m = other materials per face, e.g. { '+y': top }.
   */
  box(x0, x1, y0, y1, z0, z1, mat, o = {}) {
    const r = Math.min(o.r ?? 0, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01);
    const skip = o.skip ?? '';
    const of = (f) => o.m?.[f] ?? mat;
    const small = o.small ?? Math.max(x1 - x0, y1 - y0, z1 - z0) < 0.34;
    const face = (f, a, b, c, d) => {
      if (skip.includes(f)) return;
      if (small) this.flat([a, b, c, d], of(f));
      else this.quad(a, b, c, d, of(f), o);
    };
    const X0 = x0 + r, X1 = x1 - r, Y0 = y0 + r, Y1 = y1 - r, Z0 = z0 + r, Z1 = z1 - r;
    face('+y', [X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0]);
    face('-y', [X0, y0, Z0], [X1, y0, Z0], [X1, y0, Z1], [X0, y0, Z1]);
    face('+z', [X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1]);
    face('-z', [X1, Y0, z0], [X0, Y0, z0], [X0, Y1, z0], [X1, Y1, z0]);
    face('+x', [x1, Y0, Z1], [x1, Y0, Z0], [x1, Y1, Z0], [x1, Y1, Z1]);
    face('-x', [x0, Y0, Z0], [x0, Y0, Z1], [x0, Y1, Z1], [x0, Y1, Z0]);
    if (r > 0) {
      // edges: smooth normals from face to face, so the light rolls over them
      const has = (f) => !skip.includes(f);
      const e = (a, b, c, d, na, nb, fa, fb) => {
        if (has(fa) || has(fb)) this.smooth([a, b, c, d], [na, na, nb, nb], of(has(fa) ? fa : fb));
      };
      const X = [1, 0, 0], x = [-1, 0, 0], Y = [0, 1, 0], y = [0, -1, 0], Z = [0, 0, 1], z = [0, 0, -1];
      // along x
      e([X0, Y1, z1], [X1, Y1, z1], [X1, y1, Z1], [X0, y1, Z1], Z, Y, '+z', '+y');
      e([X1, Y1, z0], [X0, Y1, z0], [X0, y1, Z0], [X1, y1, Z0], z, Y, '-z', '+y');
      if (has('-y')) {
        e([X1, Y0, z1], [X0, Y0, z1], [X0, y0, Z1], [X1, y0, Z1], Z, y, '+z', '-y');
        e([X0, Y0, z0], [X1, Y0, z0], [X1, y0, Z0], [X0, y0, Z0], z, y, '-z', '-y');
      }
      // along z
      e([x1, Y1, Z1], [x1, Y1, Z0], [X1, y1, Z0], [X1, y1, Z1], X, Y, '+x', '+y');
      e([x0, Y1, Z0], [x0, Y1, Z1], [X0, y1, Z1], [X0, y1, Z0], x, Y, '-x', '+y');
      if (has('-y')) {
        e([x1, Y0, Z0], [x1, Y0, Z1], [X1, y0, Z1], [X1, y0, Z0], X, y, '+x', '-y');
        e([x0, Y0, Z1], [x0, Y0, Z0], [X0, y0, Z0], [X0, y0, Z1], x, y, '-x', '-y');
      }
      // along y
      e([X1, Y0, z1], [x1, Y0, Z1].slice(), [x1, Y1, Z1], [X1, Y1, z1], Z, X, '+z', '+x');
      e([x0, Y0, Z1], [X0, Y0, z1], [X0, Y1, z1], [x0, Y1, Z1], x, Z, '-x', '+z');
      e([X0, Y0, z0], [x0, Y0, Z0], [x0, Y1, Z0], [X0, Y1, z0], z, x, '-z', '-x');
      e([x1, Y0, Z0], [X1, Y0, z0], [X1, Y1, z0], [x1, Y1, Z0], X, z, '+x', '-z');
      // corners
      const k = (a, b, c, na, nb, nc, f) => {
        if (has(f)) this.tri([a, b, c], [na, nb, nc], of(f));
      };
      k([X1, Y1, z1], [x1, Y1, Z1], [X1, y1, Z1], Z, X, Y, '+y');
      k([x1, Y1, Z0], [X1, Y1, z0], [X1, y1, Z0], X, z, Y, '+y');
      k([X0, Y1, z0], [x0, Y1, Z0], [X0, y1, Z0], z, x, Y, '+y');
      k([x0, Y1, Z1], [X0, Y1, z1], [X0, y1, Z1], x, Z, Y, '+y');
      if (has('-y')) {
        k([x1, Y0, Z1], [X1, Y0, z1], [X1, y0, Z1], X, Z, y, '-y');
        k([X1, Y0, z0], [x1, Y0, Z0], [X1, y0, Z0], z, X, y, '-y');
        k([x0, Y0, Z0], [X0, Y0, z0], [X0, y0, Z0], x, z, y, '-y');
        k([X0, Y0, z1], [x0, Y0, Z1], [X0, y0, Z1], Z, x, y, '-y');
      }
    }
    return this;
  }

  // ---------------------------------------------------------------- lit per vertex

  tri(P, N, mat) {
    const p = P.map((v) => this.p(v));
    let n = N;
    if (this.xf) {
      const o = this.xf([0, 0, 0]);
      n = N.map((v) => sub(this.xf(v), o));
    }
    this.tris.push({ p, n: n.map(norm), mat, chunk: this.chunk, shadow: this.shadow && mat.cast });
    return this;
  }

  /** A quad with a normal per corner. */
  smooth(P, N, mat) {
    this.tri([P[0], P[1], P[2]], [N[0], N[1], N[2]], mat);
    this.tri([P[0], P[2], P[3]], [N[0], N[2], N[3]], mat);
    return this;
  }

  /** A flat quad lit per vertex. */
  flat(P, mat) {
    const n = norm(cross(sub(P[1], P[0]), sub(P[3], P[0])));
    return this.smooth(P, [n, n, n, n], mat);
  }

  /** Round post / pipe between two points. */
  tube(a, b, r, mat, seg = 8, o = {}) {
    const d = norm(sub(b, a));
    const u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
    const v = cross(d, u);
    const r1 = o.r1 ?? r;
    // long pipes are cut so the light can change along them
    const cuts = Math.max(1, Math.round(len(sub(b, a)) / (o.step ?? 1.6)));
    const ring = (t, i) => {
      const w = (i / seg) * Math.PI * 2;
      const rr = r + (r1 - r) * t;
      const n = [u[0] * Math.cos(w) + v[0] * Math.sin(w), u[1] * Math.cos(w) + v[1] * Math.sin(w), u[2] * Math.cos(w) + v[2] * Math.sin(w)];
      return { p: [a[0] + (b[0] - a[0]) * t + n[0] * rr, a[1] + (b[1] - a[1]) * t + n[1] * rr, a[2] + (b[2] - a[2]) * t + n[2] * rr], n };
    };
    for (let c = 0; c < cuts; c += 1) {
      for (let i = 0; i < seg; i += 1) {
        const A = ring(c / cuts, i), B = ring(c / cuts, i + 1), C = ring((c + 1) / cuts, i + 1), D = ring((c + 1) / cuts, i);
        this.smooth([A.p, B.p, C.p, D.p], [A.n, B.n, C.n, D.n], mat);
      }
    }
    if (o.caps !== false) {
      for (const [t, dir] of [[0, -1], [1, 1]]) {
        const c = t ? b : a;
        const n = [d[0] * dir, d[1] * dir, d[2] * dir];
        for (let i = 0; i < seg; i += 1) {
          const A = ring(t, i).p, B = ring(t, i + 1).p;
          this.tri(dir > 0 ? [c, A, B] : [c, B, A], [n, n, n], mat);
        }
      }
    }
    return this;
  }

  cyl(x, z, y0, y1, r, mat, seg = 12, o = {}) {
    return this.tube([x, y0, z], [x, y1, z], r, mat, seg, o);
  }

  ball(x, y, z, rx, ry, rz, mat, seg = 10, o = {}) {
    const rows = Math.max(3, Math.round(seg * 0.6));
    const from = o.from ?? 0; // 0 = whole, 0.5 = upper half only (from the top down to the middle)
    const pt = (i, j) => {
      const a = (i / seg) * Math.PI * 2;
      const b = (j / rows) * Math.PI * (1 - from);
      const n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      return { p: [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], n: norm([n[0] / rx, n[1] / ry, n[2] / rz]) };
    };
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < seg; i += 1) {
        const A = pt(i, j), B = pt(i, j + 1), C = pt(i + 1, j + 1), D = pt(i + 1, j);
        if (j > 0) this.tri([A.p, D.p, C.p], [A.n, D.n, C.n], mat);
        this.tri([A.p, C.p, B.p], [A.n, C.n, B.n], mat);
      }
    }
    return this;
  }

  /** A soft-edged slab of any outline (points clockwise seen from above): awnings, snow caps, rugs. */
  slab(points, y0, y1, mat, o = {}) {
    const n = points.length;
    let cx = 0, cz = 0;
    for (const [x, z] of points) {
      cx += x / n;
      cz += z / n;
    }
    for (let i = 0; i < n; i += 1) {
      const [ax, az] = points[i];
      const [bx, bz] = points[(i + 1) % n];
      this.tri([[cx, y1, cz], [bx, y1, bz], [ax, y1, az]], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], mat);
      const nn = norm([bz - az, 0, -(bx - ax)]);
      const s = nn[0] * (ax - cx) + nn[2] * (az - cz) < 0 ? -1 : 1;
      const N = [nn[0] * s, 0, nn[2] * s];
      const q = s > 0 ? [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]] : [[bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz]];
      this.smooth(q, [N, N, o.round ? [0, 1, 0] : N, o.round ? [0, 1, 0] : N], mat);
    }
    return this;
  }

  // ---------------------------------------------------------------- light

  /** A lamp that is a flat panel: centre, half vectors, radiance (linear rgb). Shines along u × v. */
  panel(c, u, v, rgb, o = {}) {
    const C = this.p(c);
    const O = this.p([0, 0, 0]);
    const U = sub(this.p(u), O);
    const V = sub(this.p(v), O);
    this.lights.push({ c: C, u: U, v: V, e: rgb, n: norm(cross(U, V)), chunk: this.chunk, far: o.far ?? 40 });
    return this;
  }

  /** A round lamp shining everywhere. */
  bulb(c, r, rgb, o = {}) {
    this.lights.push({ c: this.p(c), r, e: rgb, chunk: this.chunk, far: o.far ?? 30 });
    return this;
  }

  /** A soft halo drawn over the picture. */
  glow(x, y, z, size, color, a = 0.5, o = {}) {
    const P = this.p([x, y, z]);
    this.glows.push({ p: P.map(r3), s: size, c: color, a, chunk: this.chunk, ...o });
    return this;
  }

  // ---------------------------------------------------------------- for the game

  /** A place to walk in. */
  room(id, x0, x1, z0, z1, floor, ceil, o = {}) {
    const r = { id, box: [x0, x1, z0, z1].map(r3), floor, ceil, solids: [], rails: [], seats: [], ...o };
    this.rooms.push(r);
    this.cur = r;
    return r;
  }

  /** Something solid in the current room. o: top, stuff, base, stand. */
  solid(x0, x1, z0, z1, o = {}) {
    const a = this.p([x0, 0, z0]);
    const b = this.p([x1, 0, z1]);
    this.cur.solids.push({ b: [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[2], b[2])].map(r3), ...o });
    return this;
  }

  rail(x0, z0, x1, z1, y) {
    const a = this.p([x0, y, z0]);
    const b = this.p([x1, y, z1]);
    this.cur.rails.push([a[0], a[2], b[0], b[2], a[1]].map(r3));
    return this;
  }

  seat(x, y, z, yaw, o = {}) {
    const p = this.p([x, y, z]);
    const f = this.p([x + Math.sin(yaw) * 0.62, y, z + Math.cos(yaw) * 0.62]);
    this.cur.seats.push({ p: p.map(r3), yaw: r3(Math.atan2(f[0] - p[0], f[2] - p[2])), to: [r3(f[0]), r3(f[2])], ...o });
    return this;
  }

  /** Words on something: centre, size, which way it faces ('+z', '-z', '+x', '-x', '-y') or a yaw in rad. */
  sign(x, y, z, w, h, face, text, o = {}) {
    const yaw = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face] ?? face;
    const P = this.p([x, y, z]);
    const F = this.p([x + Math.sin(yaw), y, z + Math.cos(yaw)]);
    this.signs.push({ p: P.map(r3), w, h, yaw: r3(Math.atan2(F[0] - P[0], F[2] - P[2])), text, chunk: this.chunk, ...o });
    return this;
  }

  mark(name, x, z, yaw = 0, o = {}) {
    const P = this.p([x, 0, z]);
    (this.marks[name] ??= []).push({ x: r3(P[0]), z: r3(P[2]), yaw: r3(yaw), ...o });
    return this;
  }

  /** A grid of light probes for the people in it. */
  probe(id, x0, x1, z0, z1, step, y = null) {
    this.probes.push({ id, x0, x1, z0, z1, step, y: y ?? this.probeY });
    return this;
  }
}

export const r3 = (v) => Math.round(v * 1000) / 1000;

/** A rectangle minus rectangles, as rectangles. */
export function cut(x0, x1, y0, y1, holes) {
  if (holes.length === 0) return [[x0, x1, y0, y1]];
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i += 1) {
    const a = xs[i], b = xs[i + 1];
    const m = (a + b) / 2;
    const hs = holes.filter((h) => h[0] < m && h[1] > m).sort((p, q) => p[2] - q[2]);
    let y = y0;
    for (const h of hs) {
      if (h[2] > y + 1e-6) out.push([a, b, y, Math.min(h[2], y1)]);
      y = Math.max(y, h[3]);
    }
    if (y < y1 - 1e-6) out.push([a, b, y, y1]);
  }
  // join neighbours with the same height span
  const done = [];
  for (const r of out) {
    const k = done.find((d) => Math.abs(d[1] - r[0]) < 1e-6 && Math.abs(d[2] - r[2]) < 1e-6 && Math.abs(d[3] - r[3]) < 1e-6);
    if (k) k[1] = r[1];
    else done.push([...r]);
  }
  return done;
}
