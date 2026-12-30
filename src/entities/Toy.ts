import * as THREE from 'three';

/**
 * The toy look shared by people, hands and small props: smooth shapes, a soft wrap light, a sky / ground
 * ambient and a warm rim along the outline. No scene lights, no shadow maps, no textures: one cheap program
 * whatever the place, lit by a handful of colours that the game eases from place to place.
 *
 * Vertices are packed small (24 bytes): normal as int8, colour as sqrt-encoded uint8 with a glow amount in
 * alpha, and two bone numbers with a blend weight for puppets.
 */

export const BONES = 19;

export interface ToyLight {
  uSky: { value: THREE.Color };
  uGround: { value: THREE.Color };
  uKey: { value: THREE.Color };
  uKeyDir: { value: THREE.Vector3 };
  uRim: { value: THREE.Color };
}

export interface ToyMood {
  sky: string;
  ground: string;
  key: string;
  rim: string;
  /** Strength of sky + ground, key and rim. */
  amb: number;
  keyK: number;
  rimK: number;
  dir: [number, number, number];
}

export function makeToyLight(): ToyLight {
  return {
    uSky: { value: new THREE.Color(0.8, 0.8, 0.85) },
    uGround: { value: new THREE.Color(0.35, 0.3, 0.3) },
    uKey: { value: new THREE.Color(0.7, 0.65, 0.55) },
    uKeyDir: { value: new THREE.Vector3(0.35, 0.8, 0.45).normalize() },
    uRim: { value: new THREE.Color(0.5, 0.4, 0.3) },
  };
}

/** Everybody and everything in the world. */
export const worldToy = makeToyLight();
/** The first-person hands: camera space, so their key always comes from the upper left. */
export const handToy = makeToyLight();

const MOODS = {
  /** Night street: navy air, warm shop light from the side. */
  street: { sky: '#b3bbf0', ground: '#75606a', key: '#ffd3a4', rim: '#ffb474', amb: 0.72, keyK: 0.62, rimK: 0.75, dir: [-0.35, 0.6, -0.72] },
  sunset: { sky: '#b9b4e0', ground: '#8a6a5c', key: '#ffc48e', rim: '#ffcf9e', amb: 0.8, keyK: 0.8, rimK: 0.5, dir: [0.7, 0.4, -0.6] },
  /** Bus cabin: one warm strip in the roof. */
  bus: { sky: '#fff8ef', ground: '#84727e', key: '#fff0dc', rim: '#ffe7c4', amb: 0.78, keyK: 0.42, rimK: 0.34, dir: [0.1, 0.95, 0.25] },
  subway: { sky: '#f4f6ff', ground: '#807c90', key: '#fff8ee', rim: '#e4ecff', amb: 0.78, keyK: 0.42, rimK: 0.36, dir: [0.15, 0.95, 0.3] },
} satisfies Record<string, ToyMood>;

export type MoodName = keyof typeof MOODS;

const tmp = new THREE.Color();
const tmpV = new THREE.Vector3();

