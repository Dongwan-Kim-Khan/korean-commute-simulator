import * as THREE from 'three';
import { TOY } from './Toy';

/**
 * A tube that is bent anew every frame: a microphone cable, a tube man in the wind. `at(u, out)` puts the middle
 * line (u = 0..1) into out and returns the radius there.
 */
const T = new THREE.Vector3();
const N = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Color();

export class Hose {
  readonly mesh: THREE.Mesh;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private readonly line: THREE.Vector3[];
  private readonly rad: Float32Array;

  constructor(private readonly n: number, private readonly m: number, color: (u: number) => THREE.ColorRepresentation, glow = 0, material: THREE.Material = TOY) {
    const count = (n + 1) * (m + 1);
    this.pos = new Float32Array(count * 3);
    this.nor = new Float32Array(count * 3);
    this.rad = new Float32Array(n + 1);
    this.line = Array.from({ length: n + 1 }, () => new THREE.Vector3());
    const col = new Uint8Array(count * 4);
    const uv = new Float32Array(count * 2);
    const idx: number[] = [];
    for (let i = 0; i <= n; i += 1) {
      C.set(color(i / n));
      for (let j = 0; j <= m; j += 1) {
        const k = i * (m + 1) + j;
        // packed like every other toy: square roots, glow in alpha
        col[k * 4] = Math.round(Math.sqrt(C.r) * 255);
        col[k * 4 + 1] = Math.round(Math.sqrt(C.g) * 255);
        col[k * 4 + 2] = Math.round(Math.sqrt(C.b) * 255);
        col[k * 4 + 3] = Math.round(glow * 255);
        uv[k * 2] = j / m;
        uv[k * 2 + 1] = i / n;
        if (i < n && j < m) idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }

  set(at: (u: number, out: THREE.Vector3) => number): void {
    const { n, m, line, rad, pos, nor } = this;
    for (let i = 0; i <= n; i += 1) rad[i] = at(i / n, line[i]);
    // a side to start from, carried along the line so that nothing twists
    T.subVectors(line[1], line[0]).normalize();
    N.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0);
    for (let i = 0; i <= n; i += 1) {
      T.subVectors(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)]).normalize();
      N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      for (let j = 0; j <= m; j += 1) {
        const a = (j / m) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = (i * (m + 1) + j) * 3;
        const x = N.x * c + B.x * s;
        const y = N.y * c + B.y * s;
        const z = N.z * c + B.z * s;
        nor[k] = x;
        nor[k + 1] = y;
        nor[k + 2] = z;
        pos[k] = line[i].x + x * rad[i];
        pos[k + 1] = line[i].y + y * rad[i];
        pos[k + 2] = line[i].z + z * rad[i];
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.normal.needsUpdate = true;
  }

  /** The middle line as it is now. */
  point(u: number, out: THREE.Vector3): THREE.Vector3 {
    const f = THREE.MathUtils.clamp(u, 0, 1) * this.n;
    const i = Math.min(this.n - 1, Math.floor(f));
    return out.lerpVectors(this.line[i], this.line[i + 1], f - i);
  }
}
