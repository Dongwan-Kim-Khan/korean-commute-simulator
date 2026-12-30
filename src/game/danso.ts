import type { Npc } from '../entities/Npc';
import type { OwnPose } from '../entities/Person';
import { sameSpace, type Room, type Seat } from '../world/Rooms';
import { dansoKit, snapOff, tone, TONES } from './cast/danso';
import { aimGrip, hand, lose, loud, pan } from './cast/kit';
import { duel, entrance, holdOn } from './duel';
import { STARS } from './names';
import { spawnVillain } from './villains';
import type { GameApi, Zone } from './zone';

/**
 * The whole evening with the 1호선 단소 살인마, in any room: the lamps fail, one long note from the far end,
 * everybody in their seats lifts their feet, he looks up, one line, the fight, applause, and somebody gets up
 * and offers the player their seat.
 *
 *   const boss = startDanso(game, zone, room, { x: 13, z: 0, onDone: (seat) => { … } });
 *
 * Nothing has to be called every frame (he runs by himself through the Fight). Rails in the room give the
 * player something to hang from, seats and passengers (kind 'none') play along; without them it works as well.
 */
export interface DansoOpts {
  /** Where he stands and plays (room coordinates). He faces the player. */
  x: number;
  z: number;
  /** 45. */
  hp?: number;
  /** How hard he hits (1). */
  dmgK?: number;
  /** false = no overture: he is awake at once. */
  entrance?: boolean;
  /** Called every frame while the lamps fail and at the end with 1: how bright it should be (0..1). The picture gets dark by itself too. */
  lights?(k: number): void;
  /** What he says when he looks up. */
  line?: string;
  /** He has gone down (the fight is won), before the applause. */
  onDown?(): void;
  /** After the applause. `seat` = the one that was given up for the player (null if nobody was sitting). */
  onDone?(seat: Seat | null): void;
}

export interface Danso {
  readonly npc: Npc;
  /** 0 overture, 1..3 his three parts, 4 over. */
  readonly phase: number;
}

const PRAISE = ['와', '드디어 조용하네', '저 사람 매일 타요', '속이 다 시원하네', '박수'];

