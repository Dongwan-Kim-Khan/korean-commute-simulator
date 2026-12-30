import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { inRoom, sameSpace, type Seat } from '../../world/Rooms';
import type { Loose } from '../Loose';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, loud, mutter, near, pan, sign, spot, walkTo } from './kit';

/**
 * 가방 던져 자리 맡기. The bag flies over everybody's heads onto the one free seat, and its owner comes after
 * it at full speed. Send the bag somewhere else and the owner goes there too.
 */
declare module '../../entities/Props' {
  interface PropNames {
    duffel: 1;
  }
}
defineProp('duffel', (k, at) => {
  k.add(new THREE.CapsuleGeometry(0.19, 0.36, 6, 20), '#e2382f', at(0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2));
  for (const s of [1, -1]) {
    k.add(new THREE.SphereGeometry(0.192, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2.4), '#24242e', at(s * 0.182, 0, 0, 1, 1, 1, 0, 0, s * -Math.PI / 2));
    // straps all the way round, handles on top
    k.add(new THREE.TorusGeometry(0.194, 0.016, 6, 26), '#24242e', at(s * 0.1, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0));
    k.add(new THREE.TorusGeometry(0.1, 0.016, 6, 18, Math.PI), '#24242e', at(0, 0.18, s * 0.05, 1, 0.9, 1, s * 0.25, 0, 0));
  }
  k.add(new THREE.CapsuleGeometry(0.008, 0.3, 2, 6), '#ffd23c', at(0, 0.192, 0, 1, 1, 1, 0, 0, Math.PI / 2));
});
const H = 0.4;

function makeBag(): THREE.Group {
  const g = new THREE.Group();
  g.add(makeProp('duffel'));
  for (const s of [1, -1]) {
    const tag = sign('자리 있음', 0.38, 0.17, { bg: '#fffdf5', ink: '#d0261e', edge: '#d0261e' });
    tag.position.set(0, -0.005, s * 0.214);
    tag.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(tag);
  }
  for (const m of g.children) {
    m.scale.multiplyScalar(1.16);
    m.position.multiplyScalar(1.16);
  }
  return g;
}

interface Kit {
  /** In the hands. */
  bag: THREE.Group;
  /** Out there. */
  out: Loose | null;
  flying: boolean;
  seat: Seat | null;
  /** Where it is meant to go (world, on the floor or on a seat). */
  aim: THREE.Vector3;
  hy: number;
  hz: number;
}
const kits = new WeakMap<Npc, Kit>();

/** The free seat that makes the bag go past the player; without seats, a place on the floor behind them. */
function choose(n: Npc, game: GameApi, c: Kit): void {
  const p = game.player.pos;
  let best = -Infinity;
  c.seat = null;
  for (const s of n.room.seats) {
    if (s.occupant !== null || s.reserved || s.bag) continue;
    const dx = s.pos.x - n.pos.x;
    const dz = s.pos.z - n.pos.y;
    const l = Math.hypot(dx, dz);
    if (l < 2.6 || l > 9) continue;
    const px = p.x - n.pos.x;
    const pz = p.y - n.pos.y;
    const t = (px * dx + pz * dz) / (l * l);
    // how near it passes to the player, and that it goes on behind them
    const off = Math.hypot(px - dx * t, pz - dz * t);
    const v = -off * 2 - Math.abs(l - Math.hypot(px, pz) - 1.6) * 0.5 + (t > 0.2 && t < 1.1 ? 2 : 0) + game.rng() * 0.6;
    if (v > best) {
      best = v;
      c.seat = s;
    }
  }
  if (c.seat) {
    c.aim.set(c.seat.pos.x, n.room.floorAt(c.seat.pos.x, c.seat.pos.z) + 0.45, c.seat.pos.z);
    return;
  }
  const dx = p.x - n.pos.x;
  const dz = p.y - n.pos.y;
  const l = Math.hypot(dx, dz) || 1;
  for (const far of [2.4, 1.6, 0.8, 0]) {
    c.aim.set(p.x + (dx / l) * far, 0, p.y + (dz / l) * far);
    if (inRoom(n.room, c.aim.x, c.aim.z, 0.4)) break;
  }
  c.aim.y = n.room.floorAt(c.aim.x, c.aim.z);
}