/** Ease a light toward a mood (k = 1 sets it). */
export function easeMood(light: ToyLight, mood: ToyMood | MoodName, k: number, gain = 1, rimGain = 1, dir?: [number, number, number]): void {
  const m: ToyMood = typeof mood === 'string' ? (MOODS[mood] as ToyMood) : mood;
  light.uSky.value.lerp(tmp.set(m.sky).multiplyScalar(m.amb * gain), k);
  light.uGround.value.lerp(tmp.set(m.ground).multiplyScalar(m.amb * gain), k);
  light.uKey.value.lerp(tmp.set(m.key).multiplyScalar(m.keyK * gain), k);
  light.uRim.value.lerp(tmp.set(m.rim).multiplyScalar(m.rimK * gain * rimGain), k);
  const d = dir ?? m.dir;
  light.uKeyDir.value.lerp(tmpV.set(d[0], d[1], d[2]).normalize(), k).normalize();
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aCol;
varying vec3 vN;
varying vec4 vC;
varying vec3 vW;
#ifdef PUPPET
  uniform mat4 uBones[${BONES}];
  attribute vec4 aBone;
#endif
#ifdef CHROMA
  varying vec4 vP;
#endif
void main() {
  vC = vec4(aCol.rgb * aCol.rgb, aCol.a);
  #ifdef PUPPET
    mat4 A = uBones[int(aBone.x + 0.5)];
    mat4 B = uBones[int(aBone.y + 0.5)];
    float w = aBone.z / 255.0;
    vec3 wp = mix((A * vec4(position, 1.0)).xyz, (B * vec4(position, 1.0)).xyz, w);
    vN = normalize(mix(mat3(A) * normal, mat3(B) * normal, w));
  #else
    vec4 lp = vec4(position, 1.0);
    vec3 ln = normal;
    #ifdef USE_INSTANCING
      lp = instanceMatrix * lp;
      ln = mat3(instanceMatrix) * ln;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC.rgb *= instanceColor;
    #endif
    vec3 wp = (modelMatrix * lp).xyz;
    vN = normalize(mat3(modelMatrix) * ln);
  #endif
  vW = wp;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #ifdef CHROMA
    vP = gl_Position;
  #endif
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 diffuse;
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uRim;
uniform vec3 uLocal;
uniform vec4 uHit;
uniform float opacity;
varying vec3 vN;
varying vec4 vC;
varying vec3 vW;
#ifdef CHROMA
  varying vec4 vP;
  uniform sampler2D uSheet;
  uniform vec4 uBox;
  uniform float uCell;
  uniform float uGhost;
#endif
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  #ifdef CHROMA
    // not there: only the light along the outline gives them away
    if (uGhost > 0.01 && 1.0 - max(dot(N, V), 0.0) < uGhost * 0.8) discard;
  #endif
  #ifdef DOUBLE_SIDED
    if (dot(N, V) < 0.0) N = -N;
  #endif
  vec3 base = vC.rgb * diffuse;
  float up = N.y * 0.5 + 0.5;
  // the light wraps round the form instead of cutting off at 90 degrees
  float wrap = smoothstep(-0.55, 1.0, dot(N, uKeyDir));
  vec3 light = mix(uGround, uSky, up * up * (3.0 - 2.0 * up)) + uKey * wrap + uLocal * (0.35 + 0.65 * up);
  // a little of the colour bounces inside the form: shadows stay saturated, not grey
  vec3 c = base * light;
  c += base * base * uKey * 0.22 * (1.0 - wrap);
  float f = 1.0 - max(dot(N, V), 0.0);
  float rim = f * f * f * (0.3 + 0.7 * up);
  c += (uRim + uLocal * 0.6) * rim * (0.35 + 0.65 * base);
  c = mix(c, base * 1.35, vC.a);
  #ifdef CHROMA
    // green is where the picture goes
    if (vC.g - max(vC.r, vC.b) > 0.22) {
      vec2 q = clamp((vP.xy / vP.w - uBox.xy) / uBox.zw * 0.5 + 0.5, 0.004, 0.996);
      vec3 pic = texture2D(uSheet, (vec2(mod(uCell, 3.0), 1.0 - floor(uCell / 3.0)) + q) / vec2(3.0, 2.0)).rgb;
      c = pic * (0.82 + 0.3 * wrap) + rim * 0.25;
    }
    c = mix(c, vec3(0.75, 1.0, 0.85), uGhost * 0.8);
  #endif
  c = mix(c, uHit.rgb, uHit.a);
  gl_FragColor = vec4(c, opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface ToyOpts {
  puppet?: boolean;
  color?: THREE.ColorRepresentation;
  light?: ToyLight;
  double?: boolean;
  transparent?: boolean;
  opacity?: number;
  fog?: boolean;
}

export function toyMaterial(opts: ToyOpts = {}): THREE.ShaderMaterial {
  const light = opts.light ?? worldToy;
  const defines: Record<string, string> = {};
  if (opts.puppet) defines.PUPPET = '';
  if (opts.double) defines.DOUBLE_SIDED = '';
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    fog: opts.fog !== false,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    transparent: opts.transparent ?? false,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      diffuse: { value: new THREE.Color(opts.color ?? '#ffffff') },
      opacity: { value: opts.opacity ?? 1 },
      uLocal: { value: new THREE.Color(0, 0, 0) },
      uHit: { value: new THREE.Vector4(1, 1, 1, 0) },
      // shared by reference: one set of colours lights everything that was made with it
      uSky: light.uSky,
      uGround: light.uGround,
      uKey: light.uKey,
      uKeyDir: light.uKeyDir,
      uRim: light.uRim,
      ...(opts.puppet ? { uBones: { value: new Float32Array(BONES * 16) } } : {}),
    },
  });
  return m;
}

/**
 * Pure green on this one is cut out and a picture shows there instead (크로마키): cell `uCell` of a sheet of 3 x 2, laid over
 * the box `uBox` of the screen (middle and half size, -1..1), whatever the body does. `uGhost` 1 = hardly there at all.
 */
