import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp, type PropKind } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, part, pick, poses, prowl, puffs, rain, roll, runs, see, shove, sound, stand, tall, volley, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, clamp01, ease, foot, grip, hand, loseGrip, spot, TAU, type Grip } from './kit';

/**
 * 피자 한 판의 마르게리타. It was in the door, and the door was closing.
 *  disc    small ones, flat through the air: back
 *  wheel   a family size, on its edge, down the side the player is on
 *  top     what goes on it: from above
 *  dips    a row of the little pots
 *  peel    the long wooden thing: can be answered
 */
declare module '../../entities/Props' {
  interface PropNames {
    pizza: 1; pizzaSlice: 1; pizzaPeel: 1; dipPot: 1; topping: 1; pizzaBox: 1; pizzaLid: 1;
  }
}
const CRUST = '#d99242';
const CHEESE = '#ffd257';
const SAUCE = '#e2452f';
const BASIL = '#3f9a3a';
/** Half a metre across at scale 1, flat, the top is up. */
defineProp('pizza', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.235, 0.24, 0.024, 34), CRUST, at0(0, 0, 0));
  k.add(new THREE.TorusGeometry(0.228, 0.024, 9, 36).rotateX(Math.PI / 2), CRUST, at0(0, 0.01, 0));
  k.add(new THREE.CylinderGeometry(0.212, 0.212, 0.012, 32), SAUCE, at0(0, 0.014, 0));
  k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.014, 32), CHEESE, at0(0, 0.018, 0));
  for (let i = 0; i < 8; i += 1) {
    const a = i * 2.4;
    const r = 0.05 + (i % 4) * 0.037;
    k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 16), '#c8372c', at0(Math.cos(a) * r, 0.028, Math.sin(a) * r));
    k.add(new THREE.SphereGeometry(0.024, 9, 6), BASIL, at0(Math.cos(a + 1.2) * (r + 0.02), 0.03, Math.sin(a + 1.2) * (r + 0.02), 1.3, 0.3, 0.7, 0, a, 0));
  }
  // cut
  for (let i = 0; i < 4; i += 1) k.add(new THREE.BoxGeometry(0.42, 0.004, 0.006), '#c98a2e', at0(0, 0.0255, 0, 1, 1, 1, 0, (i / 4) * Math.PI, 0));
});
defineProp('pizzaSlice', (k, at0) => {
  // points along +z, top up
  const wedge = (r: number, h: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, 10, 1, false, Math.PI - 0.38, 0.76);
  k.add(wedge(0.26, 0.022), CRUST, at0(0, 0, 0.13));
  k.add(wedge(0.235, 0.012), CHEESE, at0(0, 0.014, 0.13));
  k.add(new THREE.CapsuleGeometry(0.024, 0.15, 5, 10).rotateZ(Math.PI / 2), CRUST, at0(0, 0.006, -0.125));
  for (const [x, z] of [[0, 0.0], [0.035, -0.06], [-0.04, -0.07]]) k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 14), '#c8372c', at0(x, 0.023, z));
  // cheese that hangs down at the front
  for (const [x, l] of [[-0.02, 0.05], [0.015, 0.08], [0.035, 0.03]]) k.add(new THREE.CapsuleGeometry(0.009, l, 4, 8), CHEESE, at0(x, -l / 2, 0.06 + Math.abs(x)));
});
defineProp('pizzaPeel', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.018, 0.021, 0.78, 10).rotateX(Math.PI / 2), '#b9793f', at0(0, 0, 0.22));
  k.add(softBox(0.4, 0.03, 0.42, 0.35, 14), '#d9a565', at0(0, 0, 0.78));
  k.add(new THREE.BoxGeometry(0.3, 0.004, 0.012), '#b9793f', at0(0, 0.017, 0.72));
  k.add(new THREE.BoxGeometry(0.3, 0.004, 0.012), '#b9793f', at0(0, 0.017, 0.84));
});
defineProp('dipPot', (k, at0) => {
  // origin on the floor
  k.add(new THREE.CylinderGeometry(0.17, 0.13, 0.17, 24), '#fffdf5', at0(0, 0.085, 0));
  k.add(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 24), '#fff3b8', at0(0, 0.167, 0));
  k.add(new THREE.TorusGeometry(0.168, 0.014, 7, 26).rotateX(Math.PI / 2), SAUCE, at0(0, 0.17, 0));
  for (let i = 0; i < 5; i += 1) k.add(new THREE.SphereGeometry(0.014, 7, 5), BASIL, at0(Math.cos(i * 2.4) * 0.08, 0.178, Math.sin(i * 2.4) * 0.08, 1, 0.4, 1));
});
defineProp('topping', (k, at0) => {
  // one slice of sausage, as large as a stool
  k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 30), '#c8372c', at0(0, 0, 0));
  k.add(new THREE.TorusGeometry(0.385, 0.045, 9, 32).rotateX(Math.PI / 2), '#a82a24', at0(0, 0, 0));
  for (let i = 0; i < 14; i += 1) k.add(new THREE.SphereGeometry(0.032, 8, 6), '#f0a08a', at0(Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 0.05, Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), 1.2, 0.3, 0.9));
});
defineProp('pizzaBox', (k, at0) => {
  k.add(softBox(0.56, 0.07, 0.56, 0.08, 10), '#e9d3a8', at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.51, 0.006, 0.51), '#fffdf5', at0(0, 0.035, 0));
});
defineProp('pizzaLid', (k, at0) => {
  // hinged at the back: the origin is the hinge, the lid goes along +z
  k.add(softBox(0.56, 0.026, 0.56, 0.08, 10), '#e9d3a8', at0(0, 0, 0.28));
  k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.006, 28), SAUCE, at0(0, 0.014, 0.28));
  k.add(new THREE.CylinderGeometry(0.135, 0.135, 0.008, 28), CHEESE, at0(0, 0.014, 0.28));
  for (const [x, z] of [[0.05, 0.24], [-0.06, 0.27], [0.01, 0.35]]) k.add(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 14), '#c8372c', at0(x, 0.015, z));
});
const TOPS: readonly PropKind[] = ['topping'];

