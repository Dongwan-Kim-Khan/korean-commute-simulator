import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { makeProp } from '../../entities/Props';
import { toyMaterial } from '../../entities/Toy';
import type { GameApi, ShadowPut } from '../../game/zone';
import { MIRRORED, type AlleyWorld } from '../../world/AlleyWorld';
import { openingAt, sameSpace, wallCrossed, type Box2, type Room } from '../../world/Rooms';
import { crate, keg, KEG_R, stool, table, toy } from './things';

/**
 * What stands about in the alley and can be used: tables to slide under, stools, crates full of bottles, kegs
 * that roll until they meet somebody. A foot, a flying kick, a slide or a person thrown into them sends them on.
 */
export type LooseKind = 'table' | 'stool' | 'crate' | 'keg' | 'toy0' | 'toy1' | 'toy2';
interface Def {
  /** Half width, height. */
  r: number;
  h: number;
  /** Room under it. */
  base?: number;
  /** Speed after a kick, and up. */
  v: number;
  up: number;
  dmg: number;
  /** Knocks people over instead of only hurting them. */
  heavy: boolean;
  geo(): THREE.BufferGeometry;
  max: number;
}
const DEFS: Record<LooseKind, Def> = {
  table: { r: 0.42, h: 0.76, base: 0.73, v: 6.4, up: 2.5, dmg: 3, heavy: true, geo: table, max: 14 },
  stool: { r: 0.18, h: 0.41, v: 9, up: 2.8, dmg: 2, heavy: false, geo: stool, max: 40 },
  crate: { r: 0.22, h: 0.36, v: 7.6, up: 2.6, dmg: 2, heavy: false, geo: crate, max: 40 },
  keg: { r: KEG_R, h: 0.57, v: 10.5, up: 0, dmg: 3, heavy: true, geo: keg, max: 18 },
  toy0: { r: 0.15, h: 0.4, v: 6, up: 3, dmg: 1, heavy: false, geo: () => toy(0), max: 14 },
  toy1: { r: 0.16, h: 0.34, v: 6, up: 3, dmg: 1, heavy: false, geo: () => toy(1), max: 14 },
  toy2: { r: 0.14, h: 0.45, v: 6, up: 3, dmg: 1, heavy: false, geo: () => toy(2), max: 14 },
};
const KINDS = Object.keys(DEFS) as LooseKind[];

export interface Item {
  kind: LooseKind;
  room: Room;
  /** Its middle. */
  readonly p: THREE.Vector3;
  readonly v: THREE.Vector3;
  yaw: number;
  /** Tumbling round a level axis across the way it goes. */
  readonly axis: THREE.Vector3;
  a: number;
  w: number;
  box: Box2 | null;
  moving: boolean;
  t: number;
  /** Whose foot it was: things of the player's hit the others, and the other way round. */
  mine: boolean;
  met: Set<Npc>;
  readonly tint: THREE.Color;
  readonly paint: THREE.Color;
  full: boolean;
  /** Things that go away again after a while (seconds left), 0 = stays. */
  left: number;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const V = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const Y = new THREE.Vector3(0, 1, 0);
const C = new THREE.Color();
const G = 15;

export class Loose {
  readonly group = new THREE.Group();
  readonly items: Item[] = [];
  private readonly meshes = {} as Record<LooseKind, THREE.InstancedMesh>;
  private rumble = 0;
  /** Somebody was hit by something the player sent. */
  onHit: ((n: Npc, it: Item) => void) | null = null;

  constructor(private readonly game: GameApi, private readonly world: AlleyWorld) {
    for (const k of KINDS) {
      const m = new THREE.InstancedMesh(DEFS[k].geo(), toyMaterial(), DEFS[k].max);
      m.count = 0;
      m.frustumCulled = false;
      m.layers.enable(MIRRORED);
      m.setColorAt(0, C.setRGB(1, 1, 1));
      this.meshes[k] = m;
      this.group.add(m);
    }
  }