export interface Chroma {
  uSheet: { value: THREE.Texture };
  uBox: { value: THREE.Vector4 };
  uCell: { value: number };
  uGhost: { value: number };
}
export function chroma(m: THREE.ShaderMaterial, sheet: THREE.Texture): Chroma {
  const u: Chroma = { uSheet: { value: sheet }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uCell: { value: 0 }, uGhost: { value: 0 } };
  m.defines.CHROMA = '';
  Object.assign(m.uniforms, u);
  m.needsUpdate = true;
  return u;
}

/** One tinted material per colour for loose props (they are all the same program). */
const tinted = new Map<string, THREE.ShaderMaterial>();
export function toyTint(color: string): THREE.ShaderMaterial {
  let m = tinted.get(color);
  if (!m) {
    m = toyMaterial({ color });
    tinted.set(color, m);
  }
  return m;
}
/** White tint: for geometry that carries its own colours. */
export const TOY = toyMaterial();
export const TOY_DOUBLE = toyMaterial({ double: true });

export type Weight = (x: number, y: number, z: number) => number;
/** Which two bones a vertex hangs on, and how much of the second: writes [a, b, w] into out. */
export type Skinner = (x: number, y: number, z: number, out: [number, number, number]) => void;

/**
 * Collects coloured primitives into one packed buffer. Every vertex belongs to bone `a`, or is shared with
 * bone `b` by `weight` (0 = all a, 1 = all b).
 */
export class Sink {
  private cap = 4096;
  private n = 0;
  private pos = new Float32Array(this.cap * 3);
  private nor = new Int8Array(this.cap * 4);
  private col = new Uint8Array(this.cap * 4);
  private bone = new Uint8Array(this.cap * 4);
  private idx: number[] = [];
  private idxMinor: number[] = [];
  private minor = false;
  private readonly nm = new THREE.Matrix3();
  private readonly v = new THREE.Vector3();
  private readonly c = new THREE.Color();

  private grow(need: number): void {
    if (this.n + need <= this.cap) return;
    while (this.n + need > this.cap) this.cap *= 2;
    const copy = <T extends Float32Array | Int8Array | Uint8Array>(old: T, make: T): T => {
      make.set(old as never);
      return make;
    };
    this.pos = copy(this.pos, new Float32Array(this.cap * 3));
    this.nor = copy(this.nor, new Int8Array(this.cap * 4));
    this.col = copy(this.col, new Uint8Array(this.cap * 4));
    this.bone = copy(this.bone, new Uint8Array(this.cap * 4));
  }

  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4 | null = null, a = 0, b = a, weight: Weight | null = null, glow = 0): this {
    const p = g.attributes.position;
    const nn = g.attributes.normal;
    const count = p.count;
    this.grow(count);
    const base = this.n;
    this.c.set(color);
    const r = Math.round(Math.sqrt(THREE.MathUtils.clamp(this.c.r, 0, 1)) * 255);
    const gg = Math.round(Math.sqrt(THREE.MathUtils.clamp(this.c.g, 0, 1)) * 255);
    const bb = Math.round(Math.sqrt(THREE.MathUtils.clamp(this.c.b, 0, 1)) * 255);
    const gl = Math.round(THREE.MathUtils.clamp(glow, 0, 1) * 255);
    if (m) this.nm.getNormalMatrix(m);
    const v = this.v;
    for (let i = 0; i < count; i += 1) {
      const k = base + i;
      v.fromBufferAttribute(p, i);
      if (m) v.applyMatrix4(m);
      this.pos[k * 3] = v.x;
      this.pos[k * 3 + 1] = v.y;
      this.pos[k * 3 + 2] = v.z;
      const w = weight ? THREE.MathUtils.clamp(weight(v.x, v.y, v.z), 0, 1) : 0;
      this.bone[k * 4] = a;
      this.bone[k * 4 + 1] = b;
      this.bone[k * 4 + 2] = Math.round(w * 255);
      v.fromBufferAttribute(nn, i);
      if (m) v.applyMatrix3(this.nm);
      v.normalize();
      this.nor[k * 4] = Math.round(v.x * 127);
      this.nor[k * 4 + 1] = Math.round(v.y * 127);
      this.nor[k * 4 + 2] = Math.round(v.z * 127);
      this.col[k * 4] = r;
      this.col[k * 4 + 1] = gg;
      this.col[k * 4 + 2] = bb;
      this.col[k * 4 + 3] = gl;
    }
    // a mirrored part (negative scale) turns inside out: flip its triangles back
    const flip = m !== null && m.determinant() < 0;
    const out = this.minor ? this.idxMinor : this.idx;
    if (g.index) {
      const ix = g.index;
      for (let i = 0; i < ix.count; i += 3) {
        const x = base + ix.getX(i);
        const y = base + ix.getX(i + 1);
        const z = base + ix.getX(i + 2);
        if (flip) out.push(x, z, y);
        else out.push(x, y, z);
      }
    } else {
      for (let i = 0; i < count; i += 3) {
        if (flip) out.push(base + i, base + i + 2, base + i + 1);
        else out.push(base + i, base + i + 1, base + i + 2);
      }
    }
    this.n += count;
    return this;
  }

  /** Same as add, for small detail that far people are drawn without (it goes last in the index). */
  fine(...args: Parameters<Sink['add']>): this {
    this.minor = true;
    this.add(...args);
    this.minor = false;
    return this;
  }

  /** Like add, with the bones chosen vertex by vertex. */
  skinned(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4 | null, skin: Skinner, glow = 0): this {
    const base = this.n;
    this.add(g, color, m, 0, 0, null, glow);
    const out: [number, number, number] = [0, 0, 0];
    for (let k = base; k < this.n; k += 1) {
      skin(this.pos[k * 3], this.pos[k * 3 + 1], this.pos[k * 3 + 2], out);
      this.bone[k * 4] = out[0];
      this.bone[k * 4 + 1] = out[1];
      this.bone[k * 4 + 2] = Math.round(THREE.MathUtils.clamp(out[2], 0, 1) * 255);
    }
    return this;
  }

  get size(): number {
    return this.n;
  }

  build(puppet: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, this.n * 4), 4, true));
    if (puppet) g.setAttribute('aBone', new THREE.BufferAttribute(this.bone.slice(0, this.n * 4), 4));
    const main = this.idx.length;
    const all = this.idxMinor.length > 0 ? this.idx.concat(this.idxMinor) : this.idx;
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(all), 1) : new THREE.BufferAttribute(new Uint16Array(all), 1));
    /** Index count without the small detail (setDrawRange for far people). */
    g.userData.main = main;
    return g;
  }
}

