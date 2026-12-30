import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, dash, part, pick, poses, prowl, puffs, rain, see, shove, sound, stand, tall, volley, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, spot, TAU, WARM } from './kit';

/**
 * 해바라기의 빈센트. Turns toward the light, wherever that is. On the last train it is the strip in the ceiling.
 *  seeds  퉤퉤퉤, back where they came from
 *  plant  one under everybody's feet, and it is in flower at once
 *  bloom  all his petals open, and then his forehead: can be answered
 *  sun    he stands in the light and gets better by the second: any blow puts an end to it
 *  saw    rolled up, petals out, down the car
 */
declare module '../../entities/Props' {
  interface PropNames {
    sunPetal: 1; sunSeed: 1; sunSprout: 1; sunRing: 1;
  }
}
const PETAL = '#ffc81f';
const DEEP = '#ff9d12';
const LEAF = '#4f9d3a';
const BROWN = '#5a3a20';
const petal = (): THREE.BufferGeometry => {
  // a leaf of a shape with a point to it, hollow along the middle. Its foot is the origin, it grows along +y
  const s = new THREE.Shape();
  s.moveTo(-0.016, 0);
  s.bezierCurveTo(-0.062, 0.07, -0.074, 0.17, 0, 0.29);
  s.bezierCurveTo(0.074, 0.17, 0.062, 0.07, 0.016, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 9, steps: 1 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i) / 0.29;
    p.setZ(i, p.getZ(i) + Math.abs(p.getX(i)) * 0.42 - 0.05 * y * y);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4);
  m.computeVertexNormals();
  return m;
};
defineProp('sunPetal', (k, at0) => {
  k.add(petal(), PETAL, at0(0, 0, 0), 0, 0, null, 0.12);
});
defineProp('sunRing', (k, at0) => {
  const g = petal();
  for (let i = 0; i < 32; i += 1) {
    const a = (i / 32) * TAU;
    const back = i % 2;
    k.add(g, back ? DEEP : PETAL, at0(Math.sin(a) * 0.23, Math.cos(a) * 0.23, back ? -0.05 : 0, 1.05, back ? 1.0 : 0.86, 1, back ? -0.2 : 0.05, 0, -a), 0, 0, null, 0.12);
  }
});
defineProp('sunSeed', (k, at0) => {
  k.add(new THREE.SphereGeometry(0.05, 12, 9), '#2b2622', at0(0, 0, 0, 0.62, 1.25, 0.42));
  for (const x of [-0.013, 0.013]) k.add(new THREE.SphereGeometry(0.05, 10, 8), '#efe6d2', at0(x, 0, 0.003, 0.1, 1.2, 0.43));
});
defineProp('sunSprout', (k, at0) => {
  // origin on the floor
  k.add(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 10), LEAF, at0(0, 0.47, 0));
  for (const s of [1, -1]) k.add(softBox(0.3, 0.03, 0.14, 0.9, 10), '#5fb548', at0(s * 0.17, 0.4 + s * 0.08, 0, 1, 1, 1, 0, 0, s * 0.45));
  const g = petal();
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    k.add(g, i % 2 ? DEEP : PETAL, at0(Math.sin(a) * 0.13, 1.02 + Math.cos(a) * 0.13, 0.03, 0.85, 0.85, 1, 0.1, 0, -a), 0, 0, null, 0.12);
  }
  k.add(new THREE.SphereGeometry(0.17, 18, 12), BROWN, at0(0, 1.02, 0.03, 1, 1, 0.42));
  for (let i = 0; i < 16; i += 1) k.add(new THREE.SphereGeometry(0.014, 6, 5), '#c98a3a', at0(Math.sin(i * 2.4) * 0.035 * Math.sqrt(i), 1.02 + Math.cos(i * 2.4) * 0.035 * Math.sqrt(i), 0.094));
});

