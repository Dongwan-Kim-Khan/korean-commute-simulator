import { M, World } from './kit.mjs';

/**
 * Thursday: snow on a hill of small apartment houses, down to the main road. The way is put together at run
 * time from pieces, each baked on its own: it goes along +x, falls by its slope profile and swings sideways by
 * `dz` (both ends straight), so any piece fits after any other.
 *
 *   top   the last bus stop, flat, then over the edge
 *   v*    the street between the houses        tun  under the railway
 *   yard  the playground half way (flat)       p*   the park: wide, trees, no walls
 *   m*    the shops, bulbs across the street   fin  the drop, the jump over the main road, home
 *
 * Loose things (cars, snowmen, ramps…) are chunks of their own, put on the road by the game.
 */
export const SLOPE = 0.17;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const m = {
  snow: M('#eef3fb', { pattern: 'snow', d: 4 }),
  packed: M('#dbe3ef', { pattern: 'snow', gloss: 0.12, d: 4.5 }),
  worn: M('#aeb6c4', { pattern: 'asphalt', gloss: 0.16, d: 4.5 }),
  cap: M('#f4f7fd', { d: 5 }),
  brick: M('#9c4f3c', { pattern: 'brick', d: 3.4 }),
  brick2: M('#b3795a', { pattern: 'brick', d: 3.4 }),
  brick3: M('#c9b49a', { pattern: 'brick', d: 3.4 }),
  stucco: M('#d9cdb8', { d: 3.4 }),
  stucco2: M('#b9c4c9', { d: 3.4 }),
  concrete: M('#9ea3aa', { d: 3.4 }),
  dark: M('#3b4049'),
  frame: M('#e7e5df'),
  sill: M('#c4c2bc'),
  lit: M('#ffcf87', { glow: 0.85 }),
  lit2: M('#ffe3b4', { glow: 0.8 }),
  tv: M('#8fb6ff', { glow: 0.55, flick: 2 }),
  pane: M('#1d2738', { gloss: 0.5 }),
  green: M('#3f7f5c'),
  gateBlue: M('#35659a', { gloss: 0.15 }),
  gateRed: M('#8e3a34', { gloss: 0.15 }),
  pole: M('#8d8f92'),
  iron: M('#4c5159'),
  cable: M('#22252b'),
  lampHead: M('#ffe2ac', { glow: 1 }),
  bulb: M('#ffd98a', { glow: 1 }),
  tank: M('#f0b93a'),
  tank2: M('#3f77b5'),
  trunk: M('#5a4436'),
  pine: M('#2f5a4a'),
  wood: M('#9b6d44', { pattern: 'plank', d: 6 }),
  woodDark: M('#6d4a30'),
  red: M('#d2453c'),
  yellow: M('#f0bf3c'),
  blue: M('#3b7fc4'),
  white: M('#f2f3f1'),
  black: M('#23262c'),
  tile: M('#c9ccd0', { pattern: 'tile', gloss: 0.2, d: 4 }),
  shutter: M('#a7adb5', { pattern: 'rib', d: 5 }),
  asphalt: M('#454a55', { pattern: 'asphalt', gloss: 0.3, d: 3 }),
  line: M('#e9c44a', { d: 4 }),
  lineW: M('#e8ebf0', { d: 4 }),
  rose: M('#c98f80', { d: 3.4 }),
  sage: M('#9fb09a', { d: 3.4 }),
  sky: M('#8fa9bf', { d: 3.4 }),
  shelf: M('#8a5f3c', { glow: 0.4 }),
  g1: M('#d9534a', { glow: 0.55 }),
  g2: M('#e8a33a', { glow: 0.55 }),
  g3: M('#4f9a62', { glow: 0.5 }),
  g4: M('#3f78b8', { glow: 0.5 }),
  g5: M('#f4efe2', { glow: 0.62 }),
  g6: M('#8a4f7a', { glow: 0.5 }),
  awnR: M('#c8453e'),
  awnG: M('#3f8a63'),
  awnY: M('#e4a93a'),
  awnB: M('#3f6fa8'),
  tub: M('#c33a2e', { gloss: 0.25 }),
  tubIn: M('#a42f26', { gloss: 0.2 }),
  bag: M('#e9ecef'),
  bagY: M('#f0d878'),
  sand: M('#d6c7a4'),
  carA: M('#3f6ea6', { gloss: 0.5 }),
  carB: M('#e4e6e8', { gloss: 0.5 }),
  carC: M('#c8c3b8', { gloss: 0.5 }),
  carT: M('#2f6fb0', { gloss: 0.4 }),
  glass: M('#1f2a38', { gloss: 0.7 }),
  tyre: M('#1d1f23'),
  tail: M('#d0322c', { glow: 0.35 }),
  busG: M('#4f9a58', { gloss: 0.35, d: 5 }),
  busW: M('#eef0ea', { gloss: 0.3, d: 5 }),
  busIn: M('#ffe9bd', { glow: 0.72 }),
  seat: M('#3f6f9c', { glow: 0.3 }),
  beam: M('#fff4d8', { glow: 1 }),
  blink: M('#ffb02e', { glow: 1, flick: 9 }),
  head: M('#f3f0e2', { gloss: 0.4 }),
  g2o: M('#e07a28', { gloss: 0.3 }),
  ice: M('#7fb2dd', { gloss: 0.9, glow: 0.1 }),
  carrot: M('#ee8a35', { cast: false }),
  coal: M('#1f2126', { cast: false }),
};
/** Street lamps: most of the light goes down in a pool, a little all round. */
const LAMP = [560, 370, 180];
const HALO = [270, 176, 86];

/** A height profile from a list of [x, slope]: the slope changes evenly in between. */
function grade(points, L) {
  const at = (x) => {
    let k = 0;
    while (k + 1 < points.length && points[k + 1][0] < x) k += 1;
    const [a, sa] = points[k];
    const [b, sb] = points[Math.min(points.length - 1, k + 1)];
    return b > a ? sa + (sb - sa) * Math.min(1, Math.max(0, (x - a) / (b - a))) : sa;
  };
  const N = Math.round(L * 4);
  const h = [0];
  for (let i = 1; i <= N; i += 1) h.push(h[i - 1] - (at(((i - 0.5) * L) / N) * L) / N);
  return (x) => {
    const t = Math.max(0, Math.min(N, (x * N) / L));
    const i = Math.min(N - 1, Math.floor(t));
    // beyond the ends it goes on the same way
    return x < 0 ? -points[0][1] * x : x > L ? h[N] - points[points.length - 1][1] * (x - L) : h[i] + (h[i + 1] - h[i]) * (t - i);
  };
}

