import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, part, pick, poses, prowl, puffs, see, shove, sound, stand, tall, volley, waves, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, foot, grip, hand, loseGrip, sign, spot, WARM, type Grip } from './kit';

/**
 * 넌센스 퀴즈의 에드워드. Nobody gets past him who does not know what a king is called that has fallen over.
 *  quiz   one half of the aisle is right, the other one is not: there are five seconds
 *  cane   the pointer on the palm of his hand: can be answered
 *  hook   question marks through the air
 *  buzz   땡, along the floor
 */
declare module '../../entities/Props' {
  interface PropNames {
    teachStick: 1; hookMark: 1; deskBell: 1;
  }
}
const YELLOW = '#e6ff2a';
const RED = '#e2433a';
defineProp('teachStick', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.012, 0.02, 0.9, 10), '#8a5a34', at0(0, 0, 0.35, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.03, 12, 9), RED, at0(0, 0, 0.82));
  k.add(new THREE.CylinderGeometry(0.025, 0.025, 0.13, 10), '#23252e', at0(0, 0, -0.04, 1, 1, 1, Math.PI / 2, 0, 0));
});
defineProp('hookMark', (k, at0) => {
  // a question mark one can hold
  k.add(new THREE.TorusGeometry(0.09, 0.034, 10, 20, Math.PI * 1.25), YELLOW, at0(0, 0.1, 0, 1, 1, 1, 0, 0, -Math.PI * 0.25), 0, 0, null, 0.25);
  k.add(new THREE.CapsuleGeometry(0.034, 0.06, 4, 10), YELLOW, at0(0, -0.025, 0), 0, 0, null, 0.25);
  k.add(new THREE.SphereGeometry(0.042, 12, 9), RED, at0(0, -0.14, 0), 0, 0, null, 0.25);
});
defineProp('deskBell', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.085, 0.09, 0.025, 18), '#23252e', at0(0, -0.03, 0));
  k.add(new THREE.SphereGeometry(0.075, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#ffd23f', at0(0, -0.015, 0), 0, 0, null, 0.15);
  k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), '#e9edf5', at0(0, 0.07, 0));
});

/** The question, the answer, and what somebody says who has thought about it. */
const QUIZ: readonly (readonly [string, string, string])[] = [
  ['왕이 넘어지면?', '킹콩', '전하 쿵'],
  ['제일 뜨거운 과일은?', '천도복숭아', '군고구마'],
  ['딸기가 회사 잘리면?', '딸기시럽', '딸기백수'],
  ['오리가 얼면?', '언덕', '꽥꽁'],
  ['소가 웃으면?', '우하하', '음메하하'],
  ['자가용의 반대말은?', '커용', '남가용'],
  ['아몬드가 죽으면?', '다이아몬드', '볶음 아몬드'],
  ['제일 지루한 중학교는?', '로딩중', '졸음중'],
  ['전화기로 지은 건물은?', '콜로세움', '콜센터'],
  ['신데렐라가 잠을 못 자면?', '모짜렐라', '신데뜬눈'],
  ['제일 억울한 도형은?', '원통', '삼각김밥'],
  ['왕이 궁에 가기 싫으면?', '궁시렁궁시렁', '연차 씀'],
  ['맥주가 남긴 유언은?', '유언비어', '원샷'],
  ['반성문을 영어로?', '글로벌', '쏘리레터'],
  ['몸무게가 제일 나갈 때?', '철들 때', '야근할 때'],
];
let asked = Math.floor(Math.random() * QUIZ.length);

interface Kit {
  stick: Grip;
  /** What is up while a question is open. */
  card: THREE.Object3D | null;
  halves: { floor: THREE.Mesh; word: THREE.Object3D; z: number; right: boolean }[];
}
const kits = new WeakMap<Npc, Kit>();
const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const half = (color: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false });
WARM.push(() => new THREE.Mesh(PLANE.clone().scale(0.01, 0.01, 0.01), half('#ffffff')));

function clear(k: Kit): void {
  k.card?.removeFromParent();
  k.card = null;
  for (const h of k.halves) {
    h.floor.removeFromParent();
    h.word.removeFromParent();
  }
  k.halves.length = 0;
}
/** Which half somebody stands on. */
const side = (n: Npc, z: number): number => (z > (n.room.minZ + n.room.maxZ) / 2 ? 1 : 0);
/** 5 seconds of it at first, then less. */
const time = (n: Npc): number => [5.0, 4.3, 3.6][part(n) - 1];

