import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Npc } from '../../entities/Npc';
import type { Poser } from '../../entities/Person';
import { sameSpace } from '../../world/Rooms';
import type { Ask } from '../Fight';
import type { GameApi } from '../zone';

/** What the people in cast/ are made of: hands that go to a point, small talk, hands full. */

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const E = new THREE.Vector3();
const M = new THREE.Matrix4();
const EU = new THREE.Euler();

/** Angles (x, then z) that turn a limb hanging down (0, -1, 0) toward a unit direction. */
function aim(d: THREE.Vector3): [number, number] {
  return [Math.atan2(-d.z, -d.y), Math.asin(THREE.MathUtils.clamp(d.x, -1, 1))];
}

/** Two bones from a joint at S to a point: the elbow or knee goes toward `pole`. */
function twoBone(p: Poser, upper: 'uaL' | 'uaR' | 'thL' | 'thR', lower: 'faL' | 'faR' | 'shL' | 'shR', k: number, sx: number, sy: number, a: number, b: number, x: number, y: number, z: number, pole: [number, number, number]): void {
  const t = A.set(x - sx, y - sy, z);
  const d = THREE.MathUtils.clamp(t.length(), Math.abs(a - b) + 0.01, a + b - 0.004);
  t.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, a * a - along * along));
  // the pole, square to the line from the shoulder to the hand
  B.set(...pole);
  B.addScaledVector(t, -B.dot(t)).normalize();
  E.copy(t).multiplyScalar(along).addScaledVector(B, off);
  const [rx, rz] = aim(B.copy(E).normalize());
  p.to(upper, k, rx, 0, rz);
  // the lower bone in the frame of the upper one
  M.makeRotationFromEuler(EU.set(rx, 0, rz)).transpose();
  B.copy(t).multiplyScalar(d).sub(E).normalize().transformDirection(M);
  const [fx, fz] = aim(B);
  p.to(lower, k, fx, 0, fz);
}

/**
 * Puts a palm at a point in front of the body: metres at height 1, feet at 0, +z = forward, +x = their left
 * (shoulders at x ±0.2, y 1.0; the chest is about 0.18 deep; reach 0.45). Moves along when the chest leans.
 */
export function hand(p: Poser, side: 'L' | 'R', k: number, x: number, y: number, z: number, pole?: [number, number, number]): void {
  const s = side === 'L' ? 1 : -1;
  twoBone(p, side === 'L' ? 'uaL' : 'uaR', side === 'L' ? 'faL' : 'faR', k, s * 0.2, 1.0, 0.21, 0.245, x, y, z, pole ?? [s * 0.7, -1, -0.35]);
}

/** The same for a foot (its ankle): hips at x ±0.092, y 0.5; a leg is 0.43 long. */
export function foot(p: Poser, side: 'L' | 'R', k: number, x: number, y: number, z: number, pole?: [number, number, number]): void {
  const s = side === 'L' ? 1 : -1;
  twoBone(p, side === 'L' ? 'thL' : 'thR', side === 'L' ? 'shL' : 'shR', k, s * 0.092, 0.5, 0.23, 0.2, x, y, z, pole ?? [s * 0.15, 0, 1]);
}

/** Metres to the player, or Infinity when they are somewhere else. */
export const near = (game: GameApi, n: Npc): number => Math.hypot(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);

/**
 * Waves along the floor that set out from them at `first`, `first + every` … (s after the blow began), `c` of them: when
 * the next one is under the player (Move.due). `off`: how far in front of them they come up.
 */
export function rings(n: Npc, game: GameApi, t: number, first: number, every: number, c: number, speed: number, off = 0.4, ask: Ask = 'jump'): { ask: Ask; left: number } | null {
  const i = Math.max(0, Math.ceil((t - first) / every));
  return i < c ? { ask, left: first + i * every - t + Math.max(0, near(game, n) - off) / speed } : null;
}

/** Says something to nobody in particular now and then, while they have not noticed the player. */
export function mutter(n: Npc, game: GameApi, dt: number, lines: readonly string[], every = 4.5, reach = 9): void {
  if (n.f?.awake || (n.state !== 'stand' && (n.state !== 'seated' || !sameSpace(n.room, game.player.room)))) return;
  n.data.mutter = (n.data.mutter ?? 0.6 + game.rng() * every) - dt;
  if (n.data.mutter > 0 || near(game, n) > reach) return;
  n.data.mutter = every * (0.8 + game.rng() * 0.5);
  n.data.line = ((n.data.line ?? Math.floor(game.rng() * lines.length)) + 1) % lines.length;
  game.say(n, lines[n.data.line], 1.7, 'say');
}