  add(kind: LooseKind, room: Room, x: number, z: number, yaw = 0, paint: string | null = null, y = 0): Item {
    const d = DEFS[kind];
    const it: Item = {
      kind, room, p: new THREE.Vector3(x, room.floorAt(x, z) + y + d.h / 2, z), v: new THREE.Vector3(), yaw, axis: new THREE.Vector3(1, 0, 0), a: 0, w: 0, box: null, moving: false, t: 0, mine: true, met: new Set(),
      tint: new THREE.Color(), paint: new THREE.Color(paint ?? '#ffffff'), full: kind === 'table' || kind === 'crate', left: 0,
    };
    this.light(it);
    this.items.push(it);
    if (y === 0 && !kind.startsWith('toy')) this.stand(it);
    return it;
  }

  /** Solid again, where it is. */
  private stand(it: Item): void {
    const d = DEFS[it.kind];
    // turned over it is as wide as it was high
    const over = Math.abs(Math.sin(it.a)) > 0.5;
    const r = over ? Math.max(d.r, d.h / 2) : d.r;
    const floor = it.room.floorAt(it.p.x, it.p.z);
    const box: Box2 = {
      minX: it.p.x - r, maxX: it.p.x + r, minZ: it.p.z - r, maxZ: it.p.z + r,
      top: it.p.y - floor + (over ? d.r : d.h / 2), stuff: it.kind === 'keg' ? 'metal' : 'wood',
      onKick: (dx, dz, power) => this.kicked(it, dx, dz, power),
    };
    if (d.base !== undefined && !over && Math.cos(it.a) > 0) box.base = d.base;
    it.box = box;
    it.room.obstacles.push(box);
  }

  private free(it: Item): void {
    if (!it.box) return;
    const i = it.room.obstacles.indexOf(it.box);
    if (i >= 0) it.room.obstacles.splice(i, 1);
    it.box = null;
  }

  /** Somebody has taken it. */
  remove(it: Item): void {
    this.free(it);
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }

  clear(): void {
    for (const it of this.items) this.free(it);
    this.items.length = 0;
    this.game.audio.drone('keg', 0, 200);
    this.rumble = 0;
  }

  /** The player's foot. */
  private kicked(it: Item, dx: number, dz: number, power: number): void {
    const { game } = this;
    game.fx.pop(it.kind === 'keg' ? '데구르르' : it.kind === 'table' ? '와장창' : '툭', V.copy(it.p).setY(it.p.y + 0.7), 'hit', it.kind === 'stool' ? 0.8 : 1);
    // at whoever stands roughly there: nobody can aim a table
    const to = this.aim(it, dx, dz);
    this.launch(it, to[0], to[1], power, true);
    game.feel.addTrauma(0.18);
  }

  private aim(it: Item, dx: number, dz: number): [number, number] {
    let best = 0.84;
    let out: [number, number] = [dx, dz];
    for (const n of this.game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.standing || !sameSpace(n.room, it.room)) continue;
      const x = n.pos.x - it.p.x;
      const z = n.pos.y - it.p.z;
      const l = Math.hypot(x, z);
      if (l > 13 || l < 0.2) continue;
      const c = (x * dx + z * dz) / l;
      if (c > best) {
        best = c;
        out = [x / l, z / l];
      }
    }
    return out;
  }

