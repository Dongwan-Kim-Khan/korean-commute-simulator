import { M, World } from './kit.mjs';

/**
 * The convenience store on the way home, and the bit of street before its door. x runs into the store (door at
 * x = 0), z to the right as you walk in. The things that can be bought are not in here: they stand on the
 * yellow boards (marks 'spot'), put there by src/zones/StoreZone.ts.
 */
export const STORE = { L: 8.6, W: 6.6, H: 2.85, DOOR: [2.7, 4.1], DOOR_H: 2.2 };
const { L, W, H, DOOR, DOOR_H } = STORE;

const m = {
  floor: M('#dfe2df', { pattern: 'tile', gloss: 0.42, d: 14 }),
  mat: M('#3a4a44', { pattern: 'carpet', d: 10 }),
  wall: M('#eef0ec', { d: 10 }),
  green: M('#1f8a56', { gloss: 0.15 }),
  yellow: M('#ffd23f', { gloss: 0.1 }),
  ceil: M('#f2f3f0', { d: 7 }),
  lamp: M('#fffaf0', { glow: 1 }),
  lampC: M('#eefaff', { glow: 1 }),
  frame: M('#2b3036', { gloss: 0.3 }),
  steel: M('#c3cad0', { gloss: 0.5 }),
  shelf: M('#f4f4f0', { gloss: 0.12 }),
  back: M('#d8dcd8'),
  chill: M('#e9eef1', { gloss: 0.2 }),
  chillIn: M('#dfe9ee'),
  wood: M('#c08a55', { pattern: 'plank', gloss: 0.2 }),
  counter: M('#f0ece2', { gloss: 0.35 }),
  dark: M('#23272d', { gloss: 0.3 }),
  screen: M('#8fd8ff', { glow: 0.9 }),
  red: M('#d8433f', { gloss: 0.2 }),
  blue: M('#2f6fd8', { gloss: 0.2 }),
  white: M('#f7f6f1', { gloss: 0.12 }),
  bun: M('#fbf4e4', { gloss: 0.1 }),
  pave: M('#8d8a86', { pattern: 'paving', d: 9 }),
  kerb: M('#a9a7a2', { d: 6 }),
  road: M('#3c4048', { pattern: 'asphalt', d: 6 }),
  line: M('#d9d6c8', { d: 5 }),
  brick: M('#7a4a3c', { pattern: 'brick', d: 6 }),
  grey: M('#6d7078', { pattern: 'panel', d: 5 }),
  shut: M('#8b8f96', { pattern: 'rib', d: 6 }),
  night: M('#2a2d3c', { d: 3 }),
  lit: M('#ffd79a', { glow: 0.85 }),
  litC: M('#cfe4ff', { glow: 0.7 }),
  pane: M('#1c2233', { gloss: 0.4 }),
  parasol: M('#e2433a', { gloss: 0.05 }),
  plast: M('#e8ecef', { gloss: 0.25 }),
};
const GOODS = ['#d8433f', '#ef8a2c', '#ffd23f', '#5cb85a', '#2f8fd0', '#7a5bc4', '#e98ab8', '#f7f4ea', '#7b4a2c', '#2aa89a'].map((c) => M(c, { gloss: 0.12, cast: false }));

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];

