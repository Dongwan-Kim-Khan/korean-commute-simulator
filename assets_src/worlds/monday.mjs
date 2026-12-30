import { M, World } from './kit.mjs';

/**
 * Monday at a quarter to six: the avenue in the last light, the bus, the station below it, one carriage of line 1.
 *
 * The avenue is made of blocks of 40 m, each baked on its own and laid end to end at run time (they run past the
 * bus while it drives, and stand still when it stops). In a block x runs along the street, the pavement is
 * z 0..5.6 at y 0, the road z -13.2..0 fifteen centimetres lower; shops look at the road from z 5.6. Traffic keeps
 * to the right: the lanes next to the pavement go toward +x.
 *
 *   stopA  in front of the office, where the 1742 stands      stopB  where the player gets off
 *   shopA, shopB  just shops       works  a building site that leaves a narrow way      side  a lane crosses
 *   gate   the way down to the station; `hall` and `plat` belong to it (same coordinates, lower down)
 *   bus, car1  the two things that carry people          the rest: loose things, each with [x, z] in data
 */
const L = 40;
const PAVE = 5.6;
const ROAD = 13.2;
const FAR = -17.2;
const DROP = 0.15;
/** Floors of the station, seen from the street. */
const HALL = -3.5;
const PLAT = -6.4;

const g = (c, o) => M(c, { d: 4, ...o });
const m = {
  pave: g('#a9a39b', { pattern: 'paving', d: 4.5 }),
  pave2: g('#8f8b88', { pattern: 'paving', d: 4.5 }),
  tactile: g('#d9a92f', { pattern: 'rib', d: 4 }),
  kerb: g('#c3c1bc'),
  asphalt: g('#474b56', { pattern: 'asphalt', gloss: 0.32, d: 3 }),
  line: g('#e8ebee', { d: 2.5 }),
  lineY: g('#e6b13a', { d: 2.5 }),
  lineB: g('#4f86d6', { d: 2.5 }),
  snow: M('#eaf0fa'),
  brick: g('#a2553f', { pattern: 'brick' }),
  brick2: g('#b98362', { pattern: 'brick' }),
  cream: g('#dccfb6'),
  grey: g('#a7adb4'),
  blueg: g('#7f94a8'),
  sage: g('#98a994'),
  rose: g('#c79082'),
  stone: g('#8d8a88', { pattern: 'panel' }),
  tower: g('#5d6878', { pattern: 'panel', gloss: 0.25 }),
  roof: M('#54585f', { d: 1 }),
  frame: M('#3a3f48'),
  frameW: M('#dfe1df'),
  dark: M('#2c3037'),
  black: M('#20232a'),
  steel: M('#b9c0c7', { gloss: 0.5 }),
  iron: M('#4d525b'),
  pole: M('#5b6470'),
  wood: M('#9b6d44', { pattern: 'plank', d: 6 }),
  woodD: M('#6d4a30'),
  white: M('#f2f1ec', { d: 5 }),
  shopFloor: M('#c9b79c', { pattern: 'plank', d: 5 }),
  tileFloor: M('#d8d9d6', { pattern: 'tile', gloss: 0.3, d: 5 }),
  inCream: M('#efe2c6', { d: 5 }),
  inMint: M('#cfe3d6', { d: 5 }),
  inBlue: M('#cddced', { d: 5 }),
  inRose: M('#eccfc4', { d: 5 }),
  inBrown: M('#8a6347', { d: 5 }),
  shelf: M('#b08a5e'),
  lampW: M('#fff3da', { glow: 1 }),
  lamp: M('#ffe3ae', { glow: 1 }),
  fairy: M('#ffdc8a', { glow: 1 }),
  lit: M('#ffd08a', { glow: 0.85 }),
  lit2: M('#ffe6bd', { glow: 0.8 }),
  litC: M('#dfeaff', { glow: 0.78 }),
  litCar: M('#a99c84', { glow: 0.6 }),
  pane: M('#27354b', { gloss: 0.55 }),
  tv: M('#8fb6ff', { glow: 0.6, flick: 2 }),
  g1: M('#d9534a'), g2: M('#e8a33a'), g3: M('#4f9a62'), g4: M('#3f78b8'), g5: M('#f4efe2'), g6: M('#8a4f7a'), g7: M('#f3cf4a'), g8: M('#e98fa5'),
  awnR: M('#c8453e'), awnG: M('#3f8a63'), awnY: M('#e4a93a'), awnB: M('#3f6fa8'),
  trunk: M('#5f4a3b'),
  red: M('#d2453c'),
  yellow: M('#f0bf3c'),
  blue: M('#3b7fc4'),
  green: M('#3f8a5f'),
  orange: M('#ee7f32'),
  cone: M('#f06a2a'),
  // ---- the bus
  busG: M('#3f9a5f', { gloss: 0.35, d: 6 }),
  busG2: M('#2f7f4c', { gloss: 0.35, d: 6 }),
  busW: M('#eef0ea', { gloss: 0.3, d: 6 }),
  band: M('#20262f', { gloss: 0.6, d: 6 }),
  busFloor: M('#6b707a', { pattern: 'speckle', gloss: 0.3, d: 12 }),
  busWall: M('#d9d6cc', { gloss: 0.12, d: 9 }),
  busLow: M('#8f97a3', { gloss: 0.12, d: 9 }),
  busCeil: M('#eceae2', { d: 7 }),
  seatB: M('#3f6fb2'),
  seatB2: M('#345f9c'),
  seatP: M('#e07ba0'),
  bar: M('#f0b32e', { gloss: 0.3 }),
  ring: M('#f4efe2'),
  strap: M('#2c3036'),
  bell: M('#e03a30', { glow: 0.55 }),
  // ---- cars
  silver: M('#c5cad0', { gloss: 0.55 }),
  navy: M('#2c3f66', { gloss: 0.5 }),
  wine: M('#8a3038', { gloss: 0.5 }),
  glass: M('#1f2a38', { gloss: 0.7 }),
  tyre: M('#1d1f23'),
  tail: M('#e0382f', { glow: 0.7 }),
  beam: M('#fff4d8', { glow: 1 }),
  // ---- the station
  stTile: M('#dcdfe0', { pattern: 'tile', gloss: 0.25, d: 5 }),
  stFloor: M('#a9a7a2', { pattern: 'tile', gloss: 0.35, d: 6 }),
  stFloor2: M('#8f8e8c', { pattern: 'tile', gloss: 0.35, d: 6 }),
  stBand: M('#27408b', { d: 5 }),
  stCeil: M('#cfd2d2', { pattern: 'panel', d: 4 }),
  stStep: M('#b3b0aa', { d: 6 }),
  stEdge: M('#e8b62c'),
  granite: M('#9b9893', { pattern: 'speckle', d: 6 }),
  gateBody: M('#c9ced4', { gloss: 0.45, d: 6 }),
  gateBlue: M('#3a66b0', { gloss: 0.3 }),
  goGreen: M('#4fe08a', { glow: 1 }),
  noRed: M('#ff5a4a', { glow: 1 }),
  psd: M('#aeb6bf', { gloss: 0.4, d: 6 }),
  tunnel: M('#2a2c33', { d: 2 }),
  // ---- line 1
  c1Floor: M('#7d7468', { pattern: 'speckle', gloss: 0.3, d: 14 }),
  c1Door: M('#8d8679', { pattern: 'speckle', gloss: 0.3, d: 14 }),
  c1Wall: M('#ddd8c8', { gloss: 0.15 }),
  c1Low: M('#b7b19f', { gloss: 0.15 }),
  c1Seat: M('#2d4f8f'),
  c1Seat2: M('#27457e'),
  c1Red: M('#b8433c'),
  c1Red2: M('#a23a34'),
  fan: M('#8f979f'),
  // ---- people far away
  skin: M('#eec39d'), hairD: M('#2a2320'), hairB: M('#5a3a26'), coatA: M('#33475f'), coatB: M('#a4553c'), coatC: M('#d9c9a8'), coatD: M('#4f7a5e'), pants: M('#2e3340'),
};

