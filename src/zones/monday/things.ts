import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { makeProp } from '../../entities/Props';
import type { GameApi, ShadowPut } from '../../game/zone';
import { sameSpace, type Box2, type Room } from '../../world/Rooms';

/**
 * What stands about on the way to the station and answers a kick: scooters for rent left across the pavement
 * (they roll into people), vending machines (one can each) and bins.
 */
interface Board {
  mesh: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  /** 0 = on its stand, 1 = on its side. */
  tip: number;
  side: number;
  moving: boolean;
  t: number;
  box: Box2;
  met: Set<Npc>;
}
interface Can {
  mesh: THREE.Object3D;
  room: Room;
  v: THREE.Vector3;
  still: boolean;
  t: number;
}

const V = new THREE.Vector3();
const HOP = ['어우 깜짝이야', '엄마야', '저걸 왜 차요'];

export class Things {
  private readonly boards: Board[] = [];
  private readonly cans: Can[] = [];
  /** The pavement and the road under the scooters now. */
  private room: Room | null = null;
  private said = 0;

  constructor(private readonly game: GameApi, private readonly parent: THREE.Object3D, private readonly make: () => THREE.Group) {}

  clear(): void {
    for (const b of this.boards) b.mesh.removeFromParent();
    this.boards.length = 0;
    for (const c of this.cans) c.mesh.removeFromParent();
    this.cans.length = 0;
    this.room = null;
  }

  // ---------------------------------------------------------------- scooters

