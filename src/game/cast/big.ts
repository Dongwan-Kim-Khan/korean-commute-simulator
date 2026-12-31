import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Npc } from '../../entities/Npc';
import type { OwnPose, Poser } from '../../entities/Person';
import { makeProp, type PropKind } from '../../entities/Props';
import { inRoom } from '../../world/Rooms';
import type { Act, Key } from '../Cine';
import { holdOn, type DuelOpts, type Stage } from '../duel';
import type { Ask, Move, ShotOpts } from '../Fight';
import type { GameApi } from '../zone';
import { clamp01, ease, foot, hand, loud, pan, rings, spot, TAU } from './kit';

/**
 * What the ones with a car to themselves are made of. Every one of them has a file of their own with what only they do;
 * the ways of coming at somebody that they share (down the whole car, up and down on the player, round and round, waves
 * along the floor, a handful of things, something from above) are in here.
 */

/** 1, 2, 3: a third of their strength gone, two thirds gone. */
export const part = (n: Npc): 1 | 2 | 3 => {
  const q = n.f ? n.f.hp / n.f.max : 1;
  return q > 0.68 ? 1 : q > 0.35 ? 2 : 3;
};
export const pick = <T,>(game: GameApi, a: readonly T[]): T => a[Math.floor(game.rng() * a.length)];

// ---------------------------------------------------------------- how they stand

/** u: how far the wind-up is (1 from the blow on), s: how far the blow is, 0..1. */
export type Pose = (p: Poser, t: number, u: number, s: number) => void;
/** Between moves `idle` (u = how steady they are after a blow), during one the pose with its name. */
export function poses(n: Npc, idle: Pose, moves: Record<string, Pose>, off?: Pose): void {
  n.person.own = (p, t, u, s) => {
    const f = n.f;
    if (!f || f.state === 'ko') return;
    const act = f.state === 'wind' || f.state === 'strike';
    const m = act ? moves[f.mv?.id ?? ''] : f.state === 'recover' || f.state === 'stagger' ? off : undefined;
    if (m) m(p, t, f.state === 'wind' ? ease(clamp01(u)) : 1, f.state === 'strike' ? s : 0);
    else idle(p, t, clamp01(1 - n.person.flinch), 0);
  };
}
/** Is this one of their moves, and are they in the middle of it? */
export const at = (n: Npc, id: string, state?: 'wind' | 'strike'): boolean => {
  const f = n.f;
  return !!f && f.mv?.id === id && (state ? f.state === state : f.state === 'wind' || f.state === 'strike');
};

/** Something they carry goes where it should, softly. */
export function drift(o: THREE.Object3D, dt: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, rate = 16): void {
  const e = 1 - Math.exp(-dt * rate);
  o.position.x += (x - o.position.x) * e;
  o.position.y += (y - o.position.y) * e;
  o.position.z += (z - o.position.z) * e;
  o.rotation.x += (rx - o.rotation.x) * e;
  o.rotation.y += (ry - o.rotation.y) * e;
  o.rotation.z += (rz - o.rotation.z) * e;
}

// ---------------------------------------------------------------- between moves

/** To and fro with some room between them; steps round the player when there is any. */
export function prowl(n: Npc, game: GameApi, dt: number, d: number, near: number, far: number, v = 2.4): void {
  const f = n.f!;
  const { fight } = game;
  fight.aimAt(n, dt, 7);
  const want = d < near ? -1 : d > far ? 1 : Math.sin(game.time * 1.1 + n.data.no) > 0 ? 0.3 : -0.3;
  const s = v * want * f.speedK * fight.speedK;
  const mid = (n.room.minZ + n.room.maxZ) / 2;
  const slim = Math.abs(n.room.maxZ - n.room.minZ) < 4;
  const x = n.pos.x + f.dx * s * dt;
  const z = n.pos.y + f.dz * s * dt + (slim ? (mid + Math.sin(game.time * 0.9 + n.data.no) * 0.35 - n.pos.y) * dt * 1.4 : Math.cos(game.time * 0.7) * f.dx * dt);
  const ok = inRoom(n.room, x + f.dx * Math.sign(s) * 0.6, z, 0.1);
  if (ok) n.pos.set(x, z);
  const p = n.person;
  p.walkAmount += ((ok ? Math.min(1, Math.abs(s) / 2) : 0) - p.walkAmount) * (1 - Math.exp(-dt * 9));
  p.run = 0;
  p.walkPhase += dt * s * 3.6;
}
/** What next: [move, how much they feel like it, from, to (m)]. True = they have begun. */
export function choose(n: Npc, game: GameApi, d: number, list: readonly (readonly [id: string, want: number, near: number, far: number])[]): boolean {
  const f = n.f!;
  if (f.cool > 0 || game.body.safe) return false;
  const last = n.data.last;
  let sum = 0;
  // never the same one three times
  const open = list.map(([id, w, a, b], i) => {
    const k = d >= a && d <= b ? w * (last === i ? (n.data.twice ? 0 : 0.35) : 1) : 0;
    sum += k;
    return [id, k, i] as const;
  });
  if (sum <= 0) return false;
  let r = game.rng() * sum;
  for (const [id, k, i] of open) {
    r -= k;
    if (r > 0 || k === 0) continue;
    n.data.twice = last === i ? 1 : 0;
    n.data.last = i;
    return game.fight.go(n, id);
  }
  return false;
}

