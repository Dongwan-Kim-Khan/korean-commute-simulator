import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, cloth, comes, dash, drift, part, pick, poses, prowl, puffs, see, shove, sound, tall, waves, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, foot, grip, hand, loseGrip, lose, spot, type Grip } from './kit';

/**
 * 금박지의 아서. The last king of line 1, all of it kitchen foil, all of it meant.
 *  thrust  the sceptre, far out in front of him: a strip on the floor
 *  decree  it comes down on the floor: golden waves
 *  shine   he opens his cape, and the whole car is in it: hit him first
 *  parade  down the car with his knees up, and nobody stops a king
 */
declare module '../../entities/Props' {
  interface PropNames {
    kCrown: 1; kCape: 1; kSceptre: 1; kMedal: 1;
  }
}
const GOLD = '#f2b632';
const LIGHT = '#ffe08a';
const RED = '#a8182c';
defineProp('kCrown', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.2, 0.185, 0.1, 22, 1), GOLD, at0(0, 0.05, 0), 0, 0, null, 0.12);
  k.add(new THREE.SphereGeometry(0.165, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), RED, at0(0, 0.1, 0, 1, 1.35, 1));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const h = i % 2 ? 0.2 : 0.27;
    k.add(new THREE.ConeGeometry(0.052, h, 4), GOLD, at0(Math.sin(a) * 0.185, 0.08 + h / 2, Math.cos(a) * 0.185, 1, 1, 0.42, 0, a, 0), 0, 0, null, 0.12);
    k.add(new THREE.SphereGeometry(0.026, 10, 8), i % 2 ? '#e2433a' : '#fffdf2', at0(Math.sin(a) * 0.188, 0.1 + h, Math.cos(a) * 0.188), 0, 0, null, 0.25);
    k.add(new THREE.SphereGeometry(0.02, 8, 6), i % 2 ? '#3f7bff' : '#35c98a', at0(Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2), 0, 0, null, 0.3);
  }
  k.add(new THREE.SphereGeometry(0.05, 12, 9), GOLD, at0(0, 0.36, 0), 0, 0, null, 0.2);
});
defineProp('kCape', (k, at0) => {
  // foil that has been folded and unfolded a good many times
  k.add(cloth(0.52, 0.86, 0.9, 5, 0.04), GOLD, at0(0, 0, 0), 0, 0, null, 0.08);
  k.add(cloth(0.54, 0.88, 0.07, 5, 0.04).translate(0, -0.86, -0.085), LIGHT, at0(0, 0, 0, 1.62, 1, 1), 0, 0, null, 0.15);
  k.add(softBox(0.66, 0.1, 0.12, 0.6, 14), '#fffaf0', at0(0, 0.0, 0.03));
  for (let i = 0; i < 5; i += 1) k.add(new THREE.SphereGeometry(0.018, 7, 5), '#1b1a22', at0((i - 2) * 0.12, 0.01, 0.095, 1, 1.4, 0.6));
});
defineProp('kSceptre', (k, at0) => {
  // along +z: it is pointed at people
  k.add(new THREE.CylinderGeometry(0.02, 0.024, 1.1, 12), GOLD, at0(0, 0, 0.45, 1, 1, 1, Math.PI / 2, 0, 0), 0, 0, null, 0.12);
  for (const z of [0.05, 0.25, 0.75]) k.add(new THREE.TorusGeometry(0.026, 0.01, 8, 16), LIGHT, at0(0, 0, z));
  k.add(new THREE.SphereGeometry(0.066, 16, 12), RED, at0(0, 0, 1.04), 0, 0, null, 0.2);
  k.add(new THREE.TorusGeometry(0.068, 0.012, 8, 20), GOLD, at0(0, 0, 1.04));
  k.add(new THREE.TorusGeometry(0.068, 0.012, 8, 20), GOLD, at0(0, 0, 1.04, 1, 1, 1, 0, Math.PI / 2, 0));
  k.add(new THREE.ConeGeometry(0.03, 0.09, 8), LIGHT, at0(0, 0, 1.15, 1, 1, 1, Math.PI / 2, 0, 0));
});
defineProp('kMedal', (k, at0) => {
  k.add(new THREE.BoxGeometry(0.034, 0.05, 0.008), '#c4373a', at0(0, 0.045, 0));
  k.add(new THREE.CylinderGeometry(0.033, 0.033, 0.012, 14), GOLD, at0(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0), 0, 0, null, 0.2);
});

