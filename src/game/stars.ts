import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { makeProp } from '../entities/Props';
import { sameSpace, type Room } from '../world/Rooms';
import { PACKED, trunkClack } from './cast/angela';
import { arthurShow } from './cast/arthur';
import { loc, settle, type Show } from './cast/big';
import { bedKit, feathers, snore } from './cast/elizabeth';
import { foot, hand, lose, spot } from './cast/kit';
import { lancelotShow } from './cast/lancelot';
import { romeoShow } from './cast/romeo';
import { valentinoShow } from './cast/valentino';
import { svenShow } from './cast/sven';
import { davidShow } from './cast/david';
import { margheritaShow } from './cast/margherita';
import { jeanclaudeShow } from './cast/jeanclaude';
import { kasparoShow } from './cast/kasparo';
import { lucianoShow } from './cast/luciano';
import { francescoShow } from './cast/francesco';
import { vincentShow } from './cast/vincent';
import { edwardShow } from './cast/edward';
import { danielShow } from './cast/daniel';
import { brunoShow } from './cast/bruno';
import { peterShow } from './cast/peter';
import { bell, robinKit } from './cast/robin';
import { slurp, soupKit } from './cast/sebastian';
import { startDanso } from './danso';
import { duel, entrance, holdOn } from './duel';
import { STARS } from './names';
import { spawnVillain } from './villains';
import type { GameApi, Zone } from './zone';

/** The ones who have a car of the endless train to themselves. */
export const TRAIN_STARS = ['danso', 'bike', 'trunk', 'soup', 'bed', 'king', 'box', 'hang', 'spin', 'green', 'quiz', 'sun', 'ham', 'horn', 'janggi', 'split', 'pizza', 'pen', 'duck', 'moto', 'couple'] as const;
export type TrainStar = (typeof TRAIN_STARS)[number];

export interface StarOpts {
  x: number;
  z: number;
  hp?: number;
  dmgK?: number;
  /** false = awake at once. */
  entrance?: boolean;
  onDown?(): void;
}

