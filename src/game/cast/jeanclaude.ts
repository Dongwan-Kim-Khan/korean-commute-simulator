import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type Poser } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, dash, part, pick, poses, prowl, puffs, see, shove, sound, volley, waves, whirl, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, sign, spot } from './kit';

/**
 * 180도의 장클로드. Two seats were never enough.
 *  wide   down into it, and again: the floor does not like it either
 *  turn   sitting in it, round he goes: over the legs
 *  jete   through the air, one leg in front, one behind, down the whole car
 *  axe    the heel, from very far up: can be answered
 *  shoe   what he has on his feet: back
 * From half of his strength on he gets a cramp now and then.
 */
declare module '../../entities/Props' {
  interface PropNames {
    slipper: 1; boxerLeg: 1;
  }
}
const SHIRT = '#8cc4ff';
const TROUSER = '#5a6072';
defineProp('slipper', (k, at0) => {
  k.add(softBox(0.12, 0.035, 0.29, 0.5, 14), '#2f5fd0', at0(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.066, 0.07, 0.11, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), '#2f5fd0', at0(0, 0.012, 0.045, 1, 0.9, 1));
  for (const z of [0.02, 0.045, 0.07]) k.add(softBox(0.135, 0.012, 0.012, 0.4, 6), '#fffdf5', at0(0, 0.073, z));
});
defineProp('boxerLeg', (k, at0) => {
  // round the thigh, from the joint down: hearts, of course
  k.add(new THREE.CylinderGeometry(0.112, 0.106, 0.17, 22), '#fffdf5', at0(0, -0.07, 0));
  for (let i = 0; i < 10; i += 1) {
    const a = i * 2.1;
    const y = -0.02 - (i % 4) * 0.035;
    for (const s of [1, -1]) k.add(new THREE.SphereGeometry(0.011, 8, 6), '#ff4a5a', at0(Math.sin(a + s * 0.07) * 0.111, y, Math.cos(a + s * 0.07) * 0.111));
    k.add(new THREE.ConeGeometry(0.015, 0.022, 8), '#ff4a5a', at0(Math.sin(a) * 0.111, y - 0.013, Math.cos(a) * 0.111, 1, -1, 1));
  }
});

interface Kit {
  rips: THREE.Object3D[];
}
const kits = new WeakMap<Npc, Kit>();
/** The legs out to the sides: 0 standing .. 1 on the floor. */
function open(p: Poser, q: number): void {
  if (q < 0.01) return;
  for (const [l, e] of [['L', 1], ['R', -1]] as const) {
    p.to(`th${l}`, 1, -0.06 * q, 0, e * 1.5 * q);
    p.to(`sh${l}`, 1, 0.02, 0, 0);
    p.to(`ft${l}`, 1, 0, 0, 0);
  }
}
const thud = (n: Npc, game: GameApi): void => {
  sound(n, game, 'splitDown', (s, v) => {
    s.knock([90, 170], 0.9 * v, 0.12);
    s.noise(0.12, 420, 1, 0.5 * v, 'lowpass');
    s.sweep(0.16, 900, 2600, 3, 0.2 * v);
  }, 26);
  game.fx.landDust(spot(n, 0.6, 0.05, 0), 8, 2.4);
  game.fx.landDust(spot(n, -0.6, 0.05, 0), 8, 2.4);
};