  launch(it: Item, dx: number, dz: number, power: number, mine: boolean, quiet = false): void {
    const d = DEFS[it.kind];
    const { audio } = this.game;
    this.free(it);
    const k = Math.min(1.5, power);
    it.v.set(dx * d.v * k, d.up * Math.sqrt(k), dz * d.v * k);
    if (it.kind !== 'keg') it.w = (5 + this.game.rng() * 5) * k * (this.game.rng() < 0.15 ? -1 : 1);
    it.axis.set(dz, 0, -dx).normalize();
    // the way it lay when it is sent on again
    it.moving = true;
    it.t = 0;
    it.mine = mine;
    it.met.clear();
    const at = this.pan(it);
    const v = Math.min(1, k) * this.near(it, 22);
    if (v < 0.03) {
      // too far away to hear
    } else if (it.kind === 'keg') {
      audio.synth('kegHit', (s) => {
        const p = s.pitch(0.1);
        s.tone(190 * p, 0.5, 'triangle', 0.4 * v, 150);
        s.tone(431 * p, 0.42, 'sine', 0.2 * v);
        s.tone(797 * p, 0.25, 'sine', 0.1 * v);
        s.noise(0.05, 2400, 1.5, 0.3 * v);
      }, at);
    } else if (it.kind === 'table') {
      audio.synth('tableHit', (s) => {
        s.tone(150, 0.14, 'triangle', 0.4 * v, 90);
        s.noise(0.12, 700, 1, 0.35 * v);
        for (let i = 0; i < 4; i += 1) s.tone(2100 + i * 460, 0.12, 'sine', 0.07 * v, undefined, 0.03 + i * 0.045);
      }, at);
    } else {
      audio.synth('stoolHit', (s) => {
        const p = s.pitch(0.2);
        s.tone(330 * p, 0.09, 'triangle', 0.26 * v, 190);
        s.noise(0.05, 1500, 1.4, 0.24 * v);
      }, at);
    }
    if (it.full && !quiet) this.spill(it, dx, dz);
  }

  /** Whatever stood on it. */
  private spill(it: Item, dx: number, dz: number): void {
    const { game } = this;
    it.full = false;
    if (this.near(it, 18) <= 0) return;
    const n = it.kind === 'table' ? 4 : 3;
    for (let i = 0; i < n; i += 1) {
      const b = makeProp('bottle');
      b.position.set(it.p.x + (game.rng() - 0.5) * 0.4, it.p.y + 0.4, it.p.z + (game.rng() - 0.5) * 0.4);
      b.layers.enable(MIRRORED);
      game.scene.add(b);
      game.fight.bits.drop(b, it.room, {
        v: [dx * 3.4 + (game.rng() - 0.5) * 3, 2.6 + game.rng() * 2.4, dz * 3.4 + (game.rng() - 0.5) * 3], spin: [8, game.rng() * 6, 9], stay: 5, rest: 0.035, flat: [Math.PI / 2, 0], bounce: 0.25,
        onLand: (p, speed) => {
          if (speed < 2.5 || game.rng() < 0.4) game.audio.clack();
          else {
            game.audio.synth('bottle', (s) => {
              const q = s.pitch(0.3);
              s.noise(0.16, 5200, 1.2, 0.2);
              s.tone(2900 * q, 0.14, 'sine', 0.08);
              s.tone(4100 * q, 0.1, 'sine', 0.05, undefined, 0.03);
            });
            game.fx.shards(p.clone().setY(p.y + 0.05), V.set(0, 1, 0), 5);
          }
        },
      });
    }
  }

  /** A keg on its way, from somebody who should have tied it down. */
  roll(room: Room, x: number, z: number, vx: number, vz: number, mine: boolean): Item {
    const it = this.add('keg', room, x, z, 0, null, 0.001);
    const l = Math.hypot(vx, vz) || 1;
    this.launch(it, vx / l, vz / l, l / DEFS.keg.v, mine, true);
    it.left = 9;
    return it;
  }