/** A thing off their hands (or head) and through the air, along the blow that did it. */
export function lose(n: Npc, game: GameApi, thing: THREE.Object3D | null, o: { up?: number; away?: number; rest?: number; stay?: number; flat?: [number, number]; sound?: () => void } = {}): void {
  if (!thing?.parent) return;
  const { player } = game;
  const dx = n.pos.x - player.pos.x;
  const dz = n.pos.y - player.pos.y;
  const d = Math.hypot(dx, dz) || 1;
  const v = o.away ?? 2.2;
  const side = game.rng() - 0.5;
  game.fight.bits.drop(thing, n.room, {
    v: [(dx / d) * v - (dz / d) * side * 2, o.up ?? 4, (dz / d) * v + (dx / d) * side * 2], spin: [6 + game.rng() * 6, 3, 5], stay: o.stay ?? 8, rest: o.rest ?? 0.05, flat: o.flat,
    onLand: () => o.sound?.(),
  });
}

/** A point of the world from one in somebody's own space (metres, feet at 0, +z = where they look). */
export function spot(n: Npc, x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const s = Math.sin(n.yaw);
  const c = Math.cos(n.yaw);
  return out.set(n.pos.x + x * c + z * s, n.room.floorAt(n.pos.x, n.pos.y) + n.lift + y, n.pos.y - x * s + z * c);
}

export const TAU = Math.PI * 2;
export const ease = (t: number): number => t * t * (3 - 2 * t);
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Where a sound of theirs comes from: -1 = left .. 1 = right of the player. */
export function pan(game: GameApi, n: Npc): number {
  const dx = n.pos.x - game.player.pos.x;
  const dz = n.pos.y - game.player.pos.y;
  return THREE.MathUtils.clamp((-Math.cos(game.camYaw) * dx + Math.sin(game.camYaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1);
}
/** 1 right next to them, 0 from `far` metres on. */
export const loud = (game: GameApi, n: Npc, far = 12): number => clamp01(1.05 - near(game, n) / far);

/** A long thing in a mitten that points where it is told, whatever the arm is doing. */
export interface Grip {
  obj: THREE.Object3D;
  /** Where its own +z goes, in the space of the body (x = their left, y up, z forward). Eased by aimGrip. */
  dir: THREE.Vector3;
  /** Metres up its own length to where the hand holds it. */
  at: number;
  /** Turned round its own length (rad). */
  roll: number;
}
const HP = new THREE.Vector3();
const HQ = new THREE.Quaternion();
const HS = new THREE.Vector3();
const DQ = new THREE.Quaternion();
const RQ = new THREE.Quaternion();
const W = new THREE.Matrix4();
const R = new THREE.Matrix4();
const Z = new THREE.Vector3(0, 0, 1);
export function grip(n: Npc, side: 'L' | 'R', obj: THREE.Object3D, at = 0): Grip {
  const hold = side === 'L' ? n.person.handL : n.person.handR;
  const g: Grip = { obj, dir: new THREE.Vector3(0, 0.5, 0.86), at, roll: 0 };
  hold.add(obj);
  // the arms are only where they are once everything has moved, so it is put in the hand as it is drawn
  obj.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const own = m.onBeforeRender;
    m.onBeforeRender = (...a) => {
      own.apply(m, a);
      if (obj.parent !== hold) return;
      n.person.pose.matrixWorld.decompose(HP, HQ, HS);
      DQ.setFromUnitVectors(Z, HP.copy(g.dir).normalize());
      HQ.multiply(DQ).multiply(RQ.setFromAxisAngle(Z, g.roll));
      HP.setFromMatrixPosition(hold.matrixWorld);
      W.compose(HP, HQ, obj.scale).multiply(R.makeTranslation(obj.position.x, obj.position.y, obj.position.z - g.at));
      // parts of a bigger thing keep their place in it
      R.identity();
      for (let o: THREE.Object3D | null = m; o && o !== obj; o = o.parent) R.premultiply(o.matrix);
      m.matrixWorld.multiplyMatrices(W, R);
    };
  });
  return g;
}
/** Lets it point somewhere else, softly. */
export function aimGrip(g: Grip, dt: number, x: number, y: number, z: number, rate = 20): void {
  g.dir.lerp(HP.set(x, y, z).normalize(), 1 - Math.exp(-dt * rate)).normalize();
}
/** Out of the hand, from where it was pointing. */
export function loseGrip(n: Npc, game: GameApi, g: Grip, o: Parameters<typeof lose>[3] = {}): void {
  const hold = g.obj.parent;
  if (!hold) return;
  const at = hold.getWorldPosition(new THREE.Vector3());
  n.person.pose.matrixWorld.decompose(HP, HQ, HS);
  HQ.multiply(DQ.setFromUnitVectors(Z, HP.copy(g.dir).normalize()));
  game.scene.add(g.obj);
  g.obj.position.copy(at);
  g.obj.quaternion.copy(HQ);
  lose(n, game, g.obj, o);
}

