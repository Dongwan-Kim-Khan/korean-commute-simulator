import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, leap, part, pick, poses, prowl, puffs, see, shove, sound, stand, tall, volley, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, clamp01, ease, foot, grip, hand, loseGrip, sign, spot, WARM, type Grip } from './kit';

/**
 * 빨간 펜의 데이비드. It is nearly there. There is just one little thing.
 *  line    straight through where the player stands, one after the other
 *  again   처음 게 나은데요: every one of them once more, all at the same time
 *  sheet   what was handed in: back to him
 *  stamp   반려, from above
 *  stab    the pen: can be answered
 */
declare module '../../entities/Props' {
  interface PropNames {
    longPen: 1; draftSheet: 1; bigStamp: 1;
  }
}
const RED = '#e8322c';
const PAPER = '#fffdf5';
defineProp('longPen', (k, at0) => {
  // as long as a spear, held at the origin, writes along +z
  k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 16).rotateX(Math.PI / 2), RED, at0(0, 0, 0.22));
  k.add(new THREE.CylinderGeometry(0.0385, 0.0385, 0.2, 16).rotateX(Math.PI / 2), PAPER, at0(0, 0, -0.02));
  k.add(new THREE.CylinderGeometry(0.012, 0.036, 0.14, 16).rotateX(Math.PI / 2), '#2a2d3a', at0(0, 0, 0.75));
  k.add(new THREE.SphereGeometry(0.014, 10, 8), RED, at0(0, 0, 0.825), 0, 0, null, 0.4);
  k.add(new THREE.CylinderGeometry(0.039, 0.039, 0.05, 16).rotateX(Math.PI / 2), '#2a2d3a', at0(0, 0, -0.26));
  k.add(new THREE.BoxGeometry(0.014, 0.014, 0.26), '#d9b45a', at0(0, 0.045, -0.13));
});
defineProp('draftSheet', (k, at0) => {
  k.add(softBox(0.42, 0.56, 0.012, 0.05, 10), PAPER, at0(0, 0, 0));
  for (const z of [0.009, -0.009]) {
    const s = Math.sign(z);
    for (let i = 0; i < 8; i += 1) k.add(new THREE.BoxGeometry(0.31 - (i % 3) * 0.05, 0.013, 0.002), '#9aa0b4', at0(-0.02 * s, 0.17 - i * 0.05, z));
    k.add(new THREE.BoxGeometry(0.2, 0.026, 0.002), '#1d2433', at0(-0.06 * s, 0.232, z));
    // round this, through that, and what is this supposed to be
    k.add(new THREE.TorusGeometry(0.075, 0.008, 6, 26), RED, at0(0.07 * s, 0.1, z * 1.3, 1.25, 0.7, 0.4));
    for (const [x, y, a] of [[-0.02, -0.03, 0.05], [0.02, -0.08, -0.04], [-0.04, -0.13, 0.03]]) k.add(new THREE.BoxGeometry(0.3, 0.011, 0.003), RED, at0(x * s, y, z * 1.3, 1, 1, 1, 0, 0, a * s));
    k.add(new THREE.TorusGeometry(0.034, 0.009, 6, 16, Math.PI * 1.25), RED, at0(0.13 * s, -0.19, z * 1.3, 1, 1, 0.4, 0, 0, -Math.PI * 0.25));
    k.add(new THREE.BoxGeometry(0.014, 0.014, 0.004), RED, at0(0.13 * s, -0.245, z * 1.3));
  }
});
defineProp('bigStamp', (k, at0) => {
  // origin at the face that prints, handle up
  k.add(softBox(0.5, 0.1, 0.34, 0.15, 12), RED, at0(0, 0.05, 0));
  k.add(softBox(0.54, 0.08, 0.38, 0.2, 12), '#7a4a2c', at0(0, 0.13, 0));
  k.add(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 16), '#7a4a2c', at0(0, 0.27, 0));
  k.add(new THREE.SphereGeometry(0.095, 18, 14), '#8f5a34', at0(0, 0.42, 0));
});