  private pan(it: Item): number {
    const { game } = this;
    const dx = it.p.x - game.player.pos.x;
    const dz = it.p.z - game.player.pos.y;
    return THREE.MathUtils.clamp((-Math.cos(game.camYaw) * dx + Math.sin(game.camYaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1);
  }
  private near(it: Item, far: number): number {
    return Math.max(0, 1 - Math.hypot(it.p.x - this.game.player.pos.x, it.p.z - this.game.player.pos.y) / far);
  }

  private light(it: Item): void {
    this.world.probe(it.p.x, it.p.z, C);
    // lamps near by, on top of what the air gives everybody
    it.tint.setRGB(0.5 + C.r * 0.55, 0.5 + C.g * 0.55, 0.56 + C.b * 0.55).multiply(it.paint);
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    const { game } = this;
    const { body } = game;
    if (dt <= 0) return;
    const sp = body.vel.length();
    let roll = 0;
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const it = this.items[i];
      if (it.moving) {
        this.move(it, dt);
        if (it.kind === 'keg') roll = Math.max(roll, (Math.hypot(it.v.x, it.v.z) / 10) * this.near(it, 16));
        if (it.left > 0 && (it.left -= dt) <= 0) {
          game.fx.puff(it.p, 8);
          this.free(it);
          this.items.splice(i, 1);
        }
        continue;
      }
      if (!it.box || !sameSpace(it.room, body.room)) continue;
      const d = DEFS[it.kind];
      const dx = it.p.x - body.pos.x;
      const dz = it.p.z - body.pos.y;
      const l = Math.hypot(dx, dz) || 1e-3;
      // ---- the player runs, slides or flies into it
      if (l < d.r + 1 && body.y < it.p.y + d.h / 2 - 0.05) {
        const toward = (dx * body.vel.x + dz * body.vel.y) / l;
        const reach = d.r * 1.15 + 0.3 + Math.max(0, toward) * dt * 1.6;
        const hard = body.move === 'fly' || (body.move === 'slide' && (it.box.base === undefined || it.kind !== 'table'));
        if (hard && l < reach + 0.2 && toward > 2) {
          this.launch(it, dx / l * 0.5 + body.dir.x * 0.5, dz / l * 0.5 + body.dir.y * 0.5, body.move === 'fly' ? 1.25 : 1, true);
          game.hitstop(0.03);
          game.feel.addTrauma(0.2);
          game.fx.puff(V.copy(it.p), 5);
          continue;
        }
        if (it.kind === 'stool' && sp > 3.9 && toward > 2.4 && l < reach && body.move === 'walk') {
          this.launch(it, dx / l, dz / l, 0.42, true);
          continue;
        }
      }
      // ---- or somebody is thrown into it
      for (const n of game.npcs) {
        if (n.state !== 'flying' || n.flyPos.y > it.p.y + d.h / 2 + 0.5) continue;
        const x = it.p.x - n.flyPos.x;
        const z = it.p.z - n.flyPos.z;
        if (Math.hypot(x, z) > d.r + 0.42) continue;
        const v = Math.hypot(n.flyVel.x, n.flyVel.z);
        if (v < 2) continue;
        this.launch(it, n.flyVel.x / v, n.flyVel.z / v, Math.min(1.1, v / 7), true);
        it.met.add(n);
        break;
      }
    }
    // what a keg sounds like on wet asphalt
    this.rumble += (roll - this.rumble) * (1 - Math.exp(-dt * 10));
    game.audio.drone('keg', this.rumble > 0.01 ? this.rumble * 0.5 : 0, 150 + this.rumble * 260, { type: 'bandpass', rate: 0.7, q: 1.6 });
  }

  private move(it: Item, dt: number): void {
    const { game } = this;
    const { p, v } = it;
    const d = DEFS[it.kind];
    it.t += dt;
    const isKeg = it.kind === 'keg';
    p.x += v.x * dt;
    p.z += v.z * dt;
    const speed = Math.hypot(v.x, v.z);
    // ---- walls and doorways
    const r = isKeg ? KEG_R : d.r * 0.8;
    const side = wallCrossed(it.room, p.x, p.z, r);
    if (side) {
      const o = openingAt(it.room, side, p.x, 0.5, p.z, true);
      if (o?.next) {
        const past = side === 'minX' ? p.x < it.room.minX : side === 'maxX' ? p.x > it.room.maxX : side === 'minZ' ? p.z < it.room.minZ : p.z > it.room.maxZ;
        if (past) it.room = o.next;
      } else {
        const wall = it.room[side];
        if (side === 'minX' || side === 'maxX') {
          p.x = wall + (side === 'minX' ? r : -r);
          v.x *= -0.62;
        } else {
          p.z = wall + (side === 'minZ' ? r : -r);
          v.z *= -0.62;
        }
        this.bump(it, speed);
      }
    }
    // ---- what stands in the way
    for (const b of it.room.obstacles) {
      if ((b.base ?? 0) > 0.5 || (b.top ?? 0.95) < p.y - d.h / 2 + 0.06) continue;
      if (p.x < b.minX - r || p.x > b.maxX + r || p.z < b.minZ - r || p.z > b.maxZ + r) continue;
      const other = this.items.find((q) => q.box === b);
      if (other && speed > 2.4) {
        this.launch(other, v.x / speed, v.z / speed, Math.min(1, speed / 9), it.mine);
        v.multiplyScalar(0.78);
        break;
      }
      const px = Math.min(p.x - (b.minX - r), b.maxX + r - p.x);
      const pz = Math.min(p.z - (b.minZ - r), b.maxZ + r - p.z);
      if (px < pz) {
        const s = p.x < (b.minX + b.maxX) / 2 ? -1 : 1;
        p.x = s < 0 ? b.minX - r : b.maxX + r;
        if (v.x * s < 0) v.x *= -0.6;
      } else {
        const s = p.z < (b.minZ + b.maxZ) / 2 ? -1 : 1;
        p.z = s < 0 ? b.minZ - r : b.maxZ + r;
        if (v.z * s < 0) v.z *= -0.6;
      }
      this.bump(it, speed);
      break;
    }
    // ---- people
    if (speed > 2.6) this.people(it, speed);
    // ---- the floor
    const floor = it.room.floorAt(p.x, p.z);
    if (isKeg) {
      it.a += (speed / KEG_R) * dt;
      p.y += (floor + KEG_R - p.y) * (1 - Math.exp(-dt * 14));
      const keep = Math.max(0, speed - dt * (0.55 + (it.t > 3 ? 1.5 : 0))) / Math.max(speed, 1e-3);
      v.x *= keep;
      v.z *= keep;
      if (speed < 0.5) this.rest(it);
    } else {
      v.y -= G * dt;
      p.y += v.y * dt;
      it.a += it.w * dt;
      const low = floor + Math.abs(Math.cos(it.a)) * d.h * 0.5 + Math.abs(Math.sin(it.a)) * d.r;
      if (p.y < low) {
        p.y = low;
        if (v.y < -2) {
          this.bump(it, -v.y * 1.2);
          game.fx.landDust(V.set(p.x, floor + 0.05, p.z), 5, 1.4);
        }
        v.y = Math.abs(v.y) > 1.8 ? Math.abs(v.y) * 0.3 : 0;
        const k = Math.exp(-dt * 5) * (v.y > 0 ? 0.72 : 1);
        v.x *= k;
        v.z *= k;
        it.w *= v.y > 0 ? 0.6 : Math.exp(-dt * 9);
        if (speed < 0.8 && v.y === 0) {
          // down on whatever side is nearest
          const want = Math.round(it.a / (Math.PI / 2)) * (Math.PI / 2);
          it.a += (want - it.a) * (1 - Math.exp(-dt * 16));
          if (Math.abs(want - it.a) < 0.03) {
            it.a = want;
            this.rest(it);
          }
        }
      }
    }
    if (it.t > 7) this.rest(it);
    this.light(it);
  }

  private rest(it: Item): void {
    it.moving = false;
    it.v.set(0, 0, 0);
    it.w = 0;
    if (it.kind.startsWith('toy')) return;
    if (it.kind === 'keg') {
      // it stays lying: low enough to walk over
      const b: Box2 = { minX: it.p.x - 0.24, maxX: it.p.x + 0.24, minZ: it.p.z - 0.24, maxZ: it.p.z + 0.24, top: 0.45, stuff: 'metal', onKick: (dx, dz, power) => this.kicked(it, dx, dz, power) };
      it.box = b;
      it.room.obstacles.push(b);
      return;
    }
    // never round somebody's feet
    const { player } = this.game;
    if (Math.hypot(player.pos.x - it.p.x, player.pos.y - it.p.z) < DEFS[it.kind].r + 0.5) {
      it.moving = true;
      it.t = 6.6;
      return;
    }
    this.stand(it);
  }

  private bump(it: Item, speed: number): void {
    if (speed < 2) return;
    const v = Math.min(1, speed / 9) * this.near(it, 20);
    if (v <= 0.02) return;
    const { audio } = this.game;
    if (it.kind === 'keg') {
      audio.synth('kegWall', (s) => {
        const p = s.pitch(0.12);
        s.tone(230 * p, 0.32, 'triangle', 0.3 * v, 190);
        s.tone(520 * p, 0.26, 'sine', 0.13 * v);
        s.noise(0.04, 2000, 1.5, 0.2 * v);
      }, this.pan(it));
    } else {
      audio.synth('knock', (s) => {
        s.tone(240 * s.pitch(0.25), 0.07, 'triangle', 0.2 * v, 150);
        s.noise(0.04, 1200, 1.2, 0.2 * v);
      }, this.pan(it));
    }
  }

  private people(it: Item, speed: number): void {
    const { game } = this;
    const { p, v } = it;
    const d = DEFS[it.kind];
    const ux = v.x / speed;
    const uz = v.z / speed;
    if (p.y - d.h / 2 > 1.7) return;
    for (const n of game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.canInteract || it.met.has(n) || !sameSpace(n.room, it.room)) continue;
      if (Math.hypot(n.pos.x - p.x, n.pos.y - p.z) > d.r + 0.36) continue;
      it.met.add(n);
      if (n.lift > 0.5) continue;
      game.strike(n, { kind: d.heavy ? 'thrown' : 'item', dx: ux, dz: uz, dmg: d.dmg }, 1);
      this.onHit?.(n, it);
      const c = it.met.size;
      if (c >= 2) game.stats.bowl = Math.max(game.stats.bowl, c);
      if (c === 3) {
        game.fx.pop('스트라이크', V.copy(p).setY(p.y + 1.5), 'strike', 1.5);
        game.audio.strike();
        game.slowmo(0.4);
      }
      // a keg hardly notices
      v.multiplyScalar(it.kind === 'keg' ? 0.88 : 0.45);
    }
    if (it.mine) return;
    const { body } = game;
    if (!sameSpace(body.room, it.room) || body.y > p.y + d.h * 0.2 || Math.hypot(body.pos.x - p.x, body.pos.y - p.z) > d.r + 0.3) return;
    if (game.hurt(9, ux, uz, 5)) {
      it.mine = true;
      game.fx.pop('쿵', V.copy(p).setY(p.y + 0.9), 'hit', 1);
      v.multiplyScalar(0.4);
    }
  }

