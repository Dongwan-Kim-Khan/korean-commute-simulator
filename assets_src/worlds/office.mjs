import { M, World } from './kit.mjs';

/**
 * Tuesday: the office after six. One floor plan in world coordinates, x = the way out:
 *
 *   off    the open-plan floor, x 0..36: islands of desks, the boss's glass room, meeting room, pantry
 *   hA..hE the corridor for the wheeled chair: five straights and four bends, 147 m (w.data.path)
 *   cab    the lift, doors toward -x, mirror at the back
 *   f9..f1 what is behind the doors on each floor: baked far apart (z0), put in the same place by the game
 *   out    the street in front of the revolving door
 *
 * Things that move (chairs, parcels, door leaves…) are chunks of their own: see thing().
 */
const PI = Math.PI;
export const OFF = { X: 36, Z: 8.6, H: 2.7, DOOR: [-0.7, 1.7] };
export const HALL = { W: 2, H: 2.5 };
export const LIFT = { X0: 122.15, X1: 127.1, Z0: 8.2, Z1: 12.8, H: 2.6, DZ: [9.3, 11.7], DH: 2.15 };
export const LAND = { X0: 116, X1: 122.15, Z0: 7.3, Z1: 13.7, H: 2.6 };
export const LOBBY = { X0: 100, X1: 122.15, Z0: 3.5, Z1: 17.5, H: 4.4 };
/** How far to the side each floor is baked. */
export const FLOOR_Z = { f8: 90, f7: 120, f6: 150, f5: 180, fF: 210, f3: 240, f2: 270, f1: 310, fB: 345 };

const m = {
  carpet: M('#7785a6', { pattern: 'carpet', d: 9 }),
  aisle: M('#a9b2c0', { pattern: 'carpet', d: 9 }),
  tile: M('#cbc6b8', { pattern: 'tile', gloss: 0.35 }),
  vinyl: M('#c3bdae', { pattern: 'speckle', gloss: 0.45 }),
  stone: M('#b7ada0', { pattern: 'panel', gloss: 0.6 }),
  wall: M('#ded8cc'),
  wallCool: M('#c9d1d2'),
  wains: M('#7f9aa0'),
  skirt: M('#4b5563'),
  ceil: M('#d5d7d4', { pattern: 'panel', d: 6 }),
  lampOn: M('#fbfaf4', { glow: 1 }),
  lampWarm: M('#ffdca6', { glow: 1 }),
  lampOff: M('#aab1b6'),
  vent: M('#c4c9cc', { pattern: 'rib', d: 5 }),
  frame: M('#3a414c', { gloss: 0.2 }),
  alu: M('#c2c9ce', { gloss: 0.45 }),
  steel: M('#aeb6bd', { gloss: 0.6 }),
  dark: M('#23272f'),
  black: M('#17191e'),
  frost: M('#cfe0e2', { glow: 0.12 }),
  desk: M('#dcbf95', { gloss: 0.14, d: 12 }),
  leg: M('#8f98a1'),
  cab: M('#e3e1da', { d: 7 }),
  cab2: M('#b9c0c4', { d: 7 }),
  key: M('#eceef0'),
  screen: M('#a9cdff', { glow: 0.9 }),
  paper: M('#f7f4ea'),
  kraft: M('#c89a63'),
  kraft2: M('#b5854f'),
  tape: M('#e6d2a8'),
  green: M('#4f8b57'),
  green2: M('#3b7048'),
  pot: M('#d9d2c6'),
  soil: M('#4b3a2c'),
  wood: M('#a8764a', { pattern: 'plank', d: 6 }),
  woodDark: M('#6d4a33', { d: 8 }),
  leather: M('#3a2a26', { gloss: 0.25 }),
  teal: M('#3f8f8d'),
  mustard: M('#d9a032'),
  coral: M('#d2694f'),
  blue: M('#4a78b4'),
  violet: M('#7d6bb0'),
  red: M('#cf3f38'),
  yellow: M('#f0bf3c'),
  white: M('#f3f2ee'),
  pink: M('#e58fa4'),
  bottle: M('#7fc0e6', { gloss: 0.6, glow: 0.12 }),
  exit: M('#1fa05c', { glow: 0.9 }),
  led: M('#ff5a3a', { glow: 1 }),
  ledG: M('#46e08a', { glow: 1 }),
  mirror: M('#9fb0b8', { gloss: 0.8 }),
  asphalt: M('#4a4f5b', { pattern: 'asphalt', gloss: 0.25, d: 4 }),
  paving: M('#a29f9a', { pattern: 'paving', d: 5 }),
  snow: M('#eef3fb', { pattern: 'snow', d: 5 }),
  tree: M('#2f6a4b'),
  trunk: M('#5a4436'),
  bulbs: M('#ffd98a', { glow: 1 }),
  bulbR: M('#ff6a5a', { glow: 1 }),
  concrete: M('#9a9da0', { d: 6 }),
  plaster: M('#c9c4b9', { d: 6 }),
  board: M('#d8cdb4', { d: 6 }),
  duct: M('#b8bec3', { gloss: 0.4 }),
};

/** Lamps: linear radiance. */
const COOL = [13, 13.4, 14];
const WARM = [15, 11.6, 7.6];
const DESKLAMP = [620, 385, 172];
const SCREEN = [1.7, 2.5, 3.7];
const NIGHT = [0.34, 0.42, 0.74];

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ==================================================================== small things

function mug(w, x, y, z, mat) {
  w.cyl(x, z, y, y + 0.1, 0.04, mat, 8, { step: 9 });
  w.box(x + 0.035, x + 0.07, y + 0.025, y + 0.075, z - 0.008, z + 0.008, mat, { small: true });
}

function papers(w, x, y, z, n, yaw = 0) {
  w.at(x, y, z, yaw, () => {
    const h = 0.006 + n * 0.012;
    w.box(-0.105, 0.105, 0, h, -0.148, 0.148, m.paper, { small: true, skip: '-y' });
    if (n > 5) for (let i = 1; i < n; i += 3) w.at(0, i * 0.012, 0, (rnd() - 0.5) * 0.4, () => w.box(-0.108, 0.108, 0, 0.007, -0.15, 0.15, pick([m.paper, m.yellow, m.pink]), { small: true, skip: '-y' }));
  });
}

function monitor(w, x, z, text, o = {}) {
  w.at(x, 0.76, z, o.yaw ?? 0, () => {
    w.box(-0.11, 0.11, 0, 0.014, -0.08, 0.08, m.dark, { small: true });
    w.box(-0.022, 0.022, 0.014, 0.2, -0.05, -0.02, m.dark, { small: true });
    w.box(-0.29, 0.29, 0.13, 0.49, -0.025, 0.004, m.dark, { r: 0.012, small: true });
    if (o.off) {
      w.flat([[-0.27, 0.15, 0.006], [0.27, 0.15, 0.006], [0.27, 0.47, 0.006], [-0.27, 0.47, 0.006]], m.black);
    } else {
      w.flat([[-0.27, 0.15, 0.006], [0.27, 0.15, 0.006], [0.27, 0.47, 0.006], [-0.27, 0.47, 0.006]], m.screen);
      if (text) w.sign(0, 0.31, 0.009, 0.52, 0.3, '+z', text, { style: o.style ?? 'scr' });
      w.panel([0, 0.31, 0.02], [0.27, 0, 0], [0, 0.16, 0], SCREEN, { far: 3.2 });
    }
    // sticky notes round the edge
    if (o.notes) for (let i = 0; i < o.notes; i += 1) w.at(-0.2 + i * 0.13, 0.125 - (i % 2) * 0.012, 0.012, 0, () => w.box(-0.032, 0.032, -0.062, 0, 0, 0.004, pick([m.yellow, m.pink, m.bottle]), { small: true }));
  });
}

/** An office chair, looking to -z (at the desk). */
function chair(w, mat, o = {}) {
  const s = o.s ?? 1;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * PI * 2 + 0.3;
    w.tube([0, 0.1, 0], [Math.cos(a) * 0.27, 0.065, Math.sin(a) * 0.27], 0.022, m.dark, 5, { caps: false, step: 9 });
    w.ball(Math.cos(a) * 0.28, 0.035, Math.sin(a) * 0.28, 0.034, 0.034, 0.034, m.black, 6);
  }
  w.cyl(0, 0, 0.1, 0.4, 0.03, m.steel, 7, { step: 9 });
  w.box(-0.25 * s, 0.25 * s, 0.4, 0.48, -0.23, 0.25, mat, { r: 0.035 });
  w.box(-0.23 * s, 0.23 * s, 0.56, o.high ? 1.22 : 1.0, 0.225, 0.285, mat, { r: 0.03 });
  w.box(-0.03, 0.03, 0.44, 0.7, 0.27, 0.3, m.dark, { small: true });
  for (const k of [-1, 1]) {
    w.box(k * 0.29 - 0.025, k * 0.29 + 0.025, 0.63, 0.66, -0.12, 0.16, m.dark, { small: true });
    w.box(k * 0.28 - 0.012, k * 0.28 + 0.012, 0.44, 0.63, 0.02, 0.06, m.dark, { small: true });
  }
  if (o.jacket) {
    // the jacket on the back of the chair: as if its owner were still about
    w.box(-0.25, 0.25, 0.56, 1.03, 0.2, 0.31, o.jacket, { r: 0.045 });
    w.box(-0.32, -0.24, 0.5, 0.98, 0.2, 0.3, o.jacket, { r: 0.035 });
    w.box(0.24, 0.32, 0.5, 0.98, 0.2, 0.3, o.jacket, { r: 0.035 });
  }
  if (o.blanket) w.box(-0.27, 0.27, 0.47, 0.52, -0.22, 0.24, o.blanket, { r: 0.02 });
}

function plant(w, x, z, h, o = {}) {
  w.at(x, 0, z, o.yaw ?? rnd() * 3, () => {
    const r = o.r ?? 0.2;
    w.cyl(0, 0, 0, r * 1.7, r * 0.8, o.pot ?? m.pot, 12, { r1: r, step: 9 });
    w.cyl(0, 0, r * 1.6, r * 1.72, r * 0.92, m.soil, 10, { step: 9 });
    const n = o.n ?? 11;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * PI * 2 * 1.618;
      const up = h * (0.45 + 0.55 * (i / n));
      const out = 0.2 + 0.28 * (1 - i / n);
      const bx = Math.cos(a), bz = Math.sin(a);
      const y0 = r * 1.6;
      const tip = [bx * (out + 0.2), y0 + (up - y0) * 0.86, bz * (out + 0.2)];
      const mid = [bx * out * 0.62, y0 + (up - y0) * 0.78, bz * out * 0.62];
      const wide = 0.1 + rnd() * 0.05;
      const side = [-bz * wide, 0, bx * wide];
      const base = [bx * 0.03, y0, bz * 0.03];
      const up1 = [bx * 0.4, 0.9, bz * 0.4], c = i % 2 ? m.green : m.green2;
      const L = [mid[0] + side[0], mid[1], mid[2] + side[2]], R = [mid[0] - side[0], mid[1], mid[2] - side[2]];
      const N = [up1, up1, up1];
      w.tri([base, L, R], N, c);
      w.tri([L, tip, R], N, c);
      w.tri([base, R, L], N.map((v) => v.map((q) => -q)), c);
      w.tri([L, R, tip], N.map((v) => v.map((q) => -q)), c);
    }
  });
}

/** Filing cabinet or low cupboard along a wall, front to +z. */
function cabinet(w, x0, x1, h, d, o = {}) {
  w.box(x0, x1, 0, h, -d, 0, o.mat ?? m.cab, { r: 0.015, skip: '-y' });
  const n = Math.max(1, Math.round((x1 - x0) / 0.85));
  for (let i = 0; i < n; i += 1) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    w.box(a - 0.006, a + 0.006, 0.04, h - 0.03, -0.002, 0.004, m.leg, { small: true });
    w.box(b - 0.1, b - 0.07, h * 0.55, h * 0.55 + 0.12, 0, 0.02, m.steel, { small: true });
  }
}

/** Cardboard box with a strip of tape; the origin is the middle of its bottom. */
function parcel(w, x, y, z, a, h, d, yaw, mat = m.kraft) {
  w.at(x, y, z, yaw, () => {
    w.box(-a / 2, a / 2, 0, h, -d / 2, d / 2, mat, { r: 0.015, small: a < 0.42 });
    w.box(-a / 2 - 0.002, a / 2 + 0.002, h - 0.07, h + 0.003, -0.03, 0.03, m.tape, { small: true, skip: '-y' });
    w.box(a * 0.1, a * 0.38, h * 0.35, h * 0.72, d / 2, d / 2 + 0.003, m.paper, { small: true, skip: '-z' });
  });
}

function extinguisher(w, x, z) {
  w.cyl(x, z, 0.02, 0.46, 0.075, m.red, 10, { step: 9 });
  w.ball(x, 0.46, z, 0.075, 0.05, 0.075, m.red, 8, { from: 0.5 });
  w.box(x - 0.02, x + 0.05, 0.5, 0.56, z - 0.012, z + 0.012, m.dark, { small: true });
}

/** Water cooler, front to +z. */
function cooler(w) {
  w.box(-0.16, 0.16, 0, 1.02, -0.17, 0.17, m.white, { r: 0.03, skip: '-y' });
  w.box(-0.12, 0.12, 0.62, 0.86, 0.165, 0.175, m.cab2, { small: true });
  for (const [x, c] of [[-0.06, m.blue], [0.06, m.red]]) w.box(x - 0.02, x + 0.02, 0.8, 0.84, 0.17, 0.21, c, { small: true });
  w.cyl(0, 0, 1.02, 1.09, 0.06, m.bottle, 10, { r1: 0.13, step: 9 });
  w.cyl(0, 0, 1.09, 1.38, 0.14, m.bottle, 12, { step: 9 });
  w.ball(0, 1.38, 0, 0.14, 0.05, 0.14, m.bottle, 10, { from: 0.5 });
  w.cyl(0.24, 0.02, 0.62, 1.0, 0.035, m.paper, 8, { step: 9 });
}

/** The big all-in-one copier, front to +z. */
function copier(w) {
  w.box(-0.32, 0.32, 0.06, 0.86, -0.32, 0.32, m.cab, { r: 0.025 });
  for (const y of [0.12, 0.32, 0.52]) {
    w.box(-0.27, 0.27, y, y + 0.16, 0.32, 0.335, m.cab2, { small: true, skip: '-z' });
    w.box(-0.06, 0.06, y + 0.1, y + 0.12, 0.335, 0.35, m.dark, { small: true });
  }
  w.box(-0.32, 0.32, 0.98, 1.16, -0.32, 0.26, m.cab, { r: 0.03 });
  w.box(-0.3, 0.1, 0.86, 0.98, -0.3, 0.14, m.dark, { small: false, r: 0.01 });
  w.box(-0.2, 0.08, 0.885, 0.9, -0.1, 0.24, m.paper, { small: true });
  // the panel that always says something is wrong
  w.at(0.18, 1.12, 0.3, 0, () => {
    w.quad([-0.12, 0, 0.06], [0.12, 0, 0.06], [0.12, 0.1, -0.04], [-0.12, 0.1, -0.04], m.dark);
  });
  w.sign(0.18, 1.175, 0.312, 0.2, 0.1, '+z', '용지 걸림', { style: 'warn', pitch: -0.78 });
  w.box(-0.52, -0.32, 0.6, 0.63, -0.2, 0.2, m.cab2, { small: true });
}

