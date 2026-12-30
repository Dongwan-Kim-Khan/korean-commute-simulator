import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { inRoom, openingAt, sameSpace, wallCrossed, type Box2, type Room } from '../world/Rooms';
import type { FightHost } from './Fight';

/**
 * Things that stand about and belong to somebody: a suitcase, a bag on a seat, a fire extinguisher, a stand
 * full of umbrellas. In the way until somebody kicks them; then they go off along the floor, into whoever is
 * standing there. `game.fight.things.put(mesh, room, x, z, {…})`, origin of the mesh = its middle.
 */
export interface LooseOpts {
  /** Half its size along its own x and z, and how high it is (m). */
  rx: number;
  rz: number;
  h: number;
  /** m/s after a plain kick, and how fast it gets slower (m/s²). */
  speed?: number;
  drag?: number;
  /** On wheels or skidding (turns about itself), rolling like a barrel, or head over heels. */
  way?: 'slide' | 'roll' | 'tumble';
  /** What it does to whoever it runs into (2). 0 = nothing. */
  dmg?: number;
  /** Stands on something: its bottom above the floor (m). */
  on?: number;
  /** What it sounds like. */
  noise?: 'soft' | 'metal' | 'plastic';
  /** Before anything happens. True = dealt with, it stays where it is. */
  onKick?(l: Loose, dx: number, dz: number, power: number): boolean | void;
  /** Ran into somebody. True = that was it, no blow. */
  onHit?(l: Loose, n: Npc): boolean | void;
  onStop?(l: Loose): void;
  /** Every frame while it is on its way. */
  onMove?(l: Loose, dt: number): void;
}

export class Loose {
  readonly box: Box2;
  readonly v = new THREE.Vector3();
  /** Its bottom above the floor. */
  y: number;
  moving = false;
  gone = false;
  /** Seconds on the way. */
  t = 0;
  /** Who it has hit already on this trip. */
  readonly met = new Set<Npc>();
  readonly data: Record<string, number> = {};

  constructor(readonly obj: THREE.Object3D, public room: Room, public x: number, public z: number, public yaw: number, readonly o: LooseOpts) {
    this.y = o.on ?? 0;
    this.box = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  }

  get radius(): number {
    return Math.min(this.o.rx, this.o.rz);
  }
}

const AXIS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const Q = new THREE.Quaternion();

export class LooseThings {
  readonly list: Loose[] = [];
  private bodyMet: Loose | null = null;

  constructor(private readonly host: FightHost) {}

  put(obj: THREE.Object3D, room: Room, x: number, z: number, o: LooseOpts, yaw = 0): Loose {
    const l = new Loose(obj, room, x, z, yaw, o);
    this.host.api.scene.add(obj);
    l.box.onKick = (dx, dz, power) => this.kick(l, dx, dz, power);
    obj.rotation.set(0, yaw, 0);
    this.list.push(l);
    this.settle(l);
    return l;
  }

  /** Off the floor and into somebody's hands (or gone for good). The mesh is the caller's again. */
  take(l: Loose): THREE.Object3D {
    this.unbox(l);
    l.gone = true;
    l.moving = false;
    const i = this.list.indexOf(l);
    if (i >= 0) this.list.splice(i, 1);
    return l.obj;
  }

  /** Everything in one room (a carriage that is taken away), or everything. */
  clear(room?: Room): void {
    for (const l of [...this.list]) {
      if (room && l.room !== room) continue;
      this.take(l).removeFromParent();
    }
  }

  kick(l: Loose, dx: number, dz: number, power = 1): void {
    const { api } = this.host;
    const camYaw = this.host.camYaw();
    if (l.gone || l.o.onKick?.(l, dx, dz, power) === true) return;
    // straight at somebody who is nearly in line with it: that is what the player meant
    let best = 0.86;
    let gx = dx;
    let gz = dz;
    for (const n of api.npcs) {
      if (!n.f || n.f.state === 'ko' || !(n.state === 'stand' || n.state === 'walk') || !sameSpace(n.room, l.room)) continue;
      const ex = n.pos.x - l.x;
      const ez = n.pos.y - l.z;
      const e = Math.hypot(ex, ez);
      if (e < 0.3 || e > 9) continue;
      const c = (ex * Math.sin(camYaw) + ez * Math.cos(camYaw)) / e;
      if (c <= best) continue;
      best = c;
      gx = ex / e;
      gz = ez / e;
    }
    this.push(l, gx, gz, (l.o.speed ?? 7.5) * (0.75 + 0.25 * power));
    if (l.o.noise === 'metal') api.audio.clang(0.8);
    else if (l.o.noise === 'plastic') api.audio.clack();
    api.audio.kickHit(0.8);
  }

