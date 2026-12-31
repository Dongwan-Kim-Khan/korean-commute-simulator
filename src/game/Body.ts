import * as THREE from 'three';
import { moveWalker, sameSpace, standTop, type Box2, type Rail, type Room } from '../world/Rooms';
import type { MoveKind } from './ViewModel';

/**
 * The player's body: where the feet are (also off the ground), and the big moves.
 *
 *   walk → air (jump, ledge) → fly (kick in the air) → air → walk
 *   walk (running) → slide → walk
 *   any  → hang (a strap or a bar overhead, while the jump key is held) → air
 *   walk → dash (a quick step aside; nothing hits you during it)
 *   ride: a sled or an office chair moves the body, the zone drives it
 *
 * It only moves; who gets hit on the way is the game's business (Game.sweep).
 */
export const BODY_R = 0.28;
export const STEP = 0.32; // a ledge this high is walked up
export const GRAVITY = 15;
const JUMP_V = 5.15; // 0.88 m
const COYOTE = 0.11;
const BUFFER = 0.13;
const HEAD = 1.72; // feet to the top of the head
const THIN = 0.3; // flaps, railings, nets: nothing to stand on, but a jump goes over them
const SLIDE_T = 0.62;
const SLIDE_V = 8.2;
const FLY_T = 0.42;
const FLY_V = 8.8;
const DASH_T = 0.2;
const DASH_V = 9.5;
export const DASH_COOL = 0.75;
const HANG_MAX = 4.5;
const ROPE = 1.35; // hand to hip: the pendulum

export interface Wish {
  /** World direction (unit or shorter) and top speed. */
  x: number;
  z: number;
  speed: number;
  grip: number;
}

export class Body {
  readonly pos = new THREE.Vector2();
  readonly vel = new THREE.Vector2();
  room!: Room;
  /** World height of the feet, and their speed up. */
  y = 0;
  vy = 0;
  move: MoveKind = 'walk';
  /** Seconds in this move. */
  t = 0;
  /** Heading of a slide, a flying kick or a dash. */
  readonly dir = new THREE.Vector2(0, 1);
  /** Kicks left before the ground has to be touched again; landing one gives it back. */
  airKick = true;
  dashCool = 0;
  /** Swing of a hanging body: angle along `dir` (rad), its speed. */
  swing = 0;
  swingV = 0;
  hangLeft = HANG_MAX;
  private rail: Rail | null = null;
  private railT = 0;
  private coyote = 0;
  private jumpBuf = 0;
  /** Eye height above the feet, eased; a step up or down is smoothed separately so a jump never lags. */
  eye = 1.6;
  private stepOff = 0;
  /** Landing dip of the eyes. */
  private dip = 0;
  private dipV = 0;
  /** What the feet are on, above the room's floor (0 = the floor itself). */
  onTop = 0;
  /** Extra jump speed (upgrades, trampolines…). */
  jumpBoost = 1;
  /** Eye height in whatever is being ridden. */
  rideEye = 1.02;

  onJump: (() => void) | null = null;
  onLand: ((speed: number, fromAir: number) => void) | null = null;
  onHang: ((on: boolean) => void) | null = null;
  private airT = 0;

  get grounded(): boolean {
    return this.move === 'walk' || this.move === 'slide' || this.move === 'dash' || this.move === 'down';
  }

  /** Nothing can touch the player right now. */
  get safe(): boolean {
    return this.move === 'dash' || (this.move === 'fly' && this.t < 0.12);
  }

  /** Put the body down somewhere. */
  place(room: Room, x: number, z: number): void {
    this.room = room;
    this.pos.set(x, z);
    this.vel.set(0, 0);
    this.vy = 0;
    this.y = this.support(1e3);
    this.set('walk');
    this.airKick = true;
    this.stepOff = 0;
    this.dip = 0;
    this.dipV = 0;
    this.eye = 1.6;
    this.jumpBuf = 0;
    this.dashCool = 0;
    this.hangLeft = HANG_MAX;
  }

  set(m: MoveKind): void {
    if (this.move === 'hang' && m !== 'hang') this.onHang?.(false);
    this.move = m;
    this.t = 0;
    if (m === 'air') this.airT = 0;
  }

