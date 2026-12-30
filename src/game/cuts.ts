import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { OwnPose, Person } from '../entities/Person';
import { defineProp, makeProp } from '../entities/Props';
import { softBox } from '../entities/Toy';
import type { Room } from '../world/Rooms';
import { foot, hand, WARM } from './cast/kit';
import { even, Floor, late, quick, type Act, type Key } from './Cine';
import type { BlowKind } from './Fight';
import { settle, Stage } from './stage';
import type { GameApi } from './zone';

/**
 * The short ones: a second or two in which the camera leaves the player's eyes in the middle of it all. Somebody big has
 * more in him than it looked; the last one of a lot goes over; a blow is answered; the tie goes round the head; and the
 * floor comes up. Whoever is not in the way of anything keeps their place: everything is where it was afterwards.
 */

declare module '../entities/Props' {
  interface PropNames {
    chiefGun: 1;
    pill: 1;
  }
}
/** The 부장님 총 as others see it: the grip at the origin, the barrel along +z. */
defineProp('chiefGun', (k, at) => {
  const dark = '#2a2d36';
  k.add(softBox(0.05, 0.062, 0.27, 0.25, 14), dark, at(0, 0.07, 0.1));
  k.add(softBox(0.044, 0.12, 0.062, 0.35, 12), '#5a3d2c', at(0, 0.0, -0.005, 1, 1, 1, 0.22, 0, 0));
  k.add(new THREE.TorusGeometry(0.023, 0.006, 6, 14), dark, at(0, 0.03, 0.052, 1, 1, 1, 0, Math.PI / 2, 0));
  k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12).rotateX(Math.PI / 2), '#0f1014', at(0, 0.075, 0.24));
  k.add(softBox(0.014, 0.018, 0.026, 0.4, 8), '#e0b050', at(0, 0.108, 0.21));
});
/** 우황청심환, in its gold paper. */
defineProp('pill', (k, at) => {
  k.add(new THREE.SphereGeometry(0.036, 16, 12), '#e8b93c', at(0, 0, 0));
  k.add(new THREE.TorusGeometry(0.036, 0.004, 5, 18), '#fff0b0', at(0, 0, 0, 1, 1, 1, 0.5, 0.3, 0));
});
WARM.push(() => {
  const g = new THREE.Group();
  g.add(makeProp('chiefGun'), makeProp('pill'));
  g.scale.setScalar(0.01);
  return g;
});

const E = new THREE.Euler();
const V = new THREE.Vector3();

// ---------------------------------------------------------------- the player alone

/** The floor round the player, seen along the way they look (or along x, z). */
class Solo extends Floor {
  readonly hero: Person;
  private readonly bag: boolean;
  private readonly was: { x: number; z: number; yaw: number };
  private readonly things: THREE.Object3D[] = [];

  constructor(game: GameApi, x = Math.sin(game.camYaw), z = Math.cos(game.camYaw)) {
    const { pos, room, person } = game.player;
    const l = Math.hypot(x, z) || 1;
    super(game, { room, pos: new THREE.Vector2(pos.x + (x / l) * 0.06, pos.y + (z / l) * 0.06) } as unknown as Npc, game.cine);
    this.hero = person;
    this.bag = !!person.bagMesh?.visible;
    this.was = { x: pos.x, z: pos.y, yaw: game.camYaw };
  }

  you(p: OwnPose | null): void {
    this.cine.me = true;
    if (this.hero.bagMesh) this.hero.bagMesh.visible = false;
    this.pose(p);
    settle(this.hero, this.game);
  }
  /** Exactly in the pose, though the clock hardly moves. */
  now(): void {
    settle(this.hero, this.game);
  }
  /** In one hand as long as the scene lasts. */
  give(o: THREE.Object3D, to: THREE.Object3D): void {
    to.add(o);
    this.things.push(o);
  }
  /** Turned over: the point q of the body (metres at height 1, soles at 0) is at `to`. */
  lay(q: readonly [number, number, number], to: THREE.Vector3, turn: readonly [number, number, number]): void {
    const h = this.hero.look.height ?? 1;
    const c = 0.74 * h;
    V.set(q[0] * h, q[1] * h - c, q[2] * h).applyEuler(E.set(turn[0], turn[1], turn[2]));
    const yaw = this.yawToThem;
    const sn = Math.sin(yaw);
    const cs = Math.cos(yaw);
    this.hero.turn.set(turn[0], turn[1], turn[2]);
    this.cine.put(to.x - (V.x * cs + V.z * sn), to.z - (-V.x * sn + V.z * cs), yaw, to.y - V.y - c - this.y);
  }
  /** Everything as it was, the player where they stood and looking where they looked. */
  close(): void {
    for (const o of this.things) o.removeFromParent();
    this.hero.turn.set(0, 0, 0);
    if (this.hero.bagMesh) this.hero.bagMesh.visible = this.bag;
    this.cine.put(this.was.x, this.was.z, this.was.yaw, 0);
  }
}

/**
 * The floor round the player, turned so that they can be seen from all of these points of it (along, to the side, up): the way they
 * look, or (x, z), if nothing is in the way there. `lies` = and there is room behind them to lie down. Null = no such way (between
 * two cars, in a corner): no film then, except for the one there has to be.
 */