function trashcan(w, x, z, mat = m.cab2) {
  w.cyl(x, z, 0, 0.34, 0.12, mat, 10, { r1: 0.15, step: 9 });
  for (let i = 0; i < 4; i += 1) w.ball(x + (rnd() - 0.5) * 0.14, 0.34 + rnd() * 0.05, z + (rnd() - 0.5) * 0.14, 0.05, 0.045, 0.05, m.paper, 5);
}

function whiteboard(w, text, o = {}) {
  // on wheels, front to +z
  const W = o.W ?? 0.85;
  w.box(-W, W, 0.72, 1.82, -0.02, 0.02, m.white, { d: 6 });
  for (const [y0, y1] of [[0.69, 0.72], [1.82, 1.85]]) w.box(-W - 0.03, W + 0.03, y0, y1, -0.03, 0.03, m.alu, { small: true });
  for (const s of [-1, 1]) {
    w.box(s * (W + 0.015) - 0.015, s * (W + 0.015) + 0.015, 0.06, 1.85, -0.02, 0.02, m.alu, { small: true });
    w.box(s * (W + 0.015) - 0.02, s * (W + 0.015) + 0.02, 0.03, 0.07, -0.26, 0.26, m.alu, { small: true });
  }
  w.box(-0.3, 0.1, 0.72, 0.745, 0.02, 0.07, m.alu, { small: true });
  if (text) w.sign(0, 1.27, 0.022, W * 1.9, 1.02, '+z', text, { style: 'marker', slot: o.slot });
}

// ==================================================================== the open-plan floor

/** One desk; whoever works there sits on the +z side and looks to -z. */
function desk(w, o = {}) {
  w.box(-0.69, 0.69, 0.725, 0.76, -0.35, 0.36, m.desk, { r: 0.012 });
  for (const s of [-1, 1]) w.box(s * 0.66 - 0.018, s * 0.66 + 0.018, 0, 0.725, -0.3, 0.3, m.leg, { skip: '+y-y', d: 6 });
  if (o.empty) return;
  // drawers under it, slippers beside them
  const side = o.flip ? -1 : 1;
  w.box(side * 0.44 - 0.19, side * 0.44 + 0.19, 0.04, 0.6, -0.26, 0.26, m.cab, { r: 0.015, skip: '-y' });
  for (const y of [0.2, 0.4]) w.box(side * 0.44 - 0.17, side * 0.44 + 0.17, y, y + 0.008, 0.258, 0.264, m.leg, { small: true });
  if (rnd() < 0.7) for (const s of [0, 1]) w.at(-side * 0.18 + s * 0.13, 0, 0.12 + rnd() * 0.1, (rnd() - 0.5) * 0.5, () => {
    w.box(-0.045, 0.045, 0, 0.022, -0.12, 0.12, o.slip ?? m.blue, { small: true });
    w.box(-0.05, 0.05, 0.022, 0.06, -0.12, -0.02, o.slip ?? m.blue, { small: true });
  });
  monitor(w, -side * 0.12, -0.12, o.text ?? null, { off: o.off, notes: o.notes ?? Math.floor(rnd() * 4) });
  // keyboard, mouse
  w.box(-side * 0.12 - 0.21, -side * 0.12 + 0.21, 0.76, 0.778, 0.1, 0.23, m.key, { small: true, skip: '-y' });
  w.box(-side * 0.12 - 0.195, -side * 0.12 + 0.195, 0.778, 0.784, 0.112, 0.218, m.cab2, { small: true, skip: '-y' });
  w.ball(side * 0.2, 0.765, 0.17, 0.028, 0.02, 0.045, m.dark, 6, { from: 0.5 });
  mug(w, side * 0.36, 0.76, 0.05 + rnd() * 0.12, pick([m.red, m.white, m.mustard, m.teal, m.coral]));
  if (rnd() < 0.75) papers(w, side * 0.52, 0.76, 0.1 + rnd() * 0.1, 1 + Math.floor(rnd() * 15), (rnd() - 0.5) * 0.6);
  const extra = rnd();
  if (extra < 0.25) {
    w.box(side * 0.36, side * 0.58, 0.76, 0.86, -0.28, -0.16, m.bottle, { r: 0.012, small: true });
    w.box(side * 0.45, side * 0.49, 0.86, 0.92, -0.25, -0.2, m.paper, { small: true });
  } else if (extra < 0.5) plantSmall(w, side * 0.5, 0.76, -0.2);
  else if (extra < 0.7) {
    // a row of folders
    for (let i = 0; i < 4; i += 1) w.box(side * 0.36 + i * 0.05 - 0.02, side * 0.36 + i * 0.05 + 0.02, 0.76, 1.02, -0.3, -0.12, [m.teal, m.coral, m.white, m.blue][i], { small: true });
  }
}

function plantSmall(w, x, y, z) {
  w.cyl(x, z, y, y + 0.07, 0.035, m.pot, 8, { r1: 0.045, step: 9 });
  w.ball(x, y + 0.12, z, 0.065, 0.07, 0.065, m.green, 7);
}

/** A gooseneck lamp with a warm bulb. */
function deskLamp(w, x, z, mat) {
  w.cyl(x, z, 0.76, 0.785, 0.06, mat, 10, { step: 9 });
  w.tube([x, 0.78, z], [x, 1.12, z - 0.05], 0.011, mat, 5, { step: 9 });
  w.tube([x, 1.12, z - 0.05], [x, 1.2, z + 0.12], 0.011, mat, 5, { step: 9 });
  w.cyl(x, z + 0.14, 1.12, 1.22, 0.085, mat, 10, { r1: 0.035, step: 9, caps: false });
  w.ball(x, 1.13, z + 0.14, 0.04, 0.035, 0.04, m.lampWarm, 7);
  w.bulb([x, 1.1, z + 0.14], 0.045, DESKLAMP, { far: 5.5 });
  w.glow(x, 1.1, z + 0.14, 0.7, '#ffc06a', 0.4);
}

/**
 * An island: two rows of n desks back to back along x, a screen between them, one at either end.
 * who = one letter per desk, north row first: . empty chair, j jacket on it, x nothing on the desk, o somebody sits there.
 */
function island(w, x0, n, zc, team, who, o = {}) {
  const x1 = x0 + n * 1.4;
  const rows = [who.slice(0, n), who.slice(n)];
  const seats = [m.teal, m.blue, m.coral, m.violet];
  for (const [r, row] of rows.entries()) {
    // north row: they sit on the -z side and look to +z
    const yaw = r === 0 ? PI : 0;
    for (let i = 0; i < n; i += 1) {
      const c = row[i];
      const x = x0 + (i + 0.5) * 1.4;
      w.at(x, 0, zc + (r === 0 ? -0.38 : 0.38), yaw, () => {
        const t = TEXTS[(texts += 1) % TEXTS.length];
        desk(w, { text: t, off: c === '.' && rnd() < 0.5, empty: c === 'x', flip: rnd() < 0.5, slip: pick([m.blue, m.coral, m.dark, m.green]) });
        if (o.lamps?.includes(r * n + i)) deskLamp(w, 0.55, -0.12, pick([m.dark, m.mustard, m.teal]));
        if (c !== 'x') {
          w.at((rnd() - 0.5) * 0.2, 0, c === 'o' ? 0.66 : 0.62 + rnd() * 0.12, c === 'o' ? 0 : (rnd() - 0.5) * 1.1, () => chair(w, pick(seats), { jacket: c === 'j' ? pick([m.dark, m.kraft2, m.skirt]) : undefined, blanket: rnd() < 0.25 ? m.pink : undefined }));
        }
        if (c === 'o') w.seat(0, 0.47, 0.6, PI, {});
      });
    }
  }
  // what stands between the rows, and at the ends
  w.box(x0, x1, 0.76, 1.33, zc - 0.022, zc + 0.022, team, { d: 7 });
  w.box(x0, x1, 1.33, 1.355, zc - 0.03, zc + 0.03, m.alu, { small: true });
  for (const x of [x0 - 0.025, x1 + 0.025]) {
    w.box(x - 0.022, x + 0.022, 0.05, 1.33, zc - 0.78, zc + 0.78, team, { d: 7 });
    w.box(x - 0.03, x + 0.03, 1.33, 1.355, zc - 0.79, zc + 0.79, m.alu, { small: true });
    for (const s of [-1, 1]) w.box(x - 0.028, x + 0.028, 0, 1.33, zc + s * 0.785 - 0.015, zc + s * 0.785 + 0.015, m.alu, { small: true });
  }
  w.solid(x0, x1, zc - 0.74, zc + 0.74, { top: 0.76, base: 0.73, stuff: 'wood' });
  w.solid(x0, x1, zc - 0.04, zc + 0.04, { top: 1.35, base: 0.73, stand: false, stuff: 'soft' });
  for (const x of [x0 - 0.025, x1 + 0.025]) w.solid(x - 0.045, x + 0.045, zc - 0.8, zc + 0.8, { top: 1.35, stand: false, stuff: 'soft' });
}
let texts = 0;
const TEXTS = [
  '최종_진짜최종_v7', '여름휴가 신청서\n반려', '새 메일 142', 'ㅇㅋ 넵 넵! 넵넵', '= VLOOKUP(\n#N/A', '회의록 (빈 문서)', '일정: 야근', '맛집 검색', '임시 저장 38개', '업데이트 중\n꺼지 마세요', '출장비 정산', '보고서_내일까지', '채팅방 (99+)', '자동 저장 안 됨', '연차 0.5일',
];

