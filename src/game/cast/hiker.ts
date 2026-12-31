import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, shell, type PersonLook } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { sameSpace } from '../../world/Rooms';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { aimGrip, clamp01, foot, grip, hand, loseGrip, loud, mutter, pan, rings, turnTo, walkTo, type Grip } from './kit';

/**
 * 등산 스틱. In colours that can be seen from a helicopter, a rucksack higher than the head with a cup on it,
 * two poles, and never alone: a whole party in single file. The one in front pokes left, right, left; now and
 * then one of them calls 야호 and it comes back along the floor.
 */
declare module '../../entities/Props' {
  interface PropNames {
    pole: 1;
    steelCup: 1;
  }
}
defineProp('pole', (k, at) => {
  // the hand holds it at the top (z 0), the tip is far away
  k.add(new THREE.CylinderGeometry(0.028, 0.024, 0.17, 10), '#24262f', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.03, 10, 8), '#24262f', at(0, 0, -0.09));
  k.add(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 10), '#ff5f3d', at(0, 0, 0.33, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.012, 0.014, 0.48, 10), '#e9edf5', at(0, 0, 0.8, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.05, 0.036, 0.018, 12), '#24262f', at(0, 0, 0.94, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.ConeGeometry(0.014, 0.1, 8), '#8b93a5', at(0, 0, 1.08, 1, 1, 1, Math.PI / 2, 0, 0));
});
defineProp('steelCup', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.075, 0.06, 0.08, 16, 1), '#d7deea', at(0, -0.09, 0));
  k.add(new THREE.CylinderGeometry(0.066, 0.066, 0.004, 14), '#8c96aa', at(0, -0.049, 0));
  k.add(new THREE.TorusGeometry(0.04, 0.009, 6, 14), '#d7deea', at(0.09, -0.08, 0));
  k.add(new THREE.CapsuleGeometry(0.006, 0.08, 2, 5), '#ff5f3d', at(0.02, 0, 0));
});