/** Lamps over the pavement: warm, most of it straight down. */
const LAMP = [560, 380, 200];
const HALO = [250, 168, 88];
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export default function build() {
  const w = new World('monday', {
    density: 4,
    width: 1536,
    range: 4,
    // the sun is down behind the end of the avenue
    sky: (dx, dy) => {
      const k = Math.max(0, dy);
      const low = Math.exp(-k * 3);
      const glow = Math.max(0, dx) ** 2 * low;
      return [0.1 + 0.13 * low + 0.55 * glow, 0.14 + 0.12 * low + 0.22 * glow, 0.33 + 0.14 * low];
    },
  });
  w.data.L = L;
  w.data.blocks = {};
  w.data.at = {};

  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  let slot = 0;
  const put = (id, z, fn) => w.in(id, () => w.at(0, 0, z, 0, fn));

  // ---------------------------------------------------------------- houses

  const goods = [m.g1, m.g2, m.g3, m.g4, m.g5, m.g6, m.g7, m.g8];

  /** A shop one can look into: x a..b in the plane z = 0, seen from +z. */
  const shop = (x0, x1, q) => {
    const a = x0 + 0.16, b = x1 - 0.16, D = q.deep ?? 2.1, H = 2.8, c = (a + b) / 2, W = b - a;
    const wall = q.wall ?? m.inCream;
    w.floor(a, b, -D, 0, 0.03, q.floor ?? m.shopFloor);
    w.ceil(a, b, -D, 0, H, m.white);
    w.wallZ(-D, a, b, 0, H, 1, wall);
    w.wallX(a, -D, 0, 0, H, 1, wall);
    w.wallX(b, -D, 0, 0, H, -1, wall);
    const k = q.dim ?? 1;
    w.box(a + 0.5, b - 0.5, H - 0.06, H - 0.005, -D * 0.56, -D * 0.44, m.lampW, { small: true });
    w.panel([c, H - 0.07, -D * 0.5], [W / 2 - 0.5, 0, 0], [0, 0, 0.12], [34 * k, 28.5 * k, 20 * k], { far: 9 });
    // boards along the back with what is for sale
    if (q.shelves !== false) {
      for (const y of [0.55, 1.05, 1.55, 2.05]) {
        w.box(a + 0.1, b - 0.1, y - 0.04, y, -D + 0.01, -D + 0.32, m.shelf, { small: true, skip: '-z' });
        let x = a + 0.16;
        while (x < b - 0.3) {
          const s = 0.12 + rnd() * 0.24;
          const h = 0.14 + rnd() * 0.24;
          if (rnd() < 0.86) w.box(x, Math.min(x + s, b - 0.14), y, y + h, -D + 0.08, -D + 0.28, pick(q.goods ?? goods), { small: true, skip: '-y-z' });
          x += s + 0.04;
        }
      }
    }
    q.body?.(a, b, D);
    // front: a low sill, posts, the door on the right
    const d0 = b - 1.05;
    w.box(a, d0, 0, q.sill ?? 0.42, -0.1, 0.03, q.base ?? m.frame, { small: true, skip: '-y' });
    for (const x of [a, a + (d0 - a) / 2, d0, b]) w.box(x - 0.035, x + 0.035, 0, H, -0.08, 0.02, m.frame, { small: true, skip: '-y' });
    w.box(a, b, H - 0.08, H, -0.08, 0.02, m.frame, { small: true });
    w.box(d0, b, 2.1, 2.16, -0.07, 0.02, m.frame, { small: true });
    w.box(d0 + 0.12, d0 + 0.16, 0.85, 1.35, 0.02, 0.07, m.steel, { small: true });
    // the name over it
    w.box(x0 + 0.05, x1 - 0.05, 2.88, 3.62, 0, 0.15, q.board ?? m.dark, { r: 0.025, skip: '-z' });
    w.sign(c, 3.25, 0.158, W + 0.1, 0.66, '+z', q.name, { style: q.style ?? 'shopW' });
    w.panel([c, 2.86, 0.34], [W / 2 - 0.4, 0, 0], [0, 0, 0.04], [60, 44, 26], { far: 6 });
    if (q.awning) {
      const N = Math.max(4, Math.round(W / 0.5));
      for (let i = 0; i < N; i += 1) {
        const p = a + (i * W) / N, r = a + ((i + 1) * W) / N;
        const col = i % 2 ? m.white : q.awning;
        w.flat([[p, 2.35, 1.0], [r, 2.35, 1.0], [r, 2.86, 0.12], [p, 2.86, 0.12]], col);
        w.flat([[p, 2.12, 1.02], [r, 2.12, 1.02], [r, 2.35, 1.0], [p, 2.35, 1.0]], col);
        w.flat([[r, 2.33, 1.0], [p, 2.33, 1.0], [p, 2.84, 0.12], [r, 2.84, 0.12]], col);
      }
    }
  };
  /** The same from across the road: flat, glowing. */
  const shopFar = (x0, x1, q) => {
    const a = x0 + 0.2, b = x1 - 0.2, W = b - a;
    if (q.shut) w.box(a, b, 0, 2.7, -0.02, 0.05, m.grey, { skip: '-z-y' });
    else {
      w.box(a - 0.05, b + 0.05, 0, 2.75, -0.01, 0.04, m.frame, { skip: '-z-y', small: true });
      for (let k = 0; k < 3; k += 1) {
        const p = a + 0.06 + (k * (W - 0.12)) / 3, r = p + (W - 0.12) / 3 - 0.08;
        w.flat([[p, 0.25, 0.045], [r, 0.25, 0.045], [r, 2.6, 0.045], [p, 2.6, 0.045]], k === 1 ? m.lit2 : m.lit);
        for (const y of [0.35, 1.0, 1.6]) {
          let x = p + 0.06;
          while (x < r - 0.24) {
            const s = 0.16 + rnd() * 0.3;
            if (rnd() < 0.8) w.flat([[x, y, 0.05], [Math.min(x + s, r), y, 0.05], [Math.min(x + s, r), y + 0.2 + rnd() * 0.28, 0.05], [x, y + 0.2 + rnd() * 0.28, 0.05]], pick(goods));
            x += s + 0.06;
          }
        }
      }
      w.panel([(a + b) / 2, 1.4, 0.12], [0, 0.95, 0], [W / 2 - 0.3, 0, 0], [2.0, 1.5, 0.9], { far: 9 });
    }
    w.sign((a + b) / 2, 3.2, 0.1, W, 0.7, '+z', q.name, { style: q.style ?? 'shopW' });
    w.box(x0 + 0.08, x1 - 0.08, 2.82, 3.58, 0, 0.09, m.dark, { small: true, skip: '-z' });
  };

  const win = (x, y, ww, hh, kind) => {
    const p = kind === 3 ? m.litC : kind === 2 ? m.tv : kind === 1 ? (rnd() < 0.5 ? m.lit : m.lit2) : m.pane;
    w.box(x - ww / 2 - 0.06, x + ww / 2 + 0.06, y - 0.06, y + hh + 0.06, 0, 0.05, m.frameW, { small: true, skip: '-z' });
    w.flat([[x - ww / 2, y, 0.055], [x + ww / 2, y, 0.055], [x + ww / 2, y + hh, 0.055], [x - ww / 2, y + hh, 0.055]], p);
    w.box(x - 0.02, x + 0.02, y, y + hh, 0.05, 0.07, m.frameW, { small: true, skip: '-z' });
  };

  /** A sign standing out over the pavement, written from top to bottom, read from both sides. */
  const blade = (x, y0, y1, text, style) => {
    w.box(x - 0.09, x + 0.09, y0, y1, 0.14, 0.98, m.dark, { r: 0.025 });
    for (const s of [-1, 1]) w.sign(x + s * 0.096, (y0 + y1) / 2, 0.56, 0.78, y1 - y0 - 0.08, s > 0 ? '+x' : '-x', text, { style });
    for (const y of [y0 + 0.2, y1 - 0.2]) w.box(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, 0.15, m.iron, { small: true });
  };

  const F0 = 3.72, F = 3.0;
  /** A house of the avenue, front in the plane z = 0 looking at +z, x -W/2..W/2: shops, then floors with their signs. */
  const house = (W, floors, wall, shops, o = {}) => {
    const top = F0 + floors * F + 0.5;
    const sum = shops.reduce((s, q) => s + q.w, 0);
    let x = -W / 2;
    const cells = shops.map((q) => {
      const c = [x, x + (q.w / sum) * W, q];
      x = c[1];
      return c;
    });
    w.wallZ(0, -W / 2, W / 2, 0, F0, 1, wall, o.far ? [] : cells.map(([a, b]) => [a + 0.16, b - 0.16, 0, 2.8]));
    w.wallZ(0, -W / 2, W / 2, F0, top, 1, wall, [], { d: 2 });
    w.wallX(-W / 2, -7, 0, 0, top, -1, wall, [], { d: 1.2 });
    w.wallX(W / 2, -7, 0, 0, top, 1, wall, [], { d: 1.2 });
    w.floor(-W / 2, W / 2, -7, 0, top, m.roof);
    w.box(-W / 2 - 0.08, W / 2 + 0.08, top, top + 0.35, -0.25, 0.1, wall, { skip: '-y' });
    w.box(-W / 2 - 0.05, W / 2 + 0.05, F0 - 0.06, F0 + 0.12, 0, 0.12, m.frameW, { skip: '-z', small: true });
    for (const [a, b, q] of cells) (o.far ? shopFar : shop)(a, b, q);
    for (let f = 0; f < floors; f += 1) {
      const y = F0 + f * F + 1.05;
      const s = o.signs?.[f];
      const n = Math.max(2, Math.round(W / 2.1));
      const lit = s ? 0.8 : 0.4;
      for (let k = 0; k < n; k += 1) {
        const r = rnd();
        win(-W / 2 + (W * (k + 0.5)) / n, y, W / n - 0.5, 1.45, r < lit ? (o.cool || (s && f % 2) ? 3 : 1) : r > 0.96 ? 2 : 0);
      }
      if (s) {
        const sw = Math.min(W - 0.6, 0.62 * s[0].length + 0.8);
        const sx = (o.lean ?? 0) * (W - sw) * 0.5;
        w.box(sx - sw / 2, sx + sw / 2, y - 0.92, y - 0.2, 0, 0.12, m.dark, { small: true, skip: '-z' });
        w.sign(sx, y - 0.56, 0.127, sw - 0.06, 0.66, '+z', s[0], { style: s[1] });
      }
    }
    for (const [bx, y0, y1, text, style] of o.blades ?? []) blade(bx, y0, y1, text, style);
  };

  /** Houses on one side: [width, floors, wall, shops, options], from x = 0 on. */
  const row = (side, list, x0 = 0) => {
    let x = x0;
    for (const [W, floors, wall, shops, o] of list) {
      if (shops) w.at(x + W / 2, 0, side > 0 ? PAVE : FAR, side > 0 ? Math.PI : 0, () => house(W - 0.12, floors, wall, shops, { ...o, far: side < 0 }));
      x += W;
    }
  };

  // ---------------------------------------------------------------- the street itself

  const lamp = (x, ghost = false) => {
    if (!ghost) {
      w.cyl(x, 0.62, 0, 6.3, 0.085, m.pole, 9, { r1: 0.06, step: 1.6 });
      w.box(x - 0.17, x + 0.17, 0, 0.5, 0.45, 0.79, m.pole, { r: 0.05, skip: '-y' });
      for (const [z, y] of [[2.3, 6.35], [-1.7, 6.5]]) {
        w.tube([x, 5.7, 0.62], [x, y, z > 0 ? z - 0.35 : z + 0.35], 0.035, m.pole, 6);
        w.box(x - 0.14, x + 0.14, y - 0.06, y + 0.08, z - 0.36, z + 0.36, m.pole, { small: true });
        w.box(x - 0.1, x + 0.1, y - 0.1, y - 0.06, z - 0.28, z + 0.28, m.lamp, { small: true });
        w.glow(x, y - 0.12, z, 2.2, '#ffc46b', 0.5);
      }
    }
    w.panel([x, 6.2, 2.3], [0.24, 0, 0], [0, 0, 0.24], LAMP, { far: 24 });
    w.bulb([x, 6.1, 2.3], 0.12, HALO, { far: 14 });
    w.panel([x, 6.35, -1.7], [0.26, 0, 0], [0, 0, 0.26], [720, 540, 330], { far: 30 });
  };
  const lampFar = (x, ghost = false) => {
    const z = -ROAD - 0.6;
    if (!ghost) {
      w.cyl(x, z, 0, 7.2, 0.09, m.pole, 8, { r1: 0.06, step: 2.4 });
      w.tube([x, 7.1, z], [x, 7.5, z + 2.4], 0.04, m.pole, 6);
      w.box(x - 0.12, x + 0.12, 7.38, 7.52, z + 2.1, z + 2.8, m.lamp, { small: true });
      w.glow(x, 7.4, z + 2.45, 2.6, '#ffd08a', 0.5);
    }
    w.panel([x, 7.35, z + 2.45], [0.3, 0, 0], [0, 0, 0.3], [820, 640, 420], { far: 34 });
  };

  /** A light no bigger than a thumb: eight faces. */
  const spark = (x, y, z, r) => {
    const c = [[r, 0], [0, r], [-r, 0], [0, -r]];
    for (let i = 0; i < 4; i += 1) {
      const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
      const N = [[0, 1, 0], [0, 1, 0], [0, 1, 0]];
      w.tri([[x + bx, y, z + bz], [x + ax, y, z + az], [x, y + r, z]], N, m.fairy);
      w.tri([[x + ax, y, z + az], [x + bx, y, z + bz], [x, y - r, z]], N, m.fairy);
    }
  };
  /** Winter tree with little lights wound round it. */
  const tree = (x, z, s = 1, lights = true) => w.at(x, 0, z, rnd() * 6, () => {
    w.box(-0.55, 0.55, 0.0, 0.03, -0.55, 0.55, m.iron, { small: true, skip: '-y' });
    w.cyl(0, 0, 0, 2.3 * s, 0.12 * s, m.trunk, 8, { r1: 0.085 * s });
    const lines = [[[0, 0.5, 0], [0, 2.3 * s, 0]]];
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2 + rnd() * 0.5;
      const p = [0, (1.75 + k * 0.1) * s, 0];
      const q = [Math.cos(a) * 0.62 * s, (2.75 + rnd() * 0.3) * s, Math.sin(a) * 0.62 * s];
      const e = [Math.cos(a + 0.2) * (1.05 + rnd() * 0.3) * s, (3.6 + rnd() * 0.7) * s, Math.sin(a + 0.2) * (1.05 + rnd() * 0.3) * s];
      w.tube(p, q, 0.05 * s, m.trunk, 5, { r1: 0.035 * s, step: 9, caps: false });
      w.tube(q, e, 0.035 * s, m.trunk, 5, { r1: 0.012 * s, step: 9, caps: false });
      lines.push([p, q], [q, e]);
    }
    if (lights) {
      for (const [p, q] of lines) {
        const n = 7;
        for (let i = 0; i < n; i += 1) {
          const t = (i + 0.5) / n;
          const o = () => (rnd() - 0.5) * 0.18;
          const x = p[0] + (q[0] - p[0]) * t + o(), y = p[1] + (q[1] - p[1]) * t, z = p[2] + (q[2] - p[2]) * t + o();
          spark(x, y, z, 0.034);
        }
      }
      w.bulb([0, 2.7 * s, 0], 0.2, [46, 31, 14], { far: 8 });
      w.glow(0, 2.9 * s, 0, 3.4 * s, '#ffcf7a', 0.32);
    }
  });

  /** Road and both pavements of one block. o.gap = [x0, x1]: a lane comes in there. */
  const ground = (o = {}) => {
    const n = 10;
    for (let i = 0; i < n; i += 1) {
      const a = i * 4, b = a + 4;
      for (const [z0, z1] of [[-ROAD, -8.8], [-8.8, -4.4], [-4.4, 0]]) w.floor(a, b, z0, z1, -DROP, m.asphalt);
      w.floor(a, b, FAR, -ROAD, 0, m.pave2, { d: 2 });
      if (o.pave !== false) {
        w.floor(a, b, 0.24, 2.7, 0, m.pave);
        w.floor(a, b, 2.7, 3.0, 0.004, m.tactile);
        w.floor(a, b, 3.0, PAVE, 0, m.pave2);
      }
    }
    // kerbs
    w.wallZ(0, 0, L, -DROP, 0, -1, m.kerb);
    w.floor(0, L, 0, 0.24, 0.004, m.kerb);
    w.wallZ(-ROAD, 0, L, -DROP, 0, 1, m.kerb);
    // what is painted on the road
    const y = -DROP + 0.006;
    for (const z of [-6.52, -6.68]) w.floor(0, L, z - 0.05, z + 0.05, y, m.lineY);
    w.floor(0, L, -3.36, -3.24, y, m.lineB);
    for (let x = 1; x < L; x += 8) w.floor(x, x + 4, -9.98, -9.84, y, m.line);
    w.floor(0, L, -0.42, -0.32, y, m.line);
    // what is left of last week's snow
    for (let k = 0; k < 5; k += 1) {
      const x = 2 + rnd() * 36;
      if (o.keep?.some(([a, b]) => x > a - 1.4 && x < b + 1.4)) continue;
      w.ball(x, -0.12, -0.18, 0.5 + rnd() * 0.8, 0.2 + rnd() * 0.12, 0.3, m.snow, 9, { from: 0.5 });
    }
  };

  const bollards = (list) => {
    for (const x of list) {
      w.cyl(x, 0.42, 0, 0.78, 0.075, m.pole, 9, { step: 2 });
      w.cyl(x, 0.42, 0.6, 0.68, 0.08, m.yellow, 9, { step: 2 });
      w.ball(x, 0.78, 0.42, 0.078, 0.05, 0.078, m.pole, 8, { from: 0.5 });
      w.solid(x - 0.08, x + 0.08, 0.34, 0.5, { top: 0.8, stuff: 'metal' });
    }
  };
  /** Three bins, a box of the electricity company, a rack: what stands at a kerb. */
  const box = (x, z = 0.95) => {
    w.box(x - 0.55, x + 0.55, 0, 1.25, z - 0.3, z + 0.3, m.sage, { r: 0.03, skip: '-y' });
    w.box(x - 0.6, x + 0.6, 1.25, 1.33, z - 0.35, z + 0.35, m.pole, { r: 0.02 });
    for (const s of [-1, 1]) w.box(x + s * 0.27 - 0.02, x + s * 0.27 + 0.02, 0.5, 0.7, z + 0.3, z + 0.33, m.iron, { small: true });
    w.sign(x, 0.95, z + 0.306, 0.7, 0.3, '+z', '광고물\n부착 금지', { style: 'paperred' });
    w.solid(x - 0.55, x + 0.55, z - 0.3, z + 0.3, { top: 1.3, stuff: 'metal' });
  };
  const bin = (x, z = 1.0) => {
    for (const [k, c] of [[-0.32, m.blue], [0.32, m.green]]) {
      w.cyl(x + k, z, 0, 0.8, 0.25, c, 12, { r1: 0.28 });
      w.cyl(x + k, z, 0.8, 0.88, 0.3, m.pole, 12, { r1: 0.22 });
    }
    w.solid(x - 0.6, x + 0.6, z - 0.28, z + 0.28, { top: 0.88, stuff: 'metal' });
  };
  const vend = (x, z = PAVE - 0.55) => {
    w.box(x - 0.5, x + 0.5, 0.05, 1.95, z - 0.02, z + 0.5, m.red, { r: 0.04 });
    w.box(x - 0.42, x + 0.42, 0.85, 1.82, z - 0.05, z - 0.015, m.litC, { small: true });
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 5; k += 1) w.box(x - 0.38 + k * 0.155, x - 0.27 + k * 0.155, 0.92 + r * 0.3, 1.12 + r * 0.3, z - 0.08, z - 0.05, pick(goods), { small: true });
    w.panel([x, 1.35, z - 0.1], [0.4, 0, 0], [0, 0.45, 0], [7, 8, 9.5], { far: 6 });
    w.sign(x, 0.55, z - 0.026, 0.6, 0.2, '-z', '따뜻한 음료', { style: 'shopY' });
    w.solid(x - 0.5, x + 0.5, z - 0.05, z + 0.5, { top: 1.95, stuff: 'metal' });
  };

  /** One block of the avenue. */
  const block = (id, near, far, body, o = {}) => {
    const z0 = slot * 100;
    slot += 1;
    w.data.blocks[id] = { z0 };
    put(id, z0, () => {
      w.room(`p-${id}`, 0, L, 0, PAVE, 0, null, { z0, space: 'street' });
      ground(o);
      row(1, near);
      row(-1, far);
      for (const x of [10, 30]) lamp(x, o.noLamp?.includes(x));
      lamp(-10, true);
      lamp(L + 10, true);
      for (const x of [2, 22]) lampFar(x);
      lampFar(-18, true);
      lampFar(42, true);
      for (const x of [10, 30]) if (!o.noLamp?.includes(x)) w.solid(x - 0.14, x + 0.14, 0.48, 0.76, { top: 6, stuff: 'metal' });
      for (const x of [14, 34]) tree(x, -ROAD - 0.9, 1.05, true);
      body?.();
      w.probe(id, 0, L, z0 - ROAD, z0 + PAVE, 2.6);
    });
    return z0;
  };

  const S = (name, style, o = {}) => ({ name, style, w: o.w ?? 1, ...o });
  const farA = [
    [13, 5, m.brick2, [S('국민 안경', 'shopB'), S('떡볶이', 'shopR'), S('우리 문구', 'shopY')], { signs: [['한마음 한의원', 'shopG'], ['피아노', 'shopW'], ['', '']].slice(0, 2), blades: [[-5.6, 4.6, 8.4, '당구장', 'bladeG']] }],
    [14, 6, m.blueg, [S('은행 365', 'shopB', { w: 1.4 }), S('죽집', 'shopG')], { signs: [['밝은 치과', 'shopB'], ['세무사 사무소', 'shopW'], ['고시원', 'shopY']], blades: [[6, 7.6, 12.4, '치과', 'bladeB']] }],
    [13, 4, m.rose, [S('수선 세탁', 'shopW'), S('열쇠 도장', 'shopY', { shut: true }), S('커피', 'shopP')], { signs: [['영어 학원', 'shopR'], ['바둑 교실', 'shopW']] }],
  ];
  const farB = [
    [12, 5, m.grey, [S('곰탕', 'shopR'), S('휴대폰', 'shopP'), S('꽃집', 'shopG')], { signs: [['태권도', 'shopR'], ['컴퓨터 학원', 'shopB']], blades: [[5.2, 4.6, 9.4, '노래방', 'bladeR']] }],
    [15, 7, m.tower, [S('약국', 'shopG', { w: 0.8 }), S('빵 굽는 집', 'shopY', { w: 1.3 }), S('부동산', 'shopB')], { signs: [['정형외과', 'shopB'], ['요가', 'shopP'], ['법무사', 'shopW']], cool: true }],
    [13, 4, m.brick, [S('순대국', 'shopR'), S('철물', 'shopY', { shut: true }), S('미용실', 'shopP')], { signs: [['독서실', 'shopG'], ['교회', 'shopW']].slice(0, 1), blades: [[-5.4, 4.6, 8.6, 'PC방', 'bladeB']] }],
  ];

  // ---------------------------------------------------------------- insides

  const cafe = (a, b, D) => {
    w.box(a + 0.3, b - 1.5, 0, 1.02, -D + 0.75, -D + 1.15, m.inBrown, { r: 0.02, skip: '-y' });
    w.box(a + 0.25, b - 1.45, 1.02, 1.08, -D + 0.7, -D + 1.2, m.wood, { small: true });
    w.box(a + 0.5, a + 1.1, 1.08, 1.55, -D + 0.8, -D + 1.1, m.steel, { r: 0.04 });
    for (const x of [a + 1.6, a + 2.3]) w.ball(x, 2.1, -0.85, 0.13, 0.13, 0.13, m.lamp, 8);
    for (const x of [a + 0.8, a + 2.2]) {
      w.cyl(x, -0.55, 0, 0.7, 0.03, m.iron, 6);
      w.cyl(x, -0.55, 0.7, 0.74, 0.3, m.wood, 12);
      w.cyl(x + 0.08, -0.5, 0.74, 0.84, 0.04, m.white, 8);
    }
  };
  const pharm = (a, b, D) => {
    w.box(a + 0.3, b - 1.3, 0, 1.0, -D + 0.8, -D + 1.2, m.white, { r: 0.02, skip: '-y' });
    w.box((a + b) / 2 - 0.9, (a + b) / 2 - 0.3, 2.25, 2.65, -D + 0.02, -D + 0.05, m.green, { small: true });
  };
  const chicken = (a, b, D) => {
    for (const x of [a + 0.7, a + 2.1, a + 3.4]) {
      if (x > b - 1.4) continue;
      w.box(x - 0.42, x + 0.42, 0.68, 0.74, -1.25, -0.55, m.wood, { small: true });
      w.cyl(x, -0.9, 0, 0.68, 0.04, m.iron, 6);
      w.cyl(x - 0.15, -0.85, 0.74, 0.96, 0.06, m.g7, 8);
      w.cyl(x + 0.16, -0.95, 0.74, 0.96, 0.06, m.g7, 8);
      w.box(x - 0.55, x - 0.5, 0.3, 0.9, -1.1, -0.7, m.red, { small: true });
    }
    void D;
  };
  const NEAR = {
    conv: S('편의점', 'shopB', { w: 1.4, wall: m.inBlue, floor: m.tileFloor }),
    cafe: S('커피 볶는 집', 'shopW', { w: 1.2, wall: m.inBrown, shelves: false, body: cafe, awning: m.awnG }),
    pharm: S('푸른 약국', 'shopG', { w: 1, wall: m.inMint, floor: m.tileFloor, goods: [m.g5, m.white, m.g4, m.g3], body: pharm }),
    chicken: S('옛날 통닭', 'shopR', { w: 1.2, wall: m.inBrown, shelves: false, body: chicken, awning: m.awnR }),
    book: S('헌책방', 'shopW', { w: 1, wall: m.inBrown }),
    kimbap: S('엄마 김밥', 'shopY', { w: 1, wall: m.inCream, awning: m.awnY }),
    flower: S('꽃 사세요', 'shopP', { w: 0.9, wall: m.inMint, goods: [m.g1, m.g8, m.g7, m.g3, m.g3] }),
    phone: S('휴대폰 성지', 'shopP', { w: 1, wall: m.inBlue, floor: m.tileFloor, goods: [m.black, m.g5, m.g4] }),
    bakery: S('동네 빵집', 'shopY', { w: 1.2, wall: m.inCream, goods: [m.g2, m.shelf, m.woodD, m.g7] }),
    shoes: S('구두 수선', 'shopB', { w: 0.8, wall: m.inCream, goods: [m.woodD, m.black, m.g1] }),
  };

  // ---------------------------------------------------------------- in front of the office

  const shelter = (x, text) => w.at(x, 0, 4.55, Math.PI, () => {
    for (const k of [-2.2, 2.2]) w.cyl(k, -0.62, 0, 2.45, 0.05, m.steel, 8);
    w.box(-2.5, 2.5, 2.45, 2.57, -0.85, 0.75, m.dark, { r: 0.04 });
    w.box(-2.2, 2.2, 2.41, 2.45, -0.1, 0.02, m.lampW, { small: true });
    w.panel([0, 2.4, -0.04], [2.1, 0, 0], [0, 0, 0.06], [70, 66, 56], { far: 9 });
    // back: glass with a map, a lit advert at the end
    w.wallZ(-0.68, -2.15, 1.2, 0.35, 2.2, 1, m.blueg);
    w.box(1.25, 2.15, 0.3, 2.25, -0.74, -0.62, m.dark, { r: 0.02 });
    w.sign(1.7, 1.28, -0.612, 0.8, 1.8, '+z', '월요일은\n쉽니다', { style: 'ad' });
    w.panel([1.7, 1.28, -0.58], [0, 0.85, 0], [0.36, 0, 0], [5, 4.6, 3.6], { far: 5 });
    w.sign(-0.5, 1.9, -0.674, 2.4, 0.36, '+z', text, { style: 'stop', slot: 'stopname' });
    w.sign(-0.5, 1.15, -0.674, 1.5, 0.75, '+z', '1742\n곧 도착', { style: 'led', slot: 'board' });
    // bench
    w.box(-1.9, 0.9, 0.42, 0.48, -0.5, -0.1, m.wood, { r: 0.015 });
    for (const k of [-1.6, 0.6]) w.box(k - 0.04, k + 0.04, 0, 0.42, -0.45, -0.15, m.iron, { small: true, skip: '-y+y' });
    w.solid(-2.3, 2.3, -0.78, -0.56, { top: 2.6, stuff: 'glass' });
    w.solid(-1.9, 0.9, -0.55, -0.08, { top: 0.5, stuff: 'wood' });
  });
  const stopPole = (x) => {
    w.cyl(x, 0.7, 0, 2.9, 0.045, m.steel, 8);
    // beside the pole, not round it: the pole is thicker than the board and stood in the middle of the words
    w.box(x - 0.03, x + 0.03, 2.0, 2.85, 0.745, 1.305, m.blue, { r: 0.02 });
    for (const s of [-1, 1]) w.sign(x + s * 0.034, 2.43, 1.025, 0.5, 0.78, s > 0 ? '+x' : '-x', '버스\n1742', { style: 'stop' });
    w.solid(x - 0.06, x + 0.06, 0.64, 0.76, { top: 2.9, stuff: 'metal' });
  };

  block('stopA', [[8, 5, m.brick2, [NEAR.kimbap, NEAR.shoes], { signs: [['인력 사무소', 'shopW'], ['만화방', 'shopY']] }], [20, 0, null, null], [12, 5, m.cream, [NEAR.conv, NEAR.pharm], { signs: [['헬스', 'shopR'], ['스터디 카페', 'shopB'], ['', '']].slice(0, 2), blades: [[5.2, 4.7, 8.3, '헬스', 'bladeR']] }]], farA, () => {
    // the office tower: a lit lobby behind glass, the revolving door the player has just come out of
    w.at(18, 0, PAVE, Math.PI, () => {
      const W = 9.9;
      w.wallZ(0, -W, W, 4.4, 30, 1, m.tower, [], { d: 1.5 });
      w.wallX(-W, -8, 0, 0, 30, -1, m.tower, [], { d: 1 });
      w.wallX(W, -8, 0, 0, 30, 1, m.tower, [], { d: 1 });
      for (let f = 0; f < 8; f += 1) {
        for (let k = 0; k < 9; k += 1) {
          const x = -W + ((k + 0.5) * 2 * W) / 9;
          const on = f < 7 && rnd() < 0.72;
          const y = 5.2 + f * 3.1;
          w.box(x - 0.98, x + 0.98, y - 0.05, y + 1.95, 0, 0.04, m.frame, { small: true, skip: '-z' });
          w.flat([[x - 0.93, y, 0.045], [x + 0.93, y, 0.045], [x + 0.93, y + 1.9, 0.045], [x - 0.93, y + 1.9, 0.045]], on ? (rnd() < 0.3 ? m.lit2 : m.litC) : m.pane);
        }
      }
      // lobby
      const D = 5;
      w.floor(-W + 0.4, W - 0.4, -D, 0, 0.02, m.tileFloor);
      w.ceil(-W + 0.4, W - 0.4, -D, 0, 4.2, m.white);
      w.wallZ(-D, -W + 0.4, W - 0.4, 0, 4.2, 1, m.stone);
      w.wallX(-W + 0.4, -D, 0, 0, 4.2, 1, m.cream);
      w.wallX(W - 0.4, -D, 0, 0, 4.2, -1, m.cream);
      for (const x of [-6, 0, 6]) {
        w.box(x - 1.6, x + 1.6, 4.14, 4.195, -2.7, -2.3, m.lampW, { small: true });
        w.panel([x, 4.12, -2.5], [1.6, 0, 0], [0, 0, 0.2], [44, 38, 28], { far: 14 });
      }
      w.box(-5.6, -2.6, 0, 1.05, -3.6, -3.0, m.inBrown, { r: 0.03, skip: '-y' });
      w.sign(-4.1, 2.5, -D + 0.02, 4.2, 0.8, '+z', '야근 타워', { style: 'hq', slot: 'hq' });
      w.box(4.2, 6.4, 0.02, 2.5, -D + 0.01, -D + 0.08, m.steel, { small: true });
      w.sign(5.3, 2.75, -D + 0.09, 1.4, 0.28, '+z', '9   8   7', { style: 'led' });
      // posts, glass doors, the revolving one in the middle
      for (const x of [-W, -6.4, -3.2, 3.2, 6.4, W]) w.box(x - 0.3, x + 0.3, 0, 4.4, -0.5, 0.1, m.stone, { r: 0.03, skip: '-y' });
      // a little lower than the ceiling behind it: two faces in one plane flicker (check.mjs finds them)
      w.box(-W, W, 4.17, 4.75, -0.4, 0.35, m.dark, { r: 0.05 });
      w.sign(0, 4.47, 0.356, 5.4, 0.46, '+z', '야근 타워', { style: 'hq', slot: 'hq' });
      for (const a of [0.4, 0.4 + Math.PI / 2]) w.at(0, 0, -0.9, a, () => w.box(-1.25, 1.25, 0.05, 2.5, -0.02, 0.02, m.steel, { small: true, skip: '-y' }));
      w.cyl(0, -0.9, 2.5, 2.7, 1.45, m.steel, 20);
      for (const x of [-1.5, 1.5]) w.cyl(x, -0.9, 0, 2.5, 0.05, m.steel, 8);
      for (const x of [-2.4, 2.4]) w.box(x - 0.02, x + 0.02, 0, 2.6, -0.04, 0.02, m.steel, { small: true });
      w.panel([0, 1.9, 0.12], [0, 1.3, 0], [W - 1, 0, 0], [1.3, 1.1, 0.8], { far: 9 });
    });
    shelter(17, '회사 앞');
    stopPole(29);
    bollards([32.8, 34.4]);
    bin(12.6);
    tree(6, 1.15);
    tree(36.6, 1.15);
    for (const x of [6, 36.6]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    box(2.6);
    vend(31);
  }, { keep: [[13, 27]] });

  // ---------------------------------------------------------------- just shops

  block('shopA', [
    [13, 4, m.brick, [NEAR.chicken, NEAR.cafe], { signs: [['피아노 미술', 'shopP'], ['수학 학원', 'shopB']], blades: [[-5.5, 4.7, 8.6, '호프', 'bladeR']] }],
    [14, 5, m.cream, [NEAR.phone, NEAR.bakery, NEAR.shoes], { signs: [['속눈썹 네일', 'shopP'], ['한식 뷔페', 'shopR'], ['공인중개사', 'shopW']], blades: [[6.1, 7.7, 11.9, '뷔페', 'bladeG']] }],
    [13, 4, m.blueg, [NEAR.pharm, NEAR.kimbap], { signs: [['이비인후과', 'shopB'], ['성인 오락', 'shopY']], cool: true }],
  ], farB, () => {
    tree(20, 1.15);
    tree(4, 1.15);
    for (const x of [4, 20]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    bin(24.5);
    box(36.4);
    vend(26.6);
    bollards([14, 16, 26]);
  });
  block('shopB', [
    [12, 5, m.sage, [NEAR.book, NEAR.flower], { signs: [['요리 학원', 'shopR'], ['사진관', 'shopW']], blades: [[4.9, 4.7, 8.9, '사진', 'bladeB']] }],
    [15, 4, m.brick2, [NEAR.conv, NEAR.chicken], { signs: [['보습 학원', 'shopY'], ['무용', 'shopP']] }],
    [13, 6, m.grey, [NEAR.bakery, NEAR.phone], { signs: [['소아과', 'shopG'], ['통증 의원', 'shopB'], ['바디 프로필', 'shopW']], blades: [[-5.2, 7.7, 12.2, '의원', 'bladeG']], cool: true }],
  ], farA, () => {
    tree(18, 1.15);
    tree(37, 1.15);
    for (const x of [18, 37]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    box(5.2);
    bollards([12, 14, 24, 26]);
  });

  // ---------------------------------------------------------------- where the player gets off

  block('stopB', [
    [14, 4, m.brick, [NEAR.kimbap, NEAR.conv], { signs: [['당구장', 'shopG'], ['중국어 학원', 'shopR']], blades: [[5.8, 4.7, 8.8, '당구', 'bladeG']] }],
    [13, 5, m.blueg, [NEAR.pharm, NEAR.cafe], { signs: [['피부과', 'shopP'], ['안과', 'shopB'], ['취업 상담', 'shopW']], cool: true }],
    [13, 4, m.cream, [NEAR.phone, NEAR.chicken], { signs: [['노래 교실', 'shopY'], ['필라테스', 'shopP']], blades: [[-5.4, 4.7, 9.0, '치킨', 'bladeR']] }],
  ], farB, () => {
    shelter(10.5, '지하철역 앞');
    stopPole(29);
    tree(4.5, 1.15);
    tree(36.5, 1.15);
    for (const x of [4.5, 36.5]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    bin(33.4);
    bollards([31.4, 35]);
    // roasted sweet potatoes in an oil drum
    w.at(32.5, 0, 4.6, 0, () => {
      w.cyl(0, 0, 0.25, 1.05, 0.36, m.iron, 14);
      w.cyl(0, 0, 1.05, 1.1, 0.38, m.steel, 14);
      for (const [x, z] of [[-0.1, 0.05], [0.12, -0.08], [0.02, 0.16]]) w.ball(x, 1.14, z, 0.12, 0.055, 0.06, m.g6, 8);
      w.box(-0.16, 0.16, 0.4, 0.62, -0.39, -0.33, m.beam, { small: true });
      w.cyl(0.22, 0.2, 1.1, 1.9, 0.05, m.iron, 7);
      w.bulb([0, 0.5, -0.55], 0.12, [150, 70, 24], { far: 5 });
      w.glow(0, 0.52, -0.45, 0.9, '#ff9a3a', 0.6);
      w.solid(-0.4, 0.4, -0.4, 0.4, { top: 1.12, stuff: 'metal' });
    });
    w.sign(31.6, 0.9, 4.95, 0.7, 0.9, '-z', '군고구마\n삼천 원', { style: 'paper' });
  }, { keep: [[13, 27]] });

  // ---------------------------------------------------------------- a building site

  block('works', [
    [9, 4, m.rose, [NEAR.flower, NEAR.shoes], { signs: [['복싱', 'shopR'], ['서예', 'shopW']] }],
    [22, 0, null, null],
    [9, 5, m.sage, [NEAR.bakery], { signs: [['산후 조리원', 'shopP'], ['성형외과', 'shopB']] }],
  ], farA, () => {
    // white panels up to the way, a net over scaffolding behind them
    const a = 8.94, b = 31.06, Z = 2.55, P = (b - a) / 10;
    for (let k = 0; k < 10; k += 1) {
      const x = a + k * P;
      w.box(x + 0.02, x + P - 0.02, 0, 2.5, Z, Z + 0.08, m.white, { small: false });
      w.box(x + 0.02, x + P - 0.02, 1.0, 1.35, Z - 0.012, Z, m.blue, { small: true });
    }
    w.sign(16, 1.95, Z - 0.02, 3.6, 0.7, '-z', '안전 제일', { style: 'safe' });
    w.sign(25, 1.95, Z - 0.02, 4.4, 0.6, '-z', '통행에 불편을 드려 죄송합니다', { style: 'plate' });
    w.wallX(a, Z, PAVE, 0, 2.5, -1, m.white);
    w.wallX(b, Z, PAVE, 0, 2.5, 1, m.white);
    for (let x = a + 0.6; x < b; x += 2.9) {
      for (const z of [3.2, 5.2]) w.cyl(x, z, 0, 11, 0.045, m.iron, 6, { step: 3 });
      for (const y of [3.4, 5.6, 7.8, 10]) w.tube([x, y, 3.2], [x, y, 5.2], 0.035, m.iron, 5, { step: 9 });
    }
    for (const y of [3.4, 5.6, 7.8, 10]) {
      for (const z of [3.2, 5.2]) w.tube([a, y, z], [b, y, z], 0.035, m.iron, 5, { step: 4 });
      w.box(a, b, y + 0.03, y + 0.08, 3.4, 5.0, m.wood, { d: 2 });
    }
    w.wallZ(5.4, a, b, 0, 12, -1, m.green, [], { d: 1.5 });
    // a roof of boards over the people: lamps in a cage, posts along the kerb
    w.box(a, b, 2.62, 2.74, 0.1, Z + 0.4, m.wood, { d: 3 });
    for (let x = a + 0.1; x < b; x += 4.2) {
      w.cyl(x, 0.3, 0, 2.62, 0.045, m.yellow, 7);
      w.solid(x - 0.07, x + 0.07, 0.22, 0.38, { top: 2.6, stuff: 'metal' });
    }
    w.tube([a, 1.0, 0.3], [b - 0.8, 1.0, 0.3], 0.03, m.yellow, 6, { step: 3 });
    for (const x of [12.5, 18, 23.5, 28.5]) {
      w.ball(x, 2.46, 1.4, 0.08, 0.1, 0.08, m.lamp, 8);
      w.bulb([x, 2.4, 1.4], 0.1, [170, 112, 52], { far: 9 });
      w.glow(x, 2.44, 1.4, 0.9, '#ffc46b', 0.45);
    }
    // cones
    for (const x of [7.7, 8.4, 31.6]) {
      w.cyl(x, 2.3, 0.04, 0.62, 0.17, m.cone, 10, { r1: 0.03, caps: false });
      w.box(x - 0.2, x + 0.2, 0, 0.04, 2.1, 2.5, m.cone, { small: true, skip: '-y' });
      w.cyl(x, 2.3, 0.28, 0.4, 0.108, m.white, 10, { r1: 0.075, caps: false });
    }
    w.solid(a, b, Z, PAVE, { top: 6, stuff: 'metal' });
    w.solid(a, b - 0.8, 0.24, 0.36, { top: 1.05, stuff: 'metal', stand: false });
    w.rail(a + 0.5, 1.4, b - 0.5, 1.4, 2.5);
    tree(35, 1.15);
    w.solid(34.86, 35.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
  }, { noLamp: [10, 30] });

  // ---------------------------------------------------------------- a lane crosses

  block('side', [
    [15, 4, m.cream, [NEAR.cafe, NEAR.book], { signs: [['영어 도서관', 'shopG'], ['뜨개질', 'shopP']], blades: [[-6.2, 4.7, 8.9, '책방', 'bladeB']] }],
    [8, 0, null, null],
    [17, 5, m.brick2, [NEAR.phone, NEAR.kimbap, NEAR.flower], { signs: [['치과', 'shopB'], ['노무사', 'shopW'], ['스크린 골프', 'shopG']], blades: [[7.4, 4.7, 9.3, '골프', 'bladeG']] }],
  ], farB, () => {
    // the raised crossing, and the lane going up between the houses
    for (let k = 0; k < 9; k += 1) w.floor(15.35 + k * 0.85, 15.85 + k * 0.85, 0.5, 4.6, 0.008, m.line);
    for (let z = PAVE; z < 34; z += 4) w.floor(15, 23, z, z + 4, 0, m.asphalt);
    for (const [x, dir, wall] of [[15, 1, m.brick], [23, -1, m.stone]]) {
      w.wallX(x, PAVE, 34, 0, 13, dir, wall, [], { d: 2 });
      for (let k = 0; k < 4; k += 1) {
        const z = 9 + k * 6.4;
        w.at(x, 0, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2, () => {
          win(0, 1.2, 1.6, 1.3, k % 2);
          win(-0.2, 4.6, 1.5, 1.4, (k + 1) % 2);
          win(0.4, 7.7, 1.5, 1.4, k % 3 === 0 ? 1 : 0);
        });
      }
    }
    w.at(19, 0, 34, Math.PI, () => {
      w.wallZ(0, -4, 4, 0, 14, 1, m.brick2, [], { d: 2 });
      win(-2, 4.5, 1.5, 1.4, 1);
      win(1.6, 7.6, 1.5, 1.4, 1);
    });
    for (const z of [12, 25]) {
      w.cyl(22.6, z, 0, 6, 0.09, m.pole, 7, { step: 2 });
      w.box(21.6, 22.1, 5.5, 5.62, z - 0.12, z + 0.12, m.lamp, { small: true });
      w.panel([21.8, 5.45, z], [0.2, 0, 0], [0, 0, 0.2], [700, 460, 240], { far: 20 });
      w.glow(21.8, 5.5, z, 2, '#ffc46b', 0.5);
    }
    // mirror at the corner, the little traffic light
    w.cyl(23.4, 0.9, 0, 2.6, 0.045, m.orange, 7);
    w.at(23.4, 2.75, 0.9, -2.3, () => w.tube([0, 0, -0.04], [0, 0, 0.04], 0.36, m.orange, 16, { step: 9 }));
    w.at(23.4, 2.75, 0.9, -2.3, () => w.tube([0, 0, 0.041], [0, 0, 0.05], 0.31, m.steel, 16, { step: 9 }));
    w.solid(23.32, 23.48, 0.82, 0.98, { top: 2.6, stuff: 'metal' });
    bollards([14.6, 24.4]);
    tree(6.4, 1.15);
    tree(33, 1.15);
    for (const x of [6.4, 33]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    bin(27.4);
    vend(29.2);
  });
  w.data.lane = { x0: 15, x1: 23 };

  // ---------------------------------------------------------------- the way down

  const X0 = 16, X1 = 23, Z0 = 2.3, Z1 = 4.9; // the stairs in the pavement
  const stairs = (x0, x1, y0, y1, z0, z1, n) => {
    const run = (x1 - x0) / n, rise = (y0 - y1) / n;
    for (let i = 0; i < n; i += 1) {
      const y = y0 - (i + 1) * rise;
      const x = x0 + i * run;
      w.wallX(x, z0, z1, y, y + rise, 1, m.stStep);
      w.floor(x, x + run, z0, z1, y, m.stStep);
      w.floor(x + run - 0.05, x + run, z0, z1, y + 0.003, m.stEdge, { d: 3 });
    }
  };
  const gateZ = slot * 100;
  block('gate', [
    [13, 5, m.grey, [NEAR.bakery, NEAR.pharm], { signs: [['정신과', 'shopB'], ['고시 학원', 'shopY']], blades: [[-5.6, 4.7, 9.1, '학원', 'bladeR']], cool: true }],
    [14, 4, m.brick, [NEAR.shoes, NEAR.kimbap, NEAR.conv], { signs: [['만두 전문', 'shopR'], ['수선집', 'shopW']] }],
    [13, 5, m.cream, [NEAR.chicken, NEAR.phone], { signs: [['비뇨기과', 'shopB'], ['연기 학원', 'shopP']] }],
  ], farA, () => {
    // the pavement round the hole
    for (let i = 0; i < 10; i += 1) {
      const a = i * 4, b = a + 4;
      for (const [x0, x1] of [[a, b]]) {
        w.floor(x0, x1, 0.24, Z0, 0, m.pave);
        w.floor(x0, x1, Z1, PAVE, 0, m.pave2);
        if (x1 <= X0 || x0 >= X1 + 1) w.floor(x0, x1, Z0, Z1, 0, m.pave2);
      }
    }
    w.floor(X1, 24, Z0, Z1, 0, m.pave2);
    // walls round it with a glass roof on steel hoops
    for (const [z, s] of [[Z0, -1], [Z1, 1]]) {
      w.box(X0 - 0.1, X1 + 0.3, 0, 0.95, s < 0 ? z - 0.24 : z, s < 0 ? z : z + 0.24, m.granite, { r: 0.04, skip: '-y' });
      for (let x = X0; x <= X1 + 0.1; x += 1.75) w.box(x - 0.035, x + 0.035, 0.95, 2.5, z + s * 0.12 - 0.035, z + s * 0.12 + 0.035, m.steel, { small: true, skip: '-y+y' });
    }
    w.box(X1 + 0.05, X1 + 0.3, 0, 2.5, Z0 - 0.24, Z1 + 0.24, m.granite, { r: 0.03, skip: '-y' });
    const N = 6;
    for (let i = 0; i < N; i += 1) {
      const p = (k) => {
        const t = k / N;
        const a = Math.PI * t;
        return [Z0 - 0.3 + (Z1 - Z0 + 0.6) * (0.5 - 0.5 * Math.cos(a)), 2.5 + Math.sin(a) * 0.62];
      };
      const [za, ya] = p(i), [zb, yb] = p(i + 1);
      w.quad([X0 - 0.5, ya, za], [X0 - 0.5, yb, zb], [X1 + 0.35, yb, zb], [X1 + 0.35, ya, za], m.blueg, { d: 3 });
      w.quad([X1 + 0.35, ya, za], [X1 + 0.35, yb, zb], [X0 - 0.5, yb, zb], [X0 - 0.5, ya, za], m.white, { d: 3 });
      for (const x of [X0 - 0.48, X0 + 1.75, X0 + 3.5, X0 + 5.25, X1 + 0.3]) w.tube([x, ya + 0.03, za], [x, yb + 0.03, zb], 0.05, m.steel, 6, { step: 9 });
    }
    w.box(X0 - 0.6, X0 - 0.45, 2.42, 2.98, Z0 - 0.3, Z1 + 0.3, m.dark, { r: 0.02 });
    w.sign(X0 - 0.606, 2.7, (Z0 + Z1) / 2, 2.6, 0.44, '-x', '지하철역   3번 출구', { style: 'exitW' });
    for (const x of [X0 + 1.2, X0 + 3.6]) {
      w.box(x - 0.4, x + 0.4, 3.02, 3.06, (Z0 + Z1) / 2 - 0.05, (Z0 + Z1) / 2 + 0.05, m.lampW, { small: true });
      w.panel([x, 3.0, (Z0 + Z1) / 2], [0.4, 0, 0], [0, 0, 0.07], [260, 230, 180], { far: 12 });
    }
    // the pillar everybody looks for
    w.cyl(X0 - 1.6, Z0 - 0.3, 0, 3.4, 0.07, m.steel, 8);
    w.box(X0 - 2.0, X0 - 1.2, 2.7, 3.9, Z0 - 0.4, Z0 - 0.2, m.stBand, { r: 0.04 });
    for (const s of [-1, 1]) {
      w.sign(X0 - 1.6, 3.55, Z0 - 0.3 + s * 0.106, 0.66, 0.5, s > 0 ? '+z' : '-z', '1', { style: 'line1' });
      w.sign(X0 - 1.6, 3.02, Z0 - 0.3 + s * 0.106, 0.7, 0.42, s > 0 ? '+z' : '-z', '지하철역', { style: 'line1s' });
    }
    w.box(X0 - 1.98, X0 - 1.94, 2.74, 3.86, Z0 - 0.36, Z0 - 0.24, m.stBand, { small: true });
    w.solid(X0 - 1.7, X0 - 1.5, Z0 - 0.4, Z0 - 0.2, { top: 3.4, stuff: 'metal' });
    w.solid(X0 - 0.1, X1 + 0.3, Z0 - 0.24, Z0, { top: 3, stuff: 'wall' });
    w.solid(X0 - 0.1, X1 + 0.3, Z1, Z1 + 0.24, { top: 3, stuff: 'wall' });
    w.solid(X1 + 0.02, X1 + 0.3, Z0, Z1, { top: 3, stuff: 'wall' });
    tree(5.5, 1.15);
    tree(35, 1.15);
    for (const x of [5.5, 35]) w.solid(x - 0.14, x + 0.14, 1.0, 1.3, { top: 4, stuff: 'wood' });
    bin(26.5);
    box(28.6);
    vend(33);
    bollards([12, 13.4]);
  }, { pave: false });

  // ---- down there: one closed place, lit by its own lamps
  put('hall', gateZ, () => {
    const cz = (Z0 + Z1) / 2;
    stairs(X0, X1, 0, HALL, Z0, Z1, 20);
    const slope = (x) => (HALL * (x - X0)) / (X1 - X0);
    for (let i = 0; i < 5; i += 1) {
      const a = X0 + (i * (X1 - X0)) / 5, b = X0 + ((i + 1) * (X1 - X0)) / 5;
      const top = 0;
      w.quad([a, slope(a) - 0.4, Z0], [b, slope(b) - 0.4, Z0], [b, top, Z0], [a, top, Z0], m.stTile);
      w.quad([b, slope(b) - 0.4, Z1], [a, slope(a) - 0.4, Z1], [a, top, Z1], [b, top, Z1], m.stTile);
    }
    // the slab one ducks under, on the way down
    w.wallX(X1, Z0, Z1, HALL + 2.55, 0, -1, m.stTile);
    w.sign(X1 - 0.02, HALL + 2.95, cz, 2.2, 0.42, '-x', '타는 곳', { style: 'exitB' });
    for (const [z, s] of [[Z0 + 0.09, 1], [Z1 - 0.09, -1]]) {
      w.tube([X0 - 0.1, 0.9, z], [X1, HALL + 0.9, z], 0.024, m.steel, 7, { step: 1.4 });
      void s;
    }
    // ---- the hall
    const a = X1, b = X1 + 27, z0 = -1.2, z1 = 7.8, T = HALL + 2.75;
    for (let x = a; x < b - 0.1; x += 3) {
      const e = Math.min(b, x + 3);
      w.floor(x, e, z0, 2.6, HALL, m.stFloor);
      w.floor(x, e, 2.6, 2.9, HALL + 0.004, m.tactile);
      w.floor(x, e, 2.9, z1, HALL, m.stFloor);
      w.ceil(x, e, z0, z1, T, m.stCeil);
    }
    for (const [z, d] of [[z0, 1], [z1, -1]]) {
      w.wallZ(z, a, b, HALL, HALL + 1.05, d, m.stTile);
      w.wallZ(z, a, b, HALL + 1.05, HALL + 1.3, d, m.stBand);
      w.wallZ(z, a, b, HALL + 1.3, T, d, m.stTile);
    }
    w.wallX(a, z0, z1, HALL, T, 1, m.stTile, [[Z0, Z1, HALL, HALL + 2.55]]);
    const G0 = 1.6, G1 = 5.0; // the way to the platform
    w.wallX(b, z0, z1, HALL, T, -1, m.stTile, [[G0, G1, HALL, HALL + 2.45]]);
    for (let x = a + 2.2; x < b; x += 4.6) {
      for (const z of [1.1, 5.5]) {
        w.box(x - 0.85, x + 0.85, T - 0.05, T - 0.004, z - 0.14, z + 0.14, m.lampW, { small: true });
        w.panel([x, T - 0.06, z], [0.85, 0, 0], [0, 0, 0.14], [50, 47, 40], { far: 18 });
        w.bulb([x, HALL + 1.5, z], 0.12, [7, 7.4, 8.4], { far: 9 });
      }
    }
    // columns
    for (const x of [a + 6.6, a + 20.4]) for (const z of [0.6, 6.0]) {
      w.cyl(x, z, HALL, T, 0.3, m.stBand, 16, { step: 9, caps: false });
      w.cyl(x, z, HALL, HALL + 0.2, 0.34, m.granite, 16, { step: 9 });
      w.sign(x - 0.31, HALL + 1.7, z, 0.4, 0.3, '-x', '1', { style: 'line1' });
    }
    // the gates: six boxes, five ways
    const GX = a + 12.6;
    for (let k = 0; k < 6; k += 1) {
      const z = 0.15 + k * 1.24;
      w.box(GX - 0.72, GX + 0.72, HALL, HALL + 0.98, z - 0.13, z + 0.13, m.gateBody, { r: 0.05, skip: '-y', d: 8 });
      w.box(GX - 0.7, GX + 0.7, HALL + 0.98, HALL + 1.0, z - 0.1, z + 0.1, m.gateBlue, { small: true, skip: '-y' });
      w.box(GX - 0.62, GX - 0.4, HALL + 1.0, HALL + 1.03, z - 0.09, z + 0.09, m.black, { small: true });
      w.box(GX - 0.735, GX - 0.715, HALL + 0.62, HALL + 0.78, z - 0.07, z + 0.07, k === 3 ? m.goGreen : m.noRed, { small: true });
    }
    w.box(GX - 0.1, GX + 0.1, HALL, HALL + 1.3, z0, 0.02, m.steel, { r: 0.03, skip: '-y' });
    w.box(GX - 0.1, GX + 0.1, HALL, HALL + 1.3, 6.48, z1, m.steel, { r: 0.03, skip: '-y' });
    w.sign(GX - 0.5, T - 0.42, 3.2, 4.6, 0.5, '-x', '타는 곳   서울 방면   집 방면', { style: 'exitB' });
    w.box(GX - 0.48, GX - 0.42, T - 0.7, T - 0.14, 0.8, 5.6, m.stBand, { small: true });
    // ticket machines, lockers, the stall whose smell fills every station
    for (const [x, c] of [[a + 3.2, m.stBand], [a + 4.5, m.stBand], [a + 5.8, m.orange]]) {
      w.box(x - 0.5, x + 0.5, HALL, HALL + 1.85, z0, z0 + 0.6, c, { r: 0.04, skip: '-y-z' });
      w.box(x - 0.36, x + 0.36, HALL + 1.0, HALL + 1.55, z0 + 0.6, z0 + 0.63, m.litC, { small: true });
      w.panel([x, HALL + 1.28, z0 + 0.68], [0.3, 0, 0], [0, 0.25, 0], [5, 6, 7], { far: 4 });
    }
    w.sign(a + 4.5, HALL + 2.12, z0 + 0.02, 3.4, 0.34, '+z', '교통카드 충전', { style: 'exitB' });
    w.at(a + 8.6, HALL, z1 - 0.02, Math.PI, () => {
      w.box(-1.9, 1.9, 0, 1.0, 0.7, 1.35, m.wood, { r: 0.03, skip: '-y' });
      w.box(-1.9, 1.9, 1.0, 1.06, 0.62, 1.42, m.white, { small: true });
      w.box(-2.0, 2.0, 2.05, 2.55, 0, 1.5, m.awnY, { r: 0.05 });
      w.sign(0, 2.3, 1.506, 3.6, 0.42, '+z', '갓 구운 만쥬', { style: 'shopY' });
      for (let i = 0; i < 12; i += 1) for (let j = 0; j < 3; j += 1) w.ball(-1.5 + i * 0.2, 1.1 + (j % 2) * 0.04, 0.8 + j * 0.16, 0.075, 0.05, 0.06, m.g2, 7);
      w.box(1.0, 1.7, 1.06, 1.5, 0.75, 1.25, m.steel, { r: 0.04 });
      w.box(-1.5, 1.5, 2.0, 2.05, 0.85, 0.95, m.lampW, { small: true });
      w.panel([0, 1.98, 0.9], [1.5, 0, 0], [0, 0, 0.06], [88, 66, 38], { far: 7 });
    });
    for (let k = 0; k < 7; k += 1) {
      const x = a + 15.6 + k * 0.62;
      w.box(x - 0.29, x + 0.29, HALL, HALL + 1.9, z1 - 0.55, z1, k % 3 ? m.stBand : m.orange, { r: 0.02, skip: '-y+z' });
      for (const y of [0.65, 1.28]) w.box(x - 0.29, x + 0.29, HALL + y - 0.008, HALL + y + 0.008, z1 - 0.556, z1 - 0.55, m.black, { small: true });
    }
    // adverts in frames
    const ad = (x, z, face, text, style) => {
      w.box(x - 1.15, x + 1.15, HALL + 0.7, HALL + 2.2, Math.min(z, z + (face === '+z' ? 0.08 : -0.08)), Math.max(z, z + (face === '+z' ? 0.08 : -0.08)), m.dark, { small: true });
      w.sign(x, HALL + 1.45, z + (face === '+z' ? 0.086 : -0.086), 2.2, 1.4, face, text, { style });
      w.panel([x, HALL + 1.45, z + (face === '+z' ? 0.16 : -0.16)], face === '+z' ? [1, 0, 0] : [0, 0.6, 0], face === '+z' ? [0, 0.6, 0] : [1, 0, 0], [2.6, 2.5, 2.2], { far: 6 });
    };
    ad(a + 9.4, z0, '+z', '퇴근은\n권리입니다', 'adY');
    ad(a + 16.6, z0, '+z', '무릎이 아프세요?\n저도요', 'adW');
    ad(a + 21.6, z0, '+z', '집 가고 싶다\n전국 상영 중', 'adR');
    // ---- down again
    const c = b + 5.8;
    stairs(b, c, HALL, PLAT, G0, G1, 17);
    for (let i = 0; i < 4; i += 1) {
      const p = b + (i * 5.8) / 4, q = b + ((i + 1) * 5.8) / 4;
      const f = (x) => HALL + ((PLAT - HALL) * (x - b)) / 5.8;
      w.quad([p, f(p) - 0.4, G0], [q, f(q) - 0.4, G0], [q, f(q) + 2.5, G0], [p, f(p) + 2.5, G0], m.stTile);
      w.quad([q, f(q) - 0.4, G1], [p, f(p) - 0.4, G1], [p, f(p) + 2.5, G1], [q, f(q) + 2.5, G1], m.stTile);
      w.quad([p, f(p) + 2.45, G0], [q, f(q) + 2.45, G0], [q, f(q) + 2.45, G1], [p, f(p) + 2.45, G1], m.stCeil);
    }
    for (const z of [G0 + 0.09, G1 - 0.09]) w.tube([b, HALL + 0.9, z], [c, PLAT + 0.9, z], 0.024, m.steel, 7, { step: 1.4 });
    w.box((b + c) / 2 - 0.5, (b + c) / 2 + 0.5, HALL - 1.45 + 2.36, HALL - 1.45 + 2.4, 3.2, 3.4, m.lampW, { small: true });
    w.panel([(b + c) / 2, HALL - 1.45 + 2.3, 3.3], [0.5, 0, 0], [0, 0, 0.1], [92, 84, 68], { far: 11 });
    w.data.hall = { x0: a, x1: b, z0, z1, gx: GX, gy: HALL, ways: [0, 1, 2, 3, 4].map((k) => 0.15 + (k + 0.5) * 1.24), down: [b, c], g0: G0, g1: G1 };
  });
  const HX0 = X1, HX1 = X1 + 27, PX0 = HX1 + 5.8, PX1 = PX0 + 27, CX = PX0 + 5.6;
  put('plat', gateZ, () => {
    const Y = PLAT, z0 = 1.6, z1 = 7.2, T = Y + 2.7;
    for (let x = PX0; x < PX1 - 0.1; x += 3) {
      const e = Math.min(PX1, x + 3);
      w.floor(x, e, z0, 1.95, Y, m.granite);
      w.floor(x, e, 1.95, 2.25, Y + 0.004, m.tactile);
      w.floor(x, e, 2.25, z1, Y, m.stFloor2);
      w.ceil(x, e, z0, z1, T, m.stCeil);
    }
    w.wallZ(z1, PX0, PX1, Y, Y + 1.05, -1, m.stTile);
    w.wallZ(z1, PX0, PX1, Y + 1.05, Y + 1.3, -1, m.stBand);
    w.wallZ(z1, PX0, PX1, Y + 1.3, T, -1, m.stTile);
    w.wallX(PX0, z0, z1, Y, T, 1, m.stTile, [[1.6, 5.0, Y, Y + 2.45]]);
    w.wallX(PX1, z0, z1, Y, T, -1, m.stTile);
    // glass wall along the track, open where the doors of the train will be
    const doors = [[1.95, 3.25], [7.15, 8.45], [12.35, 13.65]].map(([p, q]) => [CX + p - 0.12, CX + q + 0.12]);
    const holes = doors.map(([p, q]) => [p, q, Y, Y + 2.08]);
    const panes = [];
    let x = PX0;
    for (const [p, q] of [...doors, [PX1, PX1]]) {
      const n = Math.max(1, Math.round((p - x) / 1.9));
      for (let i = 0; i < n; i += 1) {
        const s = x + ((p - x) * i) / n, e = x + ((p - x) * (i + 1)) / n;
        if (e - s > 0.5) panes.push([s + 0.1, e - 0.1, Y + 0.7, Y + 1.98]);
      }
      x = q;
    }
    w.wallZ(z0 + 0.14, PX0, PX1, Y, Y + 2.3, 1, m.psd, [...holes, ...panes]);
    w.wallZ(z0 + 0.06, PX0, PX1, Y, Y + 2.3, -1, m.psd, [...holes, ...panes]);
    w.box(PX0, PX1, Y + 2.3, T, z0 + 0.02, z0 + 0.3, m.stBand, { small: false });
    for (const [p, q] of doors) w.sign((p + q) / 2, Y + 2.5, z0 + 0.306, 1.3, 0.26, '+z', '1742-3', { style: 'exitB' });
    w.sign(CX + 5.2, Y + 2.5, z0 + 0.306, 2.6, 0.3, '+z', '열차가 들어오고 있습니다', { style: 'lcd', slot: 'psd' });
    for (let k = 0; k < 6; k += 1) {
      const lx = PX0 + 2.4 + k * 4.5;
      w.box(lx - 0.85, lx + 0.85, T - 0.05, T - 0.004, 4.2, 4.48, m.lampW, { small: true });
      w.panel([lx, T - 0.06, 4.34], [0.85, 0, 0], [0, 0, 0.14], [50, 47.5, 42], { far: 18 });
      w.bulb([lx, Y + 1.4, 5.0], 0.12, [6, 6.4, 7.6], { far: 9 });
    }
    // benches, a machine, name of the station on the wall
    for (const bx of [PX0 + 4.6, PX0 + 17.6]) {
      w.box(bx - 1.1, bx + 1.1, Y + 0.4, Y + 0.47, z1 - 0.6, z1 - 0.14, m.wood, { r: 0.015 });
      for (const s of [-0.9, 0.9]) w.box(bx + s - 0.05, bx + s + 0.05, Y, Y + 0.4, z1 - 0.55, z1 - 0.2, m.iron, { small: true, skip: '-y+y' });
    }
    w.sign(PX0 + 11, Y + 1.95, z1 - 0.02, 3.6, 0.6, '-z', '환승역', { style: 'station', slot: 'station' });
    w.at(PX0 + 22.6, PLAT, 1.2, 0, () => vend(0, z1 - 1.2 - 0.52));
    for (const px of [PX0 + 13.8]) {
      w.box(px - 0.32, px + 0.32, Y, T, 5.3, 5.94, m.stTile, { skip: '-y+y' });
      w.sign(px - 0.33, Y + 1.6, 5.62, 0.5, 0.8, '-x', '내리고\n타세요', { style: 'paperred' });
    }
    // the tunnel behind the glass
    for (let q = PX0 - 2; q < PX1 + 2; q += 6) {
      w.wallZ(-2.6, q, q + 6, Y - 1.2, T, 1, m.tunnel);
      w.floor(q, q + 6, -2.6, z0 + 0.06, Y - 1.2, m.tunnel);
    }
    w.ceil(PX0 - 2, PX1 + 2, -2.6, z0 + 0.1, T, m.tunnel);
    for (let q = PX0 + 2; q < PX1; q += 8) w.panel([q, T - 0.05, -1.4], [0.5, 0, 0], [0, 0, 0.08], [16, 12, 7], { far: 10 });
  });
  {
    // floors as the game sees them: the platform is zero
    const up = (y) => +(y - PLAT).toFixed(3);
    w.data.levels = { street: up(0), hall: up(HALL), plat: 0 };
    w.data.stairs = { x0: X0, x1: X1, z0: Z0, z1: Z1 };
    w.data.plat = { x0: PX0, x1: PX1, z0: 1.6, z1: 7.2, car: CX };
    const Z = gateZ;
    const hall = w.room('hall', HX0, HX1, -1.2, 7.8, up(HALL), up(HALL + 2.75), { z0: Z });
    void hall;
    const GX = HX0 + 12.6;
    for (let k = 0; k < 6; k += 1) w.solid(GX - 0.72, GX + 0.72, Z + 0.02 + k * 1.24, Z + 0.28 + k * 1.24, { top: 1.0, stuff: 'gate', stand: 1.0 });
    w.solid(GX - 0.1, GX + 0.1, Z - 1.2, Z + 0.02, { top: 1.3, stuff: 'metal', stand: false });
    w.solid(GX - 0.1, GX + 0.1, Z + 6.48, Z + 7.8, { top: 1.3, stuff: 'metal', stand: false });
    for (const x of [HX0 + 6.6, HX0 + 20.4]) for (const z of [0.6, 6.0]) w.solid(x - 0.28, x + 0.28, Z + z - 0.28, Z + z + 0.28, { top: 3, stuff: 'wall' });
    w.solid(HX0 + 2.7, HX0 + 6.3, Z - 1.2, Z - 0.6, { top: 1.85, stuff: 'metal' });
    w.solid(HX0 + 6.7, HX0 + 10.5, Z + 6.4, Z + 7.8, { top: 2.5, stuff: 'wood' });
    w.solid(HX0 + 15.3, HX0 + 19.7, Z + 7.25, Z + 7.8, { top: 1.9, stuff: 'metal' });
    w.probe('hall', HX0, HX1, Z - 1.2, Z + 7.8, 2.4, HALL + 1.1);
    w.room('plat', PX0, PX1, 1.6, 7.2, 0, 2.7, { z0: Z });
    w.solid(PX0 + 13.48, PX0 + 14.12, Z + 5.3, Z + 5.94, { top: 3, stuff: 'wall' });
    for (const bx of [PX0 + 4.6, PX0 + 17.6]) w.solid(bx - 1.1, bx + 1.1, Z + 6.6, Z + 7.1, { top: 0.48, stuff: 'wood' });
    w.solid(PX0 + 22.1, PX0 + 23.1, Z + 6.63, Z + 7.2, { top: 1.95, stuff: 'metal' });
    w.probe('plat', PX0, PX1, Z + 1.7, Z + 7.1, 2.4, PLAT + 1.1);
  }

  // ---------------------------------------------------------------- the 1742

  const BUS = { L: 11.4, W: 1.35, O: 1.43, H: 2.3, T: 2.66 };
  const busZ = -210;
  w.data.bus = { ...BUS, z0: busZ, front: [9.6, 10.8], back: [4.6, 6.0], y: [0.95, 1.92], left: [[0.55, 2.2], [2.35, 4.0], [4.15, 5.8], [5.95, 7.6], [7.75, 9.3]], right: [[0.55, 2.4], [2.55, 4.4], [6.2, 7.75], [7.9, 9.4]], bells: [] };
  put('bus', busZ, () => {
    const { W, O, H, T } = BUS;
    const N = BUS.L;
    const B = w.data.bus;
    const [Y0, Y1] = B.y;
    const doors = [B.back, B.front];
    const r = w.room('bus', 0.06, N - 0.06, -W, W, 0, H, { z0: busZ });
    void r;
    for (let x = 0; x < N; x += 1.9) w.floor(x, x + 1.9, -W, W, 0, m.busFloor);
    for (const [a, b] of doors) w.floor(a, b, W - 0.3, O, 0.004, m.stEdge);
    for (const s of [-1, 1]) {
      const wins = s < 0 ? [...B.left, [9.55, 10.95]] : B.right;
      const holes = wins.map(([a, b]) => [a, b, Y0, Y1]);
      const D = s > 0 ? doors.map(([a, b]) => [a, b, 0, 2.08]) : [];
      const c = (y0, y1) => D.map(([a, b]) => [a, b, y0, Math.min(y1, 2.08)]);
      // inside
      w.wallZ(s * W, 0, N, 0, 0.88, -s, m.busLow, c(0, 0.88));
      w.wallZ(s * W, 0, N, 0.88, H, -s, m.busWall, [...holes, ...c(0.88, H)]);
      // outside: green below, white above, a dark band round the windows
      w.wallZ(s * O, 0.02, N - 0.02, 0.04, 0.86, s, m.busG, c(0.04, 0.86));
      w.wallZ(s * O, 0.02, N - 0.02, 0.86, 2.0, s, m.band, [...holes, ...c(0.86, 2.0)]);
      w.wallZ(s * O, 0.02, N - 0.02, 2.0, 2.45, s, m.busW, c(2.0, 2.45));
      w.box(0.4, N - 0.4, 0.5, 0.56, s > 0 ? O : -O - 0.012, s > 0 ? O + 0.012 : -O, m.busW, { small: true, skip: s > 0 ? '-z' : '+z' });
      for (const [a, b] of wins) for (const [x0, x1, y0, y1] of [[a - 0.05, b + 0.05, Y0 - 0.05, Y0], [a - 0.05, b + 0.05, Y1, Y1 + 0.05], [a - 0.05, a, Y0, Y1], [b, b + 0.05, Y0, Y1]]) w.box(x0, x1, y0, y1, s > 0 ? W - 0.012 : -O - 0.006, s > 0 ? O + 0.006 : -W + 0.012, m.frame, { small: true });
      for (const [a, b] of D) {
        for (const e of [a, b]) w.box(e - 0.03, e + 0.03, 0, 2.1, W - 0.012, O + 0.01, m.frame, { small: true });
        w.box(a, b, 2.08, 2.13, W - 0.012, O + 0.01, m.frame, { small: true });
      }
      // hollow above the windows for adverts
      if (s < 0) for (const [x, t, st] of [[2.6, '월요병 상담\n평일만 가능', 'adW'], [5.4, '집에 가고 싶은\n사람 구합니다', 'adY'], [8.2, '벨은 미리미리', 'adR']]) w.sign(x, 2.12, -W + 0.012, 1.5, 0.3, '+z', t.replace('\n', '  '), { style: st });
      for (const x of [2.55, 8.45]) {
        w.tube([x, 0.27, s * (O - 0.22)], [x, 0.27, s * (O + 0.03)], 0.42, m.tyre, 16, { step: 9 });
        w.tube([x, 0.27, s * (O + 0.03)], [x, 0.27, s * (O + 0.05)], 0.24, m.steel, 12, { step: 9 });
      }
    }
    // roof
    w.box(0, N, 2.42, T, -O, O, m.busW, { r: 0.13, skip: '-y' });
    w.box(3.2, 6.6, T, T + 0.22, -0.8, 0.8, m.busW, { r: 0.08, skip: '-y' });
    w.box(0.02, N - 0.02, 0.0, 0.06, -O + 0.02, O - 0.02, m.dark, { small: false, skip: '+y' });
    // front
    w.wallX(N - 0.06, -W, W, 0, H, -1, m.busLow, [[-1.26, 1.26, 0.8, 2.02]]);
    w.wallX(N, -O, O, 0.04, 0.8, 1, m.busG);
    w.wallX(N, -O, O, 0.8, 2.02, 1, m.band, [[-1.26, 1.26, 0.8, 2.02]]);
    w.wallX(N, -O, O, 2.02, 2.45, 1, m.band);
    w.sign(N + 0.012, 2.24, 0, 2.3, 0.36, '+x', '1742  지하철역', { style: 'led' });
    for (const s of [-1, 1]) {
      w.box(N - 0.02, N + 0.05, 0.3, 0.52, s * 1.05 - 0.24, s * 1.05 + 0.24, m.beam, { r: 0.03 });
      w.box(N - 0.02, N + 0.04, 0.56, 0.62, s * 1.05 - 0.24, s * 1.05 + 0.24, m.orange, { small: true });
      w.glow(N + 0.1, 0.42, s * 1.05, 1.9, '#fff0cc', 0.6);
      w.tube([N - 0.15, 2.0, s * (O + 0.02)], [N + 0.25, 1.8, s * (O + 0.3)], 0.022, m.dark, 5, { step: 9 });
      w.box(N + 0.18, N + 0.28, 1.4, 1.82, s * (O + 0.3) - 0.11, s * (O + 0.3) + 0.11, m.dark, { r: 0.03 });
      w.box(-0.04, 0.02, 0.62, 0.92, s * 1.18 - 0.1, s * 1.18 + 0.1, m.tail, { small: true });
      w.glow(-0.08, 0.76, s * 1.18, 0.9, '#ff5a40', 0.5);
    }
    w.sign(N + 0.012, 0.6, 0, 0.9, 0.24, '+x', '1742', { style: 'plate' });
    // back
    w.wallX(0.06, -W, W, 0, H, 1, m.busWall, [[-1.0, 1.0, 1.08, 1.9]]);
    w.wallX(0, -O, O, 0.04, 0.9, -1, m.busG);
    w.wallX(0, -O, O, 0.9, 2.45, -1, m.busW, [[-1.0, 1.0, 1.08, 1.9]]);
    for (const [y0, y1, a, b] of [[1.03, 1.08, -1.05, 1.05], [1.9, 1.95, -1.05, 1.05], [1.08, 1.9, -1.05, -1.0], [1.08, 1.9, 1.0, 1.05]]) w.box(-0.01, 0.07, y0, y1, a, b, m.frame, { small: true });
    w.sign(-0.012, 2.18, 0, 0.9, 0.34, '-x', '1742', { style: 'led' });
    w.sign(-0.012, 0.62, 0, 1.7, 0.24, '-x', '뒤에서 밀지 마세요', { style: 'plate' });
    // ceiling with its two strips
    for (const [a, b] of [[-W, -0.68], [-0.5, 0.5], [0.68, W]]) w.ceil(0, N, a, b, H, m.busCeil);
    for (const [a, b] of [[-0.68, -0.5], [0.5, 0.68]]) {
      w.ceil(0.4, N - 0.5, a, b, H + 0.004, m.lampW);
      w.ceil(0, 0.4, a, b, H, m.busCeil);
      w.ceil(N - 0.5, N, a, b, H, m.busCeil);
      w.panel([N / 2, H - 0.004, (a + b) / 2], [0, 0, (b - a) / 2], [-(N / 2 - 0.5), 0, 0], [9.4, 8.6, 7.0], { far: 40 });
    }
    for (const x of [2.2, 5.7, 9.2]) w.bulb([x, 1.25, 0], 0.11, [13, 12, 10.4], { far: 7 });
    // seats
    const seat = (x, z, o = {}) => {
      const a = z - 0.225, b = z + 0.225;
      const [c1, c2] = o.pink ? [m.seatP, m.seatP] : [m.seatB, m.seatB2];
      w.box(x - 0.2, x + 0.27, 0.34, 0.45, a, b, c1, { r: 0.035 });
      w.box(x - 0.27, x - 0.17, 0.42, 1.02, a, b, c2, { r: 0.035 });
      w.box(x - 0.12, x + 0.12, 0, 0.34, z - 0.12, z + 0.12, m.busLow, { small: true, skip: '-y+y' });
      if (o.bar !== false) {
        w.tube([x - 0.22, 1.02, a + 0.04], [x - 0.22, 1.1, a + 0.04], 0.016, m.bar, 5, { step: 9 });
        w.tube([x - 0.22, 1.02, b - 0.04], [x - 0.22, 1.1, b - 0.04], 0.016, m.bar, 5, { step: 9 });
        w.tube([x - 0.22, 1.1, a + 0.04], [x - 0.22, 1.1, b - 0.04], 0.018, m.bar, 6, { step: 9 });
      }
      w.seat(x, 0.45, z, Math.PI / 2, { ...(o.pink ? { pink: true } : {}) });
    };
    for (let k = 0; k < 5; k += 1) seat(0.52, -1.04 + k * 0.52, { bar: false });
    w.solid(0, 0.82, -W, W, { stuff: 'seat', top: 1.0 });
    const left = [1.75, 2.62, 3.49, 7.35, 8.22];
    const right = [1.75, 2.62, 3.49, 7.0, 7.87, 8.74];
    for (const x of left) seat(x, -W + 0.26, { pink: x > 7 });
    for (const x of right) seat(x, W - 0.26);
    for (const [z, list] of [[-1, left], [1, right]]) for (const x of list) w.solid(x - 0.3, x + 0.27, z < 0 ? -W : W - 0.5, z < 0 ? -W + 0.5 : W, { stuff: 'seat', top: 1.0 });
    // where a wheelchair or a pram stands
    w.box(4.3, 6.6, 0.8, 0.98, -W, -W + 0.09, m.seatB, { r: 0.035, skip: '-z' });
    w.tube([4.25, 1.06, -W + 0.1], [6.65, 1.06, -W + 0.1], 0.018, m.bar, 6);
    // poles with their red buttons, bars and rings overhead
    for (const [x, z] of [[1.2, -0.8], [1.2, 0.8], [3.05, -0.8], [4.5, 0.86], [6.1, 0.86], [6.72, -0.8], [7.44, 0.8], [9.35, 0.8], [8.9, -0.8]]) {
      w.cyl(x, z, 0, H, 0.02, m.bar, 8, { step: 0.8, caps: false });
      w.box(x - 0.035, x + 0.035, 1.3, 1.4, z - 0.035, z + 0.035, m.bell, { r: 0.012 });
      B.bells.push([x, 1.35, z]);
    }
    for (const s of [-1, 1]) {
      const z = s * 0.72;
      w.tube([1.2, 2.02, z], [9.3, 2.02, z], 0.019, m.bar, 8);
      for (let x = 1.55; x < 9.2; x += 0.66) {
        w.box(x - 0.011, x + 0.011, 1.88, 2.02, z - 0.015, z + 0.015, m.strap, { small: true });
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2, b = ((i + 1) / 7) * Math.PI * 2;
          w.tube([x + Math.cos(a) * 0.066, 1.81 + Math.sin(a) * 0.066, z], [x + Math.cos(b) * 0.066, 1.81 + Math.sin(b) * 0.066, z], 0.012, m.ring, 5, { caps: false, step: 9 });
        }
      }
      w.rail(1.3, s * 0.72, 9.2, s * 0.72, 1.79);
    }
    // the driver's place
    w.box(9.42, 9.5, 0, 1.25, -W, -0.32, m.busLow, { r: 0.02, skip: '-y' });
    w.box(9.5, 10.75, 0, 0.92, -0.38, -0.3, m.busLow, { r: 0.02, skip: '-y' });
    w.box(9.44, 9.48, 1.25, 1.95, -W, -0.32, m.blueg, { small: true });
    w.box(10.75, N - 0.06, 0, 0.98, -W, 0.12, m.dark, { r: 0.06, skip: '-y+x' });
    w.box(10.78, 10.98, 0.98, 1.14, -1.1, -0.5, m.black, { r: 0.04 });
    w.at(10.62, 1.02, -0.82, 0, () => {
      for (let i = 0; i < 14; i += 1) {
        const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2;
        const p = (q) => [Math.sin(q) * 0.24 * 0.55, Math.sin(q) * 0.24 * 0.6, Math.cos(q) * 0.24];
        w.tube(p(a), p(b), 0.019, m.black, 6, { step: 9, caps: false });
      }
      w.tube([0, 0, 0], [0.16, -0.2, 0], 0.03, m.black, 6);
    });
    w.box(9.86, 10.32, 0.3, 0.46, -1.06, -0.58, m.black, { r: 0.05 });
    w.box(9.76, 9.88, 0.44, 1.2, -1.06, -0.58, m.black, { r: 0.05 });
    w.solid(9.42, 10.8, -W, -0.3, { stuff: 'metal', top: 1.95 });
    w.solid(10.75, N - 0.06, -W, 0.12, { stuff: 'metal', top: 1.1 });
    // card reader by each door
    for (const [x, z] of [[10.95, 0.62], [6.12, 1.12]]) {
      w.cyl(x, z, 0, 1.0, 0.025, m.steel, 7);
      w.box(x - 0.1, x + 0.1, 0.98, 1.26, z - 0.06, z + 0.06, m.navy, { r: 0.03 });
      w.box(x - 0.07, x + 0.07, 1.04, 1.2, z - 0.066, z - 0.06, m.goGreen, { small: true });
    }
    // what the driver has over the windscreen
    w.box(N - 0.3, N - 0.06, 2.04, H, -0.95, 0.95, m.dark, { small: false });
    w.sign(N - 0.306, 2.17, 0, 1.8, 0.2, '-x', '이번 정류장', { style: 'led', slot: 'led' });
    w.box(N - 0.5, N - 0.4, 1.86, 2.02, -0.3, 0.3, m.steel, { r: 0.03 });
    w.probe('bus', 0.4, N - 0.5, busZ - 0.7, busZ + 0.7, 1.0, 1.15);
  });
  // half a door, hung on the outside of the opening; the game slides it
  w.in('busdoor', () => w.at(0, 0, busZ - 20, 0, () => {
    for (const [z, d] of [[0, -1], [0.05, 1]]) w.wallZ(z, 0, 0.6, 0.02, 2.06, d, m.busG, [[0.09, 0.51, 0.34, 1.92]]);
    for (const [x0, x1, y0, y1] of [[0.07, 0.53, 0.3, 0.34], [0.07, 0.53, 1.92, 1.96], [0.07, 0.1, 0.34, 1.92], [0.5, 0.53, 0.34, 1.92]]) w.box(x0, x1, y0, y1, -0.012, 0.062, m.band, { small: true });
    w.box(0.575, 0.6, 0.02, 2.06, -0.006, 0.056, m.black, { small: true });
    w.box(0.1, 0.14, 0.7, 1.4, -0.05, -0.01, m.bar, { small: true });
    w.bulb([0.3, 2.4, -1.2], 0.1, [80, 74, 60]);
    w.bulb([0.3, 3.4, 2.6], 0.16, [110, 80, 46]);
  }));
  w.data.at.busdoor = [0, busZ - 20];
  // what the bus stands on while its own light is worked out
  w.in('_ground', () => w.floor(-4, 16, busZ - 6, busZ + 6, -DROP, m.asphalt, { d: 1 }));
  for (const x of [1, 10]) for (const s of [-1, 1]) w.bulb([x, 5.4, busZ + s * 4.2], 0.2, [260, 184, 104], { far: 16 });

  // ---------------------------------------------------------------- one carriage of line 1

  const CAR = { L: 15.6, W: 1.6, H: 2.4 };
  const carZ = -300;
  w.data.car = { ...CAR, z0: carZ, doors: [[1.95, 3.25], [7.15, 8.45], [12.35, 13.65]], wins: [[0.35, 1.65], [3.65, 6.75], [8.85, 11.95], [13.95, 15.25]] };
  put('car1', carZ, () => {
    const { W, H } = CAR;
    const N = CAR.L;
    const { doors, wins } = w.data.car;
    w.room('car1', 0, N, -W, W, 0, H, { z0: carZ });
    let x = 0;
    for (const [a, b] of doors) {
      w.floor(x, a, -W, W, 0, m.c1Floor);
      w.floor(a, b, -W + 0.24, W - 0.24, 0, m.c1Door);
      for (const s of [-1, 1]) w.floor(a, b, Math.min(s * W, s * (W - 0.24)), Math.max(s * W, s * (W - 0.24)), 0, m.stEdge);
      x = b;
    }
    w.floor(x, N, -W, W, 0, m.c1Floor);
    for (const s of [-1, 1]) {
      const holes = wins.map(([a, b]) => [a, b, 0.98, 1.84]);
      w.wallZ(s * W, 0, N, 0, 0.84, -s, m.c1Low, doors.map(([a, b]) => [a, b, 0, 0.84]));
      w.wallZ(s * W, 0, N, 0.84, 0.94, -s, m.stBand, doors.map(([a, b]) => [a, b, 0.84, 0.94]));
      w.wallZ(s * W, 0, N, 0.94, 2.04, -s, m.c1Wall, [...holes, ...doors.map(([a, b]) => [a, b, 0.94, 2.04])]);
      for (const [a, b] of wins) {
        const z = s * (W - 0.014);
        for (const [x0, x1, y0, y1] of [[a - 0.06, b + 0.06, 0.92, 0.98], [a - 0.06, b + 0.06, 1.84, 1.9], [a - 0.06, a, 0.98, 1.84], [b, b + 0.06, 0.98, 1.84], [(a + b) / 2 - 0.02, (a + b) / 2 + 0.02, 0.98, 1.84]]) w.box(x0, x1, y0, y1, Math.min(z, s * W), Math.max(z, s * W) + 0.0001, m.steel, { small: true });
      }
      for (const [a, b] of doors) {
        // the far side stays shut; the platform side has leaves of its own
        if (s < 0) {
          const z = s * (W + 0.05), mid = (a + b) / 2;
          for (const [p, q] of [[a, mid - 0.008], [mid + 0.008, b]]) w.wallZ(z, p, q, 0, 2.04, -s, m.psd, [[p + 0.14, q - 0.1, 0.95, 1.72]]);
          w.box(mid - 0.012, mid + 0.012, 0, 2.04, z - 0.012, z + 0.012, m.black, { small: true });
        }
        for (const e of [a, b]) w.wallX(e, Math.min(s * (W + 0.06), s * W), Math.max(s * (W + 0.06), s * W), 0, 2.04, e === a ? 1 : -1, m.steel);
        w.box(a - 0.1, b + 0.1, 2.02, 2.29, s > 0 ? W - 0.22 : -W, s > 0 ? W : -W + 0.22, m.c1Wall, { r: 0.02, skip: s > 0 ? '+z' : '-z' });
        w.sign((a + b) / 2, 2.15, s * (W - 0.226), 1.15, 0.2, s > 0 ? '-z' : '+z', '1호선   이번 역은', { style: 'lcd', slot: 'car' });
      }
      const y0 = 2.04, y1 = H, za = s * W, zb = s * (W - 0.34);
      if (s > 0) w.quad([N, y0, za], [0, y0, za], [0, y1, zb], [N, y1, zb], m.c1Wall);
      else w.quad([0, y0, za], [N, y0, za], [N, y1, zb], [0, y1, zb], m.c1Wall);
      // adverts hang over the windows
      for (const [ax, t, st] of [[5.2, s < 0 ? '직장인 대출\n전화 주세요' : '떼인 월급\n받아 드립니다', s < 0 ? 'adY' : 'adR'], [10.4, s < 0 ? '영어 회화\n올해는 꼭' : '무릎 관절\n지하철역 앞', s < 0 ? 'adW' : 'adG']]) {
        w.sign(ax, 2.19, s * (W - 0.165), 1.5, 0.3, s > 0 ? '-z' : '+z', t.replace('\n', '  '), { style: st, pitch: 0.75 });
      }
    }
    const zi = W - 0.34;
    for (const [a, b] of [[-zi, -0.86], [-0.62, 0.62], [0.86, zi]]) w.ceil(0, N, a, b, H, m.c1Wall);
    for (const [a, b] of [[-0.86, -0.62], [0.62, 0.86]]) {
      w.ceil(0.3, N - 0.3, a, b, H + 0.004, m.lampW);
      w.ceil(0, 0.3, a, b, H, m.c1Wall);
      w.ceil(N - 0.3, N, a, b, H, m.c1Wall);
      w.panel([N / 2, H - 0.004, (a + b) / 2], [0, 0, (b - a) / 2], [-(N / 2 - 0.3), 0, 0], [8.8, 8.0, 6.6], { far: 60 });
    }
    for (const x of [2.6, 7.8, 13]) w.bulb([x, 1.25, 0], 0.11, [14, 13, 11], { far: 8 });
    // the old fans of line 1
    for (const fx of [3.9, 7.8, 11.7]) {
      w.cyl(fx, 0, H - 0.09, H, 0.3, m.fan, 16);
      for (let i = 0; i < 4; i += 1) w.at(fx, H - 0.1, 0, (i / 4) * Math.PI * 2 + 0.4, () => w.box(0.05, 0.27, -0.02, 0, -0.055, 0.055, m.steel, { small: true }));
      w.ball(fx, H - 0.12, 0, 0.055, 0.04, 0.055, m.dark, 8);
    }
    for (const s of [-1, 1]) {
      const z = s * 0.98;
      w.tube([0.9, 2.04, z], [N - 0.9, 2.04, z], 0.018, m.steel, 8);
      for (let q = 1.15; q < N - 1.0; q += 0.62) {
        w.box(q - 0.012, q + 0.012, 1.86, 2.04, z - 0.016, z + 0.016, m.strap, { small: true });
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2, b = ((i + 1) / 7) * Math.PI * 2;
          w.tube([q + Math.cos(a) * 0.064, 1.795 + Math.sin(a) * 0.064, z], [q + Math.cos(b) * 0.064, 1.795 + Math.sin(b) * 0.064, z], 0.011, m.ring, 5, { caps: false, step: 9 });
        }
      }
      w.rail(0.95, z, N - 0.95, z, 1.78);
      for (const [a, b, kind] of [[0.25, 1.75, 'end'], [3.45, 6.95, 'mid'], [8.65, 12.15, 'mid'], [13.85, 15.35, 'end']]) {
        const n = Math.round((b - a) / 0.5);
        const [c1, c2] = kind === 'end' ? [m.c1Red, m.c1Red2] : [m.c1Seat, m.c1Seat2];
        const zb = (d0, d1) => [Math.min(s * (W - d0), s * (W - d1)), Math.max(s * (W - d0), s * (W - d1))];
        w.box(a, b, 0.14, 0.36, ...zb(0, 0.42), m.c1Low, { r: 0.02, skip: s > 0 ? '+z' : '-z' });
        for (let i = 0; i < n; i += 1) {
          const p = a + i * 0.5 + 0.01, q = a + (i + 1) * 0.5 - 0.01;
          w.box(p, q, 0.36, 0.455, ...zb(0.05, 0.52), i % 2 ? c1 : c2, { r: 0.035, skip: '-y', d: 12 });
          w.box(p, q, 0.46, 0.9, ...zb(0, 0.085), i % 2 ? c1 : c2, { r: 0.03, skip: s > 0 ? '+z' : '-z', d: 10 });
          w.seat(a + (i + 0.5) * 0.5, 0.45, s * (W - 0.28), s > 0 ? Math.PI : 0, kind === 'end' ? { pink: true } : {});
        }
        for (const q of [a - 0.03, b + 0.03]) {
          if (q < 0.3 || q > N - 0.3) continue;
          w.box(q - 0.014, q + 0.014, 0.3, 1.1, ...zb(0, 0.5), m.c1Wall, { r: 0.012 });
          w.tube([q, 0, s * (W - 0.53)], [q, H, s * (W - 0.53)], 0.017, m.steel, 8);
        }
        w.solid(a, b, ...zb(0, 0.52), { stuff: 'seat', top: 0.92 });
      }
    }
    // both ends shut
    for (const e of [0, N]) {
      const dir = e === 0 ? 1 : -1;
      w.wallX(e, -W, W, 0, H, dir, m.c1Wall);
      w.box(e === 0 ? 0 : N - 0.05, e === 0 ? 0.05 : N, 0, 2.02, -0.56, 0.56, m.psd, { r: 0.02, skip: e === 0 ? '-x' : '+x' });
      w.box(e === 0 ? 0.05 : N - 0.056, e === 0 ? 0.056 : N - 0.05, 0.95, 1.75, -0.36, 0.36, m.glass, { small: true });
      const q = e === 0 ? 0.1 : N - 0.1;
      w.cyl(q, 0.86 * dir, 0.32, 0.72, 0.062, m.red, 12);
      w.sign(e === 0 ? 0.06 : N - 0.06, 1.95, 0, 0.7, 0.18, e === 0 ? '+x' : '-x', '1742-3', { style: 'exitB' });
      w.box(e === 0 ? 0 : N - 0.07, e === 0 ? 0.07 : N, 1.18, 1.5, -0.96 * dir - 0.11, -0.96 * dir + 0.11, m.red, { r: 0.015 });
    }
    w.probe('car1', 0.4, N - 0.4, carZ - 1.2, carZ + 1.2, 1.2, 1.2);
  });
  w.in('cardoor', () => w.at(0, 0, carZ - 20, 0, () => {
    w.wallZ(0, 0, 0.64, 0, 2.04, -1, m.psd, [[0.12, 0.52, 0.95, 1.72]]);
    w.wallZ(0.03, 0, 0.64, 0, 2.04, 1, m.psd, [[0.12, 0.52, 0.95, 1.72]]);
    w.box(0.1, 0.54, 0.91, 0.95, -0.012, 0.042, m.frame, { small: true });
    w.box(0.1, 0.54, 1.72, 1.76, -0.012, 0.042, m.frame, { small: true });
    w.box(0.62, 0.645, 0, 2.04, -0.004, 0.034, m.black, { small: true });
    w.panel([0.3, 2.3, -1.5], [0.8, 0, 0], [0, 0.5, 0.5], [3, 2.8, 2.4]);
    w.panel([0.3, 2.3, 1.8], [-0.8, 0, 0], [0, 0.5, -0.5], [3, 2.8, 2.4]);
  }));
  w.data.at.cardoor = [0, carZ - 20];
  // the train from outside, as it slides in behind the glass
  w.in('carout', () => w.at(0, 0, carZ - 40, 0, () => {
    const O = 1.68, N = CAR.L;
    const { doors, wins } = w.data.car;
    for (const k of [-1, 0, 1]) {
      const X = k * 16.6;
      const holes = k === 0 ? [...wins.map(([a, b]) => [X + a, X + b, 0.98, 1.84]), ...doors.map(([a, b]) => [X + a, X + b, 0, 2.04])] : [];
      w.wallZ(O, X, X + N, -0.6, 0.6, 1, m.c1Wall, holes.map(([a, b, c, d]) => [a, b, Math.max(-0.6, c), Math.min(0.6, d)]).filter(([, , c, d]) => d > c));
      w.wallZ(O, X, X + N, 0.6, 0.86, 1, m.stBand, holes.map(([a, b, c, d]) => [a, b, Math.max(0.6, c), Math.min(0.86, d)]).filter(([, , c, d]) => d > c));
      w.wallZ(O, X, X + N, 0.86, 2.5, 1, m.c1Wall, holes.map(([a, b, c, d]) => [a, b, Math.max(0.86, c), Math.min(2.5, d)]).filter(([, , c, d]) => d > c));
      if (k !== 0) for (const [a, b] of [...wins, ...doors.map(([p, q]) => [p + 0.14, q - 0.14])]) w.box(X + a, X + b, 0.98, 1.84, O, O + 0.01, m.litCar, { small: true, skip: '-z' });
    }
    w.panel([CAR.L / 2, 2.6, 3.4], [-20, 0, 0], [0, 0.5, -0.5], [1.4, 1.35, 1.2]);
  }));
  w.data.at.carout = [0, carZ - 40];

  // ---------------------------------------------------------------- loose things, each in soft light of its own

  let px = 0;
  const thing = (id, body) => {
    const X = px, Z = -420;
    px += 12;
    w.data.at[id] = [X, Z];
    w.in(id, () => w.at(X, 0, Z, 0, () => {
      body();
      w.bulb([-1.2, 5.4, 1.6], 0.24, [330, 236, 140], { far: 12 });
      w.bulb([2.4, 4.2, -2.6], 0.2, [120, 110, 120], { far: 12 });
    }));
    w.in('_ground', () => w.at(X, 0, Z, 0, () => w.floor(-5, 5, -4, 4, -0.005, m.asphalt, { d: 1 })));
  };
  /** Car along x, nose to +x, wheels on y 0. */
  const car = (paint, o = {}) => {
    const L2 = o.L ?? 2.15, W2 = 0.88, T = o.top ?? 1.46;
    w.box(-L2, L2, 0.28, 0.84, -W2, W2, paint, { r: 0.14 });
    const a = -L2 + (o.back ?? 0.4), b = L2 - (o.hood ?? 1.15);
    const xa = a + (o.van ? 0.08 : 0.5), xb = b - 0.6, z0 = W2 - 0.05, z1 = W2 - 0.2;
    w.flat([[a, 0.82, z0], [b, 0.82, z0], [xb, T, z1], [xa, T, z1]], m.glass);
    w.flat([[b, 0.82, -z0], [a, 0.82, -z0], [xa, T, -z1], [xb, T, -z1]], m.glass);
    w.flat([[b, 0.82, z0], [b, 0.82, -z0], [xb, T, -z1], [xb, T, z1]], m.glass);
    w.flat([[a, 0.82, -z0], [a, 0.82, z0], [xa, T, z1], [xa, T, -z1]], m.glass);
    w.box(xa - 0.02, xb + 0.02, T - 0.02, T + 0.05, -z1 - 0.01, z1 + 0.01, paint, { r: 0.02 });
    for (const s of [1, -1]) for (const [p, q] of [[(a + b) / 2, (xa + xb) / 2], [a + 0.03, xa + 0.03], [b - 0.03, xb - 0.03]]) {
      const e = 0.05;
      w.flat(s > 0 ? [[p - e, 0.82, z0 + 0.004], [p + e, 0.82, z0 + 0.004], [q + e, T, z1 + 0.004], [q - e, T, z1 + 0.004]] : [[p + e, 0.82, -z0 - 0.004], [p - e, 0.82, -z0 - 0.004], [q - e, T, -z1 - 0.004], [q + e, T, -z1 - 0.004]], paint);
    }
    for (const x of [-L2 + 0.74, L2 - 0.78]) for (const s of [-1, 1]) {
      w.tube([x, 0.33, s * (W2 - 0.16)], [x, 0.33, s * (W2 + 0.03)], 0.33, m.tyre, 14, { step: 9 });
      w.tube([x, 0.33, s * (W2 + 0.03)], [x, 0.33, s * (W2 + 0.045)], 0.19, m.steel, 10, { step: 9 });
    }
    for (const s of [-1, 1]) {
      w.box(L2 - 0.03, L2 + 0.04, 0.54, 0.7, s * 0.6 - 0.18, s * 0.6 + 0.18, m.beam, { r: 0.02 });
      w.glow(L2 + 0.1, 0.62, s * 0.6, 2.0, '#fff0cc', 0.62);
      w.box(-L2 - 0.04, -L2 + 0.03, 0.56, 0.7, s * 0.62 - 0.16, s * 0.62 + 0.16, m.tail, { r: 0.02 });
      w.glow(-L2 - 0.08, 0.63, s * 0.62, 1.1, '#ff4a36', 0.55);
    }
    w.box(-L2 - 0.02, L2 + 0.02, 0.26, 0.4, -W2 - 0.012, W2 + 0.012, m.dark, { r: 0.04 });
  };
  thing('carA', () => car(m.navy));
  thing('carB', () => car(m.white, { L: 2.25, top: 1.68, back: 0.12, hood: 1.0, van: true }));
  thing('carC', () => car(m.wine));
  thing('taxi', () => {
    car(m.silver);
    w.box(-0.32, 0.12, 1.5, 1.66, -0.22, 0.22, m.lit, { r: 0.03 });
    for (const s of [-1, 1]) w.sign(-0.1 + s * 0.226, 1.58, 0, 0.4, 0.13, s > 0 ? '+x' : '-x', '예약', { style: 'led' });
  });
  thing('truck', () => {
    w.box(1.3, 2.7, 0.35, 1.1, -0.9, 0.9, m.white, { r: 0.1 });
    w.box(1.35, 2.55, 1.1, 1.95, -0.84, 0.84, m.white, { r: 0.14 });
    w.flat([[2.56, 1.16, 0.72], [2.56, 1.16, -0.72], [2.56, 1.8, -0.68], [2.56, 1.8, 0.68]], m.glass);
    for (const s of [-1, 1]) w.flat(s > 0 ? [[1.55, 1.18, 0.845], [2.3, 1.18, 0.845], [2.3, 1.76, 0.845], [1.55, 1.76, 0.845]] : [[2.3, 1.18, -0.845], [1.55, 1.18, -0.845], [1.55, 1.76, -0.845], [2.3, 1.76, -0.845]], m.glass);
    w.box(-2.6, 1.22, 0.6, 2.5, -0.95, 0.95, m.g4, { r: 0.05 });
    for (const s of [-1, 1]) w.sign(-0.7, 1.6, s * 0.956, 2.8, 0.8, s > 0 ? '+z' : '-z', '문 앞에 두고 갑니다', { style: 'safe' });
    for (const x of [-1.6, 1.95]) for (const s of [-1, 1]) w.tube([x, 0.36, s * 0.68], [x, 0.36, s * 0.92], 0.36, m.tyre, 14, { step: 9 });
    for (const s of [-1, 1]) {
      w.box(2.66, 2.73, 0.56, 0.74, s * 0.64 - 0.16, s * 0.64 + 0.16, m.beam, { small: true });
      w.glow(2.8, 0.65, s * 0.64, 2.0, '#fff0cc', 0.62);
      w.box(-2.64, -2.58, 0.66, 0.8, s * 0.7 - 0.14, s * 0.7 + 0.14, m.tail, { small: true });
      w.glow(-2.7, 0.72, s * 0.7, 1.0, '#ff4a36', 0.5);
    }
  });
  /** A kick scooter anybody may rent, on its stand: leans a little, nose to +x. */
  thing('kickb', () => w.at(0, 0, 0, 0, () => {
    w.box(-0.42, 0.36, 0.1, 0.16, -0.085, 0.085, m.dark, { r: 0.02 });
    w.box(-0.38, 0.3, 0.16, 0.168, -0.065, 0.065, m.green, { small: true, skip: '-y' });
    for (const x of [-0.5, 0.5]) w.tube([x, 0.115, -0.03], [x, 0.115, 0.03], 0.115, m.tyre, 14, { step: 9 });
    w.box(-0.58, -0.42, 0.18, 0.24, -0.05, 0.05, m.green, { small: true });
    w.tube([0.46, 0.14, 0], [0.34, 1.08, 0], 0.028, m.green, 8);
    w.tube([0.34, 1.08, -0.24], [0.34, 1.08, 0.24], 0.018, m.black, 7);
    for (const s of [-1, 1]) w.tube([0.34, 1.08, s * 0.15], [0.34, 1.08, s * 0.25], 0.027, m.dark, 7);
    w.box(0.3, 0.4, 0.98, 1.12, -0.04, 0.04, m.black, { small: true });
    w.box(0.4, 0.42, 0.84, 0.9, -0.03, 0.03, m.beam, { small: true });
  }));
  // people across the road: a coat, a head, a stride
  const walker = (id, coat, hair, o = {}) => thing(id, () => {
    for (const s of [-1, 1]) {
      w.tube([s * 0.13, 0.06, s * 0.09], [0, 0.56, s * 0.08], 0.075, m.pants, 7);
      w.box(s * 0.13 - 0.08, s * 0.13 + 0.14, 0, 0.09, s * 0.09 - 0.06, s * 0.09 + 0.06, m.black, { small: true });
      w.tube([-s * 0.12, 0.62, s * 0.25], [0, 1.02, s * 0.2], 0.06, coat, 7);
    }
    w.ball(0, 0.82, 0, 0.21, 0.36, 0.25, coat, 12);
    w.ball(0, 1.36, 0, 0.23, 0.23, 0.22, m.skin, 12);
    w.ball(-0.04, 1.43, 0, 0.235, 0.21, 0.235, hair, 12);
    if (o.bag) w.box(-0.36, -0.16, 0.66, 1.04, -0.16, 0.16, o.bag, { r: 0.05 });
    if (o.scarf) w.cyl(0, 0, 1.08, 1.18, 0.17, o.scarf, 10);
  });
  walker('walkA', m.coatA, m.hairD, { bag: m.g1 });
  walker('walkB', m.coatB, m.hairB, { scarf: m.g5 });
  walker('walkC', m.coatC, m.hairD, { scarf: m.g1 });
  walker('walkD', m.coatD, m.hairB, { bag: m.dark });
  // the flap of a gate, the leaf of the glass wall on the platform
  thing('flap', () => {
    w.box(-0.03, 0.03, 0.45, 0.92, 0, 0.5, m.red, { r: 0.025 });
    w.box(-0.034, 0.034, 0.6, 0.74, 0.12, 0.38, m.white, { small: true });
  });
  thing('psdoor', () => {
    w.wallZ(0, 0, 0.77, 0, 2.08, 1, m.psd, [[0.1, 0.67, 0.4, 1.95]]);
    w.wallZ(-0.04, 0, 0.77, 0, 2.08, -1, m.psd, [[0.1, 0.67, 0.4, 1.95]]);
    w.box(0.74, 0.775, 0, 2.08, -0.046, 0.006, m.yellow, { small: true });
  });
  void smooth;
  return w;
}
