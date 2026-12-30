import { light } from '../Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { GameApi } from '../zone';
import { cast } from './def';
import { clamp01, ease, hand, lose, loud, mutter, near, pan, spot } from './kit';

declare module '../../entities/Props' {
  interface PropNames {
    bigphone: 1;
    pack: 1;
    trolley: 1;
    wallet: 1;
    keys: 1;
    icecup: 1;
    cuptray: 1;
  }
}
// a phone the size of a book: it has to be seen from the other end of the bus
defineProp('bigphone', (k, at) => {
  k.add(softBox(0.19, 0.36, 0.03, 0.4, 14), '#20242c', at(0, 0, 0));
  k.add(softBox(0.165, 0.32, 0.01, 0.4, 14), '#8fd0ff', at(0, 0, 0.014));
  k.add(softBox(0.11, 0.03, 0.01, 0.5, 8), '#ffffff', at(0, 0.09, 0.02));
  k.add(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), '#e0453f', at(0, -0.1, 0.02, 1, 1, 1, Math.PI / 2));
});
// the bag of somebody who carries everything they own: tumbler, dolls, a rolled umbrella
defineProp('pack', (k, at) => {
  k.add(softBox(0.62, 0.74, 0.46, 0.45, 20), '#3d5a80', at(0, 0, 0));
  k.add(softBox(0.5, 0.34, 0.16, 0.5, 16), '#2f4766', at(0, -0.16, -0.26));
  k.add(softBox(0.52, 0.1, 0.4, 0.5, 14), '#2f4766', at(0, 0.38, 0));
  k.add(new THREE.CylinderGeometry(0.07, 0.065, 0.34, 14), '#e9c46a', at(0.36, -0.1, -0.02));
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), '#2b2f36', at(0.36, 0.1, -0.02));
  k.add(new THREE.SphereGeometry(0.1, 14, 11), '#ffffff', at(-0.2, -0.02, -0.4));
  k.add(new THREE.SphereGeometry(0.035, 8, 7), '#ffffff', at(-0.26, 0.08, -0.4));
  k.add(new THREE.SphereGeometry(0.035, 8, 7), '#ffffff', at(-0.14, 0.08, -0.4));
  k.add(new THREE.SphereGeometry(0.016, 8, 6), '#20242c', at(-0.23, -0.01, -0.49));
  k.add(new THREE.SphereGeometry(0.016, 8, 6), '#20242c', at(-0.17, -0.01, -0.49));
  k.add(new THREE.SphereGeometry(0.08, 12, 10), '#f28482', at(0.06, -0.3, -0.38));
  k.add(new THREE.CylinderGeometry(0.03, 0.02, 0.6, 10), '#c4373a', at(-0.37, 0.02, 0.04, 1, 1, 1, 0.1));
});
defineProp('trolley', (k, at) => {
  k.add(softBox(0.44, 0.62, 0.26, 0.35, 18), '#e76f51', at(0, 0.4, 0));
  for (const x of [-0.12, 0, 0.12]) k.add(softBox(0.03, 0.56, 0.02, 0.5, 8), '#c65a3f', at(x, 0.4, 0.13));
  for (const x of [-0.16, 0.16]) for (const z of [-0.08, 0.08]) k.add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), '#20242c', at(x, 0.04, z, 1, 1, 1, 0, 0, Math.PI / 2));
  for (const x of [-0.13, 0.13]) k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), '#b9c0c7', at(x, 0.9, 0));
  k.add(softBox(0.3, 0.05, 0.05, 0.6, 10), '#2b2f36', at(0, 1.12, 0));
});
defineProp('wallet', (k, at) => {
  k.add(softBox(0.2, 0.13, 0.05, 0.4, 12), '#7a4a2c', at(0, 0, 0));
  k.add(softBox(0.14, 0.06, 0.012, 0.4, 8), '#8fd0a0', at(0.01, 0.06, 0));
});
defineProp('keys', (k, at) => {
  k.add(new THREE.TorusGeometry(0.05, 0.01, 8, 16), '#b9c0c7', at(0, 0.05, 0));
  for (const r of [-0.4, 0, 0.45]) k.add(softBox(0.035, 0.14, 0.012, 0.4, 8), r ? '#d9b44a' : '#b9c0c7', at(r * 0.12, -0.05, 0, 1, 1, 1, 0, 0, r));
});