export const jeanclaude: VillainDef = {
  name: STARS.split.name,
  page: '다리를 180도로 벌린다. 내려앉을 때마다 바닥이 울리니까 뛰고, 날아오면 옆으로 비킨다. 뒤꿈치는 받아친다. 체력이 반쯤 빠지면 쥐가 난다',
  style: 'boss',
  busy: true,
  lines: ['저는 이게 편해서요', '원래 이렇게 앉아요'],
  arm: { hp: 40, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#eec09a', outfit: 'casual', top: SHIRT, sleeves: SHIRT, bottom: TROUSER, bare: 'half', hairStyle: 'twoblock', hair: '#4a3022', headband: '#e2433a', slippers: '#2f5fd0', socks: '#fffdf5', height: 1.09, width: 1.1, eyes: 0.72,
    wear: (t) => {
      t.put('hip', shape('jcBelt', () => new THREE.TorusGeometry(0.212, 0.02, 8, 26)), '#2b2420', 0, 0.665, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.88, 1] });
      t.put('hip', shape('jcBuckle', () => softBox(0.075, 0.055, 0.03, 0.35, 10)), '#ffcf3a', 0, 0.665, t.front(0.215), { glow: 0.15 });
      t.put('chest', shape('jcChain', () => new THREE.TorusGeometry(0.115, 0.012, 7, 26)), '#ffcf3a', 0, 1.055, t.front(0.045), { r: [1.15, 0, 0], glow: 0.15 });
      for (const y of [0.78, 0.88]) t.put('chest', shape('jcBtn', () => new THREE.SphereGeometry(0.012, 8, 6)), '#fffdf5', 0, y, t.front(0.212));
    },
  },
  dress: (n) => {
    const rips: THREE.Object3D[] = [];
    for (const b of [n.person.thighL, n.person.thighR]) {
      const m = makeProp('boxerLeg');
      m.scale.setScalar(1.1);
      m.visible = false;
      b.add(m);
      rips.push(m);
    }
    kits.set(n, { rips });
    poses(n, (p, t, k) => {
      const q = n.data.open ?? 0;
      const w = Math.sin(t * 1.6) * 0.03;
      // one knee up, and down again: warm
      hand(p, 'L', k, 0.36, 0.72 + w, 0.1, [1, 0, -0.4]);
      hand(p, 'R', k, -0.36, 0.72 - w, 0.1, [-1, 0, -0.4]);
      p.to('chest', k, -0.1, 0, w);
      open(p, q);
    }, {
      wide: (p) => {
        const q = n.data.open ?? 0;
        hand(p, 'L', 1, 0.5, 0.86 + 0.3 * q, 0.06, [1, 0, 0]);
        hand(p, 'R', 1, -0.5, 0.86 + 0.3 * q, 0.06, [-1, 0, 0]);
        p.to('chest', 1, 0.1 - 0.16 * q, 0, 0);
        open(p, q);
      },
      turn: (p) => {
        const q = n.data.open ?? 0;
        hand(p, 'L', 1, 0.16, 1.0, 0.36);
        hand(p, 'R', 1, -0.16, 1.0, 0.36);
        open(p, q);
      },
      jete: (p, _, u, s) => {
        const q = s > 0 ? 1 : 0;
        p.to('chest', 1, q ? -0.1 : 0.4 * u, 0, 0);
        if (q) {
          p.to('thL', 1, -1.5, 0, 0.05);
          p.to('shL', 1, 0.02, 0, 0);
          p.to('ftL', 1, 0.6, 0, 0);
          p.to('thR', 1, 1.32, 0, -0.05);
          p.to('shR', 1, 0.1, 0, 0);
        } else {
          foot(p, 'L', 1, 0.12, 0.08, 0.3);
          foot(p, 'R', 1, -0.12, 0.08, -0.26);
        }
        hand(p, 'L', 1, 0.5, 1.1, q ? 0.2 : -0.2 * u, [1, 0, 0]);
        hand(p, 'R', 1, -0.5, 1.1, q ? -0.1 : -0.2 * u, [-1, 0, 0]);
      },
      axe: (p, _, u, s) => {
        // all the way up, beside the ear
        const q = s > 0 ? 1 - ease(clamp01(s * 1.7)) : ease(clamp01(u * 1.25));
        p.to('chest', 1, s > 0 ? 0.3 - 0.6 * q : -0.3 * q, 0, 0);
        p.to('thR', 1, -2.72 * q - 0.45 * (1 - q), 0, -0.12 * q);
        p.to('shR', 1, 0.02, 0, 0);
        p.to('ftR', 1, -0.4, 0, 0);
        hand(p, 'L', 1, 0.42, 0.9, 0.1, [1, 0, 0]);
        hand(p, 'R', 1, -0.44, 0.8, -0.1, [-1, 0, 0]);
      },
      shoe: (p, t, u, s) => {
        const w = s > 0 ? Math.abs(Math.sin(t * 8)) : -0.4 * u;
        foot(p, 'R', 1, -0.1, 0.2 + 0.3 * Math.max(0, w), 0.1 + 0.4 * w);
        p.to('chest', 1, -0.16 * w, 0, 0);
        hand(p, 'L', 1, 0.42, 0.9, 0.1, [1, 0, 0]);
        hand(p, 'R', 1, -0.42, 0.9, 0.1, [-1, 0, 0]);
      },
    }, (p, t) => {
      const q = n.data.open ?? 0;
      if (n.data.cramp) {
        // both hands on one leg
        p.to('chest', 1, 0.62, 0, Math.sin(t * 18) * 0.03);
        hand(p, 'L', 1, 0.16, 0.42, 0.3);
        hand(p, 'R', 1, 0.02, 0.46, 0.3);
        foot(p, 'L', 1, 0.14, 0.16 + Math.abs(Math.sin(t * 9)) * 0.08, 0.2);
        p.to('head', 1, 0.2, 0, Math.sin(t * 14) * 0.08);
        return;
      }
      p.to('chest', 1, 0.42, 0, Math.sin(t * 2.2) * 0.1);
      hand(p, 'L', 1, 0.17, 0.52, 0.2);
      hand(p, 'R', 1, -0.17, 0.52, 0.2);
      open(p, q);
    });
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f) return;
    let want = 0;
    let rate = 9;
    if (at(n, 'wide')) {
      const v = f.state === 'strike' ? (f.t % EVERY) / EVERY : 0;
      want = f.state === 'wind' ? 0.24 : v < 0.4 ? 1 : v < 0.78 ? 1 - ((v - 0.4) / 0.38) * 0.72 : 0.28;
      rate = v < 0.4 ? 34 : 16;
    } else if (at(n, 'turn')) {
      want = n.person.windup > 0.55 || f.state === 'strike' ? 1 : 0.3;
      rate = 16;
    } else if (n.data.show) {
      want = 1;
      rate = 14;
    }
    n.data.open = (n.data.open ?? 0) + (want - (n.data.open ?? 0)) * (1 - Math.exp(-dt * rate));
    const q = n.data.open;
    if (!at(n, 'jete', 'strike')) n.person.raise = q > 0.01 ? -0.42 * (n.person.look.height ?? 1) * (1 - Math.cos(1.5 * q)) : 0;
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.split.name, Math.max(0.012, f.hp / f.max));
    if (n.data.cramp && f.state !== 'stagger') n.data.cramp = 0;
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    if (choose(n, game, d, [['wide', 1.6, 0, 7], ['turn', 1.6, 0, 2.3], ['jete', 1.7, 2.4, 14], ['axe', 2.0, 0, 2.5], ['shoe', 1.3, 2.4, 10]])) return true;
    prowl(n, game, dt, d, 1.9, 4.2, 2.3);
    return true;
  },
  moves: (n, game) => [
    waves(n, game, {
      id: 'wide', dmg: 9, count: () => 1 + part(n), every: EVERY, colors: [SHIRT, '#fffdf5'], speed: 5.4, wind: 0.9, far: 7,
      start: () => game.say(n, pick(game, ['좀 넓게 앉을게요', '실례합니다']), 1.2, 'loud'),
      each: () => {
        thud(n, game);
        game.fx.pop('쩍', spot(n, 0, 1.6, 0.2), 'snap', 1.25);
      },
      end: () => {
        // it does come back at one
        if (part(n) === 1 || n.f!.state === 'ko' || game.rng() > 0.5) return;
        game.later(30, () => {
          if (!n.f || n.f.state === 'ko' || n.f.duel?.due) return;
          game.fight.stun(n, 2.8);
          n.data.cramp = 1;
          game.fx.pop('쥐', spot(n, 0.1, 1.7, 0.2), 'good', 1.3);
          game.say(n, '쥐 쥐 났어', 1.5, 'loud');
        });
      },
    }),
    whirl(n, game, {
      id: 'turn', dmg: 11, r: 1.55, turns: 1.5, strike: 0.7, word: '걸림', wind: 0.85,
      start: () => {
        game.say(n, pick(game, ['돌겠습니다', '비켜 봐요']), 1, 'loud');
        thud(n, game);
      },
    }),
    dash(n, game, {
      id: 'jete', v: 7.4, dmg: 14, word: '빡', w: 0.55, wind: 0.95, strike: 2.1, stun: 2.4,
      start: () => game.say(n, pick(game, ['날아갑니다', '자리 났다']), 1.1, 'loud'),
      step: (_, __, first) => {
        if (first) {
          game.audio.jump();
          n.person.raise = 0;
        }
        n.lift = Math.min(0.3, n.f!.t * 1.6);
        n.person.walkAmount = 0;
      },
      end: () => {
        n.lift = 0;
      },
      crash: () => {
        n.lift = 0;
      },
      wall: ['여기 자리 있네', '착지까지 완벽', '무릎'],
    }),
    blow(n, game, { id: 'axe', dmg: 13, reach: 2.1, step: 2.6, word: '쿵', wind: 0.8, strike: 0.3, hit: () => game.feel.addTrauma(0.3) }),
    volley(n, game, {
      id: 'shoe', count: () => 1 + part(n), every: 0.5, wind: 0.65,
      start: () => game.say(n, pick(game, ['편하게 벗고', '신발 좀 벗을게요']), 1.2, 'loud'),
      shot: (i) => ({ prop: 'slipper', scale: 1.25, dmg: 7, speed: 9.2, spin: [13, 3, 0], from: spot(n, i % 2 ? 0.12 : -0.12, 0.8, 0.5) }),
      each: () => sound(n, game, 'shoeOff', (s, v) => s.sweep(0.1, 500, 1500, 2, 0.4 * v)),
    }),
  ],
  onKo: (n, game) => {
    game.boss('', null);
    n.person.raise = 0;
    n.lift = 0;
    n.data.cramp = 0;
    puffs(game, spot(n, 0, 0.8, 0.1), 12, [SHIRT, '#ffffff'], { v: 2, up: 2 });
  },
};
/** Seconds between one and the next. */
const EVERY = 0.92;