/** Things in a row on a board, facing local +z: x0..x1 at height y, board depth D (z from 0 = back to D = front). kind: cup, bag, box, bottle, can. */
function row(w, x0, x1, y, D, kind, o = {}) {
  const step = { cup: 0.125, bag: 0.185, box: 0.16, bottle: 0.092, can: 0.082, jar: 0.11 }[kind];
  const n = Math.floor((x1 - x0) / step);
  const pad = (x1 - x0 - n * step) / 2;
  let c = pick(GOODS);
  for (let i = 0; i < n; i += 1) {
    // a few of the same beside each other, now and then one sold
    if (i % (o.same ?? 3) === 0) c = pick(GOODS);
    if (rnd() < 0.05) continue;
    const x = x0 + pad + (i + 0.5) * step;
    for (const z of o.deep === false ? [D - 0.1] : [D - 0.1, D - 0.24]) {
      if (z < 0.06) continue;
      if (kind === 'cup') {
        w.tube([x, y, z], [x, y + 0.105, z], 0.043, c, 8, { r1: 0.056, caps: false });
        w.cyl(x, z, y + 0.105, y + 0.112, 0.058, m.white, 8);
      } else if (kind === 'bag') {
        const h = 0.2 + rnd() * 0.03;
        w.box(x - 0.078, x + 0.078, y, y + h, z - 0.035, z + 0.035, c, { r: 0.022, skip: '-y-z' });
        w.box(x - 0.045, x + 0.045, y + 0.07, y + 0.14, z + 0.034, z + 0.037, m.white, { small: true, skip: '-z-y+y-x+x' });
      } else if (kind === 'box') {
        const h = 0.11 + rnd() * 0.1;
        w.box(x - 0.07, x + 0.07, y, y + h, z - 0.05, z + 0.05, c, { small: true, skip: '-y-z' });
        w.box(x - 0.07, x + 0.07, y + h * 0.35, y + h * 0.62, z + 0.05, z + 0.0515, m.white, { small: true, skip: '-z-y+y-x+x' });
      } else if (kind === 'bottle') {
        w.cyl(x, z, y, y + 0.17, 0.036, c, 8, { caps: false });
        w.tube([x, y + 0.17, z], [x, y + 0.215, z], 0.036, c, 8, { r1: 0.014, caps: false });
        w.cyl(x, z, y + 0.215, y + 0.24, 0.016, m.white, 6);
      } else if (kind === 'can') w.cyl(x, z, y, y + 0.125, 0.033, c, 8);
      else {
        w.cyl(x, z, y, y + 0.13, 0.045, c, 8);
        w.cyl(x, z, y + 0.13, y + 0.155, 0.04, m.dark, 8);
      }
    }
  }
}

/** A shelf facing local +z, standing on the wall z = 0: tiers = [[y, kind, sold spots [[x0, x1]]]]. */
function rack(w, x0, x1, D, top, tiers, o = {}) {
  w.wallZ(0.02, x0, x1, 0, top, 1, m.back, [], { d: 8 });
  for (const x of [x0, x1]) w.box(x - 0.018, x + 0.018, 0, top, 0, D, m.shelf, { small: false });
  for (let x = x0 + 1.15; x < x1 - 0.5; x += 1.15) w.box(x - 0.012, x + 0.012, 0.1, top, 0, 0.05, m.steel, { small: true });
  w.box(x0, x1, 0, 0.09, 0, D, m.shelf, { skip: '-y-z' });
  for (const [y, kind, spots = [], q = {}] of tiers) {
    w.box(x0, x1, y - 0.028, y, 0.0, D, m.shelf, { skip: '-z' });
    // the strip with the prices
    w.box(x0, x1, y - 0.058, y - 0.001, D, D + 0.012, o.strip ?? m.green, { small: false, skip: '-z' });
    let a = x0 + 0.03;
    for (const [s0, s1] of [...spots, [x1 - 0.03, null]]) {
      if (s0 - a > 0.12) row(w, a, s0, y, D, kind, q);
      if (s1 === null) break;
      // here stands something for the player: a yellow board behind it, more room above
      w.box(s0 + 0.015, s1 - 0.015, y, y + 0.33, 0.03, 0.06, m.yellow, { skip: '-z' });
      w.box(s0 + 0.015, s1 - 0.015, y, y + 0.004, 0.06, D - 0.004, m.yellow, { skip: '-y-z' });
      a = s1;
    }
  }
}

