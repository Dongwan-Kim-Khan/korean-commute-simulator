import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, goes, part, pick, poses, prowl, runs, see, shove, sound, stand, tall, volley, waves, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, clamp01, foot, grip, hand, loseGrip, sign, spot, type Grip } from './kit';

/**
 * 확성기의 루치아노. He has news about the last stop, and one of those things that make it louder.
 *  words  one syllable after the other, as large as they are loud: back where they came from
 *  howl   the microphone too near to the horn: along the floor
 *  blast  straight down the car: out of the way
 *  bonk   with the thing itself: can be answered
 */
declare module '../../entities/Props' {
  interface PropNames {
    bigHorn: 1; soundRing: 1; sayBlock: 1; battery: 1;
  }
}
const RED = '#e0342c';
const PAPER = '#fffdf5';
defineProp('bigHorn', (k, at0) => {
  // held at the origin, speaks along +z
  k.add(new THREE.CylinderGeometry(0.205, 0.056, 0.36, 28).rotateX(Math.PI / 2), PAPER, at0(0, 0.03, 0.2));
  k.add(new THREE.TorusGeometry(0.205, 0.02, 9, 30), RED, at0(0, 0.03, 0.38));
  k.add(new THREE.CylinderGeometry(0.182, 0.182, 0.012, 28).rotateX(Math.PI / 2), '#33343f', at0(0, 0.03, 0.38));
  k.add(new THREE.ConeGeometry(0.062, 0.09, 18).rotateX(Math.PI / 2), RED, at0(0, 0.03, 0.42));
  k.add(new THREE.CylinderGeometry(0.068, 0.068, 0.17, 18).rotateX(Math.PI / 2), RED, at0(0, 0.03, -0.05));
  k.add(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 18).rotateX(Math.PI / 2), '#33343f', at0(0, 0.03, -0.15));
  k.add(softBox(0.05, 0.15, 0.062, 0.45, 10), '#33343f', at0(0, -0.07, -0.02, 1, 1, 1, 0.12, 0, 0));
  k.add(softBox(0.02, 0.045, 0.03, 0.4, 8), '#ffd23f', at0(0, -0.045, 0.025));
});
defineProp('soundRing', (k) => {
  k.add(new THREE.TorusGeometry(0.5, 0.032, 8, 34), '#ffffff', undefined, 0, 0, null, 0.7);
});
defineProp('sayBlock', (k, at0) => {
  k.add(softBox(0.36, 0.36, 0.13, 0.22, 14), PAPER, at0(0, 0, 0));
  k.add(softBox(0.385, 0.385, 0.09, 0.22, 14), RED, at0(0, 0, 0));
});
defineProp('battery', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14), '#2d3038', at0(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.0355, 0.0355, 0.035, 14), '#ffb83a', at0(0, 0.042, 0));
  k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10), '#dfe3ea', at0(0, 0.067, 0));
});
const FACE = new THREE.PlaneGeometry(0.31, 0.31);
/** A syllable one can walk into. */
function letter(ch: string): THREE.Object3D {
  const g = new THREE.Group();
  g.add(makeProp('sayBlock'));
  const { material } = sign(ch, 1, 1, { bg: PAPER, ink: '#1d2433' });
  for (const s of [0, 1]) {
    const m = new THREE.Mesh(FACE, material);
    m.position.z = s ? -0.068 : 0.068;
    m.rotation.y = s * Math.PI;
    g.add(m);
  }
  return g;
}
const NEWS = ['종점이다', '내리세요', '환승금지', '다왔다고', '집에가라'];

interface Kit {
  horn: Grip;
  boards: THREE.Object3D[];
}
const kits = new WeakMap<Npc, Kit>();
const mouth = (n: Npc, z = 0.75): THREE.Vector3 => spot(n, -0.05, 1.32, z);
const squeal = (n: Npc, game: GameApi, sec = 0.5): void => sound(n, game, 'feedback', (s, v) => {
  s.tone(1480, sec, 'sine', 0.09 * v, 1960);
  s.tone(2220, sec * 0.8, 'sine', 0.05 * v, 2640, sec * 0.15);
  s.noise(sec, 2600, 5, 0.12 * v);
}, 30);
const honk = (n: Npc, game: GameApi, f = 190): void => sound(n, game, 'hornVoice', (s, v) => {
  s.tone(f, 0.17, 'sawtooth', 0.16 * v, f * 0.86);
  s.tone(f * 2.02, 0.14, 'square', 0.06 * v, f * 1.8);
  s.noise(0.09, 1300, 2, 0.2 * v);
}, 26);

