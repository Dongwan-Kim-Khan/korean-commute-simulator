import { M } from './kit.mjs';

/**
 * What a Korean food alley is made of: house fronts with stacks of light-box signs, shops, tents, crates,
 * outdoor units, poles full of wires. Everything is built facing +z with its front in the plane z = 0
 * (x from -W/2 to W/2) and put in place by the caller with w.at().
 */
export const m = {
  // ground (drawn by the game with a mirror in it)
  road: M('#474b57', { pattern: 'asphalt', d: 5 }),
  slab: M('#5a5d66', { pattern: 'paving', d: 5 }),
  // walls
  tileW: M('#b9b7b0', { pattern: 'tile', d: 3.6 }),
  tileD: M('#4d525e', { pattern: 'tile', d: 3.6 }),
  tileG: M('#6f8a80', { pattern: 'tile', d: 3.6 }),
  tileP: M('#a08088', { pattern: 'tile', d: 3.6 }),
  brick: M('#8d4a3a', { pattern: 'brick', d: 3.6 }),
  brickD: M('#5d3a36', { pattern: 'brick', d: 3.6 }),
  brickY: M('#a88a62', { pattern: 'brick', d: 3.6 }),
  stucco: M('#a99a86', { d: 3.6 }),
  stuccoB: M('#7f8a9c', { d: 3.6 }),
  concrete: M('#80848c', { d: 3.6 }),
  dark: M('#2b2f3a'),
  black: M('#14161c'),
  frame: M('#c9c8c4'),
  frameD: M('#3a3e48'),
  sill: M('#9ea1a6'),
  // windows
  lit: M('#ffc777', { glow: 0.78 }),
  lit2: M('#ffe0ac', { glow: 0.72 }),
  lit3: M('#e8f0ff', { glow: 0.6 }),
  lit4: M('#ff9f56', { glow: 0.7 }),
  tv: M('#8fb6ff', { glow: 0.55, flick: 2 }),
  pane: M('#1a2132', { gloss: 0.4 }),
  // lamps and tubes
  lamp: M('#ffe2ac', { glow: 1 }),
  bulb: M('#ffd98a', { glow: 1 }),
  white: M('#f4f8ff', { glow: 0.95 }),
  nP: M('#ff5fb8', { glow: 1 }),
  nPf: M('#ff5fb8', { glow: 1, flick: 2 }),
  nC: M('#54e6ff', { glow: 1 }),
  nY: M('#ffe15a', { glow: 1 }),
  nR: M('#ff4a3f', { glow: 1 }),
  nG: M('#6dff9a', { glow: 1 }),
  nB: M('#5f8cff', { glow: 1 }),
  nO: M('#ff9a3a', { glow: 1 }),
  nV: M('#b77dff', { glow: 1 }),
  // things
  metal: M('#a4a8b0', { gloss: 0.3 }),
  steel: M('#c4c8ce', { gloss: 0.4 }),
  iron: M('#4c5159'),
  rust: M('#7a4f38'),
  cable: M('#0f1117', { cast: false }),
  pole: M('#7f8186'),
  wood: M('#94663d', { pattern: 'plank', d: 6 }),
  woodD: M('#5e402a'),
  floorIn: M('#8a7a68', { pattern: 'tile', d: 4 }),
  wallIn: M('#d8c3a0', { d: 4 }),
  ember: M('#ff7a2a', { glow: 1 }),
  tarp: M('#e8622c'),
  tarp2: M('#d8432f'),
  tarpB: M('#3a6fb4'),
  tarpIn: M('#ff9d55', { glow: 0.42 }),
  vinyl: M('#ffc98c', { glow: 0.5 }),
  red: M('#d2403a'),
  green: M('#3f8f5c'),
  blue: M('#3573bd'),
  yellow: M('#efb934'),
  orange: M('#e8862e'),
  pink: M('#ec7fb0'),
  cream: M('#efe6d2'),
  paper: M('#f0ece0'),
  crateY: M('#e9b52c'),
  crateG: M('#2f9a58'),
  crateR: M('#c93a36'),
  bottle: M('#3f8a55', { gloss: 0.4 }),
  bagB: M('#2a2d36', { gloss: 0.25 }),
  bagW: M('#d5d8dc'),
  bagP: M('#d993b0'),
  ac: M('#c2c4c2'),
  acD: M('#6c7076'),
  gas: M('#c9a13a'),
  shutter: M('#8b9098', { pattern: 'rib', d: 5 }),
  shutterB: M('#4f6f8f', { pattern: 'rib', d: 5 }),
  water: M('#3fc0f0', { glow: 0.62 }),
  fish: M('#f4f0e2', { glow: 0.7 }),
  fishR: M('#ff8a5a', { glow: 0.75 }),
  skin: M('#eec3a0', { cast: false }),
  hair: M('#2a2226', { cast: false }),
  hairB: M('#4a3226', { cast: false }),
  clothA: M('#5a6a8c', { cast: false }),
  clothB: M('#8c4a52', { cast: false }),
  clothC: M('#c9b88e', { cast: false }),
  clothD: M('#3f5f52', { cast: false }),
  tyre: M('#17181c'),
  // plush toys in the claw machines
  p1: M('#ffb0c8', { glow: 0.55 }),
  p2: M('#9fd4ff', { glow: 0.55 }),
  p3: M('#ffe08a', { glow: 0.55 }),
  p4: M('#c9f0a8', { glow: 0.55 }),
  p5: M('#fff6ea', { glow: 0.55 }),
  box1: M('#ff86bd', { glow: 0.4 }),
  box2: M('#7ec8ff', { glow: 0.4 }),
};

/** The light a sign throws, by the colour of its style. */
export const C = {
  R: [5.4, 0.8, 0.55], Y: [5.2, 3.5, 0.8], W: [3.9, 3.9, 4.2], B: [0.8, 1.9, 6.0], G: [0.8, 4.2, 1.7], P: [5.6, 0.9, 4.0], O: [5.6, 2.1, 0.5], C: [0.6, 4.0, 4.8], K: [2.4, 0.8, 1.6],
};
const HALO = { R: '#ff5a48', Y: '#ffc95a', W: '#dfe8ff', B: '#4f86ff', G: '#5dffa0', P: '#ff5fc0', O: '#ff9a40', C: '#4fe6ff', K: '#ff6fb0' };

