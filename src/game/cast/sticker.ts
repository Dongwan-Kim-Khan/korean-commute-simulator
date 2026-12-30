import { light } from '../Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { VillainDef } from './def';
import { clamp01, hand, lose, mutter, sign, spot } from './kit';

/**
 * 스티커 하나만 붙여 주세요. A question nobody has asked, on a board as wide as the pavement. The board stops
 * every plain kick (three times, then it is two halves), the stickers end up on the player's face.
 */
declare module '../../entities/Props' {
  interface PropNames {
    pollBoard: 1;
    dotRed: 1;
    dotBlue: 1;
    dotGreen: 1;
  }
}
const DOTS = [['dotRed', '#ff4f5e'], ['dotBlue', '#3d8bff'], ['dotGreen', '#2fbf6b']] as const;
const W = 0.92;
const H = 1.02;
defineProp('pollBoard', (k, at) => {
  k.add(softBox(W, H, 0.045, 0.08, 18), '#fffdf5');
  k.add(softBox(W + 0.05, H + 0.05, 0.03, 0.08, 18), '#ff7a2e', at(0, 0, -0.018));
  // two columns: nobody on the left, everybody on the right
  k.add(new THREE.BoxGeometry(0.012, 0.5, 0.004), '#c9c2b4', at(0, -0.18, 0.024));
  let a = 7;
  const rnd = (): number => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  const dot = new THREE.CylinderGeometry(0.034, 0.034, 0.008, 14).rotateX(Math.PI / 2);
  for (let i = 0; i < 44; i += 1) k.add(dot, DOTS[i % 3][1], at(0.05 + rnd() * 0.35, -0.4 + rnd() * 0.42, 0.025 + i * 0.0003));
  k.add(dot, '#ff4f5e', at(-0.22, -0.3, 0.026));
});
for (const [kind, color] of DOTS) {
  defineProp(kind, (k, at) => {
    k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.014, 22), '#fffdf5', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
    k.add(new THREE.CylinderGeometry(0.086, 0.086, 0.02, 22), color, at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  });
}

interface Kit {
  board: THREE.Group;
  /** Kicks it still takes. */
  left: number;
  y: number;
  z: number;
}
const kits = new WeakMap<Npc, Kit>();
const STUCK = ['네', '최고', '공감', '찬성', '좋아요'];