const N = 32;
interface Kit {
  ring: THREE.InstancedMesh;
  /** The ones he still has. */
  has: boolean[];
  /** 0 shut over the face .. 1 open .. 1.4 bent back. */
  open: number;
  want: number;
  beam: THREE.Mesh;
}
const kits = new WeakMap<Npc, Kit>();
const beamMat = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
const BEAM = new THREE.CylinderGeometry(0.26, 0.72, 2.25, 28, 1, true).translate(0, 1.12, 0);
WARM.push(() => {
  const m = new THREE.Mesh(BEAM, beamMat());
  m.scale.setScalar(0.01);
  return m;
});
const MA = new THREE.Matrix4();
const MB = new THREE.Matrix4();
function turnPetals(k: Kit, t: number): void {
  for (let i = 0; i < N; i += 1) {
    const a = (i / N) * TAU;
    const back = i % 2;
    const o = k.open + Math.sin(t * 2 + i * 1.7) * 0.025;
    // from pointing forward over the face to flat, and on
    MA.makeRotationZ(-a).multiply(MB.makeTranslation(0, 0.205, back ? -0.035 : 0)).multiply(MB.makeRotationX((1 - o) * 1.75 - (back ? 0.16 : 0)));
    const s = k.has[i] ? 1 : 0;
    MA.multiply(MB.makeScale(1.12 * s, (back ? 1.02 : 0.88) * s, s));
    k.ring.setMatrixAt(i, MA);
  }
  k.ring.instanceMatrix.needsUpdate = true;
}
/** One goes. */
function shed(n: Npc, game: GameApi, c: number): void {
  const k = kits.get(n);
  if (!k) return;
  const left = k.has.map((h, i) => (h ? i : -1)).filter((i) => i >= 0);
  for (let i = 0; i < c * 2 && left.length > 0; i += 1) {
    k.has[left.splice(Math.floor(game.rng() * left.length), 1)[0]] = false;
    if (i % 2) continue;
    const f = makeProp('sunPetal');
    f.position.copy(spot(n, (game.rng() - 0.5) * 0.5, 1.4 + game.rng() * 0.3, 0.1));
    f.scale.setScalar(1.15);
    game.scene.add(f);
    game.fight.bits.drop(f, n.room, { v: [(game.rng() - 0.5) * 3, 2 + game.rng() * 2, (game.rng() - 0.5) * 3], spin: [4, 6, 5], stay: 14, rest: 0.02, bounce: 0, flat: [Math.PI / 2, game.rng() * 6] });
  }
}

