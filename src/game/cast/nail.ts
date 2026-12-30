import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, shell } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, lose, loud, mutter, pan, spot } from './kit';

/**
 * 손톱 깎는 사람. Dressed as if the carriage were their bedroom, with a nail clipper as long as an arm.
 * 딱 딱 딱: three clippings that stay in the wall. The thumb takes longer and flies further.
 */
declare module '../../entities/Props' {
  interface PropNames {
    clipper: 1;
    clipperLever: 1;
    clipping: 1;
  }
}
const STEEL = '#cfd8e6';
const BRIGHT = '#f4f8ff';
// jaws at +z, the ring at the back, seen best from the side
defineProp('clipper', (k, at) => {
  for (const s of [1, -1]) {
    k.add(softBox(0.13, 0.036, 0.48, 0.3, 12), s > 0 ? BRIGHT : STEEL, at(0, s * 0.045, 0, 1, 1, 1, s * 0.09));
    k.add(softBox(0.13, 0.075, 0.04, 0.35, 10), BRIGHT, at(0, s * 0.045, 0.235, 1, 1, 1, s * -0.45));
  }
  k.add(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 10), '#7f8aa0', at(0, 0.015, 0.15));
  k.add(new THREE.TorusGeometry(0.045, 0.01, 6, 14), '#e8c65a', at(0, 0, -0.27, 1, 1, 1, 0, Math.PI / 2, 0));
  for (let i = 0; i < 3; i += 1) k.add(new THREE.SphereGeometry(0.014, 6, 5), '#e8c65a', at(0, -0.05 - i * 0.03, -0.3 - i * 0.008));
});
// turns round the pin
defineProp('clipperLever', (k, at) => {
  k.add(softBox(0.11, 0.044, 0.42, 0.32, 12), '#ff4f66', at(0, 0.0, -0.17, 1, 1, 1, 0.04));
  k.add(softBox(0.11, 0.044, 0.12, 0.4, 10), '#ff4f66', at(0, 0.026, -0.4, 1, 1, 1, 0.42));
  k.add(softBox(0.06, 0.05, 0.2, 0.4, 10), '#ffd7dc', at(0, 0.004, -0.2, 1, 1, 1, 0.04));
});
defineProp('clipping', (k) => {
  // a thin moon with sharp ends
  const arc = Math.PI * 0.95;
  const g = new THREE.TorusGeometry(0.06, 0.02, 7, 18, arc);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getY(i), p.getX(i));
    const thick = 0.12 + 0.88 * Math.sin(Math.PI * clamp01(a / arc)) ** 0.8;
    const cx = Math.cos(a) * 0.06;
    const cy = Math.sin(a) * 0.06;
    p.setXYZ(i, cx + (p.getX(i) - cx) * thick * 0.85, cy + (p.getY(i) - cy) * thick * 0.85, p.getZ(i) * thick * 0.55);
  }
  g.computeVertexNormals();
  k.add(g, '#fff6e2', null, 0, 0, null, 0.22);
});

const parts = new WeakMap<Npc, { body: THREE.Group; lever: THREE.Object3D }>();

function snip(n: Npc, game: GameApi, big = false): void {
  n.data.snip = 1;
  const v = loud(game, n);
  if (v <= 0) return;
  game.audio.synth('nail', (s) => {
    s.noise(0.02, big ? 3600 : 5200, 3, 0.5 * v);
    s.tone(big ? 1500 : 2300, 0.03, 'square', 0.13 * v, big ? 700 : 1200);
    s.tone(big ? 2900 : 3900, 0.16, 'sine', 0.05 * v);
    if (big) s.tone(190, 0.09, 'sine', 0.3 * v, 80);
  }, pan(game, n));
}

