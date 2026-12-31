import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, dash, pal, part, pick, poses, prowl, puffs, roll, rounds, runs, see, shove, sound, tall, volley, type Pal, type Show } from './big';
import type { VillainDef } from './def';
import { foot, hand, spot, TAU } from './kit';

/**
 * 햄스터 산책의 프란체스코. One of the two is on a lead, and it is the other one who gets pulled.
 *  walkies  the hamster has seen something: down the car, and he behind it like on water skis
 *  rope     round and round him, the lead a hand above the floor: over it
 *  nuts     from the cheeks, one after the other: back to where they came from
 *  handle   the big plastic handle of the lead: can be answered
 *  friends  얘들아: a row of them from wall to wall
 * Nothing ever happens to the hamster.
 */
declare module '../../entities/Props' {
  interface PropNames {
    hamster: 1; peanut: 1; leadGrip: 1; lead: 1;
  }
}
const FUR = '#f0b46a';
const CREAM = '#fff3dc';
defineProp('hamster', (k, at0) => {
  // origin on the floor, looks along +z. About as large as a melon, as they feel when they run over your feet
  k.add(new THREE.SphereGeometry(0.15, 22, 16), FUR, at0(0, 0.145, -0.02, 1, 0.94, 1.16));
  k.add(new THREE.SphereGeometry(0.13, 18, 12), CREAM, at0(0, 0.118, 0.035, 0.94, 0.84, 1.02));
  k.add(new THREE.SphereGeometry(0.112, 20, 14), FUR, at0(0, 0.21, 0.11));
  // cheeks, full
  for (const s of [1, -1]) {
    k.add(new THREE.SphereGeometry(0.062, 14, 10), CREAM, at0(s * 0.066, 0.172, 0.165));
    k.add(new THREE.SphereGeometry(0.036, 12, 9), '#d98c4a', at0(s * 0.078, 0.31, 0.085, 1, 1, 0.5));
    k.add(new THREE.SphereGeometry(0.023, 10, 8), '#ffb3a0', at0(s * 0.079, 0.309, 0.1, 1, 1, 0.5));
    k.add(new THREE.SphereGeometry(0.019, 12, 9), '#1b1a22', at0(s * 0.05, 0.235, 0.202));
    k.add(new THREE.SphereGeometry(0.0065, 7, 5), '#ffffff', at0(s * 0.044, 0.242, 0.218), 0, 0, null, 0.6);
    for (const z of [0.1, -0.1]) k.add(new THREE.SphereGeometry(0.03, 10, 7), '#ffb3a0', at0(s * 0.075, 0.018, z, 0.9, 0.6, 1.4));
  }
  k.add(new THREE.SphereGeometry(0.016, 10, 8), '#ff7a8a', at0(0, 0.2, 0.226, 1.2, 0.8, 0.8));
  k.add(new THREE.BoxGeometry(0.02, 0.018, 0.008), '#ffffff', at0(0, 0.168, 0.224));
  // harness
  k.add(new THREE.TorusGeometry(0.142, 0.013, 8, 26), '#e2433a', at0(0, 0.15, 0.03, 1, 0.94, 1));
  k.add(softBox(0.08, 0.02, 0.1, 0.5, 8), '#e2433a', at0(0, 0.288, -0.015, 1, 1, 1, -0.12, 0, 0));
  k.add(new THREE.SphereGeometry(0.022, 9, 7), FUR, at0(0, 0.12, -0.2));
});
defineProp('peanut', (k, at0) => {
  for (const s of [1, -1]) k.add(new THREE.SphereGeometry(0.045, 12, 9), '#d9a662', at0(0, s * 0.036, 0));
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), '#c9924e', at0(0, 0, 0));
});
defineProp('lead', (k) => {
  k.add(new THREE.CylinderGeometry(0.011, 0.011, 1, 7).rotateX(Math.PI / 2), '#ff4a3a');
});
defineProp('leadGrip', (k, at0) => {
  // one of those with a button
  k.add(softBox(0.09, 0.19, 0.2, 0.5, 14), '#2f6fd0', at0(0, 0, 0.12));
  k.add(new THREE.TorusGeometry(0.07, 0.022, 9, 20), '#2f6fd0', at0(0, 0, 0, 1, 1.25, 1, 0, Math.PI / 2, 0));
  k.add(softBox(0.03, 0.03, 0.05, 0.5, 8), '#ffd23f', at0(0, 0.09, 0.03));
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16), '#fffdf5', at0(0, 0, 0.13, 1, 1, 1, 0, 0, Math.PI / 2));
});