export const sticker: VillainDef = {
  name: '스티커 하나만',
  page: '질문이 적힌 판으로 길을 막는다. 판은 세 번 차면 부서진다. 스티커가 얼굴에 붙으면 떨어질 때까지 앞이 안 보인다',
  style: 'poke',
  busy: true,
  lines: ['스티커 하나만 붙여 주세요', '1분이면 돼요', '여기 하나만요'],
  arm: { hp: 5, ring: 2.5, speedK: 0.95 },
  look: {
    outfit: 'hoodie', top: '#fbfaf4', bottom: '#35507e', hairStyle: 'ponytail', hair: '#4a2c1c', shoes: '#ff7a2e', height: 0.98, width: 1.0, eyes: 1,
    wear: (t) => {
      // the vest, and a cap with the same colour
      const vest = shape('vest', () => new THREE.SphereGeometry(0.245, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62));
      t.put('chest', vest, '#ff7a2e', 0, 0.86, 0, { s: [t.w * 1.02, 1.05, 0.93] });
      t.put('chest', shape('vestZip', () => softBox(0.05, 0.36, 0.03, 0.5, 10)), '#fbfaf4', 0, 0.86, t.front(0.262));
      for (const s of [1, -1]) t.put('chest', shape('vestBand', () => softBox(0.05, 0.3, 0.03, 0.5, 10)), '#ffe14a', s * 0.12, 0.88, t.front(0.245));
    },
    hat: '#ff7a2e',
  },
  dress: (n) => {
    const board = new THREE.Group();
    board.add(makeProp('pollBoard'));
    const q = sign('월요일\n꼭 필요한가요', W * 0.9, 0.34, { bg: '#fffdf5', ink: '#20242e' });
    q.position.set(0, 0.29, 0.026);
    const yes = sign('네', 0.16, 0.13, { bg: '#fffdf5', ink: '#d0261e' });
    yes.position.set(-0.22, 0.06, 0.026);
    const no = sign('아니요', 0.28, 0.13, { bg: '#fffdf5', ink: '#2456c8' });
    no.position.set(0.22, 0.06, 0.036);
    board.add(q, yes, no);
    n.person.chest.add(board);
    const c: Kit = { board, left: 3, y: 0.86, z: 0.42 };
    kits.set(n, c);
    const roll = makeProp('dotRed');
    roll.position.set(0, -0.02, 0.07);
    roll.scale.setScalar(1.5);
    n.person.handR.add(roll);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const h = n.person.look.height;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      const has = c.board.parent === n.person.chest;
      if (id === 'stick' && (f.state === 'wind' || f.state === 'strike')) {
        // one between two fingers, back over the shoulder, and off it goes
        if (f.state === 'wind') hand(p, 'R', k, -0.34, 1.28, -0.02 - 0.08 * u, [-1, 0.1, 0]);
        else hand(p, 'R', 1, -0.12, 1.14, 0.45);
        p.add('chest', 0, f.state === 'wind' ? -0.35 * u : 0.35 * s, 0);
        if (has) hand(p, 'L', k, 0.32, 0.82, 0.3);
      } else if (id === 'thrust' && (f.state === 'wind' || f.state === 'strike')) {
        const out = f.state === 'strike' ? 1 : -0.6 * u;
        c.z += ((has ? 0.42 : 0.4) + out * 0.16 - c.z) * 0.4;
        p.add('chest', 0.18 * out, 0, 0);
        hand(p, 'L', k, 0.36, 0.84, c.z - 0.06);
        hand(p, 'R', k, -0.36, 0.84, c.z - 0.06);
      } else if (has) {
        c.z += (0.4 - c.z) * 0.2;
        hand(p, 'L', k, 0.36, 0.84, 0.32);
        if (f.awake) hand(p, 'R', k, -0.36, 0.84, 0.32);
        else hand(p, 'R', 1, -0.34, 1.34 + Math.sin(t * 9) * 0.05, 0.2 + Math.sin(t * 9) * 0.06, [-1, -0.2, 0]);
        p.add('head', 0, 0, Math.sin(t * 2.6) * 0.14);
      } else {
        // only the stickers are left
        hand(p, 'R', k, -0.16, 1.1, 0.4);
        hand(p, 'L', k, 0.16, 1.05, 0.38);
      }
      if (has) {
        c.board.position.set(0, (c.y - 0.68) * h, c.z * h);
        c.board.rotation.set(-0.06, 0, Math.sin(t * 3) * 0.03 + n.person.flinch * 0.2);
      }
    };
  },
  react: (b, n, game) => {
    const c = kits.get(n)!;
    const f = n.f!;
    if (c.board.parent !== n.person.chest || n.state !== 'stand') return null;
    const soft = light(b.kind) || b.kind === 'item' || b.kind === 'thrown';
    // from behind there is no board
    const face = Math.sin(n.yaw) * b.dx + Math.cos(n.yaw) * b.dz;
    if (soft && face > 0.2) return null;
    c.left -= soft ? 1 : 3;
    n.person.flinch = 0.35;
    const at = spot(n, 0, 1.0, 0.5);
    for (let i = 0; i < 7; i += 1) {
      const col = DOTS[Math.floor(game.rng() * 3)][1];
      game.fight.motes.icon('sticker', at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 4, vy: 1.5 + game.rng() * 2, vz: (game.rng() - 0.5) * 4, g: 7, life: 1, size: 0.13, color: col });
    }
    if (c.left > 0) {
      game.audio.wallThud(0.5);
      game.hint('board', '판을 {mash}', { dur: 3 });
      return 'block';
    }
    // two halves of a question
    game.audio.synth('boardBreak', (s) => {
      s.noise(0.14, 1300, 0.8, 0.7);
      s.tone(190, 0.12, 'triangle', 0.4, 90);
      s.noise(0.2, 3200, 1, 0.2, 'bandpass', 0.05);
    });
    game.fx.pop('쩍', at, 'gun', 1.2);
    const whole = c.board;
    for (const half of [1, -1]) {
      const piece = makeProp('pollBoard');
      piece.scale.set(0.5, 1, 1);
      piece.position.copy(whole.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(Math.cos(n.yaw) * half * 0.23, 0, -Math.sin(n.yaw) * half * 0.23));
      piece.rotation.y = n.yaw;
      game.scene.add(piece);
      lose(n, game, piece, { up: 3.2, away: 1.5, rest: 0.03, flat: [-Math.PI / 2, 0], stay: 9, sound: () => game.audio.wallThud(0.4) });
    }
    whole.removeFromParent();
    game.later(350, () => {
      if (f.state !== 'ko') game.say(n, '그거 제 돈으로 산 건데', 1.6, 'loud');
    });
    f.ring = 1.8;
    if (!soft) return null;
    game.fight.stun(n, 1.5, false);
    return 'hurt';
  },
  tick: (n, game, dt) => mutter(n, game, dt, ['스티커 하나만 붙여 주세요', '저 이상한 사람 아니에요', '안녕하세요 잠깐만요', '하나만 붙이면 끝나요'], 3.4, 11),
  moves: (n, game) => [
    {
      id: 'thrust', wind: 0.58, strike: 0.36, recover: 0.8, cool: [1.4, 2.4], near: 0, far: 2.2, answer: 2.4,
      want: () => (kits.get(n)!.board.parent === n.person.chest ? 1.3 : 0.7),
      act: (_, q, dt) => {
        if (q < 0.8 && game.fight.dist(n) > 0.8) game.fight.dashOn(n, 3.4, dt);
        const has = kits.get(n)!.board.parent === n.person.chest;
        if (!game.fight.tryHit(n, has ? 1.45 : 1.15, has ? 9 : 5, has ? 8 : 3)) return;
        game.fx.pop(has ? '텅' : '찰싹', game.headPos(null), 'hit', 1);
        const [, col] = DOTS[Math.floor(game.rng() * 3)];
        game.fight.screen.sticker(col, STUCK[Math.floor(game.rng() * STUCK.length)], 4.5);
      },
    },
    {
      id: 'stick', ask: 'back', wind: 0.6, strike: 0.7, recover: 0.7, cool: [1.6, 2.6], near: 1.6, far: 7,
      act: (_, q) => {
        const f = n.f!;
        const k = Math.floor(q * 3);
        if (k < f.shots - 1 || f.shots > 3) return;
        f.shots += 1;
        const [kind, col] = DOTS[(k + n.data.no) % 3];
        game.fight.aimAt(n);
        game.fight.fire(n, {
          prop: kind, scale: 1.7, dmg: 4, speed: 8.5, fall: 5, spread: (k - 1) * 0.12, spin: [0, 0, 14], from: spot(n, -0.12, 1.25, 0.4),
          onHit: () => {
            game.fight.screen.sticker(col, STUCK[Math.floor(game.rng() * STUCK.length)], 5);
            game.audio.synth('stickOn', (s) => {
              s.tone(700, 0.05, 'square', 0.12, 300);
              s.noise(0.05, 2400, 1, 0.35);
            });
          },
          onBack: (m) => {
            // on their own forehead
            const dot = makeProp(kind);
            dot.scale.setScalar(1.3);
            dot.position.set((game.rng() - 0.5) * 0.2, 0.1 * game.rng(), 0.27);
            m.person.head.add(dot);
            return false;
          },
        });
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n)!;
    if (c.board.parent === n.person.chest) lose(n, game, c.board, { up: 4, away: 1.8, rest: 0.03, flat: [-Math.PI / 2, 0], stay: 9, sound: () => game.audio.wallThud(0.5) });
    const at = spot(n, 0, 1.2, 0.2);
    for (let i = 0; i < 22; i += 1) game.fight.motes.icon('sticker', at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 5, vy: 2 + game.rng() * 3, vz: (game.rng() - 0.5) * 5, g: 6, life: 1.4, size: 0.14, color: DOTS[i % 3][1] });
  },
};