/** Jacket, sleeves and shoulders, trousers, rucksack, hat, lens. */
const PARTY: [string, string, string, string, string, string][] = [
  ['#ff6a1f', '#1f2c5c', '#2b2f3a', '#12a59a', '#ffd23c', '#ff8a2a'],
  ['#12b3a6', '#ff3f7f', '#3a3440', '#ff7a1f', '#ff3f7f', '#39d0ff'],
  ['#ff3f7f', '#ffd23c', '#2b2f3a', '#4a56d8', '#12b3a6', '#b06cff'],
  ['#b4e02a', '#4a3bb8', '#33303c', '#e8364a', '#ff6a1f', '#ff5fa0'],
  ['#4a6cff', '#ff8a1f', '#2b2f3a', '#b4c92a', '#e8364a', '#ffd23c'],
];
export function hikerLook(i: number): Partial<PersonLook> {
  const [jacket, block, legs, pack, hat, lens] = PARTY[((i % PARTY.length) + PARTY.length) % PARTY.length];
  const wear: PersonLook['wear'] = (t) => {
    // boonie hat with its string
    t.onHead(shell('boonie', () => 64, (_a, q) => 0.05 + 0.03 * (1 - q)), hat);
    t.put('head', shape('boonieBrim', () => new THREE.CylinderGeometry(0.3, 0.43, 0.05, 28, 1)), hat, 0, 1.385 + 0.115, 0, { r: [0.05, 0, 0] });
    t.put('head', shape('boonieBand', () => new THREE.TorusGeometry(0.296, 0.02, 6, 28)), block, 0, 1.385 + 0.15, 0, { r: [Math.PI / 2 + 0.05, 0, 0] });
    for (const s of [1, -1]) t.put('head', shape('boonieString', () => new THREE.CapsuleGeometry(0.006, 0.2, 2, 5)), '#2b2f3a', s * 0.17, 1.385 - 0.2, 0.16, { r: [0.35, 0, s * 0.75], fine: true });
    // neck gaiter, shoulders in the other colour, a zip and a chest strap
    t.put('chest', shape('gaiter', () => new THREE.CylinderGeometry(0.115, 0.15, 0.13, 18)), block, 0, 1.13, 0.012);
    t.put('chest', shape('yoke', () => new THREE.SphereGeometry(0.235, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2)), block, 0, 0.93, 0, { s: [t.w * 1.0, 0.78, 0.86] });
    t.put('chest', shape('zipper', () => new THREE.CapsuleGeometry(0.01, 0.3, 2, 6)), '#fbfaf4', 0, 0.84, t.front(0.232), { fine: true });
    for (const s of [1, -1]) t.put('chest', shape('packStrap', () => softBox(0.055, 0.42, 0.04, 0.5, 10)), '#24262f', s * 0.125, 0.9, t.front(0.23), { r: [-0.14, 0, s * 0.1] });
    t.put('chest', shape('packBuckle', () => softBox(0.27, 0.035, 0.04, 0.5, 10)), '#24262f', 0, 0.93, t.front(0.238));
    // the rucksack: higher than the head, a mat on top, pockets, a ribbon from some club
    t.put('chest', shape('rucksack', () => softBox(0.52, 0.78, 0.34, 0.42, 18)), pack, 0, 1.08, -0.38);
    t.put('chest', shape('packLid', () => softBox(0.5, 0.18, 0.36, 0.5, 16)), block, 0, 1.48, -0.38);
    t.put('chest', shape('packMat', () => new THREE.CylinderGeometry(0.105, 0.105, 0.72, 18)), '#6fd3ff', 0, 1.655, -0.38, { r: [0, 0, Math.PI / 2] });
    for (const s of [1, -1]) {
      t.put('chest', shape('matEnd', () => new THREE.TorusGeometry(0.06, 0.02, 6, 14)), '#3a9fd0', s * 0.362, 1.655, -0.38, { r: [0, Math.PI / 2, 0], fine: true });
      t.put('chest', shape('packPocket', () => softBox(0.16, 0.32, 0.2, 0.5, 12)), pack === '#12a59a' ? '#0d8479' : hat, s * 0.31, 0.95, -0.38);
    }
    t.put('chest', shape('packRibbon', () => softBox(0.06, 0.34, 0.012, 0.4, 8)), '#ffe14a', 0.2, 1.24, -0.555, { r: [0, 0, 0.2] });
    // warm socks over the trousers
    for (const s of ['L', 'R'] as const) t.put(`sh${s}`, shape('hikeSock', () => new THREE.CylinderGeometry(0.092, 0.088, 0.1, 14)), '#ff4f4f', 0, 0.16, 0);
  };
  return { outfit: 'uniform', top: jacket, sleeves: block, bottom: legs, hairStyle: 'short', hair: '#2c2320', shoes: '#7a4a2c', gloves: '#24262f', shades: lens, height: 0.98, width: 1.1, wear };
}

interface Kit {
  L: Grip;
  R: Grip;
  cup: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
const NEXT = ['내가 앞장설게', '먼저들 가', '여기서 좀 쉬었다 가', '물 한 잔만 마시고'];

/** Who walks in front of whom: everybody of the party in this room, nearest to the player first. */
function file(n: Npc, game: GameApi): Npc[] {
  const p = game.player.pos;
  return game.npcs.filter((m) => m.who === 'hiker' && m.f && m.f.awake && m.f.state !== 'ko' && (m.state === 'stand' || m.state === 'walk') && sameSpace(m.room, n.room)).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p));
}