function solo(game: GameApi, from: readonly (readonly [number, number, number])[], o: { x: number; z: number; lies?: boolean } = { x: Math.sin(game.camYaw), z: Math.cos(game.camYaw) }): Solo | null {
  const yaw = Math.atan2(o.x, o.z);
  const all = from.length + (o.lies ? 4 : 0);
  let best: Solo | null = null;
  let most = -1;
  for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
    const s = new Solo(game, Math.sin(yaw + turn), Math.cos(yaw + turn));
    const head = s.at(0, 0, 1.3);
    const hip = s.at(0, 0, 0.85);
    let k = 0;
    for (const p of from) {
      const eye = s.at(p[0], p[1], p[2]);
      if (s.sees(eye, head) && s.sees(eye, hip)) k += 1;
    }
    if (o.lies) for (const a of [-0.5, -1, -1.5, -1.9]) if (s.free(s.c.x + s.d.x * a, s.c.y + s.d.y * a)) k += 1;
    if (k > most) {
      most = k;
      best = s;
    }
    if (k === all) break;
  }
  if (!best || (!o.lies && most < all)) return null;
  const s = best;
  s.open(from.map((p) => s.at(p[0], p[1], p[2])), [s.at(0, 0, 1.3), s.at(0, 0, 0.7)]);
  return s;
}

// ---------------------------------------------------------------- more in them than it looked

/** Hands on the knees. */
const BENT: OwnPose = (p, t) => {
  const w = Math.sin(t * 8) * 0.05;
  p.to('chest', 1, 1.02 + w, 0, 0);
  p.to('head', 1, 0.2 - w, 0, 0);
  hand(p, 'L', 1, 0.17, 0.56, 0.02, [1, 0.2, -0.3]);
  hand(p, 'R', 1, -0.17, 0.56, 0.02, [-1, 0.2, -0.3]);
  foot(p, 'L', 1, 0.17, 0.07, 0.06);
  foot(p, 'R', 1, -0.17, 0.07, -0.02);
};
/** Every muscle there is. */
const ROAR: OwnPose = (p, t) => {
  const w = Math.sin(t * 44) * 0.014;
  p.to('chest', 1, -0.32, 0, w);
  p.to('head', 1, -0.3, 0, w * 3);
  hand(p, 'L', 1, 0.52, 0.86 + w, 0.1, [1, 0.5, -0.6]);
  hand(p, 'R', 1, -0.52, 0.86 - w, 0.1, [-1, 0.5, -0.6]);
  foot(p, 'L', 1, 0.24, 0.07, 0.1);
  foot(p, 'R', 1, -0.24, 0.07, -0.06);
};

const SIDE = new THREE.Vector3();
/** Out of both ears, like a kettle: the face stays free. */
export function steam(n: Npc, game: GameApi, c: number, k = 1): void {
  const { head } = n.person;
  for (let i = 0; i < c; i += 1) for (const m of [1, -1]) {
    const at = head.localToWorld(V.set(m * 0.3, 0.02 + game.rng() * 0.05, -0.02));
    SIDE.set(m, 0.25, 0).transformDirection(head.matrixWorld);
    const v = (0.9 + game.rng() * 0.9) * k;
    game.fight.motes.puff(at.x, at.y, at.z, { vx: SIDE.x * v, vy: 0.35 + SIDE.y * v + game.rng() * 0.3, vz: SIDE.z * v, drag: 1.6, g: -0.8, life: 0.3 + game.rng() * 0.22, size: 0.035 + game.rng() * 0.03 * k, grow: 1.8, color: i % 3 ? '#fff2ea' : '#ff8a5a' });
  }
}

