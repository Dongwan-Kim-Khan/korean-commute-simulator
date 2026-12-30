import * as THREE from 'three';
import { Sink, softBox } from '../../entities/Toy';

/**
 * The movable things of the food alley as single geometries: tables, stools, crates, kegs, umbrellas, a
 * scooter, and simple people for crowds. Origin on the floor, front = +z. All of them are drawn many at a time
 * (InstancedMesh), so each has to be cheap; the colour of an instance multiplies the ones painted here.
 */
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
export const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, order: THREE.EulerOrder = 'XYZ'): THREE.Matrix4 => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, order)), S.set(sx, sy, sz));
const cyl = (r0: number, r1: number, h: number, n = 12): THREE.BufferGeometry => new THREE.CylinderGeometry(r0, r1, h, n);
const ball = (r: number, a = 12, b = 9): THREE.BufferGeometry => new THREE.SphereGeometry(r, a, b);

const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: (k: Sink) => void): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    const k = new Sink();
    make(k);
    g = k.build(false);
    cache.set(key, g);
  }
  return g;
};

const GREEN = '#3f9a5c';
const BROWN = '#7a4a22';

/** A soju or beer bottle standing at (x, y, z). */
function bottle(k: Sink, x: number, y: number, z: number, beer = false): void {
  const c = beer ? BROWN : GREEN;
  const r = beer ? 0.036 : 0.031;
  k.add(cyl(r, r, 0.15, 9), c, at(x, y + 0.075, z));
  k.add(cyl(0.012, r, 0.05, 9), c, at(x, y + 0.175, z));
  k.add(cyl(0.012, 0.012, 0.045, 7), c, at(x, y + 0.22, z));
  k.add(cyl(r + 0.0015, r + 0.0015, 0.06, 9), beer ? '#f2d27a' : '#f7f4ea', at(x, y + 0.075, z));
}

/** Plastic table with somebody's dinner on it: blue, 0.84 across, top at 0.74. */
export const table = (): THREE.BufferGeometry => once('table', (k) => {
  k.add(softBox(0.86, 0.045, 0.86, 0.12, 14), '#2f74d8', at(0, 0.735, 0));
  k.add(new THREE.BoxGeometry(0.8, 0.05, 0.8), '#2560ba', at(0, 0.7, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(cyl(0.03, 0.024, 0.7, 7), '#2f74d8', at(x * 0.33, 0.35, z * 0.33, 1, 1, 1, z * 0.07, 0, -x * 0.07));
  // the yellow pot on its burner
  k.add(cyl(0.15, 0.16, 0.05, 12), '#2d3038', at(0, 0.785, 0));
  k.add(cyl(0.155, 0.125, 0.09, 14), '#f0c22e', at(0, 0.855, 0));
  k.add(cyl(0.138, 0.138, 0.012, 14), '#d8482a', at(0, 0.898, 0));
  for (const s of [1, -1]) k.add(softBox(0.05, 0.014, 0.05, 0.4, 6), '#f0c22e', at(s * 0.175, 0.88, 0));
  for (const [a, b] of [[0.05, 0.03], [-0.06, 0.04], [0.02, -0.07]]) k.add(ball(0.026, 7, 5), '#fff3da', at(a, 0.905, b, 1, 0.5, 1));
  bottle(k, 0.29, 0.757, 0.24);
  bottle(k, 0.31, 0.757, 0.12);
  bottle(k, -0.28, 0.757, -0.26, true);
  for (const [a, b] of [[0.18, 0.3], [-0.3, 0.1], [-0.12, -0.31]]) k.add(cyl(0.022, 0.017, 0.035, 8), '#e9f4f6', at(a, 0.775, b));
  k.add(cyl(0.075, 0.055, 0.025, 10), '#f7f4ea', at(-0.27, 0.772, 0.29));
  k.add(ball(0.05, 8, 5), '#d8482a', at(-0.27, 0.785, 0.29, 1, 0.45, 1));
});

/** Red plastic stool, 0.4 high. */
export const stool = (): THREE.BufferGeometry => once('stool', (k) => {
  k.add(cyl(0.165, 0.175, 0.04, 14), '#e2433a', at(0, 0.395, 0));
  k.add(cyl(0.15, 0.2, 0.36, 12), '#c8352e', at(0, 0.19, 0));
  k.add(cyl(0.05, 0.05, 0.012, 8), '#8c211d', at(0, 0.414, 0));
});

/** A crate with the necks of the bottles showing, 0.46 x 0.32 x 0.34. The colour comes from the instance. */
export const crate = (): THREE.BufferGeometry => once('crate', (k) => {
  k.add(softBox(0.48, 0.1, 0.36, 0.12, 8), '#ffffff', at(0, 0.05, 0));
  k.add(softBox(0.48, 0.07, 0.36, 0.12, 8), '#ffffff', at(0, 0.27, 0));
  k.add(new THREE.BoxGeometry(0.46, 0.16, 0.34), '#8f8f8f', at(0, 0.17, 0));
  for (const s of [1, -1]) k.add(softBox(0.14, 0.06, 0.012, 0.3, 6), '#3a3a3a', at(0, 0.18, s * 0.176));
  for (let i = 0; i < 8; i += 1) {
    const x = -0.165 + (i % 4) * 0.11;
    const z = i < 4 ? -0.075 : 0.075;
    k.add(cyl(0.013, 0.03, 0.09, 7), i % 3 ? GREEN : BROWN, at(x, 0.32, z));
    k.add(cyl(0.015, 0.015, 0.014, 6), '#f3c33c', at(x, 0.37, z));
  }
});

/** A steel keg standing up, 0.6 high, 0.22 round. */
export const KEG_R = 0.23;
export const keg = (): THREE.BufferGeometry => once('keg', (k) => {
  const pts = [[0.001, 0], [0.19, 0], [0.205, 0.02], [0.205, 0.08], [0.23, 0.1], [0.23, 0.17], [0.215, 0.19], [0.215, 0.29], [0.23, 0.31], [0.23, 0.38], [0.205, 0.41], [0.205, 0.55], [0.19, 0.57], [0.17, 0.57], [0.165, 0.53], [0.001, 0.52]];
  k.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 16), '#b9c3d2');
  k.add(new THREE.CylinderGeometry(0.217, 0.217, 0.075, 16, 1, true), '#e8a92e', at(0, 0.24, 0));
  k.add(cyl(0.03, 0.03, 0.04, 8), '#3a3f4a', at(0, 0.54, 0));
  // something that shows how fast it rolls
  for (const a of [0, Math.PI]) k.add(softBox(0.16, 0.05, 0.02, 0.3, 6), '#c8352e', at(Math.sin(a) * 0.212, 0.24, Math.cos(a) * 0.212, 1, 1, 1, 0, a, 0));
});