/** The bag lies there now. */
function lay(n: Npc, game: GameApi, c: Kit, x: number, y: number, z: number, vx = 0, vz = 0): void {
  c.flying = false;
  if (!n.f || n.f.state === 'ko' || n.state === 'gone') return;
  const room = n.room;
  const pad = 0.24;
  const px = THREE.MathUtils.clamp(x, room.minX + pad, room.maxX - pad);
  const pz = THREE.MathUtils.clamp(z, room.minZ + pad, room.maxZ - pad);
  const onSeat = c.seat && Math.hypot(c.seat.pos.x - px, c.seat.pos.z - pz) < 0.45;
  const at = onSeat ? c.seat!.pos : null;
  c.out = game.fight.things.put(makeBag(), room, at ? at.x : px, at ? at.z : pz, {
    rx: 0.34, rz: 0.2, h: H, way: 'tumble', speed: 8.5, dmg: 2.4, on: at ? 0.45 : Math.max(0, y - room.floorAt(px, pz)),
    onKick: () => {
      const s = c.seat;
      if (s && !s.occupant) s.reserved = false;
      c.seat = null;
      if (n.f && n.f.state !== 'ko') game.later(180, () => {
        if (n.f && n.f.state !== 'ko') game.say(n, ['내 가방', '그 안에 노트북 있어요', '어디 가 내 가방'][Math.floor(game.rng() * 3)], 1.5, 'loud');
      });
    },
    onHit: (_, m) => {
      if (m !== n) return false;
      game.fx.pop('자기 가방', game.headPos(n), 'strike', 1.1);
      return false;
    },
  }, at ? 0 : n.yaw);
  if (at) {
    c.seat!.reserved = true;
    game.audio.wallThud(0.5);
    game.fx.pop('찜', new THREE.Vector3(at.x, at.y + 0.9, at.z), 'snap', 1);
  } else if (vx || vz) game.fight.things.push(c.out, vx, vz, 1, 0.5);
}

function pick(game: GameApi, c: Kit): void {
  if (c.out) game.fight.things.take(c.out).removeFromParent();
  c.out = null;
  if (c.seat && !c.seat.occupant) c.seat.reserved = false;
  c.seat = null;
  c.bag.visible = true;
}

