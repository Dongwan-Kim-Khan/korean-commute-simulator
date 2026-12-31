import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type OwnPose } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { Synth } from '../../systems/Audio';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { aimGrip, clamp01, ease, foot, grip, hand, lose, loud, pan, rings, spot, TAU, type Grip } from './kit';

/**
 * 1호선 단소 살인마. A swordsman who took the wrong weapon: straw hat, long coat, a basket of 단소 on the back.
 * What everybody remembers of a 단소 is the music lesson at school (no sound comes out) and 중 임 무 황 태.
 *  1  하나 둘 셋: two quick thrusts and a long one. The long one can be answered.
 *  2  plays 중 임 무 황 태: every note comes flying and can be kicked back, then one long tone along the floor.
 *  3  one in each hand, round and round down the aisle. Whoever hangs from a strap is out of it. Then he is dizzy.
 * Every time he is caught out a 단소 breaks and the next one comes off his back. When there is none left he
 * looks at his empty hands, and the next kick is the last.
 *
 * Alone (Brawl, D.villain) he simply fights; startDanso in ../danso.ts gives him his entrance and his end.
 */
declare module '../../entities/Props' {
  interface PropNames {
    danso: 1;
    dansoHalf: 1;
    dansoNote: 1;
    satgat: 1;
  }
}

const COAT = '#20222f';
const LINING = '#c3303a';
const CREAM = '#f1e6cf';
const STRAW = '#dcb972';
const BAMBOO = '#e6c25f';
const NODE = '#a77c31';

/** Along +z from the butt end; the holes look up and to both sides, so that they are seen from anywhere. */
function flute(k: Parameters<Parameters<typeof defineProp>[1]>[0], at: Parameters<Parameters<typeof defineProp>[1]>[1], from: number, to: number): void {
  const mid = (from + to) / 2;
  k.add(new THREE.CylinderGeometry(0.036, 0.04, to - from, 12), BAMBOO, at(0, 0, mid, 1, 1, 1, Math.PI / 2, 0, 0));
  for (const z of [0.03, 0.27, 0.5, 0.74, 0.97]) if (z > from && z < to) k.add(new THREE.TorusGeometry(0.038, 0.009, 6, 14), NODE, at(0, 0, z));
  for (const z of [0.36, 0.44, 0.58, 0.66]) {
    if (z < from || z > to) continue;
    for (const a of [0, 2.1, 4.2]) k.add(new THREE.SphereGeometry(0.0165, 7, 5), '#2c1d12', at(Math.sin(a) * 0.036, Math.cos(a) * 0.036, z, 1, 1, 1));
  }
}
defineProp('danso', (k, at) => {
  flute(k, at, 0, 1);
  k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 10), '#2c1d12', at(0, 0, 1, 1, 1, 1, Math.PI / 2, 0, 0));
  // a red knot and tassel at the butt end: the eye follows it
  k.add(new THREE.SphereGeometry(0.036, 8, 6), LINING, at(0, -0.05, 0.02));
  k.add(new THREE.ConeGeometry(0.036, 0.17, 8), LINING, at(0, -0.15, 0.01));
});
defineProp('dansoHalf', (k, at) => {
  flute(k, at, 0, 0.44);
  for (let i = 0; i < 5; i += 1) k.add(new THREE.ConeGeometry(0.012, 0.1 + (i % 3) * 0.04, 5), '#f7e3a4', at(Math.cos(i * 1.26) * 0.024, Math.sin(i * 1.26) * 0.024, 0.47, 1, 1, 1, Math.PI / 2, 0, 0));
});
defineProp('dansoNote', (k, at) => {
  k.add(new THREE.SphereGeometry(0.1, 14, 10), '#ffffff', at(0, -0.12, 0, 1.25, 0.88, 0.7, 0, 0, 0.42), 0, 0, null, 0.55);
  k.add(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8), '#ffffff', at(0.105, 0.06, 0), 0, 0, null, 0.55);
  k.add(softBox(0.16, 0.075, 0.04, 0.6, 10), '#ffffff', at(0.175, 0.19, 0, 1, 1, 1, 0, 0, -0.55), 0, 0, null, 0.55);
});
defineProp('satgat', (k, at) => {
  const cone = new THREE.ConeGeometry(0.44, 0.29, 36, 4, true);
  const p = cone.attributes.position;
  // plaited: every other rib stands out
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const q = 1 + Math.cos(a * 18) * 0.016;
    const r = Math.hypot(p.getX(i), p.getZ(i)) / 0.44;
    p.setXYZ(i, p.getX(i) * q, p.getY(i) - r * r * 0.035, p.getZ(i) * q);
  }
  cone.computeVertexNormals();
  k.add(cone, STRAW, at(0, 0.15, 0));
  const under = new THREE.ConeGeometry(0.43, 0.26, 30, 1, true).scale(-1, 1, 1);
  k.add(under, '#6d5230', at(0, 0.115, 0));
  for (const [r, y] of [[0.44, -0.028], [0.32, 0.068], [0.2, 0.158]] as const) k.add(new THREE.TorusGeometry(r, 0.011, 6, 36), '#a9813f', at(0, y, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.035, 10, 8), '#a9813f', at(0, 0.3, 0));
});

