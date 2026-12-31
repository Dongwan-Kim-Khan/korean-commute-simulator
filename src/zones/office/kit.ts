import * as THREE from 'three';
import type { MusicTrack } from '../../systems/Audio';
import type { Npc } from '../../entities/Npc';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { hand } from '../../game/cast/kit';
import type { ArmOpts } from '../../game/Fight';
import { spawnFoe } from '../../game/foes';
import type { Drive, GameApi, ShadowPut, Way, Zone } from '../../game/zone';
import type { OfficeWorld } from '../../world/OfficeWorld';
import type { Room } from '../../world/Rooms';
import type { Words } from './words';

/** What the parts of Tuesday need from the zone they belong to. */
export interface Tuesday extends Zone {
  readonly world: OfficeWorld;
  readonly words: Words;
  /** On to the next part. */
  next(game: GameApi, part: PartId): void;
}
export type PartId = 'sneak' | 'chair' | 'lift' | 'lobby';
export type Keys = readonly (readonly [string, string])[];

/** One stretch of the way out. The zone runs one at a time. */
export abstract class Part {
  constructor(protected readonly game: GameApi, protected readonly zone: Tuesday) {}
  /** The player may move from now on. */
  begin(): void {}
  abstract update(dt: number): void;
  /** Every frame, also behind the title and the receipt. */
  animate(_dt: number): void {}
  npc(_n: Npc, _dt: number): void {}
  comply(_n: Npc): void {}
  entered(_from: Room, _to: Room): void {}
  drive(_dt: number, _d: Drive): void {}
  hit(): boolean {
    return false;
  }
  /** Being carried: there is something to kick (see Zone.beside). */
  beside(): boolean {
    return true;
  }
  shadows(_put: ShadowPut): void {}
  /** The music, where a part has some of its own. */
  music(): MusicTrack | null {
    return null;
  }
  abstract objective(): string;
  /** Where to walk when nobody is in the way (for the arrow, and for the bot). */
  goal(): [number, number, number?] | null {
    return null;
  }
  /** The arrow for somebody lost (see Zone.guide). */
  lead(way: Way): number {
    const to = this.goal();
    if (!to) return 0;
    way.at.set(to[0], 1.95, to[1]);
    return 7;
  }
  /** The keys at the bottom while they mean something else. */
  keys(): Keys | null {
    return null;
  }
  /** What the receipt says when it ends here. */
  abstract lost(): [string, string[]];
  debug(): Record<string, unknown> {
    return {};
  }
  /** Questions of the bot that plays the tests. */
  ask(_what: string, _x: number, _z: number): unknown {
    return null;
  }
  dispose(): void {}
}