  /** On its way at v m/s, whoever did it. */
  push(l: Loose, dx: number, dz: number, v: number, up = l.o.way === 'slide' ? 0.6 : 2.3): void {
    this.unbox(l);
    l.v.set(dx * v, up, dz * v);
    l.moving = true;
    l.t = 0;
    l.met.clear();
    l.data.w = (this.host.api.rng() - 0.5) * 7;
  }

  private unbox(l: Loose): void {
    const a = l.room.obstacles;
    const i = a.indexOf(l.box);
    if (i >= 0) a.splice(i, 1);
  }

  private settle(l: Loose): void {
    const { o, box } = l;
    l.moving = false;
    const c = Math.abs(Math.cos(l.yaw));
    const s = Math.abs(Math.sin(l.yaw));
    const hx = o.rx * c + o.rz * s;
    const hz = o.rx * s + o.rz * c;
    box.minX = l.x - hx;
    box.maxX = l.x + hx;
    box.minZ = l.z - hz;
    box.maxZ = l.z + hz;
    // low things on the floor are stepped over: nobody gets stuck behind a bag in a doorway
    box.low = l.y < 0.05 && o.h < 0.7;
    box.top = box.low ? Math.min(o.h, 0.28) : l.y + o.h;
    box.stand = o.h > 0.8 ? false : undefined;
    // in front of the bench it lies on: the foot meets it first
    l.room.obstacles.unshift(box);
    this.place(l);
  }

  private place(l: Loose): void {
    l.obj.position.set(l.x, l.room.floorAt(l.x, l.z) + l.y + l.o.h / 2, l.z);
  }