// ---------------------------------------------------------------- moves

interface Common {
  id: string;
  wind?: number;
  recover?: number;
  cool?: [number, number];
  want?(n: Npc, d: number): number;
  start?(): void;
  end?(): void;
  next?(): string | null;
}
const base = (o: Common, wind: number, strike: number, recover: number, near: number, far: number): Pick<Move, 'id' | 'wind' | 'strike' | 'recover' | 'cool' | 'near' | 'far' | 'want' | 'start' | 'end' | 'next'> => ({
  id: o.id, wind: o.wind ?? wind, strike, recover: o.recover ?? recover, cool: o.cool ?? [0.8, 1.6], near, far, want: o.want, start: o.start && (() => o.start!()), end: o.end && (() => o.end!()), next: o.next && (() => o.next!()),
});

/** The whole length of the car, and then there is a wall. */
export function dash(n: Npc, game: GameApi, o: Common & {
  v: number; dmg: number; word: string; w?: number; reach?: number; ask?: Ask; push?: number; high?: number; under?: boolean; strike?: number; r?: number;
  step?(q: number, dt: number, first: boolean): void; wall: readonly string[]; stun?: number; crash?(): void;
}): Move {
  return {
    ...base(o, 1.0, o.strike ?? 2.1, 0.6, 0, 14), ask: o.ask ?? 'side', area: { shape: 'lane', r: o.r ?? 12, w: o.w ?? 0.55 },
    act: (_, q, dt, first) => {
      const { fight } = game;
      o.step?.(q, dt, first);
      const go = fight.dashOn(n, o.v * Math.min(1, 0.4 + q * 5), dt);
      fight.bowl(n, 0.9, 3);
      if (fight.tryHit(n, o.reach ?? 0.95, o.dmg, o.push ?? 9, { high: o.high ?? 0.9, under: o.under ?? true, round: true })) game.fx.pop(o.word, game.headPos(null), 'hit', 1.1);
      if (go) return undefined;
      game.audio.wallThud(1.2);
      game.feel.addTrauma(0.32);
      game.fx.burst(spot(n, 0, 0.8, 0.5), 1, 0.05);
      game.fx.pop('쾅', game.headPos(n), 'hit', 1.2);
      o.crash?.();
      fight.stun(n, o.stun ?? 2.3);
      n.f!.push.set(-n.f!.dx * 2, -n.f!.dz * 2);
      game.say(n, pick(game, o.wall), 1.4, 'loud');
      return true;
    },
  };
}

