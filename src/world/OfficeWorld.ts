import * as THREE from 'three';
import { loadBaked, worldTime, type Baked, type SignStyle, type WorldMaterial } from './Baked';
import { linkRooms, type Room } from './Rooms';

/**
 * Tuesday's building: the open-plan floor, the corridor for the wheeled chair, the lift with a landing for
 * every floor, the lobby and the pavement in front of it. All of it stands where it was baked, except the
 * landings and the lobby, which share one place in front of the lift doors: the game shows one at a time.
 */
export type FloorId = 'f9' | 'f8' | 'f7' | 'f6' | 'f5' | 'fF' | 'f3' | 'f2' | 'f1' | 'fB';
type HallId = 'hA' | 'hB' | 'hC' | 'hD' | 'hE';
export type ThingId =
  | 'chair' | 'chair2' | 'throne' | 'wet' | 'cooler' | 'copier' | 'parcels' | 'box' | 'box2' | 'mopcart' | 'trolley' | 'ladder' | 'leafdoor' | 'ramp' | 'liftleaf' | 'glassleaf' | 'wings' | 'flap' | 'table' | 'board';

interface Leg {
  id: HallId;
  kind: 'line' | 'arc';
  x: number;
  z: number;
  h: number;
  L: number;
  cx: number;
  cz: number;
  a0: number;
  a1: number;
}
/** A place on the way of the chair. */
export interface Way {
  x: number;
  z: number;
  yaw: number;
  /** How the way turns here (rad/m, + = to the right). */
  bend: number;
  leg: number;
}
interface Box {
  X0: number;
  X1: number;
  Z0: number;
  Z1: number;
  H: number;
}

export const SIGNS: Record<string, SignStyle> = {
  scr: { bg: '#eef5ff', ink: '#22406b', lit: 1.25, pad: 0.2 },
  note: { bg: '#fbf6e4', ink: '#2a2622', lit: 0.8 },
  post: { bg: '#ffe27a', ink: '#3a2c12', lit: 0.85 },
  mix: { bg: '#f2bc2e', ink: '#7a2415', lit: 0.8 },
  frame: { bg: '#efe3c6', ink: '#2f2417', lit: 0.85, edge: '#6d4a33' },
  brass: { bg: '#1c1a19', ink: '#e3bd62', lit: 1 },
  plate2: { bg: '#e6eaec', ink: '#22304a', lit: 0.8 },
  team: { bg: '#2c3f63', ink: '#ffffff', lit: 0.95 },
  clock: { bg: '#130d0c', ink: '#ff6a3c', lit: 1.35, glow: true, font: "900 %px 'Consolas', 'Pretendard Variable', monospace" },
  load: { bg: '#130d0c', ink: '#ffb13c', lit: 1.35, glow: true },
  marker: { bg: '#f6f7f5', ink: '#27418f', lit: 0.85, pad: 0.1 },
  beam: { bg: '#e8f0ff', ink: '#2b3f66', lit: 1.35, pad: 0.24 },
  lcd2: { bg: '#07231a', ink: '#7dffb8', lit: 1.35 },
  warn: { bg: '#f3c22f', ink: '#1f2126', lit: 0.95, edge: '#1f2126' },
  warnbar: { bg: '#f7d23a', ink: '#1f2126', lit: 0.8, pad: 0.1 },
  chevron: { bg: '#f3c22f', ink: '#23262c', lit: 0.9 },
  big: { bg: null, ink: '#24324c', lit: 0.8 },
  old: { bg: null, ink: '#3c4246', lit: 0.6 },
  tv: { bg: '#16335a', ink: '#ffffff', lit: 1.25, pad: 0.16 },
  party: { bg: '#c8362f', ink: '#fff2cf', lit: 1 },
};

/**
 * The polished panel at the back of the lift: where a look at it goes on to in the bare cabin (doors, lamps, panels),
 * worked out from the angle. Hazy like steel is, so that nobody misses the people in it.
 */