  update(dt: number): void {
    const { api, body } = this.host;
    // a slide or a flying kick takes them along as well
    if (body.move === 'slide' || body.move === 'fly') {
      for (const l of this.list) {
        if (l.moving || l === this.bodyMet || !sameSpace(l.room, body.room)) continue;
        const dx = l.x - body.pos.x;
        const dz = l.z - body.pos.y;
        const d = Math.hypot(dx, dz) || 1;
        const up = body.y - l.room.floorAt(l.x, l.z);
        if (d > 0.62 + Math.max(l.o.rx, l.o.rz) || (dx * body.dir.x + dz * body.dir.y) / d < 0.4 || up > l.y + l.o.h || up + 0.7 < l.y) continue;
        this.bodyMet = l;
        this.kick(l, body.dir.x, body.dir.y, 1.5);
      }
    } else this.bodyMet = null;

    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const l = this.list[i];
      if (!l.moving) continue;
      this.move(l, dt);
      if (l.gone || !l.moving) continue;
      const v = Math.hypot(l.v.x, l.v.z);
      if (v > 1.6 && (l.o.dmg ?? 2) > 0) {
        for (const n of [...api.npcs]) {
          if (l.met.has(n) || !(n.state === 'stand' || n.state === 'walk') || !sameSpace(n.room, l.room) || (n.f && n.f.state === 'ko')) continue;
          const dx = n.pos.x - l.x;
          const dz = n.pos.y - l.z;
          if (Math.hypot(dx, dz) > n.radius + l.radius + 0.12 || l.y > 1.5) continue;
          l.met.add(n);
          if (l.o.onHit?.(l, n) === true) continue;
          this.host.blow(n, { kind: 'item', dx: l.v.x / v, dz: l.v.z / v, dmg: l.o.dmg ?? 2 }, 1);
          l.v.multiplyScalar(0.7);
        }
      }
    }
  }

  private move(l: Loose, dt: number): void {
    const { o } = l;
    const { api } = this.host;
    l.t += dt;
    const v0 = Math.hypot(l.v.x, l.v.z);
    const air = l.y > 0.02 || l.v.y > 0;
    const v = Math.max(0, v0 - (air ? 0.6 : (o.drag ?? 6)) * dt);
    if (v0 > 1e-4) {
      l.v.x *= v / v0;
      l.v.z *= v / v0;
    }
    l.v.y -= 11 * dt;
    let x = l.x + l.v.x * dt;
    let z = l.z + l.v.z * dt;
    l.y += l.v.y * dt;
    // ---- walls and doorways
    const r = l.radius;
    const side = inRoom(l.room, x, z, r) ? null : wallCrossed(l.room, x, z, r);
    if (side) {
      const way = openingAt(l.room, side, x, l.room.floorAt(x, z) + 0.5, z, true);
      if (way?.next && way.kind !== 'pane') {
        if (!inRoom(l.room, x, z, 0)) l.room = way.next;
      } else {
        this.knock(l, v);
        if (side === 'minX' || side === 'maxX') {
          x = l.room[side] + (side === 'minX' ? r : -r);
          l.v.x *= -0.45;
        } else {
          z = l.room[side] + (side === 'minZ' ? r : -r);
          l.v.z *= -0.45;
        }
      }
    }
    // ---- benches, desks, other things
    let floor = 0;
    for (const b of l.room.obstacles) {
      if (x < b.minX - r || x > b.maxX + r || z < b.minZ - r || z > b.maxZ + r || (b.base ?? 0) > l.y + o.h) continue;
      const top = typeof b.stand === 'number' ? b.stand : (b.top ?? 0.95);
      if (l.y >= top - 0.12) {
        // up on it
        if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) floor = Math.max(floor, top);
        continue;
      }
      const out = l.x < b.minX - r + 0.02 || l.x > b.maxX + r - 0.02 ? 'x' : 'z';
      this.knock(l, v);
      if (out === 'x') {
        l.v.x *= -0.45;
        x = l.x;
      } else {
        l.v.z *= -0.45;
        z = l.z;
      }
      break;
    }
    if (l.y < floor) {
      l.y = floor;
      if (l.v.y < -1.4) {
        this.thud(l, -l.v.y);
        l.v.y *= o.way === 'tumble' ? -0.42 : -0.25;
      } else l.v.y = 0;
    }
    l.x = x;
    l.z = z;
    // ---- what it looks like
    if (o.way === 'roll' || o.way === 'tumble') {
      if (v > 0.3) {
        AXIS.set(l.v.z, 0, -l.v.x).normalize();
        l.obj.quaternion.premultiply(Q.setFromAxisAngle(AXIS, (v * dt) / Math.max(0.12, o.way === 'roll' ? r : o.h * 0.55)));
      }
    } else {
      l.yaw += (l.data.w ?? 0) * dt * Math.min(1, v / 3);
      l.obj.rotation.set(0, l.yaw, 0);
    }
    this.place(l);
    o.onMove?.(l, dt);
    if (!l.gone && v < 0.25 && l.y <= floor + 0.02 && Math.abs(l.v.y) < 0.4) {
      l.y = floor;
      if (o.way !== 'slide') {
        // the right way up again
        const f = AXIS.set(0, 0, 1).applyQuaternion(l.obj.quaternion);
        l.yaw = Math.atan2(f.x, f.z);
        l.obj.quaternion.setFromAxisAngle(UP, l.yaw);
      }
      this.settle(l);
      o.onStop?.(l);
      if (l.data.w) api.fx.puff(l.obj.position, 3);
    }
  }

  private knock(l: Loose, v: number): void {
    if (v > 1.2) this.thud(l, v);
  }

  private thud(l: Loose, v: number): void {
    const { audio } = this.host.api;
    const k = Math.min(1, v / 6);
    if (l.o.noise === 'metal') audio.clang(0.3 + 0.5 * k);
    else if (l.o.noise === 'plastic') audio.clack();
    else audio.wallThud(0.35 * k);
  }
}
