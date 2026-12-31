import type * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { sameSpace, type Room } from '../world/Rooms';
import type { Shot } from './Fight';

/** What the head has to go by. */
export interface Stance {
  yaw: number;
  /** Where the feet are. */
  pos: THREE.Vector2;
  room: Room;
  /** The stick: x right, y forward. */
  stick: THREE.Vector2;
  npcs: readonly Npc[];
  shots: readonly Shot[];
  /** Where to go next, if there is such a place (x, z). */
  way: THREE.Vector2 | null;
  /** Something to press that has to be looked at. */
  look: boolean;
  /** Something on a shelf in front of them: the stick goes along the shelf. */
  shelf: boolean;
}

/** From here on a head behind the player is one they are running away from (rad). */
const BEHIND = 1.75;
/** Whoever stands in front of the player this near is walked round: the stick goes sideways and the eyes stay on them (m) … */
const ROUND = 3.2;
/** … unless it is held over there for so long (s; longer with somebody within reach): then that is where the player wants to go. */
const LEAVE = 0.6;
const LEAVE_CLOSE = 1.3;
/** Below this the stick does not mean sideways, and at the rim it turns the body so fast (rad/s: a quarter in 0.6 s). */
const SIDE = 0.24;
const TURN = 2.6;
/** Where they have turned to themselves they go on looking for so long before anything draws the head away again (s). */
const OWN = 2;
/** The same for the way, if they have turned right off it. */
const OFF_WAY = 4;

export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Somebody who is after the player and on their feet. */
export const after = (n: Npc, room: Room): boolean => !!n.f?.awake && n.f.state !== 'ko' && (n.state === 'stand' || n.state === 'walk') && sameSpace(n.room, room);

/**
 * Turns the head of somebody who plays with two thumbs. One of them walks and the other one hits, neither has time to look
 * round, and a phone held upright shows 56 degrees of the world (a wide screen: 100). So the stick steers as well, like the
 * handlebar of a bicycle; whoever is about to hit from outside the picture is brought into it; with nobody about the head
 * goes along the way. And what the player has chosen to look at, with either thumb, is theirs for a while.
 */
export class Neck {
  /** Seconds since the finger last turned the head. */
  idle = 9;
  /** Somebody who is after the player is near. */
  near = false;
  /** How hard the stick is steering just now (0..1). */
  steer = 0;
  private who: Npc | null = null;
  private turning = false;
  /** Seconds since they last turned to something themselves, and which fighter that was. */
  private own = 9;
  private mine: Npc | null = null;
  /** Seconds the stick has been held over to one side. */
  private over = 0;

  reset(): void {
    this.idle = 9;
    this.near = false;
    this.steer = 0;
    this.who = null;
    this.turning = false;
    this.own = 9;
    this.mine = null;
    this.over = 0;
  }

