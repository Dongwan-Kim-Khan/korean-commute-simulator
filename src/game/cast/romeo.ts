import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type PersonLook, type Tailor } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, part, pick, poses, prowl, puffs, runs, see, shove, sound, tall, volley, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, spot, TAU, turnTo, WARM } from './kit';

/**
 * 유선 이어폰의 로미오와 줄리엣. Two people, one pair of earphones, and the cord across the way of everybody else.
 *  line    one on either side of the aisle, the cord between them: over it. From the second third on they come back
 *  hearts  one from him, one from her: back
 *  hug     the player is between the two: out of there, and they meet
 *  spin    round and round, hand in hand: out of the way
 *  five    a high five: can be answered
 * She is somebody of her own (an ordinary Npc with `lead`): whatever hits her is felt by both.
 */
declare module '../../entities/Props' {
  interface PropNames {
    loveHeart: 1; brokenHeart: 1; earbud: 1;
  }
}
const PINK = '#ff7f9f';
const ROSE = '#ff4f7c';
const CREAM = '#fff6e6';
const WHITE = '#fbfbff';
/** Half a metre and a bit from him to her. */
const APART = 0.6;

/** One half of a heart (-1 = the one on the left of whoever looks at it), 1 up to its shoulders, flat side at 0. */
function half(r: number, s: 1 | -1): THREE.Shape {
  const h = new THREE.Shape();
  h.moveTo(0, -0.95 * r);
  h.bezierCurveTo(s * 0.35 * r, -0.55 * r, s * r, -0.1 * r, s * r, 0.36 * r);
  h.bezierCurveTo(s * r, 0.86 * r, s * 0.3 * r, 0.96 * r, 0, 0.46 * r);
  h.lineTo(0, -0.95 * r);
  return h;
}
const slab = (r: number, s: 1 | -1, deep: number, bevel: number): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(half(r, s), { depth: deep, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 9 }).translate(0, 0, -deep / 2);
defineProp('loveHeart', (k, at0) => {
  for (const s of [1, -1] as const) k.add(slab(0.15, s, 0.05, 0.026), ROSE, at0(0, 0, 0), 0, 0, null, 0.25);
  k.add(new THREE.SphereGeometry(0.03, 10, 8), '#ffd3de', at0(-0.075, 0.075, 0.05, 1.3, 0.9, 0.5, 0, 0, 0.6), 0, 0, null, 0.6);
});
defineProp('brokenHeart', (k, at0) => {
  k.add(slab(0.15, 1, 0.05, 0.026), ROSE, at0(0.045, 0, 0, 1, 1, 1, 0, 0, -0.3), 0, 0, null, 0.2);
  k.add(slab(0.15, -1, 0.05, 0.026), ROSE, at0(-0.045, 0, 0, 1, 1, 1, 0, 0, 0.3), 0, 0, null, 0.2);
});
defineProp('earbud', (k, at0) => {
  k.add(new THREE.SphereGeometry(0.032, 12, 9), WHITE, at0(0, 0, 0));
  k.add(new THREE.CapsuleGeometry(0.012, 0.055, 4, 9), WHITE, at0(0, -0.045, 0.004));
});

// ---- the cord: three strands (his ear, her ear, the phone) that meet in the middle
const STRANDS = 3;
const PTS = 9;
const cordMaterial = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: WHITE, side: THREE.DoubleSide });
WARM.push(() => new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), cordMaterial()));
const [CA, CB, CD, CU, CV] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
class Cord {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly pos = new THREE.BufferAttribute(new Float32Array(STRANDS * PTS * 9), 3);
  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    const ix: number[] = [];
    for (let s = 0; s < STRANDS; s += 1) for (let i = 0; i < PTS - 1; i += 1) for (let j = 0; j < 3; j += 1) {
      const a = (s * PTS + i) * 3 + j;
      const b = (s * PTS + i) * 3 + ((j + 1) % 3);
      ix.push(a, a + 3, b, b, a + 3, b + 3);
    }
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, cordMaterial());
    this.mesh.frustumCulled = false;
  }

  /** Strand s from a to b, hanging `sag` lower in the middle. */
  lay(s: number, a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number): void {
    CD.subVectors(b, a);
    if (CD.lengthSq() < 1e-6) CD.set(0, 1e-3, 0);
    CD.normalize();
    CU.set(0, 1, 0).cross(CD);
    if (CU.lengthSq() < 1e-4) CU.set(1, 0, 0);
    CU.normalize();
    CV.crossVectors(CD, CU);
    for (let i = 0; i < PTS; i += 1) {
      const t = i / (PTS - 1);
      const y = -sag * 4 * t * (1 - t);
      for (let j = 0; j < 3; j += 1) {
        const [c, q] = [Math.cos((j * TAU) / 3) * r, Math.sin((j * TAU) / 3) * r];
        this.pos.setXYZ((s * PTS + i) * 3 + j, a.x + (b.x - a.x) * t + CU.x * c + CV.x * q, a.y + (b.y - a.y) * t + y + CU.y * c + CV.y * q, a.z + (b.z - a.z) * t + CU.z * c + CV.z * q);
      }
    }
    this.pos.needsUpdate = true;
  }
}

