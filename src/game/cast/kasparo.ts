import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { Loose } from '../Loose';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, leap, part, pick, poses, prowl, puffs, rain, roll, runs, see, shove, sound, stand, tall, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, clamp01, ease, foot, grip, hand, loseGrip, sign, spot, WARM, type Grip } from './kit';

/**
 * 장기판의 카스파로. The car is his board, and everybody in it stands on somebody's square.
 *  cha      車, straight down the side the player is on
 *  po       包, over everything, and it stays where it has come down: to be kicked
 *  ma       馬, himself
 *  jol      卒, a row of them, and they do not turn back
 *  janggun  the board: whoever answers it says 멍군
 *  flip     when he is losing, there is no board any more
 */
declare module '../../entities/Props' {
  interface PropNames {
    janggiPiece: 1; janggiBoard: 1;
  }
}
const WOOD = '#f1dcae';
const LINE = '#6a4524';
const CHO = '#1f8a4a';
const HAN = '#d8322a';
defineProp('janggiPiece', (k, at0) => {
  // eight sides, half a metre from the middle to a corner, stands on one side and shows its face along +z
  const g = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2);
  k.add(g, WOOD, at0(0, 0, 0));
  for (const s of [1, -1]) k.add(new THREE.CylinderGeometry(s > 0 ? 0.44 : 0.5, s > 0 ? 0.5 : 0.44, 0.05, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), '#e6c88c', at0(0, 0, s * 0.125));
});
defineProp('janggiBoard', (k, at0) => {
  k.add(softBox(0.64, 0.7, 0.06, 0.1, 12), '#dba85c', at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.006, 0.7, 0.062), '#8a5a2c', at0(0, 0, 0));
  for (let i = 0; i < 9; i += 1) k.add(new THREE.BoxGeometry(0.006, 0.6, 0.004), LINE, at0(-0.272 + i * 0.068, 0, 0.032));
  for (let i = 0; i < 10; i += 1) k.add(new THREE.BoxGeometry(0.55, 0.006, 0.004), LINE, at0(0, -0.3 + i * 0.0667, 0.032));
  for (const y of [-0.233, 0.233]) for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.006, 0.19, 0.004), LINE, at0(0, y, 0.0325, 1, 1, 1, 0, 0, s * 0.795));
});
const OCT = new THREE.CircleGeometry(0.43, 8, Math.PI / 8);
const FONT = "'Batang','AppleMyungjo','Noto Serif KR',serif";
/** One of them, r metres from the middle to a corner; `flat` = lying on its back. The origin is its middle. */
function piece(ch: string, red: boolean, r: number, flat = false): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Group();
  b.add(makeProp('janggiPiece'));
  const { material } = sign(ch, 1, 1, { bg: '#f7e6c0', ink: red ? HAN : CHO, font: FONT });
  for (const s of [0, 1]) {
    const m = new THREE.Mesh(OCT, material);
    m.position.z = s ? -0.153 : 0.153;
    m.rotation.y = s * Math.PI;
    b.add(m);
  }
  b.scale.setScalar(r * 2);
  if (flat) b.rotation.set(-Math.PI / 2, 0, 0);
  g.add(b);
  return g;
}
// ---- the floor is a board
const SQ = 0.62;
let gridTex: THREE.CanvasTexture | null = null;
function gridMat(): THREE.MeshBasicMaterial {
  if (!gridTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(219,168,92,0.20)';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,214,140,0.85)';
    g.lineWidth = 6;
    g.strokeRect(0, 0, 128, 128);
    gridTex = new THREE.CanvasTexture(c);
    gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
    gridTex.colorSpace = THREE.SRGBColorSpace;
    gridTex.anisotropy = 8;
  }
  return new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false });
}
const FLOOR = ((): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(SQ * 16, SQ * 4).rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 16, uv.getY(i) * 4);
  return g;
})();
WARM.push(() => {
  const m = new THREE.Mesh(FLOOR, gridMat());
  m.scale.setScalar(0.01);
  return m;
});