/** Up, and down on the place where the player stood. `n.data.air` is how high they are just now. */
export function leap(n: Npc, game: GameApi, o: Common & { dmg: number; r?: number; high?: number; strike?: number; wave?: string; far?: number; land?(): void; step?(q: number, dt: number): void; word?: string }): Move {
  return {
    ...base(o, 0.85, o.strike ?? 0.62, 1.2, 0, o.far ?? 7), ask: 'side', area: { shape: 'round', r: o.r ?? 1.1, there: true },
    ready: (_, q) => {
      n.person.raise = -0.12 * Math.sin(clamp01(q) * Math.PI);
    },
    act: (_, q, dt, first) => {
      const s = n.f!.spot;
      if (!s) return true;
      if (first) {
        n.person.raise = 0;
        n.data.fx = n.pos.x;
        n.data.fz = n.pos.y;
        game.audio.jump();
        game.audio.throwWhoosh(0.8);
      }
      const e = clamp01(q * 1.12);
      n.pos.set(n.data.fx + (s.x - n.data.fx) * e, n.data.fz + (s.z - n.data.fz) * e);
      const roof = (n.room.ceil ?? 9) - n.room.floorAt(n.pos.x, n.pos.y) - 1.95 * (n.person.look.height ?? 1);
      n.lift = Math.sin(e * Math.PI) * Math.min(o.high ?? 0.9, Math.max(0.12, roof));
      o.step?.(e, dt);
      if (e < 1) return undefined;
      n.lift = 0;
      if (game.fight.tryHit(n, (o.r ?? 1.1) + 0.15, o.dmg, 7, { round: true }) && o.word) game.fx.pop(o.word, game.headPos(null), 'hit', 1.15);
      if (o.wave) game.fight.shock(n, 4.6, 5.2, o.dmg * 0.5 * n.f!.dmgK * game.fight.dmgK, o.wave);
      game.audio.wallThud(1);
      game.feel.addTrauma(0.3);
      game.fx.landDust(spot(n, 0, 0.05, 0), 14, 3);
      o.land?.();
      return true;
    },
    end: () => {
      n.lift = 0;
      n.person.raise = 0;
      o.end?.();
    },
  };
}

/** Round and round, near the floor: over it. */
export function whirl(n: Npc, game: GameApi, o: Common & { dmg: number; r: number; turns?: number; strike?: number; ask?: Ask; high?: number; word?: string; spin?: boolean; step?(q: number, dt: number): void }): Move {
  const strike = o.strike ?? 0.55;
  return {
    ...base(o, 0.75, strike, 0.9, 0, o.r + 0.4), ask: o.ask ?? 'jump', area: { shape: 'round', r: o.r },
    act: (_, q, dt, first) => {
      if (first) game.audio.throwWhoosh(1.1);
      if (o.spin !== false) n.yaw += ((TAU * (o.turns ?? 1)) / strike) * dt;
      if (game.rng() < 0.7) game.fx.landDust(spot(n, 0, 0.05 - n.lift, -0.6), 2, 2);
      o.step?.(q, dt);
      if (q > 0.12 && game.fight.tryHit(n, o.r, o.dmg, 6, { round: true, high: o.high ?? 0.24, under: true }) && o.word) game.fx.pop(o.word, game.headPos(null), 'hit', 1.1);
    },
  };
}

/** One in front of them, with a step: this can be answered. */
export function blow(n: Npc, game: GameApi, o: Common & { dmg: number; reach?: number; step?: number; word: string; strike?: number; answer?: number; fan?: number; far?: number; hit?(): void; swing?(): void; push?: number }): Move {
  const reach = o.reach ?? 2.2;
  return {
    ...base(o, 0.7, o.strike ?? 0.26, 1.0, 0, o.far ?? reach), answer: o.answer ?? reach + 0.4, area: { shape: 'fan', r: reach + 0.1, w: o.fan ?? 0.7 },
    act: (_, q, dt, first) => {
      if (first) {
        game.audio.throwWhoosh(1);
        o.swing?.();
      }
      game.fight.dashOn(n, o.step ?? 2.4, dt);
      if (q <= 0.3 || !game.fight.tryHit(n, reach, o.dmg, o.push ?? 7)) return;
      game.fx.pop(o.word, game.headPos(null), 'hit', 1.15);
      o.hit?.();
    },
  };
}

/** Waves along the floor, one after the other. */
export function waves(n: Npc, game: GameApi, o: Common & { dmg: number; count(): number; colors: readonly string[]; every?: number; speed?: number; reach?: number; each?(i: number): void; far?: number }): Move {
  const every = o.every ?? 0.8;
  return {
    ...base(o, 0.9, every * 4, 1.0, 0, o.far ?? 8), ask: 'jump',
    due: (_, t) => rings(n, game, t, 0, every, o.count(), o.speed ?? 5.2),
    act: () => {
      const f = n.f!;
      const c = o.count();
      const i = Math.floor(f.t / every);
      if (i >= f.shots - 1 && f.shots <= c) {
        f.shots += 1;
        game.fight.shock(n, o.reach ?? 10, o.speed ?? 5.2, o.dmg * f.dmgK * game.fight.dmgK, o.colors[i % o.colors.length]);
        game.feel.addTrauma(0.15);
        o.each?.(i);
      }
      return f.t > every * (c - 0.4);
    },
  };
}