function ask(n: Npc, game: GameApi): void {
  const k = kits.get(n)!;
  clear(k);
  asked = (asked + 1 + Math.floor(game.rng() * 4)) % QUIZ.length;
  n.data.q = asked;
  const [q, yes, no] = QUIZ[asked];
  const mid = (n.room.minZ + n.room.maxZ) / 2;
  const dir = n.f!.dx >= 0 ? 1 : -1;
  const sec = time(n) + 1.6;
  // near enough to be read, but never behind him
  const away = Math.max(0.6, Math.abs(game.player.pos.x - n.pos.x) - 2.25);
  n.data.away = away;
  const card = stand(n, game, sign(q, 1.5, 0.3, { bg: '#1d2433', ink: YELLOW, edge: YELLOW }), n.pos.x + dir * away, 1.98, n.pos.y, sec);
  card.rotation.y = Math.atan2(dir, 0);
  k.card = card;
  const swap = game.rng() < 0.5 ? 1 : 0;
  for (let i = 0; i < 2; i += 1) {
    const right = i === swap;
    const col = i ? '#3f8fff' : '#ff9a2a';
    const z = mid + (i ? 0.52 : -0.52);
    const floor = stand(n, game, new THREE.Mesh(PLANE, half(col)), n.pos.x + dir * 4.4, 0.02, z, sec);
    floor.scale.set(7.4, 1, 1.0);
    const word = stand(n, game, sign(right ? yes : no, 0.86, 0.3, { bg: col, ink: '#fffdf5', edge: '#fffdf5' }), n.pos.x + dir * away, 1.5, z, sec);
    word.rotation.y = Math.atan2(dir, 0);
    k.halves.push({ floor, word, z: i, right });
  }
}