/** Walks n toward a point at v m/s, facing where they go. Returns the metres left. */
export function walkTo(n: Npc, x: number, z: number, v: number, dt: number, face = true): number {
  const dx = x - n.pos.x;
  const dz = z - n.pos.y;
  const l = Math.hypot(dx, dz);
  if (l > 0.02) {
    const s = Math.min(l, v * dt);
    n.pos.x += (dx / l) * s;
    n.pos.y += (dz / l) * s;
    if (face) turnTo(n, Math.atan2(dx, dz), dt, 9);
  }
  const p = n.person;
  p.walkAmount += (Math.min(1, v / 2) * Math.min(1, l * 3) - p.walkAmount) * (1 - Math.exp(-dt * 10));
  p.run = v > 3 && l > 0.3 ? 1 : 0;
  p.walkPhase += dt * v * 3.6;
  return l;
}
export function turnTo(n: Npc, yaw: number, dt: number, rate = 8): void {
  const a = yaw - n.yaw;
  n.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * rate));
}

/**
 * Words on a thing (a tag, a board): a flat little picture, drawn once per wording. Looks along +z (`both` =
 * along -z as well). All of them share one shader, which warm() has drawn before anybody is looking.
 */
const signs = new Map<string, THREE.MeshBasicMaterial>();
export function sign(text: string, w: number, h: number, o: { bg?: string; ink?: string; size?: number; edge?: string; font?: string; both?: boolean } = {}): THREE.Mesh {
  const key = `${text}|${w}|${h}|${JSON.stringify(o)}`;
  let m = signs.get(key);
  if (!m) {
    const S = 256 / Math.max(w, h);
    const c = document.createElement('canvas');
    c.width = Math.max(16, Math.round(w * S));
    c.height = Math.max(16, Math.round(h * S));
    const g = c.getContext('2d')!;
    g.fillStyle = o.bg ?? '#fffdf5';
    g.fillRect(0, 0, c.width, c.height);
    if (o.edge) {
      g.strokeStyle = o.edge;
      g.lineWidth = 12;
      g.strokeRect(6, 6, c.width - 12, c.height - 12);
    }
    const lines = text.split('\n');
    g.fillStyle = o.ink ?? '#26222c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // as large as it goes (measured once: trying every size took a tenth of a second)
    const face = o.font ?? "Pretendard, 'Malgun Gothic', sans-serif";
    g.font = `900 100px ${face}`;
    const wide = Math.max(1, ...lines.map((l) => g.measureText(l).width));
    const px = Math.max(8, Math.floor(Math.min(o.size ?? 200, (c.width * 86) / wide, (c.height * 0.9) / (1.15 * lines.length))));
    g.font = `900 ${px}px ${face}`;
    lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * px * 1.15 + px * 0.04));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    m = new THREE.MeshBasicMaterial({ map: tex, color: '#e4e2e8' });
    signs.set(key, m);
  }
  const front = new THREE.PlaneGeometry(w, h);
  if (!o.both) return new THREE.Mesh(front, m);
  return new THREE.Mesh(mergeGeometries([front, new THREE.PlaneGeometry(w, h).rotateY(Math.PI)]), m);
}
/** A picture that moves or changes, with the same shader as the signs. */
export function picture(w: number, h: number, tex: THREE.Texture): THREE.Mesh {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}
/** Whoever brings a material of their own adds one of it here. */
export const WARM: (() => THREE.Object3D)[] = [];
/** One of each sort of material that only turns up in the middle of a fight, to be drawn once behind the title. */
export function warm(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(sign('.', 0.01, 0.01), ...WARM.map((f) => f()));
  g.visible = false;
  return g;
}