declare module '../../entities/Props' {
  interface PropNames {
    trophy: 1; pile: 1; cartons: 1; keycap: 1; handset: 1; lanyard: 1; sheet: 1; memo: 1; putter: 1; tray: 1; necktie: 1; golfball: 1;
  }
}
/** First prize, department golf day. Stands on the ground. */
defineProp('trophy', (k, at) => {
  k.add(softBox(0.15, 0.08, 0.15, 0.2, 12), '#2b2320', at(0, 0.04, 0));
  k.add(new THREE.BoxGeometry(0.09, 0.03, 0.004), '#e9c65a', at(0, 0.045, 0.077));
  k.add(new THREE.CylinderGeometry(0.018, 0.034, 0.12, 12), '#e9b93a', at(0, 0.14, 0));
  k.add(new THREE.CylinderGeometry(0.085, 0.03, 0.15, 16), '#f0c545', at(0, 0.27, 0));
  k.add(new THREE.TorusGeometry(0.085, 0.009, 6, 18), '#ffe08a', at(0, 0.345, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.042, 0.01, 6, 14), '#e9b93a', at(s * 0.095, 0.28, 0));
});
/** A hand's breadth of reports, never quite straight. */
defineProp('pile', (k, at) => {
  const c = ['#fbf8ee', '#f3efe2', '#fbf8ee', '#ffe27a', '#fbf8ee', '#e9eef6', '#fbf8ee', '#f3efe2', '#f4b6c0', '#fbf8ee'];
  for (let i = 0; i < 10; i += 1) k.add(new THREE.BoxGeometry(0.3, 0.036, 0.4), c[i], at(Math.sin(i * 2.3) * 0.014, 0.018 + i * 0.037, Math.cos(i * 3.1) * 0.014, 1, 1, 1, 0, Math.sin(i * 1.7) * 0.09, 0));
  k.add(new THREE.BoxGeometry(0.035, 0.06, 0.045), '#23272f', at(0, 0.392, 0.17));
});
/** Three boxes, one on the other: nobody can see over them. */
defineProp('cartons', (k, at) => {
  const box = (y: number, w: number, h: number, d: number, r: number, c: string): void => {
    k.add(softBox(w, h, d, 0.16, 18), c, at(0, y + h / 2, 0, 1, 1, 1, 0, r, 0));
    k.add(new THREE.BoxGeometry(w * 0.98, 0.006, 0.07), '#eadcbc', at(0, y + h * 0.985, 0, 1, 1, 1, 0, r, 0));
    k.add(new THREE.BoxGeometry(w * 0.4, h * 0.34, 0.006), '#fbf8ee', at(Math.sin(r) * d * 0.5, y + h * 0.55, Math.cos(r) * d * 0.5, 1, 1, 1, 0, r, 0));
  };
  box(0, 0.62, 0.36, 0.46, 0, '#c99a62');
  box(0.36, 0.56, 0.34, 0.44, 0.12, '#b8864f');
  box(0.7, 0.5, 0.3, 0.4, -0.1, '#c99a62');
});
defineProp('keycap', (k, at) => {
  k.add(softBox(0.11, 0.07, 0.11, 0.2, 12), '#f4f1e8', at(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.05, 0.004, 0.016), '#e0543f', at(0, 0.036, 0));
});
/** The receiver of a desk telephone. */
defineProp('handset', (k, at) => {
  k.add(softBox(0.05, 0.035, 0.24, 0.4, 14), '#2b2f38', at(0, 0, 0));
  for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.036, 0.042, 0.05, 14), '#2b2f38', at(0, -0.026, s * 0.095));
});
/** Origin = the grip; hangs down 0.92 m. */
defineProp('putter', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.014, 0.012, 0.92, 8), '#c9ced6', at(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.02, 0.018, 0.24, 8), '#2b2f38', at(0, 0.36, 0));
  k.add(softBox(0.05, 0.06, 0.17, 0.4, 12), '#8d949e', at(0, -0.45, 0.05));
});
defineProp('lanyard', (k, at) => {
  k.add(new THREE.BoxGeometry(0.09, 0.13, 0.008), '#ffffff', at(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.05, 0.05, 0.01), '#4a78b4', at(0, 0.02, 0));
});

defineProp('golfball', (k, at) => {
  k.add(new THREE.SphereGeometry(0.043, 16, 12), '#ffffff', at(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.05, 0.012, 0.09), '#d8433f', at(0, 0, 0));
});
/** For six coffees. */
defineProp('tray', (k, at) => {
  k.add(softBox(0.6, 0.035, 0.42, 0.3, 14), '#6d4a33', at(0, 0, 0));
  k.add(softBox(0.53, 0.012, 0.35, 0.3, 12), '#8f6545', at(0, 0.016, 0));
  for (const s of [-1, 1]) k.add(softBox(0.03, 0.045, 0.16, 0.6, 10), '#4e3323', at(s * 0.31, 0.02, 0));
});
/** A tie as a whip: from the hand along +z, 3.2 m, the wide end last. */
defineProp('necktie', (k, at) => {
  const N = 10;
  for (let i = 0; i < N; i += 1) {
    const q = i / (N - 1);
    k.add(new THREE.BoxGeometry(0.07 + q * 0.13, 0.03, 0.31), i % 2 ? '#d8433f' : '#a82f2c', at(Math.sin(i * 0.9) * 0.03, Math.sin(i * 1.1) * 0.04, 0.16 + i * 0.3));
  }
  k.add(new THREE.ConeGeometry(0.14, 0.22, 4), '#a82f2c', at(0, 0, 3.22, 1, 1, 0.2, Math.PI / 2, 0, Math.PI / 4));
});

/** One page of a report, larger than life so it can be seen flying. */
defineProp('sheet', (k, at) => {
  k.add(new THREE.BoxGeometry(0.25, 0.005, 0.35), '#fbf8ee', at(0, 0, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) k.add(new THREE.BoxGeometry(i === 0 ? 0.1 : 0.17 - (i % 3) * 0.03, 0.001, 0.012), i === 0 ? '#c4453a' : '#9aa3b4', at(-0.02, s * 0.0032, -0.12 + i * 0.042));
  }
});
defineProp('memo', (k, at) => {
  k.add(new THREE.BoxGeometry(0.15, 0.004, 0.15), '#ffe27a', at(0, 0, 0));
});