interface Kit {
  mate: Npc;
  cord: Cord;
  phone: THREE.Object3D;
  /** Where she is round him: 0 = in front, a quarter of the way = at his left, half of it = behind him. */
  ang: number;
  /** 0 = it hangs from their ears, 1 = it is tight between their hands. */
  tight: number;
  /** She is on his left (1) or on his right (-1). */
  side: 1 | -1;
  /** Pushes him from behind. */
  back: boolean;
  /** One has come out of an ear. */
  loose: number;
  /** Out of the picture: somewhere behind him. */
  away: THREE.Vector3 | null;
}
const kits = new WeakMap<Npc, Kit>();
const V = new THREE.Vector3();
const Q = new THREE.Vector3();

const LOVE = [523.25, 659.25, 783.99, 698.46, 659.25, 587.33];
/** What the two of them are listening to, as far as the others get it. */
const tune = (n: Npc, game: GameApi, i: number, k = 1): void => sound(n, game, 'sharedSong', (s, v) => {
  s.tone(LOVE[i % LOVE.length], 0.24, 'triangle', 0.09 * v * k);
  s.tone(LOVE[i % LOVE.length] * 2, 0.12, 'sine', 0.04 * v * k, undefined, 0.02);
}, 18);
const pluck = (n: Npc, game: GameApi, f = 180): void => sound(n, game, 'cordPluck', (s, v) => {
  s.tone(f, 0.3, 'triangle', 0.24 * v, f * 0.94);
  s.tone(f * 2.02, 0.16, 'square', 0.05 * v, f * 1.9);
}, 24);
function love(n: Npc, game: GameApi, c: number, p = spot(n, 0.28, 1.6, 0.1)): void {
  for (let i = 0; i < c; i += 1) puffs(game, p, 1, [ROSE, PINK, '#ffd3de'], { v: 0.7, up: 1.2, g: -0.6, size: 0.06, life: 0.9 });
}

/** The same thing on both of them. */
const outfit = (t: Tailor, s: 1 | -1): void => {
  // each has one half of it, and it only fits when they stand the right way round
  t.put('chest', shape(s > 0 ? 'roHalfR' : 'roHalfL', () => slab(0.105, s, 0.014, 0.006)), CREAM, s * -0.115, 0.9, t.front(0.205), { r: [0, s * -0.32, 0] });
  t.put('chest', shape('roCord', () => new THREE.CapsuleGeometry(0.009, 0.1, 4, 8)), CREAM, 0.035, 1.0, t.front(0.19));
  t.put('chest', shape('roCord', () => new THREE.CapsuleGeometry(0.009, 0.1, 4, 8)), CREAM, -0.035, 1.0, t.front(0.19));
  for (const q of [1, -1]) {
    t.put('head', shape('roBud', () => new THREE.SphereGeometry(0.034, 12, 9)), WHITE, q * 0.262, 1.355, 0.025);
    t.put('head', shape('roStem', () => new THREE.CapsuleGeometry(0.012, 0.05, 4, 8)), WHITE, q * 0.268, 1.305, 0.03);
  }
};
const HIS: Partial<PersonLook> = {
  skin: '#f1c6a0', outfit: 'hoodie', top: PINK, sleeves: PINK, bottom: CREAM, hairStyle: 'twoblock', hair: '#4a2f24', shoes: ROSE, height: 1.07, width: 1.02, eyes: 0.9, smile: true, flushed: true, wear: (t) => outfit(t, -1),
};
const HERS: PersonLook = {
  skin: '#f6d0ae', outfit: 'hoodie', top: PINK, sleeves: PINK, bottom: CREAM, hairStyle: 'bob', hair: '#2f2320', shoes: ROSE, height: 1.0, width: 1, eyes: 0.95, smile: true, flushed: true, wear: (t) => outfit(t, 1),
};