function officeFloor(w) {
  const { X, Z, H, DOOR } = OFF;
  w.room('office', 0, X, -Z, Z, 0, H);
  // ---- ground
  const band = [-0.62, 1.62];
  w.floor(0, X, -4.9, band[0], 0, m.carpet);
  w.floor(0, X, band[0], band[1], 0, m.aisle);
  w.floor(0, X, band[1], Z, 0, m.carpet);
  w.floor(0, 25.4, -Z, -4.9, 0, m.carpet);
  w.floor(25.4, 31.4, -Z, -4.9, 0, m.tile);
  w.floor(31.4, X, -Z, -4.9, 0, m.carpet);
  // ---- walls
  w.wallX(0, -Z, Z, 0, H, 1, m.wall);
  w.wallZ(-Z, 0, X, 0, H, 1, m.wall);
  w.wallX(X, -Z, Z, 0, H, -1, m.wall, [[DOOR[0], DOOR[1], 0, 2.2]]);
  const wins = [];
  for (let i = 0; i < 10; i += 1) wins.push([0.55 + i * 3.52, 3.7 + i * 3.52, 0.78, 2.38]);
  w.wallZ(Z, 0, X, 0, H, -1, m.wall, wins);
  for (const [a, b, c, d] of wins) {
    for (const [x0, x1, y0, y1] of [[a - 0.04, b + 0.04, c - 0.04, c], [a - 0.04, b + 0.04, d, d + 0.04], [a - 0.04, a, c, d], [b, b + 0.04, c, d], [(a + b) / 2 - 0.025, (a + b) / 2 + 0.025, c, d]]) w.box(x0, x1, y0, y1, Z - 0.05, Z + 0.04, m.frame, { small: true });
    w.panel([(a + b) / 2, (c + d) / 2, Z + 0.03], [0, (d - c) / 2, 0], [(b - a) / 2, 0, 0], NIGHT, { far: 9 });
    // the blind, half way down here and there
    if (rnd() < 0.55) {
      const low = d - 0.25 - rnd() * 0.6;
      w.box(a, b, low, d + 0.02, Z - 0.09, Z - 0.075, m.cab, { d: 5 });
      w.box(a, b, low - 0.03, low, Z - 0.1, Z - 0.065, m.leg, { small: true });
    }
  }
  w.data.offWins = wins;
  // low cupboards along the windows
  w.at(0, 0, Z - 0.36, PI, () => {
    for (let i = 0; i < 10; i += 1) {
      const b = -(0.55 + i * 3.52), a = b - 3.1;
      cabinet(w, a, b, 0.72, 0.36);
    }
  });
  w.solid(0, X, Z - 0.38, Z, { top: 0.72, stuff: 'wood' });
  for (const [a, b] of [[0, X]]) w.box(a, b, 0, 0.09, Z - 0.375, Z - 0.36, m.skirt, { small: true });
  w.box(0, X, 0, 0.1, -Z, -Z + 0.015, m.skirt, { small: true });
  w.box(0, 0.015, 0, 0.1, -Z, Z, m.skirt, { small: true });
  // ---- ceiling: panels, most of the lamps already off
  w.ceil(0, X, -Z, Z, H, m.ceil);
  const on = new Set(['0,2', '1,2', '3,1', '4,1', '6,2', '7,1', '8,3', '9,1', '3,3', '5,3', '9,2', '1,3']);
  for (let i = 0; i < 10; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const x = 2.0 + i * 3.52, z = [-6.8, -3.1, 0.5, 4.9][k];
      if (k === 0 && i !== 0) continue;
      const lit = on.has(`${i},${k}`);
      w.box(x - 0.62, x + 0.62, H - 0.025, H - 0.001, z - 0.17, z + 0.17, lit ? m.lampOn : m.lampOff, { small: true, skip: '+y' });
      if (lit) w.panel([x, H - 0.03, z], [0.6, 0, 0], [0, 0, 0.16], [30, 28, 25], { far: 12 });
    }
  }
  for (const [x, z] of [[7.2, 2.4], [18.6, -2.2], [27.4, 3.1], [33.4, -2.4]]) {
    // the air conditioner in the ceiling
    w.box(x - 0.45, x + 0.45, H - 0.05, H, z - 0.45, z + 0.45, m.cab, { r: 0.02, skip: '+y' });
    w.box(x - 0.26, x + 0.26, H - 0.056, H - 0.05, z - 0.26, z + 0.26, m.vent, { small: true, skip: '+y' });
  }

  // ---- islands of desks
  const teams = [m.teal, m.teal, m.mustard, m.coral, m.blue];
  const N = -2.1, S = 3.0;
  const plan = [
    [0.3, 2, N, 0, 'j.o.', [3]], [0.3, 2, S, 0, '.oj.', []],
    [5.2, 3, N, 1, 'o.j.oj', [1, 4]], [5.2, 3, S, 1, 'jo..oj', [5]],
    [11.4, 3, N, 2, '.ojj.o', [2]], [11.4, 3, S, 2, 'o.jx.o', [0, 4]],
    [17.6, 3, N, 3, 'oj..jo', [0]], [17.6, 3, S, 3, '.oj.o.', [3]],
    [23.8, 3, N, 4, 'j.oj.x', [5]], [23.8, 3, S, 4, 'o.jjo.', [1]],
  ];
  for (const [x0, n, zc, t, who, lamps] of plan) island(w, x0, n, zc, teams[t], who, { lamps });

  jams(w);

  // ---- columns of the building
  for (const [x, z] of [[9.76, -3.25], [22.16, 1.95], [9.76, 6.1], [30.4, -1.9], [15.96, 1.95]]) {
    w.box(x - 0.28, x + 0.28, 0, H, z - 0.28, z + 0.28, m.wall, { r: 0.03, skip: '+y-y' });
    w.box(x - 0.29, x + 0.29, 0, 0.1, z - 0.29, z + 0.29, m.skirt, { small: true });
    w.solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, { top: H });
  }
  w.sign(9.76 - 0.285, 1.6, -3.25, 0.42, 0.56, '-x', '소등\n6시 30분', { style: 'note' });
  w.sign(22.16 - 0.285, 1.6, 1.95, 0.42, 0.56, '-x', '잡담 금지', { style: 'note' });
  w.sign(15.96 - 0.285, 1.6, 1.95, 0.42, 0.56, '-x', '자리에\n없으면\n전화', { style: 'note' });
  w.sign(30.4 - 0.285, 1.55, -1.9, 0.44, 0.6, '-x', '6시 퇴근\n아님', { style: 'note' });

  // ---- the boss's room behind glass
  glassRoom(w, 8.2, 14.2, [12.85, 13.9], { warm: true });
  w.at(11.0, 0, -7.5, 0, () => {
    w.box(-1.1, 1.1, 0.7, 0.77, -0.5, 0.42, m.woodDark, { r: 0.02, d: 9 });
    w.box(-1.05, 1.05, 0.02, 0.7, -0.42, -0.36, m.woodDark, { d: 5 });
    for (const s of [-1, 1]) w.box(s * 1.0 - 0.05, s * 1.0 + 0.05, 0, 0.7, -0.4, 0.4, m.woodDark, { d: 5 });
    w.at(0, 0, -0.75, PI, () => chair(w, m.leather, { high: true, s: 1.15 }));
    w.sign(0, 0.86, 0.36, 0.7, 0.14, '+z', '부장', { style: 'brass', slot: 'plate' });
    w.box(-0.36, 0.36, 0.77, 0.94, 0.31, 0.35, m.black, { small: true });
    papers(w, -0.7, 0.77, 0.1, 22);
    papers(w, -0.42, 0.77, 0.12, 14, 0.2);
    papers(w, 0.8, 0.77, 0.08, 18, -0.1);
    mug(w, 0.45, 0.77, 0.12, m.white);
  });
  w.solid(9.9, 12.1, -8.05, -7.05, { top: 0.77, stuff: 'wood' });
  // shelf of cups and plaques, the putting mat, the orchid somebody sent
  w.at(8.3, 0, -6.6, PI / 2, () => {
    w.box(-1.3, 1.3, 0, 1.95, 0, 0.3, m.woodDark, { d: 5 });
    for (let k = 0; k < 3; k += 1) {
      w.box(-1.24, 1.24, 0.5 + k * 0.48, 0.92 + k * 0.48, 0.3, 0.304, m.leather, { small: true });
      for (let i = 0; i < 5; i += 1) {
        const x = -1.0 + i * 0.5, y = 0.5 + k * 0.48;
        w.cyl(x, 0.36, y, y + 0.05, 0.06, m.black, 8, { step: 9 });
        w.cyl(x, 0.36, y + 0.05, y + 0.22, 0.02, m.yellow, 8, { r1: 0.07, step: 9 });
      }
    }
  });
  w.solid(8.25, 8.7, -7.9, -5.3, { top: 1.95, stuff: 'wood' });
  w.box(9.0, 12.4, 0.001, 0.015, -5.75, -5.4, m.green, { d: 6 });
  w.cyl(12.3, -5.58, 0.015, 0.018, 0.06, m.black, 10, { step: 9 });
  w.sign(11.2, 1.75, -8.585, 1.9, 0.5, '+z', '가족 같은 회사', { style: 'frame', slot: 'motto' });
  plant(w, 13.7, -8.1, 1.3, { r: 0.18 });
  w.sign(13.35, 2.38, -4.84, 0.86, 0.2, '+z', '부장실', { style: 'plate2', slot: 'bossdoor' });

  // ---- the meeting room: nobody has come out since three
  glassRoom(w, 16.4, 23.4, null, { warm: false });
  w.at(19.9, 0, -6.8, 0, () => {
    w.box(-2.2, 2.2, 0.7, 0.75, -0.55, 0.55, m.desk, { r: 0.02 });
    for (const s of [-1.6, 1.6]) w.box(s - 0.06, s + 0.06, 0, 0.7, -0.4, 0.4, m.leg, { d: 5 });
    for (const [x, s] of [[-1.5, -1], [0, -1], [1.5, -1], [-0.8, 1], [0.8, 1]]) w.at(x, 0, s * 0.85, s > 0 ? 0 : PI, () => chair(w, m.skirt));
    papers(w, -1.4, 0.75, 0.2, 8);
    papers(w, 0.9, 0.75, -0.2, 6);
    for (const x of [-0.9, 0.2, 1.7]) mug(w, x, 0.75, -0.1 + rnd() * 0.3, m.white);
    w.seat(-1.5, 0.47, -0.82, 0, {});
    w.seat(0, 0.47, -0.82, 0, {});
    w.seat(0.8, 0.47, 0.82, PI, {});
  });
  w.sign(23.33, 1.55, -6.7, 1.9, 1.1, '-x', '주간 회의\n17 / 48', { style: 'beam' });
  w.panel([23.3, 1.55, -6.7], [0, 0, 0.95], [0, 0.55, 0], [1.1, 1.3, 1.6], { far: 7 });
  w.sign(17.2, 1.72, -4.84, 1.0, 0.26, '+z', '회의실 열정', { style: 'plate2' });
  w.sign(18.05, 1.72, -4.84, 0.5, 0.2, '+z', '사용 중', { style: 'red' });
  w.solid(16.4, 23.4, -Z, -4.9, { top: H, stuff: 'glass' });

  // ---- pantry
  pantry(w);

  // ---- the corner with the copier and the way out
  w.at(33.6, 0, -8.25, 0, () => copier(w));
  w.solid(33.2, 34.0, -8.6, -7.9, { top: 1.2 });
  w.at(35.0, 0, -8.3, 0, () => cabinet(w, -0.5, 0.75, 1.9, 0.3));
  w.solid(34.45, 35.8, -8.6, -8.2, { top: 1.9 });
  w.sign(33.6, 1.75, -8.585, 0.9, 0.5, '+z', '이면지 쓰세요', { style: 'note' });
  // sofa for visitors, behind it plants: the last cover before the door
  w.at(31.9, 0, 6.7, 0, () => {
    w.box(-1.0, 1.0, 0.12, 0.42, -0.36, 0.36, m.coral, { r: 0.05 });
    w.box(-1.0, 1.0, 0.42, 0.86, 0.2, 0.42, m.coral, { r: 0.06 });
    for (const s of [-1, 1]) w.box(s * 1.05 - 0.1, s * 1.05 + 0.1, 0.12, 0.6, -0.36, 0.42, m.coral, { r: 0.05 });
  });
  w.solid(30.7, 33.1, 6.35, 7.15, { top: 0.5, stand: 0.42, stuff: 'soft' });
  for (const [x, z, h] of [[31.2, 2.9, 1.75], [31.75, 3.15, 1.55], [32.3, 2.95, 1.8]]) plant(w, x, z, h, { r: 0.24, n: 15 });
  w.solid(30.9, 32.6, 2.62, 3.4, { top: 1.6, stand: false, stuff: 'soft' });
  plant(w, 34.9, 7.7, 1.9, { r: 0.26, n: 16 });
  plant(w, 0.5, -4.3, 1.6, { r: 0.22 });
  plant(w, 14.55, -5.25, 1.35, { r: 0.18 });
  // the printer everybody hears: kick it and somebody comes to look
  w.at(15.35, 0, -8.55, 0, () => {
    w.at(0, 0, 0.45, 0, () => cabinet(w, -0.45, 0.45, 0.7, 0.45, { mat: m.cab2 }));
    w.at(0, 0.7, 0.24, 0, () => {
      w.box(-0.24, 0.24, 0, 0.3, -0.2, 0.2, m.cab, { r: 0.025 });
      w.box(-0.18, 0.18, 0.3, 0.33, -0.16, 0.1, m.dark, { small: true });
      w.box(-0.14, 0.14, 0.1, 0.12, 0.2, 0.32, m.paper, { small: true });
      w.box(0.12, 0.2, 0.2, 0.24, 0.2, 0.206, m.ledG, { small: true });
    });
    w.sign(0, 1.45, 0.02, 0.62, 0.36, '+z', '용지 걸리면\n조용히 나오세요', { style: 'note' });
  });
  w.solid(14.88, 15.82, -8.6, -8.08, { top: 1.0, stuff: 'metal' });
  // whiteboard on wheels in the middle of the open space
  w.at(33.0, 0, -1.8, -PI / 2 + 0.05, () => whiteboard(w, '12월 일정\n월 야근  화 야근\n수 회식 후 야근\n목 야근  금 야근?', {}));
  w.solid(32.82, 33.18, -2.7, -0.9, { top: 1.85, stuff: 'soft' });
  // lockers and the coat stand by the start
  w.at(1.6, 0, -8.17, 0, () => {
    cabinet(w, -1.4, 1.4, 1.85, 0.42, { mat: m.cab2 });
  });
  w.solid(0.1, 3.1, -8.6, -8.15, { top: 1.85 });
  for (let i = 0; i < 5; i += 1) parcel(w, 4.0 + (i % 2) * 0.55, i > 2 ? 0.36 : i > 0 && i % 2 === 0 ? 0 : 0, -8.2 + Math.floor(i / 2) * 0.1, 0.46, 0.34, 0.4, (rnd() - 0.5) * 0.4, i % 2 ? m.kraft2 : m.kraft);
  extinguisher(w, 6.6, -5.05);
  trashcan(w, 4.3, 1.95);
  trashcan(w, 22.8, -3.3, m.coral);
  trashcan(w, 28.6, 1.95, m.blue);

  // ---- signs in the room
  hang(w, 7.3, 2.3, 'z', 1.15, 0.28, '영업 1팀', 'team', 'team1');
  hang(w, 13.5, 2.3, 'z', 1.15, 0.28, '총무팀', 'team', 'team2');
  hang(w, 19.7, 2.3, 'z', 1.15, 0.28, '기획팀', 'team', 'team3');
  hang(w, 25.9, 2.3, 'z', 1.15, 0.28, '영업 2팀', 'team', 'team4');
  // what the player sees from their own desk: the time and the way out
  clockSign(w, 9.6, 0.5);
  w.box(17.98, 18.02, 2.24, 2.56, -0.55, 1.55, m.dark, { small: true });
  w.sign(17.97, 2.4, 0.5, 2.06, 0.3, '-x', '엘리베이터 ↑', { style: 'exit' });
  w.sign(18.03, 2.4, 0.5, 2.06, 0.3, '+x', '부장실 ↑', { style: 'exit' });
  for (const z of [-0.4, 1.4]) w.box(17.99, 18.01, 2.56, H, z - 0.01, z + 0.01, m.dark, { small: true });
  w.sign(X - 0.03, 2.43, 0.5, 2.5, 0.34, '-x', '엘리베이터  비상구', { style: 'exit' });
  w.panel([X - 0.06, 2.43, 0.5], [0, 0, 1.2], [0, 0.16, 0], [0.5, 2.6, 1.2], { far: 9 });
  w.glow(X - 0.1, 2.43, 0.5, 2.4, '#3fd98a', 0.25);

  // ---- the way out: steel frame, the machine that knows when you go
  for (const z of DOOR) w.box(X - 0.06, X + 0.02, 0, 2.26, z - 0.05, z + 0.05, m.steel, { r: 0.012 });
  w.box(X - 0.06, X + 0.02, 2.2, 2.26, DOOR[0], DOOR[1], m.steel, { small: true });
  w.at(35.45, 0, 2.45, -PI / 2, () => {
    // +z of it looks at whoever comes
    w.box(-0.17, 0.17, 0, 1.02, -0.13, 0.13, m.dark, { r: 0.03, skip: '-y' });
    w.box(-0.24, 0.24, 1.0, 1.42, -0.09, 0.09, m.cab, { r: 0.03 });
    w.box(-0.2, 0.2, 1.15, 1.38, 0.09, 0.095, m.black, { small: true });
    w.box(-0.1, 0.1, 1.04, 1.12, 0.09, 0.11, m.ledG, { small: true });
    w.sign(0, 1.265, 0.099, 0.38, 0.21, '+z', '퇴근', { style: 'lcd2', slot: 'kiosk' });
    w.panel([0, 1.26, 0.12], [0.19, 0, 0], [0, 0.1, 0], [2.2, 5.2, 3.4], { far: 4 });
    w.sign(0, 1.58, 0.0, 0.62, 0.2, '+z', '출퇴근 기록기', { style: 'plate2' });
    w.box(-0.3, 0.3, 1.48, 1.68, -0.02, -0.004, m.dark, { small: true });
    w.box(-0.02, 0.02, 1.42, 1.5, -0.02, 0, m.dark, { small: true });
  });
  w.solid(35.25, 35.65, 2.2, 2.7, { top: 1.45, stand: false, stuff: 'gate' });
  w.mark('kiosk', 35.45, 2.45, -PI / 2);

  // ---- places the game asks for
  w.mark('start', 1.7, 0.95, PI / 2);
  w.probe('office', 0.6, X - 0.6, -Z + 0.6, Z - 0.6, 1.25);
}