interface Kit {
  board: Grip;
  grid: THREE.Mesh | null;
  /** The ones that have come down and lie about. */
  lie: Loose[];
}
const kits = new WeakMap<Npc, Kit>();
const clack = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'janggiClack', (s, v) => {
  s.knock([620, 1240, 2100], 0.75 * v * k, 0.045);
  s.noise(0.03, 1700, 1.2, 0.35 * v * k);
}, 26);
/** It has come down, and there it lies. */
function rest(n: Npc, game: GameApi, k: Kit, ch: string, r: number, x: number, z: number): void {
  const h = r * 0.6;
  const l = game.fight.things.put(piece(ch, false, r, true), n.room, x, z, { rx: r * 0.9, rz: r * 0.9, h, way: 'slide', speed: 9, drag: 3, dmg: 3.2, noise: 'soft', onKick: () => void clack(n, game, 0.8) }, (game.rng() - 0.5) * 0.8);
  k.lie.push(l);
  if (k.lie.length <= 3) return;
  const old = k.lie.shift()!;
  if (old.gone) return;
  const m = game.fight.things.take(old);
  game.fx.puff(m.position, 5);
  m.removeFromParent();
}

export const kasparo: VillainDef = {
  name: STARS.janggi.name,
  page: '바닥을 장기판으로 쓴다. 車는 옆으로 피하고 卒은 뛰어넘는다. 떨어진 包는 그 자리에 남으니까 발로 차서 돌려준다. 장군 소리에는 받아쳐서 멍군',
  style: 'boss',
  busy: true,
  lines: ['훈수 두지 마세요', '한 수만 더 두고'],
  arm: { hp: 42, guard: true, ring: 3.2, sight: 14, soft: 0.42 },
  look: {
    skin: '#ecc39c', outfit: 'casual', top: '#c8b48a', sleeves: '#3f6fa8', bottom: '#4a4238', hairStyle: 'cap', hat: '#7a5a3a', hair: '#3a3430', shoes: '#3a2f2a', height: 1.06, width: 1.07, eyes: 0.9, glasses: true,
    wear: (t) => {
      // a vest with a pocket for everything
      for (const [x, y] of [[0.1, 0.98], [-0.1, 0.98], [0.11, 0.79], [-0.11, 0.79]]) {
        t.put('chest', shape('ksPocket', () => softBox(0.11, 0.1, 0.035, 0.35, 10)), '#b39d70', x, y, t.front(0.205));
        t.put('chest', shape('ksFlap', () => softBox(0.115, 0.03, 0.045, 0.4, 8)), '#8f7b52', x, y + 0.04, t.front(0.207));
      }
      t.put('chest', shape('ksZip', () => new THREE.BoxGeometry(0.018, 0.42, 0.012)), '#5f5238', 0, 0.86, t.front(0.215));
      // two that he has taken already
      for (const [x, c] of [[0.1, HAN], [-0.1, CHO]] as const) t.put('chest', shape('ksPiece', () => new THREE.CylinderGeometry(0.034, 0.034, 0.03, 8)), c, x, 1.045, t.front(0.215), { r: [Math.PI / 2 - 0.2, 0, 0] });
      t.put('hip', shape('ksBelt', () => new THREE.TorusGeometry(0.205, 0.018, 8, 24)), '#5a3a20', 0, 0.655, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.88, 1] });
    },
  },
  dress: (n) => {
    const board = grip(n, 'L', makeProp('janggiBoard'), 0);
    board.obj.scale.setScalar(0.92);
    kits.set(n, { board, grid: null, lie: [] });
    poses(n, (p, t, k) => {
      // thinks: a hand at the chin
      const w = Math.sin(t * 1.3) * 0.02;
      hand(p, 'R', k, -0.07, 1.16 + w, 0.27, [-1, -0.7, 0]);
      hand(p, 'L', k, 0.24, 0.84, 0.3);
      p.to('head', k, 0.12, Math.sin(t * 0.8) * 0.12, 0.08);
      p.to('chest', k, 0.05, 0, 0);
    }, {
      cha: (p, _, u, s) => {
        const q = s > 0 ? 1 : u;
        // a push along the board
        p.to('chest', 1, s > 0 ? 0.55 : -0.1, s > 0 ? 0.35 : -0.4 * q, 0);
        hand(p, 'R', 1, -0.16, s > 0 ? 0.62 : 0.8, s > 0 ? 0.5 : -0.1);
        hand(p, 'L', 1, 0.34, 0.9, 0.1);
        foot(p, 'R', 1, -0.14, 0.08, s > 0 ? 0.3 : -0.16);
      },
      po: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 11) * 0.12 : 0;
        hand(p, 'R', 1, -0.2, 1.05 + 0.5 * u + w, 0.26, [-1, 0, 0.3]);
        hand(p, 'L', 1, 0.3, 0.86, 0.26);
        p.to('chest', 1, -0.2 * u - w * 0.4, 0, 0);
        p.to('head', 1, -0.24 * u, 0, 0);
      },
      jol: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 9) * 0.05 : 0;
        // the same with the whole arm
        p.to('chest', 1, 0.3 * u, s > 0 ? 0.5 : -0.5 * u, 0);
        hand(p, 'R', 1, s > 0 ? 0.12 : -0.46, 0.66 + w, 0.42);
        hand(p, 'L', 1, 0.36, 0.92, 0.04);
      },
      ma: (p, _, u, s) => {
        const q = s > 0 ? Math.sin(Math.min(1, s * 1.1) * Math.PI) : 0;
        p.to('chest', 1, 0.3 * u - 0.3 * q, 0, 0);
        for (const [l, e] of [['L', 1], ['R', -1]] as const) {
          p.to(`th${l}`, q, e > 0 ? -1.3 : 0.6, 0, e * 0.1);
          p.to(`sh${l}`, q, 1.2, 0, 0);
          hand(p, l, 1, e * 0.3, 0.9 + 0.3 * q, 0.28);
        }
      },
      janggun: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.2 * u, -0.5 * u, 0);
          hand(p, 'L', 1, 0.24, 1.0 + 0.45 * u, -0.05 * u, [1, 0.2, -0.4]);
        } else {
          p.to('chest', 1, 0.6, 0.35, 0);
          hand(p, 'L', 1, 0.02, 0.86, 0.47);
          foot(p, 'R', 1, -0.12, 0.08, 0.3);
        }
        hand(p, 'R', 1, -0.34, 0.9, 0.1);
      },
      flip: (p, _, u, s) => {
        // both hands under it
        const q = s > 0 ? 1 : 0;
        p.to('chest', 1, q ? -0.36 : 0.6 * u, 0, 0);
        hand(p, 'L', 1, 0.22, q ? 1.5 : 0.7, q ? 0.2 : 0.42);
        hand(p, 'R', 1, -0.22, q ? 1.5 : 0.7, q ? 0.2 : 0.42);
        foot(p, 'L', 1, 0.16, 0.07, 0.2);
        foot(p, 'R', 1, -0.16, 0.07, -0.2);
      },
    }, (p, t) => {
      // one back, please
      p.to('chest', 1, 0.4, 0, 0);
      p.to('head', 1, 0.4, Math.sin(t * 4) * 0.2, 0);
      hand(p, 'R', 1, -0.14, 1.34, 0.18, [-1, 0.2, 0]);
      hand(p, 'L', 1, 0.24, 0.72, 0.28);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    const want = f.awake && f.state !== 'ko' ? 1 : 0;
    if (want && !k.grid) {
      k.grid = stand(n, game, new THREE.Mesh(FLOOR, gridMat()), n.room.minX + SQ * 8 + Math.max(0, Math.min(n.room.maxX - n.room.minX - SQ * 16, n.pos.x - n.room.minX - SQ * 8)), 0.016, (n.room.minZ + n.room.maxZ) / 2, 900, true);
      k.grid.renderOrder = 1;
    }
    if (k.grid) {
      const m = k.grid.material as THREE.MeshBasicMaterial;
      m.opacity += (want * 0.62 - m.opacity) * (1 - Math.exp(-dt * 3));
      if (!want && m.opacity < 0.02) {
        k.grid.removeFromParent();
        k.grid = null;
      }
    }
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.janggi.name, Math.max(0.012, f.hp / f.max));
    // whoever answers it has said it
    if (at(n, 'janggun', 'strike')) n.data.jg = game.time;
    if (f.state === 'stagger' && game.time - (n.data.jg ?? -9) < 0.6) {
      n.data.jg = -9;
      game.fx.pop('멍군', game.headPos(null), 'good', 1.4);
      clack(n, game);
    }
    if (at(n, 'janggun')) aimGrip(k.board, dt, 0, f.state === 'wind' ? 1 : 0.1, f.state === 'wind' ? -0.3 : 1, 26);
    else if (at(n, 'flip')) aimGrip(k.board, dt, 0, f.state === 'wind' ? -0.2 : 1, f.state === 'wind' ? 1 : -0.6, 20);
    else aimGrip(k.board, dt, -0.12, 0.42, 1, 12);
    k.board.obj.visible = !n.data.flipped;
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['cha', 1.7, 1.6, 12], ['po', 1.5, 0, 11], ['ma', 1.2, 1.8, 6.5], ['jol', p > 1 ? 1.5 : 0.8, 1.6, 12], ['janggun', 2.1, 0, 2.5], ['flip', p === 3 ? 1.9 : 0, 0, 11]])) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.0);
    return true;
  },
  moves: (n, game) => [
    roll(n, game, {
      id: 'cha', aim: true, ask: 'side', dmg: 14, rows: () => 1, things: 1, w: 0.62, speed: 7.4, high: 1.25, word: '차', push: 9, wind: 0.95, cool: [0.4, 1],
      start: () => game.say(n, pick(game, ['차 나갑니다', '차 받으세요']), 1.1, 'loud'),
      make: () => {
        const m = piece('車', true, 0.6);
        m.children[0].position.y = 0.555;
        return m;
      },
      move: (m, t, dt) => {
        m.children[0].rotation.z = Math.sin(t * 30) * 0.03;
        if (game.rng() < dt * 40) game.fx.landDust(new THREE.Vector3(m.position.x, 0.05, m.position.z), 2, 2);
      },
      each: () => {
        clack(n, game);
        sound(n, game, 'chaRoll', (s, v) => s.noise(0.9, 240, 1.2, 0.6 * v, 'bandpass'));
      },
      next: () => {
        if (part(n) === 1 || n.data.two || game.rng() < 0.4) {
          n.data.two = 0;
          return null;
        }
        n.data.two = 1;
        return 'cha';
      },
    }),
    rain(n, game, {
      id: 'po', dmg: 12, count: () => 1 + part(n), every: 0.66, sec: 1.05, r: 0.8, wind: 0.75, cool: [0.4, 1],
      start: () => game.say(n, pick(game, ['포는 넘어갑니다', '포 떴다']), 1.1, 'loud'),
      fall: (x, z) => {
        const m = stand(n, game, piece('包', false, 0.42, true), x, 6, z, 3);
        m.rotation.y = game.camYaw + Math.PI;
        const roof = (n.room.ceil ?? 3) - 0.3;
        return (q) => {
          m.position.y = 0.13 + (roof - 0.13) * (1 - q ** 3);
          if (q >= 1) m.removeFromParent();
        };
      },
      land: (x, z) => {
        clack(n, game, 1.2);
        game.audio.wallThud(0.8);
        game.feel.addTrauma(0.22);
        game.fx.landDust(new THREE.Vector3(x, 0.05, z), 10, 2.6);
        rest(n, game, kits.get(n)!, '包', 0.42, x, z);
        game.hint('janggiKick', '{hit} 차기', { dur: 3 });
      },
    }),
    leap(n, game, {
      id: 'ma', dmg: 11, r: 1.0, high: 0.5, wave: '#ffd68c', word: '마',
      start: () => game.say(n, '마 뜁니다', 1, 'loud'),
      land: () => clack(n, game),
    }),
    roll(n, game, {
      id: 'jol', dmg: 9, rows: () => (part(n) === 3 ? 3 : 2), every: 0.95, speed: 5.2, things: 5, word: '졸', wind: 0.95,
      start: () => game.say(n, pick(game, ['졸들 앞으로', '한 칸씩']), 1.1, 'loud'),
      make: () => {
        const m = piece('卒', false, 0.2);
        m.children[0].position.y = 0.185;
        return m;
      },
      move: (m, t, _, i) => {
        const h = Math.abs(Math.sin(t * 10 + i * 0.2));
        m.children[0].position.y = 0.185 + h * 0.08;
        m.children[0].rotation.x = (1 - h) * 0.12;
      },
      each: () => {
        for (let i = 0; i < 5; i += 1) game.later(i * 45, () => clack(n, game, 0.4));
      },
    }),
    blow(n, game, {
      id: 'janggun', dmg: 13, reach: 2.2, step: 3, word: '장군', wind: 0.74, cool: [0.4, 1],
      start: () => game.say(n, '장군', 0.8, 'loud'),
      hit: () => clack(n, game, 1.2),
    }),
    rain(n, game, {
      id: 'flip', dmg: 9, count: () => 6, every: 0.36, sec: 1.15, r: 0.62, wind: 0.95, recover: 1.5,
      start: () => {
        game.say(n, pick(game, ['안 둬', '무효']), 1.1, 'loud');
        n.data.flipped = 0;
      },
      fall: (x, z, i) => {
        if (i === 0) {
          // up it goes, with everything on it
          n.data.flipped = 1;
          game.audio.wallThud(1);
          game.feel.addTrauma(0.3);
          const b = makeProp('janggiBoard');
          b.position.copy(spot(n, 0, 1.2, 0.5));
          game.scene.add(b);
          game.fight.bits.drop(b, n.room, { v: [n.f!.dx * -1.5, 3.4, (game.rng() - 0.5)], spin: [9, 2, 1], stay: 5, rest: 0.04, bounce: 0.3, flat: [-Math.PI / 2, 0.4] });
          puffs(game, spot(n, 0, 1.4, 0.4), 12, [WOOD, CHO, HAN], { v: 3, up: 3, size: 0.07 });
        }
        const m = stand(n, game, piece(['象', '士', '馬', '兵', '漢', '楚'][i % 6], i % 2 === 0, 0.28), x, 5, z, 3);
        const roof = (n.room.ceil ?? 3) - 0.3;
        const a = game.rng() * 6;
        return (q) => {
          m.position.y = 0.1 + (roof - 0.1) * (1 - q ** 2.6);
          m.rotation.set(a + q * 9, a, q * 4);
          if (q >= 1) m.removeFromParent();
        };
      },
      land: (x, z) => {
        clack(n, game, 0.9);
        game.fx.landDust(new THREE.Vector3(x, 0.05, z), 6, 2);
      },
      end: () => {
        n.data.flipped = 0;
      },
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    n.data.flipped = 0;
    if (!n.data.collar) loseGrip(n, game, k.board, { up: 4, away: 1.8, stay: 16 });
    for (let i = 0; i < 9; i += 1) {
      const m = piece(['象', '士', '馬', '兵', '漢', '楚', '卒', '包', '車'][i], i % 2 === 0, 0.13);
      m.position.copy(spot(n, (game.rng() - 0.5) * 0.4, 1.1, 0));
      game.scene.add(m);
      game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 5, 2.5 + game.rng() * 3, (game.rng() - 0.5) * 3.5], spin: [6, 5, 7], stay: 12, rest: 0.04, bounce: 0.35 });
    }
  },
};

