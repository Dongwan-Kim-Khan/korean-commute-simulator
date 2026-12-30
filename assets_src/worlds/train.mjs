import { M, World } from './kit.mjs';

/**
 * The last train. Three kinds of car, baked side by side (30 m apart, so they do not light each other) and
 * put together at run time: car k stands at x = k * PITCH. x runs toward the front of the train.
 *   std  : benches all along
 *   open : one side without benches in the middle (wheels, bikes): room to fight
 *   cab  : the front car, wide open at the far end, with the driver's wall and a look down the tunnel
 */
export const CAR = { L: 15.6, W: 1.6, H: 2.4, PITCH: 16.6, GATE: 0.56, GATE_H: 2.02 };
const DOORS = [[1.95, 3.25], [7.15, 8.45], [12.35, 13.65]];
const BENCHES = [[0.25, 1.75, 'end'], [3.45, 6.95, 'mid'], [8.65, 12.15, 'mid'], [13.85, 15.35, 'end']];
const { L, W, H, GATE, GATE_H } = CAR;

const m = {
  floor: M('#5d6470', { pattern: 'speckle', gloss: 0.32, d: 16 }),
  doorFloor: M('#767b83', { pattern: 'speckle', gloss: 0.3, d: 16 }),
  yellow: M('#e8b62c', { gloss: 0.2, d: 8 }),
  wall: M('#d3d9dd', { gloss: 0.18 }),
  wallLow: M('#9aa6b2', { gloss: 0.18 }),
  cove: M('#e4e8ea', { d: 8 }),
  ceil: M('#edf0f0', { d: 7 }),
  vent: M('#aeb6bc', { pattern: 'rib', d: 6 }),
  lamp: M('#fff7e8', { glow: 1 }),
  frame: M('#2a2e35'),
  steel: M('#c3cad0', { gloss: 0.55 }),
  door: M('#b9c1c8', { gloss: 0.4 }),
  rubber: M('#22252a'),
  bellows: M('#34373d', { pattern: 'rib' }),
  seat: M('#2f8f9c'),
  seat2: M('#277a86'),
  pink: M('#e07ba0'),
  pink2: M('#cc6189'),
  shell: M('#7f8a94', { gloss: 0.3 }),
  strap: M('#2c3036'),
  ring: M('#f6d24a'),
  red: M('#d23b32'),
  white: M('#f2f3f1'),
  cab: M('#c4ccd2', { gloss: 0.2 }),
  navy: M('#2b3d5e'),
  glassPanel: M('#8fb2ba', { gloss: 0.4 }),
};