/** A sign hanging from the ceiling across the lanes. */
/** What offices keep in their aisles: nobody walks straight through one. Some of it can be gone under. */
function jams(w) {
  // presents for the year-end party, by the windows
  const rib = [m.red, m.yellow, m.white, m.teal];
  const gift = (x, y, z, a, h, d, yaw, k) => w.at(x, y, z, yaw, () => {
    w.box(-a / 2, a / 2, 0, h, -d / 2, d / 2, [m.coral, m.blue, m.green, m.mustard, m.violet][k % 5], { d: 6 });
    w.box(-0.035, 0.035, 0, h + 0.004, -d / 2 - 0.004, d / 2 + 0.004, rib[(k + 1) % 4], { small: true, skip: '-y' });
    w.box(-a / 2 - 0.004, a / 2 + 0.004, 0, h + 0.004, -0.035, 0.035, rib[(k + 1) % 4], { small: true, skip: '-y' });
  });
  let k = 0;
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 6; j += 1) gift(6.45 + i * 0.6, 0, 4.72 + j * 0.62, 0.55, 0.5, 0.56, (rnd() - 0.5) * 0.2, k += 1);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 5; j += 1) if ((i + j) % 4 !== 3) gift(6.75 + i * 0.6, 0.5, 5.0 + j * 0.64, 0.54, 0.44, 0.52, (rnd() - 0.5) * 0.4, k += 1);
  for (let j = 0; j < 3; j += 1) gift(7.3 + (j % 2) * 0.12, 0.94, 5.5 + j * 0.72, 0.5, 0.42, 0.5, (rnd() - 0.5) * 0.7, k += 1);
  w.sign(6.12, 0.78, 6.3, 1.7, 0.42, '-x', '송년회 경품\n만지지 마세요', { style: 'note' });
  w.solid(6.15, 8.6, 4.4, 8.22, { top: 1.55, stuff: 'soft', stand: false });
  // the golf net in front of a certain glass room
  const gx = 11.25;
  for (const z of [-4.82, -3.34]) w.tube([gx, 0, z], [gx, 2.1, z], 0.022, m.dark, 6, { step: 9 });
  w.tube([gx, 2.1, -4.82], [gx, 2.1, -3.34], 0.022, m.dark, 6, { step: 9 });
  w.tube([gx, 0.03, -4.82], [gx, 0.03, -3.34], 0.022, m.dark, 6, { step: 9 });
  for (let i = 1; i < 10; i += 1) w.box(gx - 0.004, gx + 0.004, 0.03, 2.1, -4.82 + i * 0.148 - 0.004, -4.82 + i * 0.148 + 0.004, m.green, { small: true });
  for (let i = 1; i < 14; i += 1) w.box(gx - 0.004, gx + 0.004, i * 0.148 + 0.02, i * 0.148 + 0.028, -4.82, -3.34, m.green, { small: true });
  w.sign(gx - 0.02, 1.3, -4.08, 0.52, 0.52, '-x', '◎', { style: 'note' });
  w.sign(gx + 0.02, 1.3, -4.08, 0.52, 0.52, '+x', '◎', { style: 'note' });
  w.solid(gx - 0.08, gx + 0.08, -4.9, -3.0, { top: 1.1, stuff: 'soft', stand: false });
  for (let i = 0; i < 9; i += 1) w.ball(gx - 0.3 - rnd() * 0.9, 0.04, -4.7 + rnd() * 1.2, 0.04, 0.04, 0.04, m.white, 7);
  // a task force that was going to need desks for two weeks
  for (const [x, yaw] of [[13.98, PI / 2], [14.72, -PI / 2]]) {
    for (const z of [-0.42, 0.98]) w.at(x, 0, z, yaw, () => {
      desk(w, { text: pick(['임시 저장\n(3년 전)', 'TF 결과 보고\n0%', '회의록 412']), notes: 3 });
      w.at(0.1, 0, 0.66, (rnd() - 0.5) * 0.8, () => chair(w, pick([m.coral, m.blue, m.teal]), { jacket: rnd() < 0.5 ? m.kraft2 : undefined }));
    });
  }
  w.solid(13.62, 15.08, -1.36, 2.26, { top: 0.76, base: 0.73, stuff: 'wood' });
  for (const s of [-1, 1]) w.box(14.35 + s * 0.98 - 0.008, 14.35 + s * 0.98 + 0.008, 2.36, OFF.H, 0.49, 0.51, m.dark, { small: true });
  w.box(13.3, 15.4, 2.0, 2.36, 0.48, 0.52, m.dark, { small: true });
  w.box(14.33, 14.37, 1.98, 2.38, -0.55, 1.55, m.dark, { small: true });
  w.sign(14.32, 2.18, 0.5, 2.0, 0.34, '-x', '임시 TF팀  3년째', { style: 'party', slot: 'tf' });
  w.sign(14.38, 2.18, 0.5, 2.0, 0.34, '+x', '임시 TF팀  3년째', { style: 'party', slot: 'tf' });
  // the other copier, being repaired
  w.at(19.35, 0, 0.35, -PI / 2, () => {
    copier(w);
    w.box(-0.34, -0.3, 0.1, 0.84, 0.3, 0.86, m.cab, { r: 0.01 });
    w.sign(-0.05, 0.62, 0.36, 0.52, 0.3, '+z', '수리 중\n3일째', { style: 'warn' });
  });
  for (let i = 0; i < 9; i += 1) parcel(w, 19.2 + (i % 3 === 2 ? 0.5 : (i % 3) * 0.06), Math.floor(i / 3) * 0.4, -0.62 - (i % 3 === 1 ? 0.52 : 0), 0.5, 0.4, 0.5, (rnd() - 0.5) * 0.3, i % 2 ? m.kraft : m.kraft2);
  for (let i = 0; i < 8; i += 1) parcel(w, 19.25 + (i % 2) * 0.5, Math.floor(i / 4) * 0.4, 1.12 + (Math.floor(i / 2) % 2) * 0.56, 0.48, 0.4, 0.52, (rnd() - 0.5) * 0.3, i % 3 ? m.kraft2 : m.kraft);
  w.sign(18.98, 0.6, 1.4, 0.9, 0.3, '-x', 'A4 용지', { style: 'note' });
  w.solid(18.95, 20.0, -1.36, 2.26, { top: 1.2, stuff: 'soft', stand: false });
  // table tennis: one player never loses
  w.box(19.2, 20.72, 0.725, 0.76, 4.62, 7.36, m.blue, { r: 0.008 });
  for (const x of [19.21, 19.955, 20.69]) w.box(x, x + 0.02, 0.76, 0.763, 4.63, 7.35, m.white, { small: true, skip: '-y' });
  for (const z of [4.63, 7.33]) w.box(19.2, 20.72, 0.76, 0.763, z, z + 0.02, m.white, { small: true, skip: '-y' });
  w.box(19.08, 20.84, 0.76, 0.92, 5.985, 5.995, m.frost, { small: true });
  for (const x of [19.08, 20.84]) w.box(x - 0.012, x + 0.012, 0.7, 0.94, 5.98, 6.0, m.dark, { small: true });
  for (const x of [19.32, 20.6]) for (const z of [4.85, 7.13]) w.box(x - 0.03, x + 0.03, 0, 0.725, z - 0.03, z + 0.03, m.leg, { small: true });
  for (const [x, z, c] of [[19.7, 5.1, m.red], [20.2, 6.9, m.black]]) {
    w.cyl(x, z, 0.763, 0.778, 0.085, c, 12, { step: 9 });
    w.box(x - 0.015, x + 0.015, 0.763, 0.785, z + 0.07, z + 0.18, m.wood, { small: true });
  }
  w.ball(20.02, 0.79, 5.3, 0.024, 0.024, 0.024, m.white, 8);
  w.solid(19.2, 20.72, 4.3, 8.22, { top: 0.76, base: 0.73, stuff: 'wood' });
  w.at(19.1, 0, 4.06, -PI / 2, () => whiteboard(w, '탁구\n부장님 21\n김 대리 0', { W: 0.36, slot: 'score' }));
  w.solid(18.98, 19.22, 3.7, 4.44, { top: 1.85, stuff: 'soft' });
  plant(w, 19.95, 7.85, 1.5, { r: 0.2, n: 13 });
}

function hang(w, x, y, dir, W, h, text, style, slot) {
  w.box(x - W / 2, x + W / 2, y, y + h, 0.48, 0.52, m.dark, { small: true });
  void dir;
  w.sign(x, y + h / 2, 0.525, W - 0.04, h - 0.04, '+z', text, { style, slot });
  w.sign(x, y + h / 2, 0.475, W - 0.04, h - 0.04, '-z', text, { style, slot });
  for (const s of [-1, 1]) w.box(x + s * W * 0.4 - 0.008, x + s * W * 0.4 + 0.008, y + h, OFF.H, 0.492, 0.508, m.dark, { small: true });
}

function clockSign(w, x, z) {
  w.box(x - 0.05, x + 0.05, 2.2, 2.52, z - 0.55, z + 0.55, m.black, { r: 0.02, small: true });
  w.sign(x - 0.053, 2.36, z, 1.02, 0.28, '-x', '18:00', { style: 'clock', slot: 'clock' });
  w.sign(x + 0.053, 2.36, z, 1.02, 0.28, '+x', '18:00', { style: 'clock', slot: 'clock' });
  for (const s of [-1, 1]) w.box(x - 0.008, x + 0.008, 2.52, OFF.H, z + s * 0.4 - 0.008, z + s * 0.4 + 0.008, m.dark, { small: true });
  w.panel([x - 0.07, 2.36, z], [0, 0, 0.5], [0, 0.13, 0], [1.6, 0.35, 0.2], { far: 4 });
}

/** A room of glass on the north side, frosted up to the chest; door = gap in its front. */
function glassRoom(w, x0, x1, door, o) {
  const { Z, H } = OFF;
  const z = -4.9;
  const spans = door ? [[x0, door[0]], [door[1], x1]] : [[x0, x1]];
  for (const [a, b] of spans) {
    const n = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      w.box(x - 0.025, x + 0.025, 0, H, z - 0.035, z + 0.035, m.frame, { small: true });
    }
    w.box(a, b, 0, 0.12, z - 0.035, z + 0.035, m.frame, { small: true });
    w.box(a, b, H - 0.1, H, z - 0.035, z + 0.035, m.frame, { small: true });
    // the frosted stripe
    w.wallZ(z + 0.012, a, b, 0.42, 1.52, 1, m.frost, [], { shadow: false });
    w.wallZ(z - 0.012, a, b, 0.42, 1.52, -1, m.frost, [], { shadow: false });
    for (const y of [0.6, 0.72, 0.84]) w.wallZ(z + 0.014, a, b, y, y + 0.03, 1, m.teal, [], { shadow: false, d: 3 });
    if (door) w.solid(a, b, z - 0.05, z + 0.05, { top: H, stuff: 'glass' });
  }
  for (const [x, inner] of [[x0, 1], [x1, -1]]) {
    w.wallX(x + inner * 0.03, -Z, z, 0, H, inner, m.wall);
    w.wallX(x - inner * 0.03, -Z, z, 0, H, -inner, m.wall);
    if (door) w.solid(x - 0.06, x + 0.06, -Z, z, { top: H });
  }
  const xm = (x0 + x1) / 2;
  w.box(xm - 0.6, xm + 0.6, H - 0.025, H, -7.0, -6.7, o.warm ? m.lampWarm : m.lampOff, { small: true, skip: '+y' });
  if (o.warm) w.panel([xm, H - 0.03, -6.85], [0.6, 0, 0], [0, 0, 0.15], WARM.map((v) => v * 1.7), { far: 9 });
}

function pantry(w) {
  const { Z, H } = OFF;
  const x0 = 25.4, x1 = 31.4;
  for (const x of [x0, x1]) {
    const inner = x === x0 ? 1 : -1;
    w.wallX(x + inner * 0.04, -Z, -5.6, 0, H, inner, m.wall);
    w.wallX(x - inner * 0.04, -Z, -5.6, 0, H, -inner, m.wall);
    w.wallZ(-5.6, x - 0.04, x + 0.04, 0, H, 1, m.wall);
    w.solid(x - 0.08, x + 0.08, -Z, -5.56, { top: H });
  }
  // the counter: water, coffee mix, microwave, a pile of cups
  w.at((x0 + x1) / 2, 0, -Z, 0, () => {
    w.box(-2.6, 1.7, 0, 0.86, 0, 0.56, m.cab, { skip: '-y-z' });
    w.box(-2.65, 1.75, 0.86, 0.91, 0, 0.6, m.stone, { r: 0.012, skip: '-z' });
    for (let i = 0; i < 5; i += 1) w.box(-2.55 + i * 0.86, -2.55 + i * 0.86 + 0.02, 0.06, 0.8, 0.56, 0.566, m.leg, { small: true });
    w.box(-2.6, 1.7, 1.5, 2.15, 0, 0.32, m.wood, { r: 0.012, skip: '-z' });
    // fridge
    w.box(1.9, 2.65, 0, 1.75, 0, 0.62, m.white, { r: 0.04, skip: '-y-z' });
    w.box(1.9, 2.65, 1.1, 1.115, 0.6, 0.626, m.leg, { small: true });
    w.box(2.52, 2.56, 0.7, 1.05, 0.62, 0.66, m.steel, { small: true });
    w.box(2.52, 2.56, 1.16, 1.5, 0.62, 0.66, m.steel, { small: true });
    w.sign(2.24, 1.42, 0.632, 0.4, 0.3, '+z', '이름 안 쓰면\n공용', { style: 'post' });
    // microwave
    w.box(0.95, 1.5, 0.91, 1.22, 0.08, 0.46, m.dark, { r: 0.02 });
    w.box(1.0, 1.32, 0.95, 1.18, 0.46, 0.465, m.black, { small: true });
    // the yellow box everybody knows
    w.box(-0.55, -0.15, 0.91, 1.2, 0.12, 0.42, m.yellow, { r: 0.012, small: true });
    w.sign(-0.35, 1.07, 0.424, 0.36, 0.22, '+z', '커피믹스\n200개', { style: 'mix' });
    for (let i = 0; i < 6; i += 1) w.cyl(0.05 + (i % 3) * 0.1, 0.2 + Math.floor(i / 3) * 0.1, 0.91, 1.12, 0.036, m.paper, 7, { step: 9 });
    w.box(-1.0, -0.72, 0.91, 1.12, 0.14, 0.4, m.steel, { r: 0.03, small: true });
    w.sign(0.3, 1.36, 0.02, 0.9, 0.22, '+z', '컵은 본인이 씻읍시다', { style: 'note' });
    w.at(-2.0, 0, 0.42, 0, () => w.at(0, 0, 0, 0, () => {
      w.at(0, -0.12, 0, 0, () => cooler(w));
    }));
    w.panel([-0.4, 1.49, 0.2], [1.6, 0, 0], [0, 0, 0.05], WARM.map((v) => v * 1.4), { far: 6 });
    w.box(-2.0, 1.2, 1.485, 1.5, 0.15, 0.25, m.lampWarm, { small: true });
  });
  w.solid(x0, x0 + 4.75, -Z, -8.0, { top: 0.91, stuff: 'wood' });
  w.solid(x0 + 4.85, x1, -Z, -7.95, { top: 1.75 });
  // a standing table with something to eat on it
  w.at(28.4, 0, -6.35, 0, () => {
    w.cyl(0, 0, 0, 0.03, 0.28, m.steel, 14, { step: 9 });
    w.cyl(0, 0, 0.03, 0.96, 0.035, m.steel, 8, { step: 9 });
    w.cyl(0, 0, 0.96, 1.0, 0.42, m.white, 18, { step: 9 });
  });
  w.solid(28.0, 28.8, -6.75, -5.95, { top: 1.0, stuff: 'wood' });
  w.mark('snack', 28.4, -6.35, 0, { y: 1.0 });
  w.box(27.8, 29.0, 2.3, 2.56, -5.62, -5.58, m.dark, { small: true });
  w.sign(28.4, 2.43, -5.575, 1.16, 0.22, '+z', '탕비실', { style: 'team', slot: 'pantry' });
}

// ==================================================================== the corridor

/**
 * The way of the chair: straights and bends (radius 5 in the middle). Everything in a straight is given in
 * (s, u): s metres along it, u to the right of the middle line.
 */
export const PATH = [
  { id: 'hA', kind: 'line', x: 36, z: 0.5, h: 0, L: 26 },
  { id: 'hA', kind: 'arc', cx: 62, cz: 5.5, a0: -PI / 2, a1: 0 },
  { id: 'hB', kind: 'line', x: 67, z: 5.5, h: 1, L: 30 },
  { id: 'hB', kind: 'arc', cx: 72, cz: 35.5, a0: PI, a1: PI / 2 },
  { id: 'hC', kind: 'line', x: 72, z: 40.5, h: 0, L: 26 },
  { id: 'hC', kind: 'arc', cx: 98, cz: 35.5, a0: PI / 2, a1: 0 },
  { id: 'hD', kind: 'line', x: 103, z: 35.5, h: -1, L: 20 },
  { id: 'hD', kind: 'arc', cx: 108, cz: 15.5, a0: PI, a1: PI * 1.5 },
  { id: 'hE', kind: 'line', x: 108, z: 10.5, h: 0, L: 14 },
];
const R = 5;
/** h: 0 = +x, 1 = +z, -1 = -z. */
const YAW = { 0: 0, 1: -PI / 2, [-1]: PI / 2 };