/** The last third: bent over, one look, and then everything. */
export function fury(game: GameApi, n: Npc, after: () => void): void {
  const act = function* (): Act {
    const s = new Stage(game, n);
    const { cine, fight, audio } = game;
    const h = n.person.look.height ?? 1;
    const p = n.person;
    try {
      n.yaw = s.yawToThem + Math.PI;
      n.lift = 0;
      if (s.car) {
        // out from between the benches, with room for the camera before him
        const { minX, maxX } = s.room;
        n.pos.set(s.d.x > 0 ? Math.max(n.pos.x, minX + 2.7) : Math.min(n.pos.x, maxX - 2.7), THREE.MathUtils.clamp(n.pos.y, s.c.y - 0.22, s.c.y + 0.22));
      }
      s.open([s.near(1.75, 1.0, 0.46)(), s.near(1.2, 0.2, 1.2)(), s.near(2.3, 0.62, 0.42)()], [s.near(0, 0, 1.2)(), s.near(0, 0, 0.5)()]);
      cine.rate = 0.55;
      s.him(BENT);
      p.sweatAmount = 1;
      audio.synth('furyIn', (e) => {
        e.tone(46, 1.5, 'sawtooth', 0.16, 92);
        e.sweep(1.2, 120, 900, 1.4, 0.24, 0.1, 0.95);
      });
      // the lamps know before anybody else does
      let blink = 0;
      yield* cine.shot(0.75, { p: s.near(1.75, 1.0, 0.46), l: s.near(0.2, 0, 0.78 * h), fov: 52, roll: 0.07 }, { p: s.near(1.5, 0.85, 0.42), l: s.near(0.2, 0, 0.84 * h), fov: 47, roll: 0.03 }, (q) => {
        blink = Math.sin(q * 57) > 0.35 ? 0.62 : 0.12;
        fight.screen.dim(blink);
      });
      // the eyes
      p.sweatAmount = 0;
      p.browAngry = 1;
      let up = 0;
      s.him((o, t) => {
        o.to('chest', 1, 0.5 - up * 0.34, 0, 0);
        o.to('head', 1, 0.24 - up * 0.34, 0, 0);
        hand(o, 'L', 1, 0.3, 0.66, 0.2);
        hand(o, 'R', 1, -0.3, 0.66, 0.2);
        foot(o, 'L', 1, 0.17, 0.07, 0.06 + Math.sin(t) * 0);
        foot(o, 'R', 1, -0.17, 0.07, -0.02);
      });
      audio.synth('glint', (e) => e.knock([2900, 4300, 6100], 0.13, 0.4));
      yield* cine.shot(0.46, { p: s.near(1.2, 0.2, 1.16 * h), l: s.near(0.2, 0, 1.24 * h), fov: 38, roll: -0.05 }, { p: s.near(1.06, 0.12, 1.3 * h), l: s.near(0.2, 0, 1.37 * h), fov: 31, roll: -0.02 }, (q) => {
        up = quick(q);
        fight.screen.dim(0.4);
        s.now();
      }, late);
      // ---- and out it comes
      cine.rate = 0.7;
      cine.lines = true;
      s.him(ROAR);
      p.mouthOpen = 1;
      p.flash = 0.9;
      const at = new THREE.Vector3(n.pos.x, s.y + 0.08, n.pos.y);
      game.fx.flash(0.55, 200, '#ff3a22');
      game.fx.ring(at.clone().setY(s.y + 0.7 * h), 3, 0.5);
      game.fx.landDust(at, 18, 3.6);
      game.feel.addTrauma(0.95);
      game.fx.pop('발끈', s.near(-0.1, -0.5, 1.62 * h)(), 'gun', 1.7);
      audio.synth('furyOut', (e) => {
        e.tone(58, 1.5, 'sine', 0.6, 30);
        e.noise(0.5, 260, 0.8, 0.8, 'lowpass');
        e.talk(300, 150, 0.95, 0.36, 'a', 'o', 0.02);
        e.talk(226, 118, 0.95, 0.24, 'a', 'o', 0.03);
        e.knock([170, 240, 410], 0.3, 0.3);
      });
      for (const c of game.npcs) if (c.kind === 'none' && c.room === s.room && c.state === 'seated') c.person.worry = 1;
      let puffs = 0;
      yield* cine.shot(0.95, { p: s.near(1.25, 0.4, 0.34), l: s.near(0, 0, 1.12 * h), fov: 68, roll: -0.09 }, { p: s.near(2.3, 0.62, 0.42), l: s.near(0, 0, 0.98 * h), fov: 54, roll: -0.02 }, (q) => {
        if (q * 26 > puffs) {
          puffs += 1;
          steam(n, game, 1, 1.5);
        }
        cine.lines = q < 0.6;
      }, quick);
    } finally {
      p.sweatAmount = 0;
      p.mouthOpen = 0;
      s.close();
    }
  };
  game.cine.play(act(), { skip: 'hush', done: after });
}

// ---------------------------------------------------------------- blows worth seeing from outside

const SHOE: OwnPose = (p) => {
  p.to('chest', 1, -0.42, 0.2, 0);
  p.to('head', 1, 0.16, -0.1, 0);
  foot(p, 'R', 1, -0.05, 0.66, 0.44);
  foot(p, 'L', 1, 0.1, 0.07, -0.1);
  hand(p, 'L', 1, 0.46, 0.95, 0.05);
  hand(p, 'R', 1, -0.46, 1.0, -0.1);
};
const FIST: OwnPose = (p) => {
  p.to('chest', 1, 0.24, 0.55, 0);
  p.to('head', 1, -0.1, -0.45, 0);
  hand(p, 'R', 1, 0.02, 1.16, 0.44);
  hand(p, 'L', 1, 0.3, 0.8, -0.14, [1, 0, -1]);
  foot(p, 'L', 1, 0.14, 0.07, 0.24);
  foot(p, 'R', 1, -0.16, 0.09, -0.26);
};
const SWUNG: OwnPose = (p) => {
  p.to('chest', 1, 0.16, 0.95, 0);
  p.to('head', 1, 0, -0.75, 0);
  hand(p, 'R', 1, 0.24, 1.04, 0.36);
  hand(p, 'L', 1, 0.38, 1.0, 0.2);
  foot(p, 'L', 1, 0.2, 0.07, 0.14);
  foot(p, 'R', 1, -0.2, 0.09, -0.12);
};
const FLYING: OwnPose = (p) => {
  p.to('chest', 1, -0.3, 0.3, 0);
  p.to('head', 1, 0.2, -0.2, 0);
  foot(p, 'R', 1, -0.06, 0.56, 0.42);
  foot(p, 'L', 1, 0.12, 0.36, -0.12, [0.4, 0.2, 1]);
  hand(p, 'L', 1, 0.44, 1.1, 0.12);
  hand(p, 'R', 1, -0.44, 1.05, -0.16);
};
const THREW: OwnPose = (p) => {
  p.to('chest', 1, 0.3, 0.35, 0);
  p.to('head', 1, -0.2, -0.3, 0);
  hand(p, 'R', 1, -0.1, 1.08, 0.45);
  hand(p, 'L', 1, 0.34, 0.76, -0.1);
  foot(p, 'L', 1, 0.13, 0.07, 0.2);
  foot(p, 'R', 1, -0.14, 0.12, -0.28);
};
const DOWN_AXE: OwnPose = (p) => {
  p.to('chest', 1, 0.35, 0, 0);
  foot(p, 'R', 1, -0.06, 0.2, 0.4);
  foot(p, 'L', 1, 0.12, 0.07, -0.14);
  hand(p, 'L', 1, 0.46, 1.06, -0.06);
  hand(p, 'R', 1, -0.46, 1.06, -0.06);
};
const POSE: Record<BlowKind, OwnPose> = {
  front: SHOE, push: SHOE, mule: SHOE, spin: SHOE, knee: SHOE, counter: SHOE, slide: SHOE, both: FLYING, fly: FLYING, vehicle: THREW,
  punch: FIST, hook: FIST, head: FIST, bag: SWUNG, axe: DOWN_AXE, stomp: DOWN_AXE, slam: DOWN_AXE, thrown: THREW, item: THREW, wall: THREW, special: THREW,
};
/** Hit, and on the way back. */
const REELS: OwnPose = (p, t) => {
  p.to('chest', 1, -0.55, 0, Math.sin(t * 9) * 0.1);
  p.to('head', 1, -0.4, 0.2, 0.1);
  hand(p, 'L', 1, 0.5, 1.15, 0.1, [1, 0, 0]);
  hand(p, 'R', 1, -0.5, 1.2, 0.05, [-1, 0, 0]);
  foot(p, 'R', 1, -0.12, 0.2, 0.26);
};