interface Kit {
  ham: Pal;
  lead: Pal;
  box: THREE.Object3D;
  /** Where it wants to be, how fast it hops. */
  hop: number;
}
const kits = new WeakMap<Npc, Kit>();
const squeak = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'squeak', (s, v) => {
  s.tone(2300, 0.07, 'triangle', 0.15 * v * k, 3100);
  s.tone(2700, 0.08, 'triangle', 0.13 * v * k, 2100, 0.08);
}, 22);
const patter = (n: Npc, game: GameApi): void => sound(n, game, 'patter', (s, v) => {
  for (let i = 0; i < 3; i += 1) s.knock([1500 + i * 160, 2500], 0.09 * v, 0.015, i * 0.05);
}, 18);
const H = new THREE.Vector3();
const DIR = new THREE.Vector3();
/** The lead, straight from hand to harness. */
function tie(n: Npc, k: Kit): void {
  n.person.handR.getWorldPosition(H);
  const h = k.ham;
  DIR.set(h.pos.x, h.pos.y + 0.27 * h.size.y, h.pos.z).sub(H);
  const l = DIR.length();
  k.lead.pos.copy(H).addScaledVector(DIR, 0.5);
  k.lead.size.set(1, 1, Math.max(0.01, l));
  k.lead.rot.set(-Math.asin(DIR.y / (l || 1)), Math.atan2(DIR.x, DIR.z), 0);
}
/** The hamster goes there. */
function trot(n: Npc, game: GameApi, k: Kit, x: number, z: number, dt: number, v: number): void {
  const h = k.ham;
  const dx = x - h.pos.x;
  const dz = z - h.pos.z;
  const d = Math.hypot(dx, dz);
  const s = Math.min(d, v * dt);
  if (d > 0.03) {
    h.pos.x += (dx / d) * s;
    h.pos.z += (dz / d) * s;
    const a = Math.atan2(dx, dz) - h.rot.y;
    h.rot.y += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 14));
    k.hop += dt * (8 + v * 3);
    n.data.pat = (n.data.pat ?? 0) - dt;
    if (n.data.pat < 0) {
      n.data.pat = 0.22;
      patter(n, game);
    }
  } else k.hop += dt * 3;
  const b = Math.abs(Math.sin(k.hop));
  const run = d > 0.03 ? 1 : 0.12;
  h.pos.y = n.room.floorAt(h.pos.x, h.pos.z) + b * 0.09 * run;
  h.size.set(1 + (1 - b) * 0.1 * run, 1 - (1 - b) * 0.12 * run, 1 + (1 - b) * 0.05 * run).multiplyScalar(1.15);
}