const SHOWS: Record<Exclude<TrainStar, 'danso'>, Show> = {
  bike: {
    *pics(s) {
      const { n, game, cine } = s;
      const to = n.pos.clone();
      const roll = (a: number, b: number) => (q: number): void => {
        const m = a + (b - a) * q;
        n.pos.set(to.x + s.d.x * m, to.y + s.d.y * m);
      };
      roll(2.6, 0)(0);
      // a wheel where no wheel should be
      let tick = 0;
      yield* cine.shot(1.25, { p: loc(n, 0.75, 0.2, 1.0), l: loc(n, 0, 0.26, 0.45), fov: 44, roll: 0.05 }, { p: loc(n, 0.6, 0.18, 1.0), l: loc(n, 0, 0.28, 0.45), fov: 40, roll: 0 }, (q) => {
        roll(2.6, 1.0)(q);
        if (q * 16 > tick) {
          tick += 1;
          game.audio.synth('freewheel', (e) => e.knock([3100, 4300], 0.05, 0.02));
        }
      });
      bell(n, game);
      game.fx.pop('따르릉', spot(n, 0, 1.5, 0.3), 'snap', 1.1);
      yield* cine.shot(1.05, { p: loc(n, 0.5, 1.2, 1.25), l: loc(n, 0.1, 1.0, 0.34), fov: 36, roll: -0.05 }, { p: loc(n, 0.36, 1.16, 1.15), l: loc(n, 0.1, 1.0, 0.34), fov: 32, roll: -0.02 }, roll(1.0, 0.3));
      yield* cine.shot(1.1, { p: loc(n, -0.35, 0.8, 1.75), l: loc(n, 0, 1.5, 0.1), fov: 38, roll: 0.05 }, { p: loc(n, -0.2, 0.9, 1.6), l: loc(n, 0, 1.54, 0.1), fov: 33, roll: 0.02 }, roll(0.3, 0));
      n.pos.copy(to);
    },
    hero: (s) => [{ p: s.near(2.0, 0.95, 0.42), l: s.near(0.1, -0.1, 1.05), fov: 58, roll: -0.06 }, { p: s.near(2.75, 0.7, 0.5), l: s.near(0.1, -0.05, 0.98), fov: 51 }],
    duel: {
      gap: 0.86,
      hold: (s, q) => {
        const own = s.n.person.own;
        return {
          you: holdOn(q, 0.98, 0.25),
          him: (p, t, u, v) => {
            own?.(p, t, u, v);
            p.to('chest', 1, 0.5 - (1 - q()) * 0.55, 0, Math.sin(t * 31) * 0.02);
          },
        };
      },
      meet: (s) => bell(s.n, s.game),
      won: (s) => s.game.audio.clang(1),
      last: '자전거는 죄가 없어요',
      finish: ['vault', 'bag'],
      spent: (s) => {
        // it folds by itself, with him on it
        const { n, game } = s;
        n.lift = 0;
        const k = robinKit(n);
        if (!k?.bike.visible) return;
        k.bike.visible = false;
        const m = makeProp('bikeFolded');
        m.scale.setScalar(1.25);
        m.position.copy(spot(n, 0, 0.5, 0.2));
        game.scene.add(m);
        game.audio.clang(1);
        lose(n, game, m, { up: 3.5, away: 1.6, rest: 0.25, stay: 20, sound: () => game.audio.clang(0.8) });
      },
    },
    praise: ['드디어 내렸네', '발 밟힐 뻔했어요', '접으라니까'],
  },
  trunk: {
    *pics(s) {
      const { n, game, cine } = s;
      const to = n.pos.clone();
      const walk = (a: number, b: number) => (q: number): void => {
        const m = a + (b - a) * q;
        n.pos.set(to.x + s.d.x * m, to.y + s.d.y * m);
        n.person.walkAmount = 0.7;
      };
      walk(2.4, 0)(0);
      let tick = 0;
      yield* cine.shot(1.3, { p: loc(n, -1.0, 0.22, 1.25), l: loc(n, -0.42, 0.34, 0.1), fov: 46, roll: 0.05 }, { p: loc(n, -0.85, 0.2, 1.2), l: loc(n, -0.4, 0.38, 0.1), fov: 42, roll: 0.01 }, (q) => {
        walk(2.4, 0.9)(q);
        if (q * 11 > tick) {
          tick += 1;
          game.audio.synth('trunkRoll', (e) => e.noise(0.13, 210, 1.2, 0.5, 'bandpass'));
        }
      });
      yield* cine.shot(1.1, { p: loc(n, 0.65, 1.2, 1.35), l: loc(n, 0.02, 1.42, 0), fov: 36, roll: -0.05 }, { p: loc(n, 0.45, 1.24, 1.3), l: loc(n, 0, 1.42, 0), fov: 32, roll: -0.02 }, walk(0.9, 0));
      n.pos.copy(to);
      n.person.walkAmount = 0;
      // and it is put down in front of everybody
      n.data.front = 1;
      n.data.drop = 1;
      yield* cine.shot(0.35, { p: loc(n, 0.5, 0.3, 1.9), l: loc(n, 0, 0.75, 0.3), fov: 46 }, { p: loc(n, 0.5, 0.3, 1.9), l: loc(n, 0, 0.7, 0.3), fov: 45 });
      n.data.drop = 0;
      trunkClack(game);
      game.audio.wallThud(1.2);
      game.feel.addTrauma(0.5);
      game.fx.landDust(spot(n, 0, 0.05, 0.6), 16, 3.2);
      yield* cine.wait(0.6);
    },
    hero: (s) => {
      s.n.data.front = 1;
      return [{ p: s.near(1.95, 0.8, 0.4), l: s.near(0.1, -0.1, 1.08), fov: 58, roll: 0.06 }, { p: s.near(2.7, 0.55, 0.46), l: s.near(0.1, -0.05, 1.02), fov: 51 }];
    },
    duel: {
      gap: 1.02,
      last: '탑승 마감이래요',
      finish: ['throw', 'wall'],
      hold: (s, q) => {
        s.n.data.front = 1;
        return {
          you: holdOn(q, 1.0, 0.12),
          him: (p, t) => {
            const v = q();
            const w = Math.sin(t * 33) * 0.012;
            p.to('chest', 1, 0.3 - (1 - v) * 0.62, 0, 0);
            p.to('head', 1, -0.08, 0, w * 3);
            hand(p, 'L', 1, 0.11, 1.03 + w, 0.4);
            hand(p, 'R', 1, -0.11, 1.03 - w, 0.4);
            foot(p, 'L', 1, 0.14, 0.07, 0.24);
            foot(p, 'R', 1, -0.14, 0.07, -0.2);
          },
        };
      },
      won: (s) => {
        // the lock has had enough as well
        const { n, game } = s;
        n.data.front = 0;
        trunkClack(game);
        game.audio.zip();
        game.fx.pop('지퍼', spot(n, 0, 1.5, 0.6), 'snap', 1.1);
        for (const p of PACKED) {
          const o = makeProp(p);
          o.scale.setScalar(1.5);
          o.position.copy(spot(n, 0, 0.8, 0.5));
          game.scene.add(o);
          lose(n, game, o, { up: 3.5 + game.rng() * 3, away: 0.6 + game.rng() * 1.6, rest: 0.05, stay: 10 });
        }
      },
      lost: (s) => {
        s.n.data.front = 0;
      },
    },
    praise: ['공항은 반대 방향이에요', '드디어 문이 보이네', '정강이 나갈 뻔'],
  },
  soup: {
    *pics(s) {
      const { n, game, cine } = s;
      // what everybody smelled first
      yield* cine.shot(1.25, { p: loc(n, 0.55, 1.42, 1.15), l: loc(n, 0.07, 0.96, 0.4), fov: 38, roll: 0.05 }, { p: loc(n, 0.4, 1.36, 1.0), l: loc(n, 0.07, 0.97, 0.4), fov: 34, roll: 0.01 });
      n.data.show = 1;
      s.him((p, t) => {
        const w = Math.sin(t * 13) * 0.03;
        hand(p, 'L', 1, 0.1, 0.96, 0.38);
        hand(p, 'R', 1, -0.05, 1.27 + w, 0.36);
        p.to('head', 1, 0.05 + w, 0, 0);
      });
      slurp(game, n, 1.0);
      game.fx.pop('후루룩', spot(n, 0.3, 1.75, 0.2), 'snap', 1.1);
      yield* cine.shot(1.2, { p: loc(n, -0.62, 1.12, 1.25), l: loc(n, 0, 1.28, 0.1), fov: 37, roll: -0.04 }, { p: loc(n, -0.45, 1.16, 1.2), l: loc(n, 0, 1.3, 0.1), fov: 33, roll: -0.01 });
      n.data.show = 0;
      s.him(null);
      game.say(n, '3분만 기다려요', 1.3, 'loud');
      yield* cine.shot(1.05, { p: loc(n, 0.15, 0.62, 1.7), l: loc(n, 0, 1.22, 0), fov: 40, roll: 0.03 }, { p: loc(n, 0.1, 0.72, 1.5), l: loc(n, 0, 1.28, 0), fov: 36 });
    },
    hero: (s) => {
      s.n.data.show = 0;
      return [{ p: s.near(1.9, 0.75, 0.42), l: s.near(0, -0.1, 1.1), fov: 57, roll: -0.06 }, { p: s.near(2.65, 0.5, 0.48), l: s.near(0, -0.05, 1.03), fov: 50 }];
    },
    duel: {
      gap: 0.9,
      last: '면 다 불었어',
      finish: ['flurry', 'axe'],
      hold: (s, q) => {
        s.n.data.front = 1;
        return {
          you: holdOn(q, 0.97, 0.19),
          him: (p, t) => {
            const v = q();
            const w = Math.sin(t * 33) * 0.012;
            p.to('chest', 1, 0.28 - (1 - v) * 0.6, 0, 0);
            p.to('head', 1, -0.05, 0, w * 3);
            hand(p, 'L', 1, 0.2, 0.96 + w, 0.4);
            hand(p, 'R', 1, -0.2, 0.96 - w, 0.4);
            foot(p, 'L', 1, 0.15, 0.07, 0.24);
            foot(p, 'R', 1, -0.15, 0.07, -0.2);
          },
        };
      },
      won: (s) => {
        const { n, game } = s;
        n.data.front = 0;
        splash(n, game, 22);
        game.fx.pop('앗 뜨거', spot(n, 0, 1.75, 0.2), 'hit', 1.1);
      },
      lost: (s) => {
        s.n.data.front = 0;
      },
      out: (s) => {
        // that is where it belongs
        const { n, game } = s;
        const k = soupKit(n);
        if (!k) return;
        k.cup.visible = false;
        k.sticks.visible = false;
        const hat = makeProp('ramyun');
        hat.rotation.set(Math.PI + 0.12, 0, 0.1);
        hat.position.set(0, 0.3, -0.02);
        hat.scale.setScalar(1.35);
        n.person.head.add(hat);
        splash(n, game, 26);
      },
    },
    praise: ['냄새 좀 빠지겠네', '한 입만 달라고 할걸', '바닥 미끄러워요'],
  },
  bed: {
    *pics(s) {
      const { n, game, cine } = s;
      const to = n.pos.clone();
      const { yaw } = n;
      // seven in a row
      const row = s.room.seats.filter((q) => q.occupant === null && Math.sign(q.pos.z - to.y) === -Math.sign(s.e.y || 1));
      const near = (x: number): number => row.filter((q) => Math.abs(q.pos.x - x) < 1.6).length;
      const seat = row.sort((a, b) => near(b.pos.x) - near(a.pos.x) || Math.abs(a.pos.x - to.x) - Math.abs(b.pos.x - to.x))[0];
      if (seat) {
        const in_ = Math.sign(to.y - seat.pos.z) || 1;
        // the side the head is on
        const h = -in_;
        n.pos.set(seat.pos.x, seat.pos.z - in_ * 0.56);
        n.yaw = in_ > 0 ? 0 : Math.PI;
        n.data.bed = seat.pos.y;
        n.data.spin = 0;
        n.data.lie = 1;
        const from = (x: number, y: number, z: number) => new THREE.Vector3(seat.pos.x + h * x, s.y + y, THREE.MathUtils.clamp(seat.pos.z + in_ * z, s.room.minZ + 0.2, s.room.maxZ - 0.2));
        snore(game, n, 0.9);
        const zs = (c: number) => (q: number): void => {
          if (q * c > (n.data.zs ?? 0)) {
            n.data.zs = (n.data.zs ?? 0) + 1;
            game.fx.pop('Z', from(0.75 + (n.data.zs % 3) * 0.1, 1.05 + (n.data.zs % 3) * 0.14, 0.2), 'small', 1 + (n.data.zs % 3) * 0.25);
          }
        };
        yield* cine.shot(1.5, { p: from(1.3, 1.05, 2.1), l: from(0.05, 0.62, 0), fov: 62, roll: 0.03 }, { p: from(0.9, 1.0, 2.0), l: from(0.05, 0.62, 0), fov: 58 }, zs(3));
        n.data.zs = 0;
        snore(game, n, 1);
        yield* cine.shot(1.3, { p: from(0.35, 1.1, 1.5), l: from(0.6, 0.68, 0.05), fov: 42, roll: -0.06 }, { p: from(0.45, 1.0, 1.35), l: from(0.64, 0.68, 0.05), fov: 36, roll: -0.02 }, zs(3));
        n.data.zs = 0;
        n.data.bed = 0;
        n.data.lie = 0;
        n.pos.copy(to);
        n.yaw = yaw;
      }
      game.say(n, '5분만 더', 1.3, 'loud');
      yield* cine.shot(1.1, { p: loc(n, 0.4, 0.75, 1.75), l: loc(n, 0, 1.34, 0), fov: 40, roll: 0.05 }, { p: loc(n, 0.25, 0.9, 1.55), l: loc(n, 0, 1.4, 0), fov: 35, roll: 0.01 });
    },
    hero: (s) => {
      s.n.data.bed = 0;
      return [{ p: s.near(1.9, 0.75, 0.42), l: s.near(0, -0.1, 1.14), fov: 58, roll: -0.06 }, { p: s.near(2.7, 0.5, 0.48), l: s.near(0, -0.05, 1.08), fov: 51 }];
    },
    duel: {
      gap: 0.94,
      last: '진짜 5분만',
      finish: ['axe', 'throw'],
      hold: (_, q) => ({
        you: holdOn(q, 0.94, 0.26),
        him: (p, t) => {
          const v = q();
          const w = Math.sin(t * 33) * 0.012;
          p.to('chest', 1, 0.3 - (1 - v) * 0.62, 0, 0);
          p.to('head', 1, -0.1, 0, 0.1 + w * 3);
          hand(p, 'L', 1, 0.27, 0.94 + w, 0.4);
          hand(p, 'R', 1, -0.27, 0.94 - w, 0.4);
          foot(p, 'L', 1, 0.15, 0.07, 0.24);
          foot(p, 'R', 1, -0.15, 0.07, -0.2);
        },
      }),
      won: (s) => {
        feathers(s.game, spot(s.n, 0, 1, 0.45), 30);
        s.game.audio.puff();
      },
      out: (s) => {
        const k = bedKit(s.n);
        feathers(s.game, spot(s.n, 0, 1, 0.45), 34);
        if (k) k.pillow.scale.setScalar(0.8);
      },
    },
    praise: ['이제 앉아도 되죠', '코 고는 소리 그쳤다', '일곱 자리 생겼네'],
  },
  king: arthurShow,
  couple: romeoShow,
  moto: valentinoShow,
  duck: svenShow,
  pen: davidShow,
  pizza: margheritaShow,
  split: jeanclaudeShow,
  janggi: kasparoShow,
  horn: lucianoShow,
  ham: francescoShow,
  sun: vincentShow,
  quiz: edwardShow,
  green: danielShow,
  spin: brunoShow,
  box: lancelotShow,
  hang: peterShow,
};

