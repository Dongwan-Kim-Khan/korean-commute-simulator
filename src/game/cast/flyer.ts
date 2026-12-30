import { light } from '../Fight';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import * as THREE from 'three';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, mutter, pan, sign, spot } from './kit';

/** 전단지. 회원님 is what they call everybody. Hands are full of paper, and soon the player's eyes are too. */
declare module '../../entities/Props' {
  interface PropNames {
    flyerStack: 1;
    sheet: 1;
  }
}
const COLORS = ['#ffe14a', '#ff7f9d', '#7fe0ff', '#fffdf5'];
defineProp('flyerStack', (k, at) => {
  for (let i = 0; i < 16; i += 1) k.add(new THREE.BoxGeometry(0.3, 0.02, 0.4), COLORS[i % 4], at(Math.sin(i * 5) * 0.012, i * 0.021, Math.cos(i * 3) * 0.012, 1, 1, 1, 0, Math.sin(i * 9) * 0.07, 0));
});
defineProp('sheet', (k, at) => {
  k.add(new THREE.BoxGeometry(0.21, 0.3, 0.006), '#ffe14a', at(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.17, 0.07, 0.01), '#d0303a', at(0, 0.09, 0));
  for (const y of [0, -0.04, -0.08]) k.add(new THREE.BoxGeometry(0.15, 0.014, 0.01), '#3a2b33', at(0, y, 0));
});
const PAPERS: [string, string, string][] = [
  ['#ffe14a', '헬스\n3+3개월', '오늘까지만\n(어제도 오늘까지)'],
  ['#ff9db4', '필라테스\n1+1', '상담만 받아도\n집에 안 보내 드림'],
  ['#9fe8ff', '영어회화\n30일 완성', '작년에도\n30일 완성'],
];
function paper(game: GameApi): void {
  const [c, a, b] = PAPERS[Math.floor(game.rng() * PAPERS.length)];
  game.fight.screen.sheet(c, a, b, 1.7);
}
function burst(n: Npc, game: GameApi, count: number): void {
  const at = spot(n, 0.1, 1.1, 0.35);
  for (let i = 0; i < count; i += 1) game.fight.motes.icon('paper', at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 4.5, vy: 1.5 + game.rng() * 2.6, vz: (game.rng() - 0.5) * 4.5, g: 2.6, drag: 0.8, life: 1.8, size: 0.26, spin: (game.rng() - 0.5) * 9, color: COLORS[i % 4] });
  game.audio.papers(1, pan(game, n));
}

export const flyer: VillainDef = {
  name: '전단지',
  page: '누구한테나 회원님이라고 한다. 안 받으면 받을 때까지 따라온다. 한 번 차면 종이가 다 터지고, 날아오는 건 차서 돌려준다',
  style: 'throw',
  busy: true,
  lines: ['회원님 잠깐만요', '받아만 주세요', '오늘까지만이에요'],
  arm: { hp: 4, ring: 2.8 },
  look: {
    outfit: 'casual', top: '#18b7a2', bottom: '#23262f', hairStyle: 'short', hair: '#2c2320', shoes: '#ffe14a', height: 1.02, width: 1.1, headband: '#ffe14a', bare: 'half',
    wear: (t) => {
      const strap = shape('flyerStripe', () => softBox(0.06, 0.34, 0.03, 0.5, 10));
      for (const s of [1, -1]) t.put('chest', strap, '#ffe14a', s * 0.12, 0.86, t.front(0.212));
    },
  },
  dress: (n) => {
    const stack = makeProp('flyerStack');
    stack.position.set(0.12, 0.0, 0.36);
    n.person.chest.add(stack);
    const one = makeProp('sheet');
    one.scale.setScalar(1.35);
    one.position.set(0, 0.04, 0.05);
    n.person.handR.add(one);
    const h = n.person.look.height;
    const back = sign('회원님\n환영', 0.3, 0.24, { bg: '#ffe14a', ink: '#23262f' });
    back.position.set(0, 0.2 * h, -0.235);
    back.rotation.y = Math.PI;
    n.person.chest.add(back);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      hand(p, 'L', k, 0.2, 0.66, 0.36, [1, -0.8, 0]);
      if (f.state === 'wind') {
        hand(p, 'R', k, -0.34, 1.1 + 0.2 * u, 0.02 - 0.1 * u, [-1, 0, 0]);
        p.add('chest', 0, -0.4 * u, 0);
      } else if (f.state === 'strike') {
        hand(p, 'R', 1, -0.08, 1.08, 0.46);
        p.add('chest', 0.12, 0.35 * s, 0);
      } else hand(p, 'R', k, -0.16, 1.04 + Math.sin(t * 6) * 0.04, 0.4);
    };
  },
  react: (b, n, game) => {
    burst(n, game, light(b.kind) ? 5 : 10);
    return null;
  },
  tick: (n, game, dt) => mutter(n, game, dt, ['회원님', '전단지 받아 가세요', '상담만 받고 가세요', '운동하셔야죠'], 3.2, 11),
  moves: (n, game) => [
    {
      id: 'push', wind: 0.55, strike: 0.3, recover: 0.75, cool: [1.4, 2.2], near: 0, far: 1.9, answer: 2.2,
      act: (_, q, dt) => {
        if (q < 0.8 && game.fight.dist(n) > 0.9) game.fight.dashOn(n, 3.4, dt);
        if (!game.fight.tryHit(n, 1.25, 7, 3.5)) return;
        paper(game);
        game.fx.pop('착', game.headPos(null), 'snap', 1);
      },
    },
    {
      id: 'fan', ask: 'back', wind: 0.65, strike: 0.5, recover: 0.75, cool: [1.8, 2.8], near: 1.6, far: 7,
      act: (_, q) => {
        const f = n.f!;
        const k = Math.floor(q * 3);
        if (k < f.shots - 1 || f.shots > 3) return;
        f.shots += 1;
        game.fight.aimAt(n);
        game.fight.fire(n, { prop: 'sheet', scale: 1.7, dmg: 5, speed: 7.2, fall: 2.4, spread: (k - 1) * 0.15, spin: [2, 13, 0], from: spot(n, -0.1, 1.25, 0.4), onHit: () => paper(game) });
      },
    },
  ],
  onKo: (n, game) => burst(n, game, 24),
};