export const nail: VillainDef = {
  name: '손톱 깎는 사람',
  page: '집에서 깎을 시간이 없다고 한다. 딱 딱 딱 하면 세 개가 날아온다. 가까이 왔을 때 차면 주인한테 돌아간다',
  style: 'throw',
  busy: true,
  lines: ['금방 끝나요', '제 손톱인데요', '하나만 더 깎고요'],
  arm: { ring: 4.6, hp: 4 },
  look: {
    outfit: 'hoodie', top: '#fff0cf', bottom: '#f77fa6', hairStyle: 'bun', hair: '#3a2723', slippers: '#2d63cf', socks: '#fffaf0', height: 1.0, width: 1.04, darkCircles: true, eyes: 0.62,
    wear: (t) => {
      // the band one washes one's face in, with a bow
      t.onHead(shell('washBand', () => 58, (_a, q) => 0.056 + 0.022 * Math.sin(Math.PI * q), () => 38), '#5fd6c0');
      const bow = shape('washBow', () => softBox(0.17, 0.12, 0.07, 0.62, 12));
      for (const s of [1, -1]) t.put('head', bow, '#5fd6c0', s * 0.09, 1.385 + 0.285, 0.15, { r: [-0.5, 0, s * 0.42] });
      t.put('head', shape('washKnot', () => new THREE.SphereGeometry(0.045, 10, 8)), '#3fb9a4', 0, 1.385 + 0.275, 0.175);
      // white dots on the sleeping trousers
      const dot = shape('dot', () => new THREE.SphereGeometry(0.024, 7, 5));
      for (const s of ['L', 'R'] as const) {
        for (const [y, a] of [[0.44, 0.5], [0.37, -0.5], [0.33, 1.4], [0.37, 2.6]] as const) t.put(`th${s}`, dot, '#fff4f7', Math.sin(a) * 0.092, y, Math.cos(a) * 0.092, { s: [1, 1, 0.5], r: [0, a, 0], fine: true });
        for (const [y, a] of [[0.21, 0.1], [0.14, 0.9], [0.17, -1.1]] as const) t.put(`sh${s}`, dot, '#fff4f7', Math.sin(a) * 0.08, y, Math.cos(a) * 0.08, { s: [1, 1, 0.5], r: [0, a, 0], fine: true });
      }
    },
  },
  dress: (n) => {
    const body = new THREE.Group();
    const lever = makeProp('clipperLever');
    lever.position.set(0, 0.1, 0.15);
    body.add(makeProp('clipper'), lever);
    body.scale.setScalar(1.34);
    n.person.chest.add(body);
    parts.set(n, { body, lever });
    n.person.own = (p, _t, u, s) => {
      const f = n.f;
      if (!parts.get(n)?.body.parent || !f || f.state === 'ko') return;
      const id = f.mv?.id;
      const close = id === 'snip' ? Math.max(u, s) : 0;
      const up = id === 'thumb' ? u * (1 - s) * 0.1 : 0;
      const k = clamp01(1 - n.person.flinch);
      const press = clamp01(n.data.snip ?? 0) * 0.05;
      const zz = 0.32 + (close ? s * 0.14 : 0);
      hand(p, 'L', k, 0.31 - close * 0.14, 0.9 + up, zz);
      hand(p, 'R', k, -0.2, 1.06 + up - press, zz);
      // eyes on the job
      p.add('head', 0.24 * (1 - Math.max(u, s)));
    };
  },
  tick: (n, game, dt) => {
    const c = parts.get(n);
    if (!c?.body.parent || !n.f || n.f.state === 'ko') return;
    const { f, person: p } = n;
    n.data.snip = Math.max(0, (n.data.snip ?? 0) - dt * 5.5);
    const acting = f.state === 'wind' || f.state === 'strike';
    const close = acting && f.mv?.id === 'snip' ? Math.max(p.windup, p.strike) : 0;
    const thumb = acting && f.mv?.id === 'thumb' ? p.windup * (1 - p.strike) : 0;
    // across the body, so that everybody sees what it is; at the player when they are near enough
    c.body.position.set(0.02 - close * 0.05, 0.2 + thumb * 0.1 - close * 0.02, 0.35 + p.strike * close * 0.24);
    c.body.rotation.set(0, Math.PI / 2 - close * 1.35, (acting ? 0 : 0.1) + thumb * (0.1 + Math.sin(f.t * 60) * 0.02));
    c.lever.rotation.x = 0.4 + (acting ? 0.14 : 0) - 0.42 * clamp01(n.data.snip) - thumb * 0.24;
    if (f.awake) return;
    // 딱. 딱. 딱. long before anybody comes near
    n.data.busy = (n.data.busy ?? game.rng()) - dt;
    if (n.data.busy <= 0) {
      n.data.busy = 0.7 + game.rng() * 0.8;
      snip(n, game);
      const at = spot(n, 0.3, p.sitting ? 0.75 : 0.98, 0.34);
      game.fight.motes.puff(at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 1.6, vy: 2.2, vz: (game.rng() - 0.5) * 1.6, g: 8, life: 0.55, size: 0.045, color: '#fff0d8' });
    }
    mutter(n, game, dt, ['딱', '아 안 잘리네', '새끼는 봐주자', '하나 튀었다'], 4.2);
  },
  moves: (n, game) => [
    {
      id: 'clip', ask: 'back', wind: 0.62, strike: 0.86, recover: 0.85, cool: [1.3, 2.2], near: 1.9, far: 9.5,
      act: (_, q, dt) => {
        const f = n.f!;
        game.fight.aimAt(n, dt, 10);
        const k = Math.floor(q * 3);
        n.person.strike = (q * 3) % 1;
        if (k < f.shots - 1 || f.shots > 3) return;
        f.shots += 1;
        snip(n, game);
        game.fx.pop('딱', spot(n, 0.25, 1.25, 0.4), 'snap', 0.75);
        game.fight.fire(n, { prop: 'clipping', dmg: 6, spread: [0, 0.1, -0.1][k] ?? 0, scale: 2.5, spin: [1.5, 0, 15], from: spot(n, 0.3, 1.0, 0.42), onLand: (s, wall) => stick(s.mesh, game, n, wall !== null) });
      },
    },
    {
      id: 'thumb', ask: 'back', wind: 1.0, strike: 0.3, recover: 1.5, cool: [2, 3], near: 2.4, far: 9.5,
      want: () => (n.data.thumb ? 0.5 : 1.1),
      start: () => {
        n.data.thumb = 1;
        game.say(n, '엄지는 좀 튀어요', 1.3, 'loud');
        game.audio.synth('nailCreak', (s) => s.sweep(0.85, 500, 1500, 6, 0.09, 0, 0.9), pan(game, n));
      },
      act: (_, __, ___, first) => {
        if (!first) return;
        snip(n, game, true);
        game.fight.aimAt(n);
        game.feel.addTrauma(0.12);
        game.fx.pop('따악', spot(n, 0.1, 1.5, 0.4), 'snap', 1.25);
        game.fight.fire(n, { prop: 'clipping', dmg: 13, scale: 5.2, speed: 9.2, spin: [0.8, 0, 11], r: 0.5, from: spot(n, 0.3, 1.05, 0.5), onLand: (s, wall) => stick(s.mesh, game, n, wall !== null) });
      },
    },
    {
      id: 'snip', wind: 0.55, strike: 0.26, recover: 0.9, cool: [1, 1.8], near: 0, far: 1.6, answer: 2.1,
      act: (_, q, __, first) => {
        if (first) snip(n, game, true);
        if (q > 0.25 && game.fight.tryHit(n, 1.65, 10, 5)) game.fx.pop('딱', game.headPos(n), 'snap', 1);
      },
    },
  ],
  onKo: (n, game) => {
    const c = parts.get(n);
    lose(n, game, c?.body ?? null, { up: 5.2, rest: 0.05, flat: [0, 0], sound: () => game.audio.clang(0.8) });
    const at = spot(n, 0, 1, 0.3);
    for (let i = 0; i < 12; i += 1) {
      const a = game.rng() * 6.3;
      game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.cos(a) * 2, vy: 2 + game.rng() * 2.5, vz: Math.sin(a) * 2, g: 9, life: 0.8, size: 0.06, color: '#fff0d8' });
    }
  },
};

/** It stays where it hit: in the wall, or on the floor for somebody's bare foot. */
function stick(mesh: THREE.Object3D, game: GameApi, n: Npc, wall: boolean): boolean {
  if (!wall) mesh.rotation.set(-Math.PI / 2, 0, mesh.rotation.z);
  game.fight.bits.leave(mesh, n.room, wall ? 14 : 6);
  if (wall) game.audio.synth('nailWall', (s) => {
    s.tone(1250, 0.05, 'square', 0.05, 800);
    s.noise(0.03, 3000, 3, 0.22);
  });
  return true;
}
