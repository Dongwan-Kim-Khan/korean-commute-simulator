import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, comes, dash, drift, part, pick, poses, prowl, puffs, see, shove, sound, tall, whirl, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, foot, grip, hand, lose, loseGrip, sign, spot, type Grip } from './kit';

/**
 * 택배 상자의 랜슬롯. A knight, as far as the cardboard goes.
 *  bash    the shield, 취급주의 side out: can be answered
 *  lance   a long umbrella and the whole length of the car
 *  open    the umbrella opens: everybody within its reach goes
 *  sled    from the second third on: down on the shield and along the floor
 */
declare module '../../entities/Props' {
  interface PropNames {
    boxHelm: 1; boxMail: 1; boxShield: 1; brollyLong: 1; brollyOpen: 1; boxBit: 1;
  }
}
const KRAFT = '#c79a63';
const DARK = '#a57a47';
const TAPE = '#e6cfa0';
defineProp('boxHelm', (k, at0) => {
  // four sides, a slit to look out of, and flaps nobody closed
  k.add(new THREE.BoxGeometry(0.56, 0.5, 0.035), KRAFT, at0(0, 0, -0.27));
  for (const s of [1, -1]) {
    k.add(new THREE.BoxGeometry(0.035, 0.5, 0.54), DARK, at0(s * 0.272, 0, 0));
    k.add(new THREE.BoxGeometry(0.2, 0.02, 0.5), KRAFT, at0(s * 0.35, 0.3, 0, 1, 1, 1, 0, 0, s * 0.62));
  }
  k.add(new THREE.BoxGeometry(0.56, 0.2, 0.035), KRAFT, at0(0, 0.15, 0.27));
  k.add(new THREE.BoxGeometry(0.56, 0.17, 0.035), KRAFT, at0(0, -0.165, 0.27));
  k.add(new THREE.BoxGeometry(0.07, 0.17, 0.04), TAPE, at0(0, -0.165, 0.27));
  k.add(new THREE.BoxGeometry(0.07, 0.2, 0.04), TAPE, at0(0, 0.15, 0.27));
  k.add(new THREE.BoxGeometry(0.5, 0.18, 0.02), KRAFT, at0(0, 0.34, -0.3, 1, 1, 1, -0.6, 0, 0));
  k.add(new THREE.BoxGeometry(0.08, 0.5, 0.05), TAPE, at0(0, 0, -0.272));
  // a plume made of delivery notes
  for (let i = 0; i < 5; i += 1) k.add(softBox(0.035, 0.24, 0.12, 0.4, 8), i % 2 ? '#e2433a' : '#fffdf5', at0(0, 0.42 - i * 0.012, 0.05 - i * 0.1, 1, 1, 1, -0.35 - i * 0.24, 0, 0));
});
defineProp('boxMail', (k, at0) => {
  k.add(new THREE.BoxGeometry(0.58, 0.44, 0.42), KRAFT, at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.584, 0.07, 0.424), TAPE, at0(0, 0.04, 0));
  k.add(new THREE.BoxGeometry(0.3, 0.13, 0.01), '#fffdf5', at0(0.08, -0.1, 0.214));
  for (let i = 0; i < 9; i += 1) k.add(new THREE.BoxGeometry(i % 3 ? 0.006 : 0.012, 0.06, 0.004), '#1c1a22', at0(0.0 + i * 0.018, -0.09, 0.221));
  // this side up
  for (const x of [-0.2, -0.13]) {
    k.add(new THREE.BoxGeometry(0.014, 0.08, 0.004), '#1c1a22', at0(x, -0.12, 0.214));
    k.add(new THREE.ConeGeometry(0.03, 0.04, 3), '#1c1a22', at0(x, -0.066, 0.214, 1, 1, 0.2));
  }
  for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.17, 0.1, 0.32), DARK, at0(s * 0.35, 0.2, 0, 1, 1, 1, 0, 0, s * -0.3));
});
defineProp('boxShield', (k, at0) => {
  k.add(new THREE.BoxGeometry(0.62, 0.84, 0.04), KRAFT, at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.64, 0.05, 0.05), TAPE, at0(0, 0.39, 0));
  k.add(new THREE.BoxGeometry(0.64, 0.05, 0.05), TAPE, at0(0, -0.39, 0));
  k.add(new THREE.BoxGeometry(0.012, 0.84, 0.044), DARK, at0(0.19, 0, 0));
  k.add(new THREE.BoxGeometry(0.012, 0.84, 0.044), DARK, at0(-0.19, 0, 0));
});
const BLUE = '#27407e';
const hook = (k: Parameters<Parameters<typeof defineProp>[1]>[0], at0: Parameters<Parameters<typeof defineProp>[1]>[1]): void => {
  k.add(new THREE.TorusGeometry(0.05, 0.017, 8, 16, Math.PI), '#7a4a2c', at0(0, -0.05, -0.02, 1, 1, 1, Math.PI, Math.PI / 2, 0));
};
defineProp('brollyLong', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.048, 0.02, 0.76, 12), BLUE, at0(0, 0, 0.62, 1, 1, 1, -Math.PI / 2, 0, 0));
  for (let i = 0; i < 5; i += 1) k.add(softBox(0.02, 0.05, 0.72, 0.4, 8), i % 2 ? '#35549f' : BLUE, at0(Math.sin(i * 1.257) * 0.036, Math.cos(i * 1.257) * 0.036, 0.6));
  k.add(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8), '#c9d0dc', at0(0, 0, 1.1, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), '#c9d0dc', at0(0, 0, 0.14, 1, 1, 1, Math.PI / 2, 0, 0));
  hook(k, at0);
});
defineProp('brollyOpen', (k, at0) => {
  // eight panes, every other one a little lighter
  for (let i = 0; i < 8; i += 1) k.add(new THREE.SphereGeometry(0.86, 4, 6, (i / 8) * Math.PI * 2, Math.PI / 4, 0, 1.02), i % 2 ? '#35549f' : BLUE, at0(0, 0, 0.28, 1, 0.62, 1, Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    k.add(new THREE.SphereGeometry(0.022, 7, 5), '#fffdf5', at0(Math.sin(a) * 0.735, Math.cos(a) * 0.735, 0.56));
  }
  k.add(new THREE.CylinderGeometry(0.01, 0.01, 0.94, 8), '#c9d0dc', at0(0, 0, 0.42, 1, 1, 1, Math.PI / 2, 0, 0));
  hook(k, at0);
});
defineProp('boxBit', (k, at0) => {
  k.add(new THREE.BoxGeometry(0.3, 0.22, 0.02), KRAFT, at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.3, 0.04, 0.026), TAPE, at0(0, 0.03, 0));
});