export const luciano: VillainDef = {
  name: STARS.horn.name,
  page: '종점이 가까웠다고 확성기로 알려 준다. 글자는 한 자씩 차서 돌려주고, 빨간 길이 깔리면 옆으로 비킨다. 삐 소리가 나면 바닥을 보고 뛴다',
  style: 'boss',
  busy: true,
  lines: ['종점이 가까웠습니다', '다 왔습니다 여러분'],
  arm: { hp: 40, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#eebf98', outfit: 'coat', top: RED, bottom: '#2f3345', hairStyle: 'cap', hat: RED, hair: '#33302e', shoes: '#23252e', height: 1.07, width: 1.06, eyes: 1.12,
    wear: (t) => {
      // a box on his back that the noise comes out of as well
      t.put('chest', shape('luBox', () => softBox(0.32, 0.36, 0.15, 0.2, 14)), '#33343f', 0, 0.94, t.front(-0.3));
      for (const y of [0.86, 1.02]) {
        t.put('chest', shape('luCone', () => new THREE.CylinderGeometry(0.066, 0.066, 0.02, 20)), '#8a90a4', 0, y, t.front(-0.38), { r: [Math.PI / 2, 0, 0] });
        t.put('chest', shape('luCone2', () => new THREE.SphereGeometry(0.03, 12, 8)), PAPER, 0, y, t.front(-0.385), { s: [1, 1, 0.5] });
      }
      // what the boards hang on
      for (const s of [1, -1]) t.put('chest', shape('luStrap', () => new THREE.TorusGeometry(0.19, 0.016, 7, 16, Math.PI)), PAPER, s * 0.12, 0.98, 0, { r: [0, Math.PI / 2, 0], s: [1.15, 0.78, 1] });
    },
  },
  dress: (n) => {
    const horn = grip(n, 'R', makeProp('bigHorn'), 0);
    // a board in front, for those at the back
    const front = sign('종점이\n가까웠다', 0.42, 0.34, { bg: PAPER, ink: RED, edge: RED });
    front.position.set(0, 0.12, 0.262);
    front.rotation.x = -0.07;
    n.person.chest.add(front);
    kits.set(n, { horn, boards: [front] });
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 7) * 0.03;
      hand(p, 'R', k, -0.1, 1.2 + w * 0.4, 0.3, [-1, -0.6, 0]);
      hand(p, 'L', k, 0.34, 1.14 + w, 0.16, [1, 0, 0]);
      p.to('chest', k, -0.06 + w * 0.6, Math.sin(t * 0.9) * 0.16, 0);
      p.to('head', k, w, 0, 0);
    }, {
      words: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 24) * 0.05 : 0;
        hand(p, 'R', 1, -0.08, 1.21, 0.32 + w, [-1, -0.6, 0]);
        hand(p, 'L', 1, 0.3, 1.0 + 0.45 * u + w * 2, 0.12, [1, 0, 0]);
        p.to('chest', 1, -0.14 * u + w * 2, 0, 0);
      },
      howl: (p, t, u, s) => {
        // turns it on itself
        const w = Math.sin(t * 40) * 0.012;
        hand(p, 'R', 1, -0.26, 0.96 + w, 0.36);
        hand(p, 'L', 1, 0.22, 0.9 + 0.12 * u, 0.4 - w);
        p.to('chest', 1, s > 0 ? 0.1 : -0.1 * u, 0, w * 3);
        p.to('head', 1, -0.15 * u, 0, w * 4);
      },
      blast: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 44) * 0.018 : 0;
        // everything he has
        p.to('chest', 1, s > 0 ? 0.16 : -0.38 * u, 0, w);
        hand(p, 'R', 1, -0.07, 1.2 + w, s > 0 ? 0.42 : 0.24, [-1, -0.6, 0]);
        hand(p, 'L', 1, 0.12, 1.2 - w, s > 0 ? 0.44 : 0.26, [1, -0.6, 0]);
        foot(p, 'L', 1, 0.15, 0.07, 0.3);
        foot(p, 'R', 1, -0.15, 0.07, -0.26);
      },
      bonk: (p, _, u, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.26 * u, 0.4 * u, 0);
          hand(p, 'R', 1, -0.26, 1.0 + 0.5 * u, -0.05 * u, [-1, 0.2, -0.4]);
        } else {
          p.to('chest', 1, 0.6, -0.3, 0);
          hand(p, 'R', 1, -0.02, 0.8, 0.47);
          foot(p, 'L', 1, 0.12, 0.08, 0.3);
        }
        hand(p, 'L', 1, 0.36, 0.9, 0.06);
      },
    }, (p, t) => {
      // is this thing on?
      hand(p, 'R', 1, -0.05, 0.98, 0.34);
      hand(p, 'L', 1, 0.12, 0.98 + Math.max(0, Math.sin(t * 9)) * 0.05, 0.4);
      p.to('head', 1, 0.42, 0, Math.sin(t * 2) * 0.1);
      p.to('chest', 1, 0.24, 0, 0);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.horn.name, Math.max(0.012, f.hp / f.max));
    const off = f.state === 'recover' || f.state === 'stagger';
    if (at(n, 'howl')) aimGrip(k.horn, dt, 0.9, 0.05, 0.35, 16);
    else if (at(n, 'bonk')) aimGrip(k.horn, dt, 0, f.state === 'wind' ? 1 : -0.5, f.state === 'wind' ? -0.1 : 1, 26);
    else if (off) aimGrip(k.horn, dt, 0.4, 0.95, 0.1, 12);
    else aimGrip(k.horn, dt, 0, 0.04 + Math.sin(game.time * 7) * 0.03, 1, 18);
    n.person.mouthOpen = at(n, 'blast', 'strike') || at(n, 'words', 'strike') ? 1 : off ? 0 : Math.max(0, Math.sin(game.time * 14)) * (Math.sin(game.time * 1.7) > -0.3 ? 0.9 : 0);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    if (choose(n, game, d, [['words', 1.7, 2.2, 10], ['howl', 1.4, 0, 8], ['blast', 1.8, 1.6, 12], ['bonk', 2.1, 0, 2.5]])) return true;
    prowl(n, game, dt, d, 2, 4.4, 2.1);
    return true;
  },
  moves: (n, game) => [
    volley(n, game, {
      id: 'words', every: 0.3, count: () => (part(n) === 1 ? 4 : 8), wind: 0.8,
      start: () => {
        n.data.w = (Math.floor(game.rng() * NEWS.length) + 1) % NEWS.length;
        honk(n, game, 150);
      },
      shot: (i) => {
        const w = NEWS[(n.data.w + Math.floor(i / 4)) % NEWS.length];
        return { mesh: letter(w[i % w.length]), dmg: 5, speed: 8.6, spread: i < 4 ? 0 : (i % 2 ? 0.09 : -0.09), spin: [0, 0, (i % 2 ? 1 : -1) * 0.9], from: mouth(n, 0.8) };
      },
      each: (i) => honk(n, game, [196, 220, 247, 174][i % 4]),
    }),
    waves(n, game, {
      id: 'howl', dmg: 8, count: () => 1 + part(n), every: 0.78, colors: [RED, PAPER], speed: 5.6, wind: 0.95, far: 8,
      start: () => {
        squeal(n, game, 0.8);
        game.fx.pop('삐이이', spot(n, 0.1, 1.75, 0.2), 'snap', 1.15);
      },
      each: () => squeal(n, game, 0.34),
    }),
    {
      id: 'blast', ask: 'side', area: { shape: 'lane', r: 12, w: 0.72 }, still: true, wind: 1.05, strike: 3, recover: 1.1, cool: [0.8, 1.6], near: 1.4, far: 12,
      start: () => {
        const f = n.f!;
        const mid = (n.room.minZ + n.room.maxZ) / 2;
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        n.data.bz = THREE.MathUtils.clamp(game.player.pos.y, mid - 0.6, mid + 0.6);
        game.say(n, pick(game, ['다 왔습니다', '여러분']), 1.1, 'loud');
        sound(n, game, 'breathIn', (s, v) => s.sweep(0.7, 400, 1500, 1.4, 0.35 * v));
      },
      ready: (_, __, dt) => {
        n.pos.y += (n.data.bz - n.pos.y) * (1 - Math.exp(-dt * 15));
      },
      act: () => {
        const f = n.f!;
        const c = 2 + part(n);
        const i = Math.floor(f.t / 0.24);
        if (i >= f.shots - 1 && f.shots <= c) {
          f.shots += 1;
          honk(n, game, 130 + f.shots * 14);
          game.feel.addTrauma(0.16);
          const dir = f.dx;
          const z = n.pos.y;
          let x = n.pos.x + dir * 0.85;
          const y = n.room.floorAt(x, z) + 1.18;
          const m = stand(n, game, makeProp('soundRing'), x, y, z, 4);
          m.rotation.y = Math.PI / 2;
          let met = false;
          const { room } = n;
          const dmg = 6 * f.dmgK * game.fight.dmgK;
          goes(n, (dt) => {
            x += dir * 10.5 * dt;
            const gone = x < room.minX + 0.2 || x > room.maxX - 0.2;
            if (gone) {
              m.removeFromParent();
              return true;
            }
            m.position.x = x;
            const s = Math.min(1.75, m.scale.y + dt * 5.5);
            m.scale.set(s, s * 0.95, 1);
            const { player } = game;
            if (!met && Math.abs(player.pos.x - x) < 0.4) {
              met = true;
              if (Math.abs(player.pos.y - z) < 0.74 && game.hurt(dmg, dir, 0, 7, n)) game.fx.pop('다 왔다고', game.headPos(null), 'hit', 1.15);
            }
            return false;
          });
          m.scale.setScalar(0.4);
        }
        return f.t > 0.24 * c + 0.25;
      },
    },
    blow(n, game, { id: 'bonk', dmg: 12, reach: 2.2, step: 3, word: '뿅', wind: 0.7, hit: () => squeal(n, game, 0.2) }),
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    if (n.data.capped) {
      squeal(n, game, 0.3);
      return;
    }
    loseGrip(n, game, k.horn, { up: 4, away: 2, stay: 16 });
  },
};