/** Soup, where it should not be. */
function splash(n: Npc, game: GameApi, c: number): void {
  const at = spot(n, 0, 1.2, 0.4);
  game.audio.synth('splash', (e) => {
    e.noise(0.28, 900, 0.8, 0.5, 'lowpass');
    e.sweep(0.3, 1400, 300, 1.2, 0.3);
  });
  for (let i = 0; i < c; i += 1) {
    const a = game.rng() * 6.3;
    const v = 0.6 + game.rng() * 2;
    game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.cos(a) * v, vy: 1.2 + game.rng() * 2.4, vz: Math.sin(a) * v, g: 9, life: 0.8, size: 0.06 + game.rng() * 0.05, color: i % 3 ? '#e8662a' : '#ffd978' });
  }
}

/** Every press leaves something in the air. */
const TUGS: Partial<Record<TrainStar, (n: Npc, game: GameApi, q: number) => void>> = {
  bike: (_, game, q) => game.audio.synth('bikeTug', (s) => s.knock([2350 + q * 500, 3120], 0.09, 0.09)),
  trunk: (_, game, q) => game.audio.synth('trunkTug', (s) => s.knock([420 + q * 260, 980], 0.2, 0.05)),
  soup: (n, game) => {
    const at = spot(n, 0, 1.12, 0.45);
    for (let i = 0; i < 3; i += 1) game.fight.motes.puff(at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 2, vy: 1.4 + game.rng(), vz: (game.rng() - 0.5) * 2, g: 9, life: 0.6, size: 0.05, color: '#e8662a' });
  },
  bed: (n, game) => feathers(game, spot(n, 0, 1.0, 0.45), 4),
};