export const edward: VillainDef = {
  name: STARS.quiz.name,
  page: '문제를 내고 길을 막는다. 바닥이 두 색으로 나뉘면 정답 쪽에 선다. 맞히면 충격을 받아서 한참 빈틈이 생긴다. 물음표는 차서 돌려준다',
  style: 'boss',
  busy: true,
  lines: ['문제 나갑니다', '이거 모르면 못 지나가요'],
  arm: { hp: 38, guard: true, ring: 3.2, sight: 14, soft: 0.46 },
  look: {
    skin: '#f2cda6', outfit: 'casual', top: YELLOW, sleeves: YELLOW, bottom: '#3a3f55', hairStyle: 'perm', hair: '#8f8a86', shoes: '#fffdf5', glasses: true, tie: RED, height: 1.06, width: 1.04,
    wear: (t) => {
      // a wind jacket nobody can say they had not seen
      for (const y of [0.74, 0.9]) t.put('chest', shape(`edBand${y}`, () => new THREE.TorusGeometry(0.209, 0.014, 8, 26)), '#dfe5ee', 0, y, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.86, 1], glow: 0.25 });
      t.put('chest', shape('edZip', () => new THREE.BoxGeometry(0.016, 0.4, 0.01)), '#3a3f55', 0, 0.82, t.front(0.215));
      for (const s of ['L', 'R'] as const) t.put(`fa${s}`, shape('edCuff', () => new THREE.CylinderGeometry(0.066, 0.066, 0.03, 14)), '#dfe5ee', 0, 0.66, 0, { glow: 0.25 });
      // one on his back, so that nobody has to ask
      t.put('chest', shape('edHook', () => new THREE.TorusGeometry(0.07, 0.022, 8, 18, Math.PI * 1.25)), RED, 0, 0.93, t.front(-0.205), { r: [0, Math.PI, -Math.PI * 0.25] });
      t.put('chest', shape('edHook2', () => softBox(0.044, 0.08, 0.03, 0.5, 8)), RED, 0, 0.83, t.front(-0.21));
      t.put('chest', shape('edHook3', () => new THREE.SphereGeometry(0.028, 10, 8)), RED, 0, 0.75, t.front(-0.21));
    },
  },
  dress: (n) => {
    const stick = grip(n, 'R', makeProp('teachStick'), 0);
    kits.set(n, { stick, card: null, halves: [] });
    poses(n, (p, t, k) => {
      // the stick on the palm: tap, tap
      const w = Math.max(0, Math.sin(t * 5));
      hand(p, 'L', k, 0.04, 0.84, 0.36);
      hand(p, 'R', k, -0.2, 0.92 + w * 0.09, 0.3);
      p.to('head', k, 0.05, Math.sin(t * 0.9) * 0.2, Math.sin(t * 0.7) * 0.1);
    }, {
      quiz: (p, t, u, s) => {
        const q = s > 0 ? 1 : u;
        hand(p, 'R', 1, -0.14, 0.95 + 0.48 * q, 0.22);
        hand(p, 'L', 1, 0.36, 0.86, 0.12, [1, 0, -0.4]);
        p.to('head', 1, 0, Math.sin(t * 3) * 0.2, 0.1);
        p.to('chest', 1, -0.08, 0, Math.sin(t * 3) * 0.06);
      },
      cane: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.12 * u, 0.5 * u, 0);
          hand(p, 'R', 1, -0.3, 1.0 + 0.4 * u, -0.05, [-1, 0.2, -0.5]);
        } else {
          p.to('chest', 1, 0.45, -0.4, 0);
          hand(p, 'R', 1, 0.06, 0.86, 0.46);
          foot(p, 'L', 1, 0.12, 0.08, 0.3);
        }
        hand(p, 'L', 1, 0.34, 0.9, 0.1);
      },
      hook: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 15) * 0.2 : -u * 0.2;
        hand(p, 'L', 1, 0.2, 1.26 + w, 0.24 + w);
        hand(p, 'R', 1, -0.34, 0.9, 0.2);
        p.to('chest', 1, 0.05 + w * 0.5, -0.25, 0);
      },
      buzz: (p, _, u, s) => {
        // both arms: no
        const q = s > 0 ? 1 : u;
        hand(p, 'L', 1, 0.3 - 0.44 * q, 1.12, 0.36, [1, -0.5, 0]);
        hand(p, 'R', 1, -0.3 + 0.44 * q, 1.12, 0.32, [-1, -0.5, 0]);
        p.to('chest', 1, -0.1, 0, 0);
      },
    }, (p, t) => {
      // how could they know
      p.to('chest', 1, 0.35, 0, Math.sin(t * 2) * 0.1);
      p.to('head', 1, 0.2, Math.sin(t * 5) * 0.25, 0);
      hand(p, 'L', 1, 0.2, 1.34, 0.12, [1, 0.2, 0]);
      hand(p, 'R', 1, -0.2, 1.34, 0.12, [-1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    if (f.state !== 'strike' && k.halves.length > 0 && !at(n, 'quiz') && !n.data.shown) clear(k);
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.quiz.name, Math.max(0.012, f.hp / f.max));
    if (at(n, 'quiz')) aimGrip(k.stick, dt, 0, 1, 0.1, 18);
    else if (at(n, 'cane')) aimGrip(k.stick, dt, 0, f.state === 'wind' ? 1 : 0.05, f.state === 'wind' ? -0.2 : 1, 26);
    else aimGrip(k.stick, dt, 0.8, 0.15, 0.6, 12);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    n.data.wait = (n.data.wait ?? 1.5) - dt;
    if (choose(n, game, d, [['quiz', n.data.wait < 0 ? 3.2 : 0, 0, 11], ['cane', 2, 0, 2.6], ['hook', 1.5, 2.4, 10], ['buzz', 1.2, 0, 7]])) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.1);
    return true;
  },
  moves: (n, game) => [
    {
      id: 'quiz', ask: 'side', area: null, silent: true, wind: 0.7, strike: 7, recover: 0.7, cool: [0.6, 1.2], near: 0, far: 11, still: true,
      start: () => {
        const f = n.f!;
        // square to the aisle, in the middle of it
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        n.data.wait = 9;
        game.say(n, pick(game, ['문제', '자 여기서 문제', '맞히면 보내 줍니다']), 1.1, 'loud');
        sound(n, game, 'quizIn', (s, v) => [523, 659, 784].forEach((q, i) => s.tone(q, 0.14, 'square', 0.09 * v, undefined, i * 0.09)), 30);
      },
      ready: (_, __, dt) => {
        n.pos.y += ((n.room.minZ + n.room.maxZ) / 2 - n.pos.y) * (1 - Math.exp(-dt * 8));
      },
      act: (_, __, dt, first) => {
        const k = kits.get(n)!;
        const f = n.f!;
        if (first) {
          ask(n, game);
          n.data.tick = 0;
        }
        const T = time(n);
        const here = side(n, game.player.pos.y);
        const left = T - f.t;
        // the half one stands on lights up; the last seconds are counted
        for (const h of k.halves) {
          const on = h.z === here;
          const m = h.floor.material as THREE.MeshBasicMaterial;
          m.opacity += ((on ? 0.62 : 0.26) + (left < 1.5 && on ? Math.sin(f.t * 22) * 0.12 : 0) - m.opacity) * Math.min(1, dt * 14);
          h.word.position.y = 1.5 + (on ? 0.05 : 0);
          const z = on ? 1.16 : 1;
          h.word.scale.setScalar(h.word.scale.x + (z - h.word.scale.x) * Math.min(1, dt * 12));
        }
        n.data.tick -= dt;
        if (n.data.tick < 0) {
          n.data.tick = left < 1.6 ? 0.22 : 0.5;
          sound(n, game, 'clock', (s, v) => s.knock([left < 1.6 ? 1500 : 1100, 2300], 0.28 * v, 0.03), 30);
        }
        if (left > 0) return undefined;
        const mine = k.halves.find((h) => h.z === here)!;
        const [, yes] = QUIZ[n.data.q];
        if (k.card) {
          k.card.removeFromParent();
          k.card = stand(n, game, sign(`정답 ${yes}`, 1.5, 0.3, { bg: '#1d2433', ink: '#ffffff', edge: YELLOW }), n.pos.x + f.dx * n.data.away, 1.98, n.pos.y, 1.5);
          k.card.rotation.y = Math.atan2(f.dx, 0);
        }
        for (const h of k.halves) if (!h.right) h.word.removeFromParent();
        n.data.shown = 1;
        game.later(1400, () => {
          n.data.shown = 0;
          clear(k);
        });
        if (mine.right) {
          sound(n, game, 'dingdong', (s) => [988, 1319, 1568, 2093].forEach((q, i) => s.tone(q, 0.42, 'triangle', 0.16, undefined, i * 0.11)), 60);
          game.fx.pop('딩동댕', game.headPos(null), 'good', 1.3);
          puffs(game, new THREE.Vector3(game.player.pos.x + f.dx * -1.2, 1.9, game.player.pos.y), 22, [YELLOW, '#ff9a2a', '#3f8fff', '#ff5aa0'], { v: 1.6, up: 1, g: 3, size: 0.06, life: 1.1 });
          game.addRage(14);
          game.fight.stun(n, 3.8);
          game.say(n, pick(game, ['어떻게 알았지', '찍었죠', '이거 어려운 건데']), 1.7, 'loud');
          return true;
        }
        sound(n, game, 'wrong', (s) => {
          s.tone(148, 0.55, 'sawtooth', 0.22, 140);
          s.tone(156, 0.55, 'square', 0.1, 150);
        }, 60);
        game.fx.pop('땡', game.headPos(null), 'hit', 1.5);
        game.fx.burst(new THREE.Vector3(game.player.pos.x, 0.3, game.player.pos.y), 1.1, 0.06);
        game.feel.addTrauma(0.45);
        f.landed = true;
        game.hurt(15 * f.dmgK * game.fight.dmgK, f.dx, f.dz, 6, n);
        game.say(n, `정답은 ${yes}`, 1.6, 'loud');
        return true;
      },
    },
    blow(n, game, { id: 'cane', dmg: 11, reach: 2.3, step: 2.8, word: '딱', wind: 0.7, next: () => (part(n) === 3 && game.rng() < 0.5 ? 'buzz' : null) }),
    volley(n, game, {
      id: 'hook', count: () => 1 + part(n), every: 0.46, wind: 0.72,
      start: () => game.say(n, pick(game, ['왜 그럴까요', '힌트 드릴까요']), 1.2, 'loud'),
      shot: () => ({ prop: 'hookMark', scale: 1.5, dmg: 7, speed: 8.6, spin: [0, 9, 3], from: spot(n, 0.2, 1.3, 0.3) }),
    }),
    waves(n, game, {
      id: 'buzz', dmg: 8, count: () => (part(n) === 1 ? 1 : 2), every: 0.85, colors: [RED, '#ff9a2a'], speed: 5.4, wind: 0.85, far: 7,
      each: () => {
        sound(n, game, 'buzzer', (s, v) => {
          s.tone(150, 0.4, 'sawtooth', 0.24 * v, 142);
          s.tone(158, 0.4, 'square', 0.1 * v, 150);
        }, 30);
        game.fx.pop('땡', spot(n, 0, 1.75, 0.2), 'snap', 1.2);
      },
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    n.data.shown = 0;
    clear(k);
    loseGrip(n, game, k.stick, { up: 4, away: 2, stay: 14 });
    for (let i = 0; i < 6; i += 1) {
      const m = makeProp('hookMark');
      m.position.copy(spot(n, (game.rng() - 0.5) * 0.4, 1.2, 0));
      game.scene.add(m);
      game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, 3 + game.rng() * 3, (game.rng() - 0.5) * 3], stay: 9, rest: 0.06 });
    }
  },
};