function shell(w, o) {
  const cab = o.cab;
  // ---- floor: door areas a shade lighter, a yellow line at the sills
  let x = 0;
  for (const [a, b] of DOORS) {
    w.floor(x, a, -W, W, 0, m.floor);
    w.floor(a, b, -W + 0.24, W - 0.24, 0, m.doorFloor);
    for (const s of [-1, 1]) w.floor(a, b, Math.min(s * W, s * (W - 0.24)), Math.max(s * W, s * (W - 0.24)), 0, m.yellow);
    x = b;
  }
  w.floor(x, L, -W, W, 0, m.floor);
  // ---- sides, seen from inside: windows between the doors, the doors themselves
  for (const s of [-1, 1]) {
    const holes = [];
    const wins = [[0.35, 1.65], [3.65, 6.75], [8.85, 11.95], [13.95, 15.25]];
    for (const [a, b] of wins) holes.push([a, b, 0.98, 1.84]);
    w.wallZ(s * W, 0, L, 0, 0.92, -s, m.wallLow, DOORS.map(([a, b]) => [a, b, 0, 0.92]));
    w.wallZ(s * W, 0, L, 0.92, 2.02, -s, m.wall, [...holes, ...DOORS.map(([a, b]) => [a, b, 0.92, 2.02])]);
    for (const [a, b] of wins) {
      // rubber round the pane, a little proud of the wall
      const z = s * (W - 0.012);
      for (const [x0, x1, y0, y1] of [[a - 0.05, b + 0.05, 0.93, 0.98], [a - 0.05, b + 0.05, 1.84, 1.89], [a - 0.05, a, 0.98, 1.84], [b, b + 0.05, 0.98, 1.84]]) {
        w.box(x0, x1, y0, y1, Math.min(z, s * W), Math.max(z, s * W) + 0.0001, m.frame, { small: true });
      }
    }
    for (const [a, b] of DOORS) {
      const z = s * (W + 0.05);
      const mid = (a + b) / 2;
      for (const [p, q] of [[a, mid - 0.008], [mid + 0.008, b]]) {
        w.wallZ(z, p, q, 0, 2.02, -s, m.door, [[p + 0.14, q - 0.1, 0.9, 1.72]]);
        w.box(p + 0.12, q - 0.08, 0.87, 0.9, s > 0 ? z - 0.02 : z - 0.0001, s > 0 ? z + 0.0001 : z + 0.02, m.frame, { small: true });
      }
      w.box(mid - 0.012, mid + 0.012, 0, 2.02, z - 0.012, z + 0.012, m.rubber, { small: true });
      for (const e of [a, b]) w.wallX(e, Math.min(z, s * W), Math.max(z, s * W), 0, 2.02, e === a ? 1 : -1, m.steel);
      // the box over the door with its screen
      // deep enough to come out in front of the slanted panel, or that covers half of the words
      w.box(a - 0.1, b + 0.1, 2.0, 2.28, s > 0 ? W - 0.22 : -W, s > 0 ? W : -W + 0.22, m.wall, { r: 0.02, skip: s > 0 ? '+z' : '-z' });
      w.sign(mid, 2.135, s * (W - 0.226), 1.05, 0.2, s > 0 ? '-z' : '+z', o.screen ?? '이번 역은', { style: 'lcd', slot: 'lcd' });
    }
    // slanted panel up to the roof, where the adverts hang
    const y0 = 2.02, y1 = H, z0 = s * W, z1 = s * (W - 0.34);
    if (s > 0) w.quad([L, y0, z0], [0, y0, z0], [0, y1, z1], [L, y1, z1], m.cove);
    else w.quad([0, y0, z0], [L, y0, z0], [L, y1, z1], [0, y1, z1], m.cove);
  }
  // ---- roof: two lamp strips, an air grille between them
  const zi = W - 0.34;
  const strips = [[-0.86, -0.62], [0.62, 0.86]];
  for (const [a, b] of [[-zi, -0.86], [-0.62, -0.2], [0.2, 0.62], [0.86, zi]]) w.ceil(0, L, a, b, H, m.ceil);
  w.ceil(0, L, -0.2, 0.2, H - 0.012, m.vent);
  for (const [a, b] of strips) {
    w.ceil(0.3, L - 0.3, a, b, H + 0.004, m.lamp);
    w.ceil(0, 0.3, a, b, H, m.ceil);
    w.ceil(L - 0.3, L, a, b, H, m.ceil);
    w.panel([L / 2, H - 0.004, (a + b) / 2], [0, 0, (b - a) / 2], [-(L / 2 - 0.3), 0, 0], [8.6, 8.1, 7.3], { far: 60 });
  }
  // ---- bars overhead with their straps
  for (const s of [-1, 1]) {
    const z = s * 0.98;
    w.tube([0.9, 2.04, z], [L - (cab ? 3.2 : 0.9), 2.04, z], 0.018, m.steel, 8);
    for (let x = 1.15; x < L - (cab ? 3.4 : 1.0); x += 0.62) {
      w.box(x - 0.012, x + 0.012, 1.86, 2.04, z - 0.016, z + 0.016, m.strap, { small: true });
      // a square-ish ring, turned across the car
      const r = 0.062;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const b = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
        w.tube([x + Math.cos(a) * r, 1.795 + Math.sin(a) * r, z], [x + Math.cos(b) * r, 1.795 + Math.sin(b) * r, z], 0.011, m.ring, 5, { caps: false });
      }
    }
  }
  // ---- end walls with the way through
  for (const e of cab ? [0] : [0, L]) {
    const dir = e === 0 ? 1 : -1;
    w.wallX(e, -W, W, 0, H, dir, m.wall, [[-GATE, GATE, 0, GATE_H]]);
    for (const s of [-1, 1]) w.box(e === 0 ? 0 : L - 0.05, e === 0 ? 0.05 : L, 0, GATE_H + 0.05, s > 0 ? GATE : -GATE - 0.05, s > 0 ? GATE + 0.05 : -GATE, m.steel, { r: 0.012 });
    w.box(e === 0 ? 0 : L - 0.05, e === 0 ? 0.05 : L, GATE_H, GATE_H + 0.05, -GATE, GATE, m.steel, { small: true });
    // fire extinguisher on one side, the red phone on the other
    const q = e === 0 ? 0.1 : L - 0.1;
    w.cyl(q, 0.86 * dir, 0.32, 0.72, 0.062, m.red, 12);
    w.ball(q, 0.72, 0.86 * dir, 0.062, 0.05, 0.062, m.red, 10, { from: 0.5 });
    w.box(q - 0.02, q + 0.02, 0.76, 0.82, 0.86 * dir - 0.025, 0.86 * dir + 0.025, m.frame, { small: true });
    w.box(e === 0 ? 0 : L - 0.07, e === 0 ? 0.07 : L, 1.18, 1.5, -0.96 * dir - 0.11, -0.96 * dir + 0.11, m.red, { r: 0.015 });
    w.sign(e === 0 ? 0.074 : L - 0.074, 1.36, -0.96 * dir, 0.19, 0.24, e === 0 ? '+x' : '-x', '비상\n통화', { style: 'red' });
  }
}

