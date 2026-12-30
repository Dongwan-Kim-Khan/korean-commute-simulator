import * as THREE from 'three';
import { loadBaked, SKY_ORDER, worldTime, type Baked, type SignStyle, type WorldMaterial } from './Baked';
import type { Room } from './Rooms';
import { GLASS_FRAG, GLASS_VERT } from './TrainWorld';

/**
 * Monday: the avenue at dusk, the 1742, the station under the avenue and one carriage of line 1.
 *
 * Heights: the platform and the floor of the train are at zero (like Friday's train), the hall over it at
 * HALL_Y, the street at UP. The bus stands still at BUS_X while the avenue is pulled past it, block by block.
 */
export const UP = 6.4;
export const HALL_Y = 2.9;
export const BLOCK = 40;
/** Where the tail of the bus is when it stands at a stop: the same in both stop blocks. */
export const BUS_X = 16;
export const BUS_Z = -1.65;

export interface BusDims {
  L: number;
  /** Half width inside and outside, height of the ceiling and of the roof. */
  W: number;
  O: number;
  H: number;
  T: number;
  z0: number;
  front: [number, number];
  back: [number, number];
  /** Windows: sill and top, and where they are on either side (driver's side = left). */
  y: [number, number];
  left: [number, number][];
  right: [number, number][];
  bells: [number, number, number][];
}
export interface CarDims {
  L: number;
  W: number;
  H: number;
  z0: number;
  doors: [number, number][];
  wins: [number, number][];
}
export interface StationDims {
  hall: { x0: number; x1: number; z0: number; z1: number; gx: number; gy: number; ways: number[]; down: [number, number]; g0: number; g1: number };
  stairs: { x0: number; x1: number; z0: number; z1: number };
  plat: { x0: number; x1: number; z0: number; z1: number; car: number };
}
export interface Block {
  id: string;
  x: number;
  group: THREE.Group;
}
export type MondayThing = 'carA' | 'carB' | 'carC' | 'taxi' | 'truck' | 'kickb' | 'walkA' | 'walkB' | 'walkC' | 'walkD' | 'flap' | 'psdoor';

export const SIGNS: Record<string, SignStyle> = {
  shopR: { bg: '#c93a34', ink: '#fff6e0', lit: 1.12 },
  shopB: { bg: '#2f68ad', ink: '#ffffff', lit: 1.1 },
  shopY: { bg: '#f2b632', ink: '#7a1f1a', lit: 1.08 },
  shopG: { bg: '#2f8a5f', ink: '#ffffff', lit: 1.1 },
  shopP: { bg: '#b8478f', ink: '#ffffff', lit: 1.1 },
  shopW: { bg: '#f4eee0', ink: '#3a2c22', lit: 1.05 },
  bladeR: { bg: '#d0443a', ink: '#fff3d6', lit: 1.15, col: true },
  bladeG: { bg: '#2c8f66', ink: '#ffffff', lit: 1.12, col: true },
  bladeB: { bg: '#2d62b0', ink: '#ffffff', lit: 1.12, col: true },
  stop: { bg: '#1f5fa8', ink: '#ffffff', lit: 1 },
  led: { bg: '#15110d', ink: '#ff9d3a', lit: 1.3 },
  ad: { bg: '#f7d64a', ink: '#33261a', lit: 1.15 },
  hq: { bg: '#20242c', ink: '#f3e3b8', lit: 1.1 },
  paper: { bg: '#f7f2e6', ink: '#33261a', lit: 0.8 },
  paperred: { bg: '#f7f2e6', ink: '#c62f2a', lit: 0.75, edge: '#c62f2a' },
  safe: { bg: '#2f68ad', ink: '#ffffff', lit: 0.7 },
  line1: { bg: '#27408b', ink: '#ffffff', lit: 1.2 },
  line1s: { bg: '#27408b', ink: '#ffffff', lit: 1.1 },
  exitW: { bg: '#23262d', ink: '#ffd35a', lit: 1.15 },
  exitB: { bg: '#27408b', ink: '#ffffff', lit: 1.05 },
  station: { bg: '#f3f4f2', ink: '#27408b', lit: 0.95, edge: '#27408b' },
  adY: { bg: '#f4cf4d', ink: '#3b2a17', lit: 0.95 },
  adW: { bg: '#f2efe6', ink: '#274a86', lit: 0.95 },
  adR: { bg: '#c8433c', ink: '#fff3dd', lit: 0.95 },
  adG: { bg: '#3a8a63', ink: '#ffffff', lit: 0.95 },
};