export const francesco: VillainDef = {
  name: STARS.ham.name,
  page: '햄스터를 산책시키는데 끌려다니는 쪽은 사람이다. 목줄이 바닥을 쓸고 오면 뛰고, 땅콩은 차서 돌려준다. 햄스터는 절대 안 다친다',
  style: 'boss',
  busy: true,
  lines: ['물지는 않아요', '산책 시간이라서요'],
  arm: { hp: 40, guard: true, ring: 3, sight: 14, soft: 0.5 },
  look: {
    skin: '#f0c8a4', outfit: 'casual', top: '#8a5fc0', sleeves: '#8a5fc0', bottom: '#d8c39a', hairStyle: 'cap', hat: '#ffd23f', hair: '#2b2220', shoes: '#e2433a', height: 1.09, width: 1.04, shades: '#23252e',
    wear: (t) => {
      // a belt bag with everything one needs
      t.put('hip', shape('frBag', () => softBox(0.2, 0.12, 0.09, 0.5, 14)), '#2f6fd0', 0, 0.66, t.front(0.235));
      t.put('hip', shape('frBelt', () => new THREE.TorusGeometry(0.208, 0.016, 8, 24)), '#23252e', 0, 0.665, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.88, 1] });
      t.put('hip', shape('frZip', () => softBox(0.15, 0.012, 0.02, 0.4, 6)), '#fffdf5', 0, 0.69, t.front(0.283));
      // a hamster on the shirt as well
      t.put('chest', shape('frPrint', () => new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20)), CREAM, 0, 0.9, t.front(0.212), { r: [Math.PI / 2, 0, 0] });
      for (const s of [1, -1]) {
        t.put('chest', shape('frEar', () => new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12)), FUR, s * 0.056, 0.963, t.front(0.212), { r: [Math.PI / 2, 0, 0] });
        t.put('chest', shape('frEye', () => new THREE.SphereGeometry(0.011, 8, 6)), '#1b1a22', s * 0.028, 0.905, t.front(0.226));
      }
      t.put('chest', shape('frNose', () => new THREE.SphereGeometry(0.01, 8, 6)), '#ff7a8a', 0, 0.885, t.front(0.227));
    },
  },
  dress: (n) => {
    const ham = pal(n, makeProp('hamster'));
    const lead = pal(n, makeProp('lead'));
    const box = makeProp('leadGrip');
    box.scale.setScalar(1.15);
    n.person.handR.add(box);
    ham.pos.set(n.pos.x + Math.sin(n.yaw) * 1.1, 0, n.pos.y + Math.cos(n.yaw) * 1.1);
    kits.set(n, { ham, lead, box, hop: 0 });
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 6) * 0.02;
      hand(p, 'R', k, -0.2, 0.8 + w, 0.4);
      hand(p, 'L', k, 0.34, 0.86, 0.06);
      p.to('chest', k, -0.12, 0, 0);
    }, {
      walkies: (p, t, u, s) => {
        const w = Math.sin(t * 24) * 0.03;
        // heels in, for what it is worth
        hand(p, 'R', 1, -0.08, 0.86 + w, 0.47);
        hand(p, 'L', 1, 0.06, 0.9 - w, 0.46);
        p.to('chest', 1, s > 0 ? -0.5 : 0.1 - 0.3 * u, 0, w * 2);
        p.to('head', 1, 0.3, 0, 0);
        foot(p, 'L', 1, 0.1, 0.08, 0.36);
        foot(p, 'R', 1, -0.1, 0.12, 0.3);
      },
      rope: (p, t, u, s) => {
        const a = n.data.ang ?? 0;
        // arm after it, whole man round
        hand(p, 'R', 1, -0.1, s > 0 ? 1.34 : 0.9 + 0.4 * u, 0.3);
        hand(p, 'L', 1, 0.4, 0.9, 0.1, [1, 0, 0]);
        p.to('chest', 1, 0.05, Math.sin(a) * 0.3, Math.sin(t * 6) * 0.06);
      },
      nuts: (p, t, u, s) => {
        // it sits on both hands
        const w = s > 0 ? Math.abs(Math.sin(t * 13)) * 0.05 : 0.08 * u;
        hand(p, 'R', 1, -0.08, 1.0, 0.42 - w);
        hand(p, 'L', 1, 0.08, 1.0, 0.42 - w);
        p.to('chest', 1, -0.1 - w, 0, 0);
        p.to('head', 1, 0.2, 0, 0);
      },
      handle: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.1 * u, 0.6 * u, 0);
          hand(p, 'R', 1, -0.4, 1.1, -0.1 * u, [-1, 0.2, -0.5]);
        } else {
          p.to('chest', 1, 0.4, -0.5, 0);
          hand(p, 'R', 1, 0.14, 1.0, 0.46);
          foot(p, 'R', 1, -0.12, 0.08, 0.3);
        }
        hand(p, 'L', 1, 0.36, 0.86, 0);
      },
      friends: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        // two fingers, a whistle
        hand(p, 'L', 1, 0.05, 0.9 + 0.33 * q, 0.33, [1, -0.6, 0]);
        hand(p, 'R', 1, -0.4, 1.1, 0.2, [-1, 0, 0]);
        p.to('head', 1, -0.12, 0, 0);
      },
    }, (p, t) => {
      p.to('chest', 1, 0.35, 0, Math.sin(t * 2.4) * 0.12);
      p.to('head', 1, 0.3, 0, 0);
      hand(p, 'R', 1, -0.2, 0.64, 0.36);
      hand(p, 'L', 1, 0.16, 1.36, 0.12, [1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    if (f.state === 'ko') {
      // it goes and has a look at whoever has won
      k.lead.obj.visible = false;
      const { player } = game;
      trot(n, game, k, player.pos.x + Math.sin(game.camYaw) * 1.3, player.pos.y + Math.cos(game.camYaw) * 1.3, dt, 3.4);
      return;
    }
    if (f.awake) game.boss(STARS.ham.name, Math.max(0.012, f.hp / f.max));
    const h = k.ham;
    if (at(n, 'rope', 'strike')) {
      // on a circle, exactly as far round as the clock says
      const a = n.data.ang;
      const r = 1.75;
      h.pos.x = n.pos.x + Math.sin(a) * r;
      h.pos.z = n.pos.y + Math.cos(a) * r;
      h.rot.y = a + Math.PI / 2;
      k.hop += dt * 26;
      h.pos.y = Math.abs(Math.sin(k.hop)) * 0.06;
    } else if (at(n, 'nuts')) {
      const q = f.state === 'wind' ? Math.min(1, n.person.windup * 1.3) : 1;
      const to = spot(n, 0, 1.04, 0.44, H);
      h.pos.lerp(to, 1 - Math.exp(-dt * (6 + q * 16)));
      const a = n.yaw - h.rot.y;
      h.rot.y += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 16));
      h.size.setScalar(1.15 + (f.state === 'strike' ? Math.max(0, Math.sin(f.t * 13)) * 0.14 : 0));
    } else {
      const on = at(n, 'walkies');
      const m = on ? (f.state === 'strike' ? 1.7 : 1.35) : 1.05;
      const side = on ? 0 : Math.sin(game.time * 0.9) * 0.34;
      const to = spot(n, side, 0, m, H);
      if (h.pos.y > 0.4) h.pos.y *= Math.exp(-dt * 9);
      trot(n, game, k, to.x, to.z, dt, on && f.state === 'strike' ? 14 : f.awake ? 4.2 : 2.4);
      if (on && f.state === 'wind') {
        // it has seen something
        h.rot.y = n.yaw;
        if (game.rng() < 0.3) game.fx.landDust(new THREE.Vector3(h.pos.x, 0.04, h.pos.z), 1, 1.4);
      }
    }
    tie(n, k);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['walkies', 1.7, 2.4, 14], ['rope', 1.7, 0, 2.6], ['nuts', 1.6, 2.2, 10], ['handle', 2, 0, 2.5], ['friends', p > 1 ? 2 : 0.5, 1.6, 12]])) return true;
    prowl(n, game, dt, d, 1.9, 4.2, 2.2);
    return true;
  },
  moves: (n, game) => [
    dash(n, game, {
      id: 'walkies', v: 7.6, dmg: 14, word: '끌려감', w: 0.58, wind: 1.0, strike: 2.2, stun: 2.6,
      start: () => {
        squeak(n, game);
        game.fight.motes.icon('bang', kits.get(n)!.ham.pos.x, 0.6, kits.get(n)!.ham.pos.z, { life: 0.8, size: 0.26, vy: 0.3 });
        game.say(n, pick(game, ['어어 잠깐만', '천천히 가자']), 1.2, 'loud');
      },
      step: () => {
        if (game.rng() < 0.7) game.fx.landDust(spot(n, (game.rng() - 0.5) * 0.3, 0.05, 0.3), 2, 2);
      },
      wall: ['얘가 힘이 좋아서', '햄스터는 멈췄네', '산책 끝'],
    }),
    {
      id: 'rope', ask: 'jump', area: { shape: 'round', r: 1.75 }, wind: 0.9, strike: 3.6, recover: 1.0, cool: [0.8, 1.6], near: 0, far: 2.6,
      start: () => game.say(n, pick(game, ['돌아', '줄 조심하세요']), 1.1, 'loud'),
      now: () => ((n.f!.t + 0.5) % 1 > 0.72 ? 'jump' : null),
      due: (_, t) => rounds(n, game, t, part(n) === 1 ? 2 : 3),
      act: (_, __, dt, first) => {
        const f = n.f!;
        const c = part(n) === 1 ? 2 : 3;
        const to = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
        if (first) {
          n.data.a0 = to;
          n.data.sw = 0;
          squeak(n, game);
        }
        const da = Math.atan2(Math.sin(to - n.data.a0), Math.cos(to - n.data.a0));
        n.data.a0 += da * Math.min(1, dt * 5);
        // at the player at 0.5, 1.5, 2.5
        n.data.ang = n.data.a0 + (f.t - 0.5) * TAU;
        n.yaw = n.data.ang;
        const i = Math.floor(f.t + 0.5);
        if (i > n.data.sw && i <= c) {
          n.data.sw = i;
          f.landed = false;
          game.audio.throwWhoosh(0.8);
        }
        const near = Math.abs(f.t - 0.5 - Math.round(f.t - 0.5));
        if (near < 0.07 && !f.landed && n.data.sw > 0 && game.fight.tryHit(n, 1.8, 9, 3.5, { round: true, high: 0.24, under: true })) game.fx.pop('걸림', game.headPos(null), 'hit', 1.1);
        return f.t > c - 0.5 + 0.16;
      },
      end: () => {
        n.data.ang = 0;
      },
    },
    volley(n, game, {
      id: 'nuts', count: () => 3 + part(n), every: 0.3, wind: 0.85,
      start: () => {
        squeak(n, game);
        game.say(n, '볼에 뭐 들었니', 1.2, 'loud');
      },
      shot: (i) => ({ prop: 'peanut', scale: 1.7, dmg: 5, speed: 9, spread: [0, 0.08, -0.08, 0.04, -0.04, 0][i % 6], spin: [14, 0, 9], from: spot(n, 0, 1.2, 0.62) }),
      each: () => sound(n, game, 'nutPop', (s, v) => s.knock([900, 1500], 0.4 * v, 0.03)),
    }),
    blow(n, game, { id: 'handle', dmg: 11, reach: 2.2, step: 3, word: '딱', wind: 0.7 }),
    roll(n, game, {
      id: 'friends', dmg: 9, rows: () => (part(n) === 3 ? 3 : 2), every: 1.05, speed: 5.4, things: 6, word: '우르르', wind: 1.0,
      start: () => {
        game.say(n, '얘들아', 1.1, 'loud');
        sound(n, game, 'whistleHam', (s, v) => s.tone(1900, 0.35, 'sine', 0.2 * v, 2900));
      },
      make: (i) => {
        const m = makeProp('hamster');
        m.scale.setScalar(1.05 + (i % 3) * 0.08);
        return m;
      },
      move: (m, t, _, i) => {
        m.position.y = n.room.floorAt(m.position.x, m.position.z) + Math.abs(Math.sin(t * 15 + i * 1.3)) * 0.11;
      },
      each: () => {
        squeak(n, game);
        patter(n, game);
      },
    }),
  ],
  onKo: (n, game) => {
    game.boss('', null);
    squeak(n, game);
    puffs(game, spot(n, 0, 1, 0.1), 12, ['#ffffff', CREAM], { v: 2, up: 2 });
  },
};