/** One of them with everything that belongs to them: the entrance, the struggles, the last blow. */
export function startStar(game: GameApi, zone: Zone, star: TrainStar, room: Room, o: StarOpts): Npc {
  if (star === 'danso') return startDanso(game, zone, room, { ...o }).npc;
  const show = SHOWS[star];
  const intro = o.entrance !== false;
  const { player } = game;
  const n = spawnVillain(game, zone, star, room, o.x, o.z, {
    yaw: Math.atan2(player.pos.x - o.x, player.pos.y - o.z), dmgK: o.dmgK ?? 1, sight: intro ? 0 : 60, lines: [], ...(o.hp ? { hp: o.hp } : null),
  });
  const f = n.f!;
  const tug = show.tug ?? TUGS[star];
  duel(game, n, star, { ...show.duel, tug: (q) => tug?.(n, game, q) });
  const { play } = f.duel!;
  f.duel!.play = (what, k) => {
    settle(n);
    play(what, k);
  };
  const ready = (): void => {
    n.data.front = 0;
    n.data.show = 0;
    n.data.bed = 0;
    game.boss(STARS[star].name, 1);
    f.sight = 60;
    game.fight.wake(n);
    f.cool = 0.7;
  };
  if (intro) entrance(game, n, star, (s) => show.pics(s), (s) => show.hero(s), ready);
  const also = f.onKo;
  f.onKo = (m) => {
    also?.(m);
    game.slowmo(1.1);
    o.onDown?.();
    const here = game.npcs.filter((c) => c.kind === 'none' && sameSpace(c.room, room) && c.state === 'seated');
    here.slice(0, show.praise.length).forEach((c, i) => game.later(1300 + i * 620, () => game.say(c, show.praise[i], 1.5)));
    if (here.length === 0) return;
    for (let i = 0; i < 18; i += 1) game.later(1000 + i * 90, () => game.audio.synth('clap', (s) => s.noise(0.03, 1500 + game.rng() * 900, 1.6, 0.16, 'bandpass', game.rng() * 0.08)));
  };
  return n;
}
