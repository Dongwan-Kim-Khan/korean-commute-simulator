import * as THREE from 'three';
import { loadBaked, type Baked, type WorldMaterial } from './Baked';
import { linkRooms, makeRoom, type Room } from './Rooms';

/** The last train: cars out of baked pieces, the tunnel (or the river at night) running past the windows. */
export type CarKind = 'std' | 'open' | 'cab';
export const TRAIN = { L: 15.6, W: 1.6, H: 2.4, PITCH: 16.6, GATE: 0.56, GATE_H: 2.02 };
const WINS: [number, number][] = [[0.35, 1.65], [3.65, 6.75], [8.85, 11.95], [13.95, 15.25]];
const DOORS: [number, number][] = [[1.95, 3.25], [7.15, 8.45], [12.35, 13.65]];

export const GLASS_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vN;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const GLASS_FRAG = /* glsl */ `
uniform float uRun;
uniform float uSpeed;
uniform float uRiver;
uniform float uTime;
uniform vec3 uIn;
varying vec3 vW;
varying vec3 vN;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }

// what the lamps on the tunnel wall do at speed: a bright patch drawn out along the way
float lamp(float x, float every, float wide) {
  float d = abs(fract(x / every) - 0.5) * every;
  return smoothstep(wide + uSpeed * 0.045, 0.0, d);
}
vec3 tunnel(vec3 p, vec3 V) {
  float side = 2.75;
  float t = (side - abs(p.z)) / max(abs(V.z), 1e-3);
  vec3 q = p + V * min(t, 60.0);
  float x = q.x + uRun + (p.z > 0.0 ? 4.7 : 0.0);
  vec3 c = vec3(0.020, 0.022, 0.030) * (0.55 + 0.9 * n2(vec2(x * 0.22, q.y * 2.4)));
  // ribs and cables
  c *= 0.72 + 0.28 * smoothstep(0.0, 0.25 + uSpeed * 0.02, abs(fract(x / 3.2) - 0.5));
  for (int i = 0; i < 3; i += 1) c = mix(c, vec3(0.008), smoothstep(0.03, 0.012, abs(q.y - 0.85 - float(i) * 0.16)));
  float L = lamp(x, 11.0, 0.35);
  c += vec3(1.0, 0.86, 0.62) * L * smoothstep(0.1, 0.03, abs(q.y - 1.66)) * 2.0;
  c += vec3(1.0, 0.72, 0.42) * lamp(x, 11.0, 2.4) * exp(-abs(q.y - 1.66) * 1.9) * 0.2;
  // now and then a green exit lamp, on one side only
  if (p.z > 0.0) c += vec3(0.1, 0.8, 0.42) * lamp(x + 19.0, 132.0, 0.22) * smoothstep(0.09, 0.03, abs(q.y - 1.3)) * 0.8;
  return c * exp(-t * 0.018);
}
vec3 river(vec3 p, vec3 V) {
  float inv = 1.0 / max(abs(V.z), 1e-3);
  float X = V.x * inv, Y = V.y * inv;
  // sky: navy with the glow of the city along the banks
  vec3 sky = mix(vec3(0.115, 0.075, 0.095), vec3(0.012, 0.017, 0.05), smoothstep(-0.02, 0.5, Y));
  vec3 c = sky;
  float mir = Y < -0.035 ? 1.0 : 0.0;
  float yy = mir > 0.5 ? -0.07 - Y + 0.006 * sin(X * 90.0 + uTime * 1.7) + 0.004 * sin(X * 41.0 - uTime * 1.1) : Y;
  for (int k = 0; k < 2; k += 1) {
    float far = k == 0 ? 620.0 : 430.0;
    float bx = X * far + uRun * 0.9 + float(k) * 311.0;
    float wide = k == 0 ? 26.0 : 19.0;
    float id = floor(bx / wide);
    float tall = (18.0 + 62.0 * pow(h1(id + float(k) * 57.0), 2.2)) * (k == 0 ? 1.35 : 0.8);
    float h = yy * far + 22.0;
    float inX = abs(fract(bx / wide) - 0.5);
    if (h > 0.0 && h < tall && inX < 0.44) {
      vec2 w = vec2(fract(bx / wide) * wide / 3.2, h / 3.4);
      float on = step(0.52, h2(floor(w) + id * 7.0));
      vec2 f = fract(w);
      float pane = step(0.2, f.x) * step(0.28, f.y);
      vec3 tone = mix(vec3(1.0, 0.74, 0.4), vec3(0.8, 0.9, 1.0), step(0.7, h2(floor(w) * 1.7 + id)));
      c = mix(vec3(0.018, 0.022, 0.045) + vec3(0.02, 0.012, 0.01) * float(k), tone * 0.75, on * pane * (k == 0 ? 0.6 : 0.9));
    }
  }
  if (mir > 0.5) {
    c = c * vec3(0.42, 0.5, 0.62) + vec3(0.006, 0.01, 0.02);
    c += vec3(0.9, 0.7, 0.4) * 0.05 * smoothstep(0.75, 1.0, n2(vec2(X * 160.0, Y * 900.0 + uTime * 2.0)));
  }
  // the bridge itself: posts and a slanted girder close by, a lamp on every other post
  float t = (4.4 - abs(p.z)) * inv;
  vec3 q = p + V * t;
  float x = q.x + uRun;
  float blur = uSpeed * 0.018;
  float post = smoothstep(0.2 + blur, 0.12, abs(fract(x / 9.0) - 0.5) * 9.0);
  float slant = smoothstep(0.17 + blur, 0.08, abs(abs(fract(x / 9.0) - 0.5) * 9.0 - (q.y + 1.2) * 1.05));
  float rail = smoothstep(0.07, 0.04, abs(q.y - 0.72)) + smoothstep(0.12, 0.08, abs(q.y - 3.1));
  c = mix(c, vec3(0.03, 0.036, 0.05), clamp(max(max(post, slant) * step(q.y, 3.1), rail), 0.0, 1.0) * 0.93);
  c += vec3(1.0, 0.8, 0.5) * smoothstep(0.7 + blur * 2.0, 0.0, abs(fract(x / 18.0) - 0.5) * 18.0) * smoothstep(0.3, 0.0, abs(q.y - 2.75)) * 1.3;
  // snow driven past the glass
  for (int k = 0; k < 2; k += 1) {
    float d = 1.0 + float(k) * 1.3;
    vec3 s = p + V * d * inv;
    vec2 g = vec2((s.x + uRun * 1.4) * 1.1 / (1.0 + uSpeed * 0.05), s.y * 5.0 + uTime * 1.6 + s.x * 0.35);
    vec2 id = floor(g);
    float f = step(0.9, h2(id + float(k) * 31.0)) * smoothstep(0.5, 0.1, length((fract(g) - 0.5) * vec2(1.0, 2.2)));
    c += f * 0.4;
  }
  return c;
}
void main() {
  vec3 V = normalize(vW - cameraPosition);
  vec3 c;
  if (abs(vN.x) > 0.5) {
    // the driver's pane: down the tunnel
    vec3 q = vW;
    float tz = (V.z > 0.0 ? 2.6 - q.z : -2.6 - q.z) / (abs(V.z) < 1e-4 ? 1e-4 : V.z);
    float ty = (V.y > 0.0 ? 3.4 - q.y : -1.1 - q.y) / (abs(V.y) < 1e-4 ? 1e-4 : V.y);
    float t = min(tz, ty);
    vec3 p = q + V * t;
    float x = p.x + uRun;
    c = vec3(0.03, 0.032, 0.042) * (0.5 + 0.8 * n2(vec2(x * 0.25, tz < ty ? p.y * 2.0 : p.z * 2.0)));
    c *= 0.65 + 0.35 * smoothstep(0.1, 0.4, abs(fract(x / 3.2) - 0.5));
    if (ty < tz && V.y < 0.0) {
      float r = min(abs(abs(p.z) - 0.72), 1.0);
      c = mix(c, vec3(0.32, 0.34, 0.4), smoothstep(0.07, 0.03, r));
      c *= 0.8 + 0.4 * step(0.5, fract(x / 0.7));
    }
    if (tz < ty) {
      float d = abs(fract(x / 11.0) - 0.5) * 11.0;
      c += vec3(1.0, 0.84, 0.6) * smoothstep(0.7, 0.0, d) * smoothstep(0.24, 0.06, abs(p.y - 1.95)) * 2.4;
      c += vec3(1.0, 0.7, 0.4) * smoothstep(4.0, 0.0, d) * exp(-abs(p.y - 1.95) * 1.3) * 0.16;
    }
    c = mix(c, vec3(0.012, 0.014, 0.022), 1.0 - exp(-t * 0.028));
    // headlights
    c += vec3(0.5, 0.48, 0.4) * exp(-t * 0.09) * 0.12;
  } else c = mix(tunnel(vW, V), river(vW, V), uRiver);
  // the car's own lamps mirrored in the glass
  vec3 R = reflect(V, vN);
  float s = 0.0;
  if (R.y > 0.01) {
    vec2 h = vW.xz + R.xz * ((2.4 - vW.y) / R.y);
    s = smoothstep(0.2, 0.08, abs(abs(h.y) - 0.74));
  }
  float f = 0.05 + 0.95 * pow(1.0 - abs(dot(V, vN)), 4.0);
  c += uIn * (s * 0.75 + 0.06) * f;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface Car {
  index: number;
  kind: CarKind;
  x: number;
  room: Room;
  /** The way on to the next car (null at the front). */
  gate: Room | null;
  group: THREE.Group;
  leaf: THREE.Object3D | null;
  material: WorldMaterial;
  glass: THREE.ShaderMaterial;
  open: number;
  want: number;
  /** 1 = lamps on, 0 = black-out. */
  light: number;
  lightWant: number;
}

export class TrainWorld {
  readonly group = new THREE.Group();
  baked!: Baked;
  private readonly pool = new Map<CarKind, { group: THREE.Group; leaf: THREE.Object3D | null; material: WorldMaterial; glass: THREE.ShaderMaterial }[]>();
  readonly cars: Car[] = [];
  run = 0;
  speed = 20;
  river = 0;
  private lcd = '';
  /** The shut door behind the first car. */
  private tail: THREE.Object3D | null = null;
  /** The door that slides shut behind the player, and the car nobody leaves meanwhile. */
  private rear: THREE.Object3D | null = null;
  private sealed: Car | null = null;
  private rearOpen = 1;

  async load(): Promise<void> {
    if (this.baked) return;
    this.baked = await loadBaked('train');
    this.baked.material.uniforms.uStrip.value.set(TRAIN.H, 0, 0.13, 0.74);
    this.baked.material.uniforms.uLamp.value = 0.02;
  }

  /** One car's meshes, out of the drawer or new. */
  private take(kind: CarKind): { group: THREE.Group; leaf: THREE.Object3D | null; material: WorldMaterial; glass: THREE.ShaderMaterial } {
    const free = this.pool.get(kind)?.pop();
    if (free) return free;
    const material = this.baked.material.clone();
    material.uniforms.uMap = this.baked.material.uniforms.uMap;
    material.uniforms.uTime = this.baked.material.uniforms.uTime;
    const z0 = { std: 0, open: 30, cab: 60 }[kind];
    const group = new THREE.Group();
    const body = this.baked.piece(kind, material);
    body.position.z = -z0;
    group.add(body);
    // panes: one sheet per side, over the window holes and the glass of the doors
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    const sheet = (a: number[], b: number[], c: number[], d: number[], n: number[]): void => {
      const o = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      for (let i = 0; i < 4; i += 1) nor.push(...n);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    for (const s of [-1, 1]) {
      const add = (x0: number, x1: number, y0: number, y1: number, z: number): void => {
        if (s > 0) sheet([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], [0, 0, -1]);
        else sheet([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1]);
      };
      for (const [a, b] of WINS) add(a, b, 0.98, 1.84, s * (TRAIN.W + 0.01));
      for (const [a, b] of DOORS) add(a + 0.1, b - 0.1, 0.88, 1.74, s * (TRAIN.W + 0.06));
    }
    if (kind === 'cab') sheet([TRAIN.L + 0.01, 1.02, -1.38], [TRAIN.L + 0.01, 1.02, 0.3], [TRAIN.L + 0.01, 1.92, 0.3], [TRAIN.L + 0.01, 1.92, -1.38], [-1, 0, 0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const glass = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, side: THREE.DoubleSide,
      uniforms: { uRun: { value: 0 }, uSpeed: { value: 0 }, uRiver: { value: 0 }, uTime: this.baked.material.uniforms.uTime, uIn: { value: new THREE.Color(1, 0.96, 0.88) } },
    });
    group.add(new THREE.Mesh(g, glass));
    let leaf: THREE.Object3D | null = null;
    if (kind !== 'cab') {
      leaf = this.baked.piece('leaf', material);
      leaf.children.forEach((c) => c.position.set(0, 0, -90));
      const holder = new THREE.Group();
      holder.add(leaf);
      holder.position.x = TRAIN.L + 0.07;
      group.add(holder);
      leaf = holder;
    }
    this.group.add(group);
    return { group, leaf, material, glass };
  }

  /** Put car k in place. */
  add(index: number, kind: CarKind): Car {
    const parts = this.take(kind);
    const x = index * TRAIN.PITCH;
    parts.group.position.x = x;
    parts.group.visible = true;
    const room = this.baked.room(`car-${kind}`, `train-${index}`, x, 0);
    const car: Car = { index, kind, x, room, gate: null, ...parts, open: 0, want: 0, light: 1, lightWant: 1 };
    if (kind !== 'cab') {
      const g = TRAIN.GATE;
      car.gate = makeRoom(`train-${index}-gate`, { minX: x + TRAIN.L, maxX: x + TRAIN.PITCH, minZ: -g - 0.1, maxZ: g + 0.1 }, 0, TRAIN.GATE_H + 0.1);
      linkRooms(room, 'maxX', car.gate, -g, g, 'door', () => car.open > 0.7);
    }
    const before = this.cars.find((c) => c.index === index - 1);
    if (before?.gate) linkRooms(before.gate, 'maxX', room, -TRAIN.GATE, TRAIN.GATE, 'portal', () => this.sealed !== car || this.rearOpen > 0.7);
    if (!before) {
      if (!this.tail) {
        this.tail = new THREE.Group();
        const leaf = this.baked.piece('leaf', this.baked.material);
        leaf.children.forEach((c) => c.position.set(0, 0, -90));
        this.tail.add(leaf);
        this.group.add(this.tail);
      }
      this.tail.position.x = x - 0.07;
    }
    if (!this.rear) {
      this.rear = this.baked.piece('leaf', this.baked.material);
      this.rear.children.forEach((c) => c.position.set(0, 0, -90));
      const holder = new THREE.Group();
      holder.add(this.rear);
      this.rear = holder;
      this.rear.visible = false;
      this.group.add(this.rear);
    }
    this.cars.push(car);
    return car;
  }

  /** Nobody leaves this car by the back any more, until it is taken away. `now`: the door is shut already. True the first time. */
  seal(car: Car, now = false): boolean {
    const { rear } = this;
    if (!rear) return false;
    if (now) this.rearOpen = 0;
    if (this.sealed === car) return false;
    this.sealed = car;
    if (!now) this.rearOpen = 1;
    rear.visible = true;
    rear.position.set(car.x - 0.07, 0, this.rearOpen * 1.1);
    // in the light of the car it belongs to
    const leaf = rear.children[0]?.children[0];
    if (leaf instanceof THREE.Mesh) leaf.material = car.material;
    return true;
  }

  drop(car: Car): void {
    const i = this.cars.indexOf(car);
    if (i < 0) return;
    this.cars.splice(i, 1);
    car.group.visible = false;
    if (this.sealed === car) {
      this.sealed = null;
      if (this.rear) this.rear.visible = false;
    }
    const list = this.pool.get(car.kind) ?? [];
    list.push({ group: car.group, leaf: car.leaf, material: car.material, glass: car.glass });
    this.pool.set(car.kind, list);
    // nobody walks back into a car that is gone
    for (const c of this.cars) {
      for (const r of [c.room, c.gate]) if (r) r.openings.splice(0, r.openings.length, ...r.openings.filter((o) => o.next !== car.room && o.next !== car.gate));
    }
  }

  clear(): void {
    for (const c of [...this.cars]) this.drop(c);
  }

  /** What the screens over the doors say. */
  screen(text: string): void {
    if (text === this.lcd) return;
    this.lcd = text;
    this.baked.signs.write('lcd', text);
  }

  /** No door opens now: there is a film on. */
  hold = false;
  update(dt: number, time: number): void {
    this.run += this.speed * dt;
    // sines and hashes in the shader want small numbers
    if (this.run > 19800) this.run -= 19800;
    this.baked.material.uniforms.uTime.value = time;
    if (this.sealed && this.rear) {
      this.rearOpen *= Math.exp(-dt * 9);
      this.rear.position.z = this.rearOpen * 1.1;
    }
    for (const c of this.cars) {
      if (!this.hold || c.want < c.open) c.open += (c.want - c.open) * (1 - Math.exp(-dt * 9));
      if (c.leaf) c.leaf.position.z = c.open * 1.1;
      c.light += (c.lightWant - c.light) * (1 - Math.exp(-dt * 14));
      const l = c.light;
      // black-out: the emergency lamp leaves a dull red
      (c.material.uniforms.uGain.value as THREE.Color).setRGB(0.05 + l * 0.95, 0.022 + l * 0.978, 0.022 + l * 0.978);
      const u = c.glass.uniforms;
      u.uRun.value = this.run;
      u.uSpeed.value = this.speed;
      u.uRiver.value = this.river;
      (u.uIn.value as THREE.Color).setRGB(1, 0.96, 0.88).multiplyScalar(0.08 + 0.92 * l);
    }
  }
}