export const claim: VillainDef = {
  name: '가방 던져 자리 맡기',
  page: '가방이 사람보다 먼저 앉는다. 가방을 차 버리면 가방 찾으러 뛰어간다. 앉아서 좋아할 때가 기회다',
  style: 'charge',
  busy: true,
  lines: ['저기 비었다', '저 먼저 앉을게요', '여기 제 자리예요'],
  arm: { hp: 6, ring: 4.6, speedK: 1.05 },
  look: {
    outfit: 'hoodie', top: '#2b62e0', bottom: '#e8d6ac', hairStyle: 'twoblock', hair: '#3a2418', shoes: '#ffb52e', height: 1.03, width: 1.1,
    wear: (t) => {
      // a neck pillow: they mean to sleep in that seat
      t.put('chest', shape('neckPillow', () => new THREE.TorusGeometry(0.17, 0.075, 12, 24, Math.PI * 1.62).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + Math.PI * 0.19)), '#ffd23c', 0, 1.12, 0.0, { s: [1.05, 1, 1] });
      // big white stripe across the chest, as on a goalkeeper
      t.put('chest', shape('claimStripe', () => softBox(0.36, 0.075, 0.05, 0.5, 14)), '#fbfaf4', 0, 0.88, t.front(0.212));
      for (const s of ['L', 'R'] as const) t.put(`ua${s}`, shape('claimBand', () => new THREE.CylinderGeometry(0.093, 0.093, 0.05, 16)), '#fbfaf4', 0, 0.88, 0);
    },
  },
  dress: (n) => {
    const bag = makeBag();
    n.person.chest.add(bag);
    const c: Kit = { bag, out: null, flying: false, seat: null, aim: new THREE.Vector3(), hy: 0.72, hz: 0.36 };
    kits.set(n, c);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const h = n.person.look.height;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      const go = (y: number, z: number, r = 0.25): void => {
        c.hy += (y - c.hy) * r;
        c.hz += (z - c.hz) * r;
      };
      if (n.state === 'seated') {
        // both arms along the backrest, that is how good it is
        p.to('uaL', 1, -0.2, 0, 1.75);
        p.to('uaR', 1, -0.2, 0, -1.75);
        p.to('faL', 1, 0, 0, 0.35);
        p.to('faR', 1, 0, 0, -0.35);
        p.add('head', -0.35 + Math.sin(t * 3) * 0.06, 0, 0);
        p.add('chest', -0.12, 0, 0);
        n.person.mouthOpen = 0.35;
        return;
      }
      n.person.mouthOpen = 0;
      if (c.bag.visible) {
        if (id === 'bag' && f.state === 'wind') {
          // over the head like a throw-in
          go(0.62 + 0.86 * Math.min(1, u * 1.3), 0.34 - 0.36 * u, 0.4);
          p.add('chest', -0.32 * u, 0, 0);
          p.add('head', 0.15 * u, 0, 0);
        } else go(0.72, 0.36);
        hand(p, 'L', k, 0.26, c.hy, c.hz, c.hy > 1 ? [1, 0.2, 0.3] : undefined);
        hand(p, 'R', k, -0.26, c.hy, c.hz, c.hy > 1 ? [-1, 0.2, 0.3] : undefined);
        c.bag.position.set(0, (c.hy - 0.68) * h, c.hz * h);
        c.bag.rotation.set(0, 0, Math.sin(t * 2.2) * 0.06);
        if (!f.awake) {
          // looks for a seat, left and right, with a hand over the eyes
          const q = Math.sin(t * 1.4);
          p.add('head', 0.05, Math.sign(q) * Math.min(1, Math.abs(q) * 2.4) * 0.85, 0);
          hand(p, 'R', 1, -0.12, 1.4, 0.24, [-1, 0, 0.2]);
          c.bag.position.x = 0.1 * h;
        }
        return;
      }
      if ((id === 'bag' && f.state === 'strike') || (id === 'dash' && f.state === 'wind')) {
        hand(p, 'L', 1, 0.16, 1.08, 0.42);
        hand(p, 'R', 1, -0.16, 1.08, 0.42);
        p.add('chest', 0.3, 0, 0);
        return;
      }
      // after it with both arms out: mine, mine
      const w = Math.sin(t * 22) * 0.05;
      hand(p, 'L', k, 0.2, 1.12 + w, 0.42);
      hand(p, 'R', k, -0.2, 1.12 - w, 0.42);
      p.add('chest', 0.22, 0, 0);
      p.add('head', -0.2, 0, 0);
      void s;
    };
  },
  react: (b, n, game) => {
    const f = n.f!;
    if (n.state !== 'seated') return null;
    // sitting down, eyes shut: right out of the seat
    n.data.sat = 0;
    n.person.lidOpen = 1;
    f.hp -= b.dmg * 1.8;
    game.later(500, () => {
      if (f.state !== 'ko') game.say(n, '자리 있다니까요', 1.5, 'loud');
    });
    return f.hp <= 0.3 ? 'ko' : 'trip';
  },
  tick: (n, game, dt) => {
    const c = kits.get(n);
    const f = n.f;
    if (!c || !f || f.state === 'ko') return;
    c.bag.visible = !c.out && !c.flying;
    if (n.state === 'seated' && f.awake && n.data.sat > 0) {
      // the happiest face on line 1
      n.person.browAngry = 0;
      n.person.lidOpen = 0.12;
      n.data.sat -= dt;
      if (n.data.sat > 0) return;
      // up again, and with the bag to the next one: one for a friend
      pick(game, c);
      n.person.lidOpen = 1;
      game.getUp(n);
      game.fight.set(n, 'near');
      f.cool = 1.2;
      game.say(n, '친구 자리도 맡아야지', 1.5, 'loud');
    }
    mutter(n, game, dt, ['어디 앉지', '저기 비었나', '저 사람 내릴 것 같은데', '다리 아파'], 3.6);
  },
  brain: (n, game, dt) => {
    const c = kits.get(n);
    if (!c?.out || c.out.gone) return false;
    if (!sameSpace(c.out.room, n.room)) {
      // gone for good, so another one
      pick(game, c);
      return false;
    }
    // back to the bag, wherever it went
    const f = n.f!;
    f.cool = Math.max(f.cool, 0.8);
    const l = walkTo(n, c.out.x, c.out.z, 4.6, dt);
    n.data.hunt = (n.data.hunt ?? 0) + dt;
    if ((l < 0.75 && !c.out.moving) || n.data.hunt > 5) {
      n.data.hunt = 0;
      pick(game, c);
      game.audio.bump();
      f.cool = 0.9;
    }
    return true;
  },
  moves: (n, game) => [
    {
      id: 'bag', ask: 'back', wind: 0.72, strike: 0.26, recover: 0.3, cool: [2, 3], near: 1.4, far: 6.6,
      want: () => (kits.get(n)!.bag.visible ? 1 : 0),
      start: () => {
        choose(n, game, kits.get(n)!);
        game.say(n, '저기 자리', 1, 'loud');
        game.hint('claim', '가방을 {hit}', { dur: 3 });
      },
      act: (_, __, ___, first) => {
        const c = kits.get(n)!;
        if (!first || !c.bag.visible) return;
        c.flying = true;
        c.bag.visible = false;
        const goal = c.aim.clone();
        const end = (x: number, y: number, z: number, vx = 0, vz = 0): void => {
          if (c.flying) lay(n, game, c, x, y, z, vx, vz);
        };
        game.fight.fire(n, {
          mesh: makeBag(), scale: 1, dmg: 9, speed: 7.6, fall: 9, r: 0.52, spin: [0, 9, 0], from: spot(n, 0, 1.5, 0.25), to: goal, life: 3,
          fly: (s) => {
            if (!s.back && Math.hypot(s.pos.x - goal.x, s.pos.z - goal.z) < 0.28 && s.pos.y < goal.y + 0.7) {
              s.life = 0;
              end(goal.x, goal.y, goal.z);
            }
          },
          onHit: (s) => {
            game.fx.pop('턱', game.headPos(null), 'hit', 1);
            game.later(0, () => end(s.pos.x - s.vel.x * 0.04, 1, s.pos.z - s.vel.z * 0.04, -s.vel.x * 0.2, -s.vel.z * 0.2));
          },
          onBack: (m, s) => {
            const x = s.vel.x;
            const z = s.vel.z;
            game.later(0, () => end(m.pos.x - x * 0.03, 1, m.pos.y - z * 0.03));
            if (m === n) game.fx.pop('자기 가방', game.headPos(n), 'strike', 1.15);
          },
          onLand: (s) => end(s.pos.x, n.room.floorAt(s.pos.x, s.pos.z), s.pos.z),
        });
      },
      next: () => 'dash',
    },
    {
      id: 'dash', wind: 0.5, strike: 1.9, recover: 0.9, cool: [1.6, 2.6], near: 0, far: 9, answer: 2.7, running: true, still: true,
      want: () => 0,
      start: () => {
        n.data.sat = 0;
      },
      ready: (_, __, dt) => {
        const c = kits.get(n)!;
        aimAt(n, c.out && !c.seat ? c.out.x : c.aim.x, c.out && !c.seat ? c.out.z : c.aim.z, dt);
      },
      act: (_, __, dt, first) => {
        const c = kits.get(n)!;
        const f = n.f!;
        if (first) {
          game.audio.synth('dashOff', (s) => {
            for (let i = 0; i < 6; i += 1) s.noise(0.05, 500, 1, 0.24 * loud(game, n), 'lowpass', i * 0.12);
          }, pan(game, n));
        }
        // to the seat, or to wherever the bag has got to
        const seat = c.seat && c.seat.occupant === null ? c.seat : null;
        const tx = seat ? seat.aisle.x : (c.out?.x ?? c.aim.x);
        const tz = seat ? seat.aisle.y : (c.out?.z ?? c.aim.z);
        const left = aimAt(n, tx, tz, dt);
        game.fight.bowl(n, 0.85, 2);
        if (game.fight.tryHit(n, 0.85, 14, 8)) game.fx.pop('비켜', game.headPos(null), 'hit', 1);
        // along the benches, not into them (Game slides them round the corners)
        walkTo(n, tx, tz, Math.min(7, 3 + f.t * 14), dt);
        if (left < (seat ? 0.45 : 0.75)) {
          if (seat && c.out && !c.out.moving && Math.hypot(c.out.x - seat.pos.x, c.out.z - seat.pos.z) < 0.4) {
            // made it: the bag on the lap, eyes shut
            game.fight.things.take(c.out).removeFromParent();
            c.out = null;
            seat.reserved = false;
            game.seatNpc(n, seat);
            n.data.sat = 2.5;
            c.bag.visible = true;
            c.bag.position.set(0, 0.02, 0.34);
            c.bag.rotation.set(0, 0, 0);
            game.fight.set(n, 'recover');
            game.say(n, ['아 살 것 같다', '앉았다', '오늘은 운이 좋네'][Math.floor(game.rng() * 3)], 1.6);
            game.audio.wallThud(0.4);
          } else if (c.out) pick(game, c);
          return true;
        }
        return undefined;
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n);
    if (!c) return;
    if (c.seat && !c.seat.occupant) c.seat.reserved = false;
    if (c.bag.visible && c.bag.parent) {
      // the bag stays behind, for whoever wants to kick it
      const at = c.bag.getWorldPosition(new THREE.Vector3());
      c.bag.removeFromParent();
      const l = game.fight.things.put(makeBag(), n.room, THREE.MathUtils.clamp(at.x, n.room.minX + 0.3, n.room.maxX - 0.3), THREE.MathUtils.clamp(at.z, n.room.minZ + 0.3, n.room.maxZ - 0.3), { rx: 0.34, rz: 0.2, h: H, way: 'tumble', speed: 8.5, dmg: 2.4, on: 0.6 }, n.yaw);
      const d = Math.max(0.5, near(game, n));
      game.fight.things.push(l, (n.pos.x - game.player.pos.x) / d, (n.pos.y - game.player.pos.y) / d, 2.5, 3);
    }
    n.person.mouthOpen = 0;
  },
};

/** Turns n and the way they run toward a point. Metres left. */
function aimAt(n: Npc, x: number, z: number, dt: number): number {
  const f = n.f!;
  const dx = x - n.pos.x;
  const dz = z - n.pos.y;
  const l = Math.hypot(dx, dz) || 1e-3;
  f.dx = dx / l;
  f.dz = dz / l;
  const a = Math.atan2(dx, dz) - n.yaw;
  n.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 12));
  return l;
}