let angle = Math.floor(Math.random() * 4);
/**
 * Somebody goes over (or, `reel`, only back), and the whole of it is seen: another side of it every time. `dur` real
 * seconds; the player stands where they stood when it is over.
 */
export function glory(game: GameApi, n: Npc, kind: BlowKind, o: { dur?: number; reel?: boolean; far?: boolean } = {}, done?: () => void): void {
  const dur = o.dur ?? 0.95;
  const { pos } = game.player;
  const { cine } = game;
  const was = { x: pos.x, z: pos.y, yaw: game.camYaw };
  const s = new Stage(game, n);
  const of = (x: number, z: number): [number, number] => [(x - s.c.x) * s.d.x + (z - s.c.y) * s.d.y, (x - s.c.x) * s.e.x + (z - s.c.y) * s.e.y];
  const [a0, s0] = of(was.x, was.z);
  // (gone through a window: where he was last seen)
  const last = new THREE.Vector3();
  const him = (): THREE.Vector3 => (n.state === 'flying' ? last.copy(n.flyPos) : n.state === 'gone' ? last : last.set(n.pos.x, s.y + 0.95, n.pos.y));
  const [a1, s1] = of(him().x, him().z);
  /** Part of the way from the player to p. */
  const aim = (p: THREE.Vector3, k: number, up: number, most = 99): THREE.Vector3 => {
    const [a, b] = of(p.x, p.z);
    return s.at(a0 + (Math.min(a, a1 + most) - a0) * k, s0 + (b - s0) * k, Math.max(0.35, Math.min(p.y - s.y, most * 2.2) * k + up * (1 - k)));
  };
  const mid = (k: number, up: number, most?: number) => (): THREE.Vector3 => aim(him(), k, up, most);
  /** How the four of them end: how far toward him they look, how high, how wide. */
  const end = [[0.6, 1.1, 52], [o.reel ? 0.55 : 0.44, 1.0, 76], [0.7, 0.4, 74], [0.8, 1.15, 54]] as const;
  /** `m` = -1: the same from the other side. */
  const views = (m: 1 | -1): [Key, Key][] => [
    // he comes at the camera
    [{ p: s.at(a1 + 1.9, 0.55 * m, 0.4), l: mid(0.55, 1.1, 0.6), fov: 60, roll: 0.09 * m }, { p: s.at(a1 + 1.6, 0.42 * m, 0.36), l: mid(end[0][0], end[0][1], 0.6), fov: end[0][2], roll: 0.02 * m }],
    // the two of them from the side
    [{ p: s.at((a0 + a1) / 4, 1.42 * m, 0.78), l: mid(0.5, 1.0), fov: 82, roll: -0.08 * m }, { p: s.at((a0 + a1) / 4 + 0.12, 1.4 * m, 0.86), l: mid(end[1][0], end[1][1]), fov: end[1][2], roll: 0 }],
    // from the lamps
    [{ p: s.at((a0 + a1) / 2 - 0.3, 0.45 * m, 2.25), l: mid(0.5, 0.5), fov: 84, roll: 0.24 * m }, { p: s.at((a0 + a1) / 2, 0.35 * m, 2.25), l: mid(end[2][0], end[2][1]), fov: end[2][2], roll: 0.1 * m }],
    // past the heel
    [{ p: s.at(a0 - 1.3, 0.86 * m, 0.42), l: mid(0.6, 1.15), fov: 64, roll: 0.07 * m }, { p: s.at(a0 - 1.15, 0.8 * m, 0.5), l: mid(end[3][0], end[3][1]), fov: end[3][2], roll: 0.02 * m }],
  ];
  // both of them can be seen from there, now and at the end of it, and not the one through the other's back
  const head = s.at(a1, s1, 1.35);
  const chest = s.at(a1, s1, 0.95);
  const mine = s.at(a0, s0, 1.3);
  const there = o.reel ? s.at(a1 + 0.6, s1, 1.2) : head.clone().setY(s.y + 1.1);
  if (n.state === 'flying') for (let i = 1; i <= 8; i += 1) {
    const x = n.flyPos.x + (n.flyVel.x * dur * 0.2 * i) / 8;
    const z = n.flyPos.z + (n.flyVel.z * dur * 0.2 * i) / 8;
    if (!s.inside(x, z)) break;
    there.set(x, there.y, z);
  }
  const clear = (v: [Key, Key], k: number): boolean => v.every((q, i) => {
    const p = q.p as THREE.Vector3;
    const goal = i ? there : head;
    if (!s.sees2(p, goal) || (!i && !s.sees(p, chest)) || (k > 0 && !s.sees(p, mine))) return false;
    const wx = goal.x - p.x;
    const wz = goal.z - p.z;
    if (!i && Math.hypot(wx, wz) < 1.15 && k !== 2) return false;
    if (i && k > 0) {
      // not out of the frame by then
      const look = aim(there, end[k][0], end[k][1]).sub(p);
      const c = (look.x * wx + look.z * wz) / (Math.hypot(look.x, look.z) * Math.hypot(wx, wz) || 1);
      if (Math.acos(THREE.MathUtils.clamp(c, -1, 1)) > Math.atan(Math.tan((end[k][2] * Math.PI) / 360) * 1.85) - 0.12) return false;
    }
    const t = ((mine.x - p.x) * wx + (mine.z - p.z) * wz) / (wx * wx + wz * wz || 1);
    return t < 0.05 || t > 0.95 || k === 2 || Math.hypot(p.x + wx * t - mine.x, p.z + wz * t - mine.z) > 0.3;
  });
  angle += 1;
  // whoever was hit from across the room is met on the way
  const order = o.reel ? [1 + (angle % 2) * 2, 3 - (angle % 2) * 2] : o.far || a1 - a0 > 2.6 ? [0] : [0, 1, 2, 3].map((k) => (angle + k) % 4);
  let view: [Key, Key] | null = null;
  let front = false;
  for (const k of order) for (const m of [1, -1] as const) if (!view && clear(views(m)[k], k)) {
    view = views(m)[k];
    front = k === 0;
  }
  if (!view) {
    s.close();
    cine.star = null;
    done?.();
    return;
  }
  const [from, to] = view;
  const act = function* (): Act {
    try {
      const air = kind === 'fly' || kind === 'both';
      const place = (q: number): void => cine.put(was.x, was.z, s.yawToThem, air ? 0.34 * (1 - q * q) : 0);
      place(0);
      s.you(POSE[kind]);
      s.hero.browAngry = 1;
      if (o.reel) {
        s.him(REELS);
        n.person.flinch = 0.6;
      }
      cine.star = n;
      s.open([from.p as THREE.Vector3, to.p as THREE.Vector3], front ? [head, chest] : [head, chest, there, mine]);
      cine.lines = true;
      cine.rate = 0.1;
      game.audio.synth('gloryIn', (e) => {
        e.tone(150, 0.8, 'sine', 0.2, 44);
        e.sweep(0.8, 1700, 240, 1.2, 0.16);
      });
      yield* cine.shot(dur, from, to, (q) => {
        place(q);
        cine.rate = q < 0.28 ? 0.1 : 0.1 + (q - 0.28) * 0.45;
        cine.lines = q < 0.4;
        if (o.reel) {
          const at = s.at(a1 + quick(q) * 0.7, 0, 0);
          n.pos.set(at.x, at.z);
        }
      }, even);
    } finally {
      s.close();
      cine.put(was.x, was.z, was.yaw, 0);
    }
  };
  game.cine.play(act(), { done });
}