const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;
/** A quarter to six in winter: orange behind the end of the avenue, navy overhead, offices still lit. */
const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uRun;
varying vec3 vD;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vD);
  float a = atan(d.z, d.x);
  float e = d.y / max(length(d.xz), 1e-3);
  float sun = exp(-a * a * 1.1);
  vec3 low = mix(vec3(0.17, 0.13, 0.25), vec3(1.12, 0.50, 0.17), sun);
  vec3 mid = mix(vec3(0.065, 0.085, 0.215), vec3(0.58, 0.27, 0.27), sun * 0.8);
  vec3 top = vec3(0.018, 0.04, 0.14);
  vec3 c = mix(low, mid, smoothstep(0.03, 0.42, e));
  c = mix(c, top, smoothstep(0.24, 0.95, e));
  // long bands of cloud, lit from underneath
  float cl = n2(vec2(a * 2.4 + uTime * 0.003, e * 11.0)) * 0.62 + n2(vec2(a * 7.0 - uTime * 0.004, e * 27.0)) * 0.38;
  float band = smoothstep(0.52, 0.78, cl) * smoothstep(0.02, 0.1, e) * smoothstep(0.75, 0.25, e);
  c = mix(c, mix(vec3(0.11, 0.09, 0.2), vec3(1.0, 0.44, 0.28), sun * smoothstep(0.55, 0.05, e)), band * 0.6);
  // the first stars, and a thin moon over the right-hand roofs
  vec2 sg = vec2(a * 46.0, e * 40.0);
  c += vec3(0.8, 0.86, 1.0) * step(0.985, h2(floor(sg))) * smoothstep(0.32, 0.05, length(fract(sg) - 0.5)) * smoothstep(0.5, 1.3, e) * 0.8;
  vec2 m = vec2((a - 0.62) * 1.0, e - 0.72);
  float disc = smoothstep(0.045, 0.041, length(m));
  float bite = smoothstep(0.045, 0.040, length(m - vec2(-0.021, 0.012)));
  c += vec3(1.0, 0.93, 0.78) * clamp(disc - bite, 0.0, 1.0) * 0.95;
  // towers far off, two rows; they move past slowly while the bus drives
  for (int k = 0; k < 2; k += 1) {
    float f = float(k);
    float n = mix(26.0, 15.0, f);
    float x = a * n + f * 37.0 + uRun * mix(0.0007, 0.0014, f) * -sin(a) * n;
    float id = floor(x) + f * 91.0;
    float tall = mix(0.05, 0.075, f) + pow(h1(id), 2.0) * mix(0.17, 0.2, f);
    float inX = abs(fract(x) - 0.5);
    if (e < tall && e > -0.4 && inX < 0.46) {
      vec3 wall = mix(mix(vec3(0.17, 0.13, 0.24), vec3(0.62, 0.27, 0.22), sun * 0.75), mix(vec3(0.06, 0.065, 0.13), vec3(0.26, 0.13, 0.17), sun * 0.8), f);
      vec2 w = vec2(fract(x) * mix(5.0, 7.0, f), (tall - e) * mix(130.0, 88.0, f));
      vec2 cell = floor(w);
      vec2 q = fract(w);
      float on = step(0.74, h2(cell + id * 3.1));
      float pane = step(0.2, q.x) * step(q.x, 0.82) * step(0.28, q.y) * step(q.y, 0.8);
      vec3 tone = mix(vec3(1.0, 0.72, 0.38), vec3(0.82, 0.9, 1.0), step(0.55, h2(cell * 1.7 + id)));
      c = mix(wall, tone * mix(0.62, 0.95, f), on * pane * mix(0.5, 0.85, f));
      // the red lamp on the tallest ones
      if (h1(id) > 0.8) c += vec3(1.0, 0.1, 0.06) * smoothstep(0.006, 0.002, length(vec2(fract(x) - 0.5, 0.0)) * 0.1 + abs(e - tall + 0.004)) * (0.5 + 0.5 * sin(uTime * 2.2 + id));
    }
  }
  c = mix(c, mix(vec3(0.05, 0.05, 0.09), vec3(0.2, 0.11, 0.12), sun), smoothstep(-0.01, -0.12, e));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const PANE_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv2;