export function parts(w) {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  // ---------------------------------------------------------------- light

  const scale = (c, k) => c.map((v) => v * k);
  const disc = (x, y, z, r, mat, seg = 10) => {
    const at = (i) => [x + Math.cos((i / seg) * Math.PI * 2) * r, y + Math.sin((i / seg) * Math.PI * 2) * r, z];
    for (let i = 0; i < seg; i += 1) w.tri([[x, y, z], at(i), at(i + 1)], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], mat);
  };
  /** A line of glass tube through these points. */
  const neon = (pts, mat, r = 0.022) => {
    for (let i = 0; i + 1 < pts.length; i += 1) w.tube(pts[i], pts[i + 1], r, mat, 5, { step: 99, caps: false });
  };
  const frame = (x0, x1, y0, y1, z, mat, r = 0.022) => neon([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]], mat, r);

  /** Light box sticking out of the wall, read from both sides. y = its lower edge. */
  const blade = (x, y, ww, hh, text, key, o = {}) => {
    const z0 = o.z ?? 0.24;
    const t = 0.1;
    const v = text.length > 1 && hh > ww * 1.5 && !text.includes('\n');
    const style = o.style ?? (v ? `v${key}` : `b${key}`);
    w.box(x - t, x + t, y, y + hh, z0, z0 + ww, m.dark, { r: 0.03 });
    for (const q of [y + 0.18, y + hh - 0.18]) w.box(x - 0.025, x + 0.025, q - 0.025, q + 0.025, 0, z0, m.iron, { small: true, skip: '+z-z' });
    w.sign(x + t + 0.012, y + hh / 2, z0 + ww / 2, ww - 0.06, hh - 0.06, '+x', text, { style });
    w.sign(x - t - 0.012, y + hh / 2, z0 + ww / 2, ww - 0.06, hh - 0.06, '-x', text, { style });
    const e = scale(C[key], o.k ?? 1);
    w.panel([x + t + 0.03, y + hh / 2, z0 + ww / 2], [0, hh / 2, 0], [0, 0, ww / 2], e, { far: 10 });
    w.panel([x - t - 0.03, y + hh / 2, z0 + ww / 2], [0, 0, ww / 2], [0, hh / 2, 0], e, { far: 10 });
    w.glow(x, y + hh / 2, z0 + ww / 2, Math.max(ww, hh) * 1.9, HALO[key], 0.2);
  };
  /** Signs one above the other at the edge of a house, from y up: [text, key, height, width?]. */
  const stack = (x, y, list) => {
    let at = y;
    for (const [text, key, hh, ww = 0.95] of list) {
      blade(x, at, ww, hh, text, key);
      at += hh + 0.14;
    }
  };
  /** Light box flat over a shop. y = its lower edge. */
  const board = (x, y, W, H, text, key, o = {}) => {
    w.box(x - W / 2, x + W / 2, y, y + H, 0, 0.17, m.dark, { r: 0.03, skip: '-z' });
    w.sign(x, y + H / 2, 0.182, W - 0.08, H - 0.08, '+z', text, { style: o.style ?? `b${key}` });
    w.panel([x, y + H / 2, 0.2], [W / 2, 0, 0], [0, H / 2, 0], scale(C[key], o.k ?? 1), { far: 11 });
    w.glow(x, y + H / 2, 0.3, W * 0.9, HALO[key], 0.16, { sy: H * 2.6 });
  };

  // ---------------------------------------------------------------- fronts

  /** kind: 0 dark, 1 lit, 2 TV. */
  const win = (x, y, ww, hh, kind = 0, o = {}) => {
    w.box(x - ww / 2 - 0.06, x + ww / 2 + 0.06, y - 0.06, y + hh + 0.06, 0, 0.06, o.frame ?? m.frame, { small: true, skip: '-z' });
    const p = kind === 2 ? m.tv : kind === 1 ? o.pane ?? pick([m.lit, m.lit2, m.lit4, m.lit3]) : m.pane;
    w.flat([[x - ww / 2, y, 0.066], [x + ww / 2, y, 0.066], [x + ww / 2, y + hh, 0.066], [x - ww / 2, y + hh, 0.066]], p);
    w.box(x - 0.025, x + 0.025, y, y + hh, 0.06, 0.085, o.frame ?? m.frame, { small: true, skip: '-z-y+y' });
    if (o.text) w.sign(x, y + hh / 2, 0.1, Math.min(ww, hh) * 0.92, Math.min(ww, hh) * 0.92, '+z', o.text, { style: kind === 1 ? 'winD' : 'winL' });
    if (o.bars) for (let k = 1; k < 5; k += 1) w.box(x - ww / 2 + (ww * k) / 5 - 0.012, x - ww / 2 + (ww * k) / 5 + 0.012, y - 0.05, y + hh + 0.05, 0.12, 0.144, m.iron, { small: true, skip: '-z-y+y' });
  };

  /** The outdoor unit every wall here has. y = its lower edge. */
  const ac = (x, y, s = 1, z = 0.1) => {
    w.box(x - 0.42 * s, x + 0.42 * s, y, y + 0.62 * s, z, z + 0.32 * s, m.ac, { r: 0.03, skip: '-z' });
    disc(x - 0.08 * s, y + 0.31 * s, z + 0.33 * s, 0.24 * s, m.acD);
    disc(x - 0.08 * s, y + 0.31 * s, z + 0.335 * s, 0.06 * s, m.ac, 6);
    if (y > 0.3) for (const q of [-0.3, 0.3]) w.box(x + q * s - 0.02, x + q * s + 0.02, y - 0.04, y, 0, z + 0.32 * s, m.iron, { small: true, skip: '-z' });
    w.tube([x + 0.44 * s, y + 0.2, z + 0.1], [x + 0.62 * s, y - 0.5, 0.04], 0.022, m.cream, 5, { step: 99, caps: false });
  };

  /**
   * The house above a shop, from y0 up to H. names = one letter per window of the second floor ('당구장').
   * low = how far down its side walls go.
   */
  const house = (W, H, wall, o = {}) => {
    const y0 = o.y0 ?? 3.3;
    const D = o.D ?? 3.4;
    w.wallZ(0, -W / 2, W / 2, y0, H, 1, wall);
    if (D > 0) {
      // set in by two centimetres: the front of the house round the corner may stand in this very plane
      w.wallX(-W / 2 + 0.02, -D, 0, o.low ?? 5, H, -1, wall);
      w.wallX(W / 2 - 0.02, -D, 0, o.low ?? 5, H, 1, wall);
    }
    w.box(-W / 2 - 0.04, W / 2 + 0.04, H - 0.04, H + 0.36, -0.25, 0.09, m.concrete, { skip: '-y' });
    const F = 2.8;
    const floors = Math.max(0, Math.floor((H - y0 - 0.4) / F));
    const n = o.n ?? (W > 8.5 ? 4 : W > 6.2 ? 3 : 2);
    for (let f = 0; f < floors; f += 1) {
      const y = y0 + 0.8 + f * F;
      const names = o.names?.[f];
      const on = names ? 1 : rnd();
      for (let k = 0; k < n; k += 1) {
        const x = -W / 2 + (W * (k + 0.5)) / n;
        const ww = (W / n) * 0.66;
        const kind = names ? (o.off?.includes(f) ? 0 : 1) : on < 0.45 ? (rnd() < 0.75 ? 1 : 2) : rnd() < 0.24 ? 1 : 0;
        win(x, y, ww, 1.35, kind, { text: names?.[k], frame: wall === m.tileD ? m.frameD : m.frame, pane: names ? pick([m.lit2, m.lit3]) : undefined, bars: !names && f === 0 && rnd() < 0.3 });
        if (!names && rnd() < 0.34) ac(x + ww * 0.1, y - 0.86, 0.9);
      }
      if (f > 0) w.box(-W / 2, W / 2, y - 0.92, y - 0.84, 0, 0.05, m.sill, { small: true, skip: '-z' });
    }
    // pipes down the front
    const px = (rnd() < 0.5 ? -1 : 1) * (W / 2 - 0.16);
    w.tube([px, y0, 0.07], [px, H - 0.2, 0.07], 0.035, pick([m.gas, m.sill, m.rust]), 5, { step: 3, caps: false });
  };

  /** Somebody eating or drinking, painted into the picture (they never move). */
  const sitter = (x, z, yaw, o = {}) => w.at(x, o.y ?? 0, z, yaw, () => {
    const c = o.top ?? pick([m.clothA, m.clothB, m.clothC, m.clothD]);
    const h = o.hair ?? pick([m.hair, m.hairB]);
    w.ball(0, 0.68, 0, 0.21, 0.3, 0.17, c, 8);
    w.ball(0, 1.2, 0.02, 0.24, 0.25, 0.23, m.skin, 9);
    w.ball(0, 1.25, -0.035, 0.255, 0.255, 0.235, h, 9, { from: 0.42 });
    w.ball(0, 0.47, 0.15, 0.2, 0.09, 0.24, m.dark, 7);
    for (const s of [-1, 1]) w.tube([s * 0.21, 0.82, 0.02], [s * 0.15, 0.72, 0.34], 0.055, c, 5, { step: 9, caps: false });
  });

  /** Drum-can table with a grill in it. */
  const drum = (x, z, o = {}) => {
    w.cyl(x, z, 0, 0.7, 0.27, pick([m.rust, m.iron, m.blue]), 12);
    w.cyl(x, z, 0.7, 0.75, 0.46, m.steel, 16);
    if (o.fire !== false) {
      w.cyl(x, z, 0.752, 0.765, 0.17, m.ember, 10);
      w.bulb([x, 0.86, z], 0.07, [70, 26, 8], { far: 4 });
    }
    for (let k = 0; k < 4; k += 1) {
      const a = k * 1.57 + rnd();
      w.cyl(x + Math.cos(a) * 0.33, z + Math.sin(a) * 0.33, 0.75, 0.79, 0.06, pick([m.cream, m.steel, m.red]), 7);
    }
    w.cyl(x + 0.24, z - 0.2, 0.75, 0.98, 0.032, m.bottle, 7);
    w.cyl(x + 0.24, z - 0.2, 0.98, 1.06, 0.014, m.bottle, 5);
  };
  const stool = (x, z, mat = m.red, y = 0) => {
    w.cyl(x, z, y, y + 0.4, 0.17, mat, 9, { r1: 0.13 });
    w.cyl(x, z, y + 0.4, y + 0.44, 0.17, mat, 9);
  };

  /** Beer crate: bottles look out of the top. */
  const crate = (x, y, z, mat, yaw = 0, o = {}) => w.at(x, y, z, yaw, () => {
    w.box(-0.24, 0.24, 0, 0.3, -0.18, 0.18, mat, { r: 0.02, skip: '-y' });
    for (const s of [-1, 1]) w.flat(s > 0 ? [[-0.15, 0.15, 0.184], [0.15, 0.15, 0.184], [0.15, 0.24, 0.184], [-0.15, 0.24, 0.184]] : [[0.15, 0.15, -0.184], [-0.15, 0.15, -0.184], [-0.15, 0.24, -0.184], [0.15, 0.24, -0.184]], m.black);
    if (o.open) for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) w.cyl(-0.16 + i * 0.107, -0.08 + j * 0.16, 0.27, 0.36, 0.028, m.bottle, 5);
  });
  const crates = (x, z, heights, yaw = 0) => w.at(x, 0, z, yaw, () => {
    heights.forEach((h, k) => {
      for (let i = 0; i < h; i += 1) crate((k - (heights.length - 1) / 2) * 0.52 + (rnd() - 0.5) * 0.04, i * 0.3, (rnd() - 0.5) * 0.05, pick([m.crateY, m.crateG, m.crateR, m.crateY]), (rnd() - 0.5) * 0.12, { open: i === h - 1 });
    });
  });

  /** Rubbish bags waiting for the night lorry. */
  const bags = (x, z, n = 4) => {
    for (let i = 0; i < n; i += 1) {
      const s = 0.24 + rnd() * 0.1;
      const y = i > 2 ? 0.36 : 0;
      w.ball(x + (i % 3) * 0.42 - 0.4 + rnd() * 0.1, y + s * 0.85, z + (rnd() - 0.5) * 0.2, s, s * 0.95, s, pick([m.bagB, m.bagW, m.bagP, m.bagB]), 8);
      w.ball(x + (i % 3) * 0.42 - 0.4, y + s * 1.85, z, 0.05, 0.09, 0.05, m.bagW, 5);
    }
  };

  /** Drinks machine. */
  const vending = (x, o = {}) => {
    const c = o.paint ?? m.red;
    w.box(x - 0.52, x + 0.52, 0, 1.95, 0.02, 0.76, c, { r: 0.04, skip: '-y-z' });
    w.flat([[x - 0.42, 0.95, 0.765], [x + 0.42, 0.95, 0.765], [x + 0.42, 1.82, 0.765], [x - 0.42, 1.82, 0.765]], m.white);
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 6; k += 1) {
      const a = x - 0.36 + k * 0.128;
      const y = 1.02 + r * 0.27;
      w.flat([[a, y, 0.772], [a + 0.085, y, 0.772], [a + 0.085, y + 0.17, 0.772], [a, y + 0.17, 0.772]], pick([m.nR, m.nG, m.nO, m.nB, m.nY]));
    }
    w.flat([[x - 0.3, 0.25, 0.765], [x + 0.3, 0.25, 0.765], [x + 0.3, 0.5, 0.765], [x - 0.3, 0.5, 0.765]], m.black);
    w.panel([x, 1.38, 0.8], [0.42, 0, 0], [0, 0.43, 0], [9, 9.5, 10.5], { far: 8 });
    w.glow(x, 1.35, 0.9, 2.2, '#dfe8ff', 0.2);
  };

  /** Light pillar on the ground in front of a shop. */
  const pillar = (x, z, text, key, yaw = 0, o = {}) => w.at(x, 0, z, yaw, () => {
    const h = o.h ?? 1.55;
    w.box(-0.36, 0.36, 0.06, 0.18, -0.2, 0.2, m.black, { small: true });
    w.box(-0.32, 0.32, 0.18, h, -0.15, 0.15, m.cream, { r: 0.05 });
    for (const [f, dz] of [['+z', 0.156], ['-z', -0.156]]) w.sign(0, 0.18 + (h - 0.18) / 2, dz, 0.58, h - 0.26, f, text, { style: `v${key}` });
    w.panel([0, h * 0.55, 0.18], [0.3, 0, 0], [0, h * 0.4, 0], scale(C[key], 1.2), { far: 7 });
    w.panel([0, h * 0.55, -0.18], [0, h * 0.4, 0], [0.3, 0, 0], scale(C[key], 1.2), { far: 7 });
    w.glow(0, h * 0.6, 0, 1.9, HALO[key], 0.22);
  });

  /** Lit glass front: panes from x0 to x1. */
  const glass = (x0, x1, o = {}) => {
    const top = o.top ?? 2.6;
    const n = o.n ?? Math.max(2, Math.round((x1 - x0) / 1.5));
    const p = o.pane ?? m.lit;
    w.box(x0 - 0.08, x1 + 0.08, 0.02, top + 0.08, 0, 0.05, o.frame ?? m.frameD, { skip: '-z-y' });
    for (let k = 0; k < n; k += 1) {
      const a = x0 + ((x1 - x0) * k) / n + 0.04;
      const b = x0 + ((x1 - x0) * (k + 1)) / n - 0.04;
      w.flat([[a, 0.32, 0.056], [b, 0.32, 0.056], [b, top, 0.056], [a, top, 0.056]], p);
      // heads of whoever sits inside
      if (o.guests && rnd() < o.guests) {
        const c = (a + b) / 2 + (rnd() - 0.5) * 0.3;
        disc(c, 1.12, 0.06, 0.17, m.woodD, 9);
        w.flat([[c - 0.26, 0.4, 0.06], [c + 0.26, 0.4, 0.06], [c + 0.2, 0.98, 0.06], [c - 0.2, 0.98, 0.06]], m.woodD);
      }
    }
    if (o.curtain) w.flat([[x0, 0.32, 0.066], [x1, 0.32, 0.066], [x1, 0.86, 0.066], [x0, 0.86, 0.066]], o.curtain);
    w.panel([(x0 + x1) / 2, top * 0.55, 0.12], [(x1 - x0) / 2, 0, 0], [0, top * 0.4, 0], o.e ?? [2.6, 1.75, 0.85], { far: 9 });
  };

  /** Cloth roof over a shop front, striped, sloping out. y = its outer edge. */
  const awning = (x0, x1, y, deep, a, b, o = {}) => {
    const n = Math.max(3, Math.round((x1 - x0) / 0.5));
    const up = o.rise ?? 0.42;
    for (let k = 0; k < n; k += 1) {
      const p = x0 + ((x1 - x0) * k) / n;
      const q = x0 + ((x1 - x0) * (k + 1)) / n;
      const c = k % 2 ? b : a;
      w.flat([[p, y, deep], [q, y, deep], [q, y + up, 0.02], [p, y + up, 0.02]], c);
      w.flat([[q, y - 0.02, deep], [p, y - 0.02, deep], [p, y + up - 0.02, 0.02], [q, y + up - 0.02, 0.02]], c);
      // the frill hanging down
      const mid = (p + q) / 2;
      w.flat([[p, y - 0.16, deep + 0.012], [q, y - 0.16, deep + 0.012], [q, y, deep + 0.012], [p, y, deep + 0.012]], c);
      w.tri([[p, y - 0.16, deep + 0.012], [mid, y - 0.24, deep + 0.012], [q, y - 0.16, deep + 0.012]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], c);
    }
    for (const s of [x0, x1]) w.tube([s, y, deep], [s, y + up - 0.3, 0.02], 0.02, m.iron, 5, { step: 99, caps: false });
    w.tube([x0, y, deep], [x1, y, deep], 0.024, m.iron, 5, { step: 3 });
  };

  const shutter = (x0, x1, o = {}) => {
    const h = o.h ?? 2.7;
    w.box(x0 - 0.1, x1 + 0.1, h, h + 0.34, 0, 0.26, m.acD, { r: 0.03, skip: '-z' });
    w.wallZ(0.05, x0, x1, 0, h, 1, o.mat ?? m.shutter);
    for (const x of [x0 - 0.05, x1 + 0.05]) w.box(x - 0.05, x + 0.05, 0, h, 0, 0.1, m.acD, { small: true, skip: '-z-y+y' });
    w.box((x0 + x1) / 2 - 0.12, (x0 + x1) / 2 + 0.12, 0.1, 0.16, 0.05, 0.1, m.iron, { small: true, skip: '-z' });
  };

  // ---------------------------------------------------------------- shops

  /** The barbecue place: open front, smoke pipes over every table. */
  const grill = (W) => {
    const a = -W / 2 + 0.35;
    const b = W / 2 - 0.35;
    const D = -3.6;
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.brickD, [[a, b, 0, 2.75]]);
    w.floor(a, b, D, 0, 0.02, m.floorIn);
    w.ceil(a, b, D, 0, 2.75, m.wallIn);
    w.wallZ(D, a, b, 0, 2.75, 1, m.wallIn);
    w.wallX(a, D, 0, 0, 2.75, 1, m.wallIn);
    w.wallX(b, D, 0, 0, 2.75, -1, m.wallIn);
    const n = 3;
    for (let k = 0; k < n; k += 1) {
      const x = a + ((b - a) * (k + 0.5)) / n;
      const z = -1.55 - (k % 2) * 0.35;
      drum(x, z);
      sitter(x - 0.82, z, Math.PI / 2);
      if (k !== 1) sitter(x + 0.82, z, -Math.PI / 2);
      sitter(x + 0.1, z - 0.86, 0);
      // the pipe
      w.tube([x, 2.75, z], [x, 1.62, z], 0.075, m.steel, 9, { step: 0.4 });
      w.tube([x, 1.62, z], [x, 1.42, z], 0.075, m.steel, 10, { r1: 0.2, caps: false });
      w.bulb([x + 0.4, 2.45, z + 0.5], 0.1, [250, 165, 80], { far: 13 });
      w.ball(x + 0.4, 2.5, z + 0.5, 0.1, 0.11, 0.1, m.bulb, 8);
      w.glow(x + 0.4, 2.45, z + 0.5, 1.5, '#ffc46b', 0.34);
    }
    w.sign((a + b) / 2, 1.95, D + 0.02, 3.4, 0.9, '+z', '삼겹살  목살\n껍데기  냉면', { style: 'menu' });
    w.sign(a + 0.02, 1.8, -2, 1.1, 0.8, '+x', '물은 셀프\n고기도 셀프', { style: 'paperred' });
    // over the front
    board(0, 2.86, W - 0.5, 1.05, '돼지 한 근', 'R', { k: 1.15 });
    w.sign(b - 0.1, 1.55, 0.02, 0.5, 1.1, '+z', '30년\n전통\n예정', { style: 'paperred' });
  };

  /** Stairs down into something with music. */
  const singing = (W, name) => {
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.tileD, [[-1.1, 1.1, 0, 2.5]]);
    // steps going down inside
    for (let k = 0; k < 6; k += 1) w.box(-1.1, 1.1, -0.2 * (k + 1), -0.2 * k + 0.0, -0.3 * (k + 1), -0.3 * k, m.concrete, { small: true, skip: '-y-z' });
    for (const s of [-1, 1]) w.wallX(s * 1.1, -2.4, 0, -1.4, 2.5, -s, m.tileP);
    w.wallZ(-2.4, -1.1, 1.1, -1.4, 2.5, 1, m.tileP);
    w.ceil(-1.1, 1.1, -2.4, 0, 2.5, m.dark);
    w.bulb([0, 1.9, -1.4], 0.12, [160, 30, 110], { far: 8 });
    frame(-1.22, 1.22, 0.04, 2.62, 0.05, m.nP, 0.03);
    frame(-1.36, 1.36, 0.04, 2.76, 0.05, m.nC, 0.022);
    w.panel([0, 2.8, 0.1], [1.4, 0, 0], [0, 0.05, 0], [26, 6, 20], { far: 8 });
    board(0, 2.86, W - 0.6, 0.95, name, 'P', { style: 'neonP' });
    for (const s of [-1, 1]) w.sign(s * (W / 4 + 0.75), 1.5, 0.02, 0.95, 1.3, '+z', s < 0 ? '1시간\n2만원' : '서비스\n30분', { style: s < 0 ? 'bY' : 'bP' });
  };

  /** Soup, all night: fogged windows and a big pot outside. */
  const soup = (W) => {
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.brickY);
    glass(-W / 2 + 0.4, W / 2 - 1.7, { pane: m.lit2, guests: 0.75, curtain: m.vinyl, e: [2.8, 2.2, 1.35] });
    w.box(W / 2 - 1.45, W / 2 - 0.4, 0, 2.3, 0, 0.06, m.woodD, { skip: '-z-y' });
    w.flat([[W / 2 - 1.32, 0.5, 0.066], [W / 2 - 0.53, 0.5, 0.066], [W / 2 - 0.53, 2.15, 0.066], [W / 2 - 1.32, 2.15, 0.066]], m.lit2);
    board(0, 2.78, W - 0.4, 0.95, '24시 해장국', 'Y');
    // the pot
    w.box(-W / 2 + 0.55, -W / 2 + 1.65, 0, 0.62, 0.16, 0.9, m.steel, { r: 0.03, skip: '-y' });
    w.cyl(-W / 2 + 1.1, 0.53, 0.62, 1.12, 0.38, m.metal, 14);
    w.cyl(-W / 2 + 1.1, 0.53, 1.12, 1.17, 0.4, m.steel, 14, { r1: 0.3 });
  };

  /** A beer place with something neon in the window. */
  const pub = (W, name, key = 'O') => {
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.wood);
    glass(-W / 2 + 0.45, W / 2 - 1.8, { pane: m.lit4, guests: 0.8, e: [2.9, 1.5, 0.55] });
    w.box(W / 2 - 1.5, W / 2 - 0.45, 0, 2.35, 0, 0.07, m.woodD, { skip: '-z-y' });
    w.flat([[W / 2 - 1.3, 1.0, 0.076], [W / 2 - 0.65, 1.0, 0.076], [W / 2 - 0.65, 2.1, 0.076], [W / 2 - 1.3, 2.1, 0.076]], m.lit4);
    board(0, 2.8, W - 0.5, 0.95, name, key);
    // the mug
    const x = -W / 2 + 1.35;
    neon([[x - 0.28, 1.0, 0.1], [x - 0.24, 1.72, 0.1], [x + 0.24, 1.72, 0.1], [x + 0.28, 1.0, 0.1], [x - 0.28, 1.0, 0.1]], m.nY, 0.024);
    neon([[x + 0.26, 1.58, 0.1], [x + 0.5, 1.5, 0.1], [x + 0.5, 1.2, 0.1], [x + 0.28, 1.14, 0.1]], m.nY, 0.024);
    for (let k = 0; k < 3; k += 1) w.ball(x - 0.18 + k * 0.18, 1.8, 0.1, 0.12, 0.1, 0.03, m.white, 7);
    w.glow(x, 1.4, 0.16, 1.9, '#ffd35a', 0.35);
  };

  /** Raw fish: tanks of blue light along the front. */
  const fishShop = (W) => {
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.tileW);
    glass(-W / 2 + 0.4, -W / 2 + 2.4, { pane: m.lit3, e: [2.0, 2.2, 2.4], n: 2 });
    const x0 = -W / 2 + 2.7;
    const x1 = W / 2 - 0.3;
    const n = Math.max(2, Math.round((x1 - x0) / 1.6));
    for (let k = 0; k < n; k += 1) {
      const a = x0 + ((x1 - x0) * k) / n + 0.04;
      const b = x0 + ((x1 - x0) * (k + 1)) / n - 0.04;
      w.box(a, b, 0, 0.5, 0.05, 0.85, m.steel, { r: 0.02, skip: '-y-z' });
      w.box(a, b, 0.5, 1.42, 0.05, 0.85, m.water, { skip: '-z-y', small: true });
      w.box(a - 0.02, b + 0.02, 1.42, 1.5, 0.03, 0.88, m.steel, { small: true, skip: '-z' });
      for (const q of [a, b]) w.box(q - 0.025, q + 0.025, 0.5, 1.42, 0.83, 0.88, m.steel, { small: true });
      for (let i = 0; i < 4; i += 1) {
        const fx = a + 0.25 + rnd() * (b - a - 0.5);
        const fy = 0.66 + rnd() * 0.6;
        const mat = rnd() < 0.7 ? m.fish : m.fishR;
        w.ball(fx, fy, 0.856, 0.15, 0.065, 0.012, mat, 7);
        w.tri([[fx + 0.12, fy, 0.862], [fx + 0.24, fy - 0.07, 0.862], [fx + 0.24, fy + 0.07, 0.862]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], mat);
      }
      w.panel([(a + b) / 2, 0.96, 0.92], [(b - a) / 2, 0, 0], [0, 0.44, 0], [0.8, 4.6, 6.8], { far: 9 });
    }
    w.glow((x0 + x1) / 2, 0.95, 0.95, x1 - x0 + 1.4, '#3fc6ff', 0.26, { sy: 2.6 });
    board(0, 2.75, W - 0.4, 1.0, '파도 횟집', 'B');
    awning(x0 - 0.2, x1 + 0.1, 2.12, 1.15, m.blue, m.cream, { rise: 0.5 });
  };

  /** The claw machines: a white-pink cave. */
  const claw = (x, z, yaw, o = {}) => w.at(x, 0, z, yaw, () => {
    const c = o.paint ?? (rnd() < 0.5 ? m.box1 : m.box2);
    w.box(-0.42, 0.42, 0, 0.82, -0.4, 0.4, c, { r: 0.04, skip: '-y' });
    w.box(-0.42, 0.42, 1.72, 2.0, -0.4, 0.4, c, { r: 0.04 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) w.box(sx * 0.4 - 0.025, sx * 0.4 + 0.025, 0.82, 1.72, sz * 0.38 - 0.025, sz * 0.38 + 0.025, m.steel, { small: true, skip: '-y+y' });
    w.flat([[-0.38, 0.84, -0.36], [0.38, 0.84, -0.36], [0.38, 1.7, -0.36], [-0.38, 1.7, -0.36]], m.white);
    // the toys, and the hand that never closes
    for (let i = 0; i < 7; i += 1) {
      const px = -0.27 + (i % 4) * 0.18;
      const pz = -0.18 + Math.floor(i / 4) * 0.3;
      const mat = pick([m.p1, m.p2, m.p3, m.p4, m.p5]);
      w.ball(px, 0.95 + (i % 2) * 0.05, pz, 0.12, 0.12, 0.11, mat, 7);
      for (const s of [-1, 1]) w.ball(px + s * 0.07, 1.06 + (i % 2) * 0.05, pz, 0.04, 0.05, 0.03, mat, 5);
    }
    w.tube([0.1, 1.72, 0], [0.1, 1.42, 0], 0.014, m.iron, 4, { step: 9, caps: false });
    for (let k = 0; k < 3; k += 1) w.tube([0.1, 1.42, 0], [0.1 + Math.cos(k * 2.1) * 0.1, 1.28, Math.sin(k * 2.1) * 0.1], 0.014, m.steel, 4, { step: 9, caps: false });
    w.box(-0.3, 0.3, 0.72, 0.8, 0.4, 0.56, m.steel, { small: true, skip: '-z' });
    w.ball(0.14, 0.86, 0.48, 0.04, 0.04, 0.04, m.nR, 6);
    w.cyl(-0.12, 0.48, 0.8, 0.92, 0.012, m.iron, 4);
    w.ball(-0.12, 0.94, 0.48, 0.035, 0.035, 0.035, m.nY, 6);
    w.flat([[-0.2, 0.2, 0.402], [0.2, 0.2, 0.402], [0.2, 0.46, 0.402], [-0.2, 0.46, 0.402]], m.black);
    w.sign(0, 1.86, 0.412, 0.78, 0.24, '+z', o.text ?? '한 번만 더', { style: 'bY' });
    w.panel([0, 1.7, 0.1], [0.38, 0, 0], [0, 0, 0.36], [16, 15, 15], { far: 5 });
    if (o.shine !== false) w.panel([0, 1.28, 0.43], [0.38, 0, 0], [0, 0.42, 0], [5.6, 4.2, 5.0], { far: 7 });
  });
  const arcade = (W) => {
    const a = -W / 2 + 0.3;
    const b = W / 2 - 0.3;
    const D = -2.6;
    w.wallZ(0, -W / 2, W / 2, 0, 3.3, 1, m.tileW, [[a, b, 0, 2.7]]);
    w.floor(a, b, D, 0, 0.02, m.floorIn);
    w.ceil(a, b, D, 0, 2.7, m.wallIn);
    w.wallZ(D, a, b, 0, 2.7, 1, m.tileP);
    w.wallX(a, D, 0, 0, 2.7, 1, m.tileP);
    w.wallX(b, D, 0, 0, 2.7, -1, m.tileP);
    const n = Math.floor((b - a - 0.4) / 1.02);
    for (let k = 0; k < n; k += 1) claw(a + 0.7 + k * 1.02, -1.7, 0, { shine: k % 2 === 0, text: ['한 번만 더', '거의 다 됨', '뽑을 때까지', '아깝다'][k % 4] });
    for (const x of [-W / 4, W / 4]) {
      w.box(x - 0.9, x + 0.9, 2.64, 2.69, -0.95, -0.75, m.white, { small: true });
      w.panel([x, 2.62, -0.85], [0.9, 0, 0], [0, 0, 0.1], [90, 70, 92], { far: 13 });
    }
    frame(a - 0.08, b + 0.08, 0.05, 2.78, 0.04, m.nP, 0.03);
    board(0, 2.88, W - 0.4, 1.05, '당첨 뽑기방', 'P');
  };

  /** Up the stairs: a narrow lit doorway between two shops. */
  const stairs = (x, text, key) => {
    w.box(x - 0.72, x + 0.72, 0, 2.6, 0, 0.05, m.frameD, { skip: '-z-y' });
    w.flat([[x - 0.6, 0, 0.056], [x + 0.6, 0, 0.056], [x + 0.6, 2.45, 0.056], [x - 0.6, 2.45, 0.056]], m.dark);
    for (let k = 0; k < 6; k += 1) w.flat([[x - 0.58, 0.02 + k * 0.26, 0.06], [x + 0.58, 0.02 + k * 0.26, 0.06], [x + 0.58, 0.2 + k * 0.26, 0.06], [x - 0.58, 0.2 + k * 0.26, 0.06]], k % 2 ? m.concrete : m.acD);
    w.flat([[x - 0.58, 1.7, 0.062], [x + 0.58, 1.7, 0.062], [x + 0.58, 2.42, 0.062], [x - 0.58, 2.42, 0.062]], m.lit3);
    w.panel([x, 2.05, 0.1], [0.58, 0, 0], [0, 0.36, 0], [3.2, 3.6, 4.4], { far: 6 });
    if (text) w.sign(x, 2.78, 0.03, 1.4, 0.34, '+z', text, { style: `b${key}` });
  };

  // ---------------------------------------------------------------- the street

  /** Concrete post: transformer, stripes, stickers, and a lamp on an arm toward (ax, az). */
  const pole = (x, z, o = {}) => {
    const h = o.h ?? 9.2;
    w.cyl(x, z, 0, h, 0.17, m.pole, 10, { r1: 0.12, step: 2.4 });
    for (let k = 0; k < 6; k += 1) w.cyl(x, z, 0.35 + k * 0.2, 0.55 + k * 0.2, 0.178, k % 2 ? m.black : m.yellow, 10, { caps: false });
    for (const y of [h - 0.6, h - 1.3]) w.box(x - 0.9, x + 0.9, y - 0.05, y + 0.05, z - 0.05, z + 0.05, m.iron, { small: true });
    w.cyl(x + 0.34, z, h - 2.7, h - 1.9, 0.24, m.concrete, 10);
    if (o.lamp) {
      const [lx, lz] = o.lamp;
      const y = o.y ?? 5.3;
      w.tube([x, y - 0.25, z], [x + lx, y + 0.08, z + lz], 0.035, m.iron, 6);
      w.box(x + lx - 0.2, x + lx + 0.2, y, y + 0.1, z + lz - 0.2, z + lz + 0.2, m.iron, { small: true });
      w.box(x + lx - 0.17, x + lx + 0.17, y - 0.04, y, z + lz - 0.17, z + lz + 0.17, m.lamp, { small: true });
      const e = o.e ?? [330, 225, 118];
      w.panel([x + lx, y - 0.07, z + lz], [0.2, 0, 0], [0, 0, 0.2], e, { far: 20 });
      w.bulb([x + lx, y - 0.2, z + lz], 0.1, scale(e, 0.42), { far: 11 });
      w.glow(x + lx, y - 0.08, z + lz, 2.0, '#ffc97a', 0.5);
    }
    for (let k = 0; k < (o.bills ?? 2); k += 1) {
      const a = k * 2.2 + rnd();
      w.sign(x + Math.sin(a) * 0.2, 1.75 + k * 0.42, z + Math.cos(a) * 0.2, 0.26, 0.36, a, pick(['과외', '원룸', '알바\n구함', '급매']), { style: 'paper' });
    }
  };

  /** A sagging bundle of wires from a to b. */
  const wires = (a, b, n = 3, sag = 0.7) => {
    const N = 7;
    for (let k = 0; k < n; k += 1) {
      const s = sag * (0.75 + rnd() * 0.6);
      const oy = (rnd() - 0.5) * 0.5;
      const oz = (rnd() - 0.5) * 0.35;
      const at = (i) => {
        const t = i / N;
        return [a[0] + (b[0] - a[0]) * t + oz * 0.4, a[1] + (b[1] - a[1]) * t + oy - s * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t + oz];
      };
      for (let i = 0; i < N; i += 1) w.tube(at(i), at(i + 1), 0.016, m.cable, 3, { step: 99, caps: false });
    }
  };

  /** A string of light bulbs from a to b. */
  const bulbs = (a, b, o = {}) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const N = o.n ?? Math.max(4, Math.round(len / 0.85));
    const sag = o.sag ?? 0.5;
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    const mats = o.mats ?? [m.bulb];
    for (let i = 0; i < N; i += 1) {
      w.tube(at(i / N), at((i + 1) / N), 0.012, m.cable, 3, { step: 99, caps: false });
      if (i === 0) continue;
      const p = at(i / N);
      w.ball(p[0], p[1] - 0.09, p[2], 0.06, 0.075, 0.06, mats[i % mats.length], 6);
      if (i % 2 === 0) w.glow(p[0], p[1] - 0.09, p[2], 0.75, o.halo?.[i % (o.halo?.length ?? 1)] ?? '#ffc870', 0.36);
    }
    for (const t of o.at ?? [0.25, 0.5, 0.75]) {
      const p = at(t);
      w.bulb([p[0], p[1] - 0.12, p[2]], 0.14, o.e ?? [78, 50, 24], { far: 10 });
    }
  };

  /** 포장마차: an orange tent of light, L along x, open to +z; the counter is on that side. */
  const tent = (L, name, o = {}) => {
    const c = o.mat ?? m.tarp;
    const D = o.D ?? 2.3;
    const h = 2.05;
    const top = 2.75;
    // roof: two slopes, scalloped edge
    const n = Math.round(L / 0.55);
    for (let k = 0; k < n; k += 1) {
      const a = -L / 2 + (L * k) / n;
      const b = -L / 2 + (L * (k + 1)) / n;
      const q = k % 2 ? c : o.mat2 ?? m.tarp2;
      w.quad([a, h, 0.25], [b, h, 0.25], [b, top, -D * 0.45], [a, top, -D * 0.45], q, { d: 4 });
      w.quad([a, top, -D * 0.45], [b, top, -D * 0.45], [b, h + 0.1, -D], [a, h + 0.1, -D], q, { d: 4 });
      w.flat([[b, h - 0.03, 0.25], [a, h - 0.03, 0.25], [a, top - 0.03, -D * 0.45], [b, top - 0.03, -D * 0.45]], m.tarpIn);
      w.flat([[a, h - 0.18, 0.26], [b, h - 0.18, 0.26], [b, h, 0.26], [a, h, 0.26]], q);
      w.tri([[a, h - 0.18, 0.26], [(a + b) / 2, h - 0.27, 0.26], [b, h - 0.18, 0.26]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], q);
    }
    // sides of thick clear plastic, the back a cloth
    for (const s of [-1, 1]) {
      const x = (s * L) / 2;
      w.flat(s > 0 ? [[x, 0.75, 0.2], [x, 0.75, -D], [x, h + 0.1, -D], [x, h, 0.2]] : [[x, 0.75, -D], [x, 0.75, 0.2], [x, h, 0.2], [x, h + 0.1, -D]], m.vinyl);
      w.quad(...(s > 0 ? [[x, 0, 0.2], [x, 0, -D], [x, 0.75, -D], [x, 0.75, 0.2]] : [[x, 0, -D], [x, 0, 0.2], [x, 0.75, 0.2], [x, 0.75, -D]]), c);
      w.tri(s > 0 ? [[x, h, 0.2], [x, h + 0.1, -D], [x, top, -D * 0.45]] : [[x, h + 0.1, -D], [x, h, 0.2], [x, top, -D * 0.45]], [[s, 0, 0], [s, 0, 0], [s, 0, 0]], c);
      w.cyl(x, 0.22, 0, h, 0.025, m.steel, 6);
    }
    w.wallZ(-D + 0.02, -L / 2, L / 2, 0, h + 0.1, 1, m.wallIn);
    // the counter with everything that steams
    w.box(-L / 2 + 0.1, L / 2 - 0.1, 0, 0.92, -0.75, 0.0, c, { r: 0.03, skip: '-y' });
    w.box(-L / 2 + 0.05, L / 2 - 0.05, 0.92, 0.97, -0.8, 0.1, m.steel, { r: 0.015 });
    for (let k = 0; k < Math.floor(L / 0.75); k += 1) {
      const x = -L / 2 + 0.5 + k * 0.75;
      const t = k % 3;
      if (t === 0) {
        w.box(x - 0.28, x + 0.28, 0.97, 1.12, -0.62, -0.18, m.steel, { small: true, skip: '-y' });
        for (let i = 0; i < 5; i += 1) w.tube([x - 0.2 + i * 0.1, 1.08, -0.5], [x - 0.2 + i * 0.1, 1.3, -0.24], 0.012, m.wood, 4, { step: 9, caps: false });
        for (let i = 0; i < 5; i += 1) w.ball(x - 0.2 + i * 0.1, 1.12, -0.44, 0.04, 0.04, 0.05, m.cream, 5);
      } else if (t === 1) {
        w.cyl(x, -0.4, 0.97, 1.2, 0.2, m.metal, 11);
        w.cyl(x, -0.4, 1.2, 1.22, 0.17, m.red, 9);
      } else {
        for (let i = 0; i < 3; i += 1) w.cyl(x - 0.12 + i * 0.12, -0.5, 0.97, 1.2, 0.032, m.bottle, 6);
        w.box(x - 0.2, x + 0.2, 0.97, 1.03, -0.3, -0.08, m.cream, { small: true, skip: '-y' });
      }
    }
    for (const t of L > 4.5 ? [-0.3, 0, 0.3] : [-0.25, 0.25]) {
      w.tube([t * L, top - 0.2, -0.6], [t * L, 1.95, -0.6], 0.01, m.cable, 3, { step: 9, caps: false });
      w.ball(t * L, 1.9, -0.6, 0.085, 0.1, 0.085, m.bulb, 8);
      w.bulb([t * L, 1.86, -0.6], 0.11, [210, 128, 56], { far: 11 });
      w.glow(t * L, 1.88, -0.6, 1.5, '#ffb45a', 0.4);
    }
    w.sign(0, h + 0.3, 0.12, L * 0.62, 0.42, '+z', name, { style: 'tent', pitch: -0.62 });
    w.sign(-L / 4, 0.5, 0.012, L * 0.4, 0.5, '+z', o.menu ?? '우동  닭발  어묵', { style: 'menu' });
    w.sign(L / 4 + 0.05, 0.5, 0.012, L * 0.36, 0.5, '+z', o.menu2 ?? '외상 안 됨', { style: 'menu' });
  };

  /** A cat that has seen everything. */
  const cat = (x, y, z, yaw, mat = m.hair) => w.at(x, y, z, yaw, () => {
    w.ball(0, 0.13, 0, 0.1, 0.13, 0.14, mat, 8);
    w.ball(0, 0.31, 0.07, 0.095, 0.085, 0.085, mat, 8);
    for (const s of [-1, 1]) {
      w.tri([[s * 0.085, 0.35, 0.07], [s * 0.03, 0.38, 0.08], [s * 0.07, 0.45, 0.07]], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], mat);
      w.tri([[s * 0.03, 0.38, 0.06], [s * 0.085, 0.35, 0.06], [s * 0.07, 0.45, 0.06]], [[0, 0, -1], [0, 0, -1], [0, 0, -1]], mat);
      w.ball(s * 0.038, 0.325, 0.15, 0.018, 0.02, 0.008, m.nY, 6);
    }
    w.tube([0.05, 0.05, -0.1], [0.22, 0.04, -0.02], 0.025, mat, 5, { step: 9 });
  });

  return { rnd, pick, disc, neon, frame, blade, stack, board, win, ac, house, sitter, drum, stool, crate, crates, bags, vending, pillar, glass, awning, shutter, grill, singing, soup, pub, fishShop, claw, arcade, stairs, pole, wires, bulbs, tent, cat, scale };
}