/** Something that goes round and is at the player at 0.5, 1.5, 2.5 … s, `c` times (Move.due). */
export function rounds(n: Npc, game: GameApi, t: number, c: number): { ask: Ask; left: number } | null {
  const k = Math.max(0, Math.ceil(t - 0.5));
  return k < c && game.fight.dist(n) < 2.4 ? { ask: 'jump', left: k + 0.5 - t } : null;
}

/** Things through the air at the player: they can be sent back. */
export function volley(n: Npc, game: GameApi, o: Common & { count(): number; every?: number; shot(i: number): ShotOpts; each?(i: number): void; near?: number; far?: number; ask?: Ask }): Move {
  const every = o.every ?? 0.42;
  return {
    ...base(o, 0.7, every * 8, 0.9, o.near ?? 2.2, o.far ?? 10), ask: o.ask ?? 'back', area: null,
    act: (_, __, dt) => {
      const f = n.f!;
      const c = o.count();
      game.fight.aimAt(n, dt, 9);
      const i = Math.floor(f.t / every);
      if (i >= f.shots - 1 && f.shots <= c) {
        f.shots += 1;
        game.audio.throwWhoosh(0.8);
        o.each?.(i);
        game.fight.fire(n, o.shot(i));
      }
      return f.t > every * (c - 0.3);
    },
  };
}

/** Marks on the floor under the player's feet, one after the other, and something comes down on each. */
export function rain(n: Npc, game: GameApi, o: Common & { count(): number; every?: number; sec?: number; r?: number; dmg: number; lead?: number; near?: number; far?: number; fall?(x: number, z: number, i: number): ((q: number) => void) | void; land(x: number, z: number, i: number, hit: boolean): void; each?(i: number): void }): Move {
  const every = o.every ?? 0.55;
  const sec = o.sec ?? 0.95;
  return {
    ...base(o, 0.7, every * 9, 1.1, o.near ?? 0, o.far ?? 11), ask: 'side', area: null, still: false,
    // (each mark on the floor speaks for itself)
    due: () => null,
    act: (_, __, dt) => {
      const f = n.f!;
      const c = o.count();
      game.fight.aimAt(n, dt, 6);
      const i = Math.floor(f.t / every);
      if (i >= f.shots - 1 && f.shots <= c) {
        f.shots += 1;
        const { pos, vel } = game.player;
        // under the feet, then where they are going
        const k = i % 2 ? o.lead ?? 0.35 : 0;
        const r = game.player.room;
        const x = THREE.MathUtils.clamp(pos.x + vel.x * k, r.minX + 0.3, r.maxX - 0.3);
        const z = THREE.MathUtils.clamp(pos.y + vel.y * k, r.minZ + 0.3, r.maxZ - 0.3);
        const come = o.fall?.(x, z, i) ?? undefined;
        o.each?.(i);
        game.fight.mark(n, { x, z, r: o.r ?? 0.95, sec, dmg: o.dmg, come, land: (hit) => o.land(x, z, i, hit) });
      }
      return f.t > every * (c - 0.5);
    },
  };
}

// ---------------------------------------------------------------- what goes about by itself

const going = new WeakMap<Npc, ((dt: number) => boolean)[]>();
/** Goes on every frame whatever they are doing, until it says that it is over (true). Their `tick` has to call `runs`. */
export function goes(n: Npc, f: (dt: number) => boolean): void {
  const l = going.get(n) ?? [];
  l.push(f);
  going.set(n, l);
}
export function runs(n: Npc, dt: number): void {
  const l = going.get(n);
  if (l && l.length > 0) going.set(n, l.filter((f) => !f(dt)));
}

/** Whatever of theirs is still about: it is over. */
export function settle(n: Npc): void {
  runs(n, 99);
  for (const o of about.get(n) ?? []) o.removeFromParent();
  about.delete(n);
}