interface Kit {
  peel: Grip;
  pie: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
const splat = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'splat', (s, v) => {
  s.noise(0.1, 700, 1, 0.6 * v * k, 'lowpass');
  s.sweep(0.12, 900, 200, 2, 0.35 * v * k);
}, 24);

export const margherita: VillainDef = {
  name: STARS.pizza.name,
  page: '작은 피자는 차서 돌려주고, 큰 피자가 굴러오면 옆으로 비킨다. 소스통 줄은 뛰어넘는다. 나무 삽은 받아친다',
  style: 'boss',
  busy: true,
  lines: ['식기 전에 가야 돼요', '문 좀 잡아 주세요'],
  arm: { hp: 40, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#f3cda8', outfit: 'casual', top: '#fffdf5', sleeves: '#fffdf5', bottom: '#3c4258', bare: 'half', hairStyle: 'bun', hair: '#6a3a22', headband: SAUCE, shoes: SAUCE, height: 1.04, width: 1.02, eyes: 0.94,
    wear: (t) => {
      // checked, like the tablecloths
      t.put('chest', shape('mgBib', () => softBox(0.27, 0.3, 0.02, 0.2, 10)), '#fffdf5', 0, 0.86, t.front(0.208));
      t.put('hip', shape('mgSkirt', () => softBox(0.33, 0.22, 0.02, 0.15, 10)), '#fffdf5', 0, 0.56, t.front(0.222));
      const sq = shape('mgSq', () => new THREE.BoxGeometry(0.052, 0.052, 0.008));
      for (let y = 0; y < 5; y += 1) for (let x = 0; x < 5; x += 1) if ((x + y) % 2 === 0) t.put('chest', sq, SAUCE, (x - 2) * 0.052, 0.755 + y * 0.052, t.front(0.2185));
      for (let y = 0; y < 4; y += 1) for (let x = 0; x < 6; x += 1) if ((x + y) % 2 === 0) t.put('hip', sq, SAUCE, (x - 2.5) * 0.052, 0.482 + y * 0.052, t.front(0.2325));
      t.put('hip', shape('mgTie', () => new THREE.TorusGeometry(0.208, 0.016, 7, 26)), '#fffdf5', 0, 0.67, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.88, 1] });
      for (const s of [1, -1]) t.put('chest', shape('mgStrap', () => new THREE.TorusGeometry(0.17, 0.013, 7, 16, Math.PI)), '#fffdf5', s * 0.09, 0.98, 0.02, { r: [0, Math.PI / 2, 0], s: [1.2, 0.8, 1] });
    },
  },
  dress: (n) => {
    const peel = grip(n, 'R', makeProp('pizzaPeel'), 0);
    const pie = makeProp('pizza');
    pie.position.set(0, 0.03, 0.78);
    peel.obj.add(pie);
    kits.set(n, { peel, pie });
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 1.9) * 0.02;
      hand(p, 'R', k, -0.24, 0.9 + w, 0.22);
      hand(p, 'L', k, 0.33, 0.78, 0.1, [1, 0, -0.4]);
      p.to('head', k, 0, Math.sin(t * 0.8) * 0.12, 0.05);
    }, {
      disc: (p, t, u, s) => {
        // a flick off the wood
        const w = s > 0 ? Math.sin(t * 15) : -u;
        hand(p, 'R', 1, -0.12, 0.95 + w * 0.12, 0.32 + w * 0.1);
        hand(p, 'L', 1, 0.12, 0.9 + w * 0.08, 0.36);
        p.to('chest', 1, w * 0.12, -0.2 * w, 0);
      },
      wheel: (p, _, u, s) => {
        const q = s > 0 ? 1 : 0;
        p.to('chest', 1, q ? 0.5 : -0.2 * u, q ? 0.2 : 0.4 * u, 0);
        hand(p, 'L', 1, 0.24, q ? 0.7 : 1.1 * u + 0.6 * (1 - u), q ? 0.46 : 0.1);
        hand(p, 'R', 1, -0.34, 0.9, 0.12);
        foot(p, 'L', 1, 0.14, 0.08, q ? 0.32 : -0.1);
      },
      top: (p, t, u, s) => {
        // sprinkles
        const w = s > 0 ? Math.sin(t * 17) * 0.08 : 0;
        hand(p, 'L', 1, 0.16 + w, 1.05 + 0.42 * u, 0.3, [1, 0, 0.2]);
        hand(p, 'R', 1, -0.34, 0.9, 0.14);
        p.to('head', 1, -0.2 * u, 0, 0);
      },
      dips: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 8) * 0.06 : 0;
        p.to('chest', 1, 0.36 * u, s > 0 ? -0.4 : 0.5 * u, 0);
        hand(p, 'L', 1, s > 0 ? -0.1 : 0.46, 0.68 + w, 0.42);
        hand(p, 'R', 1, -0.34, 0.92, 0.06);
      },
      peel: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.15 * u, 0.6 * u, 0);
          hand(p, 'R', 1, -0.38, 1.08 + 0.2 * u, -0.1 * u, [-1, 0.2, -0.5]);
          hand(p, 'L', 1, -0.12, 1.0, 0.22);
        } else {
          p.to('chest', 1, 0.42, -0.5, 0);
          hand(p, 'R', 1, 0.08, 0.95, 0.46);
          hand(p, 'L', 1, 0.24, 0.9, 0.3);
          foot(p, 'R', 1, -0.12, 0.08, 0.3);
        }
      },
    }, (p, t) => {
      p.to('chest', 1, 0.36, 0, Math.sin(t * 2.4) * 0.1);
      p.to('head', 1, 0.3, 0, 0);
      hand(p, 'R', 1, -0.22, 0.66, 0.3);
      hand(p, 'L', 1, 0.14, 1.32, 0.16, [1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.pizza.name, Math.max(0.012, f.hp / f.max));
    const off = f.state === 'recover' || f.state === 'stagger';
    if (at(n, 'peel')) aimGrip(k.peel, dt, 0, f.state === 'wind' ? 0.8 : 0, f.state === 'wind' ? -0.7 : 1, 26);
    else if (at(n, 'disc')) aimGrip(k.peel, dt, 0, 0.18 + Math.max(0, Math.sin(game.time * 15)) * 0.35, 1, 22);
    else if (off) aimGrip(k.peel, dt, -0.3, -0.35, 1, 10);
    else aimGrip(k.peel, dt, -0.75, 0.62, 0.55, 12);
    k.pie.visible = !at(n, 'peel') && !off && !n.data.none && !n.f?.duel?.due;
    k.pie.rotation.y += dt * 1.6;
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['disc', 1.7, 2.3, 10], ['wheel', 1.7, 1.8, 12], ['top', 1.4, 0, 11], ['dips', p > 1 ? 1.5 : 0.8, 1.6, 12], ['peel', 2.1, 0, 2.6]])) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.2);
    return true;
  },
  moves: (n, game) => [
    volley(n, game, {
      id: 'disc', count: () => 2 + part(n), every: 0.36, wind: 0.72,
      start: () => game.say(n, pick(game, ['주문하신 분', '한 조각 드세요']), 1.1, 'loud'),
      shot: (i) => ({ prop: 'pizza', scale: 0.9, dmg: 6, speed: 9.4, spread: [0, 0.08, -0.08, 0.03, -0.03][i % 5], spin: [0, 13, 0], from: spot(n, -0.05, 1.12, 0.7), onHit: () => {
        splat(n, game);
        puffs(game, game.headPos(null), 6, [CHEESE, SAUCE], { v: 1.4, up: 1, size: 0.05 });
      } }),
    }),
    roll(n, game, {
      id: 'wheel', aim: true, ask: 'side', dmg: 14, rows: () => 1, things: 1, w: 0.6, speed: 7.2, high: 1.2, word: '한 판', push: 8, wind: 1.0,
      start: () => {
        game.say(n, pick(game, ['패밀리 사이즈', '한 판 굴러갑니다']), 1.2, 'loud');
        n.data.none = 1;
      },
      end: () => {
        n.data.none = 0;
      },
      make: () => {
        const g = new THREE.Group();
        const m = makeProp('pizza');
        // on its edge, the axle across the aisle
        m.rotation.z = Math.PI / 2;
        const a = new THREE.Group();
        a.add(m);
        a.scale.setScalar(2.5);
        a.position.y = 0.63;
        g.add(a);
        return g;
      },
      move: (m, _, dt) => {
        m.children[0].rotation.x += dt * 11;
        m.children[0].rotation.z = Math.sin(game.time * 14) * 0.05;
        if (game.rng() < dt * 26) puffs(game, m.position, 1, [CHEESE, SAUCE, '#fffdf5'], { v: 1, up: 2, size: 0.05 });
      },
      each: () => sound(n, game, 'pizzaRoll', (s, v) => s.noise(1.0, 190, 1, 0.7 * v, 'bandpass')),
      next: () => {
        if (part(n) === 1 || n.data.two || game.rng() < 0.45) {
          n.data.two = 0;
          return null;
        }
        n.data.two = 1;
        return 'wheel';
      },
    }),
    rain(n, game, {
      id: 'top', dmg: 11, count: () => 1 + part(n), every: 0.56, sec: 1.0, r: 0.72, wind: 0.7,
      start: () => game.say(n, pick(game, ['토핑 추가요', '페퍼로니 많이']), 1.1, 'loud'),
      fall: (x, z) => {
        const m = stand(n, game, makeProp(TOPS[0]), x, 5, z, 3);
        const roof = (n.room.ceil ?? 3) - 0.3;
        return (q) => {
          m.position.y = 0.06 + (roof - 0.06) * (1 - q ** 2.8);
          m.rotation.set((1 - q) * 0.5, q * 5, 0);
          if (q >= 1) game.later(900, () => m.removeFromParent());
        };
      },
      land: (x, z) => {
        splat(n, game, 1.2);
        puffs(game, new THREE.Vector3(x, 0.15, z), 8, [SAUCE, CHEESE], { v: 2, up: 1.8, size: 0.06 });
      },
    }),
    roll(n, game, {
      id: 'dips', dmg: 9, rows: () => (part(n) === 3 ? 3 : 2), every: 1.0, speed: 5.3, things: 5, word: '찍먹', wind: 0.95,
      start: () => game.say(n, '소스 나가요', 1.1, 'loud'),
      make: () => makeProp('dipPot'),
      move: (m, t, _, i) => {
        m.rotation.z = Math.sin(t * 13 + i) * 0.12;
        m.position.y = n.room.floorAt(m.position.x, m.position.z) + Math.abs(Math.sin(t * 9 + i * 0.7)) * 0.05;
      },
      each: () => sound(n, game, 'pots', (s, v) => {
        for (let i = 0; i < 4; i += 1) s.knock([700 + i * 90, 1500], 0.3 * v, 0.03, i * 0.05);
      }),
    }),
    blow(n, game, { id: 'peel', dmg: 12, reach: 2.4, step: 2.6, word: '탕', wind: 0.72, hit: () => game.audio.wallThud(0.6) }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    loseGrip(n, game, k.peel, { up: 4, away: 1.8, stay: 16 });
    k.pie.visible = false;
    puffs(game, spot(n, 0, 1, 0.1), 14, [CHEESE, SAUCE, BASIL], { v: 2.4, up: 2.4, size: 0.06 });
  },
};

