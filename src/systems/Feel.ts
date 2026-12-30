import * as THREE from 'three';

/**
 * Kinesthetic layer: trauma shake (kept tiny), FOV punch / push-in, camera pitch kick
 * and squash-and-stretch scale punches. Everything runs on the REAL delta so feedback
 * stays alive while gameplay time is frozen by hitstop.
 */

interface Punch {
  obj: THREE.Object3D | null;
  fx: number;
  fy: number;
  fz: number;
  t: number;
  hold: number;
  dur: number;
  freq: number;
  decay: number;
}

export interface PunchOpts {
  /** Seconds to wait before the squash starts (negative t). */
  delay?: number;
  /** Seconds to stay fully squashed (use the hitstop length). */
  hold?: number;
  /** Seconds of spring-back after the hold. */
  dur?: number;
  /** Wobble frequency in Hz. */
  freq?: number;
  /** Exponential decay of the wobble per second. */
  decay?: number;
}

const MAX_SHAKE = 0.06; // world units at full trauma — the camera must stay calm
const MAX_ROLL = 0.006; // radians
const TRAUMA_DECAY = 2.4; // per second
const FOV_TAU = 0.16; // seconds
const PITCH_HOLD = 0.03; // seconds
const PITCH_RATE = 48; // per second: a little over half of the way with the first picture, nearly all of it with the third
const POOL = 64;

export class Feel {
  /** Skip camera motion entirely (reduced-motion hook). */
  reduced = false;
  /** First person: the shake is mostly rotation and the pitch kick may swing much further. */
  firstPerson = false;
  /** Degrees of FOV narrowing to ease toward (dramatic push-in). */
  zoomTarget = 0;

  private trauma = 0;
  private fovPunch = 0;
  private zoom = 0;
  private pitchKick = 0;
  /** Where the view is on its way there: two or three pictures behind, or a kick looks like pictures missing. */
  private pitchNow = 0;
  /** It stays up for two pictures, so that the view gets there: gone at once it would only be two thirds of a kick. */
  private pitchHold = 0;
  private kickAt = -1;
  private kicked = 0;
  private time = 0;
  private readonly punches: Punch[] = [];
  private active = 0;