/** A curved piece: floor, both walls, ceiling. look: { floor, low, wall, ceil } */
function bend(w, a, look, o = {}) {
  const { W, H } = HALL;
  const N = 12;
  const at = (r, t) => {
    const q = a.a0 + (a.a1 - a.a0) * t;
    return [a.cx + Math.cos(q) * r, a.cz + Math.sin(q) * r];
  };
  const turn = a.a1 > a.a0 ? 1 : -1;
  const r0 = R - W, r1 = R + W;
  for (let i = 0; i < N; i += 1) {
    const t0 = i / N, t1 = (i + 1) / N;
    const [ax, az] = at(r0, t0), [bx, bz] = at(r0, t1), [cx, cz] = at(r1, t1), [dx, dz] = at(r1, t0);
    const [mx, mz] = at(R, t0), [nx, nz] = at(R, t1);
    // two halves across, so the light can change
    const F = (p, q, r, s, y, up, mat) => {
      const P = [p, q, r, s].map(([x, z]) => [x, y, z]);
      const n = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]);
      // counter-clockwise from above means n < 0 here
      if ((n < 0) !== up) P.reverse();
      w.quad(P[0], P[1], P[2], P[3], mat);
    };
    F([ax, az], [bx, bz], [nx, nz], [mx, mz], 0, true, look.floor);
    F([mx, mz], [nx, nz], [cx, cz], [dx, dz], 0, true, look.floor);
    F([ax, az], [bx, bz], [nx, nz], [mx, mz], H, false, look.ceil);
    F([mx, mz], [nx, nz], [cx, cz], [dx, dz], H, false, look.ceil);
    // walls: [inner, outer]
    for (const [r, inner] of [[r0, true], [r1, false]]) {
      const [px, pz] = at(r, t0), [qx, qz] = at(r, t1);
      const q0 = a.a0 + (a.a1 - a.a0) * t0, q1 = a.a0 + (a.a1 - a.a0) * t1;
      const s = inner ? 1 : -1;
      const n0 = [Math.cos(q0) * s, 0, Math.sin(q0) * s], n1 = [Math.cos(q1) * s, 0, Math.sin(q1) * s];
      const flip = (turn > 0) !== inner;
      for (const [y0, y1, mat] of [[0, 0.95, look.low], [0.95, 1.7, look.wall], [1.7, H, look.wall]]) {
        const A = [px, y0, pz], B = [qx, y0, qz], C = [qx, y1, qz], D = [px, y1, pz];
        if (flip) w.smooth([A, B, C, D], [n0, n1, n1, n0], mat);
        else w.smooth([B, A, D, C], [n1, n0, n0, n1], mat);
      }
    }
  }
  // two lamps in the bend
  for (const t of o.lamps ?? [0.28, 0.74]) {
    const [x, z] = at(R, t);
    w.box(x - 0.3, x + 0.3, H - 0.02, H - 0.001, z - 0.3, z + 0.3, o.mat ?? m.lampOn, { small: true, skip: '+y' });
    w.panel([x, H - 0.025, z], [0.28, 0, 0], [0, 0, 0.28], o.light ?? COOL.map((v) => v * 1.5), { far: 11 });
  }
  // chevrons on the outer wall: which way it goes
  for (const t of [0.3, 0.5, 0.7]) {
    const [x, z] = at(r1 - 0.03, t);
    const q = a.a0 + (a.a1 - a.a0) * t;
    w.sign(x, 1.35, z, 0.9, 0.5, Math.atan2(-Math.cos(q), -Math.sin(q)), turn > 0 ? '▶▶' : '◀◀', { style: 'chevron' });
  }
}

/** A straight piece in (s, u). */
function straight(w, p, body) {
  w.at(p.x, 0, p.z, YAW[p.h], () => body(p.L));
}

/** Floor, two walls with holes, ceiling for a straight. holes: [side, s0, s1, y0, y1]. */
function tube(w, L, look, holes = []) {
  const { W, H } = HALL;
  w.floor(0, L, -W, W, 0, look.floor);
  for (const s of [-1, 1]) {
    const hs = holes.filter((h) => h[0] === s).map((h) => [h[1], h[2], h[3], h[4]]);
    const low = hs.map(([a, b, c, d]) => [a, b, c, Math.min(d, 0.95)]).filter((h) => h[3] > h[2]);
    const high = hs.map(([a, b, c, d]) => [a, b, Math.max(c, 0.95), d]).filter((h) => h[3] > h[2]);
    w.wallZ(s * W, 0, L, 0, 0.95, -s, look.low, low);
    w.wallZ(s * W, 0, L, 0.95, H, -s, look.wall, high);
    if (look.rail) {
      w.box(0, L, 0.93, 0.98, s > 0 ? W - 0.02 : -W, s > 0 ? W : -W + 0.02, look.rail, { small: true });
    }
    if (look.skirt !== false) w.box(0, L, 0, 0.1, s > 0 ? W - 0.012 : -W, s > 0 ? W : -W + 0.012, m.skirt, { small: true });
  }
  w.ceil(0, L, -W, W, H, look.ceil);
}

function hallLamp(w, s, u, o = {}) {
  const H = o.y ?? HALL.H;
  const a = o.a ?? 0.6, b = o.b ?? 0.14;
  w.box(s - a, s + a, H - 0.02, H - 0.001, u - b, u + b, o.mat ?? m.lampOn, { small: true, skip: '+y' });
  if (o.off) return;
  w.panel([s, H - 0.025, u], [a, 0, 0], [0, 0, b], o.light ?? COOL.map((v) => v * 1.6), { far: o.far ?? 11 });
}

/** A door in the wall of a straight: side -1 = left. */
function wallDoor(w, s, side, text, o = {}) {
  const { W } = HALL;
  w.at(s, 0, side * W, side > 0 ? PI : 0, () => {
    const mat = o.mat ?? m.woodDark;
    w.box(-0.48, 0.48, 0, 2.08, -0.01, 0.035, mat, { skip: '-z-y', d: 8 });
    for (const x of [-0.53, 0.48]) w.box(x, x + 0.05, 0, 2.13, 0, 0.05, m.alu, { small: true });
    w.box(-0.53, 0.53, 2.08, 2.13, 0, 0.05, m.alu, { small: true });
    w.box(0.33, 0.42, 0.98, 1.01, 0.035, 0.085, m.steel, { small: true });
    if (o.window) w.box(-0.12, 0.12, 1.3, 1.8, 0.035, 0.04, o.window, { small: true });
    if (text) w.sign(0, 1.92 - (o.window ? 0 : 0.3), 0.042, 0.66, 0.2, '+z', text, { style: 'plate2', slot: o.slot });
  });
}

function corridor(w) {
  const { W, H } = HALL;
  const p = PATH;
  // ---------- A: out of the office
  const A = { floor: m.vinyl, low: m.wains, wall: m.wall, ceil: m.ceil, rail: m.alu };
  w.in('hA', () => {
    w.room('office-hA', 36, 69, -1.5, 2.5, 0, H, { space: 'office-hall' });
    straight(w, p[0], (L) => {
      tube(w, L, A);
      // this side of the office wall
      w.wallX(0.001, -W, W, 0, H, 1, m.wall, [[-1.2, 1.2, 0, 2.2]]);
      for (const s of [2.5, 7.5, 12.5, 17.5, 22.5]) hallLamp(w, s, 0, s === 7.5 || s === 17.5 ? { off: true, mat: m.lampOff } : {});
      wallDoor(w, 3.6, -1, '사장실', { slot: 'doorA1' });
      wallDoor(w, 8.4, -1, '자료실', { window: m.black });
      wallDoor(w, 15.2, -1, '대회의실', { slot: 'doorA2' });
      wallDoor(w, 21.0, -1, '수면실', { window: m.black });
      wallDoor(w, 5.8, 1, '여자 화장실', { mat: m.coral });
      wallDoor(w, 7.6, 1, '남자 화장실', { mat: m.blue });
      wallDoor(w, 17.4, 1, '흡연실', { window: m.lampWarm });
      w.at(11.0, 0, W - 0.2, PI, () => cooler(w));
      w.at(12.2, 0, W - 0.24, PI, () => vending(w));
      w.sign(11.0, 1.75, W - 0.015, 0.7, 0.45, '-z', '종이컵 1인 1개', { style: 'note' });
      plant(w, 14.2, W - 0.3, 1.5, { r: 0.18 });
      extinguisher(w, 19.6, W - 0.15);
      board(w, 11.8, -1, ['이달의 우수사원', '(없음)']);
      w.sign(24.2, 1.5, -W + 0.015, 1.2, 0.8, '+z', '엘리베이터\n→ 연결 통로', { style: 'exit' });
    });
    bend(w, p[1], A);
    w.probe('hA', 36.4, 68.6, -1.2, 5.2, 1.6);
  });
  // ---------- B: the glass bridge between the two buildings
  const B = { floor: m.tile, low: m.frame, wall: m.frame, ceil: m.dark };
  w.in('hB', () => {
    w.room('office-hB', 65, 69, 2.5, 42.5, 0, H, { space: 'office-hall' });
    straight(w, p[2], (L) => {
      w.floor(0, L, -W + 0.25, W - 0.25, 0, m.vinyl);
      for (const s of [-1, 1]) {
        const e = [Math.min(s * W, s * (W - 0.25)), Math.max(s * W, s * (W - 0.25))];
        w.floor(0, L, e[0], e[1], 0, m.lampWarm);
        w.panel([L / 2, 0.02, s * (W - 0.12)], [0, 0, 0.11], [L / 2, 0, 0], [3.4, 2.4, 1.3], { far: 40 });
        w.box(0, L, 0, 0.22, s > 0 ? W - 0.04 : -W, s > 0 ? W : -W + 0.04, m.frame, { small: true });
        w.box(0, L, 2.3, H, s > 0 ? W - 0.06 : -W, s > 0 ? W : -W + 0.06, m.frame, { small: true });
        for (let i = 0; i <= 12; i += 1) w.box((i * L) / 12 - 0.035, (i * L) / 12 + 0.035, 0.22, 2.3, s > 0 ? W - 0.09 : -W, s > 0 ? W : -W + 0.09, m.frame, { small: true });
        w.tube([0, 1.02, s * (W - 0.13)], [L, 1.02, s * (W - 0.13)], 0.022, m.steel, 6, { step: 5 });
        for (let i = 0; i < 3; i += 1) w.panel([(i + 0.5) * (L / 3), 1.3, s * (W + 0.02)], s > 0 ? [0, 1, 0] : [L / 6, 0, 0], s > 0 ? [L / 6, 0, 0] : [0, 1, 0], NIGHT.map((v) => v * 1.1), { far: 8 });
      }
      w.ceil(0, L, -W, W, H, m.wood);
      for (let i = 0; i < 6; i += 1) hallLamp(w, 2.5 + i * 5, 0, { a: 0.09, b: 0.7, mat: m.lampWarm, light: WARM.map((v) => v * 1.3) });
      w.sign(3.5, 0.004, 0, 2.6, 0.7, -PI / 2, '연결 통로  뛰지 마시오', { style: 'floor', flat: true });
    });
    bend(w, p[3], { floor: m.vinyl, low: m.concrete, wall: m.plaster, ceil: m.ceil }, { lamps: [0.5], light: WARM.map((v) => v * 2), mat: m.lampWarm });
    w.probe('hB', 65.4, 72, 3, 42, 1.6);
  });
  w.data.bridge = { x: 67, z0: 5.5, L: 30, W, y0: 0.22, y1: 2.3 };
  // ---------- C: half finished
  const C = { floor: m.concrete, low: m.plaster, wall: m.board, ceil: m.concrete, skirt: false };
  w.in('hC', () => {
    w.room('office-hC', 69, 105, 38.5, 42.5, 0, H, { space: 'office-hall' });
    straight(w, p[4], (L) => {
      tube(w, L, C);
      // studs where the boards are missing
      for (const [s, side] of [[4.5, -1], [12, 1], [19, -1]]) {
        w.at(s, 0, side * (W - 0.005), side > 0 ? PI : 0, () => {
          w.box(-0.9, 0.9, 0.1, 2.3, 0, 0.012, m.dark, { small: true });
          for (let i = 0; i < 5; i += 1) w.box(-0.9 + i * 0.43, -0.9 + i * 0.43 + 0.06, 0.1, 2.3, 0.012, 0.05, m.duct, { small: true });
          w.box(-0.7, 0.75, 1.1, 1.14, 0.03, 0.06, m.red, { small: true });
        });
      }
      // ducts under the ceiling, a string of work lamps
      w.box(0, L, H - 0.34, H - 0.02, -W + 0.15, -W + 0.75, m.duct, { r: 0.03, skip: '+y' });
      for (let i = 0; i < 6; i += 1) w.box(2 + i * 4.4, 2.08 + i * 4.4, H - 0.36, H - 0.01, -W + 0.13, -W + 0.77, m.steel, { small: true });
      for (let i = 0; i < 5; i += 1) {
        const s = 2.6 + i * 5.2;
        w.tube([s, H, 0.5], [s, H - 0.35, 0.5], 0.008, m.black, 4, { step: 9 });
        w.ball(s, H - 0.42, 0.5, 0.06, 0.08, 0.06, m.lampWarm, 8);
        w.bulb([s, H - 0.42, 0.5], 0.06, [330, 226, 120], { far: 10 });
        w.glow(s, H - 0.42, 0.5, 0.9, '#ffc777', 0.5);
      }
      for (const [s, u] of [[7.5, -1.55], [15.5, 1.55]]) {
        // stack of plaster boards against the wall
        w.at(s, 0, u, 0, () => w.box(-1.1, 1.1, 0, 0.5, -0.38, 0.38, m.board, { r: 0.01, skip: '-y' }));
      }
      w.sign(1.4, 1.5, -W + 0.015, 1.2, 0.8, '+z', '공사 중\n불편을 드려\n죄송합니다', { style: 'warn' });
      w.sign(22.5, 1.55, W - 0.015, 1.3, 0.7, '-z', '10월 완공 예정', { style: 'warn' });
      w.sign(10.5, 1.45, W - 0.015, 0.9, 0.6, '-z', '페인트\n안 말랐음', { style: 'note' });
    });
    bend(w, p[5], C, { lamps: [0.5], light: WARM.map((v) => v * 2), mat: m.lampWarm });
    w.probe('hC', 69.4, 104.6, 35.8, 42.2, 1.6);
  });
  // ---------- D: where the parcels go
  const D = { floor: m.vinyl, low: m.wains, wall: m.wallCool, ceil: m.ceil, rail: m.alu };
  w.in('hD', () => {
    w.room('office-hD', 101, 105, 8.5, 38.5, 0, H, { space: 'office-hall' });
    straight(w, p[6], (L) => {
      tube(w, L, D);
      for (const s of [3, 9, 15]) hallLamp(w, s, 0, s === 9 ? { off: true, mat: m.lampOff } : {});
      // shelves of parcels along the left, more on the floor
      for (let i = 0; i < 4; i += 1) {
        w.at(2.6 + i * 2.2, 0, -W, 0, () => {
          for (const y of [0.05, 0.75, 1.45]) w.box(-1.0, 1.0, y, y + 0.035, 0, 0.4, m.steel, { small: true });
          for (const x of [-1.0, 0.97]) for (const z of [0.01, 0.37]) w.box(x, x + 0.03, 0, 2.1, z, z + 0.03, m.steel, { small: true });
          for (const y of [0.085, 0.785, 1.485]) for (let k = 0; k < 3; k += 1) parcel(w, -0.64 + k * 0.62, y, 0.2, 0.4 + rnd() * 0.14, 0.28 + rnd() * 0.22, 0.32, (rnd() - 0.5) * 0.2, k % 2 ? m.kraft : m.kraft2);
        });
      }
      wallDoor(w, 13.4, -1, '문서고', { window: m.black });
      wallDoor(w, 5.0, 1, '휴게실', { window: m.black });
      wallDoor(w, 16.5, 1, '계단', { mat: m.green, window: m.lampOn });
      w.box(16.0, 17.0, 2.2, 2.42, W - 0.06, W, m.exit, { small: true });
      w.sign(16.5, 2.31, W - 0.064, 0.96, 0.2, '-z', '비상구', { style: 'exit' });
      w.panel([16.5, 2.3, W - 0.08], [0, 0.1, 0], [0.48, 0, 0], [1.2, 9, 4], { far: 8 });
      board(w, 10.2, 1, ['찾아가세요', '택배 (3주째)']);
    });
    bend(w, p[7], D);
    w.probe('hD', 101.4, 108, 8.9, 38, 1.6);
  });
  // ---------- E: the last few metres, then the hall in front of the lift
  const E = { floor: m.stone, low: m.woodDark, wall: m.wall, ceil: m.ceil, rail: m.alu };
  w.in('hE', () => {
    w.room('office-hE', 105, 116, 8.5, 12.5, 0, H, { space: 'office-hall' });
    w.at(108, 0, 10.5, 0, () => {
      tube(w, 8, E);
      hallLamp(w, 2.2, 0, { mat: m.lampWarm, light: WARM.map((v) => v * 1.6) });
      hallLamp(w, 6.4, 0, { mat: m.lampWarm, light: WARM.map((v) => v * 1.6) });
      wallDoor(w, 3.4, -1, '전산실', { window: m.screen });
      wallDoor(w, 4.6, 1, '임원 휴게실', {});
    });
    w.probe('hE', 105.4, 115.6, 8.9, 12.1, 1.6);
  });
}