export const francescoShow: Show = {
  *pics(s) {
    const { n, game } = s;
    const h = kits.get(n)!.ham;
    const from = n.pos.clone();
    const go = (q: number): void => {
      n.pos.set(from.x + s.d.x * 2.2 * (1 - q), from.y + s.d.y * 2.2 * (1 - q));
      n.person.walkAmount = q < 1 ? 0.5 : 0;
    };
    go(0);
    h.pos.set(n.pos.x - s.d.x * 1.05, 0, n.pos.y - s.d.y * 1.05);
    squeak(n, game);
    // somebody small has come first
    const by = (x: number, y: number, z: number) => (): THREE.Vector3 => new THREE.Vector3(h.pos.x - s.d.x * z + s.e.x * x, s.y + y, h.pos.z - s.d.y * z + s.e.y * x);
    yield* s.cine.shot(1.7, { p: by(0.3, 0.26, 0.95), l: by(0, 0.17, 0), fov: 40, roll: 0.05 }, { p: by(0.14, 0.24, 0.8), l: by(0, 0.18, 0), fov: 34, roll: 0.01 }, (q) => go(q * 0.62));
    squeak(n, game, 0.8);
    // up along the lead
    yield* s.cine.shot(1.3, { p: by(-0.5, 0.5, 0.9), l: by(0, 0.25, 0), fov: 44, roll: -0.03 }, { p: by(-0.42, 1.0, 0.75), l: by(0, 1.12, -0.95), fov: 44, roll: 0 }, (q) => go(0.62 + q * 0.38));
    go(1);
    game.say(n, '물지는 않아요', 1.4, 'loud');
    yield* see(s, 1.2, [[0.3, 1.3, 1.35], [0, 1.38, 0], 40], [[0.18, 1.36, 1.2], [0, 1.4, 0], 35]);
  },
  hero: (s) => tall(s, { h: 0.3, look: 1.02 }),
  duel: {
    gap: 0.96, last: '얘 밥 줄 시간인데', finish: ['wall', 'strap'],
    hold: (_, q) => shove(q, 1.0, 0.14),
    meet: (s) => squeak(s.n, s.game),
    gold: (s) => {
      // it has changed sides
      const k = kits.get(s.n);
      if (k) k.ham.obj.visible = false;
      const h = s.put(makeProp('hamster'));
      h.scale.setScalar(0.98);
      h.position.set(0.2, 0.36, 0.0);
      h.rotation.y = 0.25;
      s.hero.chest.add(h);
      squeak(s.n, s.game, 1.4);
    },
  },
  praise: ['햄스터 이름이 뭐예요', '목줄은 했네', '귀여우니까 봐준다'],
  tug: (n, game, q) => sound(n, game, 'hamTug', (s) => s.tone(1700 + q * 1100, 0.06, 'triangle', 0.13, 2300 + q * 1100)),
};