  /** Height the feet would rest on here: the floor, or the highest thing not above `reach`. */
  support(reach: number): number {
    const { x, y: z } = this.pos;
    const floor = this.room.floorAt(x, z);
    let best = floor;
    this.onTop = 0;
    const e = BODY_R * 0.4;
    for (const b of this.room.obstacles) {
      if (x < b.minX - e || x > b.maxX + e || z < b.minZ - e || z > b.maxZ + e) continue;
      const top = standTop(b);
      if (top === null) continue;
      const h = floor + top;
      if (h > best && h <= reach) {
        best = h;
        this.onTop = top;
      }
    }
    return best;
  }

  private readonly pass = (b: Box2, room: Room): boolean => {
    const floor = room.floorAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    const top = standTop(b);
    if (top !== null && this.y >= floor + top - STEP) return true;
    if (b.stand === false && !this.grounded && this.y >= floor + (b.top ?? 0.95) - STEP && Math.min(b.maxX - b.minX, b.maxZ - b.minZ) <= THIN) return true;
    if (b.base !== undefined) {
      const tall = this.move === 'slide' ? 0.72 : HEAD;
      if (this.y + tall <= floor + b.base) return true;
    }
    return false;
  };

  jump(): void {
    this.jumpBuf = BUFFER;
  }

  /** Off the ground right now, whatever the feet were doing. */
  launch(vy: number): void {
    this.vy = vy;
    this.set('air');
    this.coyote = 0;
  }

  slide(x: number, z: number): void {
    const l = Math.hypot(x, z) || 1;
    this.dir.set(x / l, z / l);
    this.set('slide');
    const v = Math.max(SLIDE_V, this.vel.length() * 1.3);
    this.vel.set(this.dir.x * v, this.dir.y * v);
  }

  fly(x: number, z: number, pitch: number): void {
    const l = Math.hypot(x, z) || 1;
    this.dir.set(x / l, z / l);
    this.set('fly');
    this.airKick = false;
    const v = Math.max(FLY_V, this.vel.length() * 1.15);
    this.vel.set(this.dir.x * v, this.dir.y * v);
    this.vy = THREE.MathUtils.clamp(this.vy, 0.6, 2.4) - pitch * 3.4;
  }

  /** A flying kick connected: a hop off the target, and the leg is ready again. */
  rebound(): void {
    this.airKick = true;
    this.vy = Math.max(this.vy, 3.4);
    this.vel.multiplyScalar(0.72);
    this.set('air');
  }

  dash(x: number, z: number): boolean {
    if (this.dashCool > 0 || this.move !== 'walk') return false;
    const l = Math.hypot(x, z);
    if (l < 0.1) return false;
    this.dir.set(x / l, z / l);
    this.set('dash');
    this.dashCool = DASH_COOL;
    this.vel.set(this.dir.x * DASH_V, this.dir.y * DASH_V);
    return true;
  }