export const margheritaShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const kit = kits.get(n)!;
    kit.peel.obj.visible = false;
    // a box opens, and the whole car knows
    const box = s.put(new THREE.Group());
    box.add(makeProp('pizzaBox'));
    const pie = makeProp('pizza');
    pie.position.y = 0.05;
    pie.scale.setScalar(1.02);
    box.add(pie);
    const lid = makeProp('pizzaLid');
    lid.position.set(0, 0.045, 0.28);
    lid.rotation.y = Math.PI;
    box.add(lid);
    box.position.copy(spot(n, 0, 0.92, 0.5));
    box.rotation.y = n.yaw + Math.PI;
    s.him((p) => {
      hand(p, 'L', 1, 0.24, 0.86, 0.42);
      hand(p, 'R', 1, -0.24, 0.86, 0.42);
      p.to('head', 1, 0.3, 0, 0);
    });
    let said = false;
    yield* see(s, 1.7, [[0.34, 1.62, 1.35], [0, 0.94, 0.5], 40], [[0.18, 1.7, 1.1], [0, 0.95, 0.5], 36], (q) => {
      const o = ease(clamp01((q - 0.18) / 0.4));
      lid.rotation.x = -o * 1.95;
      if (game.rng() < 0.16 * o) puffs(game, spot(n, (game.rng() - 0.5) * 0.4, 1.02, 0.5), 1, ['#fff6e0'], { v: 0.1, up: 0.5, g: -0.4, size: 0.035, life: 0.6 });
      if (o > 0.5 && !said) {
        said = true;
        sound(n, game, 'tada', (e) => [523, 659, 784, 1047].forEach((f, i) => e.tone(f, 0.5, 'triangle', 0.12, undefined, i * 0.07)), 60);
      }
    }, [0.07, 0.02]);
    s.him((p, t) => {
      hand(p, 'L', 1, 0.24, 0.86, 0.42);
      hand(p, 'R', 1, -0.24, 0.86, 0.42);
      p.to('head', 1, -0.05, Math.sin(t * 5) * 0.12, 0);
    });
    game.say(n, '문 좀 잡아 주세요', 1.4, 'loud');
    yield* see(s, 1.35, [[-0.34, 1.26, 1.35], [0, 1.32, 0], 40], [[-0.2, 1.3, 1.2], [0, 1.34, 0], 35]);
    box.removeFromParent();
    kit.peel.obj.visible = true;
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    const k = kits.get(s.n);
    if (k) k.peel.obj.visible = true;
    s.him(null);
    return tall(s, { h: 0.42, look: 1.04 });
  },
  duel: {
    gap: 0.96, last: '식으면 맛없는데', finish: ['bag', 'wall'],
    hold: (s, q) => {
      kits.get(s.n)!.pie.visible = false;
      return shove(q, 1.0, 0.16);
    },
    meet: (s) => splat(s.n, s.game, 0.7),
    won: (s) => {
      const { n, game } = s;
      splat(n, game, 1.2);
      kits.get(n)!.pie.visible = false;
      for (let i = 0; i < 4; i += 1) {
        const m = makeProp('pizzaSlice');
        m.scale.setScalar(1.2);
        m.position.copy(spot(n, 0, 1.1, 0.4));
        game.scene.add(m);
        game.fight.bits.drop(m, n.room, { v: [Math.cos(i * TAU / 4) * 2.4, 3 + game.rng() * 1.5, Math.sin(i * TAU / 4) * 1.6], spin: [5, 6, 3], stay: 10, rest: 0.03, bounce: 0 });
      }
    },
    out: (s) => {
      const h = makeProp('pizza');
      h.scale.set(1.5, 1.5, 1.5);
      h.position.set(0.02, 0.255, 0);
      h.rotation.set(0.14, 0, -0.16);
      s.n.person.head.add(h);
      splat(s.n, s.game, 1.4);
    },
    gold: (s) => {
      // one is allowed
      const m = s.put(makeProp('pizzaSlice'));
      m.scale.setScalar(0.72);
      m.position.set(-0.03, -0.12, 0.38);
      m.rotation.set(0.3, Math.PI, 0);
      s.hero.head.add(m);
    },
  },
  praise: ['냄새 좋다', '한 조각만 주시면 안 돼요?', '저녁은 피자로 해야지'],
  tug: (n, game, q) => {
    puffs(game, spot(n, 0, 1.05, 0.45), 1, [CHEESE], { v: 0.8, up: 1.4, size: 0.05 });
    sound(n, game, 'cheeseTug', (s) => s.sweep(0.08, 500 + q * 500, 900 + q * 900, 3, 0.25));
  },
};
