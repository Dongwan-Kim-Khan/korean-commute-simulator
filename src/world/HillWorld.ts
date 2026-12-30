import * as THREE from 'three';
import { loadBaked, SKY_ORDER, worldTime, type Baked, type SignStyle, type WorldMaterial } from './Baked';
import { Snowfall } from './Snowfall';

/**
 * The snow hill: pieces of road (lanes) laid end to end, each falling and swinging its own way, and loose
 * things standing on it. x runs down the hill; a place on the road is (x, u): u = metres to the side of the
 * middle line.
 */
export interface Lane {
  L: number;
  half: number;
  dz: number;
  z0: number;
  kind: 'street' | 'park' | 'market' | 'tunnel' | 'flat' | 'end';
  h: number[];
  f: number[];
}
export interface Piece {
  id: string;
  lane: Lane;
  x0: number;
  y0: number;
  z0: number;
  group: THREE.Group;
}
/** The road at some x. */
export interface Spot {
  /** Height of the ground and of the middle line, and how they change per metre. */
  y: number;
  z: number;
  dy: number;
  dz: number;
  half: number;
  piece: Piece;
}

export const SIGNS: Record<string, SignStyle> = {
  stop: { bg: '#1f5fa8', ink: '#ffffff', lit: 0.95 },
  name: { bg: '#e9edf0', ink: '#1d2a44', lit: 0.95, col: true },
  led: { bg: '#15110d', ink: '#ff9d3a', lit: 1.25 },
  paperred: { bg: '#f7f2e6', ink: '#c62f2a', lit: 0.95, edge: '#c62f2a' },
  warn: { bg: '#f3c22f', ink: '#1f2126', lit: 0.8, edge: '#1f2126' },
  warnbar: { bg: '#f3c22f', ink: '#1f2126', lit: 0.8 },
  park: { bg: '#2f7d57', ink: '#ffffff', lit: 0.8 },
  shopR: { bg: '#c93a34', ink: '#fff6e0', lit: 1.12 },
  shopB: { bg: '#2f68ad', ink: '#ffffff', lit: 1.1 },
  shopY: { bg: '#f2b632', ink: '#7a1f1a', lit: 1.08 },
  shopG: { bg: '#2f8a5f', ink: '#ffffff', lit: 1.1 },
  shopP: { bg: '#b8478f', ink: '#ffffff', lit: 1.1 },
  shopW: { bg: '#f4eee0', ink: '#3a2c22', lit: 1.05 },
};

