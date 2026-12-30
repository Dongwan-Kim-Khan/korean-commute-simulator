import * as THREE from 'three';
import { inRoom, openingAt, wallCrossed, type Room } from '../world/Rooms';

/**
 * Things people lose: a hat, a phone, a nail clipper, half a flute. They fly, bounce, lie there for a while
 * and shrink away. Nobody trips over them. Also for things that stay where they hit (leave).
 */
export interface BitOpts {
  /** Velocity (m/s) and tumbling (rad/s). */
  v?: [number, number, number];
  spin?: [number, number, number];
  /** Seconds it lies there. */
  stay?: number;
  /** 0 = stays where it falls, 0.5 = bounces like a ball. */
  bounce?: number;
  /** Its middle above the floor when it lies. */
  rest?: number;
  /** Lies flat like this (rotation x, z) when it has come to rest. */
  flat?: [number, number];
  onLand?(p: THREE.Vector3, speed: number): void;
}
interface Bit {
  obj: THREE.Object3D;
  room: Room;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  t: number;
  stay: number;
  bounce: number;
  rest: number;
  flat: [number, number] | null;
  still: boolean;
  size: THREE.Vector3;
  onLand: ((p: THREE.Vector3, speed: number) => void) | null;
}
const FADE = 0.35;

export class Bits {
  private readonly list: Bit[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  /** Off whoever carries it, into the air. Keeps its place and size in the world. */
  drop(obj: THREE.Object3D, room: Room, o: BitOpts = {}): void {
    this.scene.attach(obj);
    this.list.push({
      obj, room, v: new THREE.Vector3(...(o.v ?? [0, 2, 0])), spin: new THREE.Vector3(...(o.spin ?? [7, 0, 5])), t: 0, stay: o.stay ?? 7, bounce: o.bounce ?? 0.35, rest: o.rest ?? 0.05,
      flat: o.flat ?? null, still: false, size: obj.scale.clone(), onLand: o.onLand ?? null,
    });
  }

  /** Stays right where it is for `sec` seconds (stuck in a wall, spilt on the floor). */
  leave(obj: THREE.Object3D, room: Room, sec = 8): void {
    this.scene.attach(obj);
    this.list.push({ obj, room, v: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, stay: sec, bounce: 0, rest: 0, flat: null, still: true, size: obj.scale.clone(), onLand: null });
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const b = this.list[i];
      const p = b.obj.position;
      if (!b.still) {
        b.v.y -= 11 * dt;
        p.addScaledVector(b.v, dt);
        b.obj.rotation.x += b.spin.x * dt;
        b.obj.rotation.y += b.spin.y * dt;
        b.obj.rotation.z += b.spin.z * dt;
        const side = inRoom(b.room, p.x, p.z, 0.02) ? null : wallCrossed(b.room, p.x, p.z, 0.02);
        if (side) {
          const o = openingAt(b.room, side, p.x, p.y, p.z, true);
          if (o?.next && o.kind !== 'pane') b.room = o.next;
          else if (side === 'minX' || side === 'maxX') {
            p.x = b.room[side] + (side === 'minX' ? 0.03 : -0.03);
            b.v.x *= -0.4;
          } else {
            p.z = b.room[side] + (side === 'minZ' ? 0.03 : -0.03);
            b.v.z *= -0.4;
          }
        }
        const fl = b.room.floorAt(p.x, p.z) + b.rest;
        if (p.y < fl && b.v.y < 0) {
          p.y = fl;
          const hit = -b.v.y;
          b.onLand?.(p, hit);
          b.onLand = null;
          if (hit > 1.6 && b.bounce > 0) {
            b.v.set(b.v.x * 0.6, hit * b.bounce, b.v.z * 0.6);
            b.spin.multiplyScalar(0.6);
          } else {
            b.still = true;
            b.t = 0;
            if (b.flat) {
              b.obj.rotation.x = b.flat[0];
              b.obj.rotation.z = b.flat[1];
            }
          }
        }
        if ((b.t += dt) > 6) b.still = true;
        continue;
      }
      b.t += dt;
      if (b.t < b.stay) continue;
      const k = 1 - (b.t - b.stay) / FADE;
      if (k <= 0) {
        b.obj.removeFromParent();
        this.list.splice(i, 1);
      } else b.obj.scale.copy(b.size).multiplyScalar(k);
    }
  }

  clear(): void {
    for (const b of this.list) b.obj.removeFromParent();
    this.list.length = 0;
  }
}