export function startDanso(game: GameApi, zone: Zone, room: Room, o: DansoOpts): Danso {
  const { player } = game;
  const yaw = Math.atan2(player.pos.x - o.x, player.pos.y - o.z);
  let over = false;
  let t = 0;
  let clap = 0;
  let feet = 0;
  let feetWant = 0;
  let step = 0;
  const intro = o.entrance !== false;

  // ---- whoever happens to be sitting here
  const crowd = game.npcs.filter((n) => n.kind === 'none' && sameSpace(n.room, room) && (n.state === 'seated' || n.state === 'stand'));
  const before = new Map<Npc, OwnPose | null>();
  crowd.forEach((c, i) => {
    before.set(c, c.person.own);
    const keep = c.person.own;
    c.person.own = (p, time, u, s) => {
      keep?.(p, time, u, s);
      if (c.state === 'seated' && feet > 0.01) {
        const w = Math.sin(time * 9 + i) * 0.04;
        p.to('thL', feet, -2.05 + w, 0, 0.05);
        p.to('thR', feet, -2.05 - w, 0, -0.05);
        p.to('shL', feet, 1.7);
        p.to('shR', feet, 1.7);
      }
      if (clap > 0 && (c.state === 'seated' || c.state === 'stand')) {
        const gap = Math.abs(Math.sin(time * (8.5 + (i % 3) * 0.7) + i * 2)) * 0.1;
        hand(p, 'L', clap, 0.03 + gap, 1.0, 0.36);
        hand(p, 'R', clap, -0.03 - gap, 1.0, 0.36);
      }
    };
  });
  const rest = (): void => {
    for (const [c, own] of before) c.person.own = own;
  };

  const n = spawnVillain(game, zone, 'danso', room, o.x, o.z, {
    yaw, hp: o.hp ?? 45, dmgK: o.dmgK ?? 1, sight: intro ? 0 : 60, lines: intro ? [] : ['단소 불어 본 적 있나'],
  });
  const f = n.f!;
  const act = f.tick;
  if (intro) n.data.entering = 2;
  duel(game, n, 'danso', {
    // both of them on the same stick, and it does not get any longer
    hold: (_, q) => ({
      you: holdOn(q, 1.04),
      him: (p, time) => {
        const k = dansoKit(n);
        const w = Math.sin(time * 33) * 0.012;
        const v = q();
        p.to('chest', 1, 0.3 - (1 - v) * 0.5, 0.1, 0);
        p.to('head', 1, -0.05, 0, w * 3);
        hand(p, 'R', 1, -0.24, 1.05 + w, 0.44, [-0.8, -0.8, 0]);
        hand(p, 'L', 1, 0.24, 1.05 - w, 0.44, [0.8, -0.8, 0]);
        if (!k) return;
        k.R.obj.visible = true;
        k.R.at = 0.1;
        k.L.obj.visible = false;
        aimGrip(k.R, 1, 1, 0.02 + w * 3, 0, 40);
      },
    }),
    tug: (v) => game.audio.synth('dansoCreak', (s) => s.knock([620 + v * 500, 1130 + v * 700], 0.09, 0.05)),
    won: () => {
      const k = dansoKit(n);
      if (k) snapOff(n, game, k);
    },
    last: '다 썼네',
    finish: ['strap', 'jump'],
    spent: () => {
      const k = dansoKit(n);
      if (!k) return;
      k.L.obj.visible = false;
      snapOff(n, game, k);
      for (const m of k.spare.splice(0)) lose(n, game, m, { up: 4 + game.rng() * 2, away: 1.4, rest: 0.04, flat: [0, 0], stay: 14 });
    },
    spared: () => {
      const k = dansoKit(n);
      if (k) k.broke = 0.3;
    },
    out: () => {
      const k = dansoKit(n);
      if (k) k.empty = true;
    },
  });

  /** He has been looked at long enough: lights, and up. */
  const ready = (): void => {
    if (!n.data.entering) return;
    n.data.entering = 0;
    feetWant = 0;
    game.fight.screen.dim(0);
    o.lights?.(1);
    game.boss(STARS.danso.name, 1);
    f.sight = 60;
    game.fight.wake(n);
    f.cool = 0.55;
  };

  const overture = (dt: number): void => {
    t += dt;
    const v = Math.max(0.45, loud(game, n, 40));
    const at = (s: number, k: number, fn: () => void): void => {
      if (step === k && t >= s) {
        step = k + 1;
        fn();
      }
    };
    // tik, tik, dark, and a little light again
    const flick = t < 0.9 ? (Math.sin(t * 47) + Math.sin(t * 31) > 0.5 ? 0.72 : 0.1) : t < 2.7 ? 0.5 + Math.sin(t * 60) * 0.03 : Math.max(0, 0.5 - (t - 2.7) * 1.4);
    game.fight.screen.dim(flick);
    o.lights?.(1 - flick);
    at(0, 0, () => {
      game.audio.synth('lampFail', (s) => {
        // the tube tries, tries again, and gives up
        for (const [d, k] of [[0, 1], [0.05, 0.5], [0.19, 0.8], [0.42, 0.45], [0.47, 0.7], [0.72, 1]]) s.knock([1480, 2350, 3900], 0.1 * k, 0.03, d);
        s.noise(0.75, 240, 3, 0.09, 'bandpass', 0.02);
      });
      feetWant = 1;
    });
    // three notes and a long one, out of the dark: everybody knows that flute
    at(0.55, 1, () => game.audio.synth('danso', (s) => [[0, 0.22, 0], [1, 0.22, 0.21], [2, 0.24, 0.42], [1, 1.05, 0.65]].forEach(([i, long, d]) => tone(s, TONES[i], long, 0.19 * v, d)), pan(game, n)));
    at(1.2, 2, () => game.fx.pop('삐이이', n.person.head.getWorldPosition(n.person.head.position.clone()).setY(room.floorAt(o.x, o.z) + 2.15), 'snap', 1.2));
    at(2.3, 3, () => {
      n.data.entering = 1;
      game.audio.synth('dansoLook', (s) => {
        s.tone(98, 0.8, 'triangle', 0.3, 65);
        s.noise(0.3, 240, 1, 0.3, 'lowpass');
      });
      game.feel.addTrauma(0.15);
    });
    at(3.0, 4, () => {
      game.say(n, o.line ?? '단소 불어 본 적 있나', 1.7, 'loud');
      feetWant = 0;
    });
  };
  if (intro) {
    let first = false;
    entrance(game, n, 'danso', function* (s) {
      first = true;
      const { cine } = game;
      // the far end of the car, from down on the floor
      yield* cine.shot(1.15, { p: s.near(4.2, 0.3, 0.34), l: s.near(0, 0, 0.8), fov: 40 }, { p: s.near(3.7, 0.3, 0.34), l: s.near(0, 0, 0.85), fov: 38 });
      // fingers, holes, the brim of a hat
      yield* cine.shot(1.15, { p: s.near(0.95, 0.85, 1.0), l: s.near(0.16, -0.02, 1.02), fov: 36, roll: 0.07 }, { p: s.near(0.9, 0.72, 1.05), l: s.near(0.14, -0.02, 1.12), fov: 33, roll: 0.03 });
      // and up it goes
      yield* cine.shot(1.0, { p: s.near(1.5, 0.12, 0.92), l: s.near(0, 0, 1.36), fov: 36, roll: -0.04 }, { p: s.near(1.3, 0.08, 0.98), l: s.near(0, 0, 1.4), fov: 32, roll: -0.02 });
    }, (s) => {
      if (!first) t = Math.max(t, 2.3);
      return [{ p: s.near(1.9, 0.7, 0.4), l: s.near(0, -0.1, 1.14), fov: 56, roll: -0.06 }, { p: s.near(2.7, 0.42, 0.46), l: s.near(0, -0.04, 1.06), fov: 50, roll: 0 }];
    }, ready);
  }

  f.tick = (m, dt) => {
    if (n.data.entering) overture(dt);
    // they know what is coming along the floor
    const id = f.mv?.id;
    const acting = f.state === 'wind' || f.state === 'strike';
    if (!n.data.entering) feetWant = acting && (id === 'sweep' || id === 'high' || id === 'whirl') ? 1 : 0;
    feet += (feetWant - feet) * (1 - Math.exp(-dt * 12));
    act?.(m, dt);
  };

  const also = f.onKo;
  f.onKo = (m) => {
    also?.(m);
    if (over) return;
    over = true;
    feet = 0;
    game.slowmo(1.1);
    game.say(n, '소리 참 좋았는데', 2, 'loud');
    o.onDown?.();
    const here = crowd.filter((c) => game.npcs.includes(c) && c.canInteract && !c.resolved);
    // the applause
    game.later(1100, () => {
      if (here.length === 0) return;
      clap = 1;
      game.audio.crowdOoh?.();
      for (let i = 0; i < 26; i += 1) {
        game.later(i * 85 + game.rng() * 60, () => game.audio.synth('clap', (s) => {
          for (let q = 0; q < Math.min(4, here.length); q += 1) s.noise(0.03, 1500 + game.rng() * 900, 1.6, 0.13, 'bandpass', game.rng() * 0.08);
        }));
      }
      here.slice(0, 3).forEach((c, i) => game.later(200 + i * 520, () => game.say(c, PRAISE[Math.floor(game.rng() * PRAISE.length)], 1.4)));
    });
    // and a seat
    game.later(2700, () => {
      const seated = here.filter((c) => c.state === 'seated' && c.seat).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
      const kind = seated[0];
      const seat = kind?.seat ?? null;
      if (kind && seat) {
        game.getUp(kind);
        game.releaseHome(kind);
        kind.yaw = Math.atan2(player.pos.x - kind.pos.x, player.pos.y - kind.pos.y);
        game.say(kind, '여기 앉으세요', 2.4);
        game.later(500, () => {
          // out of the way, along the bench
          const side = kind.pos.x < player.pos.x ? -1 : 1;
          kind.target = kind.pos.clone();
          kind.target.x += side * 1.1;
          kind.state = 'walk';
        });
      }
      clap = 0;
      rest();
      o.onDone?.(seat);
    });
  };

  return {
    npc: n,
    get phase() {
      return over ? 4 : n.data.entering ? 0 : (dansoKit(n)?.phase ?? 1);
    },
  };
}
