import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { Loose } from '../Loose';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, dash, part, pick, poses, prowl, puffs, rounds, see, shove, sound, tall, waves, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, lose, spot, TAU } from './kit';

/**
 * 헤드스핀의 브루노. A box, a beat, and the whole floor of the car.
 *  mill   on his back, both legs round like the hand of a clock: over them, once every two beats
 *  head   on his head, down the car, until there is a wall
 *  kick   up from the floor with a foot: can be answered
 *  bass   his hand on the floor: it comes in waves
 * The box can be kicked: no music, no dance.
 */
declare module '../../entities/Props' {
  interface PropNames {
    boombox: 1; canPhones: 1;
  }
}
const ORANGE = '#ff7a1f';
defineProp('boombox', (k, at0) => {
  k.add(softBox(0.66, 0.34, 0.2, 0.18, 18), '#30333f', at0(0, 0, 0));
  k.add(softBox(0.6, 0.05, 0.21, 0.4, 12), '#c9d0dc', at0(0, 0.13, 0));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), '#c9d0dc', at0(s * 0.2, -0.03, 0.1, 1, 1, 1, Math.PI / 2, 0, 0));
    k.add(new THREE.CylinderGeometry(0.102, 0.07, 0.03, 24), '#15161c', at0(s * 0.2, -0.03, 0.105, 1, 1, 1, Math.PI / 2, 0, 0));
    k.add(new THREE.SphereGeometry(0.04, 14, 10), ORANGE, at0(s * 0.2, -0.03, 0.105, 1, 1, 0.6), 0, 0, null, 0.2);
    k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), '#c9d0dc', at0(s * 0.26, 0.22, 0));
  }
  k.add(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 10), '#23252e', at0(0, 0.3, 0, 1, 1, 1, 0, 0, Math.PI / 2));
  k.add(softBox(0.13, 0.1, 0.02, 0.3, 10), '#8fe3ff', at0(0, -0.02, 0.1), 0, 0, null, 0.35);
  for (let i = 0; i < 5; i += 1) k.add(softBox(0.022, 0.018, 0.02, 0.4, 6), i === 1 ? '#e2433a' : '#fffdf5', at0(-0.05 + i * 0.026, -0.115, 0.1));
  k.add(new THREE.CylinderGeometry(0.005, 0.005, 0.5, 6), '#c9d0dc', at0(0.24, 0.42, -0.05, 1, 1, 1, 0, 0, -0.4));
});
defineProp('canPhones', (k, at0) => {
  k.add(new THREE.TorusGeometry(0.29, 0.026, 10, 28, Math.PI), '#23252e', at0(0, 0.04, 0));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 20), ORANGE, at0(s * 0.29, 0.0, 0, 1, 1, 1, 0, 0, Math.PI / 2));
    k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.075, 18), '#23252e', at0(s * 0.292, 0.0, 0, 1, 1, 1, 0, 0, Math.PI / 2));
  }
});
const BEAT = 0.5;

interface Kit {
  phones: THREE.Object3D;
  box: Loose | null;
  mesh: THREE.Object3D;
  /** Is there music? Seconds until there is again. */
  mute: number;
  /** In which third of the fight it was last kicked. */
  kicked: number;
  beat: number;
}
const kits = new WeakMap<Npc, Kit>();
/** 0 right on the beat .. 1 just before the next one. */
const phase = (game: GameApi): number => (game.time / BEAT) % 1;