/** A bench: base, pads, back; glass at the ends. */
function bench(w, a, b, s, kind) {
  const n = Math.round((b - a) / 0.5);
  const [c1, c2] = kind === 'end' ? [m.pink, m.pink2] : [m.seat, m.seat2];
  const z = (d) => s * (W - d);
  const zb = (d0, d1) => [Math.min(z(d0), z(d1)), Math.max(z(d0), z(d1))];
  w.box(a, b, 0.16, 0.36, ...zb(0, 0.42), m.shell, { r: 0.02, skip: s > 0 ? '+z' : '-z' });
  for (let i = 0; i < n; i += 1) {
    const p = a + i * 0.5 + 0.012;
    const q = a + (i + 1) * 0.5 - 0.012;
    w.box(p, q, 0.36, 0.455, ...zb(0.05, 0.52), i % 2 ? c1 : c2, { r: 0.035, skip: '-y', d: 12 });
    w.box(p, q, 0.46, 0.9, ...zb(0.0, 0.085), i % 2 ? c1 : c2, { r: 0.03, skip: s > 0 ? '+z' : '-z', d: 10 });
    w.seat(a + (i + 0.5) * 0.5, 0.45, z(0.28), s > 0 ? Math.PI : 0, kind === 'end' ? { pink: true } : {});
  }
  for (const x of [a - 0.03, b + 0.03]) {
    if (x < 0.3 || x > L - 0.3) continue;
    w.box(x - 0.014, x + 0.014, 0.3, 1.3, ...zb(0.0, 0.5), m.glassPanel, { r: 0.012 });
    w.tube([x, 0, z(0.53)], [x, H, z(0.53)], 0.017, m.steel, 8);
  }
  w.solid(a, b, ...zb(0, 0.52), { stuff: 'seat', top: 0.92 });
}