/** She goes there (as fast as v) and looks that way. */
function her(k: Kit, x: number, z: number, yaw: number, dt: number, v = 6): void {
  const m = k.mate;
  const dx = x - m.pos.x;
  const dz = z - m.pos.y;
  const l = Math.hypot(dx, dz);
  const s = Math.min(l, v * dt);
  if (l > 1e-4) m.pos.set(m.pos.x + (dx / l) * s, m.pos.y + (dz / l) * s);
  const go = s / Math.max(dt, 1e-3);
  const p = m.person;
  p.walkAmount += (Math.min(1, go / 2) - p.walkAmount) * (1 - Math.exp(-dt * 10));
  p.run = go > 3.4 ? 1 : 0;
  p.walkPhase += s * 3.6;
  turnTo(m, yaw, dt, 14);
}
/** A place on somebody's head or in their hand, seen from their own feet. */
function onBody(n: Npc, o: THREE.Object3D, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  o.localToWorld(out.set(x, y, z));
  return n.person.root.worldToLocal(out);
}
/** From where she stands to where he stands. */
function toHim(n: Npc, m: Npc, v: THREE.Vector3): THREE.Vector3 {
  const a = m.yaw - n.yaw;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const dx = m.pos.x - n.pos.x;
  const dz = m.pos.y - n.pos.y;
  const [cn, sn] = [Math.cos(n.yaw), Math.sin(n.yaw)];
  return v.set(v.x * c + v.z * s + (dx * cn - dz * sn), v.y + (m.room.floorAt(m.pos.x, m.pos.y) + m.lift) - (n.room.floorAt(n.pos.x, n.pos.y) + n.lift), -v.x * s + v.z * c + (dx * sn + dz * cn));
}
const Y1 = new THREE.Vector3();
const PH = new THREE.Vector3();
function lay(n: Npc, k: Kit, dt: number, time: number): void {
  const m = k.mate;
  const want = at(n, 'line') ? 1 : 0;
  k.tight += (want - k.tight) * (1 - Math.exp(-dt * 12));
  const e = k.side;
  onBody(n, n.person.head, e * 0.262, -0.08, 0.03, CA);
  toHim(n, m, onBody(m, m.person.head, -e * 0.262, -0.08, 0.03, CB));
  if (k.tight > 0.01) {
    CA.lerp(onBody(n, e > 0 ? n.person.handL : n.person.handR, 0, 0, 0, V), k.tight);
    CB.lerp(toHim(n, m, onBody(m, e > 0 ? m.person.handR : m.person.handL, 0, 0, 0, V)), k.tight);
  }
  if (k.loose > 0) CB.lerp(V.copy(CB).setY(CB.y - 0.55), Math.min(1, k.loose * 4));
  const buzz = k.tight * Math.sin(time * 70) * 0.012;
  Y1.addVectors(CA, CB).multiplyScalar(0.5);
  // down the front of the two of them, or low between their hands
  Y1.y -= 0.4 * (1 - k.tight) + 0.2 * k.tight + buzz;
  Y1.z += 0.3 * (1 - k.tight);
  const r = 0.0085 + k.tight * 0.008;
  k.cord.lay(0, CA, Y1, 0.045, r);
  k.cord.lay(1, Y1, CB, 0.045, r);
  onBody(n, e > 0 ? n.person.handR : n.person.handL, 0, 0.03, 0.02, PH);
  k.cord.lay(2, Y1, k.tight > 0.4 ? Y1 : PH, 0.06, r);
  k.cord.mesh.material.color.set(WHITE).lerp(V3(0.22, 0.62, 1), k.tight * (0.55 + 0.3 * Math.sin(time * 16)));
}
const C3 = new THREE.Color();
const V3 = (r: number, g: number, b: number): THREE.Color => C3.setRGB(r, g, b);

/** What she does while he does his. */
function hers(n: Npc, k: Kit): void {
  k.mate.person.own = (p, t) => {
    const f = n.f;
    if (!f) return;
    const e = k.side;
    // her own right hand is the one on his side when she is on his left
    const [near, far] = e > 0 ? (['R', 'L'] as const) : (['L', 'R'] as const);
    if (f.state === 'ko') {
      const q = clamp01(n.data.kneel ?? 0);
      const w = Math.sin(t * 13) * 0.04 * q;
      p.to('chest', q, 0.62, 0, 0);
      p.to('head', q, 0.24 + w, 0, w);
      hand(p, 'L', q, 0.15, 0.62 + w, 0.44);
      hand(p, 'R', q, -0.15, 0.62 - w, 0.44);
      foot(p, 'L', q, 0.12, 0.24, 0.2);
      foot(p, 'R', q, -0.12, 0.24, -0.16);
      return;
    }
    const u = f.state === 'wind' ? ease(clamp01(n.person.windup)) : 1;
    const s = f.state === 'strike' ? 1 : 0;
    if (k.away) {
      // cannot look, and does
      const w = Math.sin(t * 15) * 0.012;
      hand(p, 'L', 1, 0.09, 1.2 + w, 0.3, [1, -0.4, 0]);
      hand(p, 'R', 1, -0.09, 1.2 - w, 0.3, [-1, -0.4, 0]);
      p.to('chest', 1, 0.1, 0, 0);
      return;
    }
    if (k.back) {
      const w = Math.sin(t * 30) * 0.014;
      p.to('chest', 1, 0.42, 0, 0);
      p.to('head', 1, -0.2, 0, w * 3);
      hand(p, 'L', 1, 0.16, 1.02 + w, 0.44);
      hand(p, 'R', 1, -0.16, 1.02 - w, 0.44);
      foot(p, 'L', 1, 0.12, 0.07, 0.22);
      foot(p, 'R', 1, -0.12, 0.07, -0.26);
      return;
    }
    if (at(n, 'line')) {
      p.to('chest', 1, 0.62 * u, 0, 0);
      p.to('head', 1, -0.5 * u, 0, 0);
      hand(p, near, u, near === 'R' ? -0.36 : 0.36, 0.52, 0.3);
      return;
    }
    if (at(n, 'spin')) {
      hand(p, 'L', u, 0.15, 1.0, 0.45);
      hand(p, 'R', u, -0.15, 1.0, 0.45);
      p.to('head', 1, -0.3 * s, 0, Math.sin(t * 9) * 0.1);
      if (s) {
        p.to('thL', 1, -0.3 + Math.sin(t * 11) * 0.3, 0, 0);
        p.to('thR', 1, -0.3 - Math.sin(t * 11) * 0.3, 0, 0);
        p.to('shL', 1, 0.7, 0, 0);
        p.to('shR', 1, 0.7, 0, 0);
      }
      return;
    }
    if (at(n, 'hug')) {
      // arms wide open
      hand(p, 'L', u, s ? 0.2 : 0.42, 1.08, s ? 0.4 : 0.18, [1, 0.2, 0]);
      hand(p, 'R', u, s ? -0.2 : -0.42, 1.08, s ? 0.4 : 0.18, [-1, 0.2, 0]);
      p.to('chest', 1, s ? 0.3 : -0.08 * u, 0, 0);
      return;
    }
    if (at(n, 'five')) {
      hand(p, near, 1, near === 'R' ? -0.12 : 0.12, s ? 1.12 : 1.0 + 0.36 * u, s ? 0.47 : -0.02);
      p.to('chest', 1, s ? 0.36 : -0.16 * u, 0, 0);
      return;
    }
    if (at(n, 'hearts')) {
      // from the lips, off the hand
      const w = Math.sin(t * 7.5 + Math.PI);
      hand(p, far, 1, far === 'L' ? 0.1 : -0.1, 1.2, 0.36 + (s ? w * 0.09 : 0), [far === 'L' ? 1 : -1, -0.4, 0]);
      p.to('head', 1, s ? w * 0.12 : 0, 0, e * 0.12);
      return;
    }
    if (f.state === 'recover' || f.state === 'stagger') {
      // it is all in a knot
      const w = Math.sin(t * 8) * 0.05;
      hand(p, 'L', 1, 0.12, 0.98 + w, 0.36);
      hand(p, 'R', 1, -0.12, 0.98 - w, 0.36);
      p.to('head', 1, 0.36, 0, 0);
      return;
    }
    // hand in hand, head to head
    const w = Math.sin(t * 2.4) * 0.03;
    hand(p, near, 1, near === 'R' ? -0.3 : 0.3, 0.66, 0.06 + w, [near === 'R' ? -1 : 1, 0, -0.4]);
    const fond = n.data.fond ?? 0;
    p.to('head', 1, 0.03 - fond * 0.14, e * -0.62 * fond, e * 0.17 + w * 0.6);
    p.to('chest', 1, 0, 0, e * 0.05 + w * 0.5);
  };
}