// ---------------------------------------------------------------- the tie

/** Off with it, round the head, and a face that means it. `whole` = the first time. False = no room for it here. */
export function tie(game: GameApi, whole: boolean, done: () => void): boolean {
  const s = solo(game, [[1.0, 0.4, 0.92], [1.4, -0.55, 1.05], [1.35, 0.16, 1.26]]);
  if (!s) return false;
  const act = function* (): Act {
    const { cine, audio } = game;
    const { hero } = s;
    try {
      cine.rate = 0.25;
      s.me(0);
      let q0 = 0;
      if (whole) {
        hero.tieOnHead(false);
        s.you((p, t) => {
          p.to('chest', 1, 0.12, 0, 0);
          p.to('head', 1, 0.3, -0.15, Math.sin(t * 6) * 0.03);
          hand(p, 'R', 1, -0.03 - q0 * 0.22, 1.0 - q0 * 0.12, 0.27 + q0 * 0.12);
          hand(p, 'L', 1, 0.28, 0.66, 0.08);
          foot(p, 'L', 1, 0.16, 0.07, 0.1);
          foot(p, 'R', 1, -0.16, 0.07, -0.1);
        });
        audio.synth('tieOff', (e) => {
          e.sweep(0.34, 700, 2600, 1.6, 0.3, 0.06, 0.8);
          e.noise(0.06, 3200, 1, 0.25, 'bandpass', 0.36);
        });
        yield* cine.shot(0.46, { p: s.at(1.0, 0.4, 0.92), l: s.at(0, 0, 1.0), fov: 38, roll: -0.07 }, { p: s.at(0.9, 0.3, 0.96), l: s.at(0, 0, 1.02), fov: 33, roll: -0.02 }, (q) => {
          q0 = quick(q);
          s.now();
        });
      }
      hero.tieOnHead(true);
      hero.browAngry = 1;
      let pull = 0;
      s.you((p, t) => {
        const w = Math.sin(t * 40) * 0.006;
        p.to('chest', 1, -0.08, 0, 0);
        p.to('head', 1, 0.12 - pull * 0.2, 0, w * 4);
        hand(p, 'L', 1, 0.13 + pull * 0.2, 1.33 + w, -0.12, [1, 0.5, -0.2]);
        hand(p, 'R', 1, -0.13 - pull * 0.2, 1.33 - w, -0.12, [-1, 0.5, -0.2]);
        foot(p, 'L', 1, 0.2, 0.07, 0.08);
        foot(p, 'R', 1, -0.2, 0.07, -0.08);
      });
      audio.synth('tieKnot', (e) => {
        e.noise(0.09, 2100, 1.4, 0.4, 'bandpass', 0.05);
        e.noise(0.12, 1300, 1.4, 0.5, 'bandpass', whole ? 0.32 : 0.18);
      });
      yield* cine.shot(whole ? 0.55 : 0.32, { p: s.at(1.4, -0.55, 1.05), l: s.at(0, 0, 1.24), fov: 50, roll: 0.08 }, { p: s.at(1.25, -0.35, 1.14), l: s.at(0, 0, 1.32), fov: 42, roll: 0.02 }, (q) => {
        pull = late(q);
        s.now();
      });
      // ---- the knot is tight
      cine.lines = true;
      audio.awaken();
      game.fx.flash(0.5, 180, '#ff5a2a');
      game.feel.addTrauma(0.5);
      s.you((p, t) => {
        const w = Math.sin(t * 44) * 0.01;
        p.to('chest', 1, 0.14, 0, 0);
        p.to('head', 1, 0.1, 0, w);
        hand(p, 'L', 1, 0.36, 0.72, 0.16);
        hand(p, 'R', 1, -0.36, 0.72, 0.16);
        foot(p, 'L', 1, 0.22, 0.07, 0.12);
        foot(p, 'R', 1, -0.22, 0.07, -0.1);
      });
      game.fx.pop('각성', s.at(0, 0.52, 1.5), 'gun', 1.5);
      const { motes } = game.fight;
      for (let i = 0; i < 20; i += 1) {
        const a = (i / 20) * Math.PI * 2;
        const at = s.at(0, 0, 0.2);
        motes.puff(at.x + Math.cos(a) * 0.4, at.y, at.z + Math.sin(a) * 0.4, { vx: Math.cos(a) * 0.5, vy: 1.8 + (i % 3) * 0.7, vz: Math.sin(a) * 0.5, life: 0.7, size: 0.09, grow: 1.7, color: i % 2 ? '#ff7a3a' : '#ffd06a' });
      }
      yield* cine.shot(whole ? 0.48 : 0.36, { p: s.at(1.35, 0.16, 1.26), l: s.at(0, 0, 1.33), fov: 46, roll: -0.05 }, { p: s.at(1.2, 0.06, 1.32), l: s.at(0, 0, 1.36), fov: 36, roll: 0 }, undefined, quick);
    } finally {
      hero.browAngry = 0;
      s.close();
    }
  };
  game.cine.play(act(), { done });
  return true;
}