// ---- ink on the floor
const STRIP = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ink = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: '#ff3a30', transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false });
WARM.push(() => new THREE.Mesh(STRIP.clone().scale(0.01, 0.01, 0.01), ink()));
interface Line {
  x: number;
  z: number;
  yaw: number;
  l: number;
}
interface Kit {
  pen: Grip;
  stamp: THREE.Object3D;
  /** The ones of the last round. */
  drawn: Line[];
}
const kits = new WeakMap<Npc, Kit>();
const scratch = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'penLine', (s, v) => {
  s.noise(0.16, 2600, 3, 0.35 * v * k, 'bandpass');
  s.sweep(0.16, 1500, 3300, 4, 0.22 * v * k);
}, 24);
const thump = (n: Npc, game: GameApi): void => sound(n, game, 'stampDown', (s, v) => {
  s.knock([110, 210, 420], 0.95 * v, 0.09);
  s.noise(0.05, 900, 1, 0.5 * v);
}, 28);
const HALF = 0.26;
/** A red one across the floor: drawn while it is announced, and then it is meant. */
function strike(n: Npc, game: GameApi, l: Line, sec: number, dmg: number): void {
  const m = stand(n, game, new THREE.Mesh(STRIP, ink()), l.x, 0.022, l.z, sec + 1);
  m.rotation.y = l.yaw;
  const [sx, sz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
  game.fight.mark(n, {
    x: l.x, z: l.z, r: l.l, w: HALF, yaw: l.yaw, sec, dmg, push: 4,
    come: (q) => {
      const e = ease(clamp01(q * 1.9)) * l.l;
      m.scale.set(0.07, 1, Math.max(0.01, e));
      m.position.set(l.x + (sx * e) / 2, 0.022, l.z + (sz * e) / 2);
    },
    land: (hit) => {
      // it goes off along its whole length
      m.scale.set(HALF * 2, 1, l.l);
      const mat = m.material as THREE.MeshBasicMaterial;
      let t = 0;
      const fade = (): void => {
        t += 0.05;
        mat.opacity = 0.92 * (1 - t);
        if (t < 1 && m.parent) game.later(24, fade);
        else m.removeFromParent();
      };
      fade();
      for (let i = 0; i < 6; i += 1) puffs(game, new THREE.Vector3(l.x + sx * l.l * (i / 5), 0.1, l.z + sz * l.l * (i / 5)), 2, [RED, '#ff8a7a'], { v: 0.8, up: 2.4, size: 0.06 });
      scratch(n, game, 1.2);
      if (hit) game.fx.pop('수정', game.headPos(null), 'hit', 1.15);
    },
  });
}
/** From over there, where one can see it, through where they stand. */
function through(n: Npc, x: number, z: number, a: number): Line {
  const to = Math.atan2(x - n.pos.x, z - n.pos.y) + a;
  const [sx, sz] = [Math.sin(to), Math.cos(to)];
  const far = Math.max(3.4, Math.hypot(x - n.pos.x, z - n.pos.y) + 0.6);
  return { x: x - sx * far, z: z - sz * far, yaw: to, l: far + 1.3 };
}

export const david: VillainDef = {
  name: STARS.pen.name,
  page: '바닥에 빨간 줄을 긋는다. 줄에서 벗어나면 된다. 처음 게 낫다고 하면 아까 그은 줄이 한꺼번에 다시 나온다. 원고는 차서 돌려준다',
  style: 'boss',
  busy: true,
  lines: ['거의 다 됐는데요', '여기만 좀 고칠까요'],
  arm: { hp: 42, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#efc6a0', outfit: 'casual', top: '#2b3044', sleeves: PAPER, bottom: '#2b3044', hairStyle: 'twoblock', hair: '#23212a', shoes: '#1d1c22', tie: RED, glasses: true, height: 1.09, width: 1.0, eyes: 0.76,
    wear: (t) => {
      // a waistcoat, garters round the sleeves, and four more in the pocket
      t.put('chest', shape('dvShirt', () => softBox(0.13, 0.2, 0.02, 0.3, 10)), PAPER, 0, 0.98, t.front(0.196));
      for (const y of [0.74, 0.81, 0.88]) t.put('chest', shape('dvBtn', () => new THREE.SphereGeometry(0.012, 8, 6)), '#d9b45a', 0.012, y, t.front(0.212));
      for (const s of ['L', 'R'] as const) t.put(`ua${s}`, shape('dvGarter', () => new THREE.TorusGeometry(0.062, 0.011, 7, 18)), '#23252e', 0, 0.88, 0, { r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 4; i += 1) t.put('chest', shape('dvPen', () => new THREE.CylinderGeometry(0.009, 0.009, 0.1, 8)), i % 2 ? '#2f6fd0' : RED, 0.075 + i * 0.022, 0.96, t.front(0.205), { r: [0, 0, 0.05 - i * 0.04] });
      t.put('chest', shape('dvPocket', () => softBox(0.1, 0.07, 0.02, 0.3, 8)), '#3a4058', 0.108, 0.915, t.front(0.205));
    },
  },
  dress: (n) => {
    const pen = grip(n, 'R', makeProp('longPen'), 0);
    const stamp = makeProp('bigStamp');
    stamp.visible = false;
    stamp.scale.setScalar(1.15);
    n.person.chest.add(stamp);
    kits.set(n, { pen, stamp, drawn: [] });
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 1.4) * 0.02;
      hand(p, 'R', k, -0.24, 0.88 + w, 0.26);
      hand(p, 'L', k, 0.1, 1.06 + w, 0.3, [1, -0.6, 0]);
      p.to('head', k, 0.1, Math.sin(t * 0.8) * 0.14, -0.08);
    }, {
      line: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 10) : -u;
        hand(p, 'R', 1, -0.1 + w * 0.3, 0.92 + Math.abs(w) * 0.16, 0.42);
        hand(p, 'L', 1, 0.34, 0.86, 0.06, [1, 0, -0.4]);
        p.to('chest', 1, 0.14, w * 0.4, 0);
      },
      again: (p, t, u, s) => {
        // thinks about it. No.
        const q = s > 0 ? 1 : u;
        hand(p, 'L', 1, 0.3, 1.15 + 0.2 * q, 0.2, [1, 0, 0]);
        hand(p, 'R', 1, -0.3, 1.0 + 0.45 * q, 0.16, [-1, 0, 0]);
        p.to('head', 1, -0.16 * q, Math.sin(t * 4) * 0.2, 0);
        p.to('chest', 1, -0.16 * q, 0, 0);
      },
      sheet: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 16) : -u;
        hand(p, 'L', 1, 0.16, 1.02 + w * 0.12, 0.3 + w * 0.14);
        hand(p, 'R', 1, -0.36, 0.86, 0.1);
        p.to('chest', 1, w * 0.1, 0.25 * w, 0);
      },
      stamp: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        const down = s > 0.86 ? 1 : 0;
        for (const [l, e] of [['L', 1], ['R', -1]] as const) hand(p, l, 1, e * 0.09, down ? 0.5 : 0.9 + 0.56 * q, down ? 0.42 : 0.24);
        p.to('chest', 1, down ? 0.7 : -0.26 * q, 0, 0);
      },
      stab: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, 0.05, 0.6 * u, 0);
          hand(p, 'R', 1, -0.32, 0.98, -0.16 * u, [-1, 0, -1]);
          hand(p, 'L', 1, -0.02, 0.98, 0.3);
          foot(p, 'L', 1, 0.12, 0.08, 0.2);
        } else {
          p.to('chest', 1, 0.3, -0.6, 0);
          hand(p, 'R', 1, 0.02, 0.98, 0.47);
          hand(p, 'L', 1, 0.36, 0.86, -0.1);
          foot(p, 'R', 1, -0.1, 0.08, 0.34);
        }
      },
    }, (p, t) => {
      // rubs the bridge of his nose
      p.to('chest', 1, 0.3, 0, 0);
      p.to('head', 1, 0.36, 0, Math.sin(t * 2) * 0.06);
      hand(p, 'L', 1, 0.03, 1.3, 0.26, [1, -0.4, 0]);
      hand(p, 'R', 1, -0.26, 0.64, 0.2);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.pen.name, Math.max(0.012, f.hp / f.max));
    const st = at(n, 'stamp');
    k.stamp.visible = st;
    if (st) k.stamp.position.set(0, f.state === 'strike' && f.t > 0.52 ? -0.36 : 0.14 + 0.5 * n.person.windup, 0.36);
    k.pen.obj.visible = !st && !n.data.none;
    if (at(n, 'line')) aimGrip(k.pen, dt, Math.sin(game.time * 10) * 0.6, -0.75, 1, 20);
    else if (at(n, 'stab')) aimGrip(k.pen, dt, 0, 0, 1, 30);
    else if (at(n, 'again')) aimGrip(k.pen, dt, 0, 1, 0.15, 14);
    else if (f.state === 'recover' || f.state === 'stagger') aimGrip(k.pen, dt, -0.4, -0.7, 0.6, 10);
    else aimGrip(k.pen, dt, -0.5, 0.9, 0.35, 12);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const k = kits.get(n)!;
    if (choose(n, game, d, [['line', 1.8, 0, 11], ['sheet', 1.4, 2.3, 10], ['stamp', 1.4, 0, 6.5], ['stab', 2.1, 0, 2.7]])) return true;
    // the last word is never the last one
    if (k.drawn.length > 0 && n.data.redo && n.f!.cool <= 0 && game.fight.go(n, 'again')) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.1);
    return true;
  },
  moves: (n, game) => [
    {
      id: 'line', ask: 'side', area: null, still: false, wind: 0.7, strike: 4, recover: 0.8, cool: [0.6, 1.2], near: 0, far: 11,
      start: () => game.say(n, pick(game, ['여기 줄 좀', '이 문장 빼고요', '이것만 고치면 돼요']), 1.2, 'loud'),
      act: (_, __, dt, first) => {
        const f = n.f!;
        const k = kits.get(n)!;
        if (first) k.drawn.length = 0;
        const c = 1 + part(n);
        const every = 0.52;
        game.fight.aimAt(n, dt, 6);
        const i = Math.floor(f.t / every);
        if (i >= f.shots - 1 && f.shots <= c) {
          f.shots += 1;
          const { pos, vel } = game.player;
          const q = i % 2 ? 0.3 : 0;
          const l = through(n, pos.x + vel.x * q, pos.y + vel.y * q, (i % 2 ? 1 : -1) * (0.1 + game.rng() * 0.3));
          k.drawn.push(l);
          strike(n, game, l, 0.95, 10);
          scratch(n, game);
        }
        return f.t > every * (c - 0.4);
      },
      next: () => {
        n.data.redo = 1;
        return part(n) > 1 && game.rng() < 0.75 ? 'again' : null;
      },
    },
    {
      id: 'again', ask: 'side', area: null, silent: true, wind: 0.75, strike: 1.5, recover: 1.1, cool: [0.8, 1.5], near: 0, far: 14,
      start: () => {
        n.data.redo = 0;
        game.say(n, pick(game, ['처음 게 나은데요', '아까 게 더 낫네요', '원래대로 해 주세요']), 1.6, 'loud');
      },
      act: (_, __, ___, first) => {
        const k = kits.get(n)!;
        if (first) {
          for (const l of k.drawn) strike(n, game, l, 1.1, 10);
          scratch(n, game, 1.3);
          k.drawn.length = 0;
        }
        return n.f!.t > 1.2;
      },
    },
    volley(n, game, {
      id: 'sheet', count: () => 2 + part(n), every: 0.36, wind: 0.7,
      start: () => game.say(n, pick(game, ['다시 봐 주세요', '의견 드렸어요']), 1.2, 'loud'),
      shot: (i) => ({ prop: 'draftSheet', scale: 0.95, dmg: 6, speed: 8.8, spread: [0, 0.08, -0.08, 0.04, -0.04][i % 5], spin: [1.5, 0, 8], from: spot(n, 0.2, 1.15, 0.4) }),
    }),
    leap(n, game, {
      id: 'stamp', dmg: 13, r: 1.05, high: 0.6, word: '반려',
      start: () => game.say(n, '반려', 1, 'loud'),
      land: () => {
        thump(n, game);
        const to = spot(n, 0, 0, 0.35);
        const m = stand(n, game, sign('반려', 0.9, 0.5, { bg: PAPER, ink: RED, edge: RED }), to.x, 0.025, to.z, 5);
        m.rotation.set(-Math.PI / 2, 0, n.yaw + Math.PI, 'YXZ');
        m.rotation.set(-Math.PI / 2, n.yaw + Math.PI, 0.12, 'YXZ');
        game.fx.pop('쾅', spot(n, 0, 1.3, 0.4), 'snap', 1.3);
      },
    }),
    blow(n, game, { id: 'stab', dmg: 12, reach: 2.5, step: 3.4, fan: 0.4, word: '빨간펜', wind: 0.68, hit: () => scratch(n, game) }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    k.stamp.visible = false;
    k.pen.obj.visible = true;
    loseGrip(n, game, k.pen, { up: 4.5, away: 1.8, stay: 16 });
    for (let i = 0; i < 8; i += 1) {
      const m = makeProp('draftSheet');
      m.scale.setScalar(0.62);
      m.position.copy(spot(n, (game.rng() - 0.5) * 0.5, 1.2 + game.rng() * 0.4, 0));
      game.scene.add(m);
      game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 3.5, 2.5 + game.rng() * 2.5, (game.rng() - 0.5) * 3], spin: [3, 5, 4], stay: 14, rest: 0.02, bounce: 0, flat: [-Math.PI / 2, game.rng() * 6] });
    }
  },
};