function plays(n: Npc, game: GameApi, k: Kit): void {
  const b = Math.floor(game.time / BEAT);
  k.mesh.scale.setScalar(k.mute > 0 ? 1 : 1 + 0.09 * Math.exp(-phase(game) * 7));
  if (b === k.beat) return;
  k.beat = b;
  if (k.mute > 0) return;
  const i = b % 8;
  sound(n, game, 'boombox', (s, v) => {
    const g = v * 0.75;
    if (i % 2 === 0 || i === 5) s.tone(128, 0.17, 'sine', 0.42 * g, 44);
    if (i % 4 === 2) {
      s.noise(0.11, 1900, 0.8, 0.32 * g);
      s.knock([330, 520], 0.2 * g, 0.05);
    }
    for (const t of [0, 0.25]) s.noise(0.03, 7600, 1.4, 0.09 * g, 'highpass', t);
    const f = [55, 55, 65.4, 55, 73.4, 65.4, 55, 49][i];
    s.tone(f * 2, 0.22, 'sawtooth', 0.07 * g, f * 2, 0.02);
  }, 26);
  if (k.box && i % 2 === 0) game.fight.motes.icon(i % 4 ? 'note' : 'notes', k.box.x + (game.rng() - 0.5) * 0.4, 0.55, k.box.z, { vy: 0.7, vx: (game.rng() - 0.5) * 0.5, life: 1.1, size: 0.18, color: ['#ffd23f', '#ff8a5a', '#8fe3ff'][b % 3] });
}
/** The box is on the floor, by the benches. */
function setDown(n: Npc, game: GameApi): void {
  const k = kits.get(n)!;
  if (k.box) return;
  const mid = (n.room.minZ + n.room.maxZ) / 2;
  const side = n.pos.y > mid ? -1 : 1;
  k.box = game.fight.things.put(k.mesh, n.room, n.pos.x + Math.sin(n.yaw) * 1.35, mid + side * 0.78, {
    rx: 0.33, rz: 0.14, h: 0.36, speed: 7, way: 'slide', noise: 'plastic', dmg: 2,
    onKick: () => {
      const f = n.f;
      if (!f || f.state === 'ko' || k.mute > 0 || k.kicked === part(n) || game.cine.on) return;
      k.kicked = part(n);
      k.mute = 7;
      sound(n, game, 'scratch', (s) => {
        s.sweep(0.13, 2600, 500, 5, 0.6);
        s.sweep(0.16, 500, 2200, 5, 0.5, 0.12);
        s.sweep(0.34, 1700, 90, 4, 0.6, 0.27);
      }, 40);
      game.fx.pop('뚝', new THREE.Vector3(k.box!.x, 0.8, k.box!.z), 'snap', 1.3);
      // there is nothing to dance to
      game.fight.stun(n, 3.4, false);
      game.say(n, pick(game, ['내 음악', '박자 어디 갔어']), 1.6, 'loud');
      n.person.sweatAmount = 0.8;
      game.addRage(12);
    },
  }, n.yaw + Math.PI * 0.5 * side * 0);
  k.mesh.rotation.y = side > 0 ? Math.PI : 0;
  k.box.yaw = k.mesh.rotation.y;
}