export const kasparoShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const k = kits.get(n)!;
    k.board.obj.visible = false;
    // a hand, a board, a move
    const b = s.put(makeProp('janggiBoard'));
    b.position.copy(spot(n, 0, 0.86, 0.52));
    b.rotation.set(-Math.PI / 2 + 0.25, n.yaw + Math.PI, 0, 'YXZ');
    const on: THREE.Object3D[] = [];
    [['車', 0.13, 0.16, true], ['馬', -0.07, 0.03, false], ['卒', 0.2, -0.1, false], ['士', -0.2, 0.2, true]].forEach(([c, x, y, r]) => {
      const p = piece(c as string, r as boolean, 0.05);
      p.position.set(x as number, y as number, 0.045);
      b.add(p);
      on.push(p);
    });
    const last = piece('包', false, 0.062);
    b.add(last);
    s.him((p, t) => {
      const q = clamp01(n.data.show ?? 0);
      hand(p, 'R', 1, -0.05, 1.12 - 0.2 * ease(q), 0.42 + 0.06 * q);
      hand(p, 'L', 1, 0.34, 0.82, 0.42);
      p.to('head', 1, 0.35, 0, Math.sin(t) * 0.05);
    });
    let hit = false;
    yield* see(s, 1.35, [[0.32, 1.36, 0.95], [0, 0.9, 0.5], 44], [[0.2, 1.3, 0.9], [0, 0.9, 0.5], 38], (q) => {
      const d = clamp01((q - 0.35) / 0.22);
      n.data.show = d;
      last.position.set(-0.03, -0.12, 0.05 + 0.24 * (1 - ease(d)));
      if (d < 1 || hit) return;
      hit = true;
      clack(n, game, 1.4);
      game.feel.addTrauma(0.28);
      game.fx.pop('탁', spot(n, 0, 1.2, 0.5), 'snap', 1.2);
    }, [0.09, 0.03]);
    n.data.show = 0;
    b.removeFromParent();
    k.board.obj.visible = true;
    s.him((p) => {
      hand(p, 'R', 1, -0.1, 1.2, 0.32, [-1, -0.6, 0]);
      hand(p, 'L', 1, 0.26, 0.84, 0.3);
      p.to('head', 1, 0.16, 0, 0);
    });
    // over the glasses
    game.say(n, '훈수 두지 마세요', 1.3, 'loud');
    yield* see(s, 1.3, [[-0.32, 1.34, 1.2], [0, 1.38, 0], 38], [[-0.2, 1.36, 1.05], [0, 1.4, 0], 32]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    return tall(s, { h: 0.42, look: 1.06 });
  },
  duel: {
    gap: 1.0, last: '한 수만 물러 주세요', finish: ['axe', 'throw'],
    hold: (_, q) => shove(q, 1.0, 0.22),
    meet: (s) => clack(s.n, s.game),
    won: (s) => {
      const { n, game } = s;
      clack(n, game, 1.3);
      for (let i = 0; i < 5; i += 1) {
        const m = piece(['卒', '兵', '象', '士', '馬'][i], i % 2 === 0, 0.11);
        m.position.copy(spot(n, 0, 1.0, 0.4));
        game.scene.add(m);
        game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, 3 + game.rng() * 2, (game.rng() - 0.5) * 3], spin: [6, 5, 7], stay: 9, rest: 0.04, bounce: 0.35 });
      }
    },
    out: (s) => {
      // it fits, after all
      const { n } = s;
      const k = kits.get(n);
      if (!k) return;
      const o = k.board.obj;
      n.data.collar = 1;
      o.removeFromParent();
      o.visible = true;
      o.scale.setScalar(1.15);
      o.position.set(0, -0.23, 0.02);
      o.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      n.person.head.add(o);
      clack(n, s.game, 1.4);
    },
    gold: (s) => {
      const m = s.put(piece('승', false, 0.085));
      m.position.set(0, 0.17, 0.262);
      m.rotation.set(-0.42, 0, 0.06);
      s.hero.head.add(m);
    },
  },
  praise: ['그건 그렇게 두는 게 아닌데', '멍군이네', '한 판 더 하실 분'],
  tug: (n, game, q) => sound(n, game, 'janggiTug', (s) => s.knock([420 + q * 500, 1300], 0.4, 0.04)),
};