export default function make() {
  const w = new World('train', { density: 10, width: 1024, range: 4, probeY: 1.2 });
  const kinds = { std: 0, open: 30, cab: 60 };
  for (const [kind, z0] of Object.entries(kinds)) {
    w.in(kind, () =>
      w.at(0, 0, z0, 0, () => {
        const r = w.room(`car-${kind}`, 0, L, -W, W, 0, H, { z0 });
        shell(w, { cab: kind === 'cab' });
        for (const [a, b, k] of BENCHES) {
          for (const s of [-1, 1]) {
            if (kind === 'open' && s === 1 && k === 'mid') continue;
            if (kind === 'cab' && a > 8) continue;
            bench(w, a, b, s, k);
          }
        }
        if (kind === 'open') {
          // a padded rail to lean on, wheels painted on the floor
          for (const [a, b] of [[3.45, 6.95], [8.65, 12.15]]) {
            w.box(a, b, 0.78, 0.94, W - 0.1, W, m.seat, { r: 0.04, skip: '+z' });
            w.tube([a, 1.04, W - 0.09], [b, 1.04, W - 0.09], 0.017, m.steel, 8);
            w.sign((a + b) / 2, 0.004, W - 0.62, 1.1, 0.8, 0, '♿', { style: 'floor', flat: true });
          }
        }
        if (kind === 'cab') {
          // the driver's wall: a door, a wide pane to look down the tunnel
          const e = L;
          w.wallX(e, -W, W, 0, H, -1, m.cab, [[-1.38, 0.3, 1.02, 1.92]]);
          w.box(e - 0.05, e, 0, 2.02, 0.52, 1.36, m.navy, { r: 0.02, skip: '+x' });
          w.box(e - 0.09, e - 0.05, 0.98, 1.1, 0.6, 0.66, m.steel, { r: 0.01 });
          w.sign(e - 0.056, 1.62, 0.94, 0.5, 0.2, '-x', '관계자 외\n출입금지', { style: 'plate' });
          for (const [y0, y1, z1, z2] of [[0.97, 1.02, -1.43, 0.35], [1.92, 1.97, -1.43, 0.35], [1.02, 1.92, -1.43, -1.38], [1.02, 1.92, 0.3, 0.35]]) w.box(e - 0.03, e, y0, y1, z1, z2, m.frame, { small: true });
          for (const s of [-1, 1]) {
            w.box(9.2, 12.0, 0.78, 0.94, s > 0 ? W - 0.1 : -W, s > 0 ? W : -W + 0.1, m.seat, { r: 0.04, skip: s > 0 ? '+z' : '-z' });
            w.tube([9.2, 1.04, s * (W - 0.09)], [12.0, 1.04, s * (W - 0.09)], 0.017, m.steel, 8);
          }
        }
        w.rail(0.95, -0.98, L - (kind === 'cab' ? 3.3 : 0.95), -0.98, 1.78);
        w.rail(0.95, 0.98, L - (kind === 'cab' ? 3.3 : 0.95), 0.98, 1.78);
        void r;
        w.probe(`car-${kind}`, 0.4, L - 0.4, z0 - 1.2, z0 + 1.2, 1.2);
        if (kind !== 'cab') {
          // the way through to the next car: rubber folds, a plate underfoot
          const a = L, b = CAR.PITCH, g = GATE + 0.12;
          w.floor(a, b, -g, g, 0, m.steel);
          w.wallZ(-g, a, b, 0, GATE_H + 0.1, 1, m.bellows);
          w.wallZ(g, a, b, 0, GATE_H + 0.1, -1, m.bellows);
          w.ceil(a, b, -g, g, GATE_H + 0.1, m.bellows);
          w.panel([(a + b) / 2, GATE_H + 0.08, 0], [0, 0, 0.16], [-0.16, 0, 0], [5, 4.7, 4.2]);
          w.box((a + b) / 2 - 0.16, (a + b) / 2 + 0.16, GATE_H + 0.085, GATE_H + 0.1, -0.16, 0.16, m.lamp, { small: true });
        }
      }),
    );
  }
  // the door between two cars, on its own: it slides
  w.in('leaf', () =>
    w.at(0, 0, 90, 0, () => {
      w.wallX(-0.02, -GATE, GATE, 0, GATE_H, -1, m.door, [[-0.34, 0.34, 0.92, 1.76]]);
      w.wallX(0.02, -GATE, GATE, 0, GATE_H, 1, m.door, [[-0.34, 0.34, 0.92, 1.76]]);
      for (const [y0, y1, a, b] of [[0.88, 0.92, -0.38, 0.38], [1.76, 1.8, -0.38, 0.38], [0.92, 1.76, -0.38, -0.34], [0.92, 1.76, 0.34, 0.38]]) w.box(-0.028, 0.028, y0, y1, a, b, m.frame, { small: true });
      for (const s of [-1, 1]) w.box(s * 0.05 - 0.012, s * 0.05 + 0.012, 0.95, 1.25, 0.43, 0.47, m.steel, { small: true });
      for (const s of [-1, 1]) w.panel([s * 2.2, 2.2, 0], [0, 0, 0.8 * s], [-s * 0.5, 0.5, 0], [2.6, 2.5, 2.3]);
    }),
  );
  w.data = { L, W, H, PITCH: CAR.PITCH, GATE, GATE_H, z: kinds, doors: DOORS, wins: [[0.35, 1.65], [3.65, 6.75], [8.85, 11.95], [13.95, 15.25]] };
  return w;
}