/**
 * Things that run toward the player and past: a row across the way (over it), or one on the player's side of the aisle
 * (out of the way). In a car they go along it, in a wider place straight at the player.
 */
export function roll(n: Npc, game: GameApi, o: Common & {
  ask?: Ask; dmg: number; rows(): number; every?: number; speed?: number; things?: number; w?: number; aim?: boolean; high?: number; word: string; push?: number; far?: number;
  make(i: number, k: number): THREE.Object3D; move?(m: THREE.Object3D, t: number, dt: number, i: number): void; each?(k: number): void;
}): Move {
  const every = o.every ?? 0.95;
  const speed = o.speed ?? 5.6;
  const c0 = o.things ?? 5;
  const w = o.w ?? 1.05;
  const slim = Math.abs(n.room.maxZ - n.room.minZ) < 4;
  return {
    ...base(o, 0.95, every * 5, 0.9, 1, o.far ?? 11), ask: o.ask ?? 'jump', area: { shape: 'lane', r: 13, w }, still: true,
    // (those that are on their way speak for themselves: Fight.rows)
    due: (_, t) => rings(n, game, t, 0, every, o.rows(), speed, 1, o.ask),
    start: () => {
      const f = n.f!;
      if (slim) {
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        const mid = (n.room.minZ + n.room.maxZ) / 2;
        n.data.rz = o.aim ? THREE.MathUtils.clamp(game.player.pos.y, mid - 0.62, mid + 0.62) : mid;
      } else game.fight.aimAt(n);
      o.start?.();
    },
    // what is drawn on the floor starts where they stand
    ready: (_, __, dt) => {
      if (slim) n.pos.y += (n.data.rz - n.pos.y) * (1 - Math.exp(-dt * 15));
    },
    act: () => {
      const f = n.f!;
      const c = o.rows();
      const k = Math.floor(f.t / every);
      if (k >= f.shots - 1 && f.shots <= c) {
        const nr = f.shots - 1;
        f.shots += 1;
        o.each?.(nr);
        const { dx, dz } = f;
        const { room } = n;
        const [ox, oz] = [n.pos.x + dx * 0.7, (slim ? n.data.rz : n.pos.y) + dz * 0.7];
        const list = Array.from({ length: c0 }, (_, i) => {
          const m = o.make(i, nr);
          const off = c0 > 1 ? (i / (c0 - 1) - 0.5) * 2 * (w - 0.2) : 0;
          stand(n, game, m, ox - dz * off, room.floorAt(ox, oz), oz + dx * off, 9);
          m.rotation.y = Math.atan2(dx, dz);
          m.userData.off = off;
          return m;
        });
        let met = false;
        let t = 0;
        let s = 0;
        const dmg = o.dmg * f.dmgK * game.fight.dmgK;
        const row = {
          n, ask: o.ask ?? 'jump',
          left: (): number | null => {
            const { pos } = game.player;
            const [ex, ez] = [pos.x - ox, pos.y - oz];
            const e = ex * dx + ez * dz - s;
            return met || e < -0.3 || Math.abs(ez * dx - ex * dz) > w + 0.15 ? null : Math.max(0, e - 0.3) / speed;
          },
        };
        game.fight.rows.add(row);
        goes(n, (dt) => {
          t += dt;
          s += speed * dt;
          const [x, z] = [ox + dx * s, oz + dz * s];
          const over = !inRoom(room, x, z, slim ? 0 : -0.2) || t > 6 || (!slim && s > 15);
          if (over) game.fight.rows.delete(row);
          list.forEach((m, i) => {
            if (over) {
              game.fx.puff(m.position, 3);
              m.removeFromParent();
              return;
            }
            const off = m.userData.off as number;
            m.position.x = x - dz * off;
            m.position.z = z + dx * off;
            if (!slim) m.position.y = room.floorAt(m.position.x, m.position.z);
            o.move?.(m, t, dt, i);
          });
          const { player, body } = game;
          const [ex, ez] = [player.pos.x - ox, player.pos.y - oz];
          const e = ex * dx + ez * dz - s;
          if (!met && e < 0.32 && e > -0.3) {
            if (Math.abs(ez * dx - ex * dz) < w + 0.05 && body.y - room.floorAt(player.pos.x, player.pos.y) < (o.high ?? 0.26) && body.move !== 'hang') {
              met = true;
              if (game.hurt(dmg, dx, dz, o.push ?? 4, n)) game.fx.pop(o.word, game.headPos(null), 'hit', 1.1);
            }
          }
          return over;
        });
      }
      return f.t > every * (c - 0.4);
    },
  };
}