interface Kit {
  helm: THREE.Object3D;
  mail: THREE.Object3D;
  shield: THREE.Object3D;
  lance: Grip;
  closed: THREE.Object3D;
  open: THREE.Object3D;
  /** How much of it is gone: helmet, mail. */
  gone: number;
}
const kits = new WeakMap<Npc, Kit>();
const crumple = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'cardboard', (s, v) => {
  for (let i = 0; i < 5; i += 1) s.noise(0.05 + game.rng() * 0.05, 500 + game.rng() * 700, 1.2, 0.4 * v * k, 'bandpass', i * 0.035);
  s.knock([170, 260], 0.4 * v * k, 0.05);
}, 24);
const bits = (n: Npc, game: GameApi, c: number): void => {
  for (let i = 0; i < c; i += 1) {
    const m = makeProp('boxBit');
    m.position.copy(spot(n, (game.rng() - 0.5) * 0.4, 0.95, 0.2));
    game.scene.add(m);
    lose(n, game, m, { up: 2.5 + game.rng() * 3, away: 0.8 + game.rng() * 2, rest: 0.02, stay: 12, flat: [Math.PI / 2, 0] });
  }
};
/** It does not last for ever. */
function strip(n: Npc, game: GameApi): void {
  const k = kits.get(n);
  if (!k || k.gone > 1) return;
  k.gone += 1;
  crumple(n, game, 1.2);
  if (k.gone === 1) lose(n, game, k.helm, { up: 5, away: 1.4, rest: 0.25, stay: 20, sound: () => crumple(n, game, 0.7) });
  else {
    k.mail.visible = false;
    bits(n, game, 6);
  }
}