export const romeo: VillainDef = {
  name: STARS.couple.name,
  page: '이어폰 줄 하나로 통로를 막는 둘. 줄을 잡고 달려오면 뛰어넘고, 하트는 차서 돌려준다. 둘 사이에 끼이면 빠져나온다. 비키면 둘이 부딪힌다',
  style: 'boss',
  busy: true,
  lines: ['자기야 이 노래 들어 봐', '선 밟으시면 안 돼요'],
  arm: { hp: 40, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: HIS,
  dress: (n, game) => {
    const p0 = spot(n, APART, 0, 0);
    const mate = game.spawnNpc('none', HERS, THREE.MathUtils.clamp(p0.x, n.room.minX + 0.3, n.room.maxX - 0.3), THREE.MathUtils.clamp(p0.z, n.room.minZ + 0.25, n.room.maxZ - 0.25), n.yaw, n.room, n.zone!);
    mate.lead = n;
    const cord = new Cord();
    n.person.root.add(cord.mesh);
    const phone = makeProp('phone');
    phone.position.set(0, 0.02, 0.03);
    phone.rotation.x = -0.6;
    n.person.handR.add(phone);
    const k: Kit = { mate, cord, phone, ang: Math.PI / 2, tight: 0, side: 1, back: false, loose: 0, away: null };
    kits.set(n, k);
    hers(n, k);
    poses(n, (p, t, q) => {
      const e = k.side;
      const w = Math.sin(t * 2.4) * 0.03;
      const [near, far] = e > 0 ? (['L', 'R'] as const) : (['R', 'L'] as const);
      hand(p, near, q, near === 'L' ? 0.3 : -0.3, 0.66, 0.06 + w, [near === 'L' ? 1 : -1, 0, -0.4]);
      hand(p, far, q, far === 'L' ? 0.14 : -0.14, 0.94, 0.33);
      const fond = n.data.fond ?? 0;
      p.to('head', q, 0.08 - fond * 0.08, e * 0.62 * fond, e * -0.15 + w * 0.6);
      p.to('chest', q, 0, 0, e * -0.05 + w * 0.5);
    }, {
      line: (p, t, u) => {
        const near = k.side > 0 ? 'L' : 'R';
        p.to('chest', 1, 0.62 * u, 0, 0);
        p.to('head', 1, -0.5 * u, 0, Math.sin(t * 20) * 0.03);
        hand(p, near, u, near === 'L' ? 0.36 : -0.36, 0.52, 0.3);
      },
      hearts: (p, t, _, s) => {
        const w = Math.sin(t * 7.5);
        hand(p, 'R', 1, -0.1, 1.2, 0.36 + (s > 0 ? w * 0.09 : 0), [-1, -0.4, 0]);
        hand(p, 'L', 1, 0.3, 0.66, 0.06, [1, 0, -0.4]);
        p.to('head', 1, s > 0 ? w * 0.12 : 0, 0, -0.12 * k.side);
      },
      hug: (p, _, u, s) => {
        const q = s > 0 ? 1 : 0;
        hand(p, 'L', u, q ? 0.2 : 0.42, 1.08, q ? 0.4 : 0.18, [1, 0.2, 0]);
        hand(p, 'R', u, q ? -0.2 : -0.42, 1.08, q ? 0.4 : 0.18, [-1, 0.2, 0]);
        p.to('chest', 1, q ? 0.3 : -0.08 * u, 0, 0);
      },
      spin: (p, t, u, s) => {
        hand(p, 'L', u, 0.15, 1.0, 0.45);
        hand(p, 'R', u, -0.15, 1.0, 0.45);
        p.to('chest', 1, s > 0 ? -0.34 : 0, 0, 0);
        p.to('head', 1, s > 0 ? -0.2 : 0.05, 0, Math.sin(t * 9) * 0.1);
        if (s > 0) foot(p, 'L', 1, 0.2, 0.07 + Math.abs(Math.sin(t * 16)) * 0.06, 0.1);
      },
      five: (p, _, u, s) => {
        const near = k.side > 0 ? 'L' : 'R';
        hand(p, near, 1, near === 'L' ? 0.12 : -0.12, s > 0 ? 1.12 : 1.0 + 0.36 * u, s > 0 ? 0.47 : -0.02);
        p.to('chest', 1, s > 0 ? 0.36 : -0.16 * u, 0, 0);
        foot(p, 'R', 1, -0.12, 0.07, s > 0 ? 0.28 : 0);
      },
    }, (p, t) => {
      const w = Math.sin(t * 8 + 1) * 0.05;
      hand(p, 'L', 1, 0.12, 0.98 + w, 0.36);
      hand(p, 'R', 1, -0.12, 0.98 - w, 0.36);
      p.to('head', 1, 0.36, 0, 0);
      p.to('chest', 1, 0.2, 0, 0);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    const m = k.mate;
    m.room = n.room;
    k.loose = Math.max(0, k.loose - dt);
    if (f.state === 'ko') {
      // to his side, and a decision
      if (!m.standing) return;
      n.data.over = (n.data.over ?? 0) + dt;
      const { x, z } = n.person.root.position;
      const { player } = game;
      // on the far side of him, once the others have seen enough
      const [ex, ez] = [x - player.pos.x, z - player.pos.y];
      const el = Math.hypot(ex, ez) || 1;
      const { room } = m;
      const tx = THREE.MathUtils.clamp(x + (ex / el) * 0.72, room.minX + 0.3, room.maxX - 0.3);
      const tz = THREE.MathUtils.clamp(z + (ez / el) * 0.72, room.minZ + 0.15, room.maxZ - 0.15);
      const go = n.data.over > 2 && n.data.kneel < 0.05;
      her(k, go ? tx : m.pos.x, go ? tz : m.pos.y, Math.atan2(x - m.pos.x, z - m.pos.y), dt, 3.2);
      m.person.mouthOpen = 0.2;
      const by = n.data.over > 2 && Math.hypot(x - m.pos.x, z - m.pos.y) < 1.1 && n.data.over < 9;
      n.data.kneel = clamp01((n.data.kneel ?? 0) + (by ? dt * 4 : -dt * 4));
      m.person.raise = -0.17 * n.data.kneel;
      if (by && !n.data.told) {
        n.data.told = 1;
        game.say(m, '자기야', 1.1, 'loud');
        game.later(1500, () => game.npcs.includes(m) && game.say(m, '우리 이제 무선 사자', 2.2, 'loud'));
      }
      return;
    }
    if (f.awake) game.boss(STARS.couple.name, Math.max(0.012, f.hp / f.max));
    const glad = n.data.fond ? 0.42 : at(n, 'spin') || at(n, 'hearts') ? 0.5 : f.state === 'near' && !f.duel?.due ? 0.26 : 0;
    n.person.mouthOpen = glad;
    m.person.mouthOpen = k.back ? 0.4 : glad;
    if (k.away) {
      her(k, k.away.x, k.away.z, Math.atan2(n.pos.x - m.pos.x, n.pos.y - m.pos.y), dt, 14);
      m.person.turn.x = 0;
      m.person.raise = 0;
    } else if (!at(n, 'line') && !at(n, 'hug') && !at(n, 'spin', 'strike')) {
      // at his left, or behind him while he needs a push; never through him
      const want = k.back ? Math.PI : at(n, 'spin') ? 0 : Math.PI / 2;
      k.ang += (want - k.ang) * (1 - Math.exp(-dt * 7));
      const r = k.back ? 0.5 : at(n, 'spin') ? 0.82 : APART;
      const to = spot(n, Math.sin(k.ang) * r, 0, Math.cos(k.ang) * r, Q);
      const { room } = n;
      her(k, THREE.MathUtils.clamp(to.x, room.minX + 0.25, room.maxX - 0.25), THREE.MathUtils.clamp(to.z, room.minZ + 0.12, room.maxZ - 0.12), at(n, 'spin') ? n.yaw + Math.PI : n.yaw, dt, 7);
      m.person.turn.x += (0 - m.person.turn.x) * (1 - Math.exp(-dt * 12));
      m.person.raise += (0 - m.person.raise) * (1 - Math.exp(-dt * 12));
    }
    const left = (m.pos.x - n.pos.x) * Math.cos(n.yaw) - (m.pos.y - n.pos.y) * Math.sin(n.yaw);
    if (Math.abs(left) > 0.12) k.side = left > 0 ? 1 : -1;
    lay(n, k, dt, game.time);
    // a little of it comes through
    n.data.song = (n.data.song ?? 0) - dt;
    if (n.data.song <= 0 && f.state === 'near' && f.awake && !game.cine.on) {
      n.data.song = 0.42;
      n.data.note = (n.data.note ?? 0) + 1;
      tune(n, game, n.data.note, 0.5);
    }
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    if (choose(n, game, d, [['line', 1.9, 1.9, 12], ['hearts', 1.5, 2.3, 10], ['hug', 1.7, 0.9, 6], ['spin', 1.6, 0, 3], ['five', 2, 0, 2.5]])) return true;
    prowl(n, game, dt, d, 2.1, 4.4, 2.1);
    // room for two: he keeps to one side
    const mid = (n.room.minZ + n.room.maxZ) / 2;
    if (Math.abs(n.room.maxZ - n.room.minZ) < 4) n.pos.y += (mid + 0.28 * Math.sign(Math.sin(n.yaw) || 1) - n.pos.y) * (1 - Math.exp(-dt * 3.2));
    return true;
  },
  moves: (n, game) => [
    {
      id: 'line', ask: 'jump', area: { shape: 'lane', r: 12, w: 0.78 }, still: true, wind: 1.05, strike: 9, recover: 1.3, cool: [0.8, 1.6], near: 0, far: 12,
      now: () => {
        const e = (game.player.pos.x - n.pos.x) * n.f!.dx;
        return n.f!.state === 'strike' && e > 0.1 && e < 2.2 ? 'jump' : null;
      },
      due: (_, t) => {
        const e = (game.player.pos.x - n.pos.x) * n.f!.dx;
        return e > 0 && !n.data.met ? { ask: 'jump', left: Math.max(0, -t) + Math.max(0, n.data.halt) + Math.max(0, e - 0.24) / 6.1 } : null;
      },
      start: () => {
        const f = n.f!;
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        n.data.pass = 0;
        n.data.met = 0;
        n.data.halt = 0;
        n.data.hs = f.dx;
        pluck(n, game, 150);
        game.say(n, pick(game, ['지나갈게요', '줄 조심하세요']), 1.1, 'loud');
      },
      ready: (_, __, dt) => lanes(n, dt),
      act: (_, q, dt, first) => {
        const f = n.f!;
        const { player, body } = game;
        if (first) {
          pluck(n, game, 240);
          game.audio.throwWhoosh(0.8);
        }
        lanes(n, dt);
        if (n.data.halt > 0) {
          // round, and once more
          n.data.halt -= dt;
          turnTo(n, Math.atan2(f.dx, 0), dt, 16);
          n.person.walkAmount *= Math.exp(-dt * 12);
          if (n.data.halt <= 0) pluck(n, game, 260);
          return undefined;
        }
        const go = game.fight.dashOn(n, 6.1 * Math.min(1, 0.45 + q * 30), dt);
        const e = (player.pos.x - n.pos.x) * f.dx;
        if (!n.data.met && e < 0.24 && e > -0.34) {
          if (body.y - n.room.floorAt(player.pos.x, player.pos.y) < 0.26 && body.move !== 'hang') {
            n.data.met = 1;
            if (game.hurt(10 * f.dmgK * game.fight.dmgK, f.dx, 0, 4, n)) {
              game.fx.pop('걸림', game.headPos(null), 'hit', 1.1);
              pluck(n, game, 120);
            }
          }
        }
        if (go && e > -2.3) return undefined;
        n.data.pass += 1;
        if (n.data.pass >= Math.min(3, part(n) + (part(n) > 1 ? 1 : 0))) return true;
        f.dx *= -1;
        n.data.met = 0;
        n.data.halt = 0.42;
        game.fx.landDust(spot(n, 0, 0.05, 0.2), 8, 2);
        game.say(k0(n).mate, pick(game, ['한 번 더', '자기야 뒤에']), 0.9, 'loud');
        return undefined;
      },
    },
    volley(n, game, {
      id: 'hearts', count: () => 2 + part(n), every: 0.42, wind: 0.75,
      start: () => {
        game.say(n, pick(game, ['자기 먼저', '내가 더 사랑해']), 1.0, 'loud');
        game.later(420, () => n.f?.state !== 'ko' && game.say(k0(n).mate, pick(game, ['아니 자기 먼저', '내가 더']), 1.0, 'loud'));
      },
      shot: (i) => ({ prop: 'loveHeart', scale: 1.15, dmg: 6, speed: 8.4, spread: [0, 0.06, -0.06, 0.03, -0.03][i % 5], spin: [0, 7, 0], from: i % 2 ? spot(k0(n).mate, 0, 1.18, 0.5) : spot(n, 0, 1.24, 0.5), onHit: () => love(n, game, 8, game.headPos(null)) }),
      each: (i) => {
        tune(n, game, i * 2, 2.4);
        love(i % 2 ? k0(n).mate : n, game, 2, spot(i % 2 ? k0(n).mate : n, 0, 1.3, 0.4));
      },
    }),
    {
      id: 'hug', ask: 'side', area: { shape: 'round', r: 0.95, there: true }, still: true, wind: 1.15, strike: 0.5, recover: 0.8, cool: [0.8, 1.6], near: 0, far: 6,
      start: () => {
        n.data.hug = 0;
        game.say(n, pick(game, ['이리 와', '안아 줘']), 1.0, 'loud');
        game.later(300, () => n.f?.state !== 'ko' && game.say(k0(n).mate, '자기야', 0.9, 'loud'));
      },
      ready: (_, q, dt) => {
        const s = n.f!.spot;
        if (!s) return;
        const k = k0(n);
        const m = k.mate;
        const { room } = n;
        const mid = (room.minZ + room.maxZ) / 2;
        if (!n.data.hug) {
          n.data.hug = 1;
          n.data.ux = Math.sign(n.pos.x - s.x) || 1;
          n.data.mx = m.pos.x;
          n.data.mz = m.pos.y;
        }
        // he to this end of it, she round the player to the other
        const e = ease(clamp01(q * 1.25));
        const ax = THREE.MathUtils.clamp(s.x + n.data.ux * 1.5, room.minX + 0.3, room.maxX - 0.3);
        n.pos.x += (ax - n.pos.x) * (1 - Math.exp(-dt * 6));
        n.pos.y += (s.z - n.pos.y) * (1 - Math.exp(-dt * 6));
        turnTo(n, Math.atan2(s.x - n.pos.x, s.z - n.pos.y), dt, 12);
        const bx = THREE.MathUtils.clamp(s.x - n.data.ux * 1.5, room.minX + 0.3, room.maxX - 0.3);
        const way = s.z > mid ? -1 : 1;
        const x = n.data.mx + (bx - n.data.mx) * e;
        const z = THREE.MathUtils.clamp(n.data.mz + (s.z - n.data.mz) * e + way * 0.75 * Math.sin(e * Math.PI), room.minZ + 0.1, room.maxZ - 0.1);
        her(k, x, z, e > 0.85 ? Math.atan2(s.x - m.pos.x, s.z - m.pos.y) : Math.atan2(bx - m.pos.x, z - m.pos.y), dt, 9);
        m.person.turn.x = 0;
      },
      act: (_, q, dt, first) => {
        const s = n.f!.spot;
        if (!s) return true;
        const k = k0(n);
        const m = k.mate;
        if (first) {
          game.audio.throwWhoosh(1);
          n.data.done = 0;
        }
        const e = clamp01(q / 0.55);
        const u = n.data.ux;
        n.pos.x += (s.x + u * 0.3 - n.pos.x) * (0.2 + 0.8 * e);
        n.pos.y += (s.z - n.pos.y) * e;
        her(k, s.x - u * 0.3, s.z, Math.atan2(u, 0), dt, 7 + e * 12);
        n.yaw = Math.atan2(-u, 0);
        if (e < 1 || n.data.done) return undefined;
        n.data.done = 1;
        n.f!.landed = false;
        if (game.fight.tryHit(n, 1.3, 13, 2, { round: true })) {
          game.fx.pop('꼬옥', game.headPos(null), 'hit', 1.2);
          love(n, game, 16, spot(n, 0, 1.3, 0.3));
          tune(n, game, 0, 3);
          return undefined;
        }
        // head to head, as it goes
        game.audio.wallThud(0.8);
        sound(n, game, 'headsMeet', (x, v) => x.knock([420, 910, 1500], 0.6 * v, 0.1));
        game.feel.addTrauma(0.2);
        game.fx.pop('딱', spot(n, 0, 1.7, 0.3), 'hit', 1.2);
        game.fx.starsOn(m.person.head, 2.4);
        game.fight.stun(n, 2.5);
        game.say(m, pick(game, ['아야', '이마']), 1.2, 'loud');
        return true;
      },
    },
    {
      id: 'spin', ask: 'side', area: { shape: 'round', r: 1.7, along: true }, wind: 0.95, strike: 2.5, recover: 1.8, cool: [0.8, 1.6], near: 0, far: 3,
      start: () => {
        game.say(n, pick(game, ['나 잡아 봐라', '꽉 잡아']), 1.1, 'loud');
        n.data.ring = 0;
      },
      act: (_, q, dt, first) => {
        const f = n.f!;
        const k = k0(n);
        const m = k.mate;
        const { player, fight } = game;
        if (first) {
          game.audio.throwWhoosh(1.1);
          n.data.sy = n.yaw;
        }
        n.yaw += 9.2 * Math.min(1, 0.4 + q * 5) * dt;
        const dx = player.pos.x - n.pos.x;
        const dz = player.pos.y - n.pos.y;
        const l = Math.hypot(dx, dz) || 1;
        const v = (part(n) > 1 ? 1.9 : 1.4) * dt;
        const { room } = n;
        if (l > 0.5) n.pos.set(THREE.MathUtils.clamp(n.pos.x + (dx / l) * v, room.minX + 0.5, room.maxX - 0.5), THREE.MathUtils.clamp(n.pos.y + (dz / l) * v * 0.4, room.minZ + 0.45, room.maxZ - 0.45));
        n.person.walkAmount = 0.6;
        n.person.walkPhase += dt * 9;
        // she flies
        const to = spot(n, 0, 0, 0.92, Q);
        m.pos.set(to.x, to.z);
        m.yaw = n.yaw + Math.PI;
        m.person.turn.x += (-0.95 - m.person.turn.x) * (1 - Math.exp(-dt * 9));
        m.person.raise += (0.34 - m.person.raise) * (1 - Math.exp(-dt * 9));
        m.person.walkAmount = 0;
        n.data.ring -= dt;
        if (n.data.ring <= 0) {
          n.data.ring = 0.68;
          f.landed = false;
          game.audio.throwWhoosh(0.8);
          tune(n, game, Math.floor(f.t * 3), 2);
        }
        if (game.rng() < dt * 14) love(n, game, 1, spot(n, 0, 1.2, 1.2));
        if (q > 0.08 && fight.tryHit(n, 1.65, 9, 8, { round: true })) game.fx.pop('빙글', game.headPos(null), 'hit', 1.1);
      },
      end: () => {
        // the car goes on turning for a while
        const f = n.f!;
        if (f.state === 'ko') return;
        const { mate } = k0(n);
        game.fx.starsOn(n.person.head, 1.6);
        game.fx.starsOn(mate.person.head, 1.6);
        game.fight.aimAt(n);
        k0(n).ang = 0;
      },
    },
    blow(n, game, {
      id: 'five', dmg: 11, reach: 2.2, step: 2.8, word: '짝', wind: 0.72,
      start: () => game.say(n, pick(game, ['하이파이브', '하나 둘']), 0.9, 'loud'),
      hit: () => sound(n, game, 'slap2', (s, v) => s.noise(0.05, 1700, 1, 0.9 * v)),
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    k.mate.lead = null;
    k.mate.person.turn.x = 0;
    k.back = false;
    k.away = null;
    snap(n, game, k);
    n.data.kneel = 0;
    n.data.over = 0;
  },
};
const k0 = (n: Npc): Kit => kits.get(n)!;

/** One lane each: he on the one side, she on the other, the cord between them. */
function lanes(n: Npc, dt: number): void {
  const k = k0(n);
  const { room } = n;
  const mid = (room.minZ + room.maxZ) / 2;
  const e = 1 - Math.exp(-dt * 9);
  n.pos.y += (mid + 0.6 * n.data.hs - n.pos.y) * e;
  her(k, n.pos.x, mid - 0.6 * n.data.hs, n.yaw, dt, 8.5);
  k.mate.person.turn.x = 0;
  k.mate.person.raise = 0;
}
/** That was the last song. */
function snap(n: Npc, game: GameApi, k: Kit): void {
  if (!k.cord.mesh.visible) return;
  k.cord.mesh.visible = false;
  pluck(n, game, 320);
  game.fx.pop('뚝', spot(n, 0.28, 1.45, 0.2), 'hit', 1.2);
  for (let i = 0; i < 2; i += 1) {
    const b = makeProp('earbud');
    b.scale.setScalar(1.5);
    b.position.copy(spot(n, 0.28 + i * 0.1, 1.3, 0.2));
    game.scene.add(b);
    game.fight.bits.drop(b, n.room, { v: [(game.rng() - 0.5) * 3, 2.6, (game.rng() - 0.5) * 3], spin: [8, 3, 6], stay: 12, rest: 0.03, bounce: 0.4 });
  }
}

export const romeoShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const k = k0(n);
    const m = k.mate;
    // what is in the way
    s.him(null);
    n.data.fond = 1;
    let i = 0;
    // up the cord: a telephone, and at the other end of it two people
    yield* see(s, 1.9, [[-0.08, 1.06, 1.02], [-0.1, 0.95, 0.33], 30], [[0.3, 1.24, 1.5], [0.3, 1.24, 0], 37], (q) => {
      if (q * 5 > i) {
        i += 1;
        tune(n, game, i, 3);
      }
    }, [0, 0]);
    love(n, game, 5, spot(n, 0.3, 1.75, 0.1));
    game.say(n, '자기야 이 노래 들어 봐', 1.3, 'loud');
    yield* see(s, 1.35, [[0.3, 0.98, 2.2], [0.3, 1.12, 0], 42], [[0.3, 1.04, 1.95], [0.3, 1.14, 0], 38], (q) => {
      if (q > 0.5 && i < 90) {
        i = 90;
        game.say(m, '나 이 노래 알아', 1.2, 'loud');
      }
    });
    // and then both of them look up
    pluck(n, game, 200);
    n.data.fond = 0;
    n.person.browAngry = 1;
    m.person.browAngry = 1;
    yield* see(s, 1.0, [[0.3, 1.3, 1.7], [0.3, 1.32, 0], 42], [[0.3, 1.3, 1.45], [0.3, 1.33, 0], 37], undefined, [-0.03, 0]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    s.n.data.fond = 0;
    k0(s.n).mate.person.browAngry = 1;
    return tall(s, { h: 0.42, look: 1.06, side: -1, fov: 55 });
  },
  duel: {
    gap: 0.96, last: '노래 한 곡만 더', finish: ['flurry', 'wall'],
    hold: (_, q) => shove(q, 1.0, 0.18),
    meet: (s) => {
      const k = k0(s.n);
      k.back = true;
      s.game.say(k.mate, '자기야 밀어', 1.2, 'loud');
    },
    won: (s) => {
      const k = k0(s.n);
      k.back = false;
      k.loose = 1.4;
      s.game.fx.pop('뽁', spot(s.n, 0.3, 1.5, 0.2), 'snap', 1.1);
      pluck(s.n, s.game, 300);
    },
    lost: (s) => {
      k0(s.n).back = false;
      love(s.n, s.game, 10);
    },
    spent: (s) => {
      const k = k0(s.n);
      k.back = false;
      k.away = s.at(3.1, -0.42, 0).clone();
      snap(s.n, s.game, k);
    },
    spared: (s) => {
      const k = k0(s.n);
      k.away = null;
      k.cord.mesh.visible = true;
    },
    out: (s) => {
      const h = makeProp('brokenHeart');
      h.scale.setScalar(1.7);
      h.position.set(0, 0.5, 0);
      s.n.person.head.add(h);
    },
    gold: (s) => {
      const h = s.put(makeProp('loveHeart'));
      h.scale.setScalar(0.42);
      h.position.set(0.15, -0.09, 0.225);
      h.rotation.set(0, 0.5, -0.2);
      s.hero.head.add(h);
    },
  },
  praise: ['드디어 지나가네', '줄에 걸릴 뻔했어요', '무선 사세요'],
  tug: (n, game, q) => pluck(n, game, 150 + q * 220),
};