export default function build() {
  const w = new World('hill', {
    density: 4,
    width: 1536,
    range: 4,
    // snow clouds lit from below by the town
    sky: (dx, dy) => {
      const k = Math.max(0, dy);
      const low = Math.exp(-Math.max(0, dy) * 3.2);
      return [0.12 + 0.17 * low, 0.16 + 0.1 * low, 0.32 + 0.06 * low - 0.05 * k];
    },
  });
  w.data.lanes = {};

  let slot = 0;
  /** One piece of the way. body(w, f): f = helpers. */
  const lane = (id, o, body) => {
    const L = o.L ?? 36;
    const dz = o.dz ?? 0;
    const H = grade(o.slope ?? [[0, SLOPE], [L, SLOPE]], L);
    const Z0 = slot * 90;
    slot += 1;
    const S = (x) => dz * smooth(x / L);
    const n = Math.round(L);
    w.data.lanes[id] = {
      L, half: o.half, dz, z0: Z0, kind: o.kind,
      h: Array.from({ length: n + 1 }, (_, i) => +H((i * L) / n).toFixed(3)),
      f: Array.from({ length: n + 1 }, (_, i) => +S((i * L) / n).toFixed(3)),
    };
    w.in(id, () => w.bend(([x, y, z]) => [x, y + H(x), z + S(x) + Z0], () => body(L, H, S)));
    // how bright it is on the road
    w.probes.push({ id, x0: 0, x1: L, z0: Z0 + Math.min(0, dz) - o.half, z1: Z0 + Math.max(0, dz) + o.half, step: 2.5, y: (x) => H(x) + 1.1 });
  };

  // ---------------------------------------------------------------- parts of a street

  /** Post with a warm lamp over the road; `far` lamps belong to the next piece and only shine in. */
  const lamp = (x, side, o = {}) => {
    const z = side * (o.z ?? 4.35);
    const arm = o.arm ?? 1.5;
    if (!o.ghost) {
      w.on(x, z, 0, () => {
        w.cyl(0, 0, -0.5, 8.4, 0.15, m.pole, 10, { r1: 0.1, step: 2 });
        w.tube([0, 5.7, 0], [0, 6.05, -side * arm], 0.04, m.iron, 6);
        w.box(-0.14, 0.14, 5.98, 6.12, Math.min(-side * arm, -side * (arm + 0.5)), Math.max(-side * arm, -side * (arm + 0.5)), m.iron, { small: true });
        w.box(-0.1, 0.1, 5.93, 5.98, Math.min(-side * (arm + 0.04), -side * (arm + 0.46)), Math.max(-side * (arm + 0.04), -side * (arm + 0.46)), m.lampHead, { small: true });
        w.glow(0, 5.92, -side * (arm + 0.25), 2.2, '#ffc46b', 0.55);
        // what hangs on such posts
        if (o.box !== false) {
          w.cyl(0, side * 0.32, 6.9, 7.6, 0.2, m.concrete, 10);
          w.box(-0.16, 0.16, 1.3, 1.85, -side * 0.16 - 0.05, -side * 0.16 + 0.05, m.iron, { small: true });
        }
      });
    }
    w.on(x, z - side * (arm + 0.25), 0, () => {
      w.panel([0, 5.9, 0], [0.24, 0, 0], [0, 0, 0.24], LAMP, { far: 26 });
      w.bulb([0, 5.8, 0], 0.12, HALO, { far: 15 });
    });
  };
  const lamps = (L, o) => {
    lamp(9, -1, o);
    lamp(L - 9, 1, o);
    lamp(-9, 1, { ...o, ghost: true });
    lamp(L + 9, -1, { ...o, ghost: true });
  };

  /** Wires along both sides, sagging between the posts; they meet the wires of the next piece. */
  const wires = (L, side, xp, y = 7.7) => {
    for (const [dy, dzz] of [[0, 0], [-0.35, 0.12], [-0.7, -0.1]]) {
      const at = (x) => {
        const t = ((((x - xp) % L) + L) % L) / L;
        return y + dy - (1.15 + dy * 0.3) * (1 - (2 * t - 1) ** 2);
      };
      for (let i = 0; i < 9; i += 1) {
        const a = (L * i) / 9;
        const b = (L * (i + 1)) / 9;
        w.tube([a, at(a), side * 4.35 + dzz], [b, at(b), side * 4.35 + dzz], 0.018, m.cable, 3, { step: 99, caps: false });
      }
    }
  };

  /** Snow road between banks: packed in the middle, two worn tracks. */
  const road = (L, half, o = {}) => {
    const h = half;
    const g = 0.55;
    w.strip(0, L, [[-h - g, 0.42], [-h, 0], [-1.55, 0], [-0.95, -0.012], [0.95, -0.012], [1.55, 0], [h, 0], [h + g, 0.42]], [m.snow, m.packed, o.worn ? m.worn : m.packed, m.packed, o.worn ? m.worn : m.packed, m.packed, m.snow], 2);
  };

  /** A low wall along the way with a cap of snow; gaps = [[x0, x1], …]. */
  const fence = (x0, x1, side, mat, h, gaps = []) => {
    const z = side * 4.75;
    const step = 1.5;
    const n = Math.round((x1 - x0) / step);
    for (let i = 0; i < n; i += 1) {
      const a = x0 + ((x1 - x0) * i) / n;
      const b = x0 + ((x1 - x0) * (i + 1)) / n;
      if (gaps.some(([p, q]) => (a + b) / 2 > p && (a + b) / 2 < q)) continue;
      if (side < 0) w.quad([a, -0.6, z], [b, -0.6, z], [b, h, z], [a, h, z], mat);
      else w.quad([b, -0.6, z], [a, -0.6, z], [a, h, z], [b, h, z], mat);
      const z1 = z + side * 0.3;
      w.quad([a, h + 0.12, Math.max(z, z1)], [b, h + 0.12, Math.max(z, z1)], [b, h + 0.12, Math.min(z, z1)], [a, h + 0.12, Math.min(z, z1)], m.cap);
      const e = z - side * 0.05;
      if (side < 0) w.flat([[a, h - 0.03, e], [b, h - 0.03, e], [b, h + 0.12, e], [a, h + 0.12, e]], m.cap);
      else w.flat([[b, h - 0.03, e], [a, h - 0.03, e], [a, h + 0.12, e], [b, h + 0.12, e]], m.cap);
    }
  };

  /** Seeded, so a bake can be repeated. */
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const win = (x, y, ww, hh, lit, o = {}) => {
    const z = 0.02;
    w.box(x - ww / 2 - 0.07, x + ww / 2 + 0.07, y - 0.07, y + hh + 0.07, 0, z + 0.05, m.frame, { small: true, skip: '-z' });
    const p = lit === 2 ? m.tv : lit === 1 ? (rnd() < 0.5 ? m.lit : m.lit2) : m.pane;
    w.flat([[x - ww / 2, y, z + 0.055], [x + ww / 2, y, z + 0.055], [x + ww / 2, y + hh, z + 0.055], [x - ww / 2, y + hh, z + 0.055]], p);
    w.box(x - 0.025, x + 0.025, y, y + hh, z + 0.05, z + 0.075, m.frame, { small: true, skip: '-z' });
    w.box(x - ww / 2 - 0.12, x + ww / 2 + 0.12, y - 0.16, y - 0.07, 0, 0.16, m.cap, { small: true, skip: '-z' });
    if (o.ac) {
      w.box(x + ww / 2 + 0.3, x + ww / 2 + 1.05, y - 0.05, y + 0.5, 0.06, 0.42, m.sill, { r: 0.04, skip: '-z' });
      w.cyl(x + ww / 2 + 0.62, 0.43, y + 0.22, y + 0.23, 0.02, m.dark, 6);
      w.box(x + ww / 2 + 0.27, x + ww / 2 + 1.08, y + 0.5, y + 0.6, 0.03, 0.46, m.cap, { small: true, skip: '-y' });
    }
  };

  /**
   * An apartment house of three or four floors, front in the plane z = 0 looking at +z, x from -W/2 to W/2.
   * kind: 'pilotis' = parking under it, 'door' = entrance and ground floor flats, 'shop' = a shutter.
   */
  const villa = (W, floors, wall, kind, o = {}) => {
    const D = 7;
    const F = 2.75;
    const H = floors * F + 0.5;
    const low = -3.2;
    const holes = kind === 'pilotis' ? [[-W / 2 + 0.5, W / 2 - 2.2, 0, 2.3]] : [];
    w.wallZ(0, -W / 2, W / 2, low, H, 1, wall, holes);
    w.wallX(-W / 2, -D, 0, low, H, -1, wall);
    w.wallX(W / 2, -D, 0, low, H, 1, wall);
    // parapet, roof and its snow
    w.floor(-W / 2, W / 2, -D, 0, H, m.cap);
    w.box(-W / 2 - 0.08, W / 2 + 0.08, H - 0.05, H + 0.42, -0.22, 0.08, wall, { m: { '+y': m.cap }, skip: '-y' });
    w.box(-W / 2 - 0.1, W / 2 + 0.1, H + 0.42, H + 0.6, -0.26, 0.12, m.cap, { r: 0.07, skip: '-y' });
    if (o.tank !== false) {
      w.cyl(W / 2 - 1.6, -2.4, H, H + 1.5, 0.75, rnd() < 0.6 ? m.tank : m.tank2, 14);
      w.cyl(W / 2 - 1.6, -2.4, H + 1.5, H + 1.72, 0.72, m.cap, 14, { r1: 0.4 });
    }
    if (kind === 'pilotis') {
      const x0 = -W / 2 + 0.5, x1 = W / 2 - 2.2;
      w.floor(x0, x1, -5, 0, 0.02, m.concrete);
      w.ceil(x0, x1, -5, 0, 2.3, m.stucco2);
      w.wallZ(-5, x0, x1, 0, 2.3, 1, m.concrete);
      w.wallX(x0, -5, 0, 0, 2.3, 1, m.concrete);
      w.wallX(x1, -5, 0, 0, 2.3, -1, m.concrete);
      w.box((x0 + x1) / 2 - 0.17, (x0 + x1) / 2 + 0.17, 0, 2.3, -0.4, -0.06, m.concrete, { skip: '-y+y' });
      w.box((x0 + x1) / 2 + 1.2, (x0 + x1) / 2 + 1.9, 2.24, 2.29, -2.6, -2.4, m.lampHead, { small: true });
      w.bulb([(x0 + x1) / 2 + 1.55, 2.15, -2.5], 0.12, [130, 120, 100], { far: 9 });
    } else if (kind === 'shop') {
      w.box(-W / 2 + 0.6, W / 2 - 2.4, 0, 2.35, -0.01, 0.05, m.shutter, { skip: '-z-y' });
      w.box(-W / 2 + 0.4, W / 2 - 2.2, 2.35, 2.5, 0, 0.7, pick([m.awnR, m.awnG, m.awnB]), { r: 0.04, skip: '-z' });
      w.box(-W / 2 + 0.36, W / 2 - 2.16, 2.5, 2.66, 0, 0.74, m.cap, { r: 0.05, skip: '-z-y' });
    } else {
      win(-W / 4 - 0.2, 0.95, 1.5, 1.1, rnd() < 0.4 ? 1 : 0, { ac: rnd() < 0.5 });
    }
    // the way in, with its lamp
    const dx = W / 2 - 1.15;
    w.box(dx - 0.6, dx + 0.6, 0, 2.25, -0.02, 0.06, m.dark, { skip: '-z-y' });
    w.flat([[dx - 0.42, 0.2, 0.066], [dx + 0.42, 0.2, 0.066], [dx + 0.42, 2.05, 0.066], [dx - 0.42, 2.05, 0.066]], rnd() < 0.6 ? m.lit2 : m.pane);
    w.box(dx - 0.85, dx + 0.85, 2.38, 2.5, 0, 0.85, m.concrete, { skip: '-z', m: { '+y': m.cap } });
    w.box(dx - 0.88, dx + 0.88, 2.5, 2.62, 0, 0.88, m.cap, { r: 0.05, skip: '-z-y' });
    for (let f = 1; f < floors; f += 1) {
      const y = f * F + 0.85;
      const n = W > 9.5 ? 3 : 2;
      for (let k = 0; k < n; k += 1) {
        const x = -W / 2 + (W * (k + 0.5)) / n - 0.2;
        const r = rnd();
        win(x, y, n === 3 ? 1.35 : 1.7, 1.25, r < 0.44 ? 1 : r < 0.52 ? 2 : 0, { ac: rnd() < 0.4 });
      }
      // a line between the floors
      w.box(-W / 2 - 0.02, W / 2 + 0.02, f * F + 0.18, f * F + 0.28, 0, 0.05, m.sill, { small: true, skip: '-z' });
    }
    // gas pipe
    w.tube([W / 2 - 2.05, 0.3, 0.07], [W / 2 - 2.05, H - 0.5, 0.07], 0.028, m.tank, 6, { step: 3 });
  };

  const gate = (x, side, mat) => w.on(x, side * 4.72, side < 0 ? 0 : Math.PI, () => {
    w.box(-0.95, -0.75, -0.5, 2.05, -0.1, 0.1, m.concrete, { skip: '-y' });
    w.box(0.75, 0.95, -0.5, 2.05, -0.1, 0.1, m.concrete, { skip: '-y' });
    w.box(-0.75, 0.75, 0, 1.9, -0.04, 0.024, mat, { skip: '-y' });
    for (const x1 of [-0.38, 0.38]) w.box(x1 - 0.28, x1 + 0.28, 0.25, 1.65, 0.02, 0.045, mat, { r: 0.02, skip: '-z' });
    w.box(-1.02, 1.02, 2.05, 2.2, -0.2, 0.2, m.cap, { r: 0.05, skip: '-y' });
  });

  /** Pots, crates, a heap of rubbish bags under the lamp post: what stands along such a street. */
  const clutter = (x, side) => w.on(x, side * 4.25, side < 0 ? 0 : Math.PI, () => {
    const k = Math.floor(rnd() * 3);
    if (k === 0) {
      for (let i = 0; i < 4; i += 1) w.ball(-0.6 + i * 0.4, 0.2 + (i % 2) * 0.12, (i % 2) * 0.22, 0.27, 0.25, 0.26, i % 3 ? m.bag : m.bagY, 8);
    } else if (k === 1) {
      for (let i = 0; i < 3; i += 1) {
        w.cyl(-0.6 + i * 0.6, 0, 0, 0.32, 0.22, i % 2 ? m.tubIn : m.gateBlue, 10, { r1: 0.27 });
        w.ball(-0.6 + i * 0.6, 0.34, 0, 0.27, 0.12, 0.27, m.cap, 8);
      }
    } else {
      w.box(-0.5, 0.05, 0, 0.36, -0.2, 0.2, m.yellow, { r: 0.03, skip: '-y' });
      w.box(-0.42, 0.13, 0.36, 0.72, -0.2, 0.2, m.blue, { r: 0.03, skip: '-y' });
      w.box(-0.45, 0.16, 0.72, 0.82, -0.23, 0.23, m.cap, { r: 0.04, skip: '-y' });
    }
  });

  /** Both sides of a house street. */
  const houses = (L, side, list) => {
    let x = 0.4;
    for (const [W, floors, wall, kind] of list) {
      const c = x + W / 2;
      const deep = kind === 'pilotis' || kind === 'shop' ? 5.0 : 6.2;
      w.on(c, side * deep, side < 0 ? 0 : Math.PI, () => villa(W, floors, wall, kind));
      if (deep > 5.5) {
        fence(x, x + W, side, rnd() < 0.5 ? m.brick2 : m.concrete, 1.25, [[c + 0.6 * side * -1 - 1, c + 0.6 * side * -1 + 1]]);
        gate(c + 0.6 * side * -1, side, rnd() < 0.5 ? m.gateBlue : m.gateRed);
        // a bit of yard behind the wall
        w.strip(x, x + W, side < 0 ? [[-6.2, 0.1], [-4.75, 0.1]] : [[4.75, 0.1], [6.2, 0.1]], m.snow, 3);
      } else w.strip(x, x + W, side < 0 ? [[-5.0, 0.05], [-3.95, 0.4]] : [[3.95, 0.4], [5.0, 0.05]], m.snow, 3);
      if (rnd() < 0.8) clutter(c + (rnd() - 0.5) * W * 0.6, side);
      x += W + 0.7;
    }
    // the gaps between them
    w.strip(0, L, side < 0 ? [[-9, 0.3], [-6.2, 0.1]] : [[6.2, 0.1], [9, 0.3]], m.snow, 4);
  };

  const V = [m.brick, m.brick2, m.brick3, m.stucco, m.stucco2];
  const row = (kinds) => kinds.map((k, i) => [k[0], k[1], V[(i * 2 + Math.floor(rnd() * 5)) % 5], k[2]]);
  const street = (L, a, b) => {
    road(L, 3.4, { worn: true });
    houses(L, -1, row(a));
    houses(L, 1, row(b));
    lamps(L);
    wires(L, -1, 9);
    wires(L, 1, L - 9);
  };

  const R1 = [[10.6, 4, 'pilotis'], [11.6, 3, 'door'], [11.4, 4, 'shop']];
  const R2 = [[11.8, 3, 'door'], [10.2, 4, 'pilotis'], [11.6, 3, 'door']];
  const R3 = [[8.6, 3, 'shop'], [13.2, 4, 'door'], [11.8, 4, 'pilotis']];
  const R4 = [[11.6, 4, 'door'], [11.6, 3, 'shop'], [10.4, 4, 'pilotis']];

  lane('v1', { half: 3.4, kind: 'street' }, (L) => street(L, R1, R2));
  lane('v2', { half: 3.4, kind: 'street', dz: -11 }, (L) => street(L, R3, R4));
  lane('v3', { half: 3.4, kind: 'street', dz: 11 }, (L) => street(L, R2, R1));
  // a landing, then the stairs somebody has snowed under
  lane('v4', { half: 3.4, kind: 'street', slope: [[0, SLOPE], [9, SLOPE], [13, -0.02], [16, -0.06], [16.2, 0.5], [24, 0.5], [28, SLOPE], [36, SLOPE]] }, (L) => {
    street(L, R4, R3);
    // handrails either side of the stairs
    for (const s of [-1, 1]) {
      for (let x = 16; x <= 24; x += 2) w.on(x, s * 3.5, 0, () => w.cyl(0, 0, -0.1, 1.0, 0.035, m.iron, 6));
      w.tube([16, 1.0, s * 3.5], [24, 1.0, s * 3.5], 0.035, m.iron, 6, { step: 2 });
    }
  });

  // ---------------------------------------------------------------- the last stop, at the top

  lane('top', { L: 48, half: 6, kind: 'flat', slope: [[0, 0], [34, 0], [40, SLOPE], [48, SLOPE]] }, (L) => {
    w.strip(-10, L, [[-9, 0.5], [-6.4, 0.42], [-5.9, 0], [-1.6, 0], [1.6, 0], [5.9, 0], [6.4, 0.42], [9, 0.5]], [m.snow, m.snow, m.packed, m.worn, m.packed, m.snow, m.snow], 2);
    // houses round the turning place; the row stops where the way goes down
    w.on(4, -8.4, 0, () => villa(11, 4, m.brick, 'door'));
    w.on(16.5, -8.4, 0, () => villa(11.5, 3, m.stucco, 'shop'));
    w.on(29, -7.2, 0, () => villa(11.5, 4, m.brick2, 'pilotis'));
    w.on(41.4, -6.4, 0, () => villa(11.5, 3, m.stucco2, 'door'));
    w.on(5, 8.4, Math.PI, () => villa(12, 3, m.brick3, 'pilotis'));
    w.on(18, 8.4, Math.PI, () => villa(11.5, 4, m.brick, 'door'));
    w.on(30.5, 7.2, Math.PI, () => villa(11.5, 3, m.stucco2, 'shop'));
    w.on(42.4, 6.4, Math.PI, () => villa(11, 4, m.brick2, 'door'));
    // the turning place ends at these two
    w.on(-8.6, -6.3, Math.PI / 2, () => villa(12, 4, m.stucco2, 'door'));
    w.on(-8.6, 6.3, Math.PI / 2, () => villa(12, 3, m.brick2, 'shop'));
    w.on(-1.6, -1.7, 0.05, minibus);
    // bus stop: roof on two posts, bench, sign
    w.on(8, 5.2, Math.PI, () => {
      for (const x of [-1.5, 1.5]) w.cyl(x, -0.75, 0, 2.35, 0.045, m.iron, 8);
      w.box(-1.8, 1.8, 2.35, 2.45, -1.0, 0.35, m.gateBlue, { r: 0.03 });
      w.box(-1.84, 1.84, 2.45, 2.64, -1.04, 0.39, m.cap, { r: 0.08, skip: '-y' });
      w.box(-1.45, 1.45, 0.4, 0.46, -0.85, -0.45, m.wood, { r: 0.015 });
      for (const x of [-1.2, 1.2]) w.box(x - 0.04, x + 0.04, 0, 0.4, -0.8, -0.5, m.iron, { skip: '-y+y', small: true });
      w.wallZ(-0.95, -1.5, 1.5, 0.5, 2.1, 1, m.tile);
      w.sign(0, 1.72, -0.93, 2.2, 0.5, '+z', '언덕 위 종점', { style: 'stop' });
      w.sign(0, 1.2, -0.93, 1.5, 0.34, '+z', '막차 끊김', { style: 'paperred' });
      w.box(-1.2, 1.2, 2.28, 2.34, -0.75, -0.65, m.lampHead, { small: true });
      w.panel([0, 2.27, -0.6], [1.1, 0, 0], [0, 0, 0.06], [62, 60, 54]);
    });
    // where the tub was: a row of them beside the kimchi corner of the shop
    w.on(24, 5.4, Math.PI, () => {
      w.box(-1.6, 1.6, 0, 0.12, -0.55, 0.55, m.wood, { r: 0.02, skip: '-y' });
      for (let i = 0; i < 3; i += 1) tub(-1.05 + i * 1.05, 0.12 + (i === 1 ? 0.0 : 0), 0, i === 1 ? 2 : 1);
      w.sign(0, 1.5, -0.58, 1.8, 0.42, '+z', '고무 대야 팝니다', { style: 'paper' });
      w.box(-0.95, 0.95, 1.24, 1.76, -0.66, -0.6, m.woodDark, { small: true });
      for (const x of [-0.85, 0.85]) w.cyl(x, -0.63, 0, 1.3, 0.03, m.woodDark, 6);
    });
    lamp(4, -1, { z: 6.1, arm: 2.2 });
    lamp(20, 1, { z: 6.1, arm: 2.2 });
    clutter(12, -1.3);
    clutter(23, -1.25);
    lamp(34, 1, { z: 5.0, arm: 1.8 });
    lamp(L + 6, -1, { ghost: true });
    fence(34, 48, -1, m.concrete, 1.0, []);
    fence(34, 48, 1, m.brick2, 1.0, []);
    w.sign(33.2, 1.5, 4.9, 1.2, 1.2, '-x', '급경사', { style: 'warn' });
    w.on(33.3, 4.9, 0, () => w.cyl(0, 0, 0, 2.1, 0.035, m.iron, 6));
  });
  {
    const r = w.room('top', -5.6, 36, -5.7, 5.7, 0, null, { z0: w.data.lanes.top.z0 });
    void r;
    const Z = w.data.lanes.top.z0;
    w.solid(6.2, 9.8, Z + 5.5, Z + 6.3, { top: 2.6, stuff: 'glass' });
    w.solid(-5.6, 2.35, Z - 2.95, Z - 0.45, { top: 3, stuff: 'bus' });
    w.solid(22.3, 25.7, Z + 4.8, Z + 6, { top: 0.6, stuff: 'wood' });
    w.solid(3.8, 4.2, Z - 6.3, Z - 5.4, { top: 8, stuff: 'metal' });
  }

  /** The green little bus of the hill, nose to +x, its lights still on. */
  function minibus() {
    const L2 = 3.85, W2 = 1.12;
    w.box(-L2, L2, 0.36, 1.2, -W2, W2, m.busG, { r: 0.12 });
    w.box(-L2, L2, 1.12, 2.86, -W2, W2, m.busW, { r: 0.2 });
    w.box(-L2 - 0.015, L2 + 0.015, 1.08, 1.17, -W2 - 0.015, W2 + 0.015, m.busG, { small: true });
    w.box(-L2 + 0.1, L2 - 0.1, 0.3, 0.44, -W2 + 0.04, W2 - 0.04, m.dark);
    for (const s of [-1, 1]) {
      const pane = (a, b, y0, y1, mat, z = s * (W2 + 0.008)) => w.flat(s > 0 ? [[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]] : [[b, y0, z], [a, y0, z], [a, y1, z], [b, y1, z]], mat);
      const cuts = [-3.55, -2.35, -1.2, -0.05, 1.1, 2.2];
      for (let k = 0; k + 1 < cuts.length; k += 1) {
        pane(cuts[k] + 0.05, cuts[k + 1] - 0.05, 1.36, 2.3, m.busIn);
        if (k < 4) for (const x of [0.32, 0.8]) pane(cuts[k] + x - 0.17, cuts[k] + x + 0.17, 1.361, 1.78, m.seat, s * (W2 + 0.012));
      }
      if (s > 0) {
        // the door, open: light falls out on the snow
        w.box(2.35, 3.3, 0.5, 2.35, W2 - 0.02, W2 + 0.02, m.dark, { small: true, skip: '-z' });
        w.flat([[2.42, 0.62, W2 + 0.026], [3.23, 0.62, W2 + 0.026], [3.23, 2.28, W2 + 0.026], [2.42, 2.28, W2 + 0.026]], m.busIn);
        w.panel([2.82, 1.4, W2 + 0.05], [0.4, 0, 0], [0, 0.8, 0], [11, 9.2, 6.2], { far: 9 });
      } else pane(2.35, 3.25, 1.36, 2.3, m.busIn);
      for (const x of [-2.5, 2.05]) {
        w.tube([x, 0.42, s * (W2 - 0.2)], [x, 0.42, s * (W2 + 0.03)], 0.42, m.tyre, 16, { step: 9 });
        w.tube([x, 0.42, s * (W2 + 0.03)], [x, 0.42, s * (W2 + 0.05)], 0.24, m.sill, 12, { step: 9 });
      }
      w.box(L2 - 0.02, L2 + 0.05, 0.68, 0.92, s * 0.78 - 0.19, s * 0.78 + 0.19, m.beam, { r: 0.03 });
      w.glow(L2 + 0.12, 0.8, s * 0.78, 2.6, '#ffe9bf', 0.75);
      w.panel([L2 + 0.08, 0.82, s * 0.78], [0, 0, -0.14], [0.02, 0.1, 0], [1500, 1300, 1000], { far: 24 });
      w.box(L2 - 0.02, L2 + 0.04, 0.98, 1.08, s * 0.9 - 0.1, s * 0.9 + 0.1, m.blink, { small: true });
      w.box(-L2 - 0.04, -L2 + 0.02, 0.98, 1.16, s * 0.9 - 0.1, s * 0.9 + 0.1, m.blink, { small: true });
      w.box(-L2 - 0.04, -L2 + 0.02, 0.7, 0.94, s * 0.9 - 0.1, s * 0.9 + 0.1, m.tail, { small: true });
    }
    const X = L2 + 0.012;
    w.flat([[X, 1.3, 0.98], [X, 1.3, -0.98], [X, 2.3, -0.94], [X, 2.3, 0.94]], m.busIn);
    w.flat([[X + 0.004, 1.3, 0.98], [X + 0.004, 1.3, -0.98], [X + 0.004, 1.42, -0.98], [X + 0.004, 1.42, 0.98]], m.dark);
    for (const [q, h] of [[-0.55, 1.86], [0.12, 1.66], [0.62, 1.66]]) w.flat([[X + 0.003, 1.4, q + 0.21], [X + 0.003, 1.4, q - 0.21], [X + 0.003, h, q - 0.17], [X + 0.003, h, q + 0.17]], m.seat);
    // wheel, wipers, the driver has gone
    w.box(X, X + 0.02, 1.36, 1.42, -0.9, -0.05, m.dark, { small: true });
    w.box(X, X + 0.02, 1.34, 1.4, 0.05, 0.9, m.dark, { small: true });
    w.sign(X + 0.03, 2.56, 0, 1.75, 0.3, '+x', '언덕 03   종점', { style: 'led' });
    w.sign(X + 0.03, 1.17, 0, 0.62, 0.17, '+x', '운행 못 함', { style: 'paperred' });
    // the night on its roof, and up to the bumper
    w.ball(0, 2.8, 0, L2 + 0.02, 0.26, W2 + 0.02, m.cap, 18, { from: 0.5 });
    w.ball(L2 - 0.3, 0.02, 0, 1.0, 0.42, 1.5, m.snow, 14, { from: 0.5 });
    w.ball(-0.4, 0, -W2, 3.0, 0.42, 0.7, m.snow, 14, { from: 0.5 });
  }

  function tub(x, y, z, n = 1) {
    for (let k = 0; k < n; k += 1) {
      const y0 = y + k * 0.09;
      const N = 16;
      const ring = (r, h) => (i) => [x + Math.cos((i / N) * Math.PI * 2) * r, y0 + h, z + Math.sin((i / N) * Math.PI * 2) * r];
      const out = [ring(0.4, 0), ring(0.5, 0.27)];
      const inn = [ring(0.46, 0.27), ring(0.37, 0.05)];
      for (let i = 0; i < N; i += 1) {
        const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
        const na = [Math.cos(a), 0.1, Math.sin(a)], nb = [Math.cos(b), 0.1, Math.sin(b)];
        w.smooth([out[0](i + 1), out[0](i), out[1](i), out[1](i + 1)], [nb, na, na, nb], m.tub);
        w.smooth([inn[0](i), inn[0](i + 1), inn[1](i + 1), inn[1](i)].reverse(), [[-na[0], 0.3, -na[2]], [-nb[0], 0.3, -nb[2]], [-nb[0], 0.3, -nb[2]], [-na[0], 0.3, -na[2]]].reverse(), m.tubIn);
        w.smooth([out[1](i + 1), out[1](i), inn[0](i), inn[0](i + 1)], [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]], m.tub);
        w.tri([[x, y0 + 0.05, z], inn[1](i + 1), inn[1](i)], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], m.tubIn);
      }
    }
  }

  // ---------------------------------------------------------------- under the railway

  lane('tun', { half: 3.0, kind: 'tunnel' }, (L) => {
    road(L, 3.0, { worn: true });
    const a = 7, b = 29;
    for (let x = a; x < b - 0.1; x += 2) {
      for (const s of [-1, 1]) {
        if (s < 0) w.quad([x, -0.2, -3.6], [x + 2, -0.2, -3.6], [x + 2, 3.2, -3.6], [x, 3.2, -3.6], m.tile);
        else w.quad([x + 2, -0.2, 3.6], [x, -0.2, 3.6], [x, 3.2, 3.6], [x + 2, 3.2, 3.6], m.tile);
      }
      w.quad([x, 3.9, -2.4], [x + 2, 3.9, -2.4], [x + 2, 3.9, 2.4], [x, 3.9, 2.4], m.concrete);
      w.quad([x, 3.2, -3.6], [x + 2, 3.2, -3.6], [x + 2, 3.9, -2.4], [x, 3.9, -2.4], m.concrete);
      w.quad([x, 3.9, 2.4], [x + 2, 3.9, 2.4], [x + 2, 3.2, 3.6], [x, 3.2, 3.6], m.concrete);
    }
    for (const x of [10, 15, 20, 25]) {
      for (const s of [-1, 1]) {
        w.on(x, s * 3.0, 0, () => {
          w.box(-0.55, 0.55, 3.38, 3.46, -0.09, 0.09, m.lampHead, { small: true });
        });
        w.panel([x, 3.36, s * 2.95], [0.5, 0, 0], [0, 0, 0.08], [190, 128, 62], { far: 16 });
      }
    }
    // the bridge over it: walls, a train's worth of concrete on top
    w.on(a, 0, 0, () => {
      w.wallX(0, -12, 12, -0.6, 8, -1, m.concrete, [[-3.6, 3.6, -0.6, 3.2], [-2.4, 2.4, 3.2, 3.9]]);
      w.box(-0.25, 0.1, 7.9, 8.5, -12, 12, m.concrete, { skip: '-y' });
      w.sign(-0.03, 5.0, 0, 3.4, 0.62, '-x', '높이 3.9 m  천천히', { style: 'warnbar' });
    });
    w.on(b, 0, 0, () => {
      w.wallX(0, -12, 12, -0.6, 8, 1, m.concrete, [[-3.6, 3.6, -0.6, 3.2], [-2.4, 2.4, 3.2, 3.9]]);
      w.box(-0.1, 0.25, 7.9, 8.5, -12, 12, m.concrete, { skip: '-y' });
    });
    w.on(18, 0, 0, () => w.floor(-11, 11, -12, 12, 7.9, m.cap));
    for (const [x0, x1] of [[0, a], [b, L]]) {
      for (const s of [-1, 1]) {
        fence(x0, x1, s, m.brick2, 2.4);
        w.strip(x0, x1, s < 0 ? [[-12, 3], [-5.05, 2.5]] : [[5.05, 2.5], [12, 3]], m.snow, 3.5);
      }
    }
    lamp(-9, 1, { ghost: true });
    lamp(L + 9, -1, { ghost: true });
  });

  // ---------------------------------------------------------------- playground half way

  lane('yard', { L: 54, half: 9, kind: 'flat', slope: [[0, SLOPE], [4, SLOPE], [10, 0], [44, 0], [49, SLOPE], [54, SLOPE]] }, (L) => {
    // the street opens into it and closes again
    const h = (x) => 3.4 + 5.8 * smooth((x - 4) / 7) * (1 - smooth((x - 39) / 7));
    const n = 27;
    for (let i = 0; i < n; i += 1) {
      const a = (L * i) / n, b = (L * (i + 1)) / n;
      const A = h(a), B = h(b);
      w.quad([a, 0, A], [b, 0, B], [b, 0, -B], [a, 0, -A], m.packed);
      for (const s of [-1, 1]) {
        const q = [[a, 0, s * A], [b, 0, s * B], [b, 0.5, s * (B + 0.7)], [a, 0.5, s * (A + 0.7)]];
        if (s > 0) w.quad(q[3], q[2], q[1], q[0], m.snow);
        else w.quad(q[0], q[1], q[2], q[3], m.snow);
        const r = [[a, 0.5, s * (A + 0.7)], [b, 0.5, s * (B + 0.7)], [b, 0.7, s * 14], [a, 0.7, s * 14]];
        if (s > 0) w.quad(r[3], r[2], r[1], r[0], m.snow);
        else w.quad(r[0], r[1], r[2], r[3], m.snow);
      }
    }
    // green fence with houses behind it
    for (const s of [-1, 1]) {
      for (let x = 10; x <= 42; x += 2) w.on(x, s * 9.75, 0, () => w.cyl(0, 0, 0, 1.5, 0.03, m.green, 6, { step: 9 }));
      for (const y of [0.75, 1.1, 1.45]) w.tube([10, y, s * 9.75], [42, y, s * 9.75], 0.022, m.green, 5, { step: 2.5 });
      for (const [x, W, fl, wall, k] of s < 0 ? [[14, 12, 4, m.brick, 'door'], [27, 12.5, 3, m.stucco, 'pilotis'], [40, 12, 4, m.brick2, 'door']] : [[13, 11.5, 3, m.brick3, 'shop'], [25.5, 12, 4, m.stucco2, 'door'], [38.5, 12.5, 4, m.brick, 'pilotis']]) w.on(x, s * 13.5, s < 0 ? 0 : Math.PI, () => villa(W, fl, wall, k));
    }
    // slide
    w.on(18, -4.6, 0, () => {
      for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) w.cyl(x, z, 0, 2.5, 0.05, m.blue, 8);
      w.box(-0.7, 0.7, 1.42, 1.5, -0.6, 0.6, m.yellow, { r: 0.02 });
      w.box(-0.72, 0.72, 1.5, 1.58, -0.62, 0.62, m.cap, { r: 0.03, skip: '-y' });
      w.box(-0.85, 0.85, 2.5, 2.6, -0.75, 0.75, m.red, { r: 0.04 });
      w.box(-0.88, 0.88, 2.6, 2.78, -0.78, 0.78, m.cap, { r: 0.08, skip: '-y' });
      w.quad([0.7, 1.46, 0.36], [3.1, 0.18, 0.36], [3.1, 0.18, -0.36], [0.7, 1.46, -0.36], m.red);
      for (const z of [-0.4, 0.4]) w.tube([0.7, 1.66, z], [3.15, 0.36, z], 0.05, m.red, 6);
      for (let i = 0; i < 5; i += 1) w.box(-0.95 - i * 0.12, -0.8 - i * 0.12, 1.2 - i * 0.28, 1.25 - i * 0.28, -0.35, 0.35, m.yellow, { small: true });
      for (const z of [-0.36, 0.36]) w.tube([-0.72, 1.5, z], [-1.5, 0, z], 0.035, m.blue, 6);
    });
    // swings
    w.on(28, 5.4, 0, () => {
      for (const x of [-2, 2]) for (const z of [-0.8, 0.8]) w.tube([x, 0, z], [x, 2.6, 0], 0.05, m.yellow, 8);
      w.tube([-2.1, 2.6, 0], [2.1, 2.6, 0], 0.055, m.yellow, 8);
      w.box(-2.1, 2.1, 2.64, 2.74, -0.09, 0.09, m.cap, { r: 0.03, skip: '-y' });
      for (const x of [-0.95, 0.95]) {
        for (const d of [-0.2, 0.2]) w.tube([x + d, 0.5, 0], [x + d, 2.58, 0], 0.012, m.iron, 4, { step: 9 });
        w.box(x - 0.26, x + 0.26, 0.46, 0.5, -0.11, 0.11, m.red, { small: true });
        w.box(x - 0.25, x + 0.25, 0.5, 0.56, -0.1, 0.1, m.cap, { small: true, skip: '-y' });
      }
    });
    // seesaw, bench, spring horse
    w.on(34, -4.8, 0.5, () => {
      w.box(-0.16, 0.16, 0, 0.42, -0.16, 0.16, m.iron, { small: true, skip: '-y' });
      w.on(0, 0, 0, () => w.quad([-1.7, 0.18, 0.15], [1.7, 0.78, 0.15], [1.7, 0.78, -0.15], [-1.7, 0.18, -0.15], m.blue));
      w.box(-1.7, -1.3, 0.2, 0.32, -0.15, 0.15, m.cap, { small: true, skip: '-y' });
    });
    for (const [x, z] of [[15, 7.6], [22, 7.6], [24, -7.8]]) w.on(x, z, 0, () => {
      w.box(-0.9, 0.9, 0.4, 0.46, -0.2, 0.2, m.wood, { r: 0.015 });
      w.box(-0.9, 0.9, 0.46, 0.58, -0.2, 0.2, m.cap, { r: 0.04, skip: '-y' });
      for (const q of [-0.7, 0.7]) w.box(q - 0.05, q + 0.05, 0, 0.4, -0.16, 0.16, m.iron, { small: true, skip: '-y+y' });
    });
    for (const [x, z] of [[12, -8], [42, 8.2], [31, -8.3]]) pine(x, z, 1);
    lamp(16, 1, { z: 8.6, arm: 2.4, box: false });
    lamp(33, -1, { z: 8.9, arm: 2.4, box: false });
    lamp(44, 1, { z: 7.4, arm: 2.4, box: false });
    lamp(24, -1, { z: 9.2, arm: 2.6, box: false });
    lamp(38, 1, { z: 9.2, arm: 2.6, box: false });
    lamp(-9, 1, { ghost: true });
    lamp(L + 9, -1, { ghost: true });
    w.sign(11.2, 1.5, -8.9, 1.9, 0.5, '+z', '어린이 놀이터', { style: 'park' });
  });
  {
    const Z = w.data.lanes.yard.z0;
    w.room('yard', 9.5, 45, -9, 9, 0, null, { z0: Z });
    w.solid(17.3, 18.8, Z - 5.3, Z - 3.9, { top: 1.55, stuff: 'metal', stand: 1.55 });
    w.solid(18.8, 20.0, Z - 5.0, Z - 4.2, { top: 1.05, stuff: 'metal', stand: 1.05 });
    w.solid(20.0, 21.2, Z - 5.0, Z - 4.2, { top: 0.5, stuff: 'metal', stand: 0.5 });
    for (const x of [26, 30]) w.solid(x - 0.12, x + 0.12, Z + 4.6, Z + 6.2, { top: 2.7, stuff: 'metal' });
    w.rail(26.1, Z + 5.4, 29.9, Z + 5.4, 2.45);
    w.solid(32.6, 35.4, Z - 5.6, Z - 4, { top: 0.7, stuff: 'wood' });
    for (const [x, z] of [[15, 7.6], [22, 7.6], [24, -7.8]]) w.solid(x - 0.9, x + 0.9, Z + z - 0.22, Z + z + 0.22, { top: 0.5, stuff: 'wood' });
  }

  // ---------------------------------------------------------------- the park

  function pine(x, z, s) {
    w.on(x, z, rnd() * 6, () => {
      w.cyl(0, 0, -0.4, 1.0 * s, 0.13 * s, m.trunk, 7);
      const r = [1.35, 1.1, 0.82, 0.5];
      const y = [0.8, 1.6, 2.4, 3.15];
      for (let k = 0; k < 4; k += 1) {
        w.tube([0, y[k] * s, 0], [0, (y[k] + 1.15) * s, 0], r[k] * s, m.pine, 9, { r1: 0.06 * s, step: 9, caps: false });
        // snow lying on it
        w.tube([0, (y[k] + 0.28) * s, 0], [0, (y[k] + 1.2) * s, 0], r[k] * 0.8 * s, m.cap, 9, { r1: 0.03 * s, step: 9, caps: false });
      }
    });
  }
  const park = (L, list) => {
    const h = 7.6;
    w.strip(0, L, [[-24, 3.2], [-15, 1.7], [-h - 2.4, 0.8], [-h, 0], [-3.8, -0.03], [0, 0], [3.8, -0.03], [h, 0], [h + 2.4, 0.8], [15, 1.7], [24, 3.2]], [m.snow, m.snow, m.snow, m.packed, m.packed, m.packed, m.packed, m.snow, m.snow, m.snow], 2);
    for (const [x, z, s] of list) pine(x, z, s);
    for (const [x, s] of [[9, -1], [L - 9, 1]]) lampPark(x, s);
    lampPark(-9, 1, true);
    lampPark(L + 9, -1, true);
    // rope along the edge
    for (const s of [-1, 1]) {
      for (let x = 0; x < L - 0.1; x += 6) w.on(x + 3, s * (h + 0.9), 0, () => {
        w.cyl(0, 0, -0.2, 1.0, 0.07, m.wood, 7);
        w.ball(0, 1.02, 0, 0.1, 0.07, 0.1, m.cap, 7);
      });
      for (let x = 0; x < L - 0.1; x += 2) {
        const y = (q) => 0.86 - 0.22 * (1 - (2 * ((((q - 3) % 6) + 6) % 6) / 6 - 1) ** 2);
        w.tube([x, y(x) + 0.1, s * (h + 0.9)], [x + 2, y(x + 2) + 0.1, s * (h + 0.9)], 0.025, m.woodDark, 4, { step: 9, caps: false });
      }
    }
  };
  function lampPark(x, side, ghost = false) {
    const z = side * 8.9;
    if (!ghost) {
      w.on(x, z, 0, () => {
        w.cyl(0, 0, -0.3, 3.6, 0.07, m.iron, 8);
        w.ball(0, 3.85, 0, 0.28, 0.28, 0.28, m.lampHead, 12);
        w.ball(0, 4.08, 0, 0.26, 0.12, 0.26, m.cap, 8);
        w.glow(0, 3.85, 0, 2.6, '#ffd08a', 0.6);
      });
    }
    w.on(x, z, 0, () => w.bulb([0, 3.85, 0], 0.27, [300, 200, 100], { far: 26 }));
  }
  const T1 = [[4, -11, 1.3], [6.5, 12, 1.1], [14, -12.5, 1.5], [15.5, 10.8, 1.2], [21, -10.8, 1.1], [23, 13, 1.6], [30, -12, 1.4], [32.5, 11.2, 1.2], [11, 17, 1.8], [26, -17, 1.9], [34, 18, 1.7], [2, -18, 1.8], [19, 19, 1.9]];
  const T2 = [[2.5, 11.4, 1.4], [7, -11.5, 1.2], [12.5, 13, 1.5], [17, -11, 1.4], [20.5, 11, 1.1], [27, 12.4, 1.5], [25, -12.6, 1.2], [33.5, -11, 1.3], [5, 18, 1.8], [15, -18, 1.9], [29, 18.5, 1.8], [31, -18, 1.7]];
  lane('p1', { half: 7.6, kind: 'park' }, (L) => {
    park(L, T1);
    // a pavilion beside the way
    w.on(18, 15.5, 0.3, () => {
      for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) w.cyl(x, z, -1.6, 2.5, 0.12, m.gateRed, 8);
      w.box(-1.9, 1.9, 0.5, 0.62, -1.9, 1.9, m.wood, { r: 0.02 });
      w.tube([0, 2.5, 0], [0, 4.0, 0], 3.4, m.green, 4, { r1: 0.2, step: 9 });
      w.tube([0, 2.72, 0], [0, 4.1, 0], 3.1, m.cap, 4, { r1: 0.1, step: 9, caps: false });
    });
  });
  lane('p2', { half: 7.6, kind: 'park', dz: -14 }, (L) => park(L, T2));
  lane('p3', { half: 7.6, kind: 'park', dz: 14 }, (L) => park(L, T1.map(([x, z, s]) => [x, -z, s])));
  // a hump to fly off
  lane('p4', { half: 7.6, kind: 'park', slope: [[0, SLOPE], [8, SLOPE], [13, -0.04], [17, -0.2], [17.3, 0.42], [26, 0.42], [31, SLOPE], [36, SLOPE]] }, (L) => park(L, T2.map(([x, z, s]) => [x, -z, s])));

  // ---------------------------------------------------------------- the shops

  const goods = [m.g1, m.g2, m.g3, m.g4, m.g5, m.g6];
  const shop = (W, name, awn, lit) => {
    const H = 3.5;
    const wall = pick([m.stucco, m.stucco2, m.rose, m.sage, m.sky, m.brick2]);
    w.wallZ(0, -W / 2, W / 2, -2.5, H + 2.7, 1, wall);
    w.wallX(-W / 2, -5, 0, -2.5, H + 2.7, -1, wall);
    w.wallX(W / 2, -5, 0, -2.5, H + 2.7, 1, wall);
    w.floor(-W / 2, W / 2, -5, 0, H + 2.7, m.cap);
    w.box(-W / 2 - 0.06, W / 2 + 0.06, H + 2.65, H + 2.95, -0.3, 0.1, m.cap, { r: 0.08, skip: '-y' });
    if (lit) {
      w.box(-W / 2 + 0.3, W / 2 - 0.3, 0.15, 2.3, 0, 0.05, m.frame, { skip: '-z-y', small: true });
      for (let k = 0; k < 3; k += 1) {
        const x0 = -W / 2 + 0.42 + (k * (W - 0.84)) / 3;
        w.flat([[x0, 0.3, 0.055], [x0 + (W - 0.84) / 3 - 0.08, 0.3, 0.055], [x0 + (W - 0.84) / 3 - 0.08, 2.2, 0.055], [x0, 2.2, 0.055]], k === 1 ? m.lit2 : m.lit);
        // what is for sale, on three boards
        const pw = (W - 0.84) / 3 - 0.08;
        [0.34, 1.0, 1.6].forEach((y, row) => {
          if (row > 0) w.flat([[x0, y - 0.05, 0.058], [x0 + pw, y - 0.05, 0.058], [x0 + pw, y, 0.058], [x0, y, 0.058]], m.shelf);
          let x = x0 + 0.08;
          while (x < x0 + pw - 0.2) {
            const a = 0.14 + rnd() * 0.26;
            const b = 0.16 + rnd() * 0.3;
            const e = Math.min(x + a, x0 + pw - 0.04);
            if (rnd() < 0.82) w.flat([[x, y, 0.06], [e, y, 0.06], [e, y + b, 0.06], [x, y + b, 0.06]], pick(goods));
            x += a + 0.05;
          }
        });
      }
      w.panel([0, 1.3, 0.12], [0, 0.85, 0], [W / 2 - 0.5, 0, 0], [1.5, 1.05, 0.6], { far: 9 });
    } else w.box(-W / 2 + 0.3, W / 2 - 0.3, 0, 2.35, -0.01, 0.05, m.shutter, { skip: '-z-y' });
    // awning, sloping out, snow on it
    const N = Math.max(4, Math.round(W / 0.55));
    for (let k = 0; k < N; k += 1) {
      const a = -W / 2 + 0.1 + (k * (W - 0.2)) / N;
      const b = -W / 2 + 0.1 + ((k + 1) * (W - 0.2)) / N;
      const c = k % 2 ? m.white : awn;
      w.flat([[a, 2.45, 1.1], [b, 2.45, 1.1], [b, 2.95, 0], [a, 2.95, 0]], c);
      w.flat([[a, 2.2, 1.12], [b, 2.2, 1.12], [b, 2.45, 1.1], [a, 2.45, 1.1]], c);
      w.flat([[b, 2.43, 1.1], [a, 2.43, 1.1], [a, 2.93, 0], [b, 2.93, 0]], c);
    }
    w.flat([[-W / 2 + 0.1, 2.66, 0.75], [W / 2 - 0.1, 2.66, 0.75], [W / 2 - 0.1, 3.06, 0], [-W / 2 + 0.1, 3.06, 0]], m.cap);
    w.sign(0, 3.42, 0.09, W - 0.8, 0.66, '+z', name[0], { style: name[1] });
    w.box(-W / 2 + 0.36, W / 2 - 0.36, 3.05, 3.8, 0, 0.07, m.dark, { small: true, skip: '-z' });
    win(-W / 4, 4.5, 1.2, 1.0, rnd() < 0.6 ? 1 : 0);
    win(W / 4, 4.5, 1.2, 1.0, rnd() < 0.5 ? 1 : 0, { ac: rnd() < 0.5 });
  };
  const NAMES = [['행복 세탁소', 'shopB'], ['언덕 슈퍼', 'shopR'], ['철물 만물', 'shopY'], ['엄마 분식', 'shopR'], ['미용실', 'shopP'], ['호프 치킨', 'shopY'], ['정육점', 'shopR'], ['꽃집', 'shopG'], ['복덕방', 'shopB'], ['옛날 떡집', 'shopW'], ['오락실', 'shopP'], ['우리 약국', 'shopG'], ['김밥', 'shopY'], ['책방', 'shopW']];
  let nm = 0;
  const market = (L) => {
    road(L, 3.4, { worn: true });
    const awn = [m.awnR, m.awnG, m.awnY, m.awnB];
    for (const s of [-1, 1]) {
      let x = 0.2;
      for (const W of s < 0 ? [6.4, 5.4, 6.8, 5.2, 5.6, 5.6] : [5.6, 6.6, 5.4, 6.2, 5.4, 5.8]) {
        w.on(x + W / 2, s * 5.3, s < 0 ? 0 : Math.PI, () => shop(W - 0.15, NAMES[nm % NAMES.length], awn[nm % 4], rnd() < 0.62));
        nm += 1;
        w.strip(x, x + W, s < 0 ? [[-5.3, 0.1], [-3.95, 0.4]] : [[3.95, 0.4], [5.3, 0.1]], m.snow, 3);
        if (rnd() < 0.7) clutter(x + W / 2, s);
        x += W + 0.1;
      }
    }
    // strings of bulbs from side to side
    for (let x = 3; x < L; x += 6) {
      const N = 9;
      const at = (t) => [x + Math.sin(t * Math.PI) * 0.3, 5.5 - Math.sin(t * Math.PI) * 0.9, -5.0 + t * 10];
      for (let i = 0; i < N; i += 1) {
        w.tube(at(i / N), at((i + 1) / N), 0.012, m.cable, 3, { step: 99, caps: false });
        if (i > 0) {
          const p = at(i / N);
          w.on(p[0], p[2], 0, () => w.ball(0, p[1] - 0.09, 0, 0.065, 0.08, 0.065, m.bulb, 6));
        }
      }
      for (const t of [0.25, 0.5, 0.75]) {
        const p = at(t);
        w.on(p[0], p[2], 0, () => {
          w.bulb([0, p[1] - 0.12, 0], 0.14, [135, 88, 42], { far: 13 });
          w.glow(0, p[1] - 0.1, 0, 0.9, '#ffc870', 0.4);
        });
      }
    }
    for (const x of [-3, L + 3]) w.on(x, 0, 0, () => w.bulb([0, 4.5, 0], 0.3, [88, 58, 27], { far: 13 }));
  };
  lane('m1', { half: 3.4, kind: 'market' }, market);
  lane('m2', { half: 3.4, kind: 'market', dz: 11 }, market);
  lane('m3', { half: 3.4, kind: 'market', dz: -11 }, market);

  // ---------------------------------------------------------------- the drop, the main road, home

  lane('fin', { L: 120, half: 3.4, kind: 'end', slope: [[0, SLOPE], [6, SLOPE], [12, 0.34], [30, 0.34], [35, 0.02], [39, -0.24], [40, -0.24], [40.2, 1.6], [44, 1.6], [44.2, 0], [58, 0], [58.2, 0.3], [70, 0.3], [78, 0.03], [120, 0.0]] }, (L, H) => {
    // the run-up
    road2(0, 40, 3.4);
    for (const s of [-1, 1]) {
      fence(0, 36, s, m.concrete, 1.5);
      w.strip(0, 40, s < 0 ? [[-14, 1.6], [-5.05, 1.5]] : [[5.05, 1.5], [14, 1.6]], m.snow, 4);
      w.on(9, s * 10.2, s < 0 ? 0 : Math.PI, () => villa(12, 4, s < 0 ? m.brick : m.stucco, 'door'));
      w.on(23, s * 10.2, s < 0 ? 0 : Math.PI, () => villa(12, 3, s < 0 ? m.brick3 : m.brick2, 'door'));
    }
    // the lip: planks on sandbags
    w.on(39.4, 0, 0, () => {
      w.box(-1.6, 0.6, -0.5, -0.02, -3.2, 3.2, m.wood, { skip: '-y' });
      for (let k = 0; k < 7; k += 1) w.ball(0.7, -0.35, -2.7 + k * 0.9, 0.2, 0.17, 0.44, m.sand, 8);
    });
    w.sign(37.6, H(37.6) - H(37.6) + 1.7, 4.6, 1.6, 0.7, '-x', '길 없음', { style: 'warnbar' });
    // retaining wall down to the road
    w.on(40.2, 0, 0, () => w.wallX(0, -30, 30, H(44.2) - H(40.2) - 0.1, -0.05, 1, m.concrete));
    // the main road: four lanes, wet, cars with their lights on
    const Y = H(50);
    w.bend(([x, y, z]) => [x, y + Y, z + w.data.lanes.fin.z0], () => {
      for (let z = -60; z < 60; z += 6) {
        w.floor(44, 58, z, z + 6, 0, m.asphalt);
      }
      for (const x of [50.85, 51.15]) w.floor(x - 0.06, x + 0.06, -60, 60, 0.012, m.line, { d: 1 });
      for (let z = -58; z < 60; z += 8) for (const x of [47.5, 54.5]) w.floor(x - 0.06, x + 0.06, z, z + 3.4, 0.012, m.lineW, { d: 1 });
      for (const [x0, x1] of [[41, 44], [58, 60.5]]) w.floor(x0, x1, -60, 60, 0.14, m.packed, { d: 2 });
      for (const z of [-42, -18, 18, 42]) {
        for (const x of [43.4]) {
          w.cyl(x, z, 0, 8, 0.1, m.iron, 8);
          w.tube([x, 8, z], [x + 2.6, 8.4, z], 0.05, m.iron, 6);
          w.box(x + 2.2, x + 3.0, 8.34, 8.44, z - 0.14, z + 0.14, m.lampHead, { small: true });
          w.panel([x + 2.6, 8.3, z], [0.3, 0, 0], [0, 0, 0.3], [760, 660, 500], { far: 36 });
          w.glow(x + 2.6, 8.3, z, 3.2, '#ffe0a6', 0.5);
        }
      }
    });
    // home side: a lane between houses, then the gate
    road2(60.5, 120, 3.4);
    houses2(62, -1, [[11.6, 4, m.brick2, 'pilotis'], [12, 3, m.stucco, 'door'], [11.6, 4, m.brick, 'shop'], [12, 3, m.stucco2, 'door']]);
    houses2(62, 1, [[12, 3, m.brick3, 'door'], [11.6, 4, m.brick, 'pilotis'], [12, 4, m.stucco2, 'door'], [11.6, 3, m.brick2, 'shop']]);
    lamp(72, -1);
    lamp(90, 1);
    lamp(106, -1);
    w.on(113.5, 0, -Math.PI / 2, () => {
      villa(13, 3, m.brick, 'none', {});
    });
    // home: a low wall, the blue gate, the lamp somebody left on
    w.on(110.4, 0, -Math.PI / 2, () => {
      for (const [a, b] of [[-4.6, -1.05], [1.05, 4.6]]) {
        w.box(a, b, -0.4, 1.35, -0.1, 0.1, m.brick2, { skip: '-y' });
        w.box(a - 0.03, b + 0.03, 1.35, 1.52, -0.18, 0.18, m.cap, { r: 0.05, skip: '-y' });
      }
      for (const s of [-1, 1]) {
        w.box(s * 1.05 - 0.17, s * 1.05 + 0.17, -0.2, 2.25, -0.17, 0.17, m.concrete, { skip: '-y' });
        w.box(s * 1.05 - 0.22, s * 1.05 + 0.22, 2.25, 2.42, -0.22, 0.22, m.cap, { r: 0.06, skip: '-y' });
        w.box(s * 0.44 - 0.42, s * 0.44 + 0.42, 0.04, 2.0, -0.05, 0.02, m.gateBlue, { skip: '-y' });
        for (const y of [0.25, 1.15]) w.box(s * 0.44 - 0.3, s * 0.44 + 0.3, y, y + 0.7, 0.02, 0.05, m.gateBlue, { r: 0.02, skip: '-z' });
        w.ball(s * 1.05, 2.55, 0, 0.14, 0.14, 0.14, m.lampHead, 10);
        w.glow(s * 1.05, 2.55, 0.05, 1.8, '#ffd08a', 0.6);
        w.bulb([s * 1.05, 2.55, 0.3], 0.14, [260, 175, 88], { far: 14 });
      }
      w.ball(-0.12, 1.02, 0.07, 0.035, 0.035, 0.035, m.yellow, 6);
      w.sign(1.05, 1.62, 0.185, 0.24, 0.42, '+z', '우리집', { style: 'name' });
      w.box(-1.17, -0.93, 1.2, 1.55, 0.17, 0.27, m.gateRed, { small: true, skip: '-z' });
      w.box(-1.2, -0.9, 1.55, 1.62, 0.15, 0.3, m.cap, { small: true, skip: '-y' });
    });
  });

  function road2(x0, x1, h) {
    w.strip(x0, x1, [[-h - 0.55, 0.42], [-h, 0], [-1.55, 0], [-0.95, -0.012], [0.95, -0.012], [1.55, 0], [h, 0], [h + 0.55, 0.42]], [m.snow, m.packed, m.worn, m.packed, m.worn, m.packed, m.snow], 2);
  }
  function houses2(x0, side, list) {
    let x = x0;
    for (const [W, fl, wall, kind] of list) {
      const c = x + W / 2;
      w.on(c, side * 6.2, side < 0 ? 0 : Math.PI, () => villa(W, fl, wall, kind));
      w.strip(x, x + W + 0.7, side < 0 ? [[-6.2, 0.1], [-3.95, 0.4]] : [[3.95, 0.4], [6.2, 0.1]], m.snow, 3);
      if (rnd() < 0.8) clutter(c + 1, side);
      x += W + 0.7;
    }
  }

  // ---------------------------------------------------------------- loose things, each in soft light of its own

  let px = 0;
  const thing = (id, r, body) => {
    const X = px;
    px += 14;
    const Z = -120;
    w.in(id, () => w.at(X, 0, Z, 0, () => {
      w.data[`at_${id}`] = [X, Z];
      body();
      w.bulb([-1.5, 5.6, 1.2], 0.25, [330, 218, 112], { far: 12 });
      // snow under it throws light back up; it stays behind when the thing is used
    }));
    w.in('_ground', () => w.at(X, 0, Z, 0, () => w.floor(-r - 3, r + 3, -r - 3, r + 3, 0, m.packed, { d: 1.5 })));
  };

  /** A car along x, nose to +x. */
  const car = (paint, o = {}) => {
    const L2 = o.L ?? 2.1, W2 = 0.86, T = o.top ?? 1.42;
    w.box(-L2, L2, 0.3, 0.82, -W2, W2, paint, { r: 0.12 });
    const a = -L2 + (o.back ?? 0.35), b = L2 - (o.hood ?? 1.15);
    // cabin: narrower on top
    const q = (x, y, z) => [x, y, z];
    const x0 = a, x1 = b, X0 = a + (o.van ? 0.1 : 0.45), X1 = b - 0.55, z0 = W2 - 0.06, z1 = W2 - 0.22;
    w.flat([q(x0, 0.8, z0), q(x1, 0.8, z0), q(X1, T, z1), q(X0, T, z1)], m.glass);
    w.flat([q(x1, 0.8, -z0), q(x0, 0.8, -z0), q(X0, T, -z1), q(X1, T, -z1)], m.glass);
    w.flat([q(x1, 0.8, z0), q(x1, 0.8, -z0), q(X1, T, -z1), q(X1, T, z1)], m.glass);
    w.flat([q(x0, 0.8, -z0), q(x0, 0.8, z0), q(X0, T, z1), q(X0, T, -z1)], m.glass);
    w.box(X0, X1, T - 0.03, T + 0.03, -z1, z1, paint, { small: true });
    // posts between the windows
    for (const s of [1, -1]) {
      const mid = (X0 + X1) / 2;
      w.flat(s > 0 ? [q(mid - 0.05, 0.8, z0 + 0.004), q(mid + 0.05, 0.8, z0 + 0.004), q(mid + 0.05, T, z1 + 0.004), q(mid - 0.05, T, z1 + 0.004)] : [q(mid + 0.05, 0.8, -z0 - 0.004), q(mid - 0.05, 0.8, -z0 - 0.004), q(mid - 0.05, T, -z1 - 0.004), q(mid + 0.05, T, -z1 - 0.004)], paint);
    }
    for (const x of [-L2 + 0.72, L2 - 0.76]) for (const s of [-1, 1]) {
      w.tube([x, 0.32, s * (W2 - 0.16)], [x, 0.32, s * (W2 + 0.03)], 0.32, m.tyre, 14, { step: 9 });
      w.tube([x, 0.32, s * (W2 + 0.03)], [x, 0.32, s * (W2 + 0.045)], 0.18, m.sill, 10, { step: 9 });
    }
    for (const s of [-1, 1]) {
      w.box(L2 - 0.03, L2 + 0.03, 0.56, 0.7, s * 0.6 - 0.16, s * 0.6 + 0.16, m.head, { small: true });
      w.box(-L2 - 0.03, -L2 + 0.03, 0.56, 0.72, s * 0.62 - 0.14, s * 0.62 + 0.14, m.tail, { small: true });
    }
    w.box(-L2 - 0.02, L2 + 0.02, 0.3, 0.42, -W2 - 0.015, W2 + 0.015, m.dark, { small: false, r: 0.04 });
    // the snow of the night on it
    w.ball((X0 + X1) / 2, T, 0, (X1 - X0) / 2 + 0.12, 0.2, z1 + 0.06, m.cap, 14, { from: 0.5 });
    w.ball(L2 - 0.6, 0.8, 0, 0.62, 0.13, W2 - 0.04, m.cap, 12, { from: 0.5 });
    if (!o.van) w.ball(-L2 + 0.2, 0.8, 0, 0.26, 0.12, W2 - 0.04, m.cap, 12, { from: 0.5 });
  };
  thing('carA', 2.4, () => car(m.carA));
  thing('carB', 2.6, () => car(m.carB, { L: 2.2, top: 1.62, back: 0.12, hood: 1.0, van: true }));
  thing('carC', 2.4, () => car(m.carC, { L: 2.05 }));
  // a one-ton truck with a flat bed: the tail board is down and makes a ramp
  thing('truck', 3.2, () => {
    w.box(1.15, 2.6, 0.35, 1.05, -0.86, 0.86, m.carT, { r: 0.1 });
    w.box(1.2, 2.45, 1.05, 1.9, -0.8, 0.8, m.carT, { r: 0.14 });
    w.flat([[2.46, 1.12, 0.7], [2.46, 1.12, -0.7], [2.46, 1.75, -0.66], [2.46, 1.75, 0.66]], m.glass);
    for (const s of [-1, 1]) w.flat(s > 0 ? [[1.4, 1.15, 0.805], [2.25, 1.15, 0.805], [2.25, 1.72, 0.805], [1.4, 1.72, 0.805]] : [[2.25, 1.15, -0.805], [1.4, 1.15, -0.805], [1.4, 1.72, -0.805], [2.25, 1.72, -0.805]], m.glass);
    w.box(-2.2, 1.1, 0.62, 0.74, -0.86, 0.86, m.carT, { r: 0.02 });
    for (const s of [-1, 1]) w.box(-2.2, 1.1, 0.74, 1.05, s * 0.84 - 0.025, s * 0.84 + 0.025, m.carT, { small: false });
    w.box(-2.15, 1.05, 0.74, 0.86, -0.8, 0.8, m.cap, { r: 0.04, skip: '-y' });
    w.quad([-4.1, 0.02, 0.8], [-2.2, 0.74, 0.8], [-2.2, 0.74, -0.8], [-4.1, 0.02, -0.8], m.wood);
    w.quad([-2.2, 0.68, 0.8], [-4.1, -0.02, 0.8], [-4.1, -0.02, -0.8], [-2.2, 0.68, -0.8], m.woodDark);
    for (const x of [-1.3, 1.9]) for (const s of [-1, 1]) w.tube([x, 0.33, s * 0.66], [x, 0.33, s * 0.88], 0.33, m.tyre, 14, { step: 9 });
    w.ball(1.85, 1.88, 0, 0.68, 0.18, 0.8, m.cap, 12, { from: 0.5 });
    for (const s of [-1, 1]) w.box(2.58, 2.64, 0.55, 0.72, s * 0.62 - 0.15, s * 0.62 + 0.15, m.head, { small: true });
  });
  // the snow plough, coming up: blade toward +x
  thing('plow', 3.4, () => {
    w.box(0.9, 2.35, 0.35, 1.1, -0.9, 0.9, m.g2o, { r: 0.1 });
    w.box(0.95, 2.2, 1.1, 2.05, -0.84, 0.84, m.g2o, { r: 0.14 });
    w.flat([[2.21, 1.2, 0.72], [2.21, 1.2, -0.72], [2.21, 1.9, -0.68], [2.21, 1.9, 0.68]], m.glass);
    for (const s of [-1, 1]) w.flat(s > 0 ? [[1.15, 1.2, 0.845], [2.0, 1.2, 0.845], [2.0, 1.85, 0.845], [1.15, 1.85, 0.845]] : [[2.0, 1.2, -0.845], [1.15, 1.2, -0.845], [1.15, 1.85, -0.845], [2.0, 1.85, -0.845]], m.glass);
    w.box(-2.3, 0.85, 0.6, 1.35, -0.9, 0.9, m.g2o, { r: 0.05 });
    w.ball(-0.75, 1.3, 0, 1.45, 0.34, 0.8, m.sand, 14, { from: 0.5 });
    // the blade, curved
    const N = 5;
    for (let i = 0; i < N; i += 1) {
      const at = (q) => [2.72 + 0.3 * (2 * q - 1) ** 2, 0.06 + q * 0.95];
      const [xa, ya] = at(i / N), [xb, yb] = at((i + 1) / N);
      w.flat([[xa, ya, 1.35], [xa, ya, -1.35], [xb, yb, -1.35], [xb, yb, 1.35]], i === 0 ? m.iron : m.yellow);
      w.flat([[xa - 0.05, ya, -1.35], [xa - 0.05, ya, 1.35], [xb - 0.05, yb, 1.35], [xb - 0.05, yb, -1.35]], m.iron);
    }
    for (let k = 0; k < 6; k += 1) w.flat([[3.035, 0.88, 1.35 - k * 0.45], [3.035, 0.88, 1.15 - k * 0.45], [3.035, 1.0, 1.05 - k * 0.45], [3.035, 1.0, 1.25 - k * 0.45]], m.black);
    for (const z of [-0.5, 0.5]) w.tube([2.3, 0.5, z], [2.75, 0.5, z], 0.05, m.iron, 6);
    for (const x of [-1.45, 1.6]) for (const s of [-1, 1]) w.tube([x, 0.42, s * 0.66], [x, 0.42, s * 0.92], 0.42, m.tyre, 14, { step: 9 });
    for (const s of [-1, 1]) {
      w.box(2.33, 2.4, 0.85, 1.03, s * 0.66 - 0.15, s * 0.66 + 0.15, m.beam, { small: true });
      w.glow(2.5, 0.95, s * 0.66, 2.4, '#ffe9bf', 0.75);
    }
    w.cyl(1.5, 0, 2.05, 2.28, 0.12, m.blink, 10);
    w.glow(1.5, 2.2, 0, 2.0, '#ffb02e', 0.5);
    w.ball(-0.2, 2.02, 0, 0.0, 0.0, 0.0, m.cap, 6);
  });
  // a slide children have polished
  thing('ice', 2.2, () => {
    const N = 14;
    for (let i = 0; i < N; i += 1) {
      const p = (k) => {
        const a = (k / N) * Math.PI * 2;
        const r = 1 + 0.12 * Math.sin(a * 3 + 1);
        return [Math.cos(a) * 1.9 * r, 0.02, Math.sin(a) * 0.95 * r];
      };
      w.tri([[0, 0.02, 0], p(i + 1), p(i)], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], m.ice);
    }
  });
  // road works: striped board on legs with a lamp
  thing('barrier', 1.4, () => {
    for (const s of [-1, 1]) {
      w.tube([-0.22, 0, s * 0.85], [0, 1.05, s * 0.85], 0.03, m.iron, 6);
      w.tube([0.22, 0, s * 0.85], [0, 1.05, s * 0.85], 0.03, m.iron, 6);
    }
    for (let k = 0; k < 8; k += 1) w.box(-0.03, 0.03, 0.62, 0.95, -1.1 + k * 0.275, -1.1 + (k + 1) * 0.275, k % 2 ? m.black : m.yellow, { small: true });
    w.box(-0.06, 0.06, 0.95, 1.03, -1.12, 1.12, m.cap, { small: true, skip: '-y' });
    w.ball(0, 1.14, 0, 0.09, 0.1, 0.09, m.lampHead, 8);
  });
  // a heap somebody shovelled into the road
  thing('heap', 1.4, () => {
    w.ball(0, 0, 0, 1.0, 0.62, 1.15, m.snow, 14, { from: 0.5 });
    w.ball(0.4, 0, 0.7, 0.6, 0.42, 0.6, m.snow, 10, { from: 0.5 });
    w.ball(-0.35, 0, -0.75, 0.55, 0.46, 0.55, m.snow, 10, { from: 0.5 });
  });
  // sandbags across: low enough to jump
  thing('sand', 1.4, () => {
    for (let k = 0; k < 4; k += 1) w.ball(0, 0.15, -0.9 + k * 0.6, 0.26, 0.17, 0.34, m.sand, 10);
    for (let k = 0; k < 3; k += 1) w.ball(0, 0.4, -0.6 + k * 0.6, 0.24, 0.16, 0.33, m.sand, 10);
    w.box(-0.2, 0.2, 0.5, 0.58, -0.9, 0.9, m.cap, { r: 0.04, skip: '-y' });
  });
  thing('ramp', 1.6, () => {
    w.quad([-1.5, 0.02, 0.95], [0.9, 0.82, 0.95], [0.9, 0.82, -0.95], [-1.5, 0.02, -0.95], m.wood);
    w.quad([0.9, 0.76, 0.95], [-1.5, -0.02, 0.95], [-1.5, -0.02, -0.95], [0.9, 0.76, -0.95], m.woodDark);
    w.box(0.35, 0.85, 0, 0.6, -0.8, -0.25, m.blue, { r: 0.03, skip: '-y' });
    w.box(0.35, 0.85, 0, 0.6, 0.25, 0.8, m.yellow, { r: 0.03, skip: '-y' });
    for (const x of [-0.8, 0.1]) {
      const y = 0.02 + ((x + 1.5) / 2.4) * 0.8;
      w.quad([x - 0.3, y + 0.015, 0.12], [x + 0.25, y + 0.2, 0.12], [x + 0.25, y + 0.2, -0.12], [x - 0.3, y + 0.015, -0.12], m.red);
    }
  });
  thing('trash', 1.3, () => {
    const c = [m.bag, m.bagY, m.black, m.bag, m.black, m.bagY, m.bag];
    c.forEach((q, i) => w.ball(-0.5 + (i % 4) * 0.36, 0.24 + (i > 3 ? 0.36 : 0), -0.5 + (i % 3) * 0.5, 0.32, 0.28, 0.32, q, 9));
    w.ball(0, 0.78, 0, 0.5, 0.14, 0.5, m.cap, 10, { from: 0.5 });
  });
  thing('snowman', 0.8, () => {
    w.ball(0, 0.38, 0, 0.43, 0.41, 0.43, m.cap, 14);
    w.ball(0, 0.96, 0, 0.3, 0.29, 0.3, m.cap, 14);
    // looks up the hill
    w.tube([-0.28, 0.98, 0], [-0.52, 0.95, 0], 0.045, m.carrot, 7, { r1: 0.008 });
    for (const s of [-1, 1]) {
      w.ball(-0.26, 1.06, s * 0.1, 0.03, 0.035, 0.035, m.coal, 6);
      w.tube([0, 0.62, s * 0.36], [-0.08, 0.86, s * 0.72], 0.018, m.trunk, 5);
    }
    for (const y of [0.34, 0.52]) w.ball(-0.43 + Math.abs(y - 0.4) * 0.3, y, 0, 0.03, 0.03, 0.03, m.coal, 6);
    w.cyl(0, 0, 1.2, 1.4, 0.2, m.tub, 12, { r1: 0.15 });
  });
  thing('sack', 0.8, () => {
    // a fertiliser sack to sit on
    w.box(-0.5, 0.55, 0.02, 0.1, -0.34, 0.34, m.white, { r: 0.035 });
    w.box(-0.3, 0.3, 0.1, 0.115, -0.22, 0.22, m.green, { small: true, skip: '-y' });
  });
  thing('board', 0.8, () => {
    w.box(-0.7, 0.7, 0.05, 0.085, -0.15, 0.15, m.gateBlue, { r: 0.015 });
    w.quad([0.7, 0.05, 0.15], [0.88, 0.17, 0.15], [0.88, 0.17, -0.15], [0.7, 0.05, -0.15], m.gateBlue);
    w.quad([0.7, 0.05, -0.15], [0.88, 0.17, -0.15], [0.88, 0.17, 0.15], [0.7, 0.05, 0.15], m.gateBlue);
  });
  thing('tub', 0.8, () => tub(0, 0, 0));
  // his car, with a sign in the window
  thing('boss', 2.5, () => {
    car(m.black, { L: 2.35 });
    w.sign(1.032, 1.008, 0, 0.5, 0.16, '+x', '임원 주차', { style: 'paper', pitch: -0.7255 });
  });
  return w;
}