  board(room: Room, x: number, z: number, yaw: number): void {
    this.room = room;
    const mesh = this.make();
    this.parent.add(mesh);
    const b: Board = { mesh, x, z, yaw, vx: 0, vz: 0, tip: 0, side: 1, moving: false, t: 0, box: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }, met: new Set() };
    b.box.onKick = (dx, dz, power) => this.send(b, dx, dz, power);
    b.box.stuff = 'metal';
    this.boards.push(b);
    this.stand(b);
    this.put(b);
  }

  private stand(b: Board, lying = false): void {
    const c = Math.abs(Math.cos(b.yaw));
    const s = Math.abs(Math.sin(b.yaw));
    const hx = 0.52 * c + 0.2 * s;
    const hz = 0.52 * s + 0.2 * c;
    b.box.minX = b.x - hx;
    b.box.maxX = b.x + hx;
    b.box.minZ = b.z - hz;
    b.box.maxZ = b.z + hz;
    b.box.top = lying ? 0.42 : 1.02;
    b.box.stand = lying ? undefined : false;
    if (this.room && b.z > 0) this.room.obstacles.push(b.box);
  }

  private free(b: Board): void {
    const l = this.room?.obstacles;
    const i = l?.indexOf(b.box) ?? -1;
    if (i >= 0) l!.splice(i, 1);
  }

  /** At whoever stands roughly there: nobody can aim a scooter. */
  private send(b: Board, dx: number, dz: number, power: number): void {
    const { game } = this;
    let best = 0.8;
    let to = [dx, dz];
    for (const n of game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.standing || !this.room || !sameSpace(n.room, this.room)) continue;
      const x = n.pos.x - b.x;
      const z = n.pos.y - b.z;
      const l = Math.hypot(x, z);
      if (l > 15 || l < 0.3) continue;
      const c = (x * dx + z * dz) / l;
      if (c > best) {
        best = c;
        to = [x / l, z / l];
      }
    }
    this.free(b);
    const v = 10.5 * Math.min(1.35, 0.8 + power * 0.25);
    b.vx = to[0] * v;
    b.vz = to[1] * v;
    b.moving = true;
    b.t = 0;
    b.tip = 0;
    b.side = game.rng() < 0.5 ? -1 : 1;
    b.met.clear();
    game.audio.clang(0.8);
    game.audio.slide();
    game.fx.pop('드르륵', V.set(b.x, this.y(b) + 1.3, b.z), 'hit', 1);
    game.feel.addTrauma(0.15);
  }

  private y(b: Board): number {
    return this.parent.position.y + (b.z < 0 ? -0.15 : 0);
  }

  private put(b: Board): void {
    b.mesh.position.set(b.x, b.z < 0 ? -0.15 : 0, b.z);
    b.mesh.rotation.set(0, b.yaw, 0);
    b.mesh.rotateX(b.side * (0.06 + b.tip * 1.36));
    if (b.tip > 0) b.mesh.position.y += b.tip * 0.09;
    if (b.moving) b.mesh.position.y += Math.abs(Math.sin(b.t * 21)) * 0.03;
  }

  /** `car` = the direction a car is going that stands at (x, z), or 0. */
  update(dt: number, car: (x: number, z: number) => number): void {
    for (const b of this.boards) {
      if (b.moving) this.roll(b, dt, car);
      else if (b.tip > 0 && b.tip < 1) {
        b.tip = Math.min(1, b.tip + dt * 4.5);
        if (b.tip >= 1) this.game.audio.clack();
        this.put(b);
      }
    }
    for (const c of [...this.cans]) this.can(c, dt);
  }

  private roll(b: Board, dt: number, car: (x: number, z: number) => number): void {
    const { game } = this;
    const room = this.room!;
    b.t += dt;
    let v = Math.hypot(b.vx, b.vz);
    const k = Math.max(0, v - (1.1 + v * 0.42) * dt) / (v || 1);
    b.vx *= k;
    b.vz *= k;
    v *= k;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    // ---- the shop fronts, and whatever stands in the way
    const bang = (nx: number, nz: number): void => {
      const into = b.vx * nx + b.vz * nz;
      if (into >= 0) return;
      b.vx -= nx * into * 1.45;
      b.vz -= nz * into * 1.45;
      if (into < -2) {
        game.audio.clang(0.6);
        game.fx.burst(V.set(b.x, this.y(b) + 0.5, b.z).clone(), 0.5, 0.02);
      }
    };
    if (b.z > room.maxZ - 0.35) {
      b.z = room.maxZ - 0.35;
      bang(0, -1);
    }
    if (b.x < room.minX + 0.6) bang(1, 0);
    if (b.x > room.maxX - 0.6) bang(-1, 0);
    for (const o of room.obstacles) {
      if (b.x < o.minX - 0.3 || b.x > o.maxX + 0.3 || b.z < o.minZ - 0.3 || b.z > o.maxZ + 0.3) continue;
      const l = b.x - o.minX + 0.3;
      const r = o.maxX + 0.3 - b.x;
      const t = b.z - o.minZ + 0.3;
      const u = o.maxZ + 0.3 - b.z;
      const m = Math.min(l, r, t, u);
      if (m === l) {
        b.x = o.minX - 0.3;
        bang(-1, 0);
      } else if (m === r) {
        b.x = o.maxX + 0.3;
        bang(1, 0);
      } else if (m === t) {
        b.z = o.minZ - 0.3;
        bang(0, -1);
      } else {
        b.z = o.maxZ + 0.3;
        bang(0, 1);
      }
      break;
    }
    // ---- out in the road a car takes it along
    if (b.z < -0.4) {
      const dir = car(b.x, b.z);
      if (dir !== 0 && Math.abs(b.vx - dir * 12) > 4) {
        b.vx = dir * 12;
        b.vz = 5 + game.rng() * 3;
        game.audio.clang(1.1);
        game.fx.pop('깡', V.set(b.x, this.y(b) + 1.2, b.z), 'hit', 1.1);
      }
    }
    // ---- people
    if (v > 2) {
      const dx = b.vx / v;
      const dz = b.vz / v;
      for (const n of [...game.npcs]) {
        if (b.met.has(n) || !n.standing || !sameSpace(n.room, room) || Math.hypot(n.pos.x - b.x, n.pos.y - b.z) > 0.8) continue;
        b.met.add(n);
        if (n.f) {
          if (n.f.state === 'ko') continue;
          game.strike(n, { kind: 'item', dx, dz, dmg: 3 }, 0.8 + v / 16);
          game.audio.clang(0.7);
          b.vx *= 0.86;
          b.vz *= 0.86;
        } else {
          n.person.flinch = 1;
          this.said += 1;
          if (this.said % 2 === 1) game.say(n, HOP[(this.said >> 1) % HOP.length], 1.3);
        }
      }
      b.yaw += (Math.atan2(-b.vz, b.vx) - b.yaw) * Math.min(1, dt * 14);
    }
    if (v < 0.7) {
      b.moving = false;
      b.tip = 0.01;
      this.stand(b, true);
    }
    this.put(b);
  }

  // ---------------------------------------------------------------- machines and bins

  /** Everybody has kicked one of these: the first time something comes out. */
  machine(o: Box2, room: Room): void {
    const { game } = this;
    let stock = 1;
    o.onKick = () => {
      const x = (o.minX + o.maxX) / 2;
      const z = o.minZ;
      const y = room.floorAt(x, z);
      game.audio.clang(0.9);
      game.feel.addTrauma(0.12);
      if (stock <= 0) {
        game.fx.pop('품절', V.set(x, y + 1.5, z - 0.3), 'hit', 0.9);
        return;
      }
      stock -= 1;
      game.fx.pop('덜컹', V.set(x, y + 1.5, z - 0.3), 'hit', 1);
      game.later(320, () => {
        const mesh = makeProp('drink');
        mesh.scale.setScalar(2.2);
        mesh.position.set(x, y + 0.42, z - 0.1);
        game.scene.add(mesh);
        this.cans.push({ mesh, room, v: new THREE.Vector3((game.rng() - 0.5) * 0.8, 1.5, -1.7), still: false, t: 0 });
        game.audio.clack();
      });
    };
  }

  /** Lunch for the pigeons. */
  bin(o: Box2, room: Room): void {
    const { game } = this;
    let left = 3;
    o.onKick = (dx, dz) => {
      const x = (o.minX + o.maxX) / 2;
      const z = (o.minZ + o.maxZ) / 2;
      const y = room.floorAt(x, z);
      game.audio.clang(0.7);
      game.fx.pop('텅', V.set(x, y + 1.3, z), 'hit', 0.95);
      if (left-- <= 0) return;
      for (const kind of ['cup', 'paper', 'drink', 'cup'] as const) {
        const m = makeProp(kind);
        m.scale.setScalar(1.7);
        m.position.set(x + (game.rng() - 0.5) * 0.5, y + 0.95, z);
        game.scene.add(m);
        game.fight.bits.drop(m, room, { v: [dx * 2.4 + (game.rng() - 0.5) * 3, 3.4 + game.rng() * 1.6, dz * 2.4 + (game.rng() - 0.5) * 3], stay: 9 });
      }
    };
  }

  private can(c: Can, dt: number): void {
    const { game } = this;
    const p = c.mesh.position;
    c.t += dt;
    if (!c.still) {
      c.v.y -= 11 * dt;
      p.addScaledVector(c.v, dt);
      c.mesh.rotation.x += dt * 9;
      const fl = c.room.floorAt(p.x, p.z) + 0.14;
      if (p.y < fl) {
        p.y = fl;
        if (Math.abs(c.v.y) > 1.2) {
          c.v.set(c.v.x * 0.6, -c.v.y * 0.4, c.v.z * 0.6);
          game.audio.clack();
        } else {
          c.still = true;
          c.mesh.rotation.set(0, 0, 0);
        }
      }
    } else {
      c.mesh.rotation.y += dt * 2.2;
      p.y = c.room.floorAt(p.x, p.z) + 0.34 + Math.sin(game.time * 3) * 0.05;
    }
    if (c.t < 0.5 || game.health > 99.5 || Math.hypot(game.player.pos.x - p.x, game.player.pos.y - p.z) > 0.85) return;
    game.heal(25);
    game.audio.coin(3);
    game.fx.pop('체력 +25', p.clone().setY(p.y + 0.6), 'good', 1);
    c.mesh.removeFromParent();
    this.cans.splice(this.cans.indexOf(c), 1);
  }

  shadows(put: ShadowPut): void {
    const y = this.parent.position.y;
    for (const b of this.boards) put(b.x, y + (b.z < 0 ? -0.15 : 0), b.z, 0.45, 0, 0.6, 1.7, b.yaw);
    for (const c of this.cans) put(c.mesh.position.x, c.room.floorAt(c.mesh.position.x, c.mesh.position.z), c.mesh.position.z, 0.16, 0.1, 0.6);
  }

  /** How many are still standing about (tests). */
  get count(): [number, number] {
    return [this.boards.length, this.cans.length];
  }
}