export const vincent: VillainDef = {
  name: STARS.sun.name,
  page: '온몸이 해바라기다. 씨앗은 차서 돌려주고, 발밑에서 싹이 트면 비킨다. 빛을 쬐기 시작하면 체력이 차오르니까 뛰어가서 한 대 친다',
  style: 'boss',
  busy: true,
  lines: ['해 좀 가리지 마세요', '여기 볕이 좋네'],
  arm: { hp: 40, guard: true, ring: 3.2, sight: 14, soft: 0.45 },
  look: {
    skin: '#f0c8a4', outfit: 'casual', top: LEAF, sleeves: '#5fb548', bottom: '#3f7f2f', hairStyle: 'bald', hair: '#3f8a2e', shoes: '#7a4a2c', gloves: '#5fb548', height: 1.06, width: 1.05, eyes: 0.8,
    wear: (t) => {
      const leaf = shape('vcLeaf', () => {
        const g = new THREE.SphereGeometry(0.5, 12, 8);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i += 1) p.setXYZ(i, p.getX(i) * 0.3 * (1 - (p.getY(i) + 0.5) * 0.7), p.getY(i) * 0.3, p.getZ(i) * 0.05);
        g.computeVertexNormals();
        return g;
      });
      // what holds the petals, at the back of the head
      t.put('head', shape('vcCalyx', () => new THREE.SphereGeometry(0.268, 26, 16, 0, TAU, 0, Math.PI * 0.5).rotateX(-Math.PI / 2)), '#4f9d3a', 0, 1.385, -0.025, { s: [1.01, 1.0, 0.98] });
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        t.put('head', leaf, i % 2 ? '#5fb548' : '#3f8a2e', Math.sin(a) * 0.25, 1.385 + Math.cos(a) * 0.25, -0.06, { r: [0.12, 0, -a], s: [0.8, 0.62, 1] });
      }
      // a collar of green, and a leaf at each shoulder and elbow
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * TAU;
        t.put('chest', leaf, i % 2 ? '#5fb548' : '#3f8a2e', Math.sin(a) * 0.17, 1.05, Math.cos(a) * 0.14, { r: [Math.PI * 0.62, a, 0], s: [0.62, 0.62, 1] });
      }
      for (const s of [1, -1]) {
        t.put(s > 0 ? 'uaL' : 'uaR', leaf, '#6cc455', s * 0.07, 0.96, 0, { r: [0, 0, s * -1.9], s: [0.8, 0.9, 1] });
        t.put(s > 0 ? 'faL' : 'faR', leaf, '#6cc455', s * 0.07, 0.72, 0, { r: [0, 0, s * -2.1], s: [0.62, 0.7, 1] });
      }
      t.put('hip', shape('vcVine', () => new THREE.TorusGeometry(0.21, 0.022, 8, 24)), '#2f6a22', 0, 0.64, 0, { r: [Math.PI / 2 + 0.12, 0, 0] });
    },
  },
  dress: (n) => {
    const one = makeProp('sunPetal');
    const ring = new THREE.InstancedMesh(one.geometry, one.material, N);
    const tone = new THREE.Color();
    for (let i = 0; i < N; i += 1) ring.setColorAt(i, i % 2 ? tone.setRGB(1, 0.62, 0.5) : tone.setRGB(1, 1, 1));
    ring.frustumCulled = false;
    // a face in the middle of it
    ring.position.set(0, 0.0, 0.035);
    n.person.head.add(ring);
    const beam = new THREE.Mesh(BEAM, beamMat());
    beam.visible = false;
    beam.renderOrder = 7;
    n.person.root.add(beam);
    const kit: Kit = { ring, has: Array.from({ length: N }, () => true), open: 1, want: 1, beam };
    turnPetals(kit, 0);
    kits.set(n, kit);
    poses(n, (p, t, k) => {
      // sways, as in a field
      const w = Math.sin(t * 1.5);
      p.to('chest', k, -0.05, 0, w * 0.1);
      p.to('head', k, -0.12, 0, w * 0.12);
      hand(p, 'L', k, 0.36, 0.94 + w * 0.04, 0.16, [1, 0, 0]);
      hand(p, 'R', k, -0.36, 0.94 - w * 0.04, 0.16, [-1, 0, 0]);
    }, {
      seeds: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 21) * 0.1 : -0.3 * u;
        p.to('chest', 1, w, 0, 0);
        p.to('head', 1, w * 0.6, 0, 0);
        n.person.mouthOpen = 1;
        hand(p, 'L', 1, 0.24, 0.9, 0.1);
        hand(p, 'R', 1, -0.24, 0.9, 0.1);
      },
      plant: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 9) : -u;
        hand(p, 'R', 1, -0.3 + w * 0.22, 0.92, 0.36 - Math.abs(w) * 0.06);
        hand(p, 'L', 1, 0.16, 0.82, 0.3);
        p.to('chest', 1, 0.16, w * 0.3, 0);
      },
      bloom: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.42 * u, 0, 0);
          p.to('head', 1, -0.4 * u, 0, 0);
          hand(p, 'L', 1, 0.44, 1.0, -0.12, [1, 0, -0.6]);
          hand(p, 'R', 1, -0.44, 1.0, -0.12, [-1, 0, -0.6]);
        } else {
          p.to('chest', 1, 0.72, 0, 0);
          p.to('head', 1, 0.35, 0, 0);
          hand(p, 'L', 1, 0.36, 0.8, -0.24, [1, 0, -1]);
          hand(p, 'R', 1, -0.36, 0.8, -0.24, [-1, 0, -1]);
          foot(p, 'L', 1, 0.12, 0.08, 0.3);
        }
      },
      sun: (p, t, u, s) => {
        const q = s > 0 ? 1 : u;
        const w = Math.sin(t * 2.2) * 0.04;
        p.to('chest', 1, -0.2 * q, 0, w);
        p.to('head', 1, -0.5 * q, 0, w);
        hand(p, 'L', 1, 0.36, 1.0 + 0.32 * q + w, 0.06, [1, 0, 0]);
        hand(p, 'R', 1, -0.36, 1.0 + 0.32 * q - w, 0.06, [-1, 0, 0]);
      },
      saw: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        // knees to the chin
        p.to('chest', q, 0.95, 0, 0);
        p.to('head', q, 0.3, 0, 0);
        for (const [l, e] of [['L', 1], ['R', -1]] as const) {
          p.to(`th${l}`, q, -1.9, 0, e * 0.1);
          p.to(`sh${l}`, q, 2.0, 0, 0);
          hand(p, l, q, e * 0.14, 0.56, 0.34);
        }
      },
    }, (p, t) => {
      // wilts
      p.to('chest', 1, 0.5, 0, Math.sin(t * 2) * 0.12);
      p.to('head', 1, 0.55, 0, Math.sin(t * 2 + 1) * 0.12);
      hand(p, 'L', 1, 0.24, 0.62, 0.12);
      hand(p, 'R', 1, -0.24, 0.62, 0.12);
    });
  },
  react: (b, n, game) => {
    // whatever it is, it takes him out of the light
    if (!at(n, 'sun', 'strike') || n.data.lit !== 1) return null;
    n.data.lit = 0;
    const f = n.f!;
    f.hp = Math.max(1, f.hp - b.dmg * 0.5);
    game.fight.stun(n, 3.0);
    n.person.flinch = 1;
    n.person.flash = 0.9;
    f.push.set(b.dx * 4, b.dz * 4);
    game.fx.pop('해 졌다', spot(n, 0, 1.8, 0), 'good', 1.2);
    sound(n, game, 'sunset', (s) => s.sweep(0.5, 1200, 160, 2, 0.4));
    shed(n, game, 2);
    return 'hurt';
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    const down = f.state === 'recover' || f.state === 'stagger';
    if (game.cine.on && !f.awake) k.want = n.data.bud ? 0 : 1;
    else k.want = f.state === 'ko' ? 0.8 : at(n, 'bloom') ? (f.state === 'wind' ? 0.35 : 1.45) : at(n, 'saw') ? 1.35 : at(n, 'sun') ? 1.18 : down ? 0.72 : 1;
    k.open += (k.want - k.open) * (1 - Math.exp(-dt * (at(n, 'bloom', 'strike') ? 30 : 7)));
    turnPetals(k, game.time);
    const lit = at(n, 'sun', 'strike') || (at(n, 'sun') && n.person.windup > 0.5) || (n.data.glow ?? 0) > 0 ? 1 : 0;
    const m = k.beam.material as THREE.MeshBasicMaterial;
    m.opacity += (lit * ((n.data.glow ?? 0) > 0 ? 0.13 : 0.32) - m.opacity) * (1 - Math.exp(-dt * 8));
    k.beam.visible = m.opacity > 0.01;
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.sun.name, Math.max(0.012, f.hp / f.max));
    n.person.mouthOpen = at(n, 'seeds', 'strike') ? 1 : 0;
    // rolled up
    if (at(n, 'saw', 'strike')) {
      n.person.turn.x += dt * 15;
      n.person.raise = -0.24;
      n.data.was = 1;
    } else if (n.data.was) {
      n.person.turn.set(0, 0, 0);
      n.person.raise = 0;
      n.data.was = 0;
    }
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const f = n.f!;
    n.data.sunT = (n.data.sunT ?? 5) - dt;
    const hungry = f.hp < f.max * 0.94 && n.data.sunT < 0;
    if (choose(n, game, d, [['seeds', 1.5, 2.2, 10], ['plant', 1.6, 0, 11], ['bloom', 2, 0, 2.5], ['saw', 1.4, 2.4, 14], ['sun', hungry ? 2.6 : 0, 2.6, 14]])) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.1);
    return true;
  },
  moves: (n, game) => [
    volley(n, game, {
      id: 'seeds', count: () => 3 + part(n), every: 0.24, wind: 0.7,
      start: () => game.say(n, '퉤', 0.8, 'loud'),
      shot: (i) => ({ prop: 'sunSeed', scale: 2.1, dmg: 5, speed: 9.4, spread: [0, 0.1, -0.1, 0.05, -0.05, 0][i % 6], spin: [16, 0, 3], from: spot(n, 0, 1.36, 0.36) }),
      each: () => sound(n, game, 'spit', (s, v) => s.noise(0.06, 1500, 1.2, 0.45 * v)),
    }),
    rain(n, game, {
      id: 'plant', dmg: 11, count: () => 2 + part(n), every: 0.58, sec: 1.0, r: 0.85, wind: 0.75,
      start: () => game.say(n, pick(game, ['씨 뿌리는 중', '여기 심어도 되죠']), 1.3, 'loud'),
      fall: (x, z) => {
        // the floor moves a little first
        const m = stand(n, game, makeProp('sunSprout'), x, 0, z, 3.6);
        m.rotation.y = game.camYaw + Math.PI + (game.rng() - 0.5);
        m.scale.setScalar(0.16);
        const s0 = m.scale;
        n.data.sp = (n.data.sp ?? 0) + 1;
        return (q) => {
          s0.set(0.24, 0.1 + 0.14 * q + (q > 0.7 ? Math.sin(q * 90) * 0.02 : 0), 0.24);
          if (game.rng() < 0.2) game.fx.landDust(new THREE.Vector3(x, 0.04, z), 1, 0.8);
          // up it goes, by itself from here
          if (q < 1 || m.userData.up) return;
          m.userData.up = true;
          let t = 0;
          const up = (): void => {
            t += 0.016;
            const e = ease(clamp01(t / 0.16));
            const w = 1 + Math.sin(Math.min(1, t / 0.5) * Math.PI * 3) * 0.12 * Math.max(0, 1 - t / 0.5);
            m.scale.set((0.24 + 0.76 * e) * w, (0.24 + 0.86 * e) / w, 0.24 + 0.76 * e);
            if (t < 0.5 && m.parent) game.later(16, up);
          };
          up();
        };
      },
      land: (x, z, _, hit) => {
        sound(n, game, 'sprout', (s, v) => {
          s.sweep(0.16, 300, 1400, 2, 0.5 * v);
          s.knock([240, 420], 0.4 * v, 0.06);
        });
        puffs(game, new THREE.Vector3(x, 0.4, z), 8, [PETAL, LEAF, '#8a5a34'], { v: 1.8, up: 2.6, size: 0.06 });
        if (hit) game.fx.pop('활짝', game.headPos(null), 'hit', 1.15);
      },
    }),
    blow(n, game, {
      id: 'bloom', dmg: 13, reach: 2.2, step: 3.4, word: '활짝', wind: 0.78,
      swing: () => {
        puffs(game, spot(n, 0, 1.3, 0.4), 12, [PETAL, DEEP], { v: 2.6, g: 3, size: 0.05 });
        sound(n, game, 'bloomOut', (s, v) => s.sweep(0.2, 500, 2400, 1.5, 0.35 * v));
      },
    }),
    {
      id: 'sun', ask: 'hit', area: null, silent: true, wind: 0.6, strike: 4.2, recover: 0.6, cool: [0.6, 1.2], near: 2.4, far: 14,
      start: () => {
        n.data.sunT = 11;
        game.say(n, pick(game, ['광합성 타임', '아 볕 좋다']), 1.6, 'loud');
        game.hint('sunlight', '{hit} 빛 끊기', { dur: 4 });
      },
      act: (_, __, dt, first) => {
        const f = n.f!;
        if (first) {
          n.data.lit = 1;
          n.data.hum = 0;
        }
        // not past what has been fought for already
        const top = f.duel ? (f.duel.k === 0 ? 1 : f.duel.marks[f.duel.k - 1]) * f.max : f.max;
        f.hp = Math.min(top, f.hp + dt * f.max * 0.045);
        n.data.hum -= dt;
        if (n.data.hum < 0) {
          n.data.hum = 0.32;
          sound(n, game, 'photosyn', (s, v) => [523, 659, 784].forEach((q, i) => s.tone(q * (1 + f.t * 0.05), 0.3, 'triangle', 0.05 * v, undefined, i * 0.05)), 26);
          game.fight.motes.icon('shine', n.pos.x + (game.rng() - 0.5) * 0.7, 0.4 + game.rng(), n.pos.y + (game.rng() - 0.5) * 0.5, { vy: 0.7, life: 0.8, size: 0.2, color: '#fff3a0', spin: 2 });
          game.fx.pop('+', spot(n, 0.3, 1.7, 0), 'good', 0.8);
        }
        return f.hp >= top - 0.01 && f.t > 1.2;
      },
      end: () => {
        n.data.lit = 0;
      },
    },
    dash(n, game, {
      id: 'saw', v: 7, dmg: 14, word: '드르륵', w: 0.55, wind: 1.0, strike: 2.3, stun: 2.5,
      start: () => game.say(n, pick(game, ['굴러갑니다', '해 따라 갑니다']), 1.2, 'loud'),
      step: (_, dt) => {
        n.data.sw = (n.data.sw ?? 0) - dt;
        if (n.data.sw > 0) return;
        n.data.sw = 0.09;
        sound(n, game, 'sawing', (s, v) => s.noise(0.08, 1100 + game.rng() * 500, 3, 0.35 * v));
        puffs(game, spot(n, 0, 0.1, -0.2), 1, [PETAL, DEEP], { v: 1.4, up: 2, size: 0.05 });
      },
      crash: () => shed(n, game, 2),
      wall: ['여기 해가 없네', '어지러워'],
    }),
  ],
  onKo: (n, game) => {
    game.boss('', null);
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    n.data.glow = 0;
    shed(n, game, 16);
    puffs(game, spot(n, 0, 1.3, 0.1), 16, [PETAL, DEEP, LEAF], { v: 2.4, up: 2.6, size: 0.06 });
  },
};