export const lerpAngle = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const clamp = THREE.MathUtils.clamp;
export const smooth = THREE.MathUtils.smoothstep;

/** The one nobody goes home before, with nothing in his hands yet. */
export function spawnBoss(game: GameApi, zone: Tuesday, room: Room, x: number, z: number, opts: ArmOpts = {}, yaw = -Math.PI / 2): Npc {
  const n = spawnFoe(game, zone, 'boss', room, x, z, { look: zone.words.bossLook, bare: true, sight: 0, lines: [], yaw, ...opts });
  n.label = zone.words.boss;
  return n;
}

/** Something big held in both arms in front of the chest. */
export function carry(n: Npc, prop: 'pile' | 'cartons', scale = 1): THREE.Object3D {
  const m = makeProp(prop);
  const h = n.person.look.height;
  m.scale.setScalar(scale);
  const y = prop === 'pile' ? 0.86 : 0.74;
  m.position.set(0, (y - 0.56) * h, 0.3 * h);
  n.person.chest.add(m);
  const w = prop === 'pile' ? 0.13 : 0.2;
  n.person.own = (p) => {
    if (!m.parent || m.parent !== n.person.chest) return;
    hand(p, 'L', 1, w, y, 0.3);
    hand(p, 'R', 1, -w, y, 0.3);
  };
  return m;
}

/** One step along a way (corners as in Grid.path, eaten up as they are passed). True = there. */
export function stroll(n: Npc, way: THREE.Vector2[], v: number, dt: number, turn = 7): boolean {
  const p = n.person;
  while (way.length > 0 && Math.hypot(way[0].x - n.pos.x, way[0].y - n.pos.y) < (way.length > 1 ? 0.3 : 0.12)) way.shift();
  if (way.length === 0) {
    stand(n, dt);
    return true;
  }
  const dx = way[0].x - n.pos.x;
  const dz = way[0].y - n.pos.y;
  const d = Math.hypot(dx, dz) || 1e-3;
  const yaw = Math.atan2(dx, dz);
  n.yaw = lerpAngle(n.yaw, yaw, 1 - Math.exp(-dt * turn));
  // round a corner on the spot rather than sideways
  const s = Math.min(v * Math.max(0.12, Math.cos(yaw - n.yaw)), d / Math.max(dt, 1e-4));
  n.pos.x += (dx / d) * s * dt;
  n.pos.y += (dz / d) * s * dt;
  p.walkAmount += (Math.min(1, s / 1.6) - p.walkAmount) * (1 - Math.exp(-dt * 10));
  p.run = v > 3 ? 1 : 0;
  p.walkPhase += dt * s * (v > 3 ? 3.2 : 3.9);
  return false;
}
export function stand(n: Npc, dt: number): void {
  n.person.walkAmount *= Math.exp(-dt * 10);
  n.person.run = 0;
}

/** Turn toward a point of the floor. */
export function faceTo(n: Npc, x: number, z: number, dt: number, rate = 7): void {
  n.yaw = lerpAngle(n.yaw, Math.atan2(x - n.pos.x, z - n.pos.y), 1 - Math.exp(-dt * rate));
}

/** Sheets of paper out of a stack, in every direction. */
export function paperBurst(game: GameApi, at: THREE.Vector3, room: Room, n = 10, dx = 0, dz = 0): void {
  for (let i = 0; i < n; i += 1) {
    const m = makeProp(i % 4 === 3 ? 'memo' : 'sheet');
    m.position.copy(at);
    m.rotation.set(game.rng() * 6, game.rng() * 6, game.rng() * 6);
    const a = game.rng() * Math.PI * 2;
    const v = 0.8 + game.rng() * 2.2;
    game.fight.bits.drop(m, room, { v: [Math.sin(a) * v + dx * 3, 1.5 + game.rng() * 3.2, Math.cos(a) * v + dz * 3], spin: [game.rng() * 9, 4, game.rng() * 9], stay: 5 + game.rng() * 3, bounce: 0, rest: 0.012 + i * 0.001, flat: [0, 0] });
  }
  game.audio.papers();
}