/** The long open coat: from the neck to the ankles, open in front, red inside. */
const COAT_LINE: [number, number][] = [[0.41, 0.11], [0.36, 0.26], [0.3, 0.46], [0.262, 0.64], [0.256, 0.84], [0.244, 0.96], [0.205, 1.045], [0.13, 1.1]];
const GAP = 0.5;
function coatShape(inside: boolean): THREE.BufferGeometry {
  const pts = COAT_LINE.map(([r, y]) => new THREE.Vector2(r - (inside ? 0.014 : 0), y));
  if (inside) pts.reverse();
  return new THREE.LatheGeometry(pts, 26, GAP, TAU - GAP * 2);
}
function coatEdge(side: number): THREE.BufferGeometry {
  // a red border down the front, a hand wide at the bottom
  const pos: number[] = [];
  const idx: number[] = [];
  COAT_LINE.forEach(([r, y], i) => {
    const w = 0.13 + (1 - i / (COAT_LINE.length - 1)) * 0.02;
    for (const q of [0, 1]) {
      const a = side * (GAP - 0.03 + q * w);
      pos.push(Math.sin(a) * (r + 0.008), y, Math.cos(a) * (r + 0.008));
    }
    if (i > 0) {
      const b = i * 2;
      if (side > 0) idx.push(b - 2, b - 1, b + 1, b - 2, b + 1, b);
      else idx.push(b - 2, b + 1, b - 1, b - 2, b, b + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Everything of his that is not the body. */
interface Kit {
  R: Grip;
  L: Grip;
  /** Still on the back. */
  spare: THREE.Object3D[];
  hat: THREE.Object3D;
  phase: 1 | 2 | 3;
  /** Angle of the whirl. */
  spin: number;
  /** Nothing left in the hands: the next one finishes it. */
  empty: boolean;
  /** Something broke just now: seconds he stands there with half a flute. */
  broke: number;
  /** Seconds until the next one is drawn, then 0..1 of drawing it. */
  draw: number;
  passed: boolean;
}
const kits = new WeakMap<Npc, Kit>();
export const dansoKit = (n: Npc): Kit | undefined => kits.get(n);

/** 중 임 무 황 태, a fourth above the real ones: the speaker of a phone has little to say down there. */
export const TONES = [554.4, 622.3, 740, 830.6, 932.3];
const NAMES = ['중', '임', '무', '황', '태'];
const COLORS = ['#ffd34a', '#ff8f5a', '#ff6f91', '#8f8cff', '#5fd4ff'];

/**
 * One note of a bamboo flute in the hands of somebody who had it at school: a puff, the pitch found a little late, a
 * wobble that grows, and some breath beside it. (Pure tones up high are a scream, more breath than this is a steam pipe.)
 */
export function tone(s: Synth, f: number, dur: number, gain: number, delay = 0, bend = 1): void {
  if (!(gain > 0.0004)) return;
  const { ctx } = s;
  const t = ctx.currentTime + delay;
  const end = t + dur;
  const up = Math.min(0.07, dur * 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + up);
  g.gain.setValueAtTime(gain * 0.9, t + dur * 0.72);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  g.connect(s.out);
  // the wobble, in pitch and in loudness
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.2;
  const deep = ctx.createGain();
  deep.gain.setValueAtTime(0, t);
  deep.gain.linearRampToValueAtTime(f * 0.008, t + Math.min(dur * 0.8, 0.45));
  const swell = ctx.createGain();
  const some = ctx.createGain();
  some.gain.setValueAtTime(0, t);
  some.gain.linearRampToValueAtTime(0.12, t + Math.min(dur * 0.8, 0.5));
  lfo.connect(deep);
  lfo.connect(some).connect(swell.gain);
  swell.connect(g);
  lfo.start(t);
  lfo.stop(end);
  for (const [m, k] of [[1, 0.62], [2, 0.2], [3, 0.07], [4, 0.02]] as const) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f * m * 0.965, t);
    o.frequency.exponentialRampToValueAtTime(f * m, t + up);
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * m * bend, end);
    deep.connect(o.frequency);
    const v = ctx.createGain();
    v.gain.value = k;
    o.connect(v).connect(swell);
    o.start(t);
    o.stop(end + 0.02);
  }
  const air = ctx.createBufferSource();
  air.buffer = s.hiss;
  air.loop = true;
  for (const [m, q, k] of [[1, 9, 0.5], [2.2, 0.8, 0.05]] as const) {
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.value = f * m;
    b.Q.value = q;
    const v = ctx.createGain();
    v.gain.value = k;
    air.connect(b).connect(v).connect(swell);
  }
  air.start(t, 0.2);
  air.stop(end + 0.02);
  s.noise(0.045, f * 2, 1.4, gain * 0.5, 'bandpass', delay);
}

function crack(n: Npc, game: GameApi): void {
  game.audio.synth('dansoCrack', (s) => {
    s.noise(0.05, 1900, 2, 0.6);
    s.noise(0.09, 900, 1.5, 0.4, 'bandpass', 0.02);
    s.tone(620, 0.06, 'square', 0.12, 260);
    s.tone(1450, 0.05, 'triangle', 0.12, 700, 0.03);
  }, pan(game, n));
}

/** 뚝. Half of it flies, and he has to get the next one. */
export function snapOff(n: Npc, game: GameApi, k: Kit): void {
  const at = spot(n, -0.15, 1.05, 0.5);
  crack(n, game);
  game.fx.pop('뚝', at.clone().setY(at.y + 0.5), 'hit', 1.1);
  game.fx.debris(at, 8);
  for (const g of [k.R, k.L]) {
    if (!g.obj.visible) continue;
    g.obj.visible = false;
    for (const s of [1, -1]) {
      const h = makeProp('dansoHalf');
      h.position.copy(spot(n, g === k.R ? -0.25 : 0.25, 1.0, 0.4));
      h.rotation.y = n.yaw + (s > 0 ? 0 : Math.PI);
      game.scene.add(h);
      game.fight.bits.drop(h, n.room, { v: [(game.rng() - 0.5) * 4, 3.5 + game.rng() * 2, (game.rng() - 0.5) * 4], spin: [9 * s, 4, 7], stay: 14, rest: 0.04, flat: [0, 0], onLand: () => wood(game, n, 0.7) });
    }
  }
  k.broke = 0.75;
  k.draw = 0;
}
function wood(game: GameApi, n: Npc, v = 1): void {
  game.audio.synth('dansoWood', (s) => {
    const p = s.pitch(0.12);
    s.knock([910 * p, 1730 * p, 2790 * p], 0.17 * v, 0.045);
  }, pan(game, n));
}

const BREAK_LINES = ['내 단소', '이거 아끼던 건데', '하나 더 있다', '대나무가 약해졌네'];

export const danso: VillainDef = {
  name: '1호선 단소 살인마',
  page: '음악 시간에 단소 소리를 낸 유일한 학생이 이렇게 됐다. 하나 둘은 막고 셋에 받아친다. 돌기 시작하면 손잡이에 매달려 있는 게 낫다',
  style: 'poke',
  busy: true,
  lines: ['단소 불어 본 적 있나'],
  arm: { hp: 45, guard: true, ring: 3.1, sight: 11, soft: 0.38 },
  look: {
    outfit: 'casual', top: CREAM, sleeves: COAT, bottom: CREAM, hairStyle: 'ponytail', hair: '#191820', shoes: '#33261f', height: 1.12, width: 1.08, skin: '#efc39d', eyes: 0.74,
    wear: (t) => {
      const back: [number, number, number] = [t.w, t.h, t.w * 0.94];
      t.put('chest', shape('dansoCoat', () => coatShape(false)), COAT, 0, 0, 0, { s: back, robe: true });
      t.put('chest', shape('dansoLining', () => coatShape(true)), LINING, 0, 0, 0, { s: back, robe: true });
      for (const s of [1, -1]) t.put('chest', shape(`dansoEdge${s}`, () => coatEdge(s)), LINING, 0, 0, 0, { s: back, robe: true });
      // sash with two ends
      t.put('hip', shape('dansoSash', () => new THREE.TorusGeometry(0.212, 0.034, 8, 26)), '#e8b23a', 0, 0.7, 0, { s: [t.w, t.w * 0.86, 1.5], r: [Math.PI / 2, 0, 0] });
      const end = shape('dansoSashEnd', () => new THREE.CapsuleGeometry(0.03, 0.2, 3, 8));
      t.put('hip', end, '#e8b23a', 0.05, 0.56, t.front(0.25), { s: [1, 1, 0.4], r: [-0.12, 0, 0.12] });
      t.put('hip', end, '#d09a2c', -0.01, 0.58, t.front(0.255), { s: [1, 0.85, 0.4], r: [-0.12, 0, -0.14] });
      // sleeves wide enough to keep a second one in
      const wide = shape('dansoSleeve', () => new THREE.LatheGeometry([[0.135, -0.2], [0.15, -0.19], [0.13, -0.1], [0.095, 0], [0.07, 0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 16));
      const inner = shape('dansoSleeveIn', () => new THREE.LatheGeometry([[0.06, 0.02], [0.09, -0.06], [0.135, -0.198]].map(([r, y]) => new THREE.Vector2(r, y)), 16));
      for (const s of ['L', 'R'] as const) {
        t.put(`fa${s}`, wide, COAT, 0, 0.79, 0, { s: [1, t.h, 1] });
        t.put(`fa${s}`, inner, LINING, 0, 0.79, 0, { s: [1, t.h, 1] });
        // baggy trousers tied above the shoe
        t.put(`sh${s}`, shape('dansoPuff', () => new THREE.SphereGeometry(0.108, 14, 9)), CREAM, 0, 0.215, 0, { s: [1, 0.86, 1] });
        t.put(`sh${s}`, shape('dansoTie', () => new THREE.TorusGeometry(0.082, 0.016, 6, 16)), COAT, 0, 0.135, 0, { r: [Math.PI / 2, 0, 0] });
      }
      // the basket on the back and its strap
      t.put('chest', shape('dansoBasket', () => new THREE.CylinderGeometry(0.115, 0.09, 0.5, 14)), '#7d4f2c', 0.02, 0.9, -0.33, { r: [0.12, 0, 0.42] });
      for (const q of [-0.15, 0.05, 0.22]) t.put('chest', shape('dansoHoop', () => new THREE.TorusGeometry(0.108, 0.014, 6, 16)), '#d9a94e', 0.02 - Math.sin(0.42) * q, 0.9 + Math.cos(0.42) * q, -0.33 + 0.12 * q, { r: [Math.PI / 2 + 0.12, 0.4, 0] });
      t.put('chest', shape('dansoStrap', () => new THREE.TorusGeometry(0.275, 0.022, 6, 28)), '#7d4f2c', 0, 0.86, 0.0, { s: [1, 1.12, 0.86], r: [Math.PI / 2, -0.86, 0] });
    },
  },
  dress: (n) => {
    const R = grip(n, 'R', makeProp('danso'), 0.1);
    const L = grip(n, 'L', makeProp('danso'), 0.1);
    L.obj.visible = false;
    const h = n.person.look.height;
    const spare: THREE.Object3D[] = [];
    // over the right shoulder, spread like arrows
    for (let i = 0; i < 5; i += 1) {
      const m = makeProp('danso');
      m.scale.setScalar(0.92);
      const a = 0.42 + (i - 2) * 0.11;
      const d = new THREE.Vector3(-Math.sin(a), Math.cos(a), -0.06 - (i % 2) * 0.09).normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      m.position.set(0.02 + (i - 2) * 0.02, (0.9 - 0.68) * h, -0.33 - (i % 2) * 0.03).addScaledVector(d, -0.2);
      n.person.chest.add(m);
      spare.push(m);
    }
    const hat = makeProp('satgat');
    hat.position.set(0, 0.15, -0.015);
    hat.rotation.x = -0.16;
    n.person.head.add(hat);
    const k: Kit = { R, L, spare, hat, phase: 1, spin: 0, empty: false, broke: 0, draw: 0, passed: false };
    kits.set(n, k);
    n.person.own = pose(n, k);
  },
  tick: (n, game, dt) => live(n, game, dt),
  react: (b, n, game) => {
    const f = n.f!;
    const k = kits.get(n);
    if (!k) return null;
    if (n.data.entering) return 'block';
    if (k.empty) return null;
    const open = f.state === 'recover' || f.state === 'stagger';
    if (game.fight.blocks(n, b)) return null;
    const caught = b.kind === 'counter' || b.kind === 'item' || (b.kind === 'both' && open) || b.kind === 'special';
    if (!f.duel && f.hp - b.dmg * (open ? 1.5 : 1) * f.soft <= 0) {
      // not yet: he has to find out for himself
      f.hp = 0.5;
      k.empty = true;
      snapOff(n, game, k);
      for (const m of k.spare.splice(0)) lose(n, game, m, { up: 4 + game.rng() * 2, away: 1.6, rest: 0.04, flat: [0, 0], stay: 14, sound: () => wood(game, n, 0.5) });
      game.fight.stun(n, 7, false);
      game.slowmo(0.7);
      game.later(700, () => {
        if (f.state !== 'ko') game.say(n, '다 썼네', 2.2, 'loud');
      });
      return 'hurt';
    }
    if (caught) n.data.long = 1;
    // they last as long as he does: one for every eighth or so of his strength
    if (caught && k.broke <= 0 && k.draw <= 0 && k.spare.length > 0 && k.spare.length + 0.6 > (f.hp / f.max) * 6) {
      snapOff(n, game, k);
      if (game.rng() < 0.75) {
        n.data.said = ((n.data.said ?? -1) + 1) % BREAK_LINES.length;
        const line = BREAK_LINES[n.data.said];
        game.later(260, () => {
          if (f.state !== 'ko' && !k.empty) game.say(n, line, 1.3, 'loud');
        });
      }
    }
    return null;
  },
  moves: (n, game) => [
    // ---- 하나, 둘, 셋
    {
      id: 'one', ask: 'side', area: { shape: 'lane', r: 3.2, w: 0.42 }, wind: 0.6, strike: 0.2, recover: 0.3, cool: [0.9, 1.7], near: 0, far: 3.1, pose: undefined,
      want: () => 1.5,
      act: (_, q, dt, first) => thrust(n, game, q, dt, first, 0),
      next: () => 'two',
    },
    {
      id: 'two', ask: 'side', area: { shape: 'lane', r: 3.2, w: 0.42 }, wind: 0.48, strike: 0.2, recover: 0.3, cool: [0.9, 1.7], near: 0, far: 3.1, silent: true,
      want: () => 0,
      act: (_, q, dt, first) => thrust(n, game, q, dt, first, 1),
      next: () => 'three',
    },
    {
      id: 'three', area: { shape: 'lane', r: 3.8, w: 0.5 }, wind: 0.92, strike: 0.3, recover: 1.25, cool: [1.1, 2], near: 0, far: 3.4, answer: 3,
      want: () => 0,
      start: () => {
        game.audio.synth('dansoDraw', (s) => s.sweep(0.8, 300, 1500, 3, 0.16, 0, 0.92), pan(game, n));
        game.hint('danso3', '하나, 둘, 셋에 {hit}', { dur: 3.6 });
      },
      ready: (_, q) => {
        if (q < 0.62 || n.data.glint) return;
        n.data.glint = 1;
        const at = spot(n, -0.25, 1.02, 0.95);
        game.fight.motes.icon('spark', at.x, at.y, at.z, { life: 0.3, size: 0.5, color: '#fff3c0', spin: 5 });
        game.audio.ping();
      },
      act: (_, q, dt, first) => {
        n.data.glint = 0;
        thrust(n, game, q, dt, first, 2);
      },
    },
    // ---- low, all the way round
    {
      id: 'sweep', ask: 'jump', area: { shape: 'round', r: 2.3 }, wind: 0.62, strike: 0.44, recover: 0.75, cool: [1, 1.9], near: 0, far: 2.4,
      want: () => (n.data.lastSweep ? 0.2 : 0.8),
      start: () => {
        n.data.lastSweep = 1;
        game.hint('dansoLow', '{jump} 점프', { dur: 3 });
      },
      act: (_, q, dt, first) => {
        const k = kits.get(n);
        if (!k) return;
        if (first) {
          game.audio.throwWhoosh(1);
          game.fx.landDust(spot(n, 0, 0.06, 0), 14, 3);
        }
        k.spin = ease(clamp01(q * 1.15)) * TAU;
        if (q > 0.12 && q < 0.85) game.fight.tryHit(n, 2.15, 9, 5, { round: true, high: 0.24, under: true });
        void dt;
      },
      end: () => {
        const k = kits.get(n);
        if (k) k.spin = 0;
        n.data.lastSweep = 0;
      },
    },
    // ---- 중 임 무 황 태
    {
      id: 'play', ask: 'back', wind: 0.8, strike: 2.35, recover: 0.9, cool: [1.2, 2], near: 3.3, far: 9,
      want: () => ((kits.get(n)?.phase ?? 1) >= 2 ? (kits.get(n)!.phase === 2 ? 1.9 : 0.8) : 0),
      start: () => {
        n.data.note = 0;
        const { fight } = game;
        // needs room for it: a blast of breath, and away
        if (fight.dist(n) < 3) {
          const dx = game.player.pos.x - n.pos.x;
          const dz = game.player.pos.y - n.pos.y;
          const d = Math.hypot(dx, dz) || 1;
          game.player.vel.x += (dx / d) * 9;
          game.player.vel.y += (dz / d) * 9;
          game.fx.pop('훅', spot(n, 0, 1.7, 0.6), 'hit', 1);
          game.fx.landDust(spot(n, 0, 0.06, 0.5), 12, 3.4);
          game.audio.throwWhoosh(1);
        }
        game.audio.synth('dansoBreath', (s) => s.sweep(0.6, 700, 2600, 1.2, 0.12, 0.05, 0.9), pan(game, n));
        game.hint('dansoNote', '{hit} 되받아치기', { dur: 3.6 });
      },
      ready: (_, q, dt) => {
        if (q > 0.7 || game.fight.dist(n) > 4.6) return;
        const f = n.f!;
        const x = f.dx;
        const z = f.dz;
        f.dx = -x;
        f.dz = -z;
        game.fight.dashOn(n, 6.5, dt);
        f.dx = x;
        f.dz = z;
        n.lift = Math.sin(clamp01(q / 0.7) * Math.PI) * 0.25;
      },
      act: (_, q) => {
        n.lift = 0;
        // nobody can play with somebody standing on their toes
        if (game.fight.dist(n) < 1.5) {
          game.audio.synth('dansoSour', (s) => tone(s, 700, 0.3, 0.12, 0, 0.7), pan(game, n));
          n.data.rush = 1;
          return true;
        }
        n.data.rush = 0;
        const i = Math.floor(q * 5.4);
        game.fight.aimAt(n, 0.016, 12);
        if (i < n.data.note || n.data.note > 4) return;
        const j = n.data.note;
        n.data.note += 1;
        const at = spot(n, 0, 1.0, 0.75);
        const v = loud(game, n, 26);
        game.audio.synth('danso', (s) => tone(s, TONES[j], 0.42, 0.13 * v), pan(game, n));
        const m = makeProp('dansoNote', noteMat(j));
        game.fx.pop(NAMES[j], at.clone().setY(at.y + 0.75), 'snap', 1.05);
        game.fight.fire(n, {
          mesh: m, dmg: 5, scale: 1.15, speed: 6.6, fall: 5.5, spin: [0, 0, 0], r: 0.48, life: 3.4, spread: [0, 0.07, -0.07, 0.05, -0.05][j], from: at,
          fly: (s) => {
            s.mesh.rotation.set(0, Math.atan2(game.player.pos.x - s.pos.x, game.player.pos.y - s.pos.z), Math.sin(s.life * 9) * 0.35);
          },
          onHit: () => {
            game.audio.synth('dansoSour', (s) => tone(s, TONES[j] * 0.94, 0.3, 0.12, 0, 0.8));
          },
        });
      },
      next: () => (n.data.rush ? null : 'high'),
    },
    {
      id: 'high', ask: 'jump', wind: 0.62, strike: 0.7, recover: 1.1, cool: [1.2, 2.2], near: 0, far: 9,
      due: (_, t) => rings(n, game, t, 0, 0.53, (kits.get(n)?.phase ?? 1) === 3 ? 2 : 1, 5.4),
      want: () => 0,
      start: () => game.hint('dansoHigh', '{jump} 점프', { dur: 3.4 }),
      act: (_, q, __, first) => {
        const k = kits.get(n);
        const v = loud(game, n, 26);
        if (first) {
          game.audio.synth('dansoHigh', (s) => tone(s, TONES[4] * 1.19, 0.95, 0.15 * v), pan(game, n));
          game.fx.pop('삐익', spot(n, 0, 2.0, 0.4), 'snap', 1.2);
          game.fight.shock(n, 12, 5.4, 9 * n.f!.dmgK * game.fight.dmgK, '#7fe0ff');
          n.data.second = 0;
        }
        if ((k?.phase ?? 1) === 3 && q > 0.75 && !n.data.second) {
          n.data.second = 1;
          game.audio.synth('dansoHigh', (s) => tone(s, TONES[4] * 1.06, 0.85, 0.14 * v), pan(game, n));
          game.fight.shock(n, 12, 5.4, 9 * n.f!.dmgK * game.fight.dmgK, '#b9a4ff');
        }
      },
    },
    // ---- round and round
    {
      id: 'whirl', ask: () => (game.player.room.rails?.length ? 'hang' : 'side'), area: { shape: 'round', r: 1.5, along: true }, now: () => (kits.get(n)?.passed || game.fight.dist(n) > 4.2 || game.body.move === 'hang' ? null : game.player.room.rails?.length ? 'hang' : 'side'), wind: 0.95, strike: 3.8, recover: 0.2, cool: [2, 3], near: 2.2, far: 9,
      want: () => ((kits.get(n)?.phase ?? 1) === 3 ? 2.6 : 0),
      start: () => {
        const k = kits.get(n);
        if (k) k.passed = false;
        game.say(n, '돈다', 0.9, 'loud');
        game.hint('dansoWhirl', game.player.room.rails?.length ? '손잡이 밑에서 {hang}' : '옆으로 피하기', { dur: 4, again: (n.data.whirls ?? 0) < 2 });
        n.data.whirls = (n.data.whirls ?? 0) + 1;
      },
      act: (_, q, dt, first) => whirl(n, game, q, dt, first),
      end: () => {
        const k = kits.get(n);
        if (k) k.spin = 0;
        game.fight.stun(n, 2.9);
        n.data.dizzy = 2.9;
        game.say(n, '어 어지러', 1.6, 'loud');
        game.audio.stars();
      },
    },
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss(danso.name, null);
    if (!k) return;
    n.data.dizzy = 0;
    k.R.obj.visible = false;
    k.L.obj.visible = false;
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    n.person.flare = 0;
    lose(n, game, k.hat, { up: 6, away: 1.5, rest: 0.06, flat: [0, 0], stay: 20 });
    for (const m of k.spare.splice(0)) lose(n, game, m, { up: 4 + game.rng() * 2, away: 2, rest: 0.04, flat: [0, 0], stay: 14, sound: () => wood(game, n, 0.5) });
    crack(n, game);
  },
};

const mats = new Map<number, THREE.Material>();
function noteMat(j: number): THREE.Material {
  let m = mats.get(j);
  if (!m) {
    m = (makeProp('dansoNote').material as THREE.ShaderMaterial).clone();
    (m as THREE.ShaderMaterial).uniforms.diffuse.value = new THREE.Color(COLORS[j]);
    mats.set(j, m);
  }
  return m;
}

/** One of the three: a step, the arm, a hit if anybody is there. */
function thrust(n: Npc, game: GameApi, q: number, dt: number, first: boolean, i: number): void {
  const long = i === 2;
  if (first) {
    game.fx.pop(['하나', '둘', '셋'][i], game.headPos(n).add(new THREE.Vector3(0, 0.42, 0)), long ? 'strike' : 'snap', long ? 1.2 : 1);
    game.audio.throwWhoosh(long ? 1 : 0.7);
    game.audio.land(long ? 0.8 : 0.5);
    const at = spot(n, -0.1, 0.05, 0.3);
    game.fx.landDust(at, long ? 9 : 4, long ? 2 : 1.2);
  }
  const d = game.fight.dist(n);
  if (d > 1.25) game.fight.dashOn(n, long ? 5.2 : 2.6, dt);
  if (q > 0.2 && game.fight.tryHit(n, long ? 2.25 : 1.95, long ? 12 : 5, long ? 7 : 3.5)) {
    wood(game, n);
    game.fx.pop('딱', game.headPos(null), 'hit', long ? 1.2 : 0.9);
  }
}

/** A top with a stick in each hand, down the aisle and past the player. */
function whirl(n: Npc, game: GameApi, q: number, dt: number, first: boolean): boolean {
  const k = kits.get(n)!;
  const f = n.f!;
  const { player } = game;
  if (first) {
    k.passed = false;
    n.data.whir = 0;
    // straight down the aisle if there is one
    const dx = player.pos.x - n.pos.x;
    const dz = player.pos.y - n.pos.y;
    if (n.room.rails?.length) {
      f.dx = Math.sign(dx) || 1;
      f.dz = 0;
    } else {
      const d = Math.hypot(dx, dz) || 1;
      f.dx = dx / d;
      f.dz = dz / d;
    }
  }
  k.spin += dt * 15;
  n.data.whir -= dt;
  if (n.data.whir <= 0) {
    n.data.whir = 0.2;
    game.audio.synth('dansoWhirl', (s) => s.sweep(0.2, 420, 900, 1.6, 0.26 * loud(game, n, 16), 0, 0.5), pan(game, n));
    game.fx.landDust(spot(n, 0, 0.06, 0), 5, 2.4);
  }
  // back to the middle of the aisle by and by
  if (n.room.rails?.length) n.pos.y += (((n.room.minZ + n.room.maxZ) / 2) - n.pos.y) * (1 - Math.exp(-dt * 6));
  const v = 4.9 * Math.min(1, 0.35 + q * 6);
  if (!game.fight.dashOn(n, v, dt)) {
    f.dx = -f.dx;
    f.dz = -f.dz;
    game.audio.wallThud(0.8);
    game.feel.addTrauma(0.2);
    if (k.passed) return true;
  }
  n.person.walkAmount = 0.3;
  n.person.run = 0;
  const dx = player.pos.x - n.pos.x;
  const dz = player.pos.y - n.pos.y;
  const ahead = dx * f.dx + dz * f.dz;
  if (game.fight.tryHit(n, 1.3, 13, 8, { round: true, high: 1.4, under: true })) {
    wood(game, n);
    game.fx.pop('따다닥', game.headPos(null), 'hit', 1.1);
  }
  if (ahead < 0.2) k.passed = true;
  // past them and out of breath
  return k.passed && ahead < -1.25;
}

/** What he does with his body, from the straw hat to the shoes. */
function pose(n: Npc, k: Kit): OwnPose {
  return (p, t, u, s) => {
    const f = n.f;
    const { person } = n;
    if (!f || f.state === 'ko') return;
    const dt = 0.016;
    const id = f.mv?.id;
    const wind = f.state === 'wind';
    const strike = f.state === 'strike';
    const calm = clamp01(1 - person.flinch * 1.4);
    // he reels back instead of folding over: a straw hat right before the eyes is no picture
    p.add('chest', -0.85 * person.flinch);
    p.add('head', -0.6 * person.flinch);
    if (n.data.entering) {
      // far away, playing to himself, the hat over his eyes
      const q = n.data.entering > 1 ? 1 : 0;
      p.to('head', 1, q ? 0.42 : -0.05, 0, 0);
      if (q) {
        fluteAtMouth(n, k, p, dt, 1);
        return;
      }
    } else if (k.empty) {
      // both hands in front of him, nothing in either
      const w = Math.sin(t * 2) * 0.02;
      hand(p, 'L', calm, 0.17, 0.92 + w, 0.36);
      hand(p, 'R', calm, -0.17, 0.92 - w, 0.36);
      p.to('head', calm, 0.5, Math.sin(t * 1.3) * 0.4, 0);
      return;
    } else if ((n.data.dizzy ?? 0) > 0) {
      const w = t * 4.2;
      p.add('head', Math.cos(w) * 0.3, 0, Math.sin(w) * 0.32);
      p.add('chest', 0.12 + Math.cos(w - 0.6) * 0.1, 0, Math.sin(w - 0.6) * 0.14);
      hand(p, 'L', calm, 0.42, 0.72 + Math.sin(w) * 0.06, 0.12);
      hand(p, 'R', calm, -0.42, 0.72 - Math.sin(w) * 0.06, 0.12);
      aimGrip(k.R, dt, -0.5, -0.8, 0.4, 9);
      aimGrip(k.L, dt, 0.5, -0.8, 0.4, 9);
      foot(p, 'L', 1, 0.2, 0.07, 0.05);
      foot(p, 'R', 1, -0.2, 0.07, -0.02);
      return;
    } else if (k.draw > 0) {
      // over the shoulder for the next one
      const q = k.draw;
      const up = q > 0.45 ? 1 : q / 0.45;
      if (q < 0.55) hand(p, 'R', up, -0.24, 1.24, -0.16, [-1, 0.6, 0]);
      else hand(p, 'R', 1, -0.3, 1.15, 0.25);
      hand(p, 'L', 1, 0.16, 0.98, 0.4);
      p.add('chest', -0.05, 0.3, 0);
      aimGrip(k.R, dt, -0.3, 0.85, 0.4, 14);
      return;
    } else if (k.broke > 0) {
      hand(p, 'R', calm, -0.1, 0.98, 0.38);
      hand(p, 'L', calm, 0.18, 0.86, 0.34);
      p.to('head', calm, 0.36, -0.15, 0);
      return;
    }
    if ((wind || strike) && (id === 'one' || id === 'two' || id === 'three')) {
      const long = id === 'three' ? 1 : 0;
      const left = id === 'two' && k.L.obj.visible;
      const a = left ? 'L' : 'R';
      const b = left ? 'R' : 'L';
      const m = left ? -1 : 1;
      const g = left ? k.L : k.R;
      if (wind) {
        const q = clamp01(u * 1.2);
        p.to('chest', q, -0.06 - long * 0.05, m * (-0.75 - long * 0.35), 0);
        p.add('head', 0, m * (0.55 + long * 0.35) * q, 0);
        hand(p, a, q, m * (-0.28 - long * 0.04), 0.98 - long * 0.02, -0.14 - long * 0.12, [-m, -0.1, -0.4]);
        hand(p, b, q, m * 0.1, 1.04, 0.42);
        foot(p, 'L', q, 0.12, 0.07, 0.2 + long * 0.08);
        foot(p, 'R', q, -0.14, 0.07, -0.2 - long * 0.1);
      } else {
        p.to('chest', 1, 0.2 + long * 0.14, m * (0.55 + long * 0.2), 0);
        p.add('head', -0.15, m * -0.45, 0);
        hand(p, a, 1, m * -0.05, 1.02, 0.45);
        hand(p, b, 1, m * 0.42, 0.95, -0.12, [m, -0.3, -0.6]);
        foot(p, a, 1, m * -0.1, 0.08, 0.32 + long * 0.06);
        foot(p, b, 1, m * 0.13, 0.09, -0.32);
      }
      aimGrip(g, dt, 0, 0.03, 1, 26);
      aimGrip(left ? k.R : k.L, dt, m * 0.5, 0.4, -0.8);
      void s;
      return;
    }
    if ((wind || strike) && id === 'sweep') {
      const q = wind ? clamp01(u * 1.3) : 1;
      p.to('chest', q, 0.42, wind ? 0.7 : -0.2, 0);
      p.add('head', -0.35 * q, wind ? -0.6 * q : 0, 0);
      hand(p, 'R', q, -0.36, 0.72, 0.2, [-1, 0.3, -0.3]);
      hand(p, 'L', q, 0.36, 0.98, -0.1, [1, 0, -0.3]);
      foot(p, 'L', q, 0.24, 0.2, 0.12);
      foot(p, 'R', q, -0.24, 0.2, -0.1);
      aimGrip(k.R, dt, wind ? 0.55 : -0.93, -0.32, wind ? 0.8 : 0.2, 30);
      aimGrip(k.L, dt, 0.9, 0.3, -0.3);
      return;
    }
    if ((wind || strike) && (id === 'play' || id === 'high')) {
      const lean = id === 'high' ? (wind ? -0.32 * u : 0.3) : wind ? -0.16 * u : 0.05 + Math.sin(t * 7) * 0.05;
      p.add('chest', lean, 0, Math.sin(t * 3.5) * 0.06);
      fluteAtMouth(n, k, p, dt, wind && id === 'play' ? clamp01(u * 1.3) : 1);
      return;
    }
    if ((wind || strike) && id === 'whirl') {
      const q = wind ? clamp01(u * 1.2) : 1;
      const y = 0.98;
      hand(p, 'R', q, -0.62, y, 0.02, [-0.3, -1, 0]);
      hand(p, 'L', q, 0.62, y, 0.02, [0.3, -1, 0]);
      p.to('head', q, wind ? 0.2 : -0.1, 0, 0);
      foot(p, 'L', q, 0.1, 0.1, 0.06);
      foot(p, 'R', q, -0.05, 0.07, 0);
      aimGrip(k.R, dt, -1, 0.02, 0, 16);
      aimGrip(k.L, dt, 1, 0.02, 0, 16);
      return;
    }
    // on guard: side on, one hand behind the back, the tip at the player's nose
    const w = Math.sin(t * 2.2) * 0.02;
    p.to('chest', 0.9, 0.02, -0.36, 0);
    p.add('head', 0, 0.3, 0);
    hand(p, 'R', calm, -0.13, 0.93 + w, 0.4);
    if (k.L.obj.visible) {
      hand(p, 'L', calm, 0.34, 1.06 - w, 0.2, [1, -0.6, -0.2]);
      aimGrip(k.L, dt, 0.35, 0.8, 0.5);
    } else hand(p, 'L', calm, 0.12, 0.74, -0.24, [1, -0.2, -0.7]);
    aimGrip(k.R, dt, 0.16, 0.46 + w, 0.86);
    if (person.walkAmount < 0.3) {
      foot(p, 'L', 1, 0.15, 0.07, -0.14);
      foot(p, 'R', 1, -0.12, 0.07, 0.16);
    }
  };
}

function fluteAtMouth(n: Npc, k: Kit, p: Parameters<OwnPose>[0], dt: number, q: number): void {
  // held like at school: straight down from the lip, both hands on the holes
  hand(p, 'R', q, -0.03, 0.96, 0.4, [-1, -0.35, 0]);
  hand(p, 'L', q, 0.07, 1.1, 0.36, [1, -0.35, 0]);
  aimGrip(k.R, dt, 0.04, -0.72, 0.6, 16);
  k.R.at += ((q > 0.5 ? 0.34 : 0.1) - k.R.at) * 0.2;
  if (k.L.obj.visible) aimGrip(k.L, dt, 0.5, 0.75, 0.3, 14);
  n.person.mouthOpen = 0.25;
}

/** Once a frame: his phases, what he turns, what he has left. */
function live(n: Npc, game: GameApi, dt: number): void {
  const f = n.f;
  const k = kits.get(n);
  if (!f || !k || f.state === 'ko') return;
  const { person } = n;
  const id = f.mv?.id;
  const busy = f.state === 'wind' || f.state === 'strike';
  const playing = busy && (id === 'play' || id === 'high');
  if (!playing && !n.data.entering) {
    k.R.at += (0.1 - k.R.at) * 0.3;
    person.mouthOpen = 0;
  }
  // turning on the spot
  const whirling = busy && id === 'whirl';
  const low = busy && id === 'sweep';
  if (whirling && f.state === 'wind') k.spin = ease(clamp01(f.t / 0.95)) * TAU * 1.5;
  if (!whirling && !low) k.spin = 0;
  person.turn.y = k.spin === 0 ? 0 : k.spin % TAU;
  const fl = whirling ? (f.state === 'strike' ? 1 : clamp01(f.t / 0.9)) : low && f.state === 'strike' ? 0.6 : 0;
  person.flare += (fl - person.flare) * (1 - Math.exp(-dt * 8));
  person.raise += ((low ? -0.13 : f.state === 'strike' && id === 'three' ? -0.05 : 0) - person.raise) * (1 - Math.exp(-dt * 14));
  if (n.data.dizzy > 0) {
    n.data.dizzy -= dt;
    if (f.state !== 'stagger') n.data.dizzy = 0;
  }
  if (n.data.entering) return;
  if (f.awake) game.boss(STARS.danso.name, Math.max(0.012, f.hp / f.max));

  // ---- the next one off the back
  if (n.data.long && f.state === 'stagger') {
    // caught out: longer than anybody else stands there
    n.data.long = 0;
    f.t = Math.min(f.t, -1.25);
    game.fx.starsOn(person.head, 1.8);
  }
  if (k.broke > 0) k.broke -= dt;
  else if (!k.empty && !k.R.obj.visible && k.draw <= 0 && f.state !== 'stagger') k.draw = 0.001;
  if (k.draw > 0) {
    const was = k.draw;
    k.draw += dt / 0.62;
    f.cool = Math.max(f.cool, 0.5);
    if (was < 0.5 && k.draw >= 0.5) {
      const m = k.spare.pop();
      m?.removeFromParent();
      k.R.obj.visible = true;
      if (k.phase === 3 && k.spare.length > 0) {
        k.spare.pop()?.removeFromParent();
        k.L.obj.visible = true;
      }
      game.audio.synth('dansoOut', (s) => {
        s.sweep(0.16, 900, 2600, 2, 0.2);
        s.tone(1180, 0.12, 'triangle', 0.08, 1500, 0.06);
      }, pan(game, n));
    }
    if (k.draw >= 1) k.draw = 0;
  }

  // ---- 1, 2, 3
  if (k.empty || f.state !== 'near') return;
  const left = f.hp / f.max;
  const want = left < 0.36 ? 3 : left < 0.69 ? 2 : 1;
  if (want > k.phase) {
    k.phase = want as 2 | 3;
    f.cool = 0.2;
    if (k.phase === 2) game.say(n, '수행평가 시작한다', 1.6, 'loud');
    else game.say(n, '하나로는 안 되겠군', 1.6, 'loud');
    if (k.phase === 3) f.speedK *= 1.15;
    if (k.R.obj.visible && !k.L.obj.visible && k.spare.length > 0 && k.phase === 3) {
      k.spare.pop()?.removeFromParent();
      k.L.obj.visible = true;
      wood(game, n);
    }
    game.fight.go(n, k.phase === 2 ? 'play' : 'whirl', true);
  }
}