/** Iced americano, the big one. */
function cup(k: Parameters<Parameters<typeof defineProp>[1]>[0], at: Parameters<Parameters<typeof defineProp>[1]>[1], x: number, y: number, z: number, s = 1): void {
  k.add(new THREE.CylinderGeometry(0.078 * s, 0.056 * s, 0.2 * s, 16), '#6f4329', at(x, y, z));
  k.add(new THREE.CylinderGeometry(0.081 * s, 0.076 * s, 0.05 * s, 16), '#d9b08c', at(x, y + 0.085 * s, z));
  for (const [q, w] of [[0.03, 0.4], [-0.035, 1.1], [0.005, 2.1]] as const) k.add(softBox(0.05 * s, 0.05 * s, 0.05 * s, 0.4, 6), '#f4fbff', at(x + q * s, y + 0.112 * s, z + (w - 1.1) * 0.03 * s, 1, 1, 1, w, w, 0));
  k.add(new THREE.SphereGeometry(0.082 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e6f2f7', at(x, y + 0.118 * s, z, 1, 0.55, 1));
  k.add(new THREE.CylinderGeometry(0.011 * s, 0.011 * s, 0.2 * s, 8), '#2f8f5b', at(x + 0.02 * s, y + 0.2 * s, z, 1, 1, 1, 0, 0, -0.16));
}
defineProp('icecup', (k, at) => cup(k, at, 0, 0, 0));
defineProp('cuptray', (k, at) => {
  k.add(softBox(0.36, 0.07, 0.36, 0.3, 12), '#c9a26b', at(0, 0, 0));
  for (const x of [-0.085, 0.085]) for (const z of [-0.085, 0.085]) cup(k, at, x, 0.1, z, 0.86);
});

const things = new WeakMap<Npc, THREE.Object3D>();
const behind = (n: Npc, dx: number, dz: number): boolean => Math.sin(n.yaw) * dx + Math.cos(n.yaw) * dz > 0.35;

/** Backs into the player: bend, and out with it. */
const HIP = 0.62;

/** Who is at the bus stop, on the bus and in the way of the train. */
export const BUS_CAST = cast({
  cutin: {
    name: '새치기',
    page: '줄 앞에 등 돌리고 선다. 뒤로 밀 때가 기회',
    style: 'shove',
    look: { outfit: 'hoodie', top: '#e2574c', hairStyle: 'cap', hat: '#2b2f36', phone: false },
    lines: ['저 여기 있었는데요', '아까부터 서 있었어요', '금방 타고 갈게요'],
    arm: { hp: 2 },
    dress(n) {
      const p = makeProp('bigphone');
      p.position.set(0, -0.06, 0.05);
      p.rotation.x = -0.5;
      n.person.handR.add(p);
      n.person.own = (q, _t, wind, strike) => {
        // looks anywhere but behind
        const h = n.data.hip ?? 0;
        if (h <= 0) {
          q.to('uaR', 0.85, -0.75, 0, -0.1);
          q.to('faR', 0.85, -1.35, 0, 0);
          q.to('head', 0.7, 0.18, Math.sin(_t * 1.3) * 0.25, 0);
          return;
        }
        const k = ease(clamp01(wind)) * (1 - strike);
        q.add('chest', 0.75 * k + 0.5 * strike, 0, 0);
        q.to('uaL', k, 0.6, 0, 0.5);
        q.to('uaR', k, 0.6, 0, -0.5);
      };
    },
    moves: (n, game) => [
      {
        id: 'hip', wind: HIP, strike: 0.24, recover: 1, cool: [0.9, 1.7], near: 0.3, far: 1.25, answer: 1.7, still: true,
        start: () => {
          n.data.hip = 1;
          n.data.yaw0 = n.yaw;
        },
        ready: (m, _q, dt) => {
          // turns their back on whoever is behind them
          const a = Math.atan2(m.pos.x - game.player.pos.x, m.pos.y - game.player.pos.y);
          let d = a - m.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          m.yaw += d * (1 - Math.exp(-dt * 12));
          m.f!.dx = -Math.sin(m.yaw);
          m.f!.dz = -Math.cos(m.yaw);
        },
        act: (m, q, dt, first) => {
          if (first) game.audio.whoosh();
          game.fight.dashOn(m, q < 0.6 ? 3.4 : 0.4, dt);
          if (game.fight.tryHit(m, 1.05, 8, 7.5)) {
            game.audio.bump();
            game.fx.pop('엉덩이', game.headPos(m), 'hit', 0.9);
          }
        },
        end: () => {
          n.data.hip = 0;
        },
      },
    ],
    tick(n, game, dt) {
      if (n.f!.state !== 'wind' && n.f!.state !== 'strike') n.data.hip = 0;
      mutter(n, game, dt, ['아 여기 줄이에요?', '저 아까 왔어요', '버스 언제 오지'], 3);
    },
  },
  group: {
    name: '일행 다섯 명',
    page: '한 명 뒤에 다섯 명이 더 온다. 한 줄로 서면 볼링',
    style: 'shove',
    lines: ['어 여기야 여기', '우리 일행이에요', '같이 왔어요'],
    arm: { hp: 2, speedK: 1.05 },
  },
  jam: {
    name: '앞문 정체단',
    page: '안쪽이 비었는데 앞문에서 안 움직인다. 달려가면서 차면 밀린다',
    style: 'shove',
    look: { outfit: 'padding', width: 1.18, top: '#2c3f6b' },
    lines: ['저 다음에 내려요', '안쪽은 답답해서요', '밀지 마세요'],
    arm: { armor: true, hp: 4, speedK: 0.8 },
    dress(n) {
      n.person.own = (q, _t, w) => {
        if (w > 0) return;
        // arms folded, feet planted
        hand(q, 'L', 0.9, -0.1, 0.86, 0.2);
        hand(q, 'R', 0.9, 0.12, 0.92, 0.22);
      };
    },
  },
  loud: {
    name: '스피커폰 통화',
    page: '버스 전체가 통화 내용을 안다. 소리 지를 땐 뛰거나 매달린다',
    style: 'noise',
    look: { outfit: 'coat', top: '#c08a3e', phone: false },
    lines: ['여보세요? 안 들려?', '나 지금 버스야', '잠깐만 누가 쳐다봐'],
    arm: { hp: 5, ring: 2.6 },
    dress(n) {
      const p = makeProp('bigphone');
      p.position.set(0, -0.05, 0.06);
      p.rotation.set(-1.2, 0, 0);
      n.person.handR.add(p);
      things.set(n, p);
      n.person.own = (q, t, w, s) => {
        // flat in front of the mouth, like a slice of pizza
        hand(q, 'R', 1, -0.02, 1.13 + Math.sin(t * 7) * 0.015, 0.3);
        q.to('uaL', 0.6, -0.4 + Math.sin(t * 3.1) * 0.25, 0, 0.35);
        q.to('faL', 0.6, -1.1 + Math.sin(t * 3.1 + 1) * 0.4, 0, 0);
        if (w > 0) q.add('chest', -0.25 * w + 0.5 * s, 0, 0);
      };
    },
    moves: (n, game) => [
      {
        id: 'shout', ask: 'jump', wind: 0.7, strike: 0.3, recover: 1.2, cool: [2, 3], near: 0.6, far: 4.6, answer: 1.9,
        start: () => void game.say(n, '여보세요', 0.9, 'loud'),
        act: (m, _q, _dt, first) => {
          if (!first) return;
          game.fight.shock(m, 6.4, 5.2, 9 * m.f!.dmgK * game.fight.dmgK, '#ffd34a');
          game.audio.synth('shout', (s) => {
            const k = loud(game, m);
            s.tone(300, 0.34, 'sawtooth', 0.1 * k, 190);
            s.tone(452, 0.3, 'square', 0.035 * k, 300);
            s.noise(0.22, 900, 1.2, 0.12 * k);
          }, pan(game, m));
          game.feel.addTrauma(0.12);
        },
      },
    ],
    tick(n, game, dt) {
      mutter(n, game, dt, ['어 나 지금 버스', '아니 그게 아니라', '걔가 뭐라 그랬는데', '들려? 들리냐고', '어제 그 집 별로였어'], 2.4, 12);
    },
    onKo(n, game) {
      const p = things.get(n) ?? null;
      const at = spot(n, 0, 0.3, 0.5);
      lose(n, game, p, { up: 4.5, away: 1.6, sound: () => game.audio.clack() });
      game.later(1500, () => game.sayAt(() => at, '여보세요? 여보세요?', 1.8, 'loud'));
    },
  },
  turtle: {
    name: '백팩 거북이',
    page: '돌 때마다 가방이 한 바퀴 돈다. 뒤에서 차면 가방이 막는다',
    style: 'swing',
    look: { outfit: 'hoodie', top: '#6c7a89', hairStyle: 'short', backpack: undefined },
    lines: ['어 죄송해요', '뒤에 누구 있어요?', '잠시만 돌게요'],
    arm: { hp: 6, ring: 2.3 },
    dress(n) {
      const p = makeProp('pack');
      p.position.set(0, 0.02, -0.38);
      n.person.chest.add(p);
      things.set(n, p);
      n.person.own = (q, _t, w) => {
        if (w > 0) return;
        hand(q, 'L', 0.9, 0.17, 0.95, 0.17);
        hand(q, 'R', 0.9, -0.17, 0.95, 0.17);
      };
    },
    moves: (_, game) => [
      {
        id: 'round', area: { shape: 'round', r: 1.75 }, wind: 0.72, strike: 0.46, recover: 1.05, cool: [1.3, 2.4], near: 0.3, far: 1.7, answer: 1.9, still: true,
        ready: (m, q, dt) => {
          game.fight.aimAt(m, dt, 7);
          m.yaw -= Math.sin(q * Math.PI) * dt * 1.2;
        },
        act: (m, q, dt, first) => {
          if (first) {
            game.audio.throwWhoosh(1.1);
            m.data.turn0 = m.yaw;
          }
          m.yaw = m.data.turn0 + ease(q) * Math.PI * 2;
          void dt;
          if (q > 0.15 && game.fight.tryHit(m, 1.62, 13, 8.5, { round: true })) {
            game.audio.bagDrop(1.1);
            game.fx.pop('가방', game.headPos(m), 'hit', 0.9);
          }
        },
        end: (m) => {
          m.yaw = m.data.turn0;
        },
      },
    ],
    react(b, n, game) {
      // the bag is behind them: it takes what comes from there
      if (!light(b.kind) || !behind(n, b.dx, b.dz) || n.f!.state === 'recover' || n.f!.state === 'stagger') return null;
      game.audio.bagDrop(0.7);
      game.hint('pack', '앞에서 {hit}', { dur: 2.4 });
      return 'block';
    },
    onKo(n, game) {
      lose(n, game, things.get(n) ?? null, { up: 5, away: 2.6, rest: 0.34, sound: () => game.audio.bagDrop(1) });
    },
  },
  iced: {
    name: '커피 들고 타기',
    page: '버스가 설 때마다 쏟는다. 날아온 컵은 되돌려 줄 수 있다',
    style: 'throw',
    look: { outfit: 'coat', top: '#4f7a6a', bottom: '#2d3440', phone: false },
    lines: ['뚜껑 닫혀 있어요', '이거 버리기 아까운데', '조심히 들고 있을게요'],
    arm: { hp: 4, ring: 3.4 },
    busy: true,
    dress(n) {
      const c = makeProp('icecup');
      c.scale.setScalar(1.5);
      c.position.set(0, 0.0, 0.05);
      n.person.handR.add(c);
      const tray = makeProp('cuptray');
      tray.position.set(0.06, -0.02, 0.12);
      n.person.handL.add(tray);
      things.set(n, tray);
      n.person.own = (q, t, w) => {
        // the tray in front of the belly, level whatever the road does
        hand(q, 'L', 0.95, 0.1, 0.8 + Math.sin(t * 2.6) * 0.015, 0.3);
        if (w <= 0) {
          hand(q, 'R', 0.95, -0.2, 0.98, 0.26);
          q.to('head', 0.6, 0.25, 0, 0);
        }
      };
    },
    moves: (_, game) => [
      {
        id: 'splash', wind: 0.66, strike: 0.34, recover: 1.0, cool: [1.6, 2.6], near: 1.2, far: 6, pose: 'throw' as const,
        act: (m, _q, _dt, first) => {
          if (first) spill(m, game, 0);
        },
      },
    ],
    tick(n, game, dt) {
      if ((n.data.wet ?? 0) > 0) {
        n.data.wet -= dt;
        game.fight.screen.fog(clamp01(n.data.wet * 1.4) * 0.8, '92,55,32');
      }
      mutter(n, game, dt, ['아 뜨거', '이게 다 우리 팀 거예요', '흔들리네'], 3.4, 8);
    },
    onKo(n, game) {
      lose(n, game, things.get(n) ?? null, { up: 5.2, away: 2.4, rest: 0.06, sound: () => game.audio.debris() });
    },
  },
  exit: {
    name: '문 앞에 서서 안 내리기',
    page: '뒷문 앞에 캐리어를 세워 두고 안 비킨다. 캐리어는 뛰어넘는다',
    style: 'charge',
    look: { outfit: 'coat', top: '#5a4a78', width: 1.12 },
    lines: ['저도 내려요', '좀 있다 내릴게요', '캐리어 조심하세요'],
    arm: { hp: 7, ring: 3 },
    dress(n) {
      const p = makeProp('trolley');
      // on the floor beside them, not in the air
      p.position.set(-0.32, 0, 0.22);
      n.person.root.add(p);
      things.set(n, p);
      n.person.own = (q, _t, w) => {
        if (w > 0) return;
        hand(q, 'R', 0.95, -0.32, 0.92, 0.24);
        q.to('uaL', 0.7, 0.05, 0, 0.16);
      };
    },
    moves: (n, game) => [
      {
        id: 'roll', wind: 0.75, strike: 0.85, recover: 1.1, cool: [1.6, 2.8], near: 1.2, far: 6.5, answer: 2.1, running: true,
        start: () => {
          n.person.attack = 'charge';
        },
        act: (m, _q, dt, first) => {
          if (first) game.audio.slide();
          const on = game.fight.dashOn(m, 6.6, dt);
          if (game.fight.tryHit(m, 1.02, 14, 8, { high: 0.55 })) {
            game.audio.clang(0.8);
            game.fx.pop('캐리어', game.headPos(m), 'hit', 0.95);
            return true;
          }
          if (!on) {
            game.audio.wallThud(0.9);
            game.fight.stun(m, 1.3);
          }
        },
      },
    ],
    onKo(n, game) {
      lose(n, game, things.get(n) ?? null, { up: 3.4, away: 3.4, rest: 0.05, sound: () => game.audio.clang(0.6) });
    },
  },
  getoff: {
    name: '내려요 내려요',
    page: '문 닫힐 때 맨 뒤에서 뛰어나온다. 달려오면 옆으로',
    style: 'charge',
    look: { outfit: 'suit', top: '#3f4a5c', tie: '#d6a23a' },
    lines: ['내려요 내려요', '잠시만요 저 내려요', '문 좀 열어 주세요'],
    arm: { hp: 4 },
  },
  stair: {
    name: '계단 스몸비',
    page: '폰만 보고 올라온다. 부딪히면 이쪽이 밀린다',
    style: 'shove',
    lines: [],
    arm: { hp: 1, sight: 0 },
    dress(n) {
      const p = makeProp('bigphone');
      p.scale.setScalar(0.72);
      p.position.set(0, -0.05, 0.05);
      p.rotation.x = -0.75;
      n.person.handR.add(p);
      n.person.headDown = 0.42;
      n.person.own = (q) => {
        hand(q, 'R', 1, -0.06, 0.98, 0.3);
        hand(q, 'L', 0.8, 0.08, 0.92, 0.28);
      };
    },
  },
  cardless: {
    name: '개찰구 카드 찾기',
    page: '개찰구를 막고 가방을 뒤진다. 나오는 건 다 던진다',
    style: 'throw',
    look: { outfit: 'coat', top: '#3f7d6e', bag: '#8a5a2c' },
    lines: ['잠깐만요 분명히 여기', '어 카드가 어디 갔지', '이건 도서관 카드고'],
    arm: { hp: 5, ring: 4.4 },
    busy: true,
    dress(n) {
      n.person.own = (q, t, w) => {
        if (w > 0) return;
        const r = Math.sin(t * 9) * 0.05;
        hand(q, 'L', 0.95, 0.16, 0.78, 0.2);
        hand(q, 'R', 0.95, 0.06 + r, 0.8 + Math.cos(t * 7) * 0.05, 0.24);
        q.to('head', 0.9, 0.55, Math.sin(t * 2) * 0.12, 0);
      };
    },
    moves: (_, game) => {
      const kinds = ['wallet', 'keys', 'umbrella', 'cup', 'socks'] as const;
      return [
        {
          id: 'rummage', wind: 0.7, strike: 0.95, recover: 0.9, cool: [1.3, 2.4], near: 1.6, far: 9, pose: 'throw' as const,
          act: (m, q) => {
            const k = Math.floor(q * 3);
            const f = m.f!;
            if (f.shots <= k + 1 && f.shots < 4) {
              const kind = kinds[Math.floor(game.rng() * kinds.length)];
              game.fight.throwAt(m, kind, { dmg: 7, spread: [0, 0.12, -0.12][k], scale: kind === 'umbrella' ? 1.1 : 2 });
              f.shots = k + 2;
            }
          },
        },
      ];
    },
    tick(n, game, dt) {
      mutter(n, game, dt, ['어디 갔지', '이건 회사 카드고', '방금까지 있었는데', '잠시만요 잠시만'], 2.6, 10);
    },
  },
  early: {
    name: '내리기도 전에 타기',
    page: '문이 열리면 내리는 사람보다 먼저 들어간다',
    style: 'charge',
    look: { outfit: 'padding', top: '#7a2f3a' },
    lines: ['빨리빨리', '자리 자리', '들어가요 들어가'],
    arm: { hp: 4, speedK: 1.1 },
  },
});

/** One cup, and what is in it, at the player's face. */
export function spill(n: Npc, game: GameApi, spread: number): void {
  game.fight.aimAt(n);
  game.fight.fire(n, {
    mesh: makeProp('icecup'), dmg: 7, scale: 1.7, spread,
    // a brown tail behind it
    fly: (s) => game.fight.motes.puff(s.pos.x, s.pos.y, s.pos.z, { size: 0.12, life: 0.35, color: '#7a4a2c' }),
    onHit: () => {
      n.data.wet = 1.5;
      game.audio.synth('spill', (s) => {
        s.noise(0.34, 1500, 0.8, 0.34);
        for (let i = 0; i < 4; i += 1) s.tone(1900 + i * 330, 0.05, 'triangle', 0.06, 1500 + i * 200, 0.04 + i * 0.05);
      });
      game.fx.pop('촤악', game.headPos(null), 'hit', 1);
    },
  });
}

/** For the zone: how near somebody is, without the kit. */
export const nearTo = (game: GameApi, n: Npc): number => near(game, n);