  /** How far the head turns by itself in this frame (rad, + = left). */
  turn(dt: number, s: Stance, finger: boolean): number {
    this.idle = finger ? 0 : this.idle + dt;
    let best: Npc | null = null;
    let score = Infinity;
    let blow = false;
    let closest = Infinity;
    // whoever they are looking at
    let mid: Npc | null = null;
    let most = 0.4;
    for (const n of s.npcs) {
      if (!after(n, s.room)) continue;
      const f = n.f!;
      const d = n.pos.distanceTo(s.pos);
      closest = Math.min(closest, d);
      const off = d < 7 ? Math.abs(wrap(Math.atan2(n.pos.x - s.pos.x, n.pos.y - s.pos.y) - s.yaw)) : 9;
      if (off < most) {
        most = off;
        mid = n;
      }
      const now = f.state === 'wind' || (f.state === 'strike' && !f.landed);
      if (!now && d > 4.4) continue;
      const q = d - (now ? 20 : 0) - (n === this.who ? 0.7 : 0) - (n === this.mine ? 2.5 : 0);
      if (q >= score) continue;
      score = q;
      best = n;
      blow = now;
    }
    this.near = closest < 3.2;
    if (best !== this.who) this.turning = false;
    this.who = best;
    // the stick to one side: round whoever stands before them, or that way
    const side = Math.max(0, Math.abs(s.stick.x) - SIDE) / (1 - SIDE);
    this.over = side > 0.55 ? this.over + dt : 0;
    const far = best ? best.pos.distanceTo(s.pos) : Infinity;
    const round = best !== null && far < ROUND && this.over < (far > 2.2 ? LEAVE : LEAVE_CLOSE) && Math.abs(wrap(Math.atan2(best.pos.x - s.pos.x, best.pos.y - s.pos.y) - s.yaw)) < 1.15;
    this.steer = this.idle < 0.28 || round || s.shelf || s.stick.y < -0.6 ? 0 : side;
    if (finger || this.steer > 0) {
      this.own = 0;
      this.mine = mid;
      this.turning = false;
    } else this.own += dt;
    if (this.idle < 0.28) return 0;
    if (this.steer > 0) return -Math.sign(s.stick.x) * Math.pow(this.steer, 1.3) * TURN * dt;
    let x = best ? best.pos.x - s.pos.x : 0;
    let z = best ? best.pos.y - s.pos.y : 0;
    if (!blow) {
      // something in the air can be sent back, if they see it
      for (const o of s.shots) {
        const ox = o.pos.x - s.pos.x;
        const oz = o.pos.z - s.pos.y;
        if (o.back || o.o.solid || Math.hypot(ox, oz) > 7 || ox * o.vel.x + oz * o.vel.z > 0) continue;
        x = ox;
        z = oz;
        blow = true;
        break;
      }
    }
    if (best || blow) {
      const a = wrap(Math.atan2(x, z) - s.yaw);
      const off = Math.abs(a);
      // on the way out of there
      if (s.stick.y > 0.55 && off > BEHIND) return 0;
      if (blow) return off > 0.3 ? this.ease(a, 9, 11, dt) : 0;
      // they have just turned to something else, and this one is not on top of them
      if (best !== this.mine && this.own < OWN && far > 1.9) return 0;
      if (off > 0.46) this.turning = true;
      else if (off < 0.2) this.turning = false;
      return this.turning ? this.ease(a, 3.4, 3.2, dt) : 0;
    }
    if (s.look) return 0;
    // straight on: along the way, wherever that bends
    if (s.way && s.stick.y > 0.5) {
      const a = wrap(Math.atan2(s.way.x - s.pos.x, s.way.y - s.pos.y) - s.yaw);
      const off = Math.abs(a);
      // (if they have turned off it themselves they want to go there: gently, and not before long)
      const lost = off > 0.6;
      if (off > 0.06 && this.own > (lost ? OFF_WAY : 0.7)) return this.ease(a, lost && this.own < 9 ? 1.4 : 2.6, lost && this.own < 9 ? 1.2 : 2.3, dt);
    }
    return 0;
  }

  /** A share of the way there, at most `max` rad/s. */
  private ease(a: number, k: number, max: number, dt: number): number {
    const step = a * (1 - Math.exp(-dt * k));
    return Math.max(-max * dt, Math.min(max * dt, step));
  }

  /**
   * 공격 with somebody after the player beside or behind them: who it is meant for. Null = whoever is in front.
   * `front` is the one the kick would go to as it is.
   */
  aim(s: Stance, front: Npc | null): Npc | Shot | null {
    let best: Npc | null = null;
    let score = Infinity;
    for (const n of s.npcs) {
      if (!after(n, s.room)) continue;
      const f = n.f!;
      const d = n.pos.distanceTo(s.pos);
      const now = f.state === 'wind' || (f.state === 'strike' && !f.landed);
      if (d > (now ? 2.5 : 1.95)) continue;
      const q = d - (now ? 5 : 0) - (n === front ? 0.6 : 0);
      if (q >= score) continue;
      score = q;
      best = n;
    }
    if (best) return best;
    for (const o of s.shots) if (!o.back && !o.o.solid && Math.hypot(o.pos.x - s.pos.x, o.pos.z - s.pos.y) < 3.1) return o;
    return null;
  }

  /** Nobody in reach of a kick: the nearest one the player can throw themselves at. */
  leap(s: Stance, near: number, far: number): Npc | null {
    let best: Npc | null = null;
    let score = Infinity;
    for (const n of s.npcs) {
      if (!after(n, s.room)) continue;
      const f = n.f!;
      const d = n.pos.distanceTo(s.pos);
      if (d < near || d > far) continue;
      // a guard that is up is as good as a wall
      if ((f.guard || f.style === 'boss') && f.state !== 'recover' && f.state !== 'stagger') continue;
      const off = Math.abs(wrap(Math.atan2(n.pos.x - s.pos.x, n.pos.y - s.pos.y) - s.yaw));
      if (off > 1.2) continue;
      const q = d + off * 1.5;
      if (q >= score) continue;
      score = q;
      best = n;
    }
    return best;
  }
}