/** An open umbrella over a head: rim at 1.86, top at 2.16, radius 0.66. */
export const UMBRELLA_R = 0.66;
export const umbrella = (): THREE.BufferGeometry => once('umbrella', (k) => {
  const pts = [[0.001, 2.16], [0.14, 2.145], [0.3, 2.095], [0.46, 2.01], [0.58, 1.92], [0.66, 1.85]].map(([r, y]) => new THREE.Vector2(r, y));
  const top = new THREE.LatheGeometry(pts, 8);
  k.add(top, '#ffffff');
  // darker underneath
  const under = new THREE.LatheGeometry([...pts].reverse().map((q) => new THREE.Vector2(Math.max(0.001, q.x - 0.004), q.y - 0.012)), 8);
  k.add(under, '#7d8496');
  k.add(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4, 1, true), '#d7dbe4', at(0, 1.66, 0));
  k.add(new THREE.ConeGeometry(0.014, 0.09, 5), '#d7dbe4', at(0, 2.2, 0));
});

export interface FolkLook {
  coat: string;
  trousers: string;
  hair: string;
  skin?: string;
  /** Holding something up (an umbrella) with this arm. */
  up?: boolean;
  /** Both arms in the air, for people who clap. */
  clap?: boolean;
  cap?: string;
}
/** Somebody in a crowd: under 500 triangles, the same proportions as everybody else. */
export const folk = (key: string, o: FolkLook): THREE.BufferGeometry => once(`folk-${key}`, (k) => {
  const skin = o.skin ?? '#efc39d';
  const body = new THREE.LatheGeometry([[0.19, 0.4], [0.235, 0.48], [0.225, 0.8], [0.18, 1.02], [0.06, 1.12]].map(([r, y]) => new THREE.Vector2(r, y)), 9);
  k.add(body, o.coat, at(0, 0, 0, 1, 1, 0.84));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 6, 1, true), o.trousers, at(s * 0.092, 0.27, 0));
    k.add(ball(0.09, 6, 4), '#2b2833', at(s * 0.092, 0.05, 0.03, 0.75, 0.55, 1.25));
  }
  k.add(ball(0.262, 11, 8), skin, at(0, 1.385, 0));
  k.add(new THREE.SphereGeometry(0.283, 11, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), o.cap ?? o.hair, at(0, 1.395, -0.02, 1, 1, 1, -0.38, 0, 0));
  for (const s of [1, -1]) k.add(ball(0.03, 5, 4), '#2b211f', at(s * 0.088, 1.385, 0.242, 1, 1.35, 0.5));
  const limb = (r: number, h: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r * 0.86, h, 6, 1, true);
  const arm = (s: number, raised: boolean): void => {
    if (raised) {
      k.add(limb(0.07, 0.32), o.coat, at(s * 0.23, 1.06, 0.08, 1, 1, 1, 0.7, 0, -s * 0.2));
      k.add(ball(0.055, 6, 5), skin, at(s * 0.2, 1.22, 0.18));
    } else {
      k.add(limb(0.072, 0.42), o.coat, at(s * 0.262, 0.83, 0.0, 1, 1, 1, 0, 0, s * 0.12));
      k.add(ball(0.055, 6, 5), skin, at(s * 0.287, 0.6, 0.01));
    }
  };
  if (o.clap) {
    for (const s of [1, -1]) {
      k.add(limb(0.07, 0.36), o.coat, at(s * 0.2, 1.02, 0.18, 1, 1, 1, 1.0, 0, s * 0.5));
      k.add(ball(0.058, 6, 5), skin, at(s * 0.06, 1.13, 0.32));
    }
  } else {
    arm(-1, !!o.up);
    arm(1, false);
  }
});