export const hiker: VillainDef = {
  name: '등산 스틱',
  page: '지하철에서도 한 줄로 간다. 다 왔다는 말은 믿으면 안 된다. 왼쪽 오른쪽 왼쪽 찌르고 나면 잠깐 쉰다. 야호 하면 뛰어넘는다',
  style: 'poke',
  busy: true,
  lines: ['다 왔어 다 왔어', '10분만 더 가면 돼', '젊은 사람이 비켜 줘야지'],
  arm: { hp: 4, ring: 2.9 },
  party: hikerLook,
  dress: (n) => {
    const L = grip(n, 'L', makeProp('pole'));
    const R = grip(n, 'R', makeProp('pole'));
    const h = n.person.look.height;
    const cup = makeProp('steelCup');
    cup.position.set(-0.3, (0.8 - 0.68) * h, -0.3);
    cup.scale.setScalar(1.5);
    n.person.chest.add(cup);
    kits.set(n, { L, R, cup });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      const c = kits.get(n);
      if (!f || !c || f.state === 'ko') return;
      const dt = 0.016;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      if (id === 'poke3' && (f.state === 'wind' || f.state === 'strike')) {
        const left = (n.data.beat ?? 0) % 2 === 0;
        const out = f.state === 'wind' ? 0 : s;
        const a = left ? 'L' : 'R';
        const m = left ? 1 : -1;
        p.to('chest', 1, 0.08 + out * 0.16, m * (out > 0.4 ? -0.5 : 0.5 * u), 0);
        p.add('head', 0, m * (out > 0.4 ? 0.4 : -0.4 * u), 0);
        hand(p, a, k, m * (out > 0.4 ? 0.06 : 0.3), 1.0, out > 0.4 ? 0.45 : -0.05);
        hand(p, left ? 'R' : 'L', k, -m * 0.28, 0.98, 0.16);
        aimGrip(left ? c.L : c.R, dt, 0, 0.02, 1, 26);
        aimGrip(left ? c.R : c.L, dt, -m * 0.25, 0.3, 0.9, 14);
        return;
      }
      if (id === 'yaho' && (f.state === 'wind' || f.state === 'strike')) {
        const up = f.state === 'wind' ? u : 1;
        p.add('chest', f.state === 'wind' ? -0.3 * u : 0.22, 0, 0);
        hand(p, 'L', up, 0.13, 1.23, 0.3);
        hand(p, 'R', up, -0.13, 1.23, 0.3);
        aimGrip(c.L, dt, 0.4, -0.9, 0.1);
        aimGrip(c.R, dt, -0.4, -0.9, 0.1);
        n.person.mouthOpen = f.state === 'strike' ? 1 : 0.1;
        return;
      }
      n.person.mouthOpen = 0;
      // marching, on the spot as well: pole, foot, pole, foot
      const go = n.person.walkAmount > 0.15 ? n.person.walkPhase : t * 5.2 + (n.data.no ?? 0);
      const w = Math.sin(go);
      hand(p, 'L', k, 0.27, 0.92 + Math.max(0, w) * 0.1, 0.24 + w * 0.08);
      hand(p, 'R', k, -0.27, 0.92 + Math.max(0, -w) * 0.1, 0.24 - w * 0.08);
      aimGrip(c.L, dt, 0.18, -0.92, 0.32 + w * 0.2, 14);
      aimGrip(c.R, dt, -0.18, -0.92, 0.32 - w * 0.2, 14);
      if (n.person.walkAmount <= 0.15 && !n.person.sitting) {
        foot(p, 'L', 0.9, 0.1, 0.07 + Math.max(0, -w) * 0.09, 0.03);
        foot(p, 'R', 0.9, -0.1, 0.07 + Math.max(0, w) * 0.09, 0.03);
      }
      p.add('chest', 0.1, 0, w * 0.03);
    };
  },
  brain: (n, game, dt) => {
    const line = file(n, game);
    const i = line.indexOf(n);
    if (i <= 0) return false;
    // behind the one in front, where the poles do not reach
    const m = line[i - 1];
    const p = game.player.pos;
    const dx = m.pos.x - p.x;
    const dz = m.pos.y - p.y;
    const l = Math.hypot(dx, dz) || 1;
    const x = m.pos.x + (dx / l) * 1.15;
    const z = m.pos.y + (dz / l) * 1.15 * 0.4;
    n.f!.cool = Math.max(n.f!.cool, 0.5);
    if (Math.hypot(x - n.pos.x, z - n.pos.y) > 0.25) walkTo(n, x, z, 2.7, dt, false);
    else n.person.walkAmount *= 0.8;
    turnTo(n, Math.atan2(p.x - n.pos.x, p.y - n.pos.y), dt);
    return true;
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f || f.state === 'ko') return;
    const c = kits.get(n);
    if (c) c.cup.rotation.z = Math.sin(game.time * 6 + (n.data.no ?? 0)) * 0.35;
    // 톡 톡
    n.data.tok = (n.data.tok ?? game.rng() * 0.6) - dt;
    if (n.data.tok <= 0 && (n.state === 'stand' || n.state === 'walk')) {
      n.data.tok = 0.6;
      const v = loud(game, n, 9);
      if (v > 0.05 && game.rng() < 0.55) game.audio.synth('poleTap', (s) => {
        s.tone(1500 + game.rng() * 300, 0.025, 'square', 0.035 * v, 900);
        s.noise(0.02, 2800, 3, 0.1 * v);
        if (game.rng() < 0.3) s.tone(2600, 0.16, 'sine', 0.03 * v, 2500, 0.03);
      }, pan(game, n));
    }
    mutter(n, game, dt, ['거의 다 왔어', '10분만 더 가면 돼', '정상 가서 먹자', '오이 있는데 먹을래', '뒤에 잘 오고 있지'], 6);
  },
  moves: (n, game) => [
    {
      id: 'poke3', wind: 0.58, strike: 1.05, recover: 1.0, cool: [1, 1.8], near: 0, far: 2.7, answer: 2.9, running: true,
      want: () => 1.5,
      start: () => {
        n.data.beat = 0;
      },
      act: (_, q, dt) => {
        const f = n.f!;
        const k = Math.min(2, Math.floor(q * 3));
        const r = (q * 3) % 1;
        n.person.strike = r;
        n.person.windup = 1 - r;
        if (k !== n.data.beat) {
          n.data.beat = k;
          f.landed = false;
        }
        if (f.shots === k + 1) {
          f.shots += 1;
          game.audio.throwWhoosh(0.6);
        }
        if (r < 0.35) game.fight.aimAt(n, dt, 9);
        if (game.fight.dist(n) > 1.5) game.fight.dashOn(n, 1.5, dt);
        if (r > 0.42 && r < 0.75 && game.fight.tryHit(n, 2.3, 7, 3.4)) game.fx.pop('콕', game.headPos(null), 'hit', 0.85);
      },
    },
    {
      id: 'yaho', ask: 'jump', wind: 0.8, strike: 0.5, recover: 0.95, cool: [2.4, 3.6], near: 1.4, far: 7,
      due: (_, t) => rings(n, game, t, 0, 0.42, 2, 5),
      want: () => (file(n, game).length > 1 ? 0.6 : 0.9),
      start: () => game.hint('yaho', '{jump} 점프', { dur: 2.6 }),
      act: (_, __, ___, first) => {
        if (!first) return;
        const v = loud(game, n, 18);
        game.say(n, '야호', 1, 'loud');
        game.audio.synth('yaho', (s) => {
          for (const [d, k] of [[0, 1], [0.42, 0.45], [0.8, 0.2]] as const) {
            s.talk(247, 311, 0.2, 0.1 * v * k, 'i', 'a', d);
            s.talk(370, 349, 0.42, 0.12 * v * k, 'o', 'o', d + 0.2);
          }
        }, pan(game, n));
        const dmg = 9 * n.f!.dmgK * game.fight.dmgK;
        game.fight.shock(n, 8, 5, dmg, '#b4e02a');
        game.later(420, () => {
          if (n.f && n.f.state !== 'ko') game.fight.shock(n, 7, 5, dmg * 0.7, '#ffd23c');
        });
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n);
    if (!c) return;
    for (const g of [c.L, c.R]) loseGrip(n, game, g, { up: 4 + game.rng() * 2, away: 2.4, rest: 0.03, flat: [0, 0], stay: 8, sound: () => game.audio.clang(0.4) });
    game.audio.synth('cupFall', (s) => {
      for (const [d, k] of [[0.4, 1], [0.6, 0.7], [0.72, 0.5], [0.8, 0.35]]) s.knock([1740, 2830, 4360], 0.055 * k, 0.24, d);
    });
    const next = file(n, game)[0];
    if (next && game.rng() < 0.6) game.later(700, () => {
      if (next.f && next.f.state !== 'ko') game.say(next, NEXT[Math.floor(game.rng() * NEXT.length)], 1.4);
    });
  },
};
