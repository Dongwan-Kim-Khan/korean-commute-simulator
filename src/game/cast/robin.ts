import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { inRoom } from '../../world/Rooms';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, foot, hand, lose, loud, pan, spot, TAU } from './kit';

/**
 * 접이식의 로빈. Takes a folding bicycle through a full train and does not get off it.
 *  ride  따르릉, and the whole length of the car: out of the lane, or up on a strap. The far wall stops him.
 *  spin  round on the front wheel: over it
 *  hop   up, and down where the player stood
 *  fold  from the second third on: it folds, and it flies. Until he has it back he is only somebody in tight trousers.
 */
declare module '../../entities/Props' {
  interface PropNames {
    bikeFrame: 1;
    bikeWheel: 1;
    bikeFolded: 1;
  }
}
type K = Parameters<Parameters<typeof defineProp>[1]>[0];
type At = Parameters<Parameters<typeof defineProp>[1]>[1];
const PAINT = '#ff6a2b';
const STEEL = '#e6ebf3';
const DARK = '#1b1d26';
/** A pipe from (y0, z0) to (y1, z1), x across. */
function pipe(k: K, at: At, x: number, y0: number, z0: number, y1: number, z1: number, r: number, color: string): void {
  const l = Math.hypot(y1 - y0, z1 - z0);
  k.add(new THREE.CylinderGeometry(r, r, l, 10), color, at(x, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, Math.atan2(z1 - z0, y1 - y0), 0, 0));
}
defineProp('bikeFrame', (k, at) => {
  pipe(k, at, 0, 0.3, -0.42, 0.42, 0.42, 0.034, PAINT);
  k.add(softBox(0.09, 0.1, 0.07, 0.4, 10), STEEL, at(0, 0.36, 0.0));
  pipe(k, at, 0, 0.24, -0.1, 0.64, -0.24, 0.022, STEEL);
  k.add(softBox(0.15, 0.06, 0.26, 0.6, 12), DARK, at(0, 0.67, -0.25));
  pipe(k, at, 0, 0.36, 0.44, 0.98, 0.33, 0.021, STEEL);
  k.add(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 10), DARK, at(0, 0.99, 0.33, 1, 1, 1, 0, 0, Math.PI / 2));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10), PAINT, at(s * 0.2, 0.99, 0.33, 1, 1, 1, 0, 0, Math.PI / 2));
    pipe(k, at, s * 0.045, 0.2, 0.47, 0.42, 0.43, 0.012, STEEL);
    pipe(k, at, s * 0.045, 0.2, -0.46, 0.32, -0.1, 0.012, PAINT);
    k.add(new THREE.BoxGeometry(0.08, 0.016, 0.05), DARK, at(s * 0.1, 0.24 + s * 0.09, -0.08));
  }
  k.add(new THREE.SphereGeometry(0.032, 10, 8), STEEL, at(0.1, 1.02, 0.33));
  k.add(new THREE.SphereGeometry(0.035, 10, 8), '#fff4c8', at(0, 0.86, 0.39), 0, 0, null, 1);
  k.add(new THREE.SphereGeometry(0.03, 10, 8), '#ff3a2e', at(0, 0.5, -0.3), 0, 0, null, 0.9);
});
const wheel = (k: K, at: At, x: number, y: number, z: number): void => {
  k.add(new THREE.TorusGeometry(0.17, 0.03, 10, 26), DARK, at(x, y, z, 1, 1, 1, 0, Math.PI / 2, 0));
  k.add(new THREE.TorusGeometry(0.142, 0.011, 6, 24), STEEL, at(x, y, z, 1, 1, 1, 0, Math.PI / 2, 0));
  k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 10), STEEL, at(x, y, z, 1, 1, 1, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i += 1) k.add(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 5), STEEL, at(x, y, z, 1, 1, 1, (i * Math.PI) / 4, 0, 0));
};
defineProp('bikeWheel', (k, at) => wheel(k, at, 0, 0, 0));
defineProp('bikeFolded', (k, at) => {
  wheel(k, at, 0.07, -0.05, 0.02);
  wheel(k, at, -0.07, -0.05, -0.03);
  pipe(k, at, 0.15, -0.06, -0.2, 0.05, 0.22, 0.034, PAINT);
  pipe(k, at, -0.15, 0.04, -0.22, -0.02, 0.2, 0.034, PAINT);
  k.add(softBox(0.15, 0.06, 0.24, 0.6, 12), DARK, at(0, 0.2, -0.05));
  k.add(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), DARK, at(0.02, 0.02, 0.24, 1, 1, 1, 0.2, 0, 0.15));
  k.add(softBox(0.1, 0.1, 0.07, 0.4, 10), STEEL, at(0.15, 0, 0.02));
});