export const FOLK: Record<string, FolkLook> = {
  fanA: { coat: '#33456f', trousers: '#262b3a', hair: '#2a2221', clap: true },
  fanB: { coat: '#d9b98a', trousers: '#3b3f4d', hair: '#4a3222', clap: true, skin: '#f7d3b2' },
  fanC: { coat: '#a33a45', trousers: '#2f3444', hair: '#33261f', clap: true, cap: '#3f7fd8' },
  navy: { coat: '#33456f', trousers: '#262b3a', hair: '#2a2221', up: true },
  sand: { coat: '#d9b98a', trousers: '#3b3f4d', hair: '#4a3222', up: true, skin: '#f7d3b2' },
  wine: { coat: '#a33a45', trousers: '#2f3444', hair: '#2a2221', up: true },
  olive: { coat: '#6d7a48', trousers: '#4a4642', hair: '#33261f', up: true, cap: '#e8b23a' },
  cream: { coat: '#efe6d2', trousers: '#404c6c', hair: '#74492e', up: true, skin: '#e2ae85' },
  plum: { coat: '#6d4f94', trousers: '#2b2d38', hair: '#22242f', up: true },
};

/** Whoever rides it, as they sit. */
function ridePart(k: Sink): void {
  k.add(new THREE.LatheGeometry([[0.001, 0.0], [0.19, 0], [0.22, 0.08], [0.21, 0.36], [0.17, 0.54], [0.001, 0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 12), '#2f8f6a', at(0, 0.84, -0.22, 1, 1, 0.86, 0.16, 0, 0));
  k.add(softBox(0.36, 0.05, 0.02, 0.2, 6), '#e9f5a0', at(0, 1.14, -0.36, 1, 1, 1, 0.16, 0, 0), 0, 0, null, 0.8);
  for (const s of [1, -1]) {
    k.add(cyl(0.07, 0.058, 0.52, 8), '#2f8f6a', at(s * 0.29, 1.18, 0.06, 1, 1, 1, 1.28, 0, s * 0.12));
    k.add(ball(0.06, 8, 6), '#2b2833', at(s * 0.32, 1.1, 0.33));
    k.add(cyl(0.09, 0.08, 0.46, 8), '#2f3444', at(s * 0.13, 0.78, 0.04, 1, 1, 1, 1.35, 0, 0));
    k.add(cyl(0.075, 0.06, 0.36, 8), '#2f3444', at(s * 0.14, 0.6, 0.27));
    k.add(softBox(0.12, 0.08, 0.22, 0.5, 8), '#1f2028', at(s * 0.14, 0.44, 0.31));
  }
  // helmet with a visor
  k.add(ball(0.29, 16, 12), '#fff3da', at(0, 1.62, -0.12));
  k.add(new THREE.SphereGeometry(0.296, 14, 7, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.36, Math.PI * 0.26), '#242938', at(0, 1.62, -0.12, 1, 1, 1, 0, 0, 0));
  k.add(softBox(0.08, 0.02, 0.5, 0.4, 8), '#e8452f', at(0, 1.9, -0.14));
}
/** The rider alone, sitting on the road (origin under the seat). */
export const rider = (): THREE.BufferGeometry => once('rider', (k) => ridePart(k)).clone().translate(0, -0.5, 0);

/** 배달 스쿠터 with whoever rides it, nose at +z, 1.9 long. */
export const scooter = (seated = true): THREE.BufferGeometry => once(seated ? 'scooter' : 'scooterEmpty', (k) => {
  const red = '#e8452f';
  for (const z of [0.72, -0.62]) {
    k.add(new THREE.TorusGeometry(0.21, 0.075, 8, 18), '#22242c', at(0, 0.27, z, 1, 1, 1, 0, Math.PI / 2, 0));
    k.add(cyl(0.12, 0.12, 0.06, 12), '#c9ced8', at(0, 0.27, z, 1, 1, 1, 0, 0, Math.PI / 2));
  }
  k.add(softBox(0.42, 0.12, 0.62, 0.35, 12), red, at(0, 0.36, 0.08));
  k.add(softBox(0.44, 0.38, 0.8, 0.45, 14), red, at(0, 0.56, -0.5));
  k.add(softBox(0.34, 0.12, 0.72, 0.5, 12), '#2a2c35', at(0, 0.78, -0.36));
  k.add(softBox(0.4, 0.72, 0.14, 0.45, 12), red, at(0, 0.72, 0.5, 1, 1, 1, -0.3, 0, 0));
  k.add(softBox(0.3, 0.1, 0.36, 0.5, 10), '#f7f2e6', at(0, 0.52, 0.76, 1, 1, 1, 0.16, 0, 0));
  k.add(ball(0.13, 12, 9), '#fff6d6', at(0, 0.92, 0.6, 1, 1, 0.7), 0, 0, null, 1);
  k.add(cyl(0.025, 0.025, 0.74, 8), '#22242c', at(0, 1.08, 0.36, 1, 1, 1, 0, 0, Math.PI / 2));
  for (const s of [1, -1]) k.add(cyl(0.032, 0.032, 0.14, 8), '#22242c', at(s * 0.36, 1.08, 0.36, 1, 1, 1, 0, 0, Math.PI / 2));
  // the box: the food in it is the reason for all of this
  k.add(softBox(0.62, 0.58, 0.56, 0.12, 14), '#ffc62e', at(0, 1.14, -0.72));
  k.add(softBox(0.64, 0.08, 0.58, 0.2, 10), '#e0a51e', at(0, 1.4, -0.72));
  k.add(softBox(0.12, 0.08, 0.05, 0.4, 8), '#ff3a2a', at(0, 0.7, -0.93), 0, 0, null, 1);
  if (seated) ridePart(k);
});

/** Something out of a claw machine, 0.36 high: 0 bear, 1 chick, 2 radish. */
export const toy = (i: number): THREE.BufferGeometry => once(`toy${i}`, (k) => {
  const eye = (y: number, z: number, g = 0.055): void => {
    for (const s of [1, -1]) k.add(ball(0.016, 6, 5), '#2b211f', at(s * g, y, z));
  };
  if (i === 0) {
    k.add(ball(0.12, 12, 9), '#c98a4e', at(0, 0.12, 0));
    k.add(ball(0.075, 10, 7), '#f3dcb8', at(0, 0.11, 0.065, 1, 1, 0.7));
    k.add(ball(0.11, 12, 9), '#c98a4e', at(0, 0.28, 0));
    k.add(ball(0.045, 8, 6), '#f3dcb8', at(0, 0.265, 0.09));
    k.add(ball(0.015, 6, 5), '#2b211f', at(0, 0.28, 0.133));
    for (const s of [1, -1]) {
      k.add(ball(0.04, 8, 6), '#c98a4e', at(s * 0.085, 0.37, 0));
      k.add(ball(0.045, 8, 6), '#c98a4e', at(s * 0.12, 0.15, 0.04));
      k.add(ball(0.055, 8, 6), '#c98a4e', at(s * 0.075, 0.035, 0.07));
    }
    eye(0.305, 0.1);
  } else if (i === 1) {
    k.add(ball(0.15, 14, 10), '#ffd23f', at(0, 0.15, 0));
    k.add(new THREE.ConeGeometry(0.035, 0.07, 8), '#f07a1e', at(0, 0.17, 0.165, 1, 1, 1, Math.PI / 2, 0, 0));
    for (const s of [1, -1]) {
      k.add(ball(0.06, 8, 6), '#f3b92a', at(s * 0.14, 0.14, 0, 0.4, 1, 1.2));
      k.add(ball(0.03, 6, 5), '#f07a1e', at(s * 0.05, 0.012, 0.05, 1, 0.4, 1.6));
    }
    k.add(ball(0.02, 6, 5), '#ffd23f', at(0, 0.31, 0, 0.7, 1.8, 0.7));
    eye(0.2, 0.128);
  } else {
    k.add(ball(0.13, 12, 10), '#fbf7ec', at(0, 0.17, 0, 0.95, 1.3, 0.95));
    k.add(ball(0.118, 12, 7), '#9fd06a', at(0, 0.27, 0, 0.95, 0.72, 0.95));
    for (const s of [-1, 0, 1]) k.add(ball(0.03, 7, 6), '#4fa04a', at(s * 0.045, 0.4, 0, 0.7, 2.2, 0.7, 0, 0, -s * 0.5));
    eye(0.2, 0.115);
    k.add(softBox(0.04, 0.012, 0.012, 0.4, 5), '#a5524a', at(0, 0.165, 0.127));
  }
});