const PM = new THREE.Matrix4();
const PQ = new THREE.Quaternion();
/** Somebody or something with a place of its own in the world that is gone when they are. Put `pos`, `rot` and `size` where it is wanted. */
export interface Pal {
  readonly obj: THREE.Object3D;
  readonly pos: THREE.Vector3;
  readonly rot: THREE.Euler;
  readonly size: THREE.Vector3;
}
export function pal(n: Npc, obj: THREE.Object3D): Pal {
  const p: Pal = { obj, pos: new THREE.Vector3(n.pos.x, 0, n.pos.y), rot: new THREE.Euler(0, n.yaw, 0, 'YXZ'), size: new THREE.Vector3(1, 1, 1) };
  n.person.root.add(obj);
  obj.traverse((m) => {
    m.frustumCulled = false;
    if (!(m instanceof THREE.Mesh)) return;
    m.onBeforeRender = () => {
      if (obj.parent !== n.person.root) return;
      m.matrixWorld.compose(p.pos, PQ.setFromEuler(p.rot), p.size);
      // parts of a bigger thing keep their place in it
      PM.identity();
      for (let o: THREE.Object3D | null = m; o && o !== obj; o = o.parent) PM.premultiply(o.matrix);
      m.matrixWorld.multiply(PM);
    };
  });
  return p;
}

// ---------------------------------------------------------------- pictures

/** A point beside them, wherever they are going (x their left, y up, z ahead; metres). */
export const loc = (n: Npc, x: number, y: number, z: number) => (): THREE.Vector3 => spot(n, x, y - n.lift, z);

export interface Show {
  /** The pictures before the name. */
  pics(s: Stage): Act;
  /** The one the name stands in. */
  hero(s: Stage): [Key, Key];
  duel: DuelOpts;
  /** What the others in the car have to say about it afterwards. */
  praise: string[];
  /** Every press of the struggle leaves something in the air. */
  tug?(n: Npc, game: GameApi, q: number): void;
}
type P3 = readonly [number, number, number];
/** From `a` to `b` round them: [where the camera is, what it looks at, how wide], in their own coordinates. */
export const see = (s: Stage, sec: number, a: readonly [P3, P3, number], b: readonly [P3, P3, number], each?: (q: number, dt: number) => void, roll: readonly [number, number] = [0.05, 0.01]): Act =>
  s.cine.shot(sec, { p: loc(s.n, ...a[0]), l: loc(s.n, ...a[1]), fov: a[2], roll: roll[0] }, { p: loc(s.n, ...b[0]), l: loc(s.n, ...b[1]), fov: b[2], roll: roll[1] }, each);
/** They come walking, from `from` metres further back, while something is shown. */
export function comes(s: Stage, from: number, to = 0): (q: number) => void {
  const { n } = s;
  const { x, y } = n.pos;
  return (q) => {
    const m = from + (to - from) * q;
    n.pos.set(x + s.d.x * m, y + s.d.y * m);
    n.person.walkAmount = q < 1 && from !== to ? 0.7 : 0;
  };
}
/** From below, the whole of them, for the name. */
export const tall = (s: Stage, o: { h?: number; look?: number; side?: 1 | -1; fov?: number } = {}): [Key, Key] => {
  const off = (s.n.pos.x - s.c.x) * s.e.x + (s.n.pos.y - s.c.y) * s.e.y;
  const k = Math.abs(off) > 0.3 ? -Math.sign(off) : o.side ?? 1;
  const l = o.look ?? 1.08;
  return [{ p: s.near(1.95, 0.78 * k, o.h ?? 0.42), l: s.near(0.1, -0.1 * k, l), fov: (o.fov ?? 51) + 7, roll: -0.06 * k }, { p: s.near(2.7, 0.54 * k, (o.h ?? 0.42) + 0.06), l: s.near(0.1, -0.05 * k, l - 0.05), fov: o.fov ?? 51 }];
};
/** Both hands on the thing between them: theirs at height y, `wide` apart; the player's a little lower. */
export const shove = (q: () => number, y = 1.0, wide = 0.2, mine = 0.97, own = wide): { him: OwnPose; you: OwnPose } => ({
  you: holdOn(q, mine, own),
  him: (p, t) => {
    const v = q();
    const w = Math.sin(t * 33) * 0.012;
    p.to('chest', 1, 0.3 - (1 - v) * 0.62, 0, 0);
    p.to('head', 1, -0.08, 0, w * 3);
    hand(p, 'L', 1, wide, y + w, 0.4);
    hand(p, 'R', 1, -wide, y - w, 0.4);
    foot(p, 'L', 1, 0.15, 0.07, 0.24);
    foot(p, 'R', 1, -0.15, 0.07, -0.2);
  },
});