// ---------------------------------------------------------------- 탕

/** One arm goes up. `fire` is called when it goes off; `whole` = what it did to the others is shown as well. False = no room for it here. */
export function bang(game: GameApi, whole: boolean, fire: (at: THREE.Vector3) => void): boolean {
  let off = false;
  const s = solo(game, [[1.25, 0.5, 0.34], [1.25, -0.5, 0.34], [-0.7, 0.62, 2.2]]);
  if (!s) return false;
  const act = function* (): Act {
    const { cine } = game;
    const { hero } = s;
    const gun = makeProp('chiefGun');
    try {
      cine.rate = 0.3;
      s.me(0);
      let up = 0;
      s.you((p) => {
        p.to('chest', 1, -0.1 - up * 0.08, 0, 0);
        p.to('head', 1, -0.05 - up * 0.2, -0.1, 0);
        hand(p, 'R', 1, -0.3 - up * 0.12, 0.7 + up * 0.57, 0.14 - up * 0.08, [-1, -0.35, 0]);
        hand(p, 'L', 1, 0.27, 0.74, 0.02, [1, 0, -0.5]);
        foot(p, 'L', 1, 0.17, 0.07, 0.08);
        foot(p, 'R', 1, -0.17, 0.07, -0.08);
      });
      // along the arm, straight up
      gun.rotation.set(Math.PI / 2, 0, 0);
      gun.position.set(0, -0.03, 0.02);
      gun.scale.setScalar(1.25);
      s.give(gun, hero.handR);
      hero.browAngry = 1;
      game.audio.synth('cock', (e) => {
        e.knock([1900, 3100], 0.16, 0.04, 0.12);
        e.knock([1300, 2500], 0.2, 0.05, 0.2);
      });
      // from the side the arm is on
      const m = s.d.y * s.e.x - s.d.x * s.e.y > 0 ? -1 : 1;
      const low: Key = { p: s.at(1.25, 0.5 * m, 0.34), l: s.at(-0.02, 0.14 * m, 1.2), fov: 60, roll: 0.1 };
      const lower: Key = { p: s.at(1.15, 0.42 * m, 0.3), l: s.at(-0.02, 0.18 * m, 1.32), fov: 54, roll: 0.05 };
      yield* cine.shot(whole ? 0.36 : 0.26, low, lower, (q) => {
        up = quick(q);
        s.now();
      });
      off = true;
      cine.lines = true;
      fire(hero.handR.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)));
      yield* cine.shot(0.36, lower, { ...lower, fov: 60, roll: 0.02 }, undefined, quick);
      cine.lines = false;
      if (whole) yield* cine.shot(0.5, { p: s.at(-0.7, 0.62, 2.2), l: s.at(1.7, -0.1, 0.7), fov: 78, roll: -0.07 }, { p: s.at(-0.45, 0.5, 2.1), l: s.at(1.9, -0.1, 0.7), fov: 70, roll: -0.02 });
    } finally {
      hero.browAngry = 0;
      s.close();
    }
  };
  game.cine.play(act(), {
    done: () => {
      if (!off) fire(game.headPos(null));
    },
  });
  return true;
}

// ---------------------------------------------------------------- once more