function vending(w) {
  w.box(-0.42, 0.42, 0, 1.85, -0.24, 0.3, m.red, { r: 0.03, skip: '-y' });
  w.box(-0.36, 0.16, 0.75, 1.72, 0.3, 0.306, m.lampOn, { small: true });
  for (let k = 0; k < 3; k += 1) for (let i = 0; i < 4; i += 1) w.cyl(-0.28 + i * 0.125, 0.315, 0.82 + k * 0.3, 1.02 + k * 0.3, 0.04, [m.coral, m.blue, m.green, m.mustard, m.white, m.violet][(i + k * 2) % 6], 7, { step: 9 });
  w.box(-0.36, 0.2, 0.18, 0.42, 0.3, 0.306, m.black, { small: true });
  w.box(0.22, 0.36, 1.1, 1.5, 0.3, 0.31, m.dark, { small: true });
  w.panel([-0.1, 1.2, 0.34], [0.24, 0, 0], [0, 0.45, 0], [4.5, 4.3, 4], { far: 5 });
}

/** A notice board on the wall of a straight. */
function board(w, s, side, lines) {
  const { W } = HALL;
  w.at(s, 0, side * W, side > 0 ? PI : 0, () => {
    w.box(-0.75, 0.75, 1.0, 1.95, 0, 0.03, m.woodDark, { skip: '-z', d: 6 });
    w.box(-0.7, 0.7, 1.05, 1.9, 0.03, 0.034, m.kraft, { small: true });
    w.sign(0, 1.74, 0.036, 1.1, 0.22, '+z', lines[0], { style: 'team' });
    w.sign(0, 1.36, 0.036, 0.6, 0.42, '+z', lines[1], { style: 'paper' });
  });
}

// ==================================================================== lift and landings

function lift(w) {
  const { X0, X1, Z0, Z1, H, DZ, DH } = LIFT;
  w.in('cab', () => {
    w.room('office-lift', X0, X1, Z0, Z1, 0, H);
    const xf = 122.3;
    w.floor(xf, X1, Z0, Z1, 0, M('#7d6f62', { pattern: 'speckle', gloss: 0.5 }));
    w.floor(122, xf, DZ[0], DZ[1], 0, m.steel);
    w.ceil(xf, X1, Z0, Z1, H, m.steel);
    // front with the doorway; the other three: steel below, mirror above
    w.wallX(xf, Z0, Z1, 0, H, 1, m.steel, [[DZ[0], DZ[1], 0, DH]]);
    for (const z of DZ) w.wallZ(z, 122.0, xf, 0, DH, z === DZ[0] ? 1 : -1, m.alu);
    w.ceil(122.0, xf, DZ[0], DZ[1], DH, m.alu);
    w.wallZ(Z0, xf, X1, 0, 0.78, 1, m.woodDark);
    w.wallZ(Z0, xf, X1, 0.78, H, 1, m.steel);
    w.wallZ(Z1, xf, X1, 0, 0.78, -1, m.woodDark);
    w.wallZ(Z1, xf, X1, 0.78, H, -1, m.steel);
    w.wallX(X1, Z0, Z1, 0, 0.62, -1, m.woodDark);
    w.wallX(X1, Z0, Z1, 0.62, H, -1, m.steel, [[Z0 + 0.25, Z1 - 0.25, 0.7, 2.35]]);
    // seams of the panels
    for (let i = 1; i < 4; i += 1) for (const [z, s] of [[Z0, 1], [Z1, -1]]) w.box(xf + (i * (X1 - xf)) / 4 - 0.006, xf + (i * (X1 - xf)) / 4 + 0.006, 0.78, H, s > 0 ? z : z - 0.006, s > 0 ? z + 0.006 : z, m.frame, { small: true });
    // frame of the mirror
    for (const [y0, y1, a, b] of [[0.66, 0.7, Z0 + 0.21, Z1 - 0.21], [2.35, 2.39, Z0 + 0.21, Z1 - 0.21], [0.7, 2.35, Z0 + 0.21, Z0 + 0.25], [0.7, 2.35, Z1 - 0.25, Z1 - 0.21]]) w.box(X1 - 0.02, X1, y0, y1, a, b, m.alu, { small: true });
    // handrail on three sides: a step up for whoever wants to jump from it
    w.tube([xf + 0.3, 0.9, Z0 + 0.09], [X1 - 0.09, 0.9, Z0 + 0.09], 0.026, m.alu, 8, { step: 2 });
    w.tube([xf + 0.3, 0.9, Z1 - 0.09], [X1 - 0.09, 0.9, Z1 - 0.09], 0.026, m.alu, 8, { step: 2 });
    w.tube([X1 - 0.09, 0.9, Z0 + 0.09], [X1 - 0.09, 0.9, Z1 - 0.09], 0.026, m.alu, 8, { step: 2 });
    for (let i = 0; i < 5; i += 1) for (const z of [Z0, Z1]) {
      const x = xf + 0.5 + i * 0.95;
      w.box(x - 0.015, x + 0.015, 0.86, 0.9, z === Z0 ? z : z - 0.1, z === Z0 ? z + 0.1 : z, m.alu, { small: true });
    }
    w.solid(xf + 0.3, X1, Z0, Z0 + 0.13, { top: 0.92, stuff: 'metal' });
    w.solid(xf + 0.3, X1, Z1 - 0.13, Z1, { top: 0.92, stuff: 'metal' });
    w.solid(X1 - 0.13, X1, Z0, Z1, { top: 0.92, stuff: 'glass' });
    // lamps: a frame of light under the ceiling
    const zc = (Z0 + Z1) / 2, xc = (xf + X1) / 2;
    for (const s of [-1, 1]) {
      w.box(xc - 1.7, xc + 1.7, H - 0.02, H - 0.001, zc + s * 1.35 - 0.11, zc + s * 1.35 + 0.11, m.lampWarm, { small: true, skip: '+y' });
      w.panel([xc, H - 0.025, zc + s * 1.35], [1.65, 0, 0], [0, 0, 0.1], [8.6, 7.4, 5.8], { far: 9 });
    }
    // over the doors: floor and load
    w.box(xf, xf + 0.05, 2.17, 2.55, zc - 1.0, zc + 1.0, m.black, { r: 0.02, small: true });
    w.sign(xf + 0.054, 2.36, zc + 0.68, 0.52, 0.32, '+x', '9', { style: 'clock', slot: 'floor' });
    w.sign(xf + 0.054, 2.36, zc - 0.28, 1.3, 0.32, '+x', '3명 / 정원 8명', { style: 'load', slot: 'load' });
    // buttons on the left as one looks at the doors from inside
    w.box(xf, xf + 0.03, 0.85, 1.75, Z1 - 0.72, Z1 - 0.42, m.alu, { r: 0.01, small: true });
    w.sign(xf + 0.034, 1.67, Z1 - 0.57, 0.26, 0.1, '+x', '정원 8명', { style: 'plate2' });
    w.mark('buttons', xf + 0.034, Z1 - 0.57, 0);
    w.sign(xf + 0.012, 1.45, Z0 + 0.52, 0.56, 0.4, '+x', '오늘의 날씨\n영하 6도', { style: 'tv', slot: 'tv' });
    w.box(xf, xf + 0.01, 1.22, 1.68, Z0 + 0.2, Z0 + 0.84, m.black, { small: true });
    w.sign(xf + 0.012, 0.98, Z0 + 0.52, 0.46, 0.3, '+x', '승강기 안에서\n뛰지 마세요', { style: 'note' });
    w.probe('cab', xf + 0.2, X1 - 0.2, Z0 + 0.2, Z1 - 0.2, 1.1);
  });
}

/** What every floor has in front of the lift. o: { wall, low, floor, name, dark } */
function landing(w, id, o, body) {
  const { X0, X1, Z0, Z1, H } = LAND;
  const { DZ, DH } = LIFT;
  const z0 = FLOOR_Z[id] ?? 0;
  const xw = 122.0;
  w.in(id, () => w.at(0, 0, z0, 0, () => {
    w.room(`office-${id}`, X0, X1, Z0, Z1, 0, H, { z0, space: id === 'f9' ? 'office-hall' : undefined });
    w.floor(X0, xw, Z0, Z1, 0, o.floor);
    w.ceil(X0, xw, Z0, Z1, H, o.ceil ?? m.ceil);
    w.wallX(xw, Z0, Z1, 0, H, -1, o.wall, [[DZ[0], DZ[1], 0, DH]]);
    w.wallZ(Z0, X0, xw, 0, 0.95, 1, o.low);
    w.wallZ(Z0, X0, xw, 0.95, H, 1, o.wall);
    w.wallZ(Z1, X0, xw, 0, 0.95, -1, o.low);
    w.wallZ(Z1, X0, xw, 0.95, H, -1, o.wall);
    const back = id === 'f9' ? [[8.5, 12.5, 0, 2.5]] : [];
    w.wallX(X0, Z0, Z1, 0, H, 1, o.wall, back);
    // steel round the lift, the button, the number
    for (const z of DZ) w.box(xw - 0.05, xw, 0, DH + 0.08, z === DZ[0] ? z - 0.12 : z, z === DZ[0] ? z : z + 0.12, m.steel, { small: true });
    w.box(xw - 0.05, xw, DH, DH + 0.08, DZ[0], DZ[1], m.steel, { small: true });
    w.box(xw - 0.03, xw, 1.0, 1.3, DZ[1] + 0.3, DZ[1] + 0.44, m.alu, { small: true });
    w.box(xw - 0.035, xw - 0.03, 1.12, 1.18, DZ[1] + 0.34, DZ[1] + 0.4, m.led, { small: true });
    if (o.name) w.sign(X0 + 0.02, 1.62, (Z0 + Z1) / 2 + (id === 'f9' ? 2.4 : 0), id === 'f9' ? 0.9 : 2.6, 0.8, '+x', o.name, { style: o.style ?? 'big', slot: `name_${id}` });
    body();
  }));
  w.in(id, () => w.probe(id, X0 + 0.4, X1 - 0.4, z0 + Z0 + 0.4, z0 + Z1 - 0.4, 1.3));
}

function floors(w) {
  const { X0, Z0, Z1, H } = LAND;
  const zc = 10.5;
  const lampAt = (x, z, on, rgb, a = 0.6, b = 0.3) => {
    w.box(x - a, x + a, H - 0.02, H - 0.001, z - b, z + b, on, { small: true, skip: '+y' });
    if (rgb) w.panel([x, H - 0.025, z], [a, 0, 0], [0, 0, b], rgb, { far: 10 });
  };
  landing(w, 'f9', { floor: m.stone, wall: m.wall, low: m.woodDark, name: '9' }, () => {
    lampAt(119, 9.2, m.lampWarm, WARM.map((v) => v * 1.1));
    lampAt(119, 11.8, m.lampWarm, WARM.map((v) => v * 1.1));
    plant(w, 121.4, 7.8, 1.6, { r: 0.22, n: 14 });
    w.sign(121.985, 2.38, zc, 2.0, 0.22, '-x', '점검 중 아님', { style: 'note' });
  });
  // 8: nobody here has gone home for three days
  landing(w, 'f8', { floor: m.carpet, wall: m.wallCool, low: m.wains, name: '8  연구소' }, () => {
    lampAt(118, 9, m.lampOff, null);
    for (const z of [8.2, 12.7]) {
      w.at(117.2, 0, z, PI / 2, () => {
        desk(w, { text: '빌드 실패', notes: 4 });
        w.at(0.1, 0, 0.7, 0.4, () => chair(w, m.skirt, { blanket: m.pink }));
      });
      w.solid(116.8, 117.6, z - 0.72, z + 0.72, { top: 0.76, stuff: 'wood' });
    }
    w.panel([117.6, 1.3, zc], [0, 0, 2.2], [0, 0.4, 0], [1.2, 1.9, 3.2], { far: 9 });
    for (let i = 0; i < 9; i += 1) w.cyl(120.9 + (i % 3) * 0.1, 7.6 + Math.floor(i / 3) * 0.1, 0, 0.13, 0.035, pick([m.red, m.white, m.mustard]), 7, { step: 9 });
    w.sign(119, 1.6, Z0 + 0.015, 1.7, 0.5, '+z', '취침 금지', { style: 'note' });
  });
  // 7: the ones on their way to the second round
  landing(w, 'f7', { floor: m.vinyl, wall: M('#e9c9a0'), low: m.coral, name: '7  영업 3팀' }, () => {
    lampAt(118.4, 9.4, m.lampWarm, WARM.map((v) => v * 1.25));
    lampAt(120.2, 11.8, m.lampWarm, WARM.map((v) => v * 1.25));
    w.sign(X0 + 0.025, 2.3, zc, 3.4, 0.36, '+x', '송년회 7층  1차', { style: 'party', slot: 'party' });
    for (let i = 0; i < 9; i += 1) w.ball(X0 + 0.14, 2.42 - Math.sin((i / 8) * PI) * 0.16, Z0 + 0.7 + i * 0.68, 0.09, 0.11, 0.09, [m.red, m.yellow, m.teal, m.pink][i % 4], 7);
    for (let i = 0; i < 8; i += 1) w.cyl(117 + (i % 4) * 0.12, Z1 - 0.3 - Math.floor(i / 4) * 0.12, 0, 0.26, 0.036, m.green, 7, { step: 9, r1: 0.02 });
  });
  // 6: parcels
  landing(w, 'f6', { floor: m.concrete, wall: m.wall, low: m.cab2, name: '6  총무팀' }, () => {
    lampAt(118.6, 10.5, m.lampOn, COOL.map((v) => v * 1.4));
    for (let i = 0; i < 12; i += 1) parcel(w, 116.6 + (i % 3) * 0.62, Math.floor(i / 6) * 0.44, (i % 6 < 3 ? Z0 + 0.4 : Z1 - 0.4), 0.56, 0.42, 0.5, (rnd() - 0.5) * 0.3, i % 2 ? m.kraft : m.kraft2);
    w.solid(116.2, 118.2, Z0, Z0 + 0.7, { top: 0.88, stuff: 'soft' });
    w.solid(116.2, 118.2, Z1 - 0.7, Z1, { top: 0.88, stuff: 'soft' });
  });
  // 5: the café
  landing(w, 'f5', { floor: m.wood, wall: M('#b7c6b4'), low: m.woodDark, name: '5  사내 카페' }, () => {
    for (const z of [8.7, 12.3]) {
      w.tube([118.6, H, z], [118.6, 2.1, z], 0.008, m.black, 4, { step: 9 });
      w.cyl(118.6, z, 1.95, 2.12, 0.2, m.mustard, 12, { r1: 0.05, step: 9 });
      w.ball(118.6, 1.94, z, 0.07, 0.06, 0.07, m.lampWarm, 8);
      w.bulb([118.6, 1.9, z], 0.07, [380, 262, 140], { far: 10 });
    }
    w.at(116.9, 0, 10.5, PI / 2, () => {
      w.box(-1.6, 1.6, 0, 1.02, -0.3, 0.3, m.woodDark, { r: 0.02, skip: '-y' });
      w.box(-1.65, 1.65, 1.02, 1.07, -0.34, 0.34, m.stone, { r: 0.012 });
      w.box(-0.9, -0.3, 1.07, 1.5, -0.2, 0.2, m.steel, { r: 0.03 });
      for (let i = 0; i < 5; i += 1) w.cyl(0.2 + i * 0.13, 0, 1.07, 1.2, 0.04, m.paper, 7, { step: 9 });
    });
    w.solid(116.4, 117.4, 8.8, 12.2, { top: 1.07, stuff: 'wood' });
  });
  // F: nobody works here. Nobody.
  landing(w, 'fF', { floor: m.concrete, wall: M('#7d858a'), low: M('#5e666c'), ceil: m.concrete, name: '4 F', style: 'old' }, () => {
    w.box(118.0, 118.5, H - 0.02, H - 0.001, 10.2, 10.8, m.exit, { small: true, skip: '+y' });
    w.panel([118.2, H - 0.03, 10.5], [0.2, 0, 0], [0, 0, 0.25], [0.5, 2.6, 1.3], { far: 8 });
    w.at(117, 0, 8.3, 0.7, () => chair(w, m.skirt));
    w.at(120.6, 0, 12.9, 2.4, () => chair(w, m.skirt));
    for (const [x, z] of [[116.8, 13.1], [120.9, 7.8]]) w.box(x - 0.35, x + 0.35, 0, 1.15, z - 0.3, z + 0.3, m.cab2, { r: 0.02, skip: '-y' });
  });
  // 3: the new ones, all in a row
  landing(w, 'f3', { floor: m.vinyl, wall: m.wall, low: m.blue, name: '3  교육장' }, () => {
    lampAt(118.4, 9.2, m.lampOn, COOL.map((v) => v * 1.3));
    lampAt(118.4, 11.8, m.lampOn, COOL.map((v) => v * 1.3));
    w.sign(X0 + 0.025, 2.28, zc, 4.2, 0.4, '+x', '신입사원 연수 환영합니다', { style: 'party', slot: 'newbies' });
  });
  // 2: the canteen, chairs already up
  landing(w, 'f2', { floor: m.tile, wall: M('#d9d3b5'), low: m.green, name: '2  구내식당' }, () => {
    lampAt(118.6, 10.5, m.lampOn, COOL.map((v) => v * 1.3));
    w.sign(119, 1.65, Z0 + 0.015, 1.9, 0.9, '+z', '내일 메뉴\n제육 또는 제육', { style: 'paper' });
    for (const z of [7.9, 13.1]) {
      w.box(116.4, 118.0, 0.7, 0.75, z - 0.4, z + 0.4, m.desk, { r: 0.015 });
      for (const x of [116.6, 117.8]) w.cyl(x, z, 0, 0.7, 0.03, m.steel, 7, { step: 9 });
      w.solid(116.3, 118.1, z - 0.42, z + 0.42, { top: 0.75, stuff: 'wood' });
    }
  });
}

