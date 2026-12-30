import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type Poser } from '../../entities/Person';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { aisle, at, blow, choose, leap, loc, part, pick, poses, puffs, see, shove, sound, tall, whirl, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, spot } from './kit';

/**
 * 손잡이의 피터. Has not touched the floor since the terminus. Hangs from the rail by his knees and is quite calm about it.
 *  swing  along the rail like a bell: on that side of the car nobody should be standing
 *  grab   both hands: can be answered
 *  top    round and round with his arms out
 *  drop   down on the player. Then he is on the floor, and does not know what to do there
 */
interface Kit {
  /** 1 = up there, 0 = down on the floor. */
  up: number;
  want: number;
  /** How far he swings just now (rad). */
  a: number;
}
const kits = new WeakMap<Npc, Kit>();
/** The bar he hangs on: the nearer one. */
function rail(n: Npc): { z: number; y: number; x0: number; x1: number } | null {
  let best: { z: number; y: number; x0: number; x1: number } | null = null;
  let near = Infinity;
  for (const q of n.room.rails ?? []) {
    if (Math.abs(q.z0 - q.z1) > 0.3) continue;
    const d = Math.abs(q.z0 - n.pos.y) + Math.max(0, q.x0 - n.pos.x, n.pos.x - q.x1);
    if (d < near) [near, best] = [d, { z: q.z0, y: q.y, x0: q.x0, x1: q.x1 }];
  }
  return best;
}
const creak = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'strapCreak', (s, v) => {
  for (let i = 0; i < 4; i += 1) s.tone(310 + i * 26 + game.rng() * 30, 0.07, 'sawtooth', 0.05 * v * k, 280, i * 0.06);
}, 18);
/** On his feet at once, as pictures need him. */
function down(n: Npc): void {
  const k = kits.get(n);
  if (!k) return;
  k.want = 0;
  k.up = 0;
  k.a = 0;
  n.person.turn.set(0, 0, 0);
  n.person.raise = 0;
  n.person.pose.position.z = 0;
}

/** Knees over the bar. */
const legs = (p: Poser, k = 1): void => {
  for (const s of ['L', 'R'] as const) {
    const q = s === 'L' ? 1 : -1;
    p.to(`th${s}`, k, -0.1, 0, q * 0.1);
    p.to(`sh${s}`, k, 1.95, 0, 0);
    p.to(`ft${s}`, k, 0.5, 0, 0);
  }
};