/** Nearly gone; something small and round goes down the throat; and nobody near them stays on their feet. False = no room for it here. */
export function back(game: GameApi, up: () => void): boolean {
  let did = false;
  const s = solo(game, [[1.55, 0.6, 0.95], [1.35, 0.4, 1.05], [1.9, 0.75, 0.4]]);
  if (!s) return false;
  const act = function* (): Act {
    const { cine, audio } = game;
    const { hero } = s;
    try {
      cine.rate = 0.3;
      s.me(0);
      hero.lidOpen = 0.35;
      hero.sweatAmount = 1;
      let bite = 0;
      s.you((p, t) => {
        // on one knee
        p.to('chest', 1, 0.42 - bite * 0.3, 0, Math.sin(t * 5) * 0.04);
        p.to('head', 1, 0.34 - bite * 0.7, 0, 0);
        hand(p, 'R', 1, -0.04, 0.72 + bite * 0.52, 0.3 - bite * 0.08);
        hand(p, 'L', 1, 0.26, 0.5, 0.24);
        foot(p, 'L', 1, 0.12, 0.12, 0.24);
        foot(p, 'R', 1, -0.12, 0.12, -0.3);
      });
      const pill = makeProp('pill');
      pill.position.set(0, -0.075, 0.05);
      s.give(pill, hero.handR);
      audio.synth('gulp', (e) => {
        e.sweep(0.12, 900, 260, 3, 0.4, 0.42);
        e.tone(190, 0.14, 'sine', 0.3, 90, 0.5);
      });
      yield* cine.shot(0.86, { p: s.at(1.55, 0.6, 0.95), l: s.at(0.05, 0, 1.02), fov: 46, roll: 0.08 }, { p: s.at(1.35, 0.4, 1.05), l: s.at(0.05, 0, 1.2), fov: 38, roll: 0.02 }, (q) => {
        bite = quick(Math.min(1, Math.max(0, q - 0.18) * 1.7));
        pill.visible = q < 0.8;
        cine.put(s.c.x, s.c.y, s.yawToThem, -0.12);
        s.now();
      });
      hero.lidOpen = 1;
      hero.sweatAmount = 0;
      hero.browAngry = 1;
      did = true;
      cine.lines = true;
      s.me(0);
      s.you(ROAR);
      up();
      game.fx.ring(s.at(0, 0, 0.9), 3, 0.5);
      game.feel.addTrauma(0.7);
      yield* cine.shot(0.6, { p: s.at(1.3, 0.55, 0.34), l: s.at(0, 0, 1.1), fov: 66, roll: -0.08 }, { p: s.at(1.9, 0.75, 0.4), l: s.at(0, 0, 1.0), fov: 56, roll: -0.02 }, undefined, quick);
    } finally {
      hero.lidOpen = 1;
      hero.sweatAmount = 0;
      s.close();
    }
  };
  game.cine.play(act(), {
    done: () => {
      if (!did) up();
    },
  });
  return true;
}

// ---------------------------------------------------------------- over their heads

/** Up, and on over so many heads; then round, and there at the other end of them stands one, alone. `end` = behind the last of them. */
export function over(game: GameApi, room: Room, end: THREE.Vector3): void {
  const act = function* (): Act {
    const { cine } = game;
    const eye = cine.eyes();
    const from = (eye.p as THREE.Vector3).clone();
    const start = (eye.l as THREE.Vector3).clone();
    const top = Math.min((room.ceil ?? 9) - 0.13, from.y + 0.74);
    // there he is, over all their heads
    const him = game.headPos(null).clone();
    him.y -= 0.42;
    const way = Math.atan2(end.x - from.x, end.z - from.z);
    const turn = game.rng() < 0.5 ? 1 : -1;
    const fov = eye.fov ?? 70;
    cine.rate = 0.35;
    game.audio.synth('overIn', (e) => {
      e.sweep(1.1, 260, 1500, 1.1, 0.3, 0, 0.6);
      e.tone(70, 1.1, 'sine', 0.24, 48);
      e.tone(58, 0.7, 'sine', 0.4, 36, 1.0);
    });
    const p = new THREE.Vector3();
    const l = new THREE.Vector3();
    const ease = (q: number): number => {
      const c = THREE.MathUtils.clamp(q, 0, 1);
      return c * c * (3 - 2 * c);
    };
    yield* cine.wait(1.45, (q) => {
      p.lerpVectors(from, end, ease(q * 1.15));
      p.y = from.y + (top - from.y) * Math.min(1, q * 3.4);
      const a = way + Math.PI * turn * ease((q - 0.4) / 0.48);
      V.set(p.x + Math.sin(a) * 3, p.y - 0.62 - 0.4 * ease((q - 0.6) / 0.4), p.z + Math.cos(a) * 3);
      l.lerpVectors(start, V, Math.min(1, q * 4)).lerp(him, ease((q - 0.78) / 0.22));
      cine.me = q > 0.25;
      cine.frame({ p, l, fov: THREE.MathUtils.lerp(fov + Math.sin(Math.min(1, q * 2) * Math.PI) * 8, 40, ease((q - 0.62) / 0.38)), roll: Math.sin((a - way) * turn) * 0.2 * turn });
    });
    yield* cine.wait(0.5, (q) => cine.frame({ p, l, fov: 40 - quick(q) * 14 }));
  };
  game.cine.play(act(), { skip: 'hush' });
}

// ---------------------------------------------------------------- down