void main() {
  vUv2 = uv;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
/** A window in a lit vehicle after dark: the lamps inside shine back from it, faintly. */
const PANE_FRAG = /* glsl */ `
uniform float uCeil;
uniform float uOff;
uniform float uLit;
uniform float uMid;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv2;
void main() {
  vec3 V = normalize(vW - cameraPosition);
  vec3 N = dot(V, vN) > 0.0 ? -vN : vN;
  vec3 R = reflect(V, N);
  float s = 0.0;
  if (R.y > 0.01) {
    vec2 h = vW.xz + R.xz * ((uCeil - vW.y) / R.y);
    s = smoothstep(0.2, 0.07, abs(abs(h.y - uMid) - uOff));
  }
  float f = 0.06 + 0.94 * pow(1.0 - abs(dot(V, N)), 4.0);
  float streak = smoothstep(0.06, 0.0, abs(fract(vUv2.x * 0.7 + vUv2.y * 0.55) - 0.5) - 0.05) * 0.02;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * (s * 0.7 + 0.05) * f * uLit + streak, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Two leaves that slide apart. */
interface DoorPair {
  a: THREE.Object3D;
  b: THREE.Object3D;
  x0: number;
  x1: number;
  way: number;
}
export class Doors {
  open = 0;
  want = 0;
  constructor(private readonly pairs: DoorPair[], private readonly rate = 7) {}

  update(dt: number): void {
    this.open += (this.want - this.open) * (1 - Math.exp(-dt * this.rate));
    if (Math.abs(this.want - this.open) < 0.004) this.open = this.want;
    this.place();
  }
  snap(open: number): void {
    this.want = open;
    this.open = open;
    this.place();
  }
  private place(): void {
    for (const p of this.pairs) {
      p.a.position.x = p.x0 - this.open * p.way;
      p.b.position.x = p.x1 + this.open * p.way;
    }
  }
}

export class MondayWorld {
  readonly group = new THREE.Group();
  readonly street = new THREE.Group();
  readonly blocks: Block[] = [];
  readonly bus = new THREE.Group();
  readonly station = new THREE.Group();
  readonly train = new THREE.Group();
  baked!: Baked;
  busDims!: BusDims;
  carDims!: CarDims;
  dims!: StationDims;
  frontDoor!: Doors;
  backDoor!: Doors;
  trainDoors!: Doors;
  platDoors!: Doors;
  busMat!: WorldMaterial;
  carMat!: WorldMaterial;
  private panes!: THREE.InstancedMesh;
  private paneMat!: THREE.ShaderMaterial;
  private readonly spare = new Map<string, THREE.Group[]>();
  private readonly at: Record<string, [number, number]> = {};
  private readonly hall = new THREE.Group();
  private readonly plat = new THREE.Group();
  private readonly outside = new THREE.Group();
  private tunnel!: THREE.Mesh;
  readonly flaps: { mesh: THREE.Object3D; want: number; now: number; way: number; side: number }[] = [];
  /** Metres the avenue has gone past. */
  run = 0;
  /** Metres of tunnel past the train. */
  rail = 0;
  railSpeed = 0;
  private readonly sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 40, 24),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: worldTime, uRun: { value: 0 } } }),
  );

  constructor() {
    this.sky.frustumCulled = false;
    this.sky.renderOrder = SKY_ORDER;
    this.street.position.y = UP;
    this.bus.position.set(BUS_X, UP, BUS_Z);
    this.group.add(this.sky, this.street, this.bus, this.station, this.train);
  }

  async load(): Promise<void> {
    if (this.baked) return;
    const b = await loadBaked('monday', SIGNS, 2048);
    const d = b.json.data;
    this.busDims = d.bus as BusDims;
    this.carDims = d.car as CarDims;
    this.dims = { hall: d.hall, stairs: d.stairs, plat: d.plat } as StationDims;
    Object.assign(this.at, d.at);
    this.baked = b;
    const own = (h: number, off: number): WorldMaterial => {
      const m = b.material.clone();
      m.uniforms.uMap = b.material.uniforms.uMap;
      m.uniforms.uTime = b.material.uniforms.uTime;
      m.uniforms.uStrip.value.set(h, 0, 0.1, off);
      m.uniforms.uLamp.value = 0.02;
      return m;
    };
    this.busMat = own(this.busDims.H, 0.59);
    this.carMat = own(this.carDims.H, 0.74);
    this.buildBus();
    this.buildStation();
    this.buildTrain();
    // one of every block, so that all of them are on the graphics card before the ride
    for (const id of Object.keys(d.blocks as Record<string, unknown>)) this.remove(this.push(id, 0));
  }

  /** One of the loose things, standing at the origin. */
  thing(id: MondayThing | 'busdoor' | 'cardoor' | 'carout', material?: THREE.Material): THREE.Group {
    const [x, z] = this.at[id];
    const g = this.baked.piece(id, material ?? this.baked.material, true);
    for (const c of g.children) c.position.set(-x, 0, -z);
    return g;
  }

  // ---------------------------------------------------------------- the avenue

  private take(id: string): THREE.Group {
    const free = this.spare.get(id)?.pop();
    if (free) {
      free.visible = true;
      return free;
    }
    const z0 = (this.baked.json.data.blocks as Record<string, { z0: number }>)[id].z0;
    const g = this.baked.piece(id, this.baked.material, true);
    for (const c of g.children) c.position.z = -z0;
    this.street.add(g);
    return g;
  }

  /** Lay blocks end to end from x on; what was there before goes away unless it is the same. */
  lay(ids: string[], x = 0): void {
    while (this.blocks.length > 0) this.drop(0);
    for (const id of ids) {
      this.push(id, x);
      x += BLOCK;
    }
  }
  push(id: string, x: number): Block {
    const b: Block = { id, x, group: this.take(id) };
    b.group.position.x = x;
    this.blocks.push(b);
    return b;
  }
  drop(i: number): void {
    this.remove(this.blocks[i]);
  }
  move(b: Block, x: number): void {
    b.x = x;
    b.group.position.x = x;
  }
  remove(b: Block): void {
    const i = this.blocks.indexOf(b);
    if (i < 0) return;
    this.blocks.splice(i, 1);
    b.group.visible = false;
    const l = this.spare.get(b.id) ?? [];
    l.push(b.group);
    this.spare.set(b.id, l);
  }
  /** Pull the avenue past by dx. */
  scroll(dx: number): void {
    this.run += dx;
    for (const b of this.blocks) {
      b.x -= dx;
      b.group.position.x = b.x;
    }
  }
  get end(): number {
    const b = this.blocks[this.blocks.length - 1];
    return b ? b.x + BLOCK : 0;
  }
  block(x: number): Block {
    for (const b of this.blocks) if (x >= b.x && x < b.x + BLOCK) return b;
    return x < this.blocks[0].x ? this.blocks[0] : this.blocks[this.blocks.length - 1];
  }

  // ---------------------------------------------------------------- the bus

  private buildBus(): void {
    const b = this.busDims;
    const body = this.baked.piece('bus', this.busMat, true);
    for (const c of body.children) c.position.z = -b.z0;
    this.bus.add(body);
    const pair = ([x0, x1]: [number, number]): DoorPair => {
      const k = (x1 - x0) / 2 / 0.6;
      const make = (flip: number): THREE.Object3D => {
        const g = new THREE.Group();
        const leaf = this.thing('busdoor');
        leaf.scale.set(k * flip, 1, 1);
        g.add(leaf);
        g.position.z = b.O - 0.02;
        this.bus.add(g);
        return g;
      };
      return { a: make(1), b: make(-1), x0, x1, way: (x1 - x0) * 0.47 };
    };
    this.frontDoor = new Doors([pair(b.front)]);
    this.backDoor = new Doors([pair(b.back)]);
    // ---- glass: one instance per pane
    const [y0, y1] = b.y;
    const list: { x0: number; x1: number; side: 1 | -1 }[] = [
      ...b.left.map(([x0, x1]) => ({ x0, x1, side: -1 as const })), { x0: 9.55, x1: 10.95, side: -1 as const },
      ...b.right.map(([x0, x1]) => ({ x0, x1, side: 1 as const })),
    ];
    this.paneMat = new THREE.ShaderMaterial({
      vertexShader: PANE_VERT, fragmentShader: PANE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uCeil: { value: UP + b.H }, uOff: { value: 0.59 }, uLit: { value: 1 }, uMid: { value: BUS_Z } },
    });
    this.panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.paneMat, list.length + 2);
    this.panes.frustumCulled = false;
    this.panes.renderOrder = 4;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3((p.x0 + p.x1) / 2, (y0 + y1) / 2, p.side * (b.W + 0.03)), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.side < 0 ? 0 : Math.PI), new THREE.Vector3(p.x1 - p.x0, y1 - y0, 1));
      this.panes.setMatrixAt(i, m);
    });
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
    m.compose(new THREE.Vector3(b.L - 0.03, 1.41, 0), q, new THREE.Vector3(2.52, 1.22, 1));
    this.panes.setMatrixAt(list.length, m);
    m.compose(new THREE.Vector3(0.03, 1.49, 0), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(2, 0.82, 1));
    this.panes.setMatrixAt(list.length + 1, m);
    this.bus.add(this.panes);
    this.paneAt = list;
  }
  /** The windows by number: where they are along the bus and on which side (+1 = where the doors are). */
  paneAt: { x0: number; x1: number; side: 1 | -1 }[] = [];
  private readonly whole: THREE.Matrix4[] = [];

  /** Glass out of a frame (or back in). */
  glass(i: number, on: boolean): void {
    const m = (this.whole[i] ??= ((): THREE.Matrix4 => {
      const k = new THREE.Matrix4();
      this.panes.getMatrixAt(i, k);
      return k;
    })());
    this.panes.setMatrixAt(i, on ? m : new THREE.Matrix4().makeScale(0, 0, 0));
    this.panes.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- below

  /** Where the way down stands on the avenue: x of its block. */
  setStation(x: number): void {
    this.station.position.x = x;
    this.train.position.x = x + this.dims.plat.car;
  }

  private buildStation(): void {
    const z0 = (this.baked.json.data.blocks as Record<string, { z0: number }>).gate.z0;
    for (const [id, g] of [['hall', this.hall], ['plat', this.plat]] as const) {
      const p = this.baked.piece(id);
      p.position.set(0, UP, -z0);
      g.add(p);
      this.station.add(g);
    }
    const h = this.dims.hall;
    // flaps: two to a way, folded back against the boxes until a card is read
    h.ways.forEach((z) => {
      for (const s of [-1, 1]) {
        const f = this.thing('flap');
        const holder = new THREE.Group();
        holder.add(f);
        holder.position.set(h.gx + 0.32, HALL_Y, z + s * 0.49);
        holder.rotation.y = s > 0 ? Math.PI : 0;
        this.hall.add(holder);
        this.flaps.push({ mesh: holder, want: 1, now: 1, way: h.ways.indexOf(z), side: s });
      }
    });
    // the glass wall on the platform
    const pairs: DoorPair[] = this.carDims.doors.map(([a, b]) => {
      const x0 = this.dims.plat.car + a - 0.12;
      const x1 = this.dims.plat.car + b + 0.12;
      const make = (flip: number): THREE.Object3D => {
        const g = new THREE.Group();
        const leaf = this.thing('psdoor');
        leaf.scale.set(((x1 - x0) / 2 / 0.775) * flip, 1, 1);
        g.add(leaf);
        g.position.z = 1.71;
        this.plat.add(g);
        return g;
      };
      return { a: make(1), b: make(-1), x0, x1, way: 0.72 };
    });
    this.platDoors = new Doors(pairs, 5);
  }

  private buildTrain(): void {
    const c = this.carDims;
    const body = this.baked.piece('car1', this.carMat);
    body.position.z = -c.z0;
    this.train.add(body);
    this.outside.add(this.thing('carout'));
    this.train.add(this.outside);
    const pairs: DoorPair[] = c.doors.map(([x0, x1]) => {
      const make = (flip: number): THREE.Object3D => {
        const g = new THREE.Group();
        const leaf = this.thing('cardoor', this.carMat);
        leaf.scale.set(((x1 - x0) / 2 / 0.645) * flip, 1, 1);
        g.add(leaf);
        g.position.z = c.W + 0.035;
        this.train.add(g);
        return g;
      };
      return { a: make(1), b: make(-1), x0, x1, way: 0.6 };
    });
    this.trainDoors = new Doors(pairs, 6);
    // the tunnel, seen through every window
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    const sheet = (x0: number, x1: number, y0: number, y1: number, z: number): void => {
      const o = pos.length / 3;
      const s = z > 0;
      const [p, q] = s ? [x1, x0] : [x0, x1];
      pos.push(p, y0, z, q, y0, z, q, y1, z, p, y1, z);
      for (let i = 0; i < 4; i += 1) nor.push(0, 0, s ? -1 : 1);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    for (const s of [-1, 1]) {
      for (const [a, b] of c.wins) sheet(a, b, 0.98, 1.84, s * (c.W + 0.012));
      for (const [a, b] of c.doors) sheet(a + 0.1, b - 0.1, 0.92, 1.76, s * (c.W + 0.075));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    this.tunnel = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, side: THREE.DoubleSide,
      uniforms: { uRun: { value: 0 }, uSpeed: { value: 0 }, uRiver: { value: 0 }, uTime: worldTime, uIn: { value: new THREE.Color(1, 0.96, 0.88) } },
    }));
    this.train.add(this.tunnel);
  }

  /** Something lies on the platform now, and stays there when the train goes. */
  keep(mesh: THREE.Object3D): void {
    this.plat.attach(mesh);
  }

  /** The train has left: the station slides back by `d` metres, then there is only tunnel. */
  depart(d: number): void {
    this.plat.position.x = -d;
    this.plat.visible = d < 60;
    this.outside.visible = d < 60;
    this.tunnel.visible = d > 20;
  }
  /** The train on its way in: metres still to go. */
  arrive(d: number): void {
    this.train.position.x = this.station.position.x + this.dims.plat.car - d;
  }

  /** What the lamps in the carriage do: 1 = on, 0 = out (a dull red is left). */
  carLight(l: number): void {
    (this.carMat.uniforms.uGain.value as THREE.Color).setRGB(0.05 + l * 0.95, 0.022 + l * 0.978, 0.022 + l * 0.978);
    ((this.tunnel.material as THREE.ShaderMaterial).uniforms.uIn.value as THREE.Color).setRGB(1, 0.96, 0.88).multiplyScalar(0.08 + 0.92 * l);
  }

  /** Light on people: which place, and where in it. */
  probe(room: Room, x: number, z: number, out: THREE.Color): THREE.Color {
    const b = this.baked;
    if (room.id === 'mon-bus') return b.probe('bus', x - this.bus.position.x, z - BUS_Z + this.busDims.z0, out);
    if (room.id === 'mon-car') return b.probe('car1', x - this.train.position.x, z + this.carDims.z0, out).multiply(this.carMat.uniforms.uGain.value as THREE.Color);
    const gz = (b.json.data.blocks as Record<string, { z0: number }>).gate.z0;
    if (room.id === 'mon-hall' || room.id === 'mon-down' || room.id === 'mon-steps') return b.probe('hall', x - this.station.position.x, z + gz, out);
    if (room.id === 'mon-plat') return b.probe('plat', x - this.station.position.x, z + gz, out);
    const k = this.block(x);
    return b.probe(k.id, x - k.x, z + (b.json.data.blocks as Record<string, { z0: number }>)[k.id].z0, out);
  }

  /** What can be seen from where the eyes are. */
  update(dt: number, time: number, eye: THREE.Vector3, level: 'street' | 'hall' | 'plat' | 'train'): void {
    worldTime.value = time;
    const open = level === 'street' || level === 'hall';
    this.street.visible = open;
    this.sky.visible = open;
    this.bus.visible = level === 'street' && Math.abs(this.bus.position.x - eye.x) < 110;
    for (const b of this.blocks) b.group.visible = open && b.x + BLOCK > eye.x - 52 && b.x < eye.x + (level === 'hall' ? 30 : 165);
    this.station.visible = eye.x > this.station.position.x - 45;
    this.hall.visible = level !== 'train';
    this.train.visible = level === 'plat' || level === 'train' || (level === 'hall' && eye.x > this.station.position.x + this.dims.hall.x1 - 12);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uRun.value = this.run;
    this.rail += this.railSpeed * dt;
    if (this.rail > 19800) this.rail -= 19800;
    const u = (this.tunnel.material as THREE.ShaderMaterial).uniforms;
    u.uRun.value = this.rail;
    u.uSpeed.value = this.railSpeed;
    this.frontDoor.update(dt);
    this.backDoor.update(dt);
    this.trainDoors.update(dt);
    this.platDoors.update(dt);
    for (const f of this.flaps) {
      if (Math.abs(f.want - f.now) < 0.002) continue;
      f.now += (f.want - f.now) * (1 - Math.exp(-dt * 16));
      // shut: straight across the way; open: folded back
      const base = f.side > 0 ? Math.PI : 0;
      f.mesh.rotation.y = base + (1 - f.now) * f.side * (Math.PI / 2 - 0.06);
    }
  }
}