// ---------------------------------------------------------------- odds and ends

/** Something falls to the floor where they stand and stays there for a while. */
export function spill(n: Npc, game: GameApi, kinds: readonly PropKind[], scale = 1.4, up = 3.5): void {
  for (const k of kinds) {
    const m = makeProp(k);
    m.scale.setScalar(scale);
    m.position.copy(spot(n, 0, 0.9, 0.3));
    game.scene.add(m);
    game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, up + game.rng() * 2, (game.rng() - 0.5) * 4], spin: [7, 4, 6], stay: 10, rest: 0.05, bounce: 0.35 });
  }
}
const about = new WeakMap<Npc, THREE.Object3D[]>();
/** Something of theirs that is in the room for `sec` seconds at most, whatever becomes of them (and not longer than until the next struggle, unless it is to stay). */
export function stand<T extends THREE.Object3D>(n: Npc, game: GameApi, o: T, x: number, y: number, z: number, sec: number, stay = false): T {
  o.position.set(x, y, z);
  game.scene.add(o);
  game.fight.bits.leave(o, n.room, sec);
  if (!stay) about.set(n, [...(about.get(n) ?? []).filter((m) => m.parent), o]);
  return o;
}
/** +1 or -1: which of their hands is on the side of the aisle. */
export const aisle = (n: Npc): 1 | -1 => (Math.sin(n.yaw) * (n.pos.y - (n.room.minZ + n.room.maxZ) / 2) >= 0 ? 1 : -1);
/** Cloth that hangs: `top` and `end` wide, `long` down from the origin, in so many folds. */
export function cloth(top: number, end: number, long: number, folds = 5, deep = 0.03): THREE.BufferGeometry {
  const [w, h] = [folds * 6, 8];
  const make = (side: 1 | -1): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(1, 1, w, h);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const u = p.getX(i) * 2;
      const v = 0.5 - p.getY(i);
      p.setXYZ(i, (u * (top + (end - top) * v)) / 2, -v * long, Math.cos(u * folds * Math.PI) * deep * (0.25 + v) - 0.09 * v * (1 - u * u) + side * 0.006);
    }
    g.computeVertexNormals();
    if (side < 0) {
      // seen from behind
      const ix = g.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i);
        ix.setX(i, ix.getX(i + 1));
        ix.setX(i + 1, a);
      }
      g.computeVertexNormals();
    }
    return g;
  };
  return mergeGeometries([make(1), make(-1)]);
}
/** A cloud of something round a point. */
export function puffs(game: GameApi, p: THREE.Vector3, c: number, colors: readonly string[], o: { v?: number; up?: number; g?: number; size?: number; life?: number } = {}): void {
  for (let i = 0; i < c; i += 1) {
    const a = game.rng() * TAU;
    const v = (o.v ?? 1.6) * (0.3 + game.rng() * 0.7);
    game.fight.motes.puff(p.x, p.y, p.z, { vx: Math.cos(a) * v, vy: (o.up ?? 1.4) * (0.4 + game.rng() * 0.8), vz: Math.sin(a) * v, g: o.g ?? 4, life: (o.life ?? 0.7) * (0.7 + game.rng() * 0.6), size: (o.size ?? 0.09) * (0.7 + game.rng() * 0.7), color: colors[i % colors.length] });
  }
}
/** A sound of theirs, from where they stand. */
export const sound = (n: Npc, game: GameApi, name: string, make: (s: Parameters<Parameters<GameApi['audio']['synth']>[1]>[0], v: number) => void, far = 20): void => {
  const v = loud(game, n, far);
  game.audio.synth(name, (s) => make(s, v), pan(game, n));
};
