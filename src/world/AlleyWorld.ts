import * as THREE from 'three';
import { halo, loadBaked, worldTime, type Baked, type SignStyle, type WorldMaterial } from './Baked';
import { linkRooms, type Room } from './Rooms';
import { AlleySky, Rain, Steam, type SteamSource } from './AlleyAir';
import { keyUi } from '../ui/keys';

/**
 * The food alley at night: baked light like the other places, and on top of it the things that make a wet
 * street: a ground that mirrors the signs (sharp in the puddles, smeared where it is only damp), rain, steam
 * and halos. The mirror is a second, small picture of the alley from below the ground, taken right before the
 * ground is drawn.
 */
export type AlleyRoomId = 'alley-1' | 'alley-2' | 'alley-2n' | 'alley-2s' | 'alley-3' | 'alley-4' | 'alley-5' | 'alley-6';
const ROOMS: AlleyRoomId[] = ['alley-1', 'alley-2', 'alley-2n', 'alley-2s', 'alley-3', 'alley-4', 'alley-5', 'alley-6'];

const box = (bg: string, ink: string, lit = 1.12, more: Partial<SignStyle> = {}): SignStyle => ({ bg, ink, lit, pad: 0.1, ...more });
export const SIGNS: Record<string, SignStyle> = {
  bR: box('#d8332a', '#fff3da'), vR: box('#d8332a', '#fff3da', 1.12, { col: true }),
  bY: box('#ffc62e', '#b3201c', 1.1), vY: box('#ffc62e', '#b3201c', 1.1, { col: true }),
  bW: box('#f4f1e8', '#1d2a55', 1.02), vW: box('#f4f1e8', '#1d2a55', 1.02, { col: true }),
  bB: box('#1f5fd0', '#ffffff', 1.2), vB: box('#1f5fd0', '#ffffff', 1.2, { col: true }),
  bG: box('#159a55', '#f6ffe0', 1.15), vG: box('#159a55', '#f6ffe0', 1.15, { col: true }),
  bP: box('#e0368f', '#fff2fb', 1.15), vP: box('#e0368f', '#fff2fb', 1.15, { col: true }),
  bO: box('#f07a1e', '#fff6e0', 1.12), vO: box('#f07a1e', '#fff6e0', 1.12, { col: true }),
  bC: box('#0fa8b8', '#f2ffff', 1.15), vC: box('#0fa8b8', '#f2ffff', 1.15, { col: true }),
  bK: box('#1a1420', '#ff8fd0', 1.25, { glow: true }), vK: box('#1a1420', '#ff8fd0', 1.25, { glow: true, col: true }),
  neonP: box('#1b1022', '#ff74c8', 1.5, { glow: true }),
  neonC: box('#0c1622', '#63ecff', 1.5, { glow: true }),
  arch: box('#2a1512', '#ffd34a', 1.4, { glow: true }),
  winD: { bg: null, ink: '#7c2a22', lit: 0.9, pad: 0.06 },
  winL: { bg: null, ink: '#c9d4e6', lit: 0.5, pad: 0.06 },
  menu: { bg: '#f3ead2', ink: '#a5241c', lit: 0.78, pad: 0.1 },
  paperred: { bg: '#efe7d2', ink: '#c62f2a', lit: 0.62, edge: '#c62f2a' },
  paper: { bg: '#efe9d8', ink: '#2a2622', lit: 0.55 },
  tent: { bg: null, ink: '#fff0c8', lit: 1.1, pad: 0.04 },
  led: { bg: '#140d08', ink: '#ff9d3a', lit: 1.35, glow: true },
  floor: { bg: null, ink: 'rgba(214,222,240,0.5)', lit: 0.4 },
  taxi: { bg: '#fff2cc', ink: '#23262e', lit: 1.2 },
  cabFree: { bg: '#2a0a08', ink: '#ff5a44', lit: 1.5, glow: true },
  cabBusy: { bg: '#081226', ink: '#6db4ff', lit: 1.5, glow: true },
};

