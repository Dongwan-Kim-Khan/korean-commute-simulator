import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, dash, part, pick, poses, prowl, puffs, rain, roll, runs, see, shove, sound, stand, tall, volley, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, clamp01, ease, foot, grip, hand, loseGrip, spot, type Grip } from './kit';

/**
 * 눈오리 집게의 스벤. It has been snowing since two, and he has been at it since two.
 *  ducks  one after the other, fresh: back
 *  row    mother and all: over them
 *  snap   the tongs themselves, wide open: can be answered
 *  ride   on the big one
 *  nest   from above
 */
declare module '../../entities/Props' {
  interface PropNames {
    snowDuck: 1; tongHalf: 1; duckHat: 1;
  }
}
const SNOW = '#f4f8ff';
const ICE = '#cfe0f7';
const RED = '#ee4035';
defineProp('snowDuck', (k, at0) => {
  // origin on the floor, a hand high at scale 1, looks along +z
  k.add(new THREE.SphereGeometry(0.1, 20, 14), SNOW, at0(0, 0.082, -0.012, 1, 0.82, 1.22));
  k.add(new THREE.ConeGeometry(0.045, 0.085, 14), SNOW, at0(0, 0.118, -0.125, 1, 1, 0.8, -0.85, 0, 0));
  k.add(new THREE.SphereGeometry(0.068, 18, 13), SNOW, at0(0, 0.188, 0.062));
  k.add(softBox(0.058, 0.02, 0.05, 0.6, 8), ICE, at0(0, 0.18, 0.13));
  for (const s of [1, -1]) {
    k.add(new THREE.SphereGeometry(0.05, 12, 9), ICE, at0(s * 0.086, 0.092, -0.025, 0.36, 0.7, 1.15));
    k.add(new THREE.SphereGeometry(0.011, 9, 7), '#2a3350', at0(s * 0.043, 0.207, 0.112));
  }
});
/** Half of it: a long arm with half a duck, hollow, at the end. The other half is this one the other way round. */
defineProp('tongHalf', (k, at0) => {
  k.add(softBox(0.045, 0.05, 0.62, 0.45, 12), RED, at0(0.035, 0, 0.28));
  k.add(new THREE.TorusGeometry(0.05, 0.02, 8, 18), RED, at0(0.06, 0, -0.05, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.15, 20, 14, -Math.PI / 2, Math.PI), RED, at0(0.012, -0.01, 0.66, 0.95, 0.95, 1.15));
  k.add(new THREE.SphereGeometry(0.098, 18, 12, -Math.PI / 2, Math.PI), RED, at0(0.012, 0.115, 0.75));
  k.add(new THREE.CircleGeometry(0.135, 22).rotateY(-Math.PI / 2), '#a3201b', at0(0.004, -0.01, 0.66, 1, 0.95, 1.15));
});
defineProp('duckHat', (k, at0) => {
  // one that has stayed: sits on the wool
  k.add(new THREE.SphereGeometry(0.1, 18, 13), SNOW, at0(0, 0.075, 0, 1, 0.82, 1.2));
  k.add(new THREE.SphereGeometry(0.066, 16, 12), SNOW, at0(0, 0.175, 0.07));
  k.add(softBox(0.055, 0.02, 0.048, 0.6, 8), '#ffa52a', at0(0, 0.168, 0.136));
  for (const s of [1, -1]) k.add(new THREE.SphereGeometry(0.011, 8, 6), '#2a3350', at0(s * 0.042, 0.194, 0.12));
});