/** A loose prop from coloured primitives, in the toy look. */
export function toyMesh(parts: [THREE.BufferGeometry, THREE.ColorRepresentation, number?][], material: THREE.Material = TOY): THREE.Mesh {
  const s = new Sink();
  for (const [g, c, glow] of parts) {
    s.add(g, c, null, 0, 0, null, glow ?? 0);
    g.dispose();
  }
  return new THREE.Mesh(s.build(false), material);
}

/** Bone matrices of a puppet, relative to where each bone was when the skin was made. */
export function writeBones(bones: readonly THREE.Object3D[], rest: ArrayLike<number>, out: Float32Array): void {
  for (let i = 0; i < bones.length; i += 1) {
    const e = bones[i].matrixWorld.elements;
    const x = rest[i * 3];
    const y = rest[i * 3 + 1];
    const z = rest[i * 3 + 2];
    const o = i * 16;
    for (let j = 0; j < 12; j += 1) out[o + j] = e[j];
    out[o + 12] = e[12] - (e[0] * x + e[4] * y + e[8] * z);
    out[o + 13] = e[13] - (e[1] * x + e[5] * y + e[9] * z);
    out[o + 14] = e[14] - (e[2] * x + e[6] * y + e[10] * z);
    out[o + 15] = 1;
  }
}

/** One skinned mesh over a handful of plain Object3D joints (arms, legs, the boss's coat…). */
export function makeRig(geometry: THREE.BufferGeometry, bones: THREE.Object3D[], rest: number[], material: THREE.ShaderMaterial): THREE.Mesh {
  const arr = new Float32Array(BONES * 16);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => {
    writeBones(bones, rest, arr);
    material.uniforms.uBones.value = arr;
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}

/** A sphere squared off toward a box: palms, bags, cushions, soap-bar shapes. e = 1 sphere, ~0.35 almost a box. */
export function softBox(w: number, h: number, d: number, e = 0.5, segs = 16): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, segs, Math.max(6, Math.round(segs * 0.7)));
  const p = g.attributes.position;
  const f = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setXYZ(i, (f(x) * w) / 2, (f(y) * h) / 2, (f(z) * d) / 2);
  }
  g.computeVertexNormals();
  // the seam of the sphere is two columns of vertices: give both the same normal
  const n = g.attributes.normal;
  const row = segs + 1;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let r = 0; r < p.count / row; r += 1) {
    a.fromBufferAttribute(n, r * row).add(b.fromBufferAttribute(n, r * row + segs)).normalize();
    n.setXYZ(r * row, a.x, a.y, a.z);
    n.setXYZ(r * row + segs, a.x, a.y, a.z);
  }
  return g;
}