export const lucianoShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    // it is the loud end one sees first
    s.him((p) => {
      hand(p, 'R', 1, -0.08, 1.24, 0.4, [-1, -0.6, 0]);
      hand(p, 'L', 1, 0.1, 1.2, 0.36, [1, -0.6, 0]);
    });
    let k = 0;
    yield* see(s, 1.25, [[0.0, 1.32, 2.0], [-0.06, 1.28, 0.7], 34], [[-0.04, 1.3, 1.62], [-0.07, 1.28, 0.7], 28], (q) => {
      if (q > 0.3 && k === 0) {
        k = 1;
        game.say(n, '아 아', 0.8, 'loud');
        honk(n, game, 170);
      } else if (q > 0.6 && k === 1) {
        k = 2;
        honk(n, game, 170);
      }
    }, [0, 0]);
    squeal(n, game, 0.7);
    game.feel.addTrauma(0.35);
    game.fx.pop('삐이이', spot(n, 0.2, 1.75, 0.2), 'snap', 1.3);
    // everybody else in the car
    yield* see(s, 0.9, [[0.75, 0.95, 1.5], [0, 1.02, 0.2], 44], [[0.6, 1.0, 1.35], [0, 1.06, 0.2], 40], undefined, [-0.09, -0.04]);
    s.him((p, t) => {
      const w = Math.sin(t * 9) * 0.03;
      hand(p, 'R', 1, -0.36, 0.84, 0.22);
      hand(p, 'L', 1, 0.3, 1.5 + w, 0.14, [1, 0, 0]);
      p.to('head', 1, -0.1, 0, 0);
    });
    game.say(n, '종점이 가까웠습니다', 1.5, 'loud');
    yield* see(s, 1.35, [[-0.3, 1.2, 1.5], [0, 1.32, 0], 40], [[-0.16, 1.24, 1.32], [0, 1.36, 0], 35]);
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    return tall(s, { h: 0.4, look: 1.08 });
  },
  duel: {
    gap: 0.98, last: '마지막으로 한 말씀만', finish: ['bag', 'axe'],
    hold: (_, q) => shove(q, 1.06, 0.16),
    meet: (s) => squeal(s.n, s.game, 0.3),
    won: (s) => {
      // it runs on four of these
      const { n, game } = s;
      sound(n, game, 'powerDown', (e) => e.tone(420, 0.6, 'sawtooth', 0.12, 70));
      for (let i = 0; i < 4; i += 1) {
        const m = makeProp('battery');
        m.scale.setScalar(1.5);
        m.position.copy(spot(n, 0, 1.1, 0.4));
        game.scene.add(m);
        game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, 3 + game.rng() * 2, (game.rng() - 0.5) * 3], spin: [8, 3, 9], stay: 10, rest: 0.05, bounce: 0.4 });
      }
    },
    out: (s) => {
      // over his head: now only he can hear it
      const { n } = s;
      const k = kits.get(n);
      if (!k) return;
      const o = k.horn.obj;
      n.data.capped = 1;
      o.removeFromParent();
      o.scale.setScalar(1.55);
      o.position.set(0, 0.6, -0.045);
      o.rotation.set(Math.PI / 2, 0, 0);
      o.quaternion.setFromEuler(o.rotation);
      n.person.head.add(o);
    },
    gold: (s) => {
      const h = s.put(makeProp('bigHorn'));
      h.scale.setScalar(0.5);
      h.position.set(-0.1, -0.17, 0.29);
      h.rotation.set(0.1, -0.45, 0);
      s.hero.head.add(h);
      s.game.audio.synth('testing', (e) => {
        e.tone(240, 0.16, 'sawtooth', 0.12, 210);
        e.tone(240, 0.2, 'sawtooth', 0.12, 205, 0.3);
      });
    },
  },
  praise: ['고막 나갈 뻔했네', '종점 아직 멀었어요', '아 조용하다'],
  tug: (n, game, q) => sound(n, game, 'hornTug', (s) => s.tone(170 + clamp01(q) * 240, 0.08, 'sawtooth', 0.1)),
};