export const jeanclaudeShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    // two feet, a good way apart, and further
    let hit = 0;
    s.him((p) => {
      hand(p, 'L', 1, 0.3, 0.98, 0.3);
      hand(p, 'R', 1, -0.3, 0.98, 0.3);
      open(p, n.data.open ?? 0);
    });
    yield* see(s, 1.55, [[0, 0.2, 1.7], [0, 0.3, 0], 50], [[0, 0.34, 2.35], [0, 0.6, 0], 62], (q) => {
      const step = q < 0.28 ? 0 : q < 0.56 ? 1 : 2;
      if (step > hit) {
        hit = step;
        if (step === 2) n.data.show = 1;
        else n.data.open = 0.42;
        thud(n, game);
        game.fx.pop('쩍', spot(n, step === 1 ? 0.4 : -0.4, 0.9, 0.3), 'snap', 1 + step * 0.25);
        game.feel.addTrauma(0.2 * step);
      }
    }, [0.03, 0]);
    // and his face has not moved
    s.him((p) => {
      hand(p, 'L', 1, 0.12, 0.98, 0.34);
      hand(p, 'R', 1, -0.12, 0.98, 0.34);
      open(p, n.data.open ?? 0);
    });
    game.say(n, '저는 이게 편해서요', 1.4, 'loud');
    yield* see(s, 1.35, [[0.3, 0.98, 1.3], [0, 0.98, 0], 38], [[0.14, 1.0, 1.1], [0, 1.0, 0], 33]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.n.data.show = 1;
    s.him((p, t) => {
      const w = Math.sin(t * 1.8) * 0.02;
      hand(p, 'L', 1, 0.14, 1.0 + w, 0.32);
      hand(p, 'R', 1, -0.14, 1.0 + w, 0.32);
      open(p, s.n.data.open ?? 0);
    });
    return [{ p: s.near(2.5, 0.42, 0.42), l: s.near(0.1, 0, 0.38), fov: 60, roll: -0.05 }, { p: s.near(3.15, 0.24, 0.5), l: s.near(0.1, 0, 0.34), fov: 54 }];
  },
  duel: {
    gap: 0.96, last: '한 칸만 더 벌릴게요', finish: ['strap', 'vault'],
    hold: (_, q) => shove(q, 1.02, 0.18),
    won: (s, k) => {
      const { n, game } = s;
      // that was not him, that was the cloth
      sound(n, game, 'rip', (e) => {
        for (let i = 0; i < 9; i += 1) e.noise(0.03, 1500 + i * 260, 2, 0.5, 'bandpass', i * 0.024);
      }, 60);
      game.fx.pop('북', spot(n, 0, 1.3, 0.4), 'snap', 1.4);
      puffs(game, spot(n, 0, 0.55, 0.2), 14, [TROUSER, '#767d92'], { v: 2.4, up: 2, size: 0.08 });
      const r = kits.get(n)?.rips;
      if (r?.[k]) r[k].visible = true;
    },
    out: (s) => {
      for (const m of kits.get(s.n)?.rips ?? []) m.visible = true;
    },
    gold: (s) => {
      const c = s.put(sign('한 사람 한 자리', 0.36, 0.1, { bg: '#2f5fd0', ink: '#fffdf5', edge: '#fffdf5' }));
      c.position.set(0, 0.175, 0.262);
      c.rotation.set(-0.42, 0, 0.05);
      s.hero.head.add(c);
    },
  },
  praise: ['저 이제 앉아도 돼요?', '무릎 좀 모으세요', '바지 어떡해'],
  tug: (n, game, q) => sound(n, game, 'clothTug', (s) => s.noise(0.05, 700 + q * 1500, 2.5, 0.3)),
};