export const vincentShow: Show = {
  *pics(s) {
    const { n, game } = s;
    const k = kits.get(n)!;
    n.data.bud = 1;
    k.open = 0;
    k.want = 0;
    turnPetals(k, 0);
    s.him((p) => {
      p.to('head', 1, 0.3, 0, 0);
      hand(p, 'L', 1, 0.24, 0.62, 0.1);
      hand(p, 'R', 1, -0.24, 0.62, 0.1);
    });
    // something that has not opened yet
    yield* see(s, 1.3, [[0.45, 1.5, 1.15], [0, 1.42, 0.1], 42], [[0.2, 1.46, 1.05], [0, 1.42, 0.1], 37], undefined, [0.06, 0.02]);
    n.data.glow = 1;
    n.data.bud = 0;
    s.him((p, t) => {
      p.to('chest', 1, -0.16, 0, 0);
      p.to('head', 1, -0.2, 0, Math.sin(t * 2) * 0.05);
      hand(p, 'L', 1, 0.42, 1.12, 0.1, [1, 0, 0]);
      hand(p, 'R', 1, -0.42, 1.12, 0.1, [-1, 0, 0]);
    });
    sound(n, game, 'morning', (e) => [392, 494, 587, 784, 988].forEach((q, i) => e.tone(q, 0.9 - i * 0.08, 'triangle', 0.1, undefined, i * 0.09)), 60);
    game.fx.flash(0.25, 160, '#fff3a0');
    yield* see(s, 1.5, [[0.05, 1.44, 1.25], [0, 1.44, 0.1], 44], [[0.0, 1.4, 1.5], [0, 1.4, 0.1], 47], (q) => {
      if (q > 0.35 && !n.data.said) {
        n.data.said = 1;
        game.say(n, '해가 떴네', 1.3, 'loud');
        puffs(game, spot(n, 0, 1.5, 0.3), 12, [PETAL, DEEP, '#fff3a0'], { v: 1.6, g: 1.5, size: 0.05 });
      }
    }, [0, 0]);
    n.data.said = 0;
  },
  hero: (s) => {
    s.him(null);
    s.n.data.glow = 0;
    return tall(s, { h: 0.42, look: 1.18 });
  },
  duel: {
    gap: 0.96, last: '벌써 가을이네', finish: ['jump', 'flurry'],
    hold: (_, q) => shove(q, 1.0, 0.2),
    won: (s) => shed(s.n, s.game, 5),
    out: (s) => shed(s.n, s.game, 6),
    gold: (s) => {
      // there is always somebody the sun shines on
      const r = s.put(makeProp('sunRing'));
      r.position.set(0, 0.0, 0.03);
      r.scale.setScalar(0.98);
      s.hero.head.add(r);
    },
  },
  praise: ['씨앗 먹어도 돼요?', '봄인 줄 알았네', '꽃가루 날려요'],
  tug: (n, game, q) => {
    puffs(game, spot(n, 0, 1.3, 0.4), 2, [PETAL, DEEP], { v: 1.4, up: 1.4, size: 0.045 });
    sound(n, game, 'leafTug', (s) => s.noise(0.05, 900 + q * 900, 1.5, 0.28));
  },
};