/** Every pot and grill: x, y, z, size, strength. */
const STEAM: SteamSource[] = [[21.4, 1.25, 3.05, 0.85, 0.34], [20.9, 1.25, 3.05, 0.7, 0.26], [117.5, 1.25, 49.35, 0.85, 0.34], [39.4, 1.25, -3.7, 0.8, 0.3], [45.4, 1.25, -3.7, 0.8, 0.3], [64.4, 1.25, -3.7, 0.9, 0.32], [66, 1.25, -3.7, 0.7, 0.26]];

/** Objects the ground mirrors. */
export const MIRRORED = 3;
const MIRROR_W = 640;

const HALO_VERT = /* glsl */ `
attribute vec4 aAt;    // place, size
attribute vec4 aTint;  // colour, strength
attribute float aTall;
varying vec2 vUv;
varying vec3 vC;
uniform vec4 uSee;     // x and z of the eyes, how far, gain
void main() {
  vUv = uv;
  vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
  float d = length(aAt.xz - uSee.xy);
  float k = smoothstep(uSee.z, uSee.z * 0.55, d);
  vC = aTint.rgb * aTint.a * k * uSee.w * exp(-d * 0.011);
  // a little toward the eyes, off the thing it belongs to
  mv.xyz *= 1.0 - min(0.4 / max(0.6, -mv.z), 0.25);
  mv.xy += position.xy * vec2(aAt.w, aAt.w * aTall) * step(0.001, k);
  gl_Position = projectionMatrix * mv;
}
`;
const HALO_FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
varying vec3 vC;
void main() {
  gl_FragColor = vec4(vC * texture2D(uTex, vUv).a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** What the ground adds to the shader of every baked world. */
const WET_HEAD = /* glsl */ `
uniform sampler2D uRefl;
uniform mat4 uReflM;
uniform float uWet;
uniform float uDrops;
uniform float uMirror;
uniform vec3 uFlat;
`;
const WET_FUNC = /* glsl */ `
// rings of rain drops, as a slope
vec2 rings(vec2 p, float t) {
  vec2 n = vec2(0.0);
  for (int k = 0; k < 2; k += 1) {
    float fk = float(k);
    vec2 q = p * (2.4 + fk * 1.5) + fk * 17.3;
    vec2 id = floor(q);
    float h = h21(id + fk * 5.0);
    float at = t * (0.8 + h * 0.6) + h * 7.0;
    float a = fract(at);
    vec2 c = id + 0.28 + 0.44 * vec2(h21(id + 3.1 + floor(at)), h21(id + 8.7 + floor(at)));
    vec2 d = q - c;
    float l = length(d) + 1e-4;
    float r = l - a * 0.5;
    n += d / l * sin(r * 46.0) * smoothstep(0.12, 0.0, abs(r)) * (1.0 - a);
  }
  return n;
}
// where water stands: 0 only damp .. 1 a puddle
float puddle(vec2 p) {
  float a = vn(p * 0.42 + 3.0) * 0.62 + vn(p * 1.15) * 0.28 + vn(p * 3.4) * 0.1;
  return smoothstep(0.52, 0.6, a);
}
void main() {`;
const WET_BODY = /* glsl */ `
  float pud = puddle(vW.xz) * step(0.5, n.y);
  vec3 col = c * L * mix(0.92, 0.42, pud);
  {
    vec3 V = vW - cameraPosition;
    float dist = length(V);
    V /= dist;
    float graze = 1.0 - max(0.0, -V.y);
    float fres = 0.055 + 0.945 * graze * graze * graze * graze;
    float near = smoothstep(17.0, 3.0, dist);
    // damp ground: small bumps of the asphalt; puddles: flat, with rings
    vec2 grain = vec2(vn(vW.xz * 26.0), vn(vW.xz * 26.0 + 19.0)) - 0.5;
    vec2 slope = mix(grain * 0.05, rings(vW.xz, uTime) * 0.035 * near * uDrops + grain * 0.004, pud);
    vec4 pr = uReflM * vec4(vW, 1.0);
    vec2 uv = pr.xy / pr.w + slope * vec2(0.8, 1.5) * clamp(9.0 / dist, 0.25, 1.0);
    float rough = mix(1.0, 0.1, pud);
    vec3 r = vec3(0.0);
    float sum = 0.0;
    for (int i = -3; i <= 3; i += 1) {
      float f = float(i);
      float g = 1.0 - abs(f) * 0.24;
      r += textureLod(uRefl, uv + vec2(0.0, f * rough * 0.026), rough * 2.2 + abs(f) * rough * 0.5).rgb * g;
      sum += g;
    }
    r /= sum;
    // without a mirror (phones) the ground still shines a little in the colour of the light on it
    r = mix(L * 0.5 + uFlat, r, uMirror);
    float sheen = mix(0.62 + 0.5 * vn(vW.xz * 1.7), 1.0, pud);
    col = col * (1.0 - fres * 0.4) + r * fres * sheen * uWet;
  }`;

class Mirror {
  readonly target = new THREE.WebGLRenderTarget(MIRROR_W, 360, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 });
  readonly matrix = new THREE.Matrix4();
  private readonly eye = new THREE.PerspectiveCamera();
  private busy = false;
  private readonly size = new THREE.Vector2();
  private readonly at = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly rot = new THREE.Matrix4();

  constructor() {
    this.eye.layers.set(MIRRORED);
  }

  /** The alley from below the ground (plane y = 0), as `camera` would see it in still water. */
  take(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.busy || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    this.busy = true;
    const cur = renderer.getRenderTarget();
    renderer.getDrawingBufferSize(this.size);
    const h = Math.max(64, Math.round((MIRROR_W * this.size.y) / Math.max(1, this.size.x)));
    const w = this.size.y > this.size.x ? 360 : MIRROR_W;
    const hh = this.size.y > this.size.x ? Math.round((w * this.size.y) / this.size.x) : h;
    if (this.target.width !== w || this.target.height !== hh) this.target.setSize(w, hh);
    const e = this.eye;
    this.at.setFromMatrixPosition(camera.matrixWorld);
    this.rot.extractRotation(camera.matrixWorld);
    this.to.set(0, 0, -1).applyMatrix4(this.rot).add(this.at);
    e.position.set(this.at.x, -this.at.y, this.at.z);
    e.up.set(0, 1, 0).applyMatrix4(this.rot);
    e.up.y = -e.up.y;
    e.lookAt(this.to.x, -this.to.y, this.to.z);
    e.updateMatrixWorld();
    e.projectionMatrix.copy((camera as THREE.PerspectiveCamera).projectionMatrix);
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrix.multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
    // nothing under the ground may stand in the way: the near plane becomes the ground itself
    this.clip.setFromNormalAndCoplanarPoint(this.up, this.zero).applyMatrix4(e.matrixWorldInverse);
    const c = this.clip;
    const m = e.projectionMatrix.elements;
    this.v.set((Math.sign(c.normal.x) + m[8]) / m[0], (Math.sign(c.normal.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    this.p.set(c.normal.x, c.normal.y, c.normal.z, c.constant);
    this.p.multiplyScalar(2 / this.p.dot(this.v));
    m[2] = this.p.x;
    m[6] = this.p.y;
    m[10] = this.p.z + 1 - 0.003;
    m[14] = this.p.w;
    const shadow = renderer.shadowMap.autoUpdate;
    const auto = scene.matrixWorldAutoUpdate;
    renderer.shadowMap.autoUpdate = false;
    scene.matrixWorldAutoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, e);
    scene.matrixWorldAutoUpdate = auto;
    renderer.shadowMap.autoUpdate = shadow;
    renderer.setRenderTarget(cur);
    this.busy = false;
  }
  private readonly p = new THREE.Vector4();
  private readonly v = new THREE.Vector4();
  private readonly clip = new THREE.Plane();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly zero = new THREE.Vector3();
}

export class AlleyWorld {
  readonly group = new THREE.Group();
  baked!: Baked;
  material!: WorldMaterial;
  readonly rooms = {} as Record<AlleyRoomId, Room>;
  readonly rain = new Rain();
  readonly steam = new Steam();
  readonly sky = new AlleySky();
  private readonly pieces = new Map<string, THREE.Group>();
  private readonly mirror = new Mirror();
  private floor!: THREE.ShaderMaterial;
  private halos!: THREE.Mesh;
  /** 1 = all lamps on, 0 = power cut. */
  power = 1;
  /** Lightning, 0..1. */
  flash = 0;
  /** The way out of the square and what else may be shut. */
  exitOpen = false;
  /** A mirror in the ground (not on phones). */
  mirrored = true;

  async load(): Promise<void> {
    if (this.baked) return;
    // a phone draws the alley once, not twice
    if (keyUi.touch) this.mirrored = false;
    this.baked = await loadBaked('alley', SIGNS, 2048);
    this.material = this.baked.material;
    for (const id of ['a', 'b', 'c1', 'c2', 'd', 'e', 'f']) {
      const g = this.baked.piece(id);
      for (const o of g.children) o.layers.enable(MIRRORED);
      this.pieces.set(id, g);
      this.group.add(g);
    }
    this.makeFloor();
    this.makeHalos();
    this.group.add(this.sky.mesh, this.rain.group, this.steam.mesh);
    this.steam.set(STEAM);
    this.steam.mesh.visible = true;
    this.sky.mesh.layers.enable(MIRRORED);
    this.makeRooms();
  }

  private makeFloor(): void {
    const base = this.material;
    const m = base.clone();
    // the clock, the light and the lamps are those of everything else
    for (const k of ['uMap', 'uTime', 'uGain', 'uGlow', 'uLamp']) m.uniforms[k] = base.uniforms[k];
    m.uniforms.uRefl = { value: this.mirror.target.texture };
    m.uniforms.uReflM = { value: this.mirror.matrix };
    m.uniforms.uWet = { value: 1 };
    m.uniforms.uDrops = { value: 1 };
    m.uniforms.uMirror = { value: 1 };
    m.uniforms.uFlat = { value: new THREE.Color(0.02, 0.025, 0.05) };
    const put = (src: string, a: string, b: string): string => {
      if (!src.includes(a)) throw new Error(`alley ground: ${a}`);
      return src.replace(a, b);
    };
    let f = put(m.fragmentShader, 'uniform vec3 uShine;', `uniform vec3 uShine;${WET_HEAD}`);
    f = put(f, 'void main() {', WET_FUNC);
    f = put(f, 'vec3 col = c * L;', WET_BODY);
    m.fragmentShader = f;
    this.floor = m;
    const g = this.baked.piece('floor', m);
    const mesh = g.children[0] as THREE.Mesh;
    mesh.frustumCulled = false;
    // before everything else that is drawn, so that the picture of it is there in time
    mesh.renderOrder = -10;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (this.mirrored && camera.layers.isEnabled(0)) this.mirror.take(renderer, scene as THREE.Scene, camera);
    };
    this.pieces.set('floor', g);
    this.group.add(g);
  }

  /** All halos of the alley in one go. */
  private makeHalos(): void {
    const list = this.baked.json.glows.filter((g) => ['a', 'b', 'c1', 'c2', 'd', 'e', 'f'].includes(g.chunk));
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.setIndex(q.index);
    geo.setAttribute('position', q.attributes.position);
    geo.setAttribute('uv', q.attributes.uv);
    const at = new Float32Array(list.length * 4);
    const tint = new Float32Array(list.length * 4);
    const tall = new Float32Array(list.length);
    const c = new THREE.Color();
    list.forEach((g, i) => {
      at.set([...g.p, g.s], i * 4);
      c.set(g.c);
      tint.set([c.r, c.g, c.b, g.a], i * 4);
      tall[i] = (g.sy ?? g.s) / g.s;
    });
    geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
    geo.setAttribute('aTall', new THREE.InstancedBufferAttribute(tall, 1));
    geo.instanceCount = list.length;
    this.halos = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTex: { value: halo() }, uSee: { value: new THREE.Vector4(0, 0, 78, 1) } },
    }));
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 5;
    this.halos.layers.enable(MIRRORED);
    this.group.add(this.halos);
  }

  private makeRooms(): void {
    for (const id of ROOMS) this.rooms[id] = this.baked.room(id, id);
    const r = this.rooms;
    linkRooms(r['alley-1'], 'maxX', r['alley-2'], -3.3, 3.3, 'portal', undefined, 9);
    linkRooms(r['alley-2'], 'minZ', r['alley-2n'], 55, 60, 'portal', undefined, 9);
    linkRooms(r['alley-2'], 'maxZ', r['alley-2s'], 55, 60, 'portal', undefined, 9);
    linkRooms(r['alley-2'], 'maxX', r['alley-3'], -5.2, 4.4, 'portal', undefined, 9);
    linkRooms(r['alley-3'], 'maxX', r['alley-4'], 41.6, 50, 'portal', undefined, 9);
    linkRooms(r['alley-4'], 'maxX', r['alley-5'], 41.6, 50, 'portal', undefined, 9);
    linkRooms(r['alley-5'], 'maxX', r['alley-6'], 50.6, 54.5, 'portal', () => this.exitOpen, 9);
    // the stage is a step up for everybody
    const [x0, x1, z0, z1, h] = this.baked.json.data.stage as number[];
    r['alley-5'].floorAt = (x, z) => (x > x0 && x < x1 && z > z0 && z < z1 ? h : 0);
  }

  /** One of the loose things, standing at the origin. */
  thing(id: string): THREE.Group {
    const [x, z] = this.baked.json.data[`at_${id}`] as [number, number];
    const g = this.baked.piece(id);
    for (const c of g.children) {
      c.position.set(-x, 0, -z);
      c.layers.enable(MIRRORED);
    }
    for (const d of this.baked.json.glows) {
      if (d.chunk !== id) continue;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: d.c, opacity: d.a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(d.p[0] - x, d.p[1], d.p[2] - z);
      s.scale.set(d.s, d.sy ?? d.s, 1);
      s.layers.enable(MIRRORED);
      g.add(s);
    }
    return g;
  }

  /** The light where somebody stands. */
  probe(x: number, z: number, out: THREE.Color): THREE.Color {
    const id = x < 36 ? 'a' : x < 74 ? (z < -5.2 || z > 4.4 ? 'b2' : 'b') : x < 82 ? 'c' : x < 126 ? 'd' : x < 150 ? 'e' : 'f';
    return this.baked.probe(id, x, z, out).multiplyScalar(0.12 + 0.88 * this.power).addScalar(this.flash * 0.9);
  }

  /** (x, z) = the eyes. */
  update(x: number, z: number, time: number, dt: number): void {
    worldTime.value = time;
    const see = (id: string, on: boolean): void => {
      this.pieces.get(id)!.visible = on;
    };
    // round a corner nothing is seen
    const south = z > 8;
    see('a', x < 86 && !south);
    see('b', x < 86 && z < 26);
    see('c1', x < 86);
    see('c2', x > 70 && x < 128);
    see('d', x > 73 && x < 151 && z > 12);
    see('e', x > 76 && z > 26);
    see('f', x > 124);
    const gain = this.power + this.flash * 2.2;
    const g = this.material.uniforms.uGain.value as THREE.Color;
    g.setRGB(0.1 + gain * 0.9, 0.11 + gain * 0.89, 0.16 + gain * 0.84 + this.flash * 0.6);
    this.material.uniforms.uLamp.value = 0;
    this.baked.signs.dim(0.06 + 0.94 * this.power);
    (this.halos.material as THREE.ShaderMaterial).uniforms.uSee.value.set(x, z, 78, this.power);
    this.floor.uniforms.uMirror.value = this.mirrored ? 1 : 0;
    this.sky.update(time, this.flash);
    this.rain.update(time, dt);
    this.steam.update(time);
  }
}
