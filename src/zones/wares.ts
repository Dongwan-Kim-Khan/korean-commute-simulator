import * as THREE from 'three';

const TO = new THREE.Vector3();
const LOOK = new THREE.Vector3();

/** How far something `wide` metres across (from its middle) is off the middle of the view (rad, below 0 = on it); Infinity = not looked at, or out of reach. */
export function aimed(camera: THREE.Camera, x: number, y: number, z: number, wide: number, reach: number): number {
  TO.set(x, y, z).sub(camera.position);
  const l = TO.length();
  if (l > reach) return Infinity;
  const a = Math.acos(Math.min(1, TO.dot(camera.getWorldDirection(LOOK)) / l)) - Math.atan(wide / l);
  return a > 0.05 ? Infinity : a;
}

/** On its way from one place to another, turning. */
export class Flights {
  private list: { mesh: THREE.Object3D; t: number; dur: number; from: THREE.Vector3; to: (out: THREE.Vector3) => THREE.Vector3; size: [number, number]; high: number; done(): void }[] = [];
  private readonly at = new THREE.Vector3();

  constructor(private readonly parent: () => THREE.Object3D) {}

  add(mesh: THREE.Object3D, from: THREE.Vector3, to: (out: THREE.Vector3) => THREE.Vector3, dur: number, size: [number, number], high: number, done: () => void = () => undefined): void {
    mesh.position.copy(from);
    this.parent().add(mesh);
    this.list.push({ mesh, t: 0, dur, from: from.clone(), to, size, high, done });
  }

  update(dt: number): void {
    for (const f of [...this.list]) {
      f.t += dt;
      const q = Math.min(1, f.t / f.dur);
      const e = q * q * (3 - 2 * q);
      f.mesh.position.lerpVectors(f.from, f.to(this.at), e);
      f.mesh.position.y += Math.sin(q * Math.PI) * f.high;
      f.mesh.rotation.y += dt * 9;
      f.mesh.scale.setScalar(f.size[0] + (f.size[1] - f.size[0]) * e);
      if (q < 1) continue;
      f.mesh.removeFromParent();
      const i = this.list.indexOf(f);
      if (i >= 0) this.list.splice(i, 1);
      f.done();
    }
  }

  clear(): void {
    for (const f of this.list) f.mesh.removeFromParent();
    this.list = [];
  }
}