  constructor() {
    for (let i = 0; i < POOL; i += 1) this.punches.push({ obj: null, fx: 1, fy: 1, fz: 1, t: 0, hold: 0, dur: 0, freq: 0, decay: 0 });
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Additive FOV in degrees: positive = shock/acceleration, negative = dramatic push-in. */
  punchFov(degrees: number): void {
    this.fovPunch = THREE.MathUtils.clamp(this.fovPunch + degrees, -6, 7);
  }

  /**
   * Tiny upward camera tilt (radians) that springs back. What comes at once is one, as big as the biggest of it: one kick
   * that fells three would throw the view up three times as far, and that looks like pictures missing.
   */
  kickPitch(radians: number): void {
    let more = radians;
    if (this.time - this.kickAt < 0.05 && radians * this.kicked > 0) {
      more = Math.sign(radians) * Math.max(0, Math.abs(radians) - Math.abs(this.kicked));
      this.kicked += more;
    } else {
      this.kickAt = this.time;
      this.kicked = radians;
    }
    const lim = this.firstPerson ? 0.24 : 0.04;
    this.pitchKick = THREE.MathUtils.clamp(this.pitchKick + more, -lim, lim);
    this.pitchHold = PITCH_HOLD;
  }

  /**
   * Squash-and-stretch: snap `obj.scale` to (sx, sy, sz), hold, then wobble back to 1.
   * Callers pass volume-preserving triples. A new punch replaces a running one on the same object.
   */
  punch(obj: THREE.Object3D, sx: number, sy: number, sz: number, opts: PunchOpts = {}): void {
    let slot: Punch | null = null;
    for (const p of this.punches) {
      if (p.obj === obj) {
        slot = p;
        break;
      }
      if (!slot && p.obj === null) slot = p;
    }
    if (!slot) return;
    if (slot.obj === null) this.active += 1;
    slot.obj = obj;
    slot.fx = sx;
    slot.fy = sy;
    slot.fz = sz;
    slot.t = -(opts.delay ?? 0);
    slot.hold = opts.hold ?? 0;
    slot.dur = opts.dur ?? 0.42;
    slot.freq = opts.freq ?? 3.6;
    slot.decay = opts.decay ?? 9;
    if (slot.t >= 0) obj.scale.set(sx, sy, sz);
  }

  /** Stop every running punch and restore unit scale (new run). */
  reset(): void {
    for (const p of this.punches) {
      if (p.obj) p.obj.scale.set(1, 1, 1);
      p.obj = null;
    }
    this.active = 0;
    this.trauma = 0;
    this.fovPunch = 0;
    this.zoom = 0;
    this.zoomTarget = 0;
    this.pitchKick = 0;
    this.pitchNow = 0;
    this.pitchHold = 0;
    this.kickAt = -1;
  }

  update(dt: number): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - TRAUMA_DECAY * dt);
    this.fovPunch *= Math.exp(-dt / FOV_TAU);
    if (Math.abs(this.fovPunch) < 0.01) this.fovPunch = 0;
    if (this.pitchHold > 0) this.pitchHold -= dt;
    else this.pitchKick *= Math.exp(-dt * 11);
    if (Math.abs(this.pitchKick) < 0.0002) this.pitchKick = 0;
    this.pitchNow += (this.pitchKick - this.pitchNow) * (1 - Math.exp(-dt * PITCH_RATE));
    if (this.pitchKick === 0 && Math.abs(this.pitchNow) < 0.0002) this.pitchNow = 0;
    // push-in eases in slowly, releases a little faster
    const rate = this.zoomTarget > this.zoom ? 3.2 : 6;
    this.zoom += (this.zoomTarget - this.zoom) * (1 - Math.exp(-dt * rate));
    if (Math.abs(this.zoom) < 0.005 && this.zoomTarget === 0) this.zoom = 0;

    if (this.active === 0) return;
    for (const p of this.punches) {
      const o = p.obj;
      if (!o) continue;
      p.t += dt;
      if (p.t < 0) continue;
      const u = p.t - p.hold;
      if (u >= p.dur) {
        o.scale.set(1, 1, 1);
        p.obj = null;
        this.active -= 1;
        continue;
      }
      // hold fully squashed, then a damped wobble through 1 (the overshoot is the stretch)
      const env = u <= 0 ? 1 : Math.exp(-p.decay * u) * Math.cos(Math.PI * 2 * p.freq * u);
      o.scale.set(1 + (p.fx - 1) * env, 1 + (p.fy - 1) * env, 1 + (p.fz - 1) * env);
    }
  }

  /** Call after the camera's base transform + lookAt and after the base FOV was written. */
  applyCamera(camera: THREE.PerspectiveCamera): void {
    if (this.reduced) return;
    if (this.trauma > 0) {
      const s = this.trauma * this.trauma;
      const t = this.time;
      const pos = this.firstPerson ? 0.35 : 1;
      camera.position.x += Math.sin(t * 71) * MAX_SHAKE * s * pos;
      camera.position.y += Math.sin(t * 53 + 1.3) * MAX_SHAKE * s * pos;
      camera.rotateZ(Math.sin(t * 61 + 2.1) * MAX_ROLL * s * (this.firstPerson ? 3 : 1));
      if (this.firstPerson) {
        // the head itself rattles: ~0.26 s of yaw/pitch noise from a full hit
        camera.rotateY(Math.sin(t * 67 + 0.4) * 0.016 * s);
        camera.rotateX(Math.sin(t * 59 + 1.9) * 0.012 * s);
      }
    }
    if (this.pitchNow !== 0) camera.rotateX(this.pitchNow);
    const fov = this.fovPunch - this.zoom;
    if (fov !== 0) {
      camera.fov += fov;
      camera.updateProjectionMatrix();
    }
  }
}