export const lancelot: VillainDef = {
  name: STARS.box.name,
  page: '택배 상자로 갑옷을 지어 입었다. 방패는 반격하고, 장우산을 겨누면 길에서 비킨다. 우산이 펴지면 떨어지고, 방패를 타고 미끄러져 오면 뛴다',
  style: 'boss',
  busy: true,
  lines: ['취급주의', '기사 앞이다'],
  arm: { hp: 42, guard: true, ring: 3.2, sight: 14, soft: 0.47 },
  look: {
    skin: '#f0c8a4', outfit: 'hoodie', top: '#6e7787', sleeves: '#8a93a4', bottom: '#4a5160', hairStyle: 'short', hair: '#2b2220', shoes: '#c79a63', gloves: '#9aa3b4', height: 1.08, width: 1.05,
    wear: (t) => {
      for (const b of ['faL', 'faR'] as const) {
        t.put(b, shape('lcBox', () => new THREE.BoxGeometry(0.17, 0.17, 0.17)), KRAFT, 0, 0.69, 0);
        t.put(b, shape('lcTape', () => new THREE.BoxGeometry(0.175, 0.03, 0.175)), TAPE, 0, 0.7, 0);
      }
      for (const b of ['shL', 'shR'] as const) {
        t.put(b, shape('lcShin', () => new THREE.BoxGeometry(0.17, 0.19, 0.19)), KRAFT, 0, 0.18, 0.005);
        t.put(b, shape('lcShinT', () => new THREE.BoxGeometry(0.175, 0.03, 0.195)), TAPE, 0, 0.2, 0.005);
      }
    },
  },
  dress: (n) => {
    const helm = makeProp('boxHelm');
    helm.position.set(0, 0.04, 0);
    helm.scale.setScalar(1.16);
    n.person.head.add(helm);
    const mail = makeProp('boxMail');
    mail.position.set(0, 0.2, 0);
    n.person.chest.add(mail);
    const shield = new THREE.Group();
    shield.add(makeProp('boxShield'));
    const note = sign('취급\n주의', 0.34, 0.4, { bg: '#d8262a', ink: '#fffdf5', edge: '#fffdf5' });
    note.position.set(0, 0.03, 0.024);
    shield.add(note);
    n.person.chest.add(shield);
    shield.position.set(0.18, 0.1, 0.46);
    const both = new THREE.Group();
    const closed = makeProp('brollyLong');
    const open = makeProp('brollyOpen');
    open.visible = false;
    both.add(closed, open);
    const lance = grip(n, 'R', both, 0.1);
    kits.set(n, { helm, mail, shield, lance, closed, open, gone: 0 });
    poses(n, (p, t, k) => {
      hand(p, 'L', k, 0.2, 0.94, 0.38);
      hand(p, 'R', k, -0.32, 0.84 + Math.sin(t * 2) * 0.01, 0.24);
      p.add('chest', 0.05, 0, Math.sin(t * 1.7) * 0.03);
    }, {
      bash: (p, _, u, s) => {
        hand(p, 'L', 1, 0.12, 1.0, s === 0 ? 0.4 - 0.18 * u : 0.47);
        hand(p, 'R', 1, -0.38, 0.86, -0.06, [-1, 0, -1]);
        p.to('chest', 1, s === 0 ? -0.24 * u : 0.42, s === 0 ? -0.4 * u : 0.3, 0);
        if (s > 0) foot(p, 'L', 1, 0.12, 0.08, 0.32);
      },
      lance: (p, t, u, s) => {
        hand(p, 'R', 1, -0.26, 0.96, 0.24 - 0.12 * u + (s > 0 ? 0.1 : 0));
        hand(p, 'L', 1, 0.16, 0.98, 0.4);
        p.to('chest', 1, 0.2 + 0.24 * u, 0, s > 0 ? Math.sin(t * 26) * 0.03 : 0);
        p.to('head', 1, -0.2 * u, 0, 0);
      },
      open: (p, _, u, s) => {
        hand(p, 'R', 1, -0.06, 1.02, s === 0 ? 0.42 - 0.2 * u : 0.46);
        hand(p, 'L', 1, 0.2, 0.9, 0.3);
        p.to('chest', 1, s === 0 ? -0.2 * u : 0.24, 0, 0);
      },
      sled: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        hand(p, 'L', q, 0.22, 1.34, 0.2, [1, 0, 0]);
        hand(p, 'R', q, -0.22, 1.34, 0.2, [-1, 0, 0]);
        p.to('head', q, -0.75, 0, 0);
      },
    }, (p, t) => {
      // the box is the wrong way round
      p.to('chest', 1, 0.25, Math.sin(t * 3) * 0.3, 0);
      hand(p, 'L', 1, 0.3, 1.36, 0.06, [1, 0.2, 0]);
      hand(p, 'R', 1, -0.3, 1.36, 0.06, [-1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    if (f.awake) game.boss(STARS.box.name, Math.max(0.012, f.hp / f.max));
    const down = f.state === 'recover' || f.state === 'stagger';
    // it turns on his head whenever something has gone wrong
    if (k.gone === 0) drift(k.helm, dt, 0, 0.04, 0, 0, down && !game.cine.on ? 2.2 : 0, down ? 0.18 : 0, 9);
    if (at(n, 'bash')) drift(k.shield, dt, 0.08, 0.14, f.state === 'strike' ? 0.62 : 0.4, 0, f.state === 'wind' ? -0.3 : 0, 0, 24);
    else if (at(n, 'sled')) drift(k.shield, dt, 0, 0.2, 0.32, 0, 0, 0, 20);
    else if (at(n, 'lance')) drift(k.shield, dt, 0.24, 0.12, 0.42, 0, 0.5, 0.1);
    else if (game.cine.on && f.awake) drift(k.shield, dt, 0, 0.3, 0.5, 0, 0, 0, 20);
    else drift(k.shield, dt, 0.2, 0.08, 0.44, 0, 0.35, 0.03);
    if (!game.cine.on || f.awake) {
      const open = at(n, 'open', 'strike');
      k.open.visible = open;
      k.closed.visible = !open;
    }
    if (at(n, 'lance')) aimGrip(k.lance, dt, 0.05, -0.02, 1, 24);
    else if (at(n, 'open')) aimGrip(k.lance, dt, 0, f.state === 'wind' ? -0.3 : 0.1, 1, 22);
    else aimGrip(k.lance, dt, -0.42, 0.88, 0.2, 10);
    // flat on the board
    const lie = at(n, 'sled') ? (f.state === 'wind' ? Math.max(0, n.person.windup * 1.4 - 0.4) : 1) : 0;
    n.data.lie = (n.data.lie ?? 0) + (lie - (n.data.lie ?? 0)) * (1 - Math.exp(-dt * 14));
    if (n.data.lie > 0.01) {
      n.person.turn.set((Math.PI / 2) * n.data.lie, 0, 0);
      n.person.raise = -0.46 * n.data.lie;
      n.data.was = 1;
    } else if (n.data.was) {
      n.person.turn.set(0, 0, 0);
      n.person.raise = 0;
      n.data.was = 0;
    }
    if (part(n) > k.gone + 1 && !game.cine.on && f.state === 'near') strip(n, game);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['bash', 2, 0, 2.6], ['lance', 1.8, 2.2, 14], ['open', 1.4, 0, 2.4], ['sled', p > 1 ? 1.6 : 0, 2.6, 12]])) return true;
    prowl(n, game, dt, d, 1.9, 4.2, 2.2);
    return true;
  },
  moves: (n, game) => [
    blow(n, game, { id: 'bash', dmg: 12, reach: 2.1, step: 3.4, word: '퍽', wind: 0.72, push: 9, hit: () => crumple(n, game), next: () => (part(n) === 3 && game.rng() < 0.5 ? 'open' : null) }),
    dash(n, game, {
      id: 'lance', v: 8, dmg: 15, word: '돌격', w: 0.5, wind: 1.0, stun: 2.6,
      start: () => {
        game.say(n, pick(game, ['돌격', '기사도를 보여 주마', '당일 배송이다']), 1.2, 'loud');
        sound(n, game, 'visor', (s, v) => s.knock([420, 900], 0.3 * v, 0.06));
      },
      step: (_, __, first) => {
        if (first) sound(n, game, 'gallop', (s, v) => {
          for (let i = 0; i < 12; i += 1) s.knock([190 + (i % 3) * 40, 420], 0.28 * v, 0.05, i * 0.13 + (i % 3 === 2 ? -0.03 : 0));
        });
        if (game.rng() < 0.4) game.fx.landDust(spot(n, 0, 0.05, -0.4), 2, 1.6);
      },
      crash: () => crumple(n, game, 1.2),
      wall: ['앞이 안 보여', '투구가 돌아갔어', '반품입니다'],
    }),
    whirl(n, game, {
      id: 'open', ask: 'side', dmg: 10, r: 2.0, wind: 0.8, strike: 0.6, recover: 1.0, spin: false, high: 1.2, word: '펑',
      start: () => sound(n, game, 'brollyClick', (s, v) => s.knock([1800, 2600], 0.2 * v, 0.03)),
      step: (q, dt) => {
        if (q - dt / 0.6 > 0) return;
        game.audio.puff();
        sound(n, game, 'brollyPop', (s, v) => {
          s.noise(0.16, 420, 0.8, 0.8 * v, 'bandpass', 0, 160);
          s.tone(120, 0.18, 'sine', 0.4 * v, 60);
        });
        game.fx.ring(spot(n, 0, 0.9, 0.5), 2, 0.3);
        game.feel.addTrauma(0.25);
      },
    }),
    dash(n, game, {
      id: 'sled', ask: 'jump', v: 6.4, dmg: 13, word: '미끌', w: 0.85, high: 0.42, wind: 1.05, strike: 2.4, stun: 2.4,
      start: () => game.say(n, pick(game, ['바닥은 기사의 길', '비켜, 급한 물건이다']), 1.3, 'loud'),
      step: (_, __, first) => {
        if (first) sound(n, game, 'sledge', (s, v) => s.noise(1.6, 700, 0.7, 0.35 * v, 'bandpass', 0, 420));
        game.fx.landDust(spot(n, (game.rng() - 0.5) * 0.4, 0.04, -0.5), 2, 1.4);
      },
      crash: () => crumple(n, game, 1.2),
      wall: ['브레이크가 없네', '상자 다 구겨졌다'],
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    if (!k) return;
    crumple(n, game, 1.2);
    loseGrip(n, game, k.lance, { up: 4, away: 2, stay: 20 });
    if (k.shield.parent) lose(n, game, k.shield, { up: 4.5, away: 1.6, rest: 0.05, flat: [Math.PI / 2, 0], stay: 20 });
    if (k.helm.parent === n.person.head) lose(n, game, k.helm, { up: 5.5, away: 0.8, rest: 0.25, stay: 20 });
  },
};

export const lancelotShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const walk = comes(s, 2.4);
    walk(0);
    // what is that coming
    yield* see(s, 1.2, [[-0.75, 0.62, 1.2], [0.1, 0.72, 0.3], 46], [[-0.5, 0.7, 1.35], [0.16, 0.86, 0.4], 41], (q) => {
      walk(q * 0.7);
      if (q * 5 > (n.data.st ?? 0)) {
        n.data.st = (n.data.st ?? 0) + 1;
        crumple(n, game, 0.35);
      }
    });
    n.data.st = 0;
    yield* see(s, 1.0, [[0.5, 1.5, 1.3], [0, 1.55, 0.1], 36], [[0.34, 1.52, 1.2], [0, 1.55, 0.1], 31], (q) => walk(0.7 + q * 0.3), [-0.05, -0.02]);
    walk(1);
    const k = kits.get(n);
    if (k) {
      k.closed.visible = false;
      k.open.visible = true;
    }
    game.audio.puff();
    game.feel.addTrauma(0.3);
    game.fx.pop('펑', spot(n, -0.1, 1.5, 0.9), 'snap', 1.3);
    puffs(game, spot(n, 0, 1, 0.8), 12, ['#ffffff', TAPE], { v: 2, g: 2, size: 0.07 });
    yield* cine.wait(0.55);
    if (k) {
      k.closed.visible = true;
      k.open.visible = false;
    }
  },
  hero: (s) => tall(s, { h: 0.4, look: 1.16, side: -1 }),
  duel: {
    gap: 1.08, last: '반품 접수 되나요', finish: ['axe', 'wall'],
    hold: (_, q) => shove(q, 1.02, 0.24, 0.98, 0.2),
    meet: (s) => crumple(s.n, s.game),
    won: (s) => strip(s.n, s.game),
    out: (s) => {
      crumple(s.n, s.game, 1.3);
      bits(s.n, s.game, 7);
      const k = kits.get(s.n);
      if (k) k.mail.visible = false;
    },
  },
  praise: ['상자 분리수거해 주세요', '뽁뽁이는 없어요?', '기사님 수고하셨습니다'],
  tug: (n, game, q) => sound(n, game, 'boxTug', (s) => s.noise(0.05, 600 + q * 700, 1.4, 0.3, 'bandpass')),
};