interface Kit {
  crown: THREE.Object3D;
  cape: THREE.Object3D;
  rod: Grip;
}
const kits = new WeakMap<Npc, Kit>();

function fanfare(game: GameApi, n: Npc, k = 1): void {
  sound(n, game, 'kingFanfare', (s, v) => {
    for (const [i, [f, t, d]] of ([[392, 0, 0.13], [392, 0.15, 0.13], [392, 0.3, 0.13], [523, 0.45, 0.6], [659, 0.45, 0.6]] as const).entries()) {
      s.tone(f, d, 'sawtooth', 0.09 * v * k, undefined, t);
      if (i !== 4) s.tone(f / 2, d, 'square', 0.04 * v * k, undefined, t);
    }
  }, 30);
}
const knock = (game: GameApi, n: Npc, k = 1): void => sound(n, game, 'sceptre', (s, v) => {
  s.knock([140, 310, 720], 0.7 * v * k, 0.14);
  s.tone(62, 0.35, 'sine', 0.5 * v * k, 40);
  s.knock([2100, 3150], 0.1 * v * k, 0.4);
}, 26);

export const arthur: VillainDef = {
  name: STARS.king.name,
  page: '금박지로 만든 갑옷을 입고 열차를 순시한다. 지팡이로 찌르면 옆으로, 바닥을 짚으면 뛴다. 망토를 펼치려고 하면 눈부시기 전에 먼저 친다',
  style: 'boss',
  busy: true,
  lines: ['백성들은 비키시오', '짐이 지나가오'],
  arm: { hp: 42, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#e6bb92', outfit: 'casual', top: '#d9a126', sleeves: '#e8b63a', bottom: '#5f6a3c', hairStyle: 'short', hair: '#2b2624', shoes: '#15151b', gloves: '#fbfaf4', shades: '#101116', height: 1.1, width: 1.14,
    wear: (t) => {
      const plateG = shape('kPlate', () => softBox(0.4, 0.34, 0.14, 0.5, 14));
      t.put('chest', plateG, GOLD, 0, 0.88, t.front(0.13), { glow: 0.1 });
      t.put('chest', shape('kRidge', () => softBox(0.03, 0.32, 0.05, 0.4, 8)), LIGHT, 0, 0.88, t.front(0.205), { glow: 0.15 });
      for (const s of [1, -1]) {
        t.put('chest', shape('kShoulder', () => new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), GOLD, s * 0.24, 0.985, 0, { r: [0, 0, s * -0.5], s: [1.1, 0.95, 1.15], glow: 0.1 });
        t.put('chest', shape('kFringe', () => new THREE.TorusGeometry(0.125, 0.02, 8, 20)), LIGHT, s * 0.262, 0.975, 0, { r: [Math.PI / 2, s * 0.5, 0], glow: 0.15 });
        const b = shape('kBoot', () => new THREE.CylinderGeometry(0.078, 0.07, 0.17, 14));
        t.put(s > 0 ? 'shL' : 'shR', b, '#15151b', 0, 0.16, 0);
        t.put(s > 0 ? 'shL' : 'shR', shape('kCuff', () => new THREE.TorusGeometry(0.078, 0.014, 8, 18)), GOLD, 0, 0.245, 0, { r: [Math.PI / 2, 0, 0] });
        t.put(s > 0 ? 'faL' : 'faR', shape('kBrace', () => new THREE.CylinderGeometry(0.066, 0.058, 0.13, 14)), GOLD, 0, 0.69, 0, { glow: 0.1 });
      }
      t.put('hip', shape('kBelt', () => new THREE.TorusGeometry(0.205, 0.03, 8, 24)), '#7a1524', 0, 0.665, 0, { r: [Math.PI / 2, 0, 0] });
      t.put('hip', shape('kBuckle', () => softBox(0.1, 0.085, 0.03, 0.3, 10)), LIGHT, 0, 0.665, t.front(0.2), { glow: 0.2 });
      const m = shape('kMedalOn', () => new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12));
      for (const [x, y, c] of [[0.11, 0.97, '#e2433a'], [0.155, 0.945, '#3f7bff'], [0.11, 0.9, '#fffdf2']] as const) t.put('chest', m, c, x, y, t.front(0.21), { r: [Math.PI / 2, 0, 0], fine: true, glow: 0.2 });
    },
  },
  dress: (n) => {
    const crown = makeProp('kCrown');
    crown.position.set(0, 0.17, -0.02);
    crown.rotation.x = -0.1;
    crown.scale.setScalar(1.18);
    n.person.head.add(crown);
    const cape = makeProp('kCape');
    cape.position.set(0, 0.42, -0.2);
    n.person.chest.add(cape);
    const rod = grip(n, 'R', makeProp('kSceptre'), 0.22);
    kits.set(n, { crown, cape, rod });
    poses(n, (p, t, k) => {
      // chest out, one hand on his back
      p.to('chest', k, -0.1, Math.sin(t * 0.8) * 0.1, 0);
      p.to('head', k, 0.04, Math.sin(t * 0.8) * 0.16, 0);
      hand(p, 'R', k, -0.26, 0.92, 0.3);
      hand(p, 'L', k, 0.1, 0.72, -0.2, [1, 0, -0.6]);
    }, {
      thrust: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.1 * u, 0.5 * u, 0);
          hand(p, 'R', 1, -0.34, 0.98, 0.3 - 0.36 * u, [-1, 0.2, -0.6]);
        } else {
          p.to('chest', 1, 0.42, -0.35, 0);
          hand(p, 'R', 1, -0.06, 1.02, 0.47);
          foot(p, 'R', 1, -0.12, 0.08, 0.3);
          foot(p, 'L', 1, 0.12, 0.1, -0.3);
        }
        hand(p, 'L', 1, 0.42, 0.95, -0.1, [1, 0, -1]);
      },
      decree: (p, t, u, s) => {
        const up = s === 0 ? u : 0.5 + 0.5 * Math.cos((n.f?.t ?? 0) * (Math.PI * 2 / 0.8));
        hand(p, 'R', 1, -0.2, 0.86 + up * 0.5, 0.36);
        hand(p, 'L', 1, 0.44, 1.2, 0.16, [1, 0, 0]);
        p.to('chest', 1, -0.22 * up + 0.12 * (1 - up), 0, 0);
        p.to('head', 1, -0.16, 0, Math.sin(t * 20) * 0.02);
      },
      shine: (p, _, u, s) => {
        const o = s === 0 ? -0.2 + u * 0.35 : 1;
        hand(p, 'L', 1, 0.16 + o * 0.34, 1.0 + o * 0.22, 0.3 - o * 0.2, [1, 0, -0.4]);
        hand(p, 'R', 1, -0.16 - o * 0.34, 1.0 + o * 0.22, 0.3 - o * 0.2, [-1, 0, -0.4]);
        p.to('chest', 1, s === 0 ? 0.3 * u : -0.3, 0, 0);
        p.to('head', 1, s === 0 ? 0.35 * u : -0.2, 0, 0);
      },
      parade: (p, t, u, s) => {
        const w = Math.sin((n.f?.t ?? t) * 11);
        const go = s > 0 ? 1 : u * 0.5;
        foot(p, 'L', 1, 0.1, 0.09 + Math.max(0, w) * 0.42 * go, 0.05 + Math.max(0, w) * 0.24 * go);
        foot(p, 'R', 1, -0.1, 0.09 + Math.max(0, -w) * 0.42 * go, 0.05 + Math.max(0, -w) * 0.24 * go);
        hand(p, 'R', 1, -0.2, 1.24, 0.34);
        hand(p, 'L', 1, 0.3, 0.86 + w * 0.14, 0.24 - w * 0.2);
        p.to('chest', 1, -0.16, 0, 0);
      },
    }, (p, t) => {
      // the crown has slipped
      p.to('chest', 1, 0.4, 0, Math.sin(t * 2.2) * 0.1);
      p.to('head', 1, 0.28, Math.sin(t * 1.8) * 0.2, 0.1);
      hand(p, 'R', 1, -0.22, 0.66, 0.36);
      hand(p, 'L', 1, 0.16, 1.4, 0.12, [1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    if (f.awake) game.boss(STARS.king.name, Math.max(0.012, f.hp / f.max));
    const open = at(n, 'shine', 'strike') ? 1 : 0;
    const w = Math.sin(game.time * 3) * 0.05;
    drift(k.cape, dt, 0, 0.42 + open * 0.05, -0.2, 0.06 + w - n.person.walkAmount * 0.24 - (at(n, 'parade', 'strike') ? 0.5 : 0), 0, 0, 10);
    k.cape.scale.set(1 + open * 0.95, 1, 1);
    const down = f.state === 'recover' || f.state === 'stagger';
    drift(k.crown, dt, down ? 0.05 : 0, 0.17, -0.02, -0.1, 0, down ? -0.42 : 0, 12);
    if (at(n, 'thrust')) aimGrip(k.rod, dt, 0, f.state === 'wind' ? 0.12 : 0, 1, 26);
    else if (at(n, 'decree')) aimGrip(k.rod, dt, 0, 1, 0.12, 22);
    else if (at(n, 'parade')) aimGrip(k.rod, dt, 0, 1, 0.25 + Math.sin(f.t * 11) * 0.2, 22);
    else aimGrip(k.rod, dt, 0.1, 1, 0.35, 10);
    // light runs over the foil
    if (game.rng() < dt * 5) game.fight.motes.icon('spark', ...(spot(n, (game.rng() - 0.5) * 0.5, 0.8 + game.rng() * 0.8, 0.24).toArray() as [number, number, number]), { life: 0.35, size: 0.16, color: '#fff3b0', spin: 4 });
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['thrust', 2.2, 0, 3.6], ['decree', 1.5, 1.2, 9], ['shine', 1.3, 0, 3], ['parade', p > 1 ? 1.7 : 0.8, 2.4, 14]])) return true;
    prowl(n, game, dt, d, 2, 3.6, 2.1);
    return true;
  },
  moves: (n, game) => [
    {
      ...blow(n, game, { id: 'thrust', dmg: 13, reach: 3.5, step: 3.2, word: '푹', wind: 0.8, recover: 1.05, far: 3.6, swing: () => sound(n, game, 'rodOut', (s, v) => s.sweep(0.18, 900, 2600, 2, 0.25 * v)) }),
      ask: 'side', answer: undefined, area: { shape: 'lane', r: 3.7, w: 0.36 },
      next: () => (part(n) === 3 && game.rng() < 0.55 ? 'thrust2' : null),
    },
    {
      ...blow(n, game, { id: 'thrust2', dmg: 12, reach: 3.7, step: 4.2, word: '푹', wind: 0.52, recover: 1.2, far: 4, want: () => 0 }),
      ask: 'side', answer: undefined, area: { shape: 'lane', r: 3.9, w: 0.36 },
    },
    waves(n, game, {
      id: 'decree', dmg: 9, count: () => (part(n) === 1 ? 1 : part(n)), every: 0.8, colors: [GOLD, LIGHT], speed: 5.4,
      start: () => game.say(n, pick(game, ['무엄하도다', '무릎을 꿇으시오', '여봐라']), 1.4, 'loud'),
      each: () => {
        knock(game, n);
        puffs(game, spot(n, -0.2, 0.08, 0.4), 9, [GOLD, LIGHT, '#fffdf2'], { up: 2, v: 1.4, size: 0.05 });
      },
    }),
    blow(n, game, {
      id: 'shine', dmg: 7, reach: 2.9, step: 0, word: '번쩍', wind: 0.95, recover: 1.0, fan: 0.95, push: 4,
      start: () => {
        game.say(n, '짐의 광채를 보시오', 1.2, 'loud');
        fanfare(game, n, 0.6);
      },
      swing: () => {
        game.fx.flash(0.5, 140, '#fff0b8');
        puffs(game, spot(n, 0, 1.1, 0.5), 16, [LIGHT, '#fffdf2'], { v: 2.6, g: 0, size: 0.07 });
      },
      hit: () => game.fight.screen.blind(0.85, 1.7),
    }),
    dash(n, game, {
      id: 'parade', v: 4.9, dmg: 14, word: '행차', w: 0.7, wind: 1.05, strike: 3.4, push: 11, stun: 2.5,
      start: () => {
        game.say(n, pick(game, ['길을 비키시오', '짐이 행차하오']), 1.4, 'loud');
        fanfare(game, n);
      },
      step: (_, __, first) => {
        const f = n.f!;
        const i = Math.floor(f.t / 0.285);
        if (!first && i === n.data.foot) return;
        n.data.foot = i;
        knock(game, n, 0.45);
        game.feel.addTrauma(0.08);
        game.fx.landDust(spot(n, i % 2 ? 0.12 : -0.12, 0.05, 0.2), 4, 1.8);
      },
      wall: ['누가 여기 벽을', '짐의 왕관이', '문을 여시오'],
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    loseGrip(n, game, k.rod, { up: 4, away: 2.4, stay: 20, sound: () => game.audio.clang(0.7) });
    if (k.crown.parent === n.person.head) lose(n, game, k.crown, { up: 5.5, away: 0.8, rest: 0.05, stay: 24, sound: () => game.audio.clang(0.9) });
    puffs(game, spot(n, 0, 1.1, 0.2), 22, [GOLD, LIGHT, '#fffdf2'], { v: 2.6, up: 2.6, size: 0.06 });
  },
};

export const arthurShow: Show = {
  *pics(s) {
    const { n, game } = s;
    const walk = comes(s, 2.6);
    walk(0);
    let step = 0;
    // boots, and the whole car feels them
    yield* see(s, 1.35, [[0.9, 0.2, 1.1], [0, 0.2, 0.1], 46], [[0.62, 0.17, 1.15], [0, 0.22, 0.1], 41], (q) => {
      walk(q * 0.55);
      if (q * 4 < step) return;
      step += 1;
      knock(game, n, 0.6);
      game.feel.addTrauma(0.14);
      game.fx.landDust(spot(n, step % 2 ? 0.1 : -0.1, 0.05, 0.25), 4, 1.6);
    });
    // a very straight back
    yield* see(s, 1.1, [[-0.7, 1.3, -1.35], [0, 1.0, -0.1], 44], [[-0.5, 1.55, -1.25], [0, 1.3, -0.1], 38], (q) => walk(0.55 + q * 0.45), [-0.05, -0.01]);
    walk(1);
    fanfare(game, n);
    game.fx.flash(0.25, 90, '#ffe9a0');
    yield* see(s, 1.15, [[0.32, 1.42, 1.15], [0, 1.46, 0], 40], [[0.18, 1.5, 1.0], [0, 1.52, 0], 34], () => {
      if (game.rng() < 0.3) game.fight.motes.icon('spark', ...(spot(n, (game.rng() - 0.5) * 0.5, 1.5 + game.rng() * 0.35, 0.2).toArray() as [number, number, number]), { life: 0.4, size: 0.2, color: '#fff3b0', spin: 5 });
    });
  },
  hero: (s) => tall(s, { h: 0.34, look: 1.18 }),
  duel: {
    gap: 0.98, last: '왕위를 물려주겠소', finish: ['throw', 'jump'],
    hold: (_, q) => shove(q, 1.0, 0.16),
    meet: (s) => knock(s.game, s.n),
    won: (s) => {
      s.game.audio.clang(1);
      puffs(s.game, spot(s.n, 0, 1.0, 0.4), 18, [GOLD, LIGHT], { v: 2.2, up: 2, size: 0.05 });
    },
    gold: (s) => {
      // there is a new one
      const k = kits.get(s.n);
      if (k) k.crown.visible = false;
      const c = s.put(makeProp('kCrown'));
      c.position.set(0, 0.17, -0.02);
      c.rotation.x = -0.1;
      c.scale.setScalar(1.18);
      s.hero.head.add(c);
      fanfare(s.game, s.n);
    },
  },
  praise: ['새 왕이시다', '금박지 어디서 사요', '만세'],
  tug: (n, game) => puffs(game, spot(n, 0, 1.0, 0.45), 2, [GOLD, LIGHT], { v: 1.4, up: 1.6, size: 0.04 }),
};