const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;
/** Snow clouds over a town in a valley: rows of houses with lit windows, thinner and paler with distance. */
const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uDown;   // 0 at the top of the hill .. 1 at the bottom
varying vec3 vD;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vD);
  float a = atan(d.z, d.x);
  float e = d.y / max(length(d.xz), 1e-3);
  vec3 low = vec3(0.235, 0.135, 0.135);
  vec3 mid = vec3(0.075, 0.075, 0.155);
  vec3 top = vec3(0.022, 0.032, 0.085);
  float cl = n2(vec2(a * 5.0 + uTime * 0.004, e * 6.0)) * 0.6 + n2(vec2(a * 13.0, e * 17.0)) * 0.4;
  vec3 c = mix(low, mid, smoothstep(-0.02, 0.24, e + (cl - 0.5) * 0.09));
  c = mix(c, top, smoothstep(0.2, 0.85, e));
  // the hills on the far side
  float ridge = 0.035 + 0.045 * n2(vec2(a * 3.0, 2.0)) + 0.02 * n2(vec2(a * 9.0, 5.0));
  c = mix(c, vec3(0.055, 0.052, 0.098), smoothstep(0.004, -0.004, e - ridge));
  // the town in rows, far to near
  for (int k = 0; k < 6; k += 1) {
    float f = float(k) / 5.0;
    float base = mix(0.012, -0.2 + 0.09 * uDown, f * f * 0.75 + f * 0.25);
    float n = mix(150.0, 34.0, f);
    float x = a * n + float(k) * 37.0;
    float id = floor(x) + float(k) * 91.0;
    float tall = mix(0.012, 0.075, f) * (0.45 + pow(h1(id), 2.5) * 2.2);
    float inX = abs(fract(x) - 0.5);
    float roof = base + tall;
    vec3 wall = mix(vec3(0.125, 0.088, 0.12), vec3(0.03, 0.034, 0.066), pow(f, 0.7));
    if (e < roof && inX < 0.47) {
      c = wall * (0.85 + 0.3 * h1(id + 3.0));
      vec2 w = vec2(fract(x) * mix(4.0, 7.0, h1(id + 9.0)), (roof - e) * mix(620.0, 175.0, f));
      vec2 cell = floor(w);
      vec2 q = fract(w);
      float on = step(0.56, h2(cell + id * 3.1));
      float pane = step(0.24, q.x) * step(q.x, 0.8) * step(0.3, q.y) * step(q.y, 0.78);
      vec3 tone = mix(vec3(1.0, 0.68, 0.32), vec3(0.95, 0.9, 0.78), step(0.72, h2(cell * 1.7 + id)));
      c = mix(c, tone * mix(0.24, 0.95, f * f * 0.6 + f * 0.4), on * pane);
      // snow on the roof
      c = mix(c, vec3(0.5, 0.56, 0.72) * mix(0.55, 0.75, f), smoothstep(mix(0.0016, 0.0045, f), 0.0, roof - e));
    } else if (e < base) c = mix(c, vec3(0.05, 0.05, 0.09), 0.65);
    // lamps along the streets between them
    float lx = a * n * 1.7 + float(k) * 11.0;
    vec2 g = vec2(fract(lx) - 0.5, (e - base + 0.004) * mix(240.0, 66.0, f));
    float s = step(0.42, h1(floor(lx) + float(k) * 17.0));
    c += vec3(1.0, 0.62, 0.28) * s * exp(-dot(g, g) * mix(70.0, 90.0, f)) * 0.9;
  }
  c = mix(c, vec3(0.05, 0.052, 0.095), smoothstep(-0.16, -0.5, e));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class HillWorld {
  readonly group = new THREE.Group();
  baked!: Baked;
  readonly pieces: Piece[] = [];
  private lanes: Record<string, Lane> = {};
  private at_ = 0;
  private readonly sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 40, 24),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: worldTime, uDown: { value: 0 } } }),
  );
  private readonly spot: Spot = { y: 0, z: 0, dy: 0, dz: 0, half: 3, piece: null as unknown as Piece };
  material!: WorldMaterial;
  private readonly snow = new Snowfall();
  private falling = 0.9;

  constructor() {
    this.sky.frustumCulled = false;
    this.sky.renderOrder = SKY_ORDER;
  }

  async load(): Promise<void> {
    if (this.baked) return;
    this.baked = await loadBaked('hill', SIGNS, 1024);
    this.material = this.baked.material;
    this.lanes = this.baked.json.data.lanes as Record<string, Lane>;
    this.group.add(this.sky, this.snow.points);
  }

  /** Lay the way: names of lanes, top to bottom. */
  lay(course: string[]): void {
    for (const p of this.pieces) p.group.removeFromParent();
    this.pieces.length = 0;
    this.at_ = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    for (const id of course) {
      const lane = this.lanes[id];
      const group = this.baked.piece(id, this.baked.material, true);
      for (const c of group.children) c.position.z = -lane.z0;
      group.position.set(x, y, z);
      this.group.add(group);
      this.pieces.push({ id, lane, x0: x, y0: y, z0: z, group });
      x += lane.L;
      y += lane.h[lane.h.length - 1];
      z += lane.dz;
    }
  }

  get length(): number {
    const p = this.pieces[this.pieces.length - 1];
    return p.x0 + p.lane.L;
  }

  piece(x: number): Piece {
    const ps = this.pieces;
    let i = this.at_;
    while (i + 1 < ps.length && x >= ps[i + 1].x0) i += 1;
    while (i > 0 && x < ps[i].x0) i -= 1;
    this.at_ = i;
    return ps[i];
  }

  /** The road at x. The same object every time: read it at once. */
  road(x: number, out: Spot = this.spot): Spot {
    const p = this.piece(x);
    const { h, f, L } = p.lane;
    const n = h.length - 1;
    const read = (a: number[], q: number): number => {
      const t = Math.max(0, Math.min(n - 1e-6, (q / L) * n));
      const i = Math.floor(t);
      const o = a[i] + (a[i + 1] - a[i]) * (t - i);
      // past the ends it goes on as it was
      return q < 0 ? o + ((a[1] - a[0]) * n * q) / L : q > L ? o + ((a[n] - a[n - 1]) * n * (q - L)) / L : o;
    };
    const t = x - p.x0;
    out.y = p.y0 + read(h, t);
    out.z = p.z0 + read(f, t);
    out.dy = (read(h, t + 0.35) - read(h, t - 0.35)) / 0.7;
    out.dz = (read(f, t + 0.8) - read(f, t - 0.8)) / 1.6;
    out.half = p.lane.half;
    out.piece = p;
    return out;
  }

  /** One of the loose things, standing at the origin. */
  thing(id: string, material: THREE.Material = this.material): THREE.Group {
    const [x, z] = this.baked.json.data[`at_${id}`] as [number, number];
    const g = this.baked.piece(id, material);
    for (const c of g.children) c.position.set(-x, 0, -z);
    return g;
  }

  /** Light on people at a place. */
  probe(x: number, z: number, out: THREE.Color): THREE.Color {
    const p = this.piece(x);
    return this.baked.probe(p.id, x - p.x0, z - p.z0 + p.lane.z0, out);
  }

  /** Only what is near is drawn. */
  update(x: number, time: number): void {
    worldTime.value = time;
    for (const p of this.pieces) p.group.visible = p.x0 + p.lane.L > x - 60 && p.x0 < x + 185;
    // none of it under the railway
    const here = this.pieces.length > 0 ? this.piece(x) : null;
    const roof = here?.lane.kind === 'tunnel' && x - here.x0 > 5 && x - here.x0 < 27;
    this.falling += ((roof ? 0 : 0.9) - this.falling) * 0.16;
    this.snow.update(time, this.falling);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uDown.value = Math.min(1, x / Math.max(1, this.length));
  }
}