/** Under the building: the lift always goes there first. A car parked far too near. */
function basement(w) {
  const { X0, Z0, Z1, H } = LAND;
  const zc = 10.5;
  landing(w, 'fB', { floor: M('#5f8478', { pattern: 'speckle', gloss: 0.55 }), wall: m.concrete, low: m.yellow, ceil: m.concrete, name: 'B1  주차장' }, () => {
    for (const z of [8.4, 12.6]) {
      w.box(119.6, 120.8, H - 0.09, H - 0.05, z - 0.05, z + 0.05, m.lampOn, { small: true, skip: '+y' });
      w.panel([120.2, H - 0.1, z], [0.6, 0, 0], [0, 0, 0.06], COOL.map((v) => v * 4.4), { far: 9 });
    }
    w.box(X0, 121.9, H - 0.42, H - 0.22, 8.95, 9.15, m.duct, { r: 0.05, skip: '+y' });
    w.box(X0, 121.9, H - 0.36, H - 0.26, 11.9, 12.0, m.red, { r: 0.03, skip: '+y' });
    for (const z of [8.2, 12.85]) w.floor(116.1, 118.6, z - 0.05, z + 0.05, 0.004, m.white);
    w.at(117.35, 0, zc, PI / 2, () => {
      const paint = M('#b9402f', { gloss: 0.5 }), glass = M('#1f2a38', { gloss: 0.7 });
      w.box(-2.0, 2.0, 0.26, 0.78, -0.82, 0.82, paint, { r: 0.17 });
      w.box(-1.15, 0.95, 0.72, 1.28, -0.7, 0.7, glass, { r: 0.2 });
      w.box(-1.0, 0.8, 1.2, 1.3, -0.62, 0.62, paint, { r: 0.05 });
      for (const x of [-1.25, 1.25]) for (const z of [-0.76, 0.76]) {
        w.tube([x, 0.3, z - 0.09], [x, 0.3, z + 0.09], 0.3, m.black, 14, { step: 9 });
        w.tube([x, 0.3, z - 0.1], [x, 0.3, z + 0.1], 0.16, m.steel, 10, { step: 9 });
      }
      for (const z of [-0.55, 0.55]) {
        w.box(1.96, 2.02, 0.5, 0.64, z - 0.16, z + 0.16, m.white, { r: 0.02, small: true });
        w.box(-2.02, -1.96, 0.5, 0.64, z - 0.16, z + 0.16, m.red, { r: 0.02, small: true });
      }
      w.box(-0.55, -0.25, 1.31, 1.35, 0.1, 0.3, m.white, { small: true });
    });
    w.solid(116.45, 118.25, 8.45, 12.55, { top: 1.3, stuff: 'car' });
    w.sign(119, 1.62, Z0 + 0.015, 1.7, 0.6, '+z', '이중 주차\n전화 안 받음', { style: 'warn' });
    void Z1;
  });
}

// ==================================================================== ground floor

function lobby(w) {
  const { X0, X1, Z0, Z1, H } = LOBBY;
  const { DZ, DH } = LIFT;
  const zz = FLOOR_Z.f1;
  const zc = 10.5;
  const xw = 122.0;
  w.in('f1', () => w.at(0, 0, zz, 0, () => {
    w.room('office-f1', X0, X1, Z0, Z1, 0, H, { z0: zz });
    w.floor(X0, xw, Z0, Z1, 0, m.stone);
    w.ceil(X0, xw, Z0, Z1, H, m.ceil);
    w.wallX(xw, Z0, Z1, 0, H, -1, m.stone, [[DZ[0], DZ[1], 0, DH]]);
    w.wallZ(Z0, X0, xw, 0, H, 1, m.wood);
    w.wallZ(Z1, X0, xw, 0, H, -1, m.stone);
    // the front: glass from floor to ceiling, the revolving door in the middle
    for (let i = 0; i <= 8; i += 1) {
      const z = Z0 + (i * (Z1 - Z0)) / 8;
      if (Math.abs(z - zc) < 1.5) continue;
      w.box(X0 - 0.06, X0 + 0.06, 0, H, z - 0.04, z + 0.04, m.frame, { small: true });
    }
    w.box(X0 - 0.06, X0 + 0.06, 2.5, 2.62, Z0, Z1, m.frame, { small: true });
    w.box(X0 - 0.06, X0 + 0.06, H - 0.2, H, Z0, Z1, m.frame, { small: true });
    revolving(w, X0, zc);
    w.solid(X0, X0 + 1.0, zc - 1.62, zc - 1.2, { top: 2.6, stuff: 'glass' });
    w.solid(X0, X0 + 1.0, zc + 1.2, zc + 1.62, { top: 2.6, stuff: 'glass' });
    // three lifts, ours is the middle one
    for (const s of [-1, 1]) {
      const z = zc + s * 4.2;
      w.box(xw - 0.04, xw, 0, DH, z - 1.0, z + 1.0, m.steel, { small: true, skip: '-y+x' });
      w.box(xw - 0.045, xw - 0.04, 0, DH, z - 0.008, z + 0.008, m.dark, { small: true });
      w.box(xw - 0.07, xw, DH, DH + 0.1, z - 1.1, z + 1.1, m.alu, { small: true });
      w.sign(xw - 0.05, 2.5, z, 0.7, 0.3, '-x', s < 0 ? '점검 중' : '9', { style: s < 0 ? 'red' : 'clock' });
    }
    for (const z of DZ) w.box(xw - 0.05, xw, 0, DH + 0.08, z === DZ[0] ? z - 0.12 : z, z === DZ[0] ? z : z + 0.12, m.alu, { small: true });
    w.box(xw - 0.05, xw, DH, DH + 0.08, DZ[0], DZ[1], m.alu, { small: true });
    w.sign(xw - 0.02, 3.4, zc, 5.4, 0.9, '-x', '출구 ↓', { style: 'big' });
    // lamps
    for (const [x, z] of [[118, 7], [118, 14], [112, 7], [112, 14], [105, 7], [105, 14]]) {
      w.cyl(x, z, H - 0.02, H - 0.001, 0.4, m.lampWarm, 16, { step: 9 });
      w.panel([x, H - 0.03, z], [0.34, 0, 0], [0, 0, 0.34], [24, 18.5, 12.4], { far: 16 });
    }
    // the gates: a row of posts with flaps between
    const gx = 113;
    for (let i = 0; i <= 5; i += 1) {
      const z = 6.5 + i * 1.6;
      w.box(gx - 0.75, gx + 0.75, 0, 0.98, z - 0.14, z + 0.14, m.steel, { r: 0.05, skip: '-y' });
      w.box(gx - 0.72, gx + 0.72, 0.98, 1.0, z - 0.1, z + 0.1, m.black, { small: true });
      w.box(gx + 0.5, gx + 0.68, 1.0, 1.012, z - 0.07, z + 0.07, m.ledG, { small: true });
      w.solid(gx - 0.75, gx + 0.75, z - 0.14, z + 0.14, { top: 1.0, stuff: 'gate', stand: 1.0 });
    }
    w.box(gx - 0.04, gx + 0.04, 0, 1.0, Z0, 6.36, m.frost, { d: 5 });
    w.box(gx - 0.04, gx + 0.04, 0, 1.0, 14.64, Z1, m.frost, { d: 5 });
    w.solid(gx - 0.06, gx + 0.06, Z0, 6.4, { top: 1.0, stuff: 'glass', stand: false });
    w.solid(gx - 0.06, gx + 0.06, 14.6, Z1, { top: 1.0, stuff: 'glass', stand: false });
    for (let i = 0; i < 5; i += 1) w.mark('gate', gx, 7.3 + i * 1.6 - zz, 0);
    // the desk of the guard
    w.at(110.2, 0, 5.0, 0, () => {
      w.box(-1.4, 1.4, 0, 1.02, -0.3, 0.3, m.woodDark, { r: 0.03, skip: '-y' });
      w.box(-1.45, 1.45, 1.02, 1.08, -0.36, 0.36, m.stone, { r: 0.012 });
      w.sign(0, 0.62, 0.305, 1.5, 0.36, '+z', '방문증 반납', { style: 'plate2' });
      monitor(w, 0.7, -0.05, null, { yaw: PI });
      plantSmall(w, -1.1, 1.08, 0);
    });
    w.solid(108.7, 111.7, 4.6, 5.4, { top: 1.08, stuff: 'wood' });
    // the tree everybody walks past
    w.at(106.2, 0, 14.8, 0, () => xmas(w, 3.3));
    w.solid(105.3, 107.1, 13.9, 15.7, { top: 3, stuff: 'soft', stand: false });
    // sofas
    w.at(104.0, 0, 5.2, 0, () => {
      w.box(-1.2, 1.2, 0.12, 0.42, -0.4, 0.4, m.teal, { r: 0.05 });
      w.box(-1.2, 1.2, 0.42, 0.84, -0.42, -0.2, m.teal, { r: 0.05 });
    });
    w.solid(102.8, 105.2, 4.75, 5.65, { top: 0.5, stand: 0.42, stuff: 'soft' });
    plant(w, 121.2, 4.2, 2.0, { r: 0.28, n: 16 });
    plant(w, 121.2, 16.8, 2.0, { r: 0.28, n: 16 });
    for (const z of [8.2, 12.8]) w.sign(X0 + 2.2, 0.004, z, 1.5, 0.5, PI / 2, '회전문', { style: 'floor', flat: true });
    // the ordinary door next to it: locked, as always
    w.box(X0 - 0.03, X0 + 0.03, 0, 2.5, 12.5, 12.56, m.alu, { small: true });
    w.box(X0 + 0.03, X0 + 0.1, 0.95, 1.05, 12.7, 13.5, m.steel, { small: true });
    w.sign(X0 + 0.07, 1.5, 13.1, 0.9, 0.5, '+x', '고장\n회전문 이용', { style: 'note' });
    w.probe('f1', X0 + 0.6, X1 - 0.6, zz + Z0 + 0.6, zz + Z1 - 0.6, 1.8);
  }));
  // ---------------- outside
  w.in('out', () => w.at(0, 0, zz, 0, () => {
    w.room('office-out', 86, X0, 2, 19, 0, null, { z0: zz });
    w.floor(94, X0, 2, 19, 0, m.paving);
    w.floor(84, 94, 2, 19, -0.14, m.asphalt);
    w.wallX(94, 2, 19, -0.14, 0, -1, m.concrete);
    w.box(93.8, 94, 0, 0.02, 2, 19, m.concrete, { small: false });
    // shovelled snow along the kerb and round the trees
    for (let i = 0; i < 9; i += 1) w.ball(93.9 + rnd() * 0.3, 0, 2.6 + i * 1.95, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.1, 0.8, m.snow, 9, { from: 0.5 });
    for (const z of [4.2, 16.4]) {
      w.cyl(95.4, z, 0, 2.6, 0.13, m.trunk, 9, { r1: 0.09, step: 1.4 });
      for (let i = 0; i < 6; i += 1) {
        const a = i * 1.05;
        w.tube([95.4, 2.2 + (i % 3) * 0.2, z], [95.4 + Math.cos(a) * 1.1, 3.4 + (i % 2) * 0.4, z + Math.sin(a) * 1.1], 0.05, m.trunk, 5, { r1: 0.015, step: 9 });
      }
      for (let i = 0; i < 26; i += 1) {
        const a = i * 0.8, y = 0.4 + i * 0.09;
        w.ball(95.4 + Math.cos(a) * 0.16, y, z + Math.sin(a) * 0.16, 0.022, 0.022, 0.022, m.bulbs, 4);
      }
      w.bulb([95.1, 1.8, z], 0.12, [60, 42, 20], { far: 8 });
      w.glow(95.4, 1.7, z, 2.4, '#ffc46b', 0.3);
    }
    for (const z of [7.0, 14.6]) {
      w.cyl(94.6, z, 0, 4.4, 0.06, m.frame, 8, { step: 2 });
      w.tube([94.6, 4.4, z], [95.6, 4.55, z], 0.035, m.frame, 6, { step: 9 });
      w.box(95.3, 95.9, 4.48, 4.54, z - 0.1, z + 0.1, m.lampWarm, { small: true });
      w.panel([95.6, 4.46, z], [0.28, 0, 0], [0, 0, 0.1], [260, 178, 92], { far: 20 });
      w.glow(95.6, 4.45, z, 2.0, '#ffc46b', 0.5);
    }
    w.sign(97.0, 0.004, zc, 2.6, 0.8, PI / 2, '집 방향', { style: 'floor', flat: true });
    w.probe('out', 87, X0 - 0.4, zz + 3, zz + 18, 2);
  }));
}