export default function make() {
  const w = new World('store', {
    density: 11, width: 1024, range: 4, probeY: 1.2,
    // the town's glow on a winter night
    sky: (dx, dy) => (dy < 0 ? [0, 0, 0] : [0.05 + 0.07 * (1 - dy), 0.055 + 0.06 * (1 - dy), 0.11 + 0.07 * (1 - dy)]),
  });

  // ================================================================ the shop
  w.in('in', () => {
    const r = w.room('store', 0, L, 0, W, 0, H);
    w.floor(0, L, 0, W, 0, m.floor);
    w.box(0.12, 1.35, 0, 0.012, DOOR[0] + 0.05, DOOR[1] - 0.05, m.mat, { skip: '-y' });
    w.ceil(0, L, 0, W, H, m.ceil);
    // walls with a green band and a yellow line under the roof
    w.wallZ(0, 0, L, 0, H - 0.42, 1, m.wall);
    w.wallZ(W, 0, L, 0, H - 0.42, -1, m.wall);
    w.wallX(L, 0, W, 0, H - 0.42, -1, m.wall);
    for (const [y0, y1, mat] of [[H - 0.42, H - 0.36, m.yellow], [H - 0.36, H, m.green]]) {
      w.wallZ(0, 0, L, y0, y1, 1, mat);
      w.wallZ(W, 0, L, y0, y1, -1, mat);
      w.wallX(L, 0, W, y0, y1, -1, mat);
      w.wallX(0, 0, W, y0, y1, 1, mat);
    }
    // lamps
    for (const z of [1.15, 3.35, 5.5]) {
      w.box(0.7, L - 0.9, H - 0.05, H - 0.001, z - 0.15, z + 0.15, m.lamp, { skip: '+y', shadow: false });
      w.panel([L / 2 - 0.1, H - 0.06, z], [0, 0, 0.13], [-(L / 2 - 0.8), 0, 0], [8.4, 8.2, 7.7], { far: 30 });
    }

    // ---- the front from inside: low wall, frames (the panes are the game's)
    const holes = [[0.12, DOOR[0] - 0.12, 0.42, 2.38], [DOOR[1] + 0.12, W - 0.12, 0.42, 2.38], [DOOR[0], DOOR[1], 0, DOOR_H]];
    w.wallX(0.06, 0, W, 0, H - 0.42, 1, m.wall, holes);
    for (const [a, b, y0, y1] of holes.slice(0, 2)) {
      for (const z of [a, (a + b) / 2, b]) w.box(-0.05, 0.075, y0, y1, z - 0.028, z + 0.028, m.frame, { skip: '' });
      for (const y of [y0, y1]) w.box(-0.05, 0.075, y - 0.028, y + 0.028, a, b, m.frame);
    }
    for (const z of DOOR) w.box(-0.07, 0.09, 0, DOOR_H + 0.12, z - 0.05, z + 0.05, m.steel);
    w.box(-0.1, 0.13, DOOR_H, DOOR_H + 0.14, DOOR[0] - 0.05, DOOR[1] + 0.05, m.steel);
    w.box(0.13, 0.15, DOOR_H + 0.035, DOOR_H + 0.075, 3.32, 3.48, m.dark, { small: true });

    // ---- a board along the window, stools, somebody's cup noodles
    w.box(0.08, 0.52, 0.94, 0.985, 0.2, 2.35, m.wood, { r: 0.012 });
    for (const z of [0.3, 2.25]) w.box(0.12, 0.17, 0, 0.94, z - 0.02, z + 0.02, m.steel, { small: true });
    for (const z of [0.65, 1.3, 1.95]) {
      w.cyl(0.86, z, 0, 0.02, 0.17, m.steel, 14);
      w.cyl(0.86, z, 0.02, 0.62, 0.024, m.steel, 8);
      w.cyl(0.86, z, 0.62, 0.68, 0.17, m.red, 16);
    }
    w.tube([0.3, 0.985, 1.28], [0.3, 1.09, 1.28], 0.045, m.red, 10, { r1: 0.058 });
    w.solid(0.05, 0.54, 0.15, 2.4, { top: 0.985, base: 0.8, stuff: 'wood', stand: false });
    w.solid(0.69, 1.03, 0.45, 2.15, { top: 0.68, stuff: 'metal', stand: false });

    // ---- left: noodles and crisps, all the way up
    rack(w, 1.5, 7.1, 0.42, 2.0, [
      [0.13, 'bag'], [0.5, 'cup'], [0.86, 'cup', [], { same: 4 }], [1.22, 'box', [[3.95, 4.55]]], [1.6, 'bag'],
    ]);
    w.sign(4.3, 2.16, 0.03, 2.2, 0.26, '+z', '라면 · 과자', { style: 'aisle' });
    w.solid(1.48, 7.12, 0, 0.45, { top: 2.0, stuff: 'metal' });

    // ---- the open cooler across the back
    const cx = L - 0.85;
    w.at(L, 0, 0.35, -Math.PI / 2, () => {
      // local: x runs along the wall (world +z), z toward the player (world -x)
      const X0 = 0, X1 = 4.7, D = 0.8;
      w.box(X0, X1, 0, 0.34, 0, D, m.chill, { r: 0.02, skip: '-y-z' });
      w.box(X0, X1, 0.34, 0.37, D - 0.05, D, m.steel, { skip: '-y' });
      w.wallZ(0.12, X0, X1, 0.34, 2.05, 1, m.chillIn, [], { d: 8 });
      for (const [x, s] of [[X0, 1], [X1, -1]]) {
        w.box(x - 0.03, x + 0.03, 0, 2.3, 0, D, m.chill, { r: 0.012, skip: '-y' });
        void s;
      }
      w.box(X0, X1, 2.05, 2.34, 0, D - 0.06, m.green, { r: 0.02, skip: '-z' });
      w.box(X0 + 0.05, X1 - 0.05, 2.03, 2.05, D - 0.24, D - 0.12, m.lampC, { small: true });
      w.panel([(X0 + X1) / 2, 2.02, D - 0.18], [0, 0, -0.06], [(X1 - X0) / 2 - 0.05, 0, 0], [15, 17, 19], { far: 5 });
      const deep = 0.46;
      for (const [y, kind, spots, q] of [
        [0.72, 'bottle', [], { same: 5 }], [1.1, 'can', [[1.0, 1.7], [3.0, 3.6]], { same: 4 }], [1.52, 'bottle', [], { same: 4 }],
      ]) {
        w.box(X0 + 0.03, X1 - 0.03, y - 0.02, y, 0.12, deep + 0.12, m.steel, { skip: '-z' });
        w.box(X0 + 0.03, X1 - 0.03, y - 0.05, y, deep + 0.12, deep + 0.132, m.green, { skip: '-z' });
        w.at(0, 0, 0.12, 0, () => {
          let a = X0 + 0.06;
          for (const [s0, s1] of [...spots, [X1 - 0.06, null]]) {
            if (s0 - a > 0.12) row(w, a, s0, y, deep, kind, q);
            if (s1 === null) break;
            w.box(s0 + 0.015, s1 - 0.015, y, y + 0.33, 0.03, 0.06, m.yellow, { skip: '-z' });
            w.box(s0 + 0.015, s1 - 0.015, y, y + 0.004, 0.06, deep - 0.004, m.yellow, { skip: '-y-z' });
            a = s1;
          }
        });
      }
      // boxes of water at the bottom
      row(w, X0 + 0.08, X1 - 0.08, 0.37, D - 0.12, 'box', { same: 6 });
      w.sign((X0 + X1) / 2, 2.195, D - 0.054, 2.6, 0.22, '+z', '음료 · 도시락', { style: 'aisle' });
    });
    w.solid(cx, L, 0.3, 5.1, { top: 2.3, stuff: 'metal' });

    // ---- the shelf in the middle: its near end and its right side hold what a commuter needs
    const gx0 = 2.7, gx1 = 5.9, gz = 2.25;
    w.box(gx0, gx1, 0, 1.5, gz - 0.03, gz + 0.03, m.shelf);
    w.at(gx0, 0, gz + 0.03, 0, () => rack(w, 0, gx1 - gx0, 0.37, 1.46, [[0.13, 'box'], [0.5, 'jar'], [0.92, 'box', [[0.25, 0.8], [1.32, 1.88], [2.4, 2.95]]]]));
    w.at(gx1, 0, gz - 0.03, Math.PI, () => rack(w, 0, gx1 - gx0, 0.37, 1.46, [[0.13, 'jar'], [0.5, 'bag'], [0.92, 'cup']]));
    w.box(gx0 - 0.02, gx1 + 0.02, 1.46, 1.5, gz - 0.4, gz + 0.4, m.shelf, { r: 0.01 });
    w.at(gx0 - 0.02, 0, gz - 0.38, -Math.PI / 2, () => rack(w, 0, 0.76, 0.36, 1.46, [[0.13, 'bag'], [0.5, 'bag'], [0.92, 'box', [[0.1, 0.66]]]]));
    w.sign((gx0 + gx1) / 2, 1.62, gz + 0.03, 1.5, 0.2, '+z', '생활용품', { style: 'aisle' });
    w.sign((gx0 + gx1) / 2, 1.62, gz - 0.03, 1.5, 0.2, '-z', '생활용품', { style: 'aisle' });
    w.box((gx0 + gx1) / 2 - 0.75, (gx0 + gx1) / 2 + 0.75, 1.5, 1.73, gz - 0.02, gz + 0.02, m.green);
    w.solid(gx0 - 0.4, gx1 + 0.02, gz - 0.42, gz + 0.42, { top: 1.5, stuff: 'metal', stand: false });

    // ---- the till
    const z0 = 4.85, z1 = 5.42, x0 = 1.35, x1 = 4.9;
    w.box(x0, x1, 0, 0.94, z0 + 0.04, z1, m.counter, { r: 0.02, skip: '-y' });
    w.box(x0, x1, 0.56, 0.64, z0 + 0.026, z0 + 0.04, m.green, { small: false });
    w.box(x0 - 0.03, x1 + 0.03, 0.94, 0.985, z0, z1 + 0.02, m.wood, { r: 0.014 });
    w.solid(x0 - 0.03, x1 + 0.03, z0, z1 + 0.02, { top: 0.985, stuff: 'wood', stand: false });
    w.solid(x1, 5.6, z0 + 0.1, z1, { top: 1.1, stuff: 'metal', stand: false });
    w.box(x1 + 0.03, 5.56, 0.86, 0.9, z0 + 0.12, z1, m.wood, { r: 0.01 });
    // screen, drawer, card reader, scanner stand
    w.box(2.72, 3.12, 0.985, 1.06, 5.08, 5.38, m.dark, { r: 0.02 });
    w.at(2.92, 1.06, 5.2, 0, () => {
      w.box(-0.03, 0.03, 0, 0.12, -0.03, 0.03, m.dark, { small: true });
      w.box(-0.19, 0.19, 0.1, 0.38, -0.025, 0.02, m.dark, { r: 0.012 });
      w.flat([[0.17, 0.12, -0.027], [-0.17, 0.12, -0.027], [-0.17, 0.36, -0.027], [0.17, 0.36, -0.027]], m.screen);
    });
    w.sign(2.92, 1.3, 5.168, 0.33, 0.22, '-z', '0원', { style: 'till', slot: 'till' });
    w.box(3.3, 3.42, 0.985, 1.03, 4.94, 5.12, m.dark, { r: 0.012 });
    w.flat([[3.4, 1.031, 5.1], [3.4, 1.031, 5.02], [3.32, 1.031, 5.02], [3.32, 1.031, 5.1]], m.screen);
    // buns in their steam
    w.at(1.72, 0.985, 5.12, 0, () => {
      w.cyl(0, 0, 0, 0.08, 0.23, m.red, 16);
      w.cyl(0, 0, 0.44, 0.5, 0.23, m.red, 16);
      for (const a of [0.6, 2.2, 3.8, 5.4]) w.tube([Math.cos(a) * 0.215, 0.08, Math.sin(a) * 0.215], [Math.cos(a) * 0.215, 0.44, Math.sin(a) * 0.215], 0.01, m.steel, 5);
      for (const y of [0.08, 0.25]) {
        w.cyl(0, 0, y, y + 0.012, 0.19, m.steel, 14);
        for (let i = 0; i < 5; i += 1) w.ball(Math.cos((i / 5) * 6.283) * 0.115, y + 0.045, Math.sin((i / 5) * 6.283) * 0.115, 0.058, 0.042, 0.058, m.bun, 8);
      }
      w.bulb([0, 0.42, 0], 0.03, [9, 6.4, 3.4], { far: 1.4 });
    });
    w.sign(1.72, 1.6, 4.96, 0.5, 0.17, '-z', '호빵', { style: 'bun' });
    w.glow(1.72, 1.25, 5.1, 0.7, '#ffb45a', 0.22);
    // two yellow boards on the counter
    for (const [a, b] of [[2.12, 2.62], [3.95, 4.5]]) w.box(a, b, 0.985, 0.992, 4.88, 5.16, m.yellow, { skip: '-y' });
    // behind it: coffee machine, small things, the staff door
    w.at(5.3, 0, W, Math.PI, () => rack(w, 0.4, 4.0, 0.26, 2.1, [[1.12, 'box', [], { deep: false }], [1.42, 'jar', [], { deep: false }], [1.72, 'box', [], { deep: false }]]));
    w.box(1.3, 4.9, 0.09, 0.9, W - 0.4, W - 0.02, m.counter, { skip: '+z-y' });
    w.box(1.55, 1.95, 0.9, 1.34, W - 0.38, W - 0.04, m.dark, { r: 0.03, skip: '-y' });
    w.box(1.68, 1.82, 0.98, 1.1, W - 0.4, W - 0.37, m.steel, { small: true });
    w.sign(3.1, 2.265, W - 0.02, 2.6, 0.24, '-z', '봉투 100원 · 교통카드 충전', { style: 'aisle' });
    w.solid(1.3, 4.9, W - 0.42, W, { top: 2.1, stuff: 'wood' });
    w.box(0.35, 1.15, 0.02, 2.05, W - 0.05, W - 0.005, m.steel, { r: 0.01 });
    w.sign(0.75, 1.6, W - 0.055, 0.42, 0.13, '-z', '직원 전용', { style: 'plate' });

    // ---- ice cream, right at the back
    w.box(5.9, 7.45, 0, 0.8, W - 0.78, W - 0.03, m.white, { r: 0.04, skip: '-y' });
    w.box(5.9, 7.45, 0.8, 0.86, W - 0.8, W - 0.01, m.steel, { r: 0.012 });
    w.flat([[5.98, 0.862, W - 0.08], [7.37, 0.862, W - 0.08], [7.37, 0.862, W - 0.72], [5.98, 0.862, W - 0.72]], m.litC);
    for (let i = 0; i < 22; i += 1) {
      const x = 6.08 + rnd() * 1.18, z = W - 0.66 + rnd() * 0.5;
      w.at(x, 0.866, z, rnd() * 3.1, () => w.box(-0.07, 0.07, 0, 0.022, -0.03, 0.03, pick(GOODS), { r: 0.008, skip: '-y' }));
    }
    w.sign(6.68, 0.46, W - 0.786, 1.2, 0.3, '-z', '아이스크림', { style: 'ice' });
    w.panel([6.68, 0.9, W - 0.4], [0.6, 0, 0], [0, 0, -0.25], [1.2, 1.5, 1.9], { far: 3 });
    w.solid(5.88, 7.47, W - 0.82, W, { top: 0.86, stuff: 'metal', stand: false });
    w.box(L - 0.55, L - 0.03, 0, 1.55, W - 0.72, W - 0.06, m.blue, { r: 0.03, skip: '-y' });
    w.flat([[L - 0.553, 1.02, W - 0.6], [L - 0.553, 1.02, W - 0.18], [L - 0.553, 1.36, W - 0.18], [L - 0.553, 1.36, W - 0.6]], m.screen);
    w.sign(L - 0.556, 1.46, W - 0.39, 0.46, 0.12, '-x', '현금 지급', { style: 'plate' });
    w.solid(L - 0.58, L, W - 0.75, W, { top: 1.55, stuff: 'metal' });

    // ---- by the door: baskets, umbrellas
    for (let i = 0; i < 5; i += 1) {
      const y = 0.02 + i * 0.055;
      w.box(0.42, 0.82, y, y + 0.05, 4.5, 4.78, m.red, { r: 0.02, skip: '-y' });
    }
    w.mark('baskets', 0.62, 4.64, 0);
    w.solid(0.4, 0.84, 4.48, 4.8, { top: 0.36, stuff: 'soft', stand: false });
    w.cyl(0.4, 5.6, 0, 0.5, 0.15, m.steel, 12, { caps: false });
    for (const [dx, dz, c] of [[-0.05, 0.03, m.blue], [0.06, -0.02, m.red], [0.0, -0.07, m.dark], [0.02, 0.08, m.green]]) w.tube([0.4 + dx, 0.03, 5.6 + dz], [0.4 + dx * 1.6, 0.78, 5.6 + dz * 1.6], 0.018, c, 6);
    w.solid(0.22, 0.58, 5.42, 5.78, { top: 0.78, stuff: 'metal', stand: false });
    void r;
    w.probe('store', 0.4, L - 0.6, 0.6, W - 0.5, 1.0);

    // where things for the player stand: [name, x, y, z, yaw they face]
    const spots = [
      ['drink', L - 0.12 - 0.36, 1.104, 0.35 + 1.35, -Math.PI / 2], ['gimbap', L - 0.12 - 0.36, 1.104, 0.35 + 3.3, -Math.PI / 2],
      ['patch', gx0 + 0.525, 0.924, gz + 0.03 + 0.24, 0], ['shoes', gx0 + 1.6, 0.924, gz + 0.03 + 0.24, 0], ['wrap', gx0 + 2.675, 0.924, gz + 0.03 + 0.24, 0],
      ['socks', gx0 - 0.02 - 0.23, 0.924, gz, -Math.PI / 2],
      ['refill', 4.25, 1.224, 0.27, 0],
      ['warmer', 2.37, 0.992, 5.02, Math.PI], ['herb', 4.225, 0.992, 5.02, Math.PI],
    ];
    for (const [name, x, y, z, yaw] of spots) w.mark('spot', x, z, yaw, { name, y });
    w.mark('clerk', 3.0, 5.82, Math.PI);
    w.mark('till', 3.36, 5.02, 0, { y: 1.05 });
  });

  // ================================================================ the doors, on their own: they slide
  const leaf = (id, a, b) => w.in(id, () => {
    for (const [z0, z1, y0, y1] of [[a, a + 0.055, 0.01, DOOR_H - 0.01], [b - 0.055, b, 0.01, DOOR_H - 0.01], [a, b, 0.01, 0.12], [a, b, DOOR_H - 0.09, DOOR_H - 0.01], [a, b, 0.98, 1.03]]) {
      w.box(-0.022, 0.022, y0, y1, z0, z1, M('#aab2b8', { gloss: 0.45, cast: false }), { small: false });
    }
  });
  leaf('leafL', DOOR[0], 3.4);
  leaf('leafR', 3.4, DOOR[1]);

  // ================================================================ the street
  w.in('out', () => {
    w.room('street', -3.1, 0, -3.2, 9.8, 0, null);
    w.floor(-3.1, 0, -9, 16, 0, m.pave);
    w.box(-3.3, -3.1, -0.14, 0, -9, 16, m.kerb, { skip: '-y+x' });
    w.floor(-10.2, -3.3, -9, 16, -0.14, m.road);
    for (let z = -8; z < 16; z += 2.6) w.floor(-6.85, -6.7, z, z + 1.3, -0.137, m.line);
    w.box(-12.6, -10.2, -0.14, 0, -9, 16, m.pave, { skip: '-y-x' });
    // the front of the shop: green fascia with the name, white posts
    w.box(-0.42, 0, 2.52, 3.38, -0.12, W + 0.12, m.green, { r: 0.03, skip: '+x' });
    w.box(-0.44, -0.4, 2.52, 2.6, -0.12, W + 0.12, m.yellow, { skip: '+x' });
    w.sign(-0.426, 2.99, W / 2, 4.9, 0.62, '-x', '새벽 편의점', { style: 'front' });
    w.panel([-0.5, 2.95, W / 2], [0, 0.36, 0], [0, 0, -(W / 2 - 0.2)], [1.6, 2.1, 1.6], { far: 9 });
    w.glow(-0.5, 2.98, W / 2, 7.2, '#8affb8', 0.14, { sy: 2.2 });
    w.wallX(-0.06, 0, W, 0, 2.52, -1, m.white, [[0.12, DOOR[0] - 0.12, 0.42, 2.38], [DOOR[1] + 0.12, W - 0.12, 0.42, 2.38], [DOOR[0], DOOR[1], 0, DOOR_H]]);
    for (const [y0, y1] of [[0.42, 0.5]]) for (const [a, b] of [[0.12, DOOR[0] - 0.12], [DOOR[1] + 0.12, W - 0.12]]) w.box(-0.085, -0.055, y0, y1, a, b, m.green, { skip: '+x' });
    w.sign(-0.064, 2.0, 1.35, 1.5, 0.34, '-x', '24시간 영업', { style: 'glass' });
    w.sign(-0.064, 0.86, 5.4, 1.2, 0.5, '-x', '컵라면\n1 + 1', { style: 'sale' });
    w.solid(-0.44, 0, -0.12, 0.05, { top: 3 });
    // above, and the neighbours: shut already
    w.wallX(0, -0.12, W + 0.12, 3.38, 9.5, -1, m.brick);
    for (let f = 0; f < 2; f += 1) for (const z of [1.1, 3.3, 5.5]) {
      const y = 4.1 + f * 2.7;
      w.box(-0.05, 0, y - 0.06, y + 1.36, z - 0.66, z + 0.66, m.frame, { small: false, skip: '+x' });
      w.flat([[-0.052, y, z - 0.6], [-0.052, y, z + 0.6], [-0.052, y + 1.3, z + 0.6], [-0.052, y + 1.3, z - 0.6]], rnd() < 0.5 ? m.lit : m.pane);
    }
    for (const [a, b, mat, name] of [[-6.2, -0.12, m.grey, '열쇠 도장'], [W + 0.12, 13.4, m.grey, '우리 문구']]) {
      w.wallX(0, a, b, 0, 8.4, -1, mat, [[a + 0.7, b - 0.7, 0, 2.5]]);
      w.wallX(0.18, a + 0.7, b - 0.7, 0, 2.5, -1, m.shut);
      for (const z of [a + 0.7, b - 0.7]) w.box(-0.02, 0.2, 0, 2.5, z - 0.04, z + 0.04, m.frame, { small: false });
      w.box(-0.2, 0, 2.62, 3.24, a + 0.5, b - 0.5, m.white, { r: 0.02, skip: '+x' });
      w.sign(-0.204, 2.93, (a + b) / 2, 3.0, 0.46, '-x', name, { style: 'dead' });
      for (const z of [a + 1.6, (a + b) / 2, b - 1.6]) w.flat([[-0.01, 4.2, z - 0.55], [-0.01, 4.2, z + 0.55], [-0.01, 5.4, z + 0.55], [-0.01, 5.4, z - 0.55]], rnd() < 0.35 ? m.litC : m.pane);
    }
    // the other side of the road: a dark block with a few people still up
    w.wallX(-12.6, -9, 16, 0, 11, 1, m.night);
    for (let f = 0; f < 4; f += 1) for (let k = 0; k < 11; k += 1) {
      const z = -8 + k * 2.25, y = 1.1 + f * 2.5;
      w.flat([[-12.58, y, z + 0.75], [-12.58, y, z - 0.75], [-12.58, y + 1.25, z - 0.75], [-12.58, y + 1.25, z + 0.75]], rnd() < 0.3 ? pick([m.lit, m.litC]) : m.pane);
    }
    // a lamp by the kerb
    w.cyl(-2.8, -1.4, 0, 4.3, 0.055, m.frame, 8);
    w.tube([-2.8, 4.3, -1.4], [-1.9, 4.45, -1.4], 0.04, m.frame, 7);
    w.ball(-1.85, 4.4, -1.4, 0.16, 0.07, 0.12, m.lit, 10);
    w.bulb([-1.85, 4.2, -1.4], 0.12, [46, 34, 20], { far: 14 });
    w.glow(-1.85, 4.36, -1.4, 1.5, '#ffcf8a', 0.4);
    w.solid(-2.88, -2.72, -1.48, -1.32, { top: 4, stuff: 'metal' });
    // parasol, table, chairs: where the day usually ends
    w.at(-1.75, 0, 6.5, 0, () => {
      w.cyl(0, 0, 0, 0.06, 0.24, m.kerb, 14);
      w.cyl(0, 0, 0.06, 2.42, 0.022, m.steel, 8);
      w.cyl(0, 0, 0.68, 0.72, 0.45, m.plast, 20);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
        const A = [Math.cos(a) * 1.15, 2.08, Math.sin(a) * 1.15], B = [Math.cos(b) * 1.15, 2.08, Math.sin(b) * 1.15];
        const mat = i % 2 ? m.parasol : m.white;
        w.flat([[0, 2.45, 0], B, A, [0, 2.45, 0]], mat);
        w.flat([[0, 2.44, 0], A, B, [0, 2.44, 0]], mat);
      }
      for (const a of [0.5, 2.6, 4.7]) w.at(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82, -a - Math.PI / 2, () => {
        w.box(-0.2, 0.2, 0.4, 0.44, -0.2, 0.2, m.blue, { r: 0.015 });
        w.box(-0.2, 0.2, 0.5, 0.82, -0.2, -0.17, m.blue, { r: 0.012 });
        for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) w.box(x - 0.015, x + 0.015, 0, z < 0 ? 0.5 : 0.4, z - 0.015, z + 0.015, m.blue, { small: true });
      });
      w.cyl(0.12, 0.1, 0.72, 0.84, 0.033, GOODS[2], 8);
      w.cyl(-0.16, -0.05, 0.72, 0.84, 0.033, GOODS[3], 8);
    });
    w.solid(-2.35, -1.15, 5.9, 7.1, { top: 0.72, stuff: 'wood', stand: false });
    // bins
    for (const [z, mat] of [[-0.75, m.blue], [-1.35, m.green]]) {
      w.box(-0.62, -0.12, 0, 0.92, z - 0.26, z + 0.26, mat, { r: 0.04, skip: '-y' });
      w.box(-0.64, -0.1, 0.92, 0.98, z - 0.28, z + 0.28, m.frame, { r: 0.02 });
    }
    w.solid(-0.64, 0, -1.65, -0.45, { top: 0.98, stuff: 'metal', stand: false });
    w.probe('street', -2.9, -0.4, -2.8, 9.4, 1.2);
  });
  w.data = { ...STORE };
  return w;
}
