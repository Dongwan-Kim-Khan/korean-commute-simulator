import * as THREE from 'three';
import { loadBaked, worldTime, type Baked, type SignStyle } from './Baked';
import { linkRooms, type Room } from './Rooms';

const box = (bg: string, ink: string, lit = 1.05, more: Partial<SignStyle> = {}): SignStyle => ({ bg, ink, lit, pad: 0.1, ...more });
export const SIGNS: Record<string, SignStyle> = {
  front: box('#1f8a56', '#ffffff', 1.35, { pad: 0.02 }),
  aisle: box('#1f8a56', '#ffffff', 1),
  glass: { bg: null, ink: '#1f8a56', lit: 0.9, pad: 0.04 },
  sale: box('#ffd23f', '#c0211a', 0.95),
  dead: { bg: null, ink: '#3c4660', lit: 0.4, pad: 0.04 },
  till: box('#0b1626', '#7dff9c', 1.15),
  bun: box('#d8433f', '#fff6e0', 1),
  ice: { bg: null, ink: '#2f6fd8', lit: 0.95, pad: 0.04 },
};

const PANE_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
/** Glass: next to nothing head on, the lamps of the shop in it from the side. */
const PANE_FRAG = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
  vec3 V = normalize(vW - cameraPosition);
  float f = pow(1.0 - abs(dot(V, vN)), 3.0);
  float s = smoothstep(0.03, 0.0, abs(fract((vW.z + vW.y * 0.7) * 0.31) - 0.5) - 0.05) * 0.05;
  gl_FragColor = vec4(vec3(0.72, 0.9, 0.95), 0.05 + s + f * 0.4);
  #include <colorspace_fragment>
}
`;

export interface Spot {
  name: string;
  at: THREE.Vector3;
  yaw: number;
}

/** The convenience store and the pavement before it. */
export class StoreWorld {
  readonly group = new THREE.Group();
  baked!: Baked;
  rooms!: { store: Room; street: Room };
  /** 0 shut .. 1 open, and what it is wanted to be. */
  door = 0;
  want = 0;
  readonly spots = new Map<string, Spot>();
  private leaves: [THREE.Object3D, number][] = [];

  async load(): Promise<void> {
    if (this.baked) return;
    this.baked = await loadBaked('store', SIGNS);
    const b = this.baked;
    this.group.add(b.piece('in', b.material, true), b.piece('out', b.material, true));
    const { L, W, DOOR, DOOR_H } = b.json.data as { L: number; W: number; DOOR: [number, number]; DOOR_H: number };
    const glass = new THREE.ShaderMaterial({ vertexShader: PANE_VERT, fragmentShader: PANE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const pane = (z0: number, z1: number, y0: number, y1: number): THREE.Mesh => {
      const g = new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(-Math.PI / 2);
      g.translate(0, (y0 + y1) / 2, (z0 + z1) / 2);
      const m = new THREE.Mesh(g, glass);
      m.renderOrder = 3;
      return m;
    };
    this.group.add(pane(0.12, DOOR[0] - 0.12, 0.42, 2.38), pane(DOOR[1] + 0.12, W - 0.12, 0.42, 2.38));
    const mid = (DOOR[0] + DOOR[1]) / 2;
    for (const [id, dir, a, c] of [['leafL', -1, DOOR[0], mid], ['leafR', 1, mid, DOOR[1]]] as const) {
      const leaf = b.piece(id);
      leaf.add(pane(a + 0.05, c - 0.05, 0.12, DOOR_H - 0.09));
      this.group.add(leaf);
      this.leaves.push([leaf, dir]);
    }
    const store = b.room('store', 'store');
    const street = b.room('street', 'store-street');
    linkRooms(street, 'maxX', store, DOOR[0] + 0.1, DOOR[1] - 0.1, 'door', () => this.door > 0.55, DOOR_H);
    this.rooms = { store, street };
    for (const m of b.marks('spot')) this.spots.set(String(m.name), { name: String(m.name), at: new THREE.Vector3(m.x, Number(m.y), m.z), yaw: m.yaw });
    void L;
  }

  update(dt: number, time: number): void {
    if (!this.baked) return;
    worldTime.value = time;
    this.door += Math.max(-dt * 2.6, Math.min(dt * 3.2, this.want - this.door));
    for (const [o, dir] of this.leaves) o.position.z = dir * this.door * 0.66;
  }
}