interface Kit {
  tong: Grip;
  halves: THREE.Object3D[];
  gape: number;
  inside: THREE.Object3D;
  big: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
const quack = (n: Npc, game: GameApi, k = 1, f = 620): void => sound(n, game, 'quack', (s, v) => {
  s.tone(f, 0.11, 'sawtooth', 0.11 * v * k, f * 0.72);
  s.tone(f * 1.5, 0.09, 'square', 0.04 * v * k, f * 1.1);
  s.noise(0.06, 1500, 3, 0.12 * v * k);
}, 26);
const snapSound = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'tongs', (s, v) => s.knock([880, 1700, 2600], 0.5 * v * k, 0.035), 24);
const crunch = (n: Npc, game: GameApi, k = 1): void => sound(n, game, 'snowBreak', (s, v) => {
  s.noise(0.18, 900, 0.8, 0.6 * v * k, 'bandpass', 0, 380);
  s.noise(0.06, 3000, 1.2, 0.3 * v * k);
}, 26);
const flakes = (game: GameApi, p: THREE.Vector3, c: number, v = 2.2): void => puffs(game, p, c, ['#ffffff', SNOW, ICE], { v, up: 2.2, size: 0.09, g: 5 });

export const sven: VillainDef = {
  name: STARS.duck.name,
  page: '눈이 오면 하루 종일 눈오리를 만든다. 날아오는 오리는 차서 돌려주고, 줄지어 오는 오리는 뛰어넘는다. 큰 오리를 타고 오면 옆으로 비킨다',
  style: 'boss',
  busy: true,
  lines: ['밟지 마세요 작품이에요', '두 시부터 만들었어요'],
  arm: { hp: 38, guard: true, ring: 3.2, sight: 14, soft: 0.45 },
  look: {
    skin: '#f7d2b2', outfit: 'padding', top: '#2f6fd0', bottom: '#2b3044', hairStyle: 'beanie', hat: '#fffdf5', hair: '#e0b04a', scarf: RED, gloves: RED, shoes: '#7a4a2c', flushed: true, height: 1.07, width: 1.08, eyes: 0.94,
    wear: (t) => {
      // stripes, and what has fallen on his shoulders meanwhile
      for (const y of [0.83, 0.93]) t.put('chest', shape(`svBand${y}`, () => new THREE.TorusGeometry(0.236, 0.013, 8, 26)), '#ffd23f', 0, y, 0, { r: [Math.PI / 2, 0, 0], s: [1.02, 0.9, 1] });
      for (const s of [1, -1]) t.put('chest', shape('svSnow', () => new THREE.SphereGeometry(0.075, 14, 9)), '#ffffff', s * 0.2, 1.09, -0.01, { s: [1.15, 0.42, 1.1] });
    },
  },
  dress: (n) => {
    const rig = new THREE.Group();
    const halves = [new THREE.Group(), new THREE.Group()];
    halves[0].add(makeProp('tongHalf'));
    const b = makeProp('tongHalf');
    b.rotation.z = Math.PI;
    halves[1].add(b);
    // upside down on that side: put the head of the duck back on top
    b.scale.y = -1;
    b.rotation.z = 0;
    b.scale.set(-1, 1, 1);
    rig.add(...halves);
    const inside = makeProp('snowDuck');
    inside.position.set(0, -0.1, 0.66);
    inside.scale.setScalar(1.15);
    rig.add(inside);
    const tong = grip(n, 'R', rig, 0);
    const big = makeProp('snowDuck');
    big.scale.setScalar(5.2);
    big.visible = false;
    n.person.root.add(big);
    const top = makeProp('duckHat');
    top.position.set(0, 0.285, -0.02);
    n.person.head.add(top);
    kits.set(n, { tong, halves, gape: 0.2, inside, big });
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 2) * 0.02;
      hand(p, 'R', k, -0.22, 0.9 + w, 0.3);
      hand(p, 'L', k, 0.24, 0.86 - w, 0.28);
      p.to('head', k, 0.06, Math.sin(t) * 0.12, Math.sin(t * 2) * 0.06);
    }, {
      ducks: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 13) : -u;
        hand(p, 'R', 1, -0.16, 1.0 + 0.2 * w, 0.34 + 0.12 * w);
        hand(p, 'L', 1, 0.1, 0.96 + 0.16 * w, 0.36 + 0.1 * w);
        p.to('chest', 1, 0.14 * w, -0.1 * w, 0);
      },
      row: (p, t, u, s) => {
        // go on, off you go
        const w = s > 0 ? Math.sin(t * 9) * 0.1 : 0;
        p.to('chest', 1, 0.5 * u, 0, 0);
        hand(p, 'L', 1, 0.2 + w, 0.56, 0.42);
        hand(p, 'R', 1, -0.26, 0.7, 0.3);
      },
      snap: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.2 * u, 0.5 * u, 0);
          hand(p, 'R', 1, -0.36, 1.05, -0.12 * u, [-1, 0.2, -0.6]);
          hand(p, 'L', 1, 0.0, 1.05, 0.26);
        } else {
          p.to('chest', 1, 0.42, -0.35, 0);
          hand(p, 'R', 1, -0.02, 1.0, 0.46);
          hand(p, 'L', 1, 0.12, 1.0, 0.42);
          foot(p, 'L', 1, 0.12, 0.08, 0.3);
        }
      },
      ride: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 18) * 0.05 : 0;
        // sits, one arm up
        for (const [l, e] of [['L', 1], ['R', -1]] as const) {
          p.to(`th${l}`, u, -1.15, 0, e * 0.5);
          p.to(`sh${l}`, u, 1.1, 0, 0);
        }
        hand(p, 'L', 1, 0.3, 1.0 + 0.4 * u + w, 0.1, [1, 0, 0]);
        hand(p, 'R', 1, -0.18, 0.86, 0.36);
        p.to('chest', 1, s > 0 ? -0.16 : 0.1, 0, w);
      },
      nest: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 11) * 0.1 : 0;
        hand(p, 'R', 1, -0.2, 1.1 + 0.34 * u + w, 0.2);
        hand(p, 'L', 1, 0.24, 1.1 + 0.34 * u - w, 0.2, [1, 0, 0.2]);
        p.to('chest', 1, -0.22 * u - w * 0.4, 0, 0);
        p.to('head', 1, -0.24 * u, 0, 0);
      },
    }, (p, t) => {
      // looks for the pieces
      p.to('chest', 1, 0.5, 0, 0);
      p.to('head', 1, 0.3, Math.sin(t * 3) * 0.3, 0);
      hand(p, 'L', 1, 0.2, 0.56, 0.34);
      hand(p, 'R', 1, -0.24, 0.6, 0.3);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    if (f.state === 'ko') {
      k.big.visible = false;
      return;
    }
    if (f.awake) game.boss(STARS.duck.name, Math.max(0.012, f.hp / f.max));
    // the tongs: how far they are open
    let want = 0.16 + Math.max(0, Math.sin(game.time * 2.4)) * 0.1;
    if (at(n, 'snap')) want = f.state === 'wind' ? 0.75 : 0;
    else if (at(n, 'ducks')) want = f.state === 'wind' ? 0.1 : 0.12 + Math.max(0, Math.sin(game.time * 13)) * 0.5;
    else if (at(n, 'nest')) want = 0.5;
    k.gape += (want - k.gape) * (1 - Math.exp(-dt * (at(n, 'snap', 'strike') ? 40 : 16)));
    k.halves[0].rotation.y = k.gape * 0.55;
    k.halves[1].rotation.y = -k.gape * 0.55;
    k.inside.visible = k.gape < 0.45 && f.state !== 'stagger';
    if (at(n, 'snap')) aimGrip(k.tong, dt, 0, 0.1, 1, 26);
    else if (at(n, 'nest')) aimGrip(k.tong, dt, 0, 1, 0.25, 18);
    else aimGrip(k.tong, dt, 0.1, 0.1, 1, 14);
    const on = at(n, 'ride');
    k.big.visible = on;
    if (on) {
      const q = f.state === 'strike' ? 1 : ease(clamp01(n.person.windup * 1.4));
      k.big.scale.setScalar(5.2 * Math.max(0.05, q));
      n.lift = 0.42 * q + (f.state === 'strike' ? Math.abs(Math.sin(game.time * 14)) * 0.05 : 0);
      k.big.position.y = -n.lift - 0.02;
    } else if (n.data.was) n.lift = 0;
    n.data.was = on ? 1 : 0;
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['ducks', 1.8, 2.2, 11], ['row', 1.6, 1.6, 12], ['snap', 2.1, 0, 2.6], ['ride', 1.6, 2.4, 14], ['nest', p > 1 ? 1.4 : 0.7, 0, 11]])) return true;
    prowl(n, game, dt, d, 2, 4.6, 2.3);
    return true;
  },
  moves: (n, game) => [
    volley(n, game, {
      id: 'ducks', count: () => 2 + part(n), every: 0.46, wind: 0.7,
      start: () => game.say(n, pick(game, ['갓 만든 거예요', '하나 가져가세요']), 1.2, 'loud'),
      shot: (i) => ({ prop: 'snowDuck', scale: 1.75, dmg: 6, speed: 8.8, spread: [0, 0.07, -0.07, 0.03, -0.03][i % 5], spin: [5, 2, 0], from: spot(n, -0.05, 1.05, 0.8), onLand: (s) => {
        flakes(game, s.pos, 6, 1.6);
        crunch(n, game, 0.6);
      }, onHit: () => {
        flakes(game, game.headPos(null), 8, 1.6);
        crunch(n, game);
      } }),
      each: () => {
        snapSound(n, game);
        quack(n, game, 0.7, 560 + game.rng() * 200);
      },
    }),
    roll(n, game, {
      id: 'row', dmg: 9, rows: () => (part(n) === 3 ? 3 : 2), every: 1.0, speed: 5.4, things: 6, w: 1.25, word: '꽥', wind: 0.95,
      start: () => game.say(n, pick(game, ['줄 서서 갑니다', '엄마 따라가']), 1.1, 'loud'),
      make: (i) => {
        const m = makeProp('snowDuck');
        m.scale.setScalar(i === 0 ? 1.9 : 1.35);
        return m;
      },
      move: (m, t, _, i) => {
        m.position.y = n.room.floorAt(m.position.x, m.position.z) + Math.abs(Math.sin(t * 11 + i * 0.6)) * 0.07;
        m.rotation.z = Math.sin(t * 11 + i * 0.6) * 0.16;
      },
      each: () => {
        for (let i = 0; i < 4; i += 1) game.later(i * 80, () => quack(n, game, 0.6, 520 + i * 70));
      },
    }),
    blow(n, game, {
      id: 'snap', dmg: 12, reach: 2.4, step: 2.8, word: '덥석', wind: 0.72,
      swing: () => snapSound(n, game, 1.6),
      hit: () => quack(n, game, 1.2),
    }),
    dash(n, game, {
      id: 'ride', v: 7.2, dmg: 14, word: '꽥', w: 0.62, wind: 1.05, strike: 2.2, stun: 2.6,
      start: () => {
        game.say(n, pick(game, ['대왕오리 나갑니다', '타세요']), 1.2, 'loud');
        quack(n, game, 1.4, 300);
      },
      step: () => {
        n.person.walkAmount = 0;
        if (game.rng() < 0.6) flakes(game, spot(n, (game.rng() - 0.5) * 0.5, 0.1 - n.lift, -0.5), 1, 1.2);
      },
      crash: () => {
        flakes(game, spot(n, 0, 0.4 - n.lift, 0.4), 26, 3.4);
        crunch(n, game, 1.5);
      },
      wall: ['내 대왕오리', '세 시간 걸린 건데', '다시 만들면 돼'],
    }),
    rain(n, game, {
      id: 'nest', dmg: 11, count: () => 1 + part(n), every: 0.56, sec: 1.05, r: 0.78, wind: 0.7,
      start: () => game.say(n, '오리 조심하세요', 1.1, 'loud'),
      fall: (x, z) => {
        const y = n.room.floorAt(x, z);
        const m = stand(n, game, makeProp('snowDuck'), x, y + 5, z, 3);
        m.scale.setScalar(3.6);
        m.rotation.y = game.camYaw + Math.PI;
        const roof = Math.min((n.room.ceil ?? y + 4) - 0.6, y + 4);
        return (q) => {
          m.position.y = y + (roof - y) * (1 - q ** 2.6);
          m.rotation.z = Math.sin(q * 20) * 0.12;
          if (q >= 1) m.removeFromParent();
        };
      },
      land: (x, z) => {
        const p = new THREE.Vector3(x, n.room.floorAt(x, z) + 0.2, z);
        flakes(game, p, 14, 2.8);
        crunch(n, game, 1.2);
        quack(n, game, 0.8, 440);
      },
    }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    n.lift = 0;
    if (!k) return;
    k.big.visible = false;
    loseGrip(n, game, k.tong, { up: 4, away: 1.8, stay: 18 });
    flakes(game, spot(n, 0, 0.8, 0.1), 22, 2.8);
  },
};