/** How high he sits on it. */
const LIFT = 0.2;
interface Kit {
  bike: THREE.Group;
  wheels: THREE.Object3D[];
  went: number;
  x: number;
  z: number;
  /** Folded up in his hands (0..1), or gone altogether. */
  fold: number;
  packed: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
export const robinKit = (n: Npc): Kit | undefined => kits.get(n);
export const part = (n: Npc): 1 | 2 | 3 => {
  const q = n.f ? n.f.hp / n.f.max : 1;
  return q > 0.68 ? 1 : q > 0.35 ? 2 : 3;
};

export function bell(n: Npc, game: GameApi): void {
  const v = loud(game, n, 22);
  game.audio.synth('bikeBell', (s) => {
    for (let i = 0; i < 9; i += 1) s.knock([2350, 3120, 4700], 0.12 * v, 0.22, i * 0.045);
    for (let i = 0; i < 9; i += 1) s.knock([2350, 3120, 4700], 0.12 * v, 0.3, 0.56 + i * 0.045);
  }, pan(game, n));
}

export const robin: VillainDef = {
  name: STARS.bike.name,
  page: '사람 꽉 찬 칸에 자전거를 타고 들어온다. 따르릉 하면 바닥에 뜬 길에서 비키거나 손잡이에 매달린다. 끝까지 가서 벽에 박으면 그때가 기회',
  style: 'charge',
  busy: true,
  lines: ['지나갑니다', '접으면 되잖아요'],
  arm: { hp: 40, guard: true, ring: 5, sight: 14, soft: 0.5 },
  look: {
    skin: '#f0c9a6', outfit: 'casual', top: '#17c3b2', sleeves: '#101820', bottom: '#101820', hairStyle: 'short', hair: '#2a2221', shoes: '#f7ff3c', height: 1.06, width: 1.02, gloves: '#101820', shades: '#ff8a1e',
    wear: (t) => {
      // the helmet of somebody who means it, and a number on the back
      const shell1 = shape('aeroHelm', () => new THREE.SphereGeometry(0.29, 20, 12, 0, TAU, 0, Math.PI * 0.52));
      t.put('head', shell1, '#ff6a2b', 0, 1.43, -0.02, { s: [1, 0.98, 1.2], r: [-0.1, 0, 0] });
      const slot = shape('aeroSlot', () => softBox(0.035, 0.03, 0.3, 0.5, 10));
      for (const x of [-0.12, 0, 0.12]) t.put('head', slot, '#101820', x, 1.7 - Math.abs(x) * 0.42, -0.06, { r: [-0.1, 0, -x * 1.6] });
      t.put('chest', shape('raceNo', () => softBox(0.24, 0.2, 0.02, 0.2, 10)), '#fffdf5', 0, 0.9, -0.21);
      t.put('chest', shape('stripe', () => new THREE.TorusGeometry(0.2, 0.022, 8, 22)), '#f7ff3c', 0, 0.86, 0, { r: [Math.PI / 2, 0, 0], s: [1.06, 0.98, 1] });
    },
  },
  dress: (n) => {
    const bike = new THREE.Group();
    const wheels = [makeProp('bikeWheel'), makeProp('bikeWheel')];
    wheels[0].position.set(0, 0.2, 0.47);
    wheels[1].position.set(0, 0.2, -0.46);
    bike.add(makeProp('bikeFrame'), ...wheels);
    n.person.root.add(bike);
    const packed = makeProp('bikeFolded');
    packed.visible = false;
    n.person.chest.add(packed);
    packed.position.set(0, 0.2, 0.44);
    kits.set(n, { bike, wheels, went: 0, x: n.pos.x, z: n.pos.y, fold: 0, packed });
    n.data.ped = 0;
    n.person.own = (p, t, u, s) => {
      const k = kits.get(n);
      const f = n.f;
      if (!k || !f || f.state === 'ko') return;
      const id = f.mv?.id;
      const act = f.state === 'wind' || f.state === 'strike';
      if (!k.bike.visible) {
        if (k.packed.visible) {
          // over the head with it
          const q = act ? clamp01(u * 1.3) : 0;
          hand(p, 'L', 1, 0.2, 1.0 + q * 0.42, 0.42 - q * 0.22);
          hand(p, 'R', 1, -0.2, 1.0 + q * 0.42, 0.42 - q * 0.22);
          p.add('chest', -0.3 * q);
        } else if (f.state === 'recover') {
          // where did it go
          p.to('chest', 1, 0.35, Math.sin(t * 2) * 0.4, 0);
          hand(p, 'L', 1, 0.34, 0.6, 0.16);
          hand(p, 'R', 1, -0.34, 0.6, 0.16);
        }
        return;
      }
      const w = n.data.ped;
      const tuck = act && id === 'ride' ? Math.max(u, s) : 0.35;
      p.to('chest', 1, 0.24 + tuck * 0.34, 0, act && id === 'spin' ? 0.3 : 0);
      p.to('head', 1, -0.2 - tuck * 0.32, 0, 0);
      hand(p, 'L', 1, 0.2, 0.9, 0.37, [1, -0.3, -0.4]);
      hand(p, 'R', 1, -0.2, 0.9, 0.37, [-1, -0.3, -0.4]);
      foot(p, 'L', 1, 0.1, 0.1 + Math.sin(w) * 0.08, -0.02 + Math.cos(w) * 0.08, [0.3, 0, 1]);
      foot(p, 'R', 1, -0.1, 0.1 - Math.sin(w) * 0.08, -0.02 - Math.cos(w) * 0.08, [-0.3, 0, 1]);
    };
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    const on = k.bike.visible;
    // wheels and feet go as far as he does
    const dx = n.pos.x - k.x;
    const dz = n.pos.y - k.z;
    k.x = n.pos.x;
    k.z = n.pos.y;
    const v = dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw);
    for (const m of k.wheels) m.rotation.x += v / 0.2;
    n.data.ped += v * 3.2;
    const air = f.state === 'strike' && f.mv?.id === 'hop' ? n.data.air ?? 0 : 0;
    n.lift = (on ? LIFT : 0) + air;
    k.bike.position.y = -LIFT;
    if (on) {
      n.person.walkAmount = 0;
      n.person.run = 0;
    }
    if (f.awake) game.boss(STARS.bike.name, Math.max(0.012, f.hp / f.max));
    // the lock on its chain brings it back
    if (!on && !k.packed.visible && f.state === 'near' && !game.cine.on) {
      k.bike.visible = true;
      game.fx.pop('철컥', spot(n, 0, 1.2, 0.3), 'snap', 1);
      game.audio.clang(0.8);
    }
    void dt;
  },
  brain: (n, game, dt, d) => {
    const f = n.f!;
    if (!f.awake) return false;
    const { player, fight } = game;
    const mid = (n.room.minZ + n.room.maxZ) / 2;
    if (f.cool <= 0 && !game.body.safe) {
      const r = game.rng();
      const id = d < 2.1 ? (r < 0.6 ? 'spin' : 'hop') : part(n) > 1 && r < 0.3 && d > 2.6 ? 'fold' : r < 0.72 ? 'ride' : 'hop';
      if (fight.go(n, id)) return true;
    }
    fight.aimAt(n, dt, 7);
    // rolls to and fro, always with some room between them
    const want = d < 4 ? -1 : d > 6.4 ? 1 : Math.sin(game.time * 1.3) > 0 ? 0.35 : -0.35;
    const v = 2.6 * want * f.speedK * fight.speedK;
    const x = n.pos.x + f.dx * v * dt;
    const z = n.pos.y + f.dz * v * dt + (Math.abs(n.room.maxZ - n.room.minZ) < 4 ? (mid - n.pos.y) * dt * 1.5 : 0);
    if (inRoom(n.room, x + f.dx * Math.sign(v) * 0.7, z, 0.1)) n.pos.set(x, z);
    void player;
    return true;
  },
  moves: (n, game) => [
    {
      id: 'ride', ask: 'side', area: { shape: 'lane', r: 12, w: 0.46 }, wind: 1.0, strike: 2.1, recover: 0.4, cool: [0.9, 1.6], near: 0, far: 14,
      start: () => {
        bell(n, game);
        n.data.hits = 0;
      },
      act: (_, q, dt, first) => {
        const { fight } = game;
        if (first) game.audio.synth('bikeGo', (s) => s.sweep(1.6, 300, 1500, 1.4, 0.2 * loud(game, n, 22), 0, 0.6), pan(game, n));
        const go = fight.dashOn(n, 8.4 * Math.min(1, 0.4 + q * 5), dt);
        n.person.walkAmount = 0;
        fight.bowl(n, 0.9, 3);
        if (fight.tryHit(n, 0.95, 15, 9, { high: 0.85, under: true })) game.fx.pop('따르릉', game.headPos(null), 'hit', 1.1);
        if (game.rng() < 0.5) game.fx.landDust(spot(n, 0, 0.05 - n.lift, -0.5), 2, 1.4);
        if (go) return undefined;
        // the wall has always been there
        game.audio.wallThud(1.2);
        game.audio.clang(1);
        game.feel.addTrauma(0.32);
        game.fx.burst(spot(n, 0, 0.8, 0.5), 1, 0.05);
        game.fx.pop('쾅', game.headPos(n), 'hit', 1.2);
        fight.stun(n, 2.3);
        game.say(n, ['브레이크가', '앞을 봤어야', '제 휠'][Math.floor(game.rng() * 3)], 1.4, 'loud');
        return true;
      },
    },
    {
      id: 'spin', ask: 'jump', area: { shape: 'round', r: 1.9 }, wind: 0.72, strike: 0.55, recover: 0.8, cool: [1, 1.8], near: 0, far: 2.2,
      act: (_, q, dt, first) => {
        if (first) game.audio.throwWhoosh(1.1);
        n.yaw += (TAU / 0.55) * dt;
        if (game.rng() < 0.7) game.fx.landDust(spot(n, 0, 0.05 - n.lift, -0.6), 2, 2);
        if (q > 0.1) game.fight.tryHit(n, 1.8, 10, 6, { round: true, high: 0.24, under: true });
      },
    },
    {
      id: 'hop', ask: 'side', area: { shape: 'round', r: 1.1, there: true }, wind: 0.82, strike: 0.62, recover: 1.2, cool: [1, 1.8], near: 0, far: 7,
      ready: (_, q) => {
        n.data.air = 0;
        k0(n, -0.12 * Math.sin(clamp01(q) * Math.PI));
      },
      act: (_, q, __, first) => {
        const s = n.f!.spot;
        if (!s) return true;
        if (first) {
          n.data.fx = n.pos.x;
          n.data.fz = n.pos.y;
          game.audio.jump();
        }
        const e = clamp01(q * 1.12);
        n.pos.set(n.data.fx + (s.x - n.data.fx) * e, n.data.fz + (s.z - n.data.fz) * e);
        const roof = (n.room.ceil ?? 9) - n.room.floorAt(n.pos.x, n.pos.y) - 2.12;
        n.data.air = Math.sin(e * Math.PI) * Math.min(0.9, Math.max(0.15, roof));
        if (e < 1) return undefined;
        n.data.air = 0;
        game.fight.tryHit(n, 1.25, 13, 7, { round: true });
        game.fight.shock(n, 4.4, 5.4, 7 * n.f!.dmgK * game.fight.dmgK, '#ff9a4a');
        game.audio.wallThud(1);
        game.feel.addTrauma(0.3);
        game.fx.landDust(spot(n, 0, 0.05 - n.lift, 0), 14, 3);
        return true;
      },
      end: () => {
        n.data.air = 0;
      },
    },
    {
      id: 'fold', ask: 'side', area: { shape: 'round', r: 1.0, there: true }, wind: 1.1, strike: 0.35, recover: 2.3, cool: [0.4, 0.9], near: 2.2, far: 9,
      start: () => {
        const k = kits.get(n)!;
        k.bike.visible = false;
        k.packed.visible = true;
        game.say(n, '접으면 되잖아요', 1.2, 'loud');
        game.audio.synth('bikeFold', (s) => {
          for (const [i, t] of [0, 0.16, 0.34].entries()) s.knock([900 + i * 260, 2100, 3300], 0.2, 0.07, t);
        }, pan(game, n));
      },
      act: (_, __, ___, first) => {
        const k = kits.get(n)!;
        const s = n.f!.spot;
        if (!first || !s) return;
        k.packed.visible = false;
        const m = makeProp('bikeFolded');
        const y = n.room.floorAt(s.x, s.z);
        game.fight.fire(n, {
          mesh: m, scale: 1.25, dmg: 14, speed: 8.5, fall: 12, solid: true, r: 0.62, spin: [6, 0, 3], from: spot(n, 0, 1.7, 0.4), to: new THREE.Vector3(s.x, y + 0.25, s.z),
          onLand: (q) => {
            game.audio.clang(1.1);
            game.audio.wallThud(0.8);
            game.feel.addTrauma(0.22);
            game.fx.landDust(q.pos, 12, 2.6);
            game.fight.bits.leave(q.mesh, n.room, 1.9);
            return true;
          },
        });
      },
    },
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    n.lift = 0;
    if (!k) return;
    k.packed.visible = false;
    if (!k.bike.visible) return;
    // it folds by itself after all
    k.bike.visible = false;
    const m = makeProp('bikeFolded');
    m.scale.setScalar(1.25);
    m.position.copy(spot(n, 0, 0.6, 0.2));
    game.scene.add(m);
    lose(n, game, m, { up: 5, away: 1.2, rest: 0.25, stay: 20, sound: () => game.audio.clang(1) });
  },
};

/** Knees bent before the jump. */
function k0(n: Npc, y: number): void {
  n.person.raise = y;
}