  // ---------------------------------------------------------------- to the screen

  draw(): void {
    const cam = this.game.camera.position;
    for (const k of KINDS) this.meshes[k].count = 0;
    for (const it of this.items) {
      if (Math.abs(it.p.x - cam.x) + Math.abs(it.p.z - cam.z) > 60) continue;
      const m = this.meshes[it.kind];
      const d = DEFS[it.kind];
      if (m.count >= d.max) continue;
      if (it.kind === 'keg' && (it.a !== 0 || it.moving)) {
        // on its side, rolling across its own axis
        const k = Math.min(1, it.a / 1.2);
        Q.setFromUnitVectors(Y, V.copy(Y).lerp(it.axis, k).normalize());
        Q2.setFromAxisAngle(Y, it.a);
        Q.multiply(Q2);
      } else {
        Q.setFromAxisAngle(it.axis, it.a);
        Q2.setFromAxisAngle(Y, it.yaw);
        Q.multiply(Q2);
      }
      M.compose(it.p, Q, ONE);
      M.multiply(LOW.makeTranslation(0, -d.h / 2, 0));
      m.setMatrixAt(m.count, M);
      m.setColorAt(m.count, it.tint);
      m.count += 1;
    }
    for (const k of KINDS) {
      const m = this.meshes[k];
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  shadows(put: ShadowPut): void {
    const cam = this.game.camera.position;
    for (const it of this.items) {
      if (Math.abs(it.p.x - cam.x) + Math.abs(it.p.z - cam.z) > 22) continue;
      const d = DEFS[it.kind];
      const floor = it.room.floorAt(it.p.x, it.p.z);
      put(it.p.x, floor, it.p.z, d.r * 1.25, Math.max(0, it.p.y - d.h / 2 - floor), 0.42);
    }
  }
}
const LOW = new THREE.Matrix4();