export const peter: VillainDef = {
  name: STARS.hang.name,
  page: '손잡이 봉에 거꾸로 매달려 산다. 봉을 타고 흔들려 오면 반대편으로 비킨다. 두 손으로 잡으려고 하면 받아친다. 바닥에 떨어지면 어쩔 줄을 모른다',
  style: 'charge',
  busy: true,
  lines: ['바닥이 천장이지', '피가 머리로 가네'],
  arm: { hp: 38, guard: true, ring: 3, sight: 14, soft: 0.45 },
  look: {
    skin: '#eec39c', outfit: 'casual', top: '#6d2ea0', sleeves: '#6d2ea0', bottom: '#4b1f74', hairStyle: 'short', hair: '#2a1f1c', headband: '#fffdf5', shoes: '#fffdf5', gloves: '#fffdf5', height: 1.03, width: 0.98, flushed: true,
    wear: (t) => {
      // a track suit: two stripes down each arm and leg, and a zip
      const line = shape('ptLine', () => softBox(0.016, 0.2, 0.026, 0.3, 8));
      for (const s of [1, -1]) {
        const q = s > 0 ? 'L' : 'R';
        for (const z of [0.03, -0.03]) {
          t.put(`th${q}`, line, '#fffdf5', s * 0.088, 0.38, z, { s: [1, 1.05, 1] });
          t.put(`sh${q}`, line, '#fffdf5', s * 0.074, 0.17, z, { s: [1, 0.95, 1] });
          t.put(`ua${q}`, line, '#fffdf5', s * 0.07, 0.9, z);
          t.put(`fa${q}`, line, '#fffdf5', s * 0.062, 0.7, z, { s: [1, 0.8, 1] });
        }
      }
      t.put('chest', shape('ptZip', () => new THREE.BoxGeometry(0.014, 0.36, 0.01)), '#fffdf5', 0, 0.86, t.front(0.214));
      t.put('chest', shape('ptBadge', () => new THREE.CylinderGeometry(0.045, 0.045, 0.012, 14)), '#ffd23f', 0.1, 0.95, t.front(0.208), { r: [Math.PI / 2, 0, 0], glow: 0.1 });
    },
  },
  dress: (n) => {
    kits.set(n, { up: 1, want: 1, a: 0 });
    poses(n, (p, t, k) => {
      if (kits.get(n)!.up > 0.5) {
        legs(p);
        // arms folded, as one does
        hand(p, 'L', k, -0.08, 0.98, 0.3, [1, -0.4, 0]);
        hand(p, 'R', k, 0.08, 0.92, 0.32, [-1, -0.4, 0]);
        p.add('head', -0.2, 0, Math.sin(t * 0.9) * 0.12);
        return;
      }
      // on the floor: what does one do with arms here
      hand(p, 'L', k, 0.42, 0.8 + Math.sin(t * 6) * 0.05, 0.1, [1, 0, 0]);
      hand(p, 'R', k, -0.42, 0.8 - Math.sin(t * 6) * 0.05, 0.1, [-1, 0, 0]);
      p.add('chest', 0.1, 0, Math.sin(t * 5) * 0.12);
    }, {
      swing: (p, _, u, s) => {
        legs(p);
        const q = s > 0 ? 1 : u;
        hand(p, 'L', 1, 0.24 + 0.14 * q, 1.36, 0.1 + 0.2 * q, [1, 0.3, 0]);
        hand(p, 'R', 1, -0.24 - 0.14 * q, 1.36, 0.1 + 0.2 * q, [-1, 0.3, 0]);
        p.to('chest', 1, -0.2 * q, 0, 0);
      },
      grab: (p, _, u, s) => {
        legs(p);
        const q = s > 0 ? 1 : 0;
        hand(p, 'L', 1, 0.24 - 0.12 * q, 1.0 + 0.2 * q, 0.1 + 0.36 * q - 0.16 * u * (1 - q), [1, 0.2, 0]);
        hand(p, 'R', 1, -0.24 + 0.12 * q, 1.0 + 0.2 * q, 0.1 + 0.36 * q - 0.16 * u * (1 - q), [-1, 0.2, 0]);
        p.to('chest', 1, s > 0 ? 0.5 : -0.3 * u, 0, 0);
      },
      top: (p, _, u, s) => {
        legs(p);
        const q = s > 0 ? 1 : u;
        hand(p, 'L', 1, 0.16 + 0.5 * q, 1.05, 0.1, [0, 0, -1]);
        hand(p, 'R', 1, -0.16 - 0.5 * q, 1.05, 0.1, [0, 0, -1]);
        p.to('chest', 1, 0, s > 0 ? 0 : 0.7 * u, 0);
      },
      drop: (p, _, u, s) => {
        if (s === 0) legs(p);
        hand(p, 'L', 1, 0.12, 1.4, 0.05 + 0.1 * u);
        hand(p, 'R', 1, -0.12, 1.4, 0.05 + 0.1 * u);
        if (s > 0) {
          foot(p, 'L', 1, 0.09, 0.14, 0.12);
          foot(p, 'R', 1, -0.09, 0.14, 0.12);
        }
      },
    }, (p, t) => {
      if (kits.get(n)!.up > 0.5) {
        legs(p);
        hand(p, 'L', 1, 0.3 + Math.sin(t * 9) * 0.08, 1.38, 0.1, [1, 0, 0]);
        hand(p, 'R', 1, -0.3 + Math.sin(t * 9) * 0.08, 1.38, 0.1, [-1, 0, 0]);
        return;
      }
      p.to('chest', 1, 0.3, 0, Math.sin(t * 3) * 0.25);
      hand(p, 'L', 1, 0.14, 1.42, 0.16, [1, 0.2, 0]);
      hand(p, 'R', 1, -0.14, 1.42, 0.16, [-1, 0.2, 0]);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k) return;
    if (!f || f.state === 'ko') {
      if (k.up > 0) down(n);
      return;
    }
    if (f.awake) game.boss(STARS.hang.name, Math.max(0.012, f.hp / f.max));
    // a struggle takes two people on their feet
    if (game.cine.on && game.cine.star === n && f.awake) {
      if (k.up > 0) down(n);
      return;
    }
    // back up as soon as he can think again
    if (k.want === 0 && f.state === 'near' && rail(n)) {
      k.want = 1;
      game.audio.strap(true);
      game.fx.pop('철컥', spot(n, 0, 1.7, 0), 'snap', 1);
    }
    k.up += (k.want - k.up) * (1 - Math.exp(-dt * (k.want ? 9 : 16)));
    if (k.up < 0.01 && k.want === 0) k.up = 0;
    const e = ease(clamp01(k.up));
    const go = at(n, 'swing', 'strike') ? Math.sin(f.t * 5.2) * 0.8 : at(n, 'swing') ? -0.6 * n.person.windup : at(n, 'grab') ? (f.state === 'strike' ? 0.5 : -0.35 * n.person.windup) : Math.sin(game.time * 1.7) * 0.07;
    k.a += (go - k.a) * (1 - Math.exp(-dt * 14));
    if (e > 0.01) {
      // by the knees: they stay on the bar, whatever the rest does
      const h = n.person.look.height ?? 1;
      const c = 0.47 * h;
      const y = (rail(n)?.y ?? 1.98) + 0.02 - n.room.floorAt(n.pos.x, n.pos.y) - n.lift;
      n.person.turn.set(k.a * e, 0, Math.PI * e);
      n.person.raise = (y - c * Math.cos(k.a) - 0.74 * h) * e;
      n.person.pose.position.z = c * Math.sin(k.a) * e;
      n.person.walkAmount = 0;
    } else {
      n.person.turn.set(0, 0, 0);
      n.person.raise = 0;
      n.person.pose.position.z = 0;
    }
  },
  brain: (n, game, dt, d) => {
    const f = n.f!;
    if (!f.awake) return false;
    const k = kits.get(n)!;
    const r = rail(n);
    if (k.want === 0 || !r) return false;
    const p = part(n);
    if (k.up > 0.9 && choose(n, game, d, [['grab', 2, 0, 2.2], ['swing', 1.9, 1.4, 12], ['drop', 1.5, 0, 6], ['top', p > 1 ? 1.7 : 0.7, 0, 2.4]])) return true;
    game.fight.aimAt(n, dt, 6);
    // hand over hand, or whatever one calls it with knees
    const want = d < 1.4 ? -1 : d > 2.8 ? 1 : Math.sin(game.time * 1.4) * 0.5;
    const x = n.pos.x + Math.sign(game.player.pos.x - n.pos.x) * want * 2.5 * dt * f.speedK * game.fight.speedK;
    if (x > Math.max(n.room.minX + 0.7, r.x0) && x < Math.min(n.room.maxX - 0.7, r.x1)) n.pos.x = x;
    n.pos.y += (r.z - n.pos.y) * (1 - Math.exp(-dt * 5));
    n.data.cr = (n.data.cr ?? 0) - dt;
    if (n.data.cr < 0) {
      n.data.cr = 0.9;
      creak(n, game, 0.6);
    }
    return true;
  },
  moves: (n, game) => [
    blow(n, game, { id: 'grab', dmg: 10, reach: 1.9, step: 1.2, word: '덥석', wind: 0.72, recover: 0.95, answer: 2.5, start: () => creak(n, game), next: () => (part(n) === 3 && game.rng() < 0.5 ? 'top' : null) }),
    {
      id: 'swing', ask: 'side', area: { shape: 'lane', r: 12, w: 0.62 }, wind: 0.95, strike: 2.1, recover: 0.7, cool: [0.4, 1], near: 0, far: 14, still: true,
      start: () => {
        // along the bar, not at the player
        const f = n.f!;
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        game.say(n, pick(game, ['진자의 원리', '나 간다']), 1.2, 'loud');
        creak(n, game, 1.4);
      },
      act: (_, q, dt, first) => {
        const { fight } = game;
        if (first) game.audio.throwWhoosh(1.2);
        const f = n.f!;
        const x = n.pos.x + f.dx * 6.8 * Math.min(1, 0.4 + q * 5) * dt;
        const r = rail(n);
        const end = x < Math.max(n.room.minX + 0.6, r?.x0 ?? -Infinity) || x > Math.min(n.room.maxX - 0.6, r?.x1 ?? Infinity);
        if (!end) n.pos.x = x;
        n.data.cr = (n.data.cr ?? 0) - dt;
        if (n.data.cr < 0) {
          n.data.cr = 0.3;
          creak(n, game);
          game.audio.throwWhoosh(0.6);
        }
        fight.bowl(n, 0.9, 3);
        if (fight.tryHit(n, 0.95, 14, 9, { high: 1.2, round: true })) game.fx.pop('부웅', game.headPos(null), 'hit', 1.1);
        return end;
      },
    },
    leap(n, game, {
      id: 'drop', dmg: 14, r: 1.05, high: 0.3, wind: 0.95, strike: 0.5, recover: 1.9, cool: [0.4, 1], wave: '#ff8f8f', word: '쿵', far: 6,
      start: () => game.say(n, pick(game, ['내려간다', '착지 만점']), 1.1, 'loud'),
      step: () => {
        kits.get(n)!.want = 0;
      },
      land: () => {
        down(n);
        game.fx.starsOn(n.person.head, 2.2);
        game.say(n, pick(game, ['바닥이다', '세상이 뒤집혔어', '여기 어디예요']), 1.6, 'loud');
      },
    }),
    whirl(n, game, {
      id: 'top', ask: 'side', dmg: 13, r: 1.9, turns: 3, wind: 0.85, strike: 1.0, recover: 1.0, cool: [0.4, 1], high: 1.6, word: '휘리릭',
      start: () => {
        game.say(n, '대차륜', 1, 'loud');
        creak(n, game, 1.4);
      },
      step: (q, dt) => {
        if (Math.floor(q * 3) !== Math.floor((q - dt) * 3)) game.audio.throwWhoosh(1);
      },
    }),
  ],
  onKo: (n, game) => {
    game.boss('', null);
    down(n);
    game.audio.strap(true);
    puffs(game, spot(n, 0, 0.3, 0), 10, ['#ffffff', '#d9dde8'], { v: 2 });
  },
};

export const peterShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const k = kits.get(n)!;
    k.up = 1;
    k.want = 1;
    const r = rail(n);
    if (r) n.pos.y = r.z;
    const a = aisle(n);
    // two shoes where no shoes should be
    creak(n, game, 1.6);
    yield* see(s, 1.2, [[a * 0.5, 1.5, 1.0], [0, 1.95, 0], 48], [[a * 0.36, 1.42, 0.9], [0, 1.86, 0], 42]);
    // the picture is upside down, and so is he
    creak(n, game, 1.6);
    yield* cine.shot(1.4, { p: loc(n, a * 0.1, 0.78, 1.2), l: loc(n, 0, 0.84, 0), fov: 40, roll: Math.PI }, { p: loc(n, a * 0.05, 0.84, 1.0), l: loc(n, 0, 0.88, 0), fov: 35, roll: Math.PI - 0.08 });
    game.say(n, '왜 다들 거꾸로 서 있지', 1.4, 'loud');
    yield* cine.shot(1.3, { p: loc(n, a * 0.1, 0.86, 1.1), l: loc(n, 0, 0.9, 0), fov: 37, roll: Math.PI - 0.08 }, { p: loc(n, a * 0.6, 1.15, 1.8), l: loc(n, 0, 1.2, 0), fov: 52, roll: 0.02 });
  },
  // (his face is where others have their knees: above the name, please)
  hero: (s) => tall(s, { h: 0.5, look: 0.76 }),
  duel: {
    gap: 0.95, last: '드디어 피가 내려간다', finish: ['strap', 'jump'],
    hold: (_, q) => shove(q, 1.0, 0.18),
    meet: (s) => down(s.n),
    spent: (s) => down(s.n),
  },
  praise: ['손잡이 하나 비었다', '내려왔네', '피 쏠렸을 텐데'],
  tug: (n, game, q) => creak(n, game, 0.6 + q),
};