export const davidShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    // somebody's evening, and what becomes of it
    const page = s.put(new THREE.Group());
    page.add(makeProp('draftSheet'));
    page.position.copy(spot(n, 0, 1.12, 0.56));
    page.rotation.set(-0.5, n.yaw, 0, 'YXZ');
    s.him((p, t) => {
      const w = Math.sin(t * 13) * 0.05;
      hand(p, 'L', 1, 0.24, 1.06, 0.44);
      hand(p, 'R', 1, -0.2 + w, 1.2, 0.34);
      p.to('head', 1, 0.36, 0, 0);
    });
    let k = 0;
    yield* see(s, 1.35, [[0.2, 1.42, 1.35], [0, 1.12, 0.55], 38], [[0.06, 1.36, 1.2], [0, 1.12, 0.55], 32], (q) => {
      if (q * 5 > k) {
        k += 1;
        scratch(n, game);
        puffs(game, spot(n, (game.rng() - 0.5) * 0.3, 1.1 + game.rng() * 0.15, 0.6), 2, [RED], { v: 0.6, up: 1, size: 0.035 });
      }
    }, [0.06, 0.02]);
    page.removeFromParent();
    s.him((p, t) => {
      hand(p, 'L', 1, 0.14, 1.08, 0.32, [1, -0.6, 0]);
      hand(p, 'R', 1, -0.34, 0.8, 0.2);
      p.to('head', 1, 0.06, Math.sin(t * 2) * 0.06, -0.06);
    });
    game.say(n, '거의 다 됐는데요', 1.4, 'loud');
    yield* see(s, 1.4, [[-0.34, 1.36, 1.25], [0, 1.4, 0], 38], [[-0.2, 1.38, 1.08], [0, 1.42, 0], 32]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    return tall(s, { h: 0.42, look: 1.1 });
  },
  duel: {
    gap: 1.0, last: '한 번만 더 고칠게요', finish: ['flurry', 'throw'],
    hold: (_, q) => shove(q, 1.0, 0.18),
    meet: (s) => scratch(s.n, s.game),
    won: (s) => {
      const { n, game } = s;
      // ink
      puffs(game, spot(n, 0, 1.1, 0.4), 22, [RED, '#ff6a5a'], { v: 2.8, up: 2.4, size: 0.07 });
      scratch(n, game, 1.4);
      for (let i = 0; i < 3; i += 1) {
        const m = makeProp('draftSheet');
        m.scale.setScalar(0.6);
        m.position.copy(spot(n, 0, 1.2, 0.3));
        game.scene.add(m);
        game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, 3, (game.rng() - 0.5) * 3], spin: [3, 5, 4], stay: 10, rest: 0.02, bounce: 0, flat: [-Math.PI / 2, game.rng() * 6] });
      }
    },
    out: (s) => {
      // that is that
      const c = sign('확정', 0.26, 0.13, { bg: RED, ink: PAPER, edge: PAPER });
      c.position.set(0, 0.125, 0.262);
      c.rotation.set(-0.42, 0, 0.1);
      s.n.person.head.add(c);
      thump(s.n, s.game);
    },
    gold: (s) => {
      const c = s.put(sign('최종', 0.24, 0.13, { bg: PAPER, ink: RED, edge: RED }));
      c.position.set(0, 0.165, 0.262);
      c.rotation.set(-0.42, 0, 0.1);
      s.hero.head.add(c);
      thump(s.n, s.game);
    },
  },
  praise: ['우리 팀장님인 줄', '저도 하나 고쳐 주세요', '최종은 최종이죠'],
  tug: (n, game, q) => sound(n, game, 'penTug', (s) => s.sweep(0.07, 1100 + q * 1200, 1900 + q * 1500, 4, 0.22)),
};