/** The drum of the revolving door: two curved glass shells and a lid; the wings are a thing of their own. */
function revolving(w, x, z) {
  const r = 1.5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const a0 = s * (PI * 0.29 + (i / 6) * PI * 0.42), a1 = s * (PI * 0.29 + ((i + 1) / 6) * PI * 0.42);
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      if (i === 0 || i === 5) {
        const q = i === 0 ? p0 : p1;
        w.cyl(q[0], q[1], 0, 2.5, 0.035, m.alu, 7, { step: 2 });
      }
      w.tube([p0[0], 0.06, p0[1]], [p1[0], 0.06, p1[1]], 0.035, m.alu, 6, { step: 9 });
      w.tube([p0[0], 1.0, p0[1]], [p1[0], 1.0, p1[1]], 0.02, m.alu, 6, { step: 9 });
    }
  }
  const pts = Array.from({ length: 24 }, (_, i) => [x + Math.cos((i / 24) * PI * 2) * (r + 0.05), z - Math.sin((i / 24) * PI * 2) * (r + 0.05)]);
  w.slab(pts, 2.46, 2.66, m.alu);
  // seen from below
  for (let i = 0; i < 24; i += 1) {
    const p = pts[i], q = pts[(i + 1) % 24];
    w.tri([[x, 2.455, z], [p[0], 2.455, p[1]], [q[0], 2.455, q[1]]], [[0, -1, 0], [0, -1, 0], [0, -1, 0]], m.wall);
  }
  w.box(x - 0.2, x + 0.2, 2.44, 2.452, z - 0.2, z + 0.2, m.lampWarm, { small: true });
  w.panel([x, 2.435, z], [0.18, 0, 0], [0, 0, 0.18], [26, 20, 13], { far: 6 });
  w.sign(x + r + 0.052, 2.56, z, 1.3, 0.16, '+x', '회전문  한 칸에 한 명', { style: 'plate2' });
}

function xmas(w, h) {
  w.cyl(0, 0, 0, 0.34, 0.3, m.red, 12, { r1: 0.36, step: 9 });
  w.cyl(0, 0, 0.3, 0.7, 0.07, m.trunk, 7, { step: 9 });
  for (let k = 0; k < 4; k += 1) {
    const y = 0.55 + k * (h - 1.1) * 0.25, r = 0.92 - k * 0.2;
    w.cyl(0, 0, y, y + (h - 1.0) * 0.42, r, m.tree, 14, { r1: 0.06, step: 9 });
  }
  w.ball(0, h, 0, 0.12, 0.13, 0.12, m.bulbs, 8);
  w.glow(0, h, 0, 1.0, '#ffd98a', 0.5);
  for (let i = 0; i < 54; i += 1) {
    const t = i / 54;
    const a = i * 2.4;
    const y = 0.62 + t * (h - 0.95);
    const r = 0.94 * (1 - t) * 0.94 + 0.07;
    w.ball(Math.cos(a) * r, y, Math.sin(a) * r, 0.035, 0.035, 0.035, i % 4 === 0 ? m.bulbR : i % 7 === 0 ? m.bottle : m.bulbs, 5);
  }
  w.bulb([0.9, 1.4, 0], 0.12, [70, 48, 22], { far: 6 });
  w.bulb([-0.9, 1.4, 0], 0.12, [70, 48, 22], { far: 6 });
}

// ==================================================================== things that move

function things(w) {
  let k = 0;
  /** Its own chunk on its own bit of floor, far from everything, under a soft lamp of its own. */
  const thing = (id, fn, r = 1.2) => {
    const X = 20 + (k % 8) * 9, Z = -60 - Math.floor(k / 8) * 9;
    k += 1;
    w.data[`at_${id}`] = [X, Z];
    w.in('_ground', () => w.floor(X - r - 1, X + r + 1, Z - r - 1, Z + r + 1, 0, m.vinyl, { d: 1 }));
    w.in(id, () => w.at(X, 0, Z, 0, fn));
    w.in('_ground', () => {
      w.panel([X + 0.6, 3.2, Z + 0.8], [0.7, 0, 0], [0, 0, 0.7], [7.4, 7, 6.4], { far: 7 });
      w.panel([X - 2.6, 1.4, Z], [0, 0.8, 0], [0, 0, 0.8], [1.6, 1.8, 2.3], { far: 7 });
      w.panel([X + 2.6, 1.2, Z], [0, 0, 0.8], [0, 0.8, 0], [1.8, 1.6, 1.3], { far: 7 });
    });
  };
  // chairs look to +x: that is where they roll
  thing('chair', () => w.at(0, 0, 0, -PI / 2, () => chair(w, m.teal)));
  thing('chair2', () => w.at(0, 0, 0, -PI / 2, () => chair(w, m.coral)));
  thing('throne', () => w.at(0, 0, 0, -PI / 2, () => chair(w, m.leather, { high: true, s: 1.25 })));
  thing('wet', () => {
    for (const s of [-1, 1]) {
      const q = (y, o) => [s * (0.17 - y * 0.24 + o), y, 0];
      w.quad(s > 0 ? [q(0, 0)[0], 0, 0.17] : [q(0, 0)[0], 0, -0.17], s > 0 ? [q(0, 0)[0], 0, -0.17] : [q(0, 0)[0], 0, 0.17], s > 0 ? [q(0.66, 0)[0], 0.66, -0.12] : [q(0.66, 0)[0], 0.66, 0.12], s > 0 ? [q(0.66, 0)[0], 0.66, 0.12] : [q(0.66, 0)[0], 0.66, -0.12], m.yellow);
      w.quad(s > 0 ? [q(0, 0)[0] - 0.01, 0, -0.17] : [q(0, 0)[0] + 0.01, 0, 0.17], s > 0 ? [q(0, 0)[0] - 0.01, 0, 0.17] : [q(0, 0)[0] + 0.01, 0, -0.17], s > 0 ? [q(0.66, 0)[0] - 0.01, 0.66, 0.12] : [q(0.66, 0)[0] + 0.01, 0.66, -0.12], s > 0 ? [q(0.66, 0)[0] - 0.01, 0.66, -0.12] : [q(0.66, 0)[0] + 0.01, 0.66, 0.12], m.mustard);
    }
    w.sign(-0.105, 0.36, 0, 0.24, 0.34, '-x', '미끄럼\n주의', { style: 'warnbar', pitch: -0.35 });
    w.sign(0.105, 0.36, 0, 0.24, 0.34, '+x', '미끄럼\n주의', { style: 'warnbar', pitch: -0.35 });
  });
  thing('cooler', () => w.at(0, 0, 0, -PI / 2, () => cooler(w)));
  thing('copier', () => w.at(0, 0, 0, -PI / 2, () => copier(w)));
  thing('parcels', () => {
    parcel(w, -0.32, 0, -0.34, 0.62, 0.46, 0.6, 0.1);
    parcel(w, 0.34, 0, -0.3, 0.56, 0.4, 0.56, -0.12, m.kraft2);
    parcel(w, 0.0, 0, 0.36, 0.7, 0.5, 0.56, 0.05);
    parcel(w, -0.1, 0.48, -0.16, 0.58, 0.4, 0.5, 0.3, m.kraft2);
    parcel(w, 0.1, 0.5, 0.36, 0.46, 0.34, 0.42, -0.25);
    parcel(w, -0.02, 0.88, 0.02, 0.42, 0.3, 0.38, 0.6);
  });
  thing('box', () => parcel(w, 0, 0, 0, 0.5, 0.36, 0.42, 0));
  thing('box2', () => parcel(w, 0, 0, 0, 0.42, 0.3, 0.38, 0, m.kraft2));
  // the cleaning trolley: bag, bucket, mop
  thing('mopcart', () => {
    w.box(-0.5, 0.5, 0.12, 0.2, -0.28, 0.28, m.blue, { r: 0.02 });
    w.box(-0.48, -0.08, 0.2, 0.95, -0.26, 0.26, m.yellow, { r: 0.05 });
    w.cyl(0.24, 0, 0.2, 0.5, 0.17, m.red, 12, { r1: 0.2, step: 9 });
    w.cyl(0.24, 0, 0.47, 0.48, 0.18, m.bottle, 12, { step: 9 });
    w.tube([0.24, 0.4, 0.02], [0.05, 1.55, 0.1], 0.014, m.wood, 6, { step: 9 });
    for (const x of [-0.4, 0.4]) for (const z of [-0.22, 0.22]) w.tube([x, 0.06, z - 0.02], [x, 0.06, z + 0.02], 0.06, m.black, 9, { step: 9 });
    w.box(-0.52, -0.48, 0.2, 1.05, -0.28, -0.24, m.steel, { small: true });
    w.box(-0.52, -0.48, 0.2, 1.05, 0.24, 0.28, m.steel, { small: true });
    w.box(-0.52, -0.48, 1.03, 1.07, -0.28, 0.28, m.steel, { small: true });
  });
  // a hand truck with too many boxes on it
  thing('trolley', () => {
    w.box(-0.5, 0.5, 0.14, 0.19, -0.34, 0.34, m.blue, { r: 0.015 });
    for (const x of [-0.38, 0.38]) for (const z of [-0.26, 0.26]) w.tube([x, 0.07, z - 0.02], [x, 0.07, z + 0.02], 0.07, m.black, 9, { step: 9 });
    for (const z of [-0.3, 0.3]) w.tube([-0.5, 0.19, z], [-0.56, 1.0, z], 0.018, m.steel, 6, { step: 9 });
    w.tube([-0.56, 1.0, -0.3], [-0.56, 1.0, 0.3], 0.018, m.steel, 6, { step: 9 });
    parcel(w, -0.18, 0.19, 0, 0.56, 0.44, 0.6, 0.03);
    parcel(w, 0.26, 0.19, 0, 0.36, 0.4, 0.56, -0.04, m.kraft2);
    parcel(w, 0.02, 0.64, 0.02, 0.72, 0.4, 0.54, 0.08);
    parcel(w, -0.04, 1.05, -0.02, 0.5, 0.36, 0.46, -0.12, m.kraft2);
  });
  thing('ladder', () => {
    for (const s of [-1, 1]) {
      for (const z of [-0.24, 0.24]) w.tube([s * 0.42, 0, z], [0, 1.55, z * 0.7], 0.022, m.alu, 6, { step: 9 });
      for (let i = 1; i < 5; i += 1) w.box(s * (0.42 - i * 0.085) - 0.03, s * (0.42 - i * 0.085) + 0.03, i * 0.3, i * 0.3 + 0.025, -0.22 + i * 0.01, 0.22 - i * 0.01, m.alu, { small: true });
    }
    w.box(-0.08, 0.08, 1.52, 1.56, -0.18, 0.18, m.red, { small: true });
  });
  // a door leaf on its hinge, thin along x when shut across the corridor wall; opens into the way
  thing('leafdoor', () => {
    w.box(0, 0.94, 0, 2.06, -0.022, 0.022, m.woodDark, { d: 7 });
    for (const s of [-1, 1]) w.box(0.78, 0.88, 0.98, 1.01, s * 0.05 - 0.03, s * 0.05 + 0.03, m.steel, { small: true });
  });
  // plank on boxes: a jump
  thing('ramp', () => {
    w.quad([-1.4, 0.02, 0.7], [0.8, 0.62, 0.7], [0.8, 0.62, -0.7], [-1.4, 0.02, -0.7], m.board);
    w.quad([0.8, 0.56, 0.7], [-1.4, -0.02, 0.7], [-1.4, -0.02, -0.7], [0.8, 0.56, -0.7], m.kraft2);
    parcel(w, 0.55, 0, -0.35, 0.46, 0.5, 0.5, 0, m.kraft);
    parcel(w, 0.55, 0, 0.35, 0.46, 0.5, 0.5, 0, m.kraft2);
    for (const x of [-0.7, 0.05]) {
      const y = 0.03 + ((x + 1.4) / 2.2) * 0.6;
      w.quad([x - 0.26, y + 0.012, 0.12], [x + 0.2, y + 0.138, 0.12], [x + 0.2, y + 0.138, -0.12], [x - 0.26, y + 0.012, -0.12], m.red);
    }
  });
  // one leaf of the lift, seen from both sides; z 0..1.2
  thing('liftleaf', () => {
    w.box(-0.05, 0.05, 0, LIFT.DH, 0, 1.2, m.steel, { r: 0.01 });
    w.box(0.05, 0.053, 0.25, 1.95, 0.12, 1.08, m.alu, { small: true });
    w.box(-0.053, -0.05, 0.25, 1.95, 0.12, 1.08, m.alu, { small: true });
  });
  // the office door: glass in a steel frame, z 0..1.2
  thing('glassleaf', () => {
    for (const [y0, y1, a, b] of [[0, 0.16, 0, 1.2], [2.1, 2.2, 0, 1.2], [0.16, 2.1, 0, 0.06], [0.16, 2.1, 1.14, 1.2]]) w.box(-0.025, 0.025, y0, y1, a, b, m.steel, { small: true });
    for (const s of [-1, 1]) w.box(s * 0.05 - 0.012, s * 0.05 + 0.012, 0.8, 1.3, 1.02, 1.06, m.dark, { small: true });
    w.wallX(-0.004, 0.06, 1.14, 0.95, 1.12, -1, m.frost);
    w.wallX(0.004, 0.06, 1.14, 0.95, 1.12, 1, m.frost);
  });
  // the wings of the revolving door
  thing('wings', () => {
    w.cyl(0, 0, 0, 2.44, 0.045, m.alu, 8, { step: 2 });
    for (let i = 0; i < 4; i += 1) {
      w.at(0, 0, 0, (i * PI) / 2, () => {
        for (const [y0, y1, a, b] of [[0.02, 0.14, 0.04, 1.42], [2.34, 2.44, 0.04, 1.42], [0.14, 2.34, 1.36, 1.42], [1.0, 1.05, 0.04, 1.36]]) w.box(a, b, y0, y1, -0.02, 0.02, m.alu, { small: true });
        w.box(1.38, 1.44, 0.02, 2.44, -0.012, 0.012, m.black, { small: true });
      });
    }
  });
  // one flap of a gate, hinge at z = 0
  thing('flap', () => {
    w.box(-0.018, 0.018, 0.28, 0.92, 0, 0.62, m.coral, { r: 0.015 });
  });
  // the round table a meeting needs, and its board
  thing('table', () => {
    w.cyl(0, 0, 0, 0.03, 0.4, m.steel, 14, { step: 9 });
    w.cyl(0, 0, 0.03, 0.7, 0.05, m.steel, 8, { step: 9 });
    w.cyl(0, 0, 0.7, 0.74, 0.62, m.white, 22, { step: 9 });
  });
  thing('board', () => whiteboard(w, '5분 회의\n1. 인사\n2. 근황\n3. 다음 회의 일정', { W: 0.8 }));
}

export default function build() {
  const w = new World('office', { density: 9, width: 1536, range: 4, probeY: 1.15 });
  w.in('off', () => officeFloor(w));
  corridor(w);
  lift(w);
  floors(w);
  basement(w);
  lobby(w);
  things(w);
  Object.assign(w.data, { OFF, HALL, LIFT, LAND, LOBBY, FLOOR_Z, PATH });
  return w;
}
