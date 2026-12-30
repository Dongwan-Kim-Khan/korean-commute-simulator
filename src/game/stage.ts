import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { OwnPose, Person } from '../entities/Person';
import { foot, hand } from './cast/kit';
import { Floor } from './Cine';
import type { GameApi } from './zone';

const E = new THREE.Euler();
const V = new THREE.Vector3();

/** What a big moment is played on: the floor between two people, their poses, and what is only there for the picture. */
export class Stage extends Floor {
  readonly hero: Person;
  /** +1 = the camera stands on the player's left. */
  readonly left: 1 | -1;
  private readonly own: OwnPose | null;
  private readonly bag: boolean;
  private readonly things: THREE.Object3D[] = [];

  constructor(game: GameApi, n: Npc, o: { along?: boolean } = {}) {
    super(game, n, game.cine, o);
    this.hero = game.player.person;
    this.own = n.person.own;
    this.bag = !!this.hero.bagMesh?.visible;
    this.left = this.e.x * this.d.y - this.e.y * this.d.x > 0 ? 1 : -1;
    game.cine.star = n;
  }

  /** A pose of theirs for this picture (null = their own again). `over` = on top of their own one. */
  him(p: OwnPose | null, over = false): void {
    const { own } = this;
    this.n.person.own = !p ? own : over ? (a, t, u, s) => { own?.(a, t, u, s); p(a, t, u, s); } : p;
    settle(this.n.person, this.game);
  }
  /** The same for the player, who is in the picture from now on. */
  you(p: OwnPose | null): void {
    this.cine.me = true;
    // both hands are needed
    if (this.hero.bagMesh) this.hero.bagMesh.visible = false;
    this.pose(p);
    settle(this.hero, this.game);
  }
  /** Both of them exactly in their poses, though the clock hardly moves. */
  now(): void {
    settle(this.n.person, this.game);
    settle(this.hero, this.game);
  }
  /** Them, `a` metres along; they look at the player, or (away) the other way. */
  them(a: number, side = 0, away = false): void {
    const p = this.at(a, side, 0);
    this.n.pos.set(p.x, p.z);
    this.n.yaw = this.yawToThem + (away ? 0 : Math.PI);
  }
  /**
   * Somebody turned over in the air: the point `q` of their body (metres at height 1, standing: the soles are [0, 0, 0],
   * hands stretched up [0, 1.44, 0]) is at `to`, the whole body turned by `turn` (pitch: + = forward, yaw, roll).
   */
  pin(who: 'me' | 'him', q: readonly [number, number, number], to: THREE.Vector3, turn: readonly [number, number, number], back = false): void {
    const p = who === 'me' ? this.hero : this.n.person;
    const h = p.look.height ?? 1;
    const c = 0.74 * h;
    V.set(q[0] * h, q[1] * h - c, q[2] * h).applyEuler(E.set(turn[0], turn[1], turn[2]));
    const yaw = this.yawToThem + (who === 'him' ? Math.PI : 0) + (back ? Math.PI : 0);
    const sn = Math.sin(yaw);
    const cs = Math.cos(yaw);
    const x = to.x - (V.x * cs + V.z * sn);
    const z = to.z - (-V.x * sn + V.z * cs);
    const up = to.y - V.y - c - this.y;
    p.turn.set(turn[0], turn[1], turn[2]);
    if (who === 'me') this.cine.put(x, z, yaw, up);
    else {
      this.n.pos.set(x, z);
      this.n.yaw = yaw;
      this.n.lift = up;
    }
  }
  /** On both feet again, wherever they are. */
  upright(): void {
    this.hero.turn.set(0, 0, 0);
    this.n.person.turn.set(0, 0, 0);
    this.n.person.raise = 0;
    this.n.lift = 0;
  }
  /** They have changed sides: from here on 'their way' is the other way. */
  turnRound(): void {
    this.d.multiplyScalar(-1);
  }

  /** Something that is only in the picture as long as the scene is. */
  put<T extends THREE.Object3D>(o: T): T {
    this.game.scene.add(o);
    this.things.push(o);
    return o;
  }
  /** ... and this one stays after all. */
  leave<T extends THREE.Object3D>(o: T): T {
    this.things.splice(this.things.indexOf(o), 1);
    return o;
  }
  /** Everybody else who stands about here makes room. */
  clearAway(r = 1.7): void {
    for (const o of this.game.npcs) {
      if (o === this.n || !o.standing || o.room !== this.room) continue;
      const dx = o.pos.x - this.c.x;
      const dz = o.pos.y - this.c.y;
      const a = dx * this.d.x + dz * this.d.y;
      const s = dx * this.e.x + dz * this.e.y;
      if (Math.hypot(dx, dz) > r) continue;
      const p = this.at((a < 0 ? -1 : 1) * (r + 0.3), s, 0);
      o.pos.set(p.x, p.z);
    }
  }
  /** As it was. */
  close(): void {
    for (const o of this.things.splice(0)) o.removeFromParent();
    this.n.person.own = this.own;
    this.upright();
    if (this.hero.bagMesh) this.hero.bagMesh.visible = this.bag;
  }
  /** Somebody hits something: the picture stops and shakes. */
  bang(at: THREE.Vector3, size = 1, stop = 0.1): void {
    const { game } = this;
    game.hitstop(stop);
    game.feel.addTrauma(0.35 + size * 0.2);
    game.fx.burst(at, size, 0.06);
    game.audio.kickHit(size);
  }
}

/** Straight into the pose, without the way there. */
export function settle(p: Person, game: GameApi): void {
  const { flinch, flash } = p;
  p.animate(1, game.time, 0.9);
  p.flinch = flinch;
  p.flash = flash;
}

/** The player holds on to something with both hands (a stick, a handle, a board) at height y. */
export const holdOn = (q: () => number, y = 1.0, wide = 0.12): OwnPose => (p, t) => {
  const k = q();
  const w = Math.sin(t * 36) * 0.012;
  // pulls: the further along, the further back
  p.to('chest', 1, 0.3 - k * 0.62, -0.1, 0);
  p.to('head', 1, -0.12 + k * 0.3, 0.08, w * 3);
  hand(p, 'L', 1, wide, y + w, 0.43 - k * 0.1, [0.8, -0.8, 0]);
  hand(p, 'R', 1, -wide, y - 0.03 - w, 0.43 - k * 0.1, [-0.8, -0.8, 0]);
  foot(p, 'L', 1, 0.15, 0.07, 0.3 - k * 0.1);
  foot(p, 'R', 1, -0.15, 0.07, -0.24);
};