const PANEL_FRAG = /* glsl */ `
uniform vec3 uGain;
uniform vec3 uLo;
uniform vec3 uHi;
varying vec3 vW;
varying vec3 vN;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float strand(float x) { float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main() {
  vec3 V = normalize(vW - cameraPosition);
  float brush = (strand(vW.z * 140.0) - 0.5) * clamp(1.5 - fwidth(vW.z) * 140.0, 0.0, 1.0);
  vec3 R = normalize(vec3(-V.x, V.y, V.z + brush * 0.014));
  R += vec3(lessThan(abs(R), vec3(1e-4))) * 1e-4;
  vec3 t = (mix(uLo, uHi, step(0.0, R)) - vW) / R;
  float k = min(t.x, min(t.y, t.z));
  vec3 p = vW + R * k;
  float mid = abs(p.z - (uLo.z + uHi.z) * 0.5);
  vec3 c;
  if (k == t.y) {
    float lamp = smoothstep(0.34, 0.02, abs(mid - 1.35)) * smoothstep(2.0, 1.6, abs(p.x - (uLo.x + uHi.x) * 0.5));
    c = R.y > 0.0 ? mix(vec3(0.05, 0.046, 0.042), vec3(1.5, 1.28, 1.0), lamp) : vec3(0.075, 0.058, 0.046);
  } else if (k == t.x) {
    float door = smoothstep(1.22, 1.18, mid) * smoothstep(2.17, 2.13, p.y);
    c = mix(vec3(0.15, 0.145, 0.135), vec3(0.32, 0.315, 0.3), door) * (1.0 - 0.6 * door * smoothstep(0.03, 0.0, mid));
  } else c = mix(vec3(0.05, 0.022, 0.014), vec3(0.17, 0.165, 0.155), smoothstep(0.74, 0.82, p.y));
  c *= mix(0.5, 1.0, smoothstep(0.0, 2.0, p.y));
  c = mix(c, vec3(0.13, 0.128, 0.122), 0.4 + brush * 0.1);
  gl_FragColor = vec4(c * uGain, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const NIGHT_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
/** The town at night as seen from a window: five rows of buildings, an avenue with cars far below. */
const NIGHT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uHigh;   // metres above the street
uniform vec3 uIn;      // light of the room, mirrored in the pane
varying vec3 vW;
varying vec3 vN;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }

void main() {
  vec3 V = normalize(vW - cameraPosition);
  vec3 O = -vN;
  vec3 T = vec3(O.z, 0.0, -O.x);
  float vo = max(dot(V, O), 2e-3);
  float va = dot(V, T);
  float pa = dot(vW, T);
  float py = vW.y + uHigh;
  float e = V.y / max(length(V.xz), 1e-3);
  // sky: the last orange low down, blue above it, thin clouds lit from below
  vec3 c = mix(vec3(0.30, 0.135, 0.105), vec3(0.055, 0.068, 0.165), smoothstep(-0.02, 0.26, e));
  c = mix(c, vec3(0.018, 0.028, 0.082), smoothstep(0.2, 0.75, e));
  float a0 = atan(va, vo);
  c += vec3(0.075, 0.045, 0.06) * smoothstep(0.45, 0.8, n2(vec2(a0 * 3.0 + uTime * 0.004, e * 9.0))) * smoothstep(0.7, 0.1, e);
  if (V.y < -1e-3) {
    // the street: lamps on both sides, cars in lanes
    float t = py / -V.y;
    float o = vo * t;
    float a = pa + va * t;
    c = vec3(0.05, 0.045, 0.06);
    float road = smoothstep(9.0, 10.0, o) * smoothstep(33.0, 32.0, o);
    c = mix(c, vec3(0.038, 0.04, 0.055), road);
    float lane = floor((o - 10.0) / 3.6);
    float dir = lane < 3.0 ? 1.0 : -1.0;
    float q = a * dir + uTime * (7.0 + 3.0 * h1(lane + 3.0));
    float car = floor(q / 13.0);
    float on = step(0.35, h1(car + lane * 31.0)) * road;
    vec2 d = vec2((fract(q / 13.0) - 0.5) * 13.0, (fract((o - 10.0) / 3.6) - 0.5) * 3.6);
    vec3 beam = dir > 0.0 ? vec3(1.0, 0.92, 0.72) : vec3(1.0, 0.16, 0.1);
    c += beam * on * exp(-d.x * d.x * 0.5 - d.y * d.y * 1.6) * 1.1;
    c += beam * on * exp(-d.x * d.x * 0.03 - d.y * d.y * 0.7) * 0.12;
    vec2 l = vec2((fract(a / 17.0) - 0.5) * 17.0, min(abs(o - 8.6), abs(o - 33.6)));
    c += vec3(1.0, 0.68, 0.34) * (exp(-dot(l, l) * 0.6) * 0.8 + exp(-dot(l, l) * 0.03) * 0.13);
  }
  for (int k = 4; k >= 0; k -= 1) {
    float f = float(k);
    float D = k == 0 ? 42.0 : k == 1 ? 78.0 : k == 2 ? 130.0 : k == 3 ? 215.0 : 360.0;
    float w = k == 0 ? 21.0 : k == 1 ? 17.0 : k == 2 ? 23.0 : k == 3 ? 30.0 : 44.0;
    float t = D / vo;
    float a = pa + va * t + f * 37.0;
    float y = py + V.y * t;
    float id = floor(a / w) + f * 57.0;
    float fx = fract(a / w) * w;
    float tall = (k == 0 ? 19.0 : k == 1 ? 34.0 : k == 2 ? 48.0 : k == 3 ? 70.0 : 92.0) * (0.45 + 0.95 * h1(id));
    float gap = 1.2 + 3.0 * h1(id + 7.0);
    vec3 haze = vec3(0.085, 0.062, 0.095);
    float far = clamp(f / 5.0 + 0.04, 0.0, 1.0);
    if (y > 0.0 && y < tall && fx < w - gap) {
      vec3 wall = mix(vec3(0.034, 0.038, 0.062), vec3(0.06, 0.05, 0.062), h1(id + 3.0)) * (0.8 + 0.5 * h1(id + 5.0));
      vec2 size = vec2(1.7 + 1.5 * h1(id + 9.0), 3.1);
      vec2 g = vec2(fx, tall - y) / size;
      vec2 cell = floor(g), q = fract(g);
      float fw = max(fwidth(g.x), fwidth(g.y));
      float soft = clamp(1.25 - fw * 1.5, 0.0, 1.0);
      float office = step(0.5, h1(id + 21.0));
      float lit = step(mix(0.62, 0.42, office), h2(cell + id * 3.1 + floor(uTime * 0.02 + h2(cell) * 9.0) * 0.0));
      float pane = smoothstep(0.1, 0.16, q.x) * smoothstep(0.94, 0.88, q.x) * smoothstep(0.24, 0.3, q.y) * smoothstep(0.86, 0.8, q.y);
      vec3 tone = office > 0.5 ? mix(vec3(0.78, 0.9, 1.0), vec3(1.0, 0.93, 0.78), h2(cell * 1.7 + id)) : mix(vec3(1.0, 0.66, 0.32), vec3(1.0, 0.86, 0.6), h2(cell * 1.7 + id));
      float glow = mix(0.17, lit * pane, soft) * (0.5 + 0.5 * h2(cell + 3.0));
      vec3 b = wall + tone * glow * (k == 0 ? 0.62 : 0.8);
      // shop fronts at the bottom, a sign down one edge of some
      if (y < 5.0 && k < 2) b += mix(vec3(1.0, 0.5, 0.25), vec3(0.4, 0.75, 1.0), h1(floor(fx / 5.0) + id)) * smoothstep(5.0, 3.0, y) * 0.7 * step(0.12, fract(fx / 5.0));
      float s = h1(id + 13.0);
      if (k < 3 && s > 0.55 && fx < 1.7 && y > tall * 0.35 && y < tall * 0.86) {
        vec3 neon = s > 0.85 ? vec3(1.0, 0.24, 0.2) : s > 0.7 ? vec3(0.25, 0.85, 0.55) : vec3(1.0, 0.72, 0.2);
        b = neon * (0.75 + 0.35 * step(0.35, fract(y * 0.62)));
      }
      c = mix(b, haze, far * 0.72);
    }
    // a red lamp on the tall ones
    if (h1(id + 31.0) > 0.6) {
      vec2 r = vec2(fx - (w - gap) * 0.5, y - tall - 1.2) * (90.0 / D) ;
      c += vec3(1.0, 0.12, 0.08) * exp(-dot(r, r) * 1.4) * (0.35 + 0.65 * step(0.5, fract(uTime * 0.6 + h1(id))));
    }
  }
  // the room in the glass
  float fr = 0.04 + 0.96 * pow(1.0 - abs(dot(V, vN)), 4.0);
  c += uIn * fr * 0.4;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The front of an office building after hours: dark stone, dark panes, a few people still in. */
function frontTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a2c36';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i += 1) {
    const x = (i % 4) * 64;
    const y = (i >> 2) * 64;
    const on = [2, 5, 11, 12].includes(i);
    g.fillStyle = on ? '#f0cf8d' : '#12161f';
    g.fillRect(x + 7, y + 12, 50, 36);
    g.fillStyle = on ? '#c79c5c' : '#1c222e';
    g.fillRect(x + 7, y + 12, 50, on ? 9 : 5);
    g.fillStyle = '#20222a';
    g.fillRect(x + 31, y + 12, 3, 36);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Panes of clear glass: a few slanted streaks, nothing else. */
function glareTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(210,235,245,0.10)';
  g.fillRect(0, 0, 128, 128);
  for (const [x, w, a] of [[18, 16, 0.16], [42, 5, 0.12], [86, 24, 0.12]]) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.moveTo(x, 128);
    g.lineTo(x + w, 128);
    g.lineTo(x + w + 46, 0);
    g.lineTo(x + 46, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Four corners, the way it looks, and which piece of the picture is on it (all of it if not said). */
type Quad = [THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, [number, number, number, number]?];

function quadMesh(quads: Quad[], material: THREE.Material): THREE.Mesh {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const [a, b, c, d, n, [u0, v0, u1, v1] = [0, 0, 1, 1]] of quads) {
    const o = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i += 1) nor.push(...n);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

const FLOORS: FloorId[] = ['f9', 'f8', 'f7', 'f6', 'f5', 'fF', 'f3', 'f2', 'f1', 'fB'];
const HALLS: HallId[] = ['hA', 'hB', 'hC', 'hD', 'hE'];
/** Which parts of the building are drawn. */
export type View = 'office' | 'hall' | 'lift' | 'lobby';

export class OfficeWorld {
  readonly group = new THREE.Group();
  baked!: Baked;
  lift!: Box & { DZ: [number, number]; DH: number };
  land!: Box;
  lobby!: Box;
  /** Total length of the corridor. */
  length = 0;
  private legs: (Leg & { s0: number })[] = [];
  private floorZ: Record<string, number> = {};
  private readonly parts = new Map<string, THREE.Object3D>();
  private readonly mats = new Map<string, WorldMaterial>();
  private readonly night: THREE.ShaderMaterial[] = [];
  rooms!: Record<'office' | HallId | FloorId | 'lift' | 'out', Room>;
  view: View = 'office';
  at: FloorId = 'f9';
  /** 0 = shut .. 1 = open, and where they are going. */
  gate = 0;
  gateWant = 0;
  door = 0;
  doorWant = 0;
  private gateLeaves: THREE.Object3D[] = [];
  private doorLeaves: THREE.Object3D[] = [];
  readonly wings = new THREE.Group();
  /** Turn of the revolving door (rad), and its speed. */
  turn = 0;
  spin = 0.5;
  /** How bright each part is (1 = as baked). */
  readonly gain: Record<'off' | 'hall' | 'cab' | 'floor', number> = { off: 1, hall: 1, cab: 1, floor: 1 };

  async load(): Promise<void> {
    if (this.baked) return;
    this.baked = await loadBaked('office', SIGNS, 2048);
    const d = this.baked.json.data;
    this.lift = d.LIFT as OfficeWorld['lift'];
    this.land = d.LAND as Box;
    this.lobby = d.LOBBY as Box;
    this.floorZ = d.FLOOR_Z as Record<string, number>;
    let s = 0;
    for (const leg of d.PATH as Leg[]) {
      const L = leg.kind === 'line' ? leg.L : 5 * Math.abs(leg.a1 - leg.a0);
      this.legs.push({ ...leg, L, s0: s });
      s += L;
    }
    this.length = s;
    this.assemble();
    this.links();
  }

  // ---------------------------------------------------------------- meshes

  private mat(id: string): WorldMaterial {
    let m = this.mats.get(id);
    if (!m) {
      m = this.baked.material.clone();
      m.uniforms.uMap = this.baked.material.uniforms.uMap;
      m.uniforms.uTime = worldTime;
      this.mats.set(id, m);
    }
    return m;
  }

  private assemble(): void {
    const b = this.baked;
    const put = (id: string, chunk: string, area: string, z = 0): THREE.Group => {
      const g = b.piece(chunk, this.mat(area), true);
      for (const c of g.children) c.position.z = -z;
      this.parts.set(id, g);
      this.group.add(g);
      return g;
    };
    put('off', 'off', 'off');
    for (const h of HALLS) put(h, h, 'hall');
    put('cab', 'cab', 'cab');
    for (const f of FLOORS) put(f, f, 'floor', this.floorZ[f] ?? 0);
    put('out', 'out', 'floor', this.floorZ.f1);
    const l = this.lift;
    const panel = new THREE.ShaderMaterial({
      vertexShader: NIGHT_VERT, fragmentShader: PANEL_FRAG,
      uniforms: { uGain: this.mat('cab').uniforms.uGain, uLo: { value: new THREE.Vector3(l.X0 + 0.15, 0, l.Z0) }, uHi: { value: new THREE.Vector3(l.X1, l.H, l.Z1) } },
    });
    const back = [l.X1 - 0.004, l.Z0 + 0.25, l.Z1 - 0.25] as const;
    this.parts.get('cab')!.add(quadMesh([[[back[0], 0.7, back[1]], [back[0], 0.7, back[2]], [back[0], 2.35, back[2]], [back[0], 2.35, back[1]], [-1, 0, 0]]], panel));
    // ---- the night behind the windows
    const night = (high: number, inside = new THREE.Color(0.8, 0.86, 1)): THREE.ShaderMaterial => {
      const m = new THREE.ShaderMaterial({ vertexShader: NIGHT_VERT, fragmentShader: NIGHT_FRAG, side: THREE.DoubleSide, uniforms: { uTime: worldTime, uHigh: { value: high }, uIn: { value: inside } } });
      this.night.push(m);
      return m;
    };
    const Z = 8.62;
    const wins = b.json.data.offWins as [number, number, number, number][];
    const office = quadMesh(wins.map(([x0, x1, y0, y1]): Quad => [[x1, y0, Z], [x0, y0, Z], [x0, y1, Z], [x1, y1, Z], [0, 0, -1]]), night(31));
    this.parts.get('off')!.add(office);
    const br = b.json.data.bridge as { x: number; z0: number; L: number; W: number; y0: number; y1: number };
    const sides: Quad[] = [];
    for (const s of [-1, 1]) {
      const x = br.x + s * (br.W + 0.01);
      const [a, c] = s > 0 ? [br.z0, br.z0 + br.L] : [br.z0 + br.L, br.z0];
      sides.push([[x, br.y0, a], [x, br.y0, c], [x, br.y1, c], [x, br.y1, a], [-s, 0, 0]]);
    }
    this.parts.get('hB')!.add(quadMesh(sides, night(31)));
    // the other side of the street, from the pavement
    const { Z0, Z1, X0, H } = this.lobby;
    const far = quadMesh([
      [[78, -3, 19], [78, -3, 2], [78, 34, 2], [78, 34, 19], [1, 0, 0]],
      // up and down the street, where the pavement ends
      [[X0, -3, 19], [78, -3, 19], [78, 34, 19], [X0, 34, 19], [0, 0, -1]],
      [[78, -3, 2], [X0, -3, 2], [X0, 34, 2], [78, 34, 2], [0, 0, 1]],
    ], night(0.4, new THREE.Color(0, 0, 0)));
    this.parts.get('out')!.add(far);
    // the front of the building we have just left: above the glass and beside it
    const front = new THREE.MeshBasicMaterial({ map: frontTexture(), transparent: true, side: THREE.DoubleSide, fog: false });
    this.parts.get('out')!.add(quadMesh([
      [[X0, H, 2], [X0, H, 19], [X0, 34, 19], [X0, 34, 2], [-1, 0, 0], [0, 0, 2, 2.3]],
      [[X0, -0.2, 2], [X0, -0.2, Z0], [X0, H, Z0], [X0, H, 2], [-1, 0, 0], [0, 0, 0.01, 0.01]],
      [[X0, -0.2, Z1], [X0, -0.2, 19], [X0, H, 19], [X0, H, Z1], [-1, 0, 0], [0, 0, 0.01, 0.01]],
    ], front));
    // ---- clear glass
    const glass = new THREE.MeshBasicMaterial({ map: glareTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pane = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): Quad => [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [0, 0, 1]];
    this.parts.get('off')!.add(quadMesh([
      ...[8.2, 9.75, 11.3].map((x) => pane(x, -4.9, x + 1.55, -4.9, 0.12, 2.6)),
      ...[16.4, 17.8, 19.2, 20.6, 22.0].map((x) => pane(x, -4.9, x + 1.4, -4.9, 0.12, 2.6)),
    ], glass));
    const fronts: Quad[] = [];
    for (let i = 0; i < 8; i += 1) {
      const a = Z0 + (i * (Z1 - Z0)) / 8;
      const c = Z0 + ((i + 1) * (Z1 - Z0)) / 8;
      if (Math.abs((a + c) / 2 - 10.5) > 1.6) fronts.push(pane(X0, a, X0, c, 0.05, 2.5));
      fronts.push(pane(X0, a, X0, c, 2.62, 4.2));
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) {
        const a0 = s * Math.PI * (0.29 + (i / 6) * 0.42);
        const a1 = s * Math.PI * (0.29 + ((i + 1) / 6) * 0.42);
        fronts.push(pane(X0 + Math.cos(a0) * 1.5, 10.5 + Math.sin(a0) * 1.5, X0 + Math.cos(a1) * 1.5, 10.5 + Math.sin(a1) * 1.5, 0.05, 2.45));
      }
    }
    this.parts.get('f1')!.add(quadMesh(fronts, glass));
    // ---- leaves
    const leaf = (id: ThingId, area: string, clear: boolean): THREE.Group => {
      const g = this.thing(id, this.mat(area));
      if (clear) g.add(quadMesh([pane(0, 0.06, 0, 1.14, 0.16, 2.1)], glass));
      const holder = new THREE.Group();
      holder.add(g);
      this.group.add(holder);
      return holder;
    };
    this.gateLeaves = [leaf('glassleaf', 'hall', true), leaf('glassleaf', 'hall', true)];
    this.doorLeaves = [leaf('liftleaf', 'cab', false), leaf('liftleaf', 'cab', false)];
    const w = this.thing('wings', this.mat('floor'));
    for (let i = 0; i < 4; i += 1) {
      const q = (i * Math.PI) / 2;
      const c = Math.cos(q);
      const s = Math.sin(q);
      w.add(quadMesh([pane(c * 0.04, -s * 0.04, c * 1.36, -s * 1.36, 0.14, 2.34)], glass));
    }
    this.wings.add(w);
    this.wings.position.set(X0, 0, 10.5);
    this.parts.get('f1')!.add(this.wings);
  }

  /** One of the loose things, standing at the origin and looking to +x. */
  thing(id: ThingId, material: THREE.Material = this.mat('cab')): THREE.Group {
    const [x, z] = this.baked.json.data[`at_${id}`] as [number, number];
    const g = this.baked.piece(id, material);
    for (const c of g.children) c.position.set(-x, 0, -z);
    const out = new THREE.Group();
    out.add(g);
    return out;
  }

  // ---------------------------------------------------------------- rooms

  private links(): void {
    const b = this.baked;
    const rooms = { office: b.room('office', 'office'), lift: b.room('office-lift', 'office-lift'), out: b.room('office-out', 'office-out') } as OfficeWorld['rooms'];
    for (const h of HALLS) rooms[h] = b.room(`office-${h}`, `office-${h}`);
    for (const f of FLOORS) rooms[f] = b.room(`office-${f}`, `office-${f}`);
    this.rooms = rooms;
    const [g0, g1] = (b.json.data.OFF as { DOOR: [number, number] }).DOOR;
    linkRooms(rooms.office, 'maxX', rooms.hA, g0, g1, 'door', () => this.gate > 0.6);
    linkRooms(rooms.hA, 'maxZ', rooms.hB, 65, 69);
    linkRooms(rooms.hB, 'maxX', rooms.hC, 38.5, 42.5);
    linkRooms(rooms.hC, 'minZ', rooms.hD, 101, 105);
    linkRooms(rooms.hD, 'maxX', rooms.hE, 8.5, 12.5);
    linkRooms(rooms.hE, 'maxX', rooms.f9, 8.5, 12.5);
    const [d0, d1] = this.lift.DZ;
    for (const f of FLOORS) linkRooms(rooms[f], 'maxX', rooms.lift, d0, d1, 'door', () => this.at === f && this.door > 0.55, 2.15);
  }

  // ---------------------------------------------------------------- the way of the chair

  /** The place s metres along the corridor, u to the right of its middle. The same object every time. */
  way(s: number, u = 0, out: Way = this.spot): Way {
    const legs = this.legs;
    let k = 0;
    while (k + 1 < legs.length && s >= legs[k + 1].s0) k += 1;
    const l = legs[k];
    const t = s - l.s0;
    if (l.kind === 'line') {
      const dx = l.h === 0 ? 1 : 0;
      out.x = l.x + dx * t;
      out.z = l.z + l.h * t;
      out.yaw = l.h === 0 ? Math.PI / 2 : l.h > 0 ? 0 : Math.PI;
      out.bend = 0;
    } else {
      const sg = Math.sign(l.a1 - l.a0);
      const a = l.a0 + (sg * THREE.MathUtils.clamp(t, 0, l.L)) / 5;
      out.x = l.cx + Math.cos(a) * 5;
      out.z = l.cz + Math.sin(a) * 5;
      out.yaw = Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg);
      out.bend = sg / 5;
    }
    out.leg = k;
    // right of the heading
    out.x += -Math.cos(out.yaw) * u;
    out.z += Math.sin(out.yaw) * u;
    return out;
  }
  private readonly spot: Way = { x: 0, z: 0, yaw: 0, bend: 0, leg: 0 };

  /** The room of the corridor that place is in. */
  hallAt(x: number, z: number): Room {
    const r = this.rooms;
    for (const id of ['hE', 'hD', 'hC', 'hB', 'hA'] as const) if (x >= r[id].minX && x <= r[id].maxX && z >= r[id].minZ && z <= r[id].maxZ) return r[id];
    return x > 115 ? r.f9 : r.hA;
  }

  // ---------------------------------------------------------------- light

  /** The light on people at a place. */
  probe(x: number, z: number, room: Room, out: THREE.Color): THREE.Color {
    const id = room.id.slice(7);
    if (room.id === 'office') return this.baked.probe('office', x, z, out).multiplyScalar(this.gain.off);
    if (id === 'lift') return this.baked.probe('cab', x, z, out).multiplyScalar(this.gain.cab);
    if (id === 'out') return this.baked.probe('out', x, z + this.floorZ.f1, out);
    if (id in this.floorZ) return this.baked.probe(id, x, z + this.floorZ[id], out).multiplyScalar(this.gain.floor);
    if (id === 'f9') return this.baked.probe('f9', x, z, out);
    return this.baked.probe(id, x, z, out).multiplyScalar(this.gain.hall);
  }

  // ---------------------------------------------------------------- every frame

  show(view: View, at: FloorId = this.at): void {
    this.view = view;
    this.at = at;
  }

  update(dt: number, time: number, x: number, z: number): void {
    worldTime.value = time;
    const k = 1 - Math.exp(-dt * 7);
    this.gate += (this.gateWant - this.gate) * k;
    this.door += THREE.MathUtils.clamp(this.doorWant - this.door, -dt * 1.9, dt * 1.9);
    this.turn += this.spin * dt;
    this.wings.rotation.y = this.turn;
    for (const [i, l] of this.gateLeaves.entries()) {
      // hinged at the posts, opening away from the office
      l.position.set(36.02, 0, i === 0 ? -0.7 : 1.7);
      l.scale.z = i === 0 ? 1 : -1;
      l.rotation.y = (i === 0 ? 1 : -1) * this.gate * 1.75;
      l.visible = this.view === 'office' || (this.view === 'hall' && x < 70);
    }
    const mid = (this.lift.DZ[0] + this.lift.DZ[1]) / 2;
    const open = this.door * this.door * (3 - 2 * this.door);
    for (const [i, l] of this.doorLeaves.entries()) {
      l.position.set(122.15, 0, mid + (i === 0 ? -1.2 - open * 1.16 : 1.2 + open * 1.16));
      l.scale.z = i === 0 ? 1 : -1;
      l.visible = this.view !== 'office' && (this.view !== 'hall' || x > 60);
    }
    const v = this.view;
    const see = (id: string): boolean => {
      switch (id) {
        case 'off':
          return v === 'office' || (v === 'hall' && x < 66 && z < 8);
        case 'hA':
          return (v === 'office' && x > 6) || (v === 'hall' && z < 24 && x < 80);
        case 'hB':
          return v === 'hall' && x > 40 && x < 84;
        case 'hC':
          return v === 'hall' && z > 20;
        case 'hD':
          return v === 'hall' && x > 84;
        case 'hE':
          return (v === 'hall' && x > 98) || (v === 'lift' && this.at === 'f9');
        case 'f9':
          return (v === 'hall' && x > 98) || (v === 'lift' && this.at === 'f9');
        case 'cab':
          return (v === 'hall' && x > 98) || v === 'lift' || (v === 'lobby' && x > 100);
        case 'f1':
          return v === 'lobby' || (v === 'lift' && this.at === 'f1');
        case 'out':
          return v === 'lobby' || (v === 'lift' && this.at === 'f1');
        default:
          return v === 'lift' && this.at === id;
      }
    };
    for (const [id, g] of this.parts) g.visible = see(id);
    for (const [id, m] of this.mats) (m.uniforms.uGain.value as THREE.Color).setScalar(this.gain[id as 'off'] ?? 1);
  }

  /** What a sign says now. */
  write(slot: string, text: string): void {
    if (this.said.get(slot) === text) return;
    this.said.set(slot, text);
    this.baked.signs.write(slot, text);
  }
  private readonly said = new Map<string, string>();
}