  /** The nearest point to hang from, if a hand can reach one. */
  findRail(reach = 0.8): { rail: Rail; t: number } | null {
    const rails = this.room.rails;
    if (!rails) return null;
    let best: { rail: Rail; t: number } | null = null;
    let near = reach;
    for (const r of rails) {
      const h = r.y - this.y;
      if (h < 1.45 || h > 2.55) continue;
      const dx = r.x1 - r.x0;
      const dz = r.z1 - r.z0;
      const l2 = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((this.pos.x - r.x0) * dx + (this.pos.y - r.z0) * dz) / l2, 0, 1);
      const d = Math.hypot(r.x0 + dx * t - this.pos.x, r.z0 + dz * t - this.pos.y);
      if (d < near) {
        near = d;
        best = { rail: r, t };
      }
    }
    return best;
  }

  /** Grab the bar overhead: the speed goes into the swing along (x, z). */
  hang(x: number, z: number, reach?: number): boolean {
    if (this.move === 'hang' || this.hangLeft < 0.4) return false;
    const f = this.findRail(reach);
    if (!f) return false;
    const l = Math.hypot(x, z) || 1;
    this.dir.set(x / l, z / l);
    const v = this.vel.x * this.dir.x + this.vel.y * this.dir.y;
    this.rail = f.rail;
    this.railT = f.t;
    this.set('hang');
    this.swing = 0;
    this.swingV = v / ROPE + 0.6;
    this.onHang?.(true);
    return true;
  }

  /** Let go of the bar with whatever speed the swing has. */
  release(): void {
    if (this.move !== 'hang') return;
    const v = this.swingV * ROPE;
    this.vel.set(this.dir.x * v * 1.15, this.dir.y * v * 1.15);
    this.vy = Math.max(0.8, Math.abs(this.swingV) * Math.sin(this.swing) * ROPE + 1.6);
    this.set('air');
    this.airKick = true;
  }

  /**
   * One step. `held` = the jump key is down, `yaw` = where the eyes look (the swing follows them).
   * The game calls push() for the people in the way between this and settle().
   */
  step(dt: number, wish: Wish, held: boolean, yaw: number): void {
    this.t += dt;
    this.dashCool = Math.max(0, this.dashCool - dt);
    this.jumpBuf -= dt;
    this.coyote -= dt;
    if (this.move !== 'hang') this.hangLeft = Math.min(HANG_MAX, this.hangLeft + dt * (this.grounded ? 1.6 : 0.2));
    const v = this.vel;
    const wx = wish.x * wish.speed;
    const wz = wish.z * wish.speed;
    switch (this.move) {
      case 'walk': {
        const k = 1 - Math.exp(-dt * 12 * wish.grip);
        v.x += (wx - v.x) * k;
        v.y += (wz - v.y) * k;
        break;
      }
      case 'air': {
        this.airT += dt;
        // steering in the air is weaker, and never brakes a flight that is faster than running
        const k = 1 - Math.exp(-dt * 3.2);
        const sp = v.length();
        if (Math.hypot(wish.x, wish.z) > 0.1) {
          v.x += (wx - v.x) * k;
          v.y += (wz - v.y) * k;
          const now = v.length();
          if (sp > wish.speed && now < sp * 0.992) v.multiplyScalar((sp * 0.992) / Math.max(now, 1e-3));
        }
        break;
      }
      case 'slide': {
        // a little steering, a lot of floor
        const turn = 1 - Math.exp(-dt * 2.2);
        this.dir.x += (wish.x - this.dir.x) * turn * Math.min(1, Math.hypot(wish.x, wish.z));
        this.dir.y += (wish.z - this.dir.y) * turn * Math.min(1, Math.hypot(wish.x, wish.z));
        this.dir.normalize();
        const s = Math.max(0, v.length() - dt * 7.5 * Math.max(0.25, wish.grip));
        v.set(this.dir.x * s, this.dir.y * s);
        if (this.t > SLIDE_T * (wish.grip < 0.5 ? 1.7 : 1) || s < 2.4) this.set('walk');
        break;
      }
      case 'fly':
        this.airT += dt;
        if (this.t > FLY_T) {
          v.multiplyScalar(0.8);
          this.set('air');
        }
        break;
      case 'dash':
        if (this.t > DASH_T) {
          v.multiplyScalar(0.42);
          this.set('walk');
        }
        break;
      case 'hang': {
        this.hangLeft -= dt;
        // look where to swing; pushing forward pumps
        const tx = Math.sin(yaw);
        const tz = Math.cos(yaw);
        const turn = 1 - Math.exp(-dt * 6);
        this.dir.x += (tx - this.dir.x) * turn;
        this.dir.y += (tz - this.dir.y) * turn;
        this.dir.normalize();
        const push = wish.x * this.dir.x + wish.z * this.dir.y;
        const g = GRAVITY / ROPE;
        this.swingV += (-Math.sin(this.swing) * g * 0.62 + push * 3.4 * Math.sign(this.swingV || 1) * (push > 0 ? 1 : 0.6)) * dt;
        // the vehicle braking under them
        this.swingV += -this.room.accel * 0.05 * this.dir.x * dt * 10;
        this.swingV *= Math.exp(-dt * 0.55);
        this.swing = THREE.MathUtils.clamp(this.swing + this.swingV * dt, -1.15, 1.3);
        if (!held || this.hangLeft <= 0) {
          this.release();
          break;
        }
        const r = this.rail!;
        // hand over hand along the bar
        const dx = r.x1 - r.x0;
        const dz = r.z1 - r.z0;
        const len = Math.hypot(dx, dz) || 1;
        this.railT = THREE.MathUtils.clamp(this.railT + (((wish.x * dx + wish.z * dz) / len) * 1.9 * dt) / len, 0, 1);
        const out = Math.sin(this.swing) * ROPE * 0.62;
        const px = r.x0 + dx * this.railT + this.dir.x * out;
        const pz = r.z0 + dz * this.railT + this.dir.y * out;
        const k = 1 - Math.exp(-dt * 18);
        v.set(((px - this.pos.x) * k) / Math.max(dt, 1e-4), ((pz - this.pos.y) * k) / Math.max(dt, 1e-4));
        const want = r.y - 1.98 + (1 - Math.cos(this.swing)) * ROPE * 0.8;
        this.y += (Math.max(this.room.floorAt(this.pos.x, this.pos.y) + 0.14, want) - this.y) * k;
        this.vy = 0;
        break;
      }
      default:
        break;
    }
    this.pos.x += v.x * dt;
    this.pos.y += v.y * dt;

    // ---- jump
    if (this.jumpBuf > 0 && (this.move === 'walk' || this.move === 'slide' || this.move === 'dash' || (this.move === 'air' && this.coyote > 0))) {
      this.jumpBuf = 0;
      this.coyote = 0;
      this.vy = JUMP_V * this.jumpBoost;
      this.set('air');
      this.airKick = true;
      this.onJump?.();
    }
    // let go early = a smaller hop
    if (this.move === 'air' && !held && this.vy > 2.2 && this.airT > 0.05 && this.airT < 0.3) this.vy -= dt * 16;
  }

  /** Walls, furniture, and the floor under the feet. Returns the room the body is in now. */
  settle(dt: number, slip: number): Room {
    const before = this.y;
    if (this.move === 'ride') {
      // the zone has put it where it is
      this.ease(dt);
      return this.room;
    }
    this.room = moveWalker(this.pos, BODY_R, this.room, slip, this.pass);
    if (this.move === 'hang') {
      this.ease(dt);
      return this.room;
    }
    const air = this.move === 'air' || this.move === 'fly';
    if (air) {
      this.vy -= GRAVITY * dt * (this.move === 'fly' ? 0.42 : 1);
      this.y += this.vy * dt;
      const c = this.room.ceil;
      const floor = this.room.floorAt(this.pos.x, this.pos.y);
      if (c !== null && this.y + HEAD > c - 0.04 && this.vy > 0 && this.y > floor) {
        this.y = Math.max(floor, c - 0.04 - HEAD);
        this.vy = 0;
      }
      const s = this.support(before + STEP);
      if (this.y <= s && this.vy <= 0.01) {
        const hit = -this.vy;
        this.y = s;
        this.vy = 0;
        this.airKick = true;
        const t = this.airT;
        this.set('walk');
        this.dipV -= Math.min(3.2, hit * 0.34);
        this.onLand?.(hit, t);
      }
    } else {
      const s = this.support(this.y + STEP);
      if (s < this.y - 0.36) {
        // walked off an edge
        this.vy = 0;
        const slideOff = this.move === 'slide';
        this.set('air');
        this.coyote = slideOff ? 0 : COYOTE;
      } else if (s !== this.y) {
        // stairs, kerbs, low things: the feet go at once, the eyes follow
        if (Math.abs(s - this.y) > 0.035) this.stepOff += this.y - s;
        this.y = s;
      }
    }
    this.ease(dt);
    return this.room;
  }

  private ease(dt: number): void {
    const want = this.move === 'slide' ? 0.62 : this.move === 'fly' ? 1.32 : this.move === 'hang' ? 1.42 : this.move === 'dash' ? 1.42 : this.move === 'ride' ? this.rideEye : 1.6;
    this.eye += (want - this.eye) * (1 - Math.exp(-dt * (this.move === 'slide' ? 20 : 13)));
    this.stepOff *= Math.exp(-dt * 13);
    this.stepOff = THREE.MathUtils.clamp(this.stepOff, -0.7, 0.7);
    this.dipV += (-this.dip * 190 - this.dipV * 19) * dt;
    this.dip += this.dipV * dt;
  }

  /** World height of the eyes. */
  get eyeY(): number {
    return this.y + this.eye + this.stepOff + THREE.MathUtils.clamp(this.dip, -0.34, 0.1);
  }

  /** The other body is on the same storey and in reach up and down. */
  level(room: Room, y: number, up = 1.5): boolean {
    return sameSpace(room, this.room) && Math.abs(y - this.y) < up;
  }
}