export const svenShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    const k = kits.get(n)!;
    // a line of them, and a hand that puts down one more
    const put: THREE.Object3D[] = [];
    const floor = (x: number, z: number): THREE.Vector3 => {
      const v = spot(n, x, 0, z);
      v.y = n.room.floorAt(v.x, v.z);
      return v;
    };
    for (let i = 0; i < 6; i += 1) {
      const d = s.put(makeProp('snowDuck'));
      d.position.copy(floor(0.75 - i * 0.25, 0.75));
      d.rotation.y = n.yaw + 0.1;
      d.visible = i < 4;
      put.push(d);
    }
    k.tong.obj.visible = false;
    s.him((p) => {
      p.to('chest', 1, 0.9, 0, 0);
      hand(p, 'R', 1, -0.2, 0.34, 0.46);
      hand(p, 'L', 1, 0.24, 0.5, 0.3);
      foot(p, 'L', 1, 0.14, 0.07, 0.2);
      foot(p, 'R', 1, -0.14, 0.07, -0.3);
    });
    let c = 4;
    yield* see(s, 1.6, [[0.9, 0.34, 1.75], [0.3, 0.16, 0.75], 40], [[-0.1, 0.3, 1.7], [-0.25, 0.18, 0.75], 36], (q) => {
      if (c < 6 && q > 0.28 + (c - 4) * 0.34) {
        put[c].visible = true;
        flakes(game, put[c].position, 5, 1);
        snapSound(n, game, 1.2);
        quack(n, game, 0.9, 520 + c * 40);
        c += 1;
      }
    }, [0.05, 0]);
    k.tong.obj.visible = true;
    s.him((p, t) => {
      const w = Math.max(0, Math.sin(t * 7)) * 0.04;
      hand(p, 'R', 1, -0.16, 1.14 + w, 0.34);
      hand(p, 'L', 1, 0.14, 1.1 + w, 0.36);
      p.to('head', 1, 0, 0, Math.sin(t * 3) * 0.1);
    });
    game.say(n, '밟지 마세요 작품이에요', 1.5, 'loud');
    snapSound(n, game);
    yield* see(s, 1.4, [[0.4, 1.2, 1.7], [0, 1.24, 0.2], 40], [[0.22, 1.26, 1.45], [0, 1.3, 0.1], 36]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    return tall(s, { h: 0.4, look: 1.1 });
  },
  duel: {
    gap: 1.0, last: '한 마리만 더 만들게요', finish: ['jump', 'axe'],
    hold: (_, q) => shove(q, 1.02, 0.16),
    meet: (s) => {
      snapSound(s.n, s.game, 1.3);
      quack(s.n, s.game);
    },
    won: (s) => {
      const { n, game } = s;
      crunch(n, game, 1.3);
      quack(n, game, 1.2, 760);
      flakes(game, spot(n, 0, 1.1, 0.4), 20, 3);
    },
    out: (s) => {
      // he is one himself now
      const h = makeProp('snowDuck');
      h.scale.setScalar(2.7);
      h.position.set(0, 0.12, -0.04);
      s.n.person.head.add(h);
      crunch(s.n, s.game, 1.4);
    },
    gold: (s) => {
      const h = s.put(makeProp('duckHat'));
      h.scale.setScalar(1.05);
      h.position.set(0, 0.275, -0.02);
      s.hero.head.add(h);
      quack(s.n, s.game, 1.2, 700);
    },
  },
  praise: ['오리 하나 가져가도 돼요?', '손 안 시려요?', '밟을 뻔했네'],
  tug: (n, game, q) => quack(n, game, 0.7, 460 + q * 420),
};
