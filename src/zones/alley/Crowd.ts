import * as THREE from 'three';
import { toyMaterial } from '../../entities/Toy';
import type { GameApi } from '../../game/zone';
import { MIRRORED, type AlleyWorld } from '../../world/AlleyWorld';
import { FOLK, folk, umbrella } from './things';

/** Somebody who only stands there: no mind of their own, but they duck, hop and fold their umbrella. */
export interface Soul {
  x: number;
  z: number;
  y: number;
  yaw: number;
  look: string;
  /** Colour of the umbrella, null = none. */
  umb: string | null;
  /** Pushed down 0..1 and its speed. */
  dip: number;
  dv: number;
  /** Seconds the umbrella stays shut. */
  shut: number;
  open: number;
  /** Own rhythm, and how high they hop to the beat. */
  seed: number;
  hop: number;
  tint: THREE.Color;
  lit: THREE.Color;
}

const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
const C = new THREE.Color();

export class Crowd {
  readonly group = new THREE.Group();
  readonly souls: Soul[] = [];
  private readonly bodies = new Map<string, THREE.InstancedMesh>();
  private readonly tops: THREE.InstancedMesh;
  /** Beats so far (whoever has music sets it). */
  beat = 0;
  /** People further than this are not drawn, only their umbrellas. */
  see = 24;

  constructor(private readonly game: GameApi, private readonly world: AlleyWorld, private readonly max: number, mirrored = false) {
    const mat = toyMaterial();
    for (const key of Object.keys(FOLK)) {
      const m = new THREE.InstancedMesh(folk(key, FOLK[key]), mat, Math.ceil(max / 3));
      this.bodies.set(key, m);
    }
    this.tops = new THREE.InstancedMesh(umbrella(), toyMaterial({ double: true }), max);
    for (const m of [...this.bodies.values(), this.tops]) {
      m.count = 0;
      m.frustumCulled = false;
      m.setColorAt(0, C.setRGB(1, 1, 1));
      if (mirrored) m.layers.enable(MIRRORED);
      this.group.add(m);
    }
  }

  add(x: number, z: number, yaw: number, look: string, umb: string | null, o: Partial<Soul> = {}): Soul {
    const s: Soul = { x, z, y: 0, yaw, look, umb, dip: 0, dv: 0, shut: 0, open: 1, seed: this.game.rng() * 9, hop: 0, tint: new THREE.Color(umb ?? '#ffffff'), lit: new THREE.Color(), ...o };
    if (this.world.baked) this.light(s);
    if (this.souls.length < this.max) this.souls.push(s);
    return s;
  }

  light(s: Soul): void {
    this.world.probe(s.x, s.z, C);
    s.lit.setRGB(0.42 + C.r * 0.6, 0.42 + C.g * 0.6, 0.5 + C.b * 0.6);
  }

  update(dt: number): void {
    for (const s of this.souls) {
      if (s.dip !== 0 || s.dv !== 0) {
        s.dv += (-s.dip * 130 - s.dv * 9) * dt;
        s.dip += s.dv * dt;
        if (Math.abs(s.dip) < 0.002 && Math.abs(s.dv) < 0.02) {
          s.dip = 0;
          s.dv = 0;
        }
      }
      if (s.shut > 0) s.shut = Math.max(0, s.shut - dt);
      const want = s.shut > 0 ? 0 : 1;
      s.open += (want - s.open) * (1 - Math.exp(-dt * (want ? 6 : 16)));
    }
  }

  draw(): void {
    const cam = this.game.camera.position;
    const t = this.game.time;
    for (const m of this.bodies.values()) m.count = 0;
    this.tops.count = 0;
    const far = 48;
    for (const s of this.souls) {
      const d = Math.hypot(s.x - cam.x, s.z - cam.z);
      if (d > far) continue;
      const hop = s.hop > 0 ? Math.abs(Math.sin((this.beat + s.seed * 0.02) * Math.PI)) * s.hop : 0;
      const sway = Math.sin(t * 1.1 + s.seed) * 0.03;
      // under an umbrella and seen from above there is nobody
      if (d < (cam.y > 2.3 && s.umb !== null && s.open > 0.5 ? 8 : this.see)) {
        const m = this.bodies.get(s.look)!;
        if (m.count < m.instanceMatrix.count) {
          M.compose(P.set(s.x, s.y + hop, s.z), Q.setFromEuler(E.set(s.dip * 0.25, s.yaw + sway * 2, sway)), S.set(1 + s.dip * 0.12, 1 - s.dip * 0.16, 1 + s.dip * 0.12));
          m.setMatrixAt(m.count, M);
          m.setColorAt(m.count, s.lit);
          m.count += 1;
        }
      }
      if (s.umb !== null && this.tops.count < this.max) {
        const k = 0.14 + 0.86 * s.open;
        M.compose(P.set(s.x + sway, s.y + hop - s.dip * 0.42 + (1 - s.open) * 0.1, s.z), Q.setFromEuler(E.set(sway * 1.6 + (1 - s.open) * 0.35, s.seed, Math.cos(t * 0.9 + s.seed) * 0.05)), S.set(k * (1 + s.dip * 0.2), 1, k * (1 + s.dip * 0.2)));
        this.tops.setMatrixAt(this.tops.count, M);
        this.tops.setColorAt(this.tops.count, C.copy(s.tint).multiply(s.lit));
        this.tops.count += 1;
      }
    }
    for (const m of [...this.bodies.values(), this.tops]) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