export const edwardShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    // a card in front of somebody's face
    const stick = kits.get(n)?.stick.obj;
    if (stick) stick.visible = false;
    const [q, yes] = QUIZ[0];
    const card = s.put(sign(q, 0.62, 0.26, { bg: '#fffdf5', ink: '#1d2433', edge: YELLOW }));
    const put = (): void => {
      card.position.copy(spot(n, 0, 1.42, 0.52));
      card.rotation.y = n.yaw;
    };
    put();
    s.him((p) => {
      hand(p, 'L', 1, 0.2, 1.32, 0.38, [1, -0.6, 0]);
      hand(p, 'R', 1, -0.2, 1.32, 0.38, [-1, -0.6, 0]);
    });
    sound(n, game, 'quizIn', (e) => [523, 659, 784].forEach((f, i) => e.tone(f, 0.14, 'square', 0.09, undefined, i * 0.09)), 60);
    yield* see(s, 1.5, [[0.1, 1.42, 1.35], [0, 1.42, 0.5], 40], [[0.04, 1.42, 1.2], [0, 1.42, 0.5], 34], undefined, [0.06, 0.02]);
    // he looks round it, very pleased
    s.him((p, t) => {
      hand(p, 'L', 1, 0.36, 1.1, 0.34, [1, -0.6, 0]);
      hand(p, 'R', 1, 0.02, 1.1, 0.4, [-1, -0.6, 0]);
      p.to('head', 1, 0, 0, -0.3 + Math.sin(t * 2) * 0.04);
    });
    card.position.copy(spot(n, 0.24, 1.06, 0.5));
    card.scale.setScalar(0.8);
    game.say(n, '정답 아시는 분', 1.1, 'loud');
    yield* see(s, 1.25, [[-0.42, 1.36, 1.25], [0, 1.36, 0], 38], [[-0.3, 1.38, 1.15], [0, 1.38, 0], 33]);
    card.removeFromParent();
    const a = s.put(sign(yes, 0.62, 0.26, { bg: YELLOW, ink: '#1d2433', edge: '#1d2433' }));
    a.position.copy(spot(n, 0, 1.0, 0.55));
    a.rotation.y = n.yaw;
    s.him((p) => {
      hand(p, 'L', 1, 0.24, 0.96, 0.42);
      hand(p, 'R', 1, -0.24, 0.96, 0.42);
    });
    sound(n, game, 'badum', (e) => {
      e.knock([190, 280], 0.6, 0.08);
      e.knock([150, 220], 0.6, 0.08, 0.16);
      e.noise(0.5, 6200, 0.8, 0.25, 'highpass', 0.34);
    }, 60);
    yield* see(s, 1.1, [[0.2, 1.1, 1.5], [0, 1.16, 0.2], 42], [[0.12, 1.12, 1.4], [0, 1.18, 0.2], 38], undefined, [-0.04, 0]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    const stick = kits.get(s.n)?.stick.obj;
    if (stick) stick.visible = true;
    return tall(s, { h: 0.42, look: 1.1 });
  },
  duel: {
    gap: 0.94, last: '정답은 다음 역에서', finish: ['throw', 'flurry'],
    hold: (_, q) => shove(q, 1.0, 0.16),
    won: (s) => {
      sound(s.n, s.game, 'dingdong', (e) => [988, 1319, 1568].forEach((q, i) => e.tone(q, 0.4, 'triangle', 0.14, undefined, i * 0.1)), 60);
      puffs(s.game, spot(s.n, 0, 1.1, 0.4), 16, [YELLOW, '#ff9a2a', '#3f8fff'], { v: 2.2, up: 2, size: 0.05 });
    },
    gold: (s) => {
      // top of the class
      const c = s.put(sign('100점', 0.25, 0.13, { bg: RED, ink: '#fffdf5', edge: '#fffdf5' }));
      c.position.set(0, 0.165, 0.262);
      c.rotation.set(-0.42, 0, 0.1);
      s.hero.head.add(c);
    },
  },
  praise: ['아 그거였어', '나도 알았는데', '다음 문제는요'],
  tug: (n, game, q) => sound(n, game, 'quizTug', (s) => s.tone(420 + q * 700, 0.07, 'square', 0.09)),
};