const STRUCK: OwnPose = (p, t) => {
  p.to('chest', 1, -0.6, 0, Math.sin(t * 8) * 0.1);
  p.to('head', 1, -0.4, 0.15, 0);
  hand(p, 'L', 1, 0.5, 1.2, 0.1, [1, 0, 0]);
  hand(p, 'R', 1, -0.5, 1.12, 0.1, [-1, 0, 0]);
  foot(p, 'R', 1, -0.12, 0.22, 0.24);
};
const FLAT: OwnPose = (p, t) => {
  p.to('chest', 1, 0.02 + Math.sin(t * 1.6) * 0.02, 0, 0);
  p.to('head', 1, 0.06, 0.42, 0.05);
  hand(p, 'L', 1, 0.55, 1.18, -0.04, [0.6, -1, 0]);
  hand(p, 'R', 1, -0.5, 0.78, -0.03, [-1, -0.4, 0]);
  foot(p, 'L', 1, 0.2, 0.09, 0.02);
  foot(p, 'R', 1, -0.14, 0.22, 0.12, [-0.5, 0, 1]);
};

/**
 * The player goes over backwards, and the last thing there is to see is the ceiling's view of it. `end` is called once
 * they lie there; the picture stays until the next run takes it away.
 */
export function fall(game: GameApi, by: Npc | null, end: () => void): void {
  const { pos, room } = game.player;
  const near = by && by.room === room && by.state !== 'gone' ? by : null;
  const act = function* (): Act {
    const [x, z] = near ? [near.pos.x - pos.x, near.pos.y - pos.y] : [Math.sin(game.camYaw), Math.cos(game.camYaw)];
    const s = solo(game, [[1.05, 0.9, 0.86], [-2.0, 0.82, 0.3]], { x, z, lies: true })!;
    const { cine, audio } = game;
    const { hero } = s;
    const h = hero.look.height ?? 1;
    game.cine.star = near;
    cine.rate = 0.28;
    cine.lines = true;
    s.me(0);
    s.you(STRUCK);
    hero.mouthOpen = 0.7;
    game.fx.burst(s.at(0.15, 0, 1.1), 1.1, 0.12);
    game.fx.flash(0.4, 140, '#ff4a2a');
    game.feel.addTrauma(0.8);
    audio.hurt(1.2);
    audio.synth('fallIn', (e) => {
      e.tone(92, 1.4, 'sine', 0.4, 28);
      e.sweep(1.2, 1600, 180, 1.1, 0.26);
    });
    // ---- struck
    yield* cine.shot(0.62, { p: s.at(1.05, 0.9, 0.86), l: s.at(0.02, 0, 1.16), fov: 52, roll: -0.12 }, { p: s.at(0.75, 1.0, 0.9), l: s.at(-0.28, 0, 1.12), fov: 43, roll: -0.03 }, (q) => {
      s.me(-quick(q) * 0.3, Math.sin(q * Math.PI) * 0.1);
      cine.lines = q < 0.5;
    });
    // ---- the heels stay, the rest goes
    cine.rate = 0.5;
    const heel = s.at(-0.32, 0, 0.02);
    const head = -0.32 - 1.42 * h;
    const low: Key = { p: s.at(head - 0.35, 0.82, 0.22), l: s.at(-0.7, 0, 0.62), fov: 62, roll: 0.09 };
    yield* cine.shot(0.5, low, { ...low, l: s.at(-1.0, 0, 0.3), fov: 56, roll: 0.03 }, (q) => {
      s.lay([0, 0.02, -0.08], heel, [-(Math.PI / 2) * q * q, 0, 0]);
      s.now();
    }, even);
    // ---- and there they are
    cine.cast = null;
    s.you(FLAT);
    hero.mouthOpen = 0.25;
    hero.lidOpen = 0;
    const lie = (up: number): void => {
      s.lay([0, 0.02, -0.08], V2.copy(heel).setY(heel.y + up), [-Math.PI / 2, 0, 0]);
      s.now();
    };
    lie(0);
    audio.wallThud(1.2);
    audio.synth('fallOn', (e) => {
      e.tone(66, 0.8, 'sine', 0.55, 30);
      e.noise(0.3, 180, 0.8, 0.6, 'lowpass');
    });
    game.fx.landDust(s.at(-0.32 - 0.75 * h, 0, 0.06), 16, 2.6);
    game.feel.addTrauma(0.6);
    yield* cine.wait(0.34, (q) => {
      lie(Math.abs(Math.sin(q * Math.PI)) * 0.06 * (1 - q));
      cine.frame({ ...low, l: s.at(-1.0, 0, 0.26), fov: 56, roll: 0.03 });
    });
    game.fx.starsOn(hero.head, 6);
    if (near && near.standing) {
      // whoever it was has a look
      const at = s.at(-0.16, -0.5, 0);
      const f = s.at(-0.32 - 1.3 * h, 0.05, 0);
      near.pos.set(at.x, at.z);
      near.yaw = Math.atan2(f.x - at.x, f.z - at.z);
      near.person.headDown = 0.6;
      near.person.walkAmount = 0;
    }
    end();
    const mid = -0.32 - 0.8 * h;
    const top = Math.min(2.24, (s.room.ceil ?? s.y + 9) - s.y - 0.14);
    let t = 0;
    while (true) {
      t += cine.dt;
      const q = Math.min(1, t / 9);
      cine.frame({ p: s.at(mid + 0.12, 0.34, top - 0.45 + 0.45 * quick(Math.min(1, t / 2.2))), l: s.at(mid, 0, 0.05), fov: 66, roll: 0.34 - q * 0.42 });
      lie(0);
      yield;
    }
  };
  game.cine.play(act());
}
const V2 = new THREE.Vector3();