export const bruno: VillainDef = {
  name: STARS.spin.name,
  page: '객실 바닥이 무대다. 다리가 시곗바늘처럼 돌아오면 뛰고, 머리로 돌면서 오면 비킨다. 붐박스를 차서 음악을 끄면 그대로 굳는다',
  style: 'boss',
  busy: true,
  lines: ['발 조심하세요, 공연 중', '음악 큐'],
  arm: { hp: 40, guard: true, ring: 3, sight: 14, soft: 0.5 },
  look: {
    skin: '#c98d62', outfit: 'hoodie', top: '#fffaf0', sleeves: '#fffaf0', bottom: '#2f5fd0', hairStyle: 'beanie', hat: ORANGE, hair: '#1d1a1f', shoes: '#fffdf5', gloves: '#c98d62', bare: 'half', height: 1.02, width: 1.06,
    wear: (t) => {
      // a big number, wide trousers, and a band round one arm
      t.put('chest', shape('brPrint', () => softBox(0.2, 0.18, 0.02, 0.3, 12)), ORANGE, 0, 0.86, t.front(0.222));
      t.put('chest', shape('brPrint2', () => softBox(0.05, 0.12, 0.02, 0.3, 8)), '#fffaf0', 0, 0.86, t.front(0.232));
      for (const s of ['L', 'R'] as const) {
        t.put(`th${s}`, shape('brThigh', () => new THREE.CylinderGeometry(0.115, 0.125, 0.2, 16)), '#2f5fd0', 0, 0.37, 0);
        t.put(`sh${s}`, shape('brShin', () => new THREE.CylinderGeometry(0.118, 0.135, 0.17, 16)), '#2f5fd0', 0, 0.17, 0);
        t.put(`sh${s}`, shape('brHem', () => new THREE.CylinderGeometry(0.137, 0.137, 0.022, 16)), '#fffaf0', 0, 0.092, 0);
      }
      t.put('faR', shape('brBand', () => new THREE.CylinderGeometry(0.056, 0.056, 0.05, 14)), ORANGE, 0, 0.66, 0);
      t.put('hip', shape('brChain', () => new THREE.TorusGeometry(0.1, 0.01, 6, 18, Math.PI)), '#e9edf5', 0.12, 0.6, t.front(0.18), { r: [0, 0, Math.PI] });
    },
  },
  dress: (n, game) => {
    const phones = makeProp('canPhones');
    phones.position.set(0, 0.02, 0);
    n.person.head.add(phones);
    kits.set(n, { phones, box: null, mesh: makeProp('boombox'), mute: 0, kicked: 0, beat: -1 });
    poses(n, (p, _, k) => {
      // a step to one side, a step to the other, arms across and out again
      const w = Math.sin((game.time / BEAT) * Math.PI);
      const o = Math.abs(w);
      p.to('chest', k, 0.12, w * 0.4, w * 0.08);
      p.to('head', k, 0.05 + 0.12 * (1 - o), -w * 0.3, 0);
      foot(p, 'L', k, 0.14, 0.07 + Math.max(0, w) * 0.12, Math.max(0, w) * 0.28);
      foot(p, 'R', k, -0.14, 0.07 + Math.max(0, -w) * 0.12, Math.max(0, -w) * 0.28);
      hand(p, 'L', k, 0.42 - 0.44 * (1 - o), 1.0, 0.24 + 0.1 * (1 - o), [1, -0.3, 0]);
      hand(p, 'R', k, -0.42 + 0.44 * (1 - o), 0.96, 0.24 + 0.1 * (1 - o), [-1, -0.3, 0]);
    }, {
      mill: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        // flat on the shoulders, both legs together like one hand of a clock
        for (const [l, e] of [['L', 1], ['R', -1]] as const) {
          p.to(`th${l}`, q, -0.12, 0, e * 0.16);
          p.to(`sh${l}`, q, 0.05, 0, 0);
          p.to(`ft${l}`, q, 0.5, 0, 0);
          hand(p, l, q, e * 0.46, 0.92, -0.08, [e, 0, -1]);
        }
        p.to('head', q, 0.5, 0, 0);
      },
      head: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        p.to('thL', q, -1.05, 0, 0.35);
        p.to('shL', q, 1.2, 0, 0);
        p.to('thR', q, 0.75, 0, -0.35);
        p.to('shR', q, 0.9, 0, 0);
        hand(p, 'L', q, 0.36, 1.18, 0.2, [1, 0.4, 0]);
        hand(p, 'R', q, -0.36, 1.18, 0.2, [-1, 0.4, 0]);
        p.to('head', q, 0.1, 0, 0);
      },
      kick: (p, _, u, s) => {
        if (s === 0) {
          // down on his hands
          p.to('chest', 1, 0.9 * u, 0.3 * u, 0);
          hand(p, 'L', u, 0.25, 0.42, 0.36);
          hand(p, 'R', u, -0.25, 0.42, 0.36);
          foot(p, 'R', u, -0.12, 0.2, -0.4);
          return;
        }
        p.to('chest', 1, -0.6, 0.35, 0);
        foot(p, 'R', 1, -0.03, 0.72, 0.46);
        foot(p, 'L', 1, 0.12, 0.08, -0.12);
        hand(p, 'L', 1, 0.46, 0.8, -0.2, [1, 0, -1]);
        hand(p, 'R', 1, -0.4, 0.62, -0.32, [-1, 0, -1]);
      },
      bass: (p, _, u, s) => {
        const up = s === 0 ? u : 0.5 + 0.5 * Math.cos(((n.f?.t ?? 0) / (BEAT * 2)) * TAU);
        hand(p, 'R', 1, -0.14, 0.3 + up * 1.0, 0.4);
        hand(p, 'L', 1, 0.3, 0.72, 0.1);
        p.to('chest', 1, 0.95 * (1 - up) - 0.2 * up, 0, 0);
        foot(p, 'L', 1, 0.2, 0.08, 0.26);
        foot(p, 'R', 1, -0.16, 0.1, -0.28);
      },
    }, (p, t) => {
      p.to('chest', 1, 0.2, Math.sin(t * 2.4) * 0.5, Math.sin(t * 2.4) * 0.16);
      p.to('head', 1, 0.2, 0, Math.sin(t * 2.4 + 1) * 0.3);
      hand(p, 'L', 1, 0.36, 0.7, 0.12);
      hand(p, 'R', 1, -0.36, 0.7, 0.12);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    if (f.state === 'ko') return;
    if (f.awake) {
      game.boss(STARS.spin.name, Math.max(0.012, f.hp / f.max));
      setDown(n, game);
    }
    if (k.box) {
      plays(n, game, k);
      if (k.mute > 0) {
        k.mute -= dt;
        if (f.state === 'near') n.person.sweatAmount = 0;
        if (k.mute <= 0) game.audio.clack();
      }
    }
    // ---- on his back, on his head
    const back = at(n, 'mill') ? (f.state === 'wind' ? ease(clamp01(n.person.windup * 1.5 - 0.5)) : 1) : 0;
    const head = at(n, 'head') ? (f.state === 'wind' ? ease(clamp01(n.person.windup * 1.5 - 0.5)) : 1) : n.data.show ? 1 : 0;
    const e = 1 - Math.exp(-dt * 16);
    n.data.back = (n.data.back ?? 0) + (back - (n.data.back ?? 0)) * e;
    n.data.head = (n.data.head ?? 0) + (head - (n.data.head ?? 0)) * (n.data.show ? 1 : e);
    const [b, h] = [n.data.back, n.data.head];
    const tall0 = n.person.look.height ?? 1;
    if (b > 0.01 || h > 0.01) {
      n.person.turn.set((-Math.PI / 2) * b, 0, Math.PI * h);
      n.person.raise = tall0 * (-0.46 * b + 0.2 * h);
      n.data.was = 1;
    } else if (n.data.was) {
      n.person.turn.set(0, 0, 0);
      n.person.raise = 0;
      n.data.was = 0;
    }
    if (h > 0.5) {
      n.yaw += dt * (n.data.show ? 15 : 24);
      n.data.wind = (n.data.wind ?? 0) - dt;
      if (n.data.wind < 0) {
        n.data.wind = 0.11;
        game.fx.landDust(spot(n, 0, 0.05 - n.lift, 0), 2, 1.8);
        if (!n.data.show) sound(n, game, 'spinWhirr', (s, v) => s.noise(0.12, 900 + game.rng() * 300, 2, 0.16 * v));
      }
    }
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['mill', 1.9, 0, 2.6], ['kick', 1.8, 0, 2.5], ['head', 1.7, 2.2, 14], ['bass', p > 1 ? 1.5 : 0.8, 1, 9]])) return true;
    prowl(n, game, dt, d, 1.7, 3.6, 2.5);
    return true;
  },
  moves: (n, game) => [
    {
      // sweeps at 0.5, 1.5, 2.5 …: every other beat
      id: 'mill', ask: 'jump', area: { shape: 'round', r: 1.75 }, wind: 0.9, strike: 4.4, recover: 1.0, cool: [0.8, 1.6], near: 0, far: 2.6,
      start: () => game.say(n, pick(game, ['바닥부터 갑니다', '원 투']), 1.1, 'loud'),
      now: () => {
        const q = (n.f!.t + 0.5) % 1;
        return q > 0.72 ? 'jump' : null;
      },
      due: (_, t) => rounds(n, game, t, part(n) === 1 ? 3 : 4),
      act: (_, __, dt, first) => {
        const f = n.f!;
        const c = part(n) === 1 ? 3 : 4;
        if (first) {
          n.data.a0 = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
          n.data.sw = 0;
        }
        // the legs point at the player exactly when it counts
        const to = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
        const da = Math.atan2(Math.sin(to - n.data.a0), Math.cos(to - n.data.a0));
        n.data.a0 += da * Math.min(1, dt * 5);
        n.yaw = n.data.a0 + (f.t - 0.5) * TAU;
        if (game.rng() < 0.6) game.fx.landDust(spot(n, 0, 0.05, 0.9), 2, 2.2);
        if ((f.t + 0.5) % 1 > 0.8 && !(n.data.wh > f.t)) {
          n.data.wh = f.t + 0.5;
          game.audio.throwWhoosh(0.9);
        }
        const i = Math.floor(f.t + 0.5);
        if (i > n.data.sw && i <= c) {
          n.data.sw = i;
          f.landed = false;
        }
        const near = Math.abs(f.t - 0.5 - Math.round(f.t - 0.5));
        if (near < 0.07 && !f.landed && n.data.sw > 0 && game.fight.tryHit(n, 1.75, 9, 3.5, { round: true, high: 0.24, under: true })) game.fx.pop('탁', game.headPos(null), 'hit', 1.1);
        return f.t > c - 0.5 + 0.16;
      },
      end: () => {
        n.data.wh = 0;
      },
      next: () => (part(n) === 3 && game.rng() < 0.45 ? 'kick' : null),
    },
    dash(n, game, {
      id: 'head', v: 6.2, dmg: 14, word: '뱅글', w: 0.6, wind: 1.05, strike: 2.6, stun: 2.6,
      start: () => {
        game.say(n, pick(game, ['헤드스핀', '비니 새 거다']), 1.2, 'loud');
        puffs(game, spot(n, 0, 0.1, 0), 6, ['#ffffff', '#ffd9b0'], { v: 1.2 });
      },
      wall: ['세상이 돈다', '어디가 위예요', '비니 탄다'],
    }),
    blow(n, game, { id: 'kick', dmg: 12, reach: 2.1, step: 3.2, word: '빡', wind: 0.7, swing: () => game.audio.throwWhoosh(1.1) }),
    waves(n, game, {
      id: 'bass', dmg: 8, count: () => (part(n) === 1 ? 2 : 3), every: BEAT * 2, colors: [ORANGE, '#ffd23f', '#ff5aa0'], speed: 5.6, wind: 0.95,
      start: () => game.say(n, '베이스 들어간다', 1.2, 'loud'),
      each: () => {
        sound(n, game, 'bassDrop', (s, v) => {
          s.tone(92, 0.55, 'sine', 0.75 * v, 34);
          s.noise(0.08, 300, 1, 0.5 * v, 'lowpass');
        }, 28);
        puffs(game, spot(n, -0.1, 0.05, 0.4), 6, ['#ffffff', ORANGE], { up: 1.6, size: 0.06 });
      },
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    if (!k) return;
    k.mute = 99;
    k.mesh.scale.setScalar(1);
    lose(n, game, k.phones, { up: 5, away: 1, rest: 0.1, stay: 20 });
    // the cleanest place of the whole line
    for (let i = 0; i < 7; i += 1) game.later(500 + i * 170, () => game.fight.motes.icon('shine', n.pos.x + (game.rng() - 0.5) * 1.6, 0.15, n.pos.y + (game.rng() - 0.5) * 1.2, { life: 0.7, size: 0.26, vy: 0.2, spin: 2, color: '#ffffff' }));
  },
};

export const brunoShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    setDown(n, game);
    const b = kits.get(n)!.box!;
    const mid = (n.room.minZ + n.room.maxZ) / 2;
    const e = Math.sign(mid - b.z) || 1;
    const v = (x: number, y: number, z: number) => new THREE.Vector3(b.x + x, y + s.y, b.z + e * z);
    // it starts with the box
    yield* cine.shot(1.5, { p: v(0.35, 0.3, 1.15), l: v(0, 0.2, 0), fov: 44, roll: 0.06 }, { p: v(0.12, 0.26, 0.95), l: v(0, 0.2, 0), fov: 36, roll: 0.01 });
    // a hat on the floor. It turns. There is somebody in it
    n.data.show = 1;
    const { yaw } = n;
    const near = (x: number, y: number, z: number) => (): THREE.Vector3 => new THREE.Vector3(n.pos.x - s.d.x * z + s.e.x * x, s.y + y, n.pos.y - s.d.y * z + s.e.y * x);
    yield* cine.shot(1.7, { p: near(0.45, 0.2, 1.0), l: near(0, 0.2, 0), fov: 46, roll: -0.05 }, { p: near(0.75, 0.42, 1.75), l: near(0, 0.72, 0), fov: 52, roll: 0 });
    n.data.show = 0;
    n.data.head = 0;
    n.yaw = yaw;
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    game.audio.jump();
    game.fx.landDust(spot(n, 0, 0.05, 0), 12, 2.6);
    game.feel.addTrauma(0.25);
    s.him((p) => {
      // and stands there as if nothing had been
      p.to('chest', 1, -0.14, 0.1, 0);
      p.to('head', 1, -0.05, 0, 0.16);
      hand(p, 'L', 1, -0.1, 0.96, 0.28, [1, -0.4, 0]);
      hand(p, 'R', 1, 0.1, 0.9, 0.3, [-1, -0.4, 0]);
      foot(p, 'L', 1, 0.22, 0.07, 0.1);
      foot(p, 'R', 1, -0.22, 0.07, -0.04);
    });
    yield* see(s, 0.9, [[0.4, 0.9, 1.7], [0, 1.2, 0], 42], [[0.26, 1.0, 1.5], [0, 1.26, 0], 36]);
  },
  hero: (s) => tall(s, { h: 0.36, look: 1.1 }),
  duel: {
    // he has his own on wheels
    hush: true,
    gap: 0.94, last: '여기만 닦고요', finish: ['flurry', 'vault'],
    hold: (_, q) => shove(q, 1.04, 0.2),
    won: (s) => puffs(s.game, spot(s.n, 0, 1, 0.4), 14, ['#ffd23f', ORANGE, '#8fe3ff'], { v: 2.2, up: 2.2, size: 0.06 }),
    gold: (s) => {
      const c = s.put(makeProp('canPhones'));
      c.position.set(0, 0.02, 0);
      s.hero.head.add(c);
    },
  },
  praise: ['바닥 반짝거려요', '음악은 좋았는데', '박수 쳐야 되나'],
  tug: (n, game, q) => sound(n, game, 'spinTug', (s) => {
    s.tone(110 + q * 120, 0.09, 'square', 0.12, 70);
    s.noise(0.03, 6500, 1.2, 0.12, 'highpass');
  }),
};

