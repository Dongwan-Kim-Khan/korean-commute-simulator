import * as THREE from 'three';
import { SKY_ORDER } from './Baked';

/** What hangs in the air over the food alley: rain and its splashes, steam from every pot, the sky over the roofs. */

function instanced(count: number, size: number, name = 'aSeed'): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.setIndex(q.index);
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  const seed = new Float32Array(count * size);
  let r = 4321.7;
  for (let i = 0; i < seed.length; i += 1) {
    r = (r * 16807) % 2147483647;
    seed[i] = r / 2147483647;
  }
  g.setAttribute(name, new THREE.InstancedBufferAttribute(seed, size));
  g.instanceCount = count;
  return g;
}

// ------------------------------------------------------------------ rain

/** Streaks that are always round the eyes: each keeps its place in the world and wraps from one side of the box to the other. */
const RAIN_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uBox;
uniform float uLong;
uniform float uNear;
varying vec2 vUv;
varying float vA;
void main() {
  vUv = uv;
  float s = 0.8 + 0.45 * aSeed.w;
  vec3 vel = vec3(-0.9, -9.5 * s, 0.5);
  vec3 p = aSeed.xyz * uBox + vel * uTime;
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  vec3 dir = normalize(vel);
  vec3 eye = cameraPosition - p;
  float d = length(eye);
  vec3 side = normalize(cross(dir, eye));
  // never thinner than what a pixel can show, but then paler
  float w = 0.0045 * (0.7 + aSeed.w * 0.6);
  float px = d * 0.0011;
  p += side * position.x * max(w, px) + dir * position.y * uLong * s;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vA = min(1.0, w / px) * smoothstep(uBox.x * 0.5, uBox.x * 0.25, d) * smoothstep(uNear, uNear + 1.15, d) * step(0.02, p.y);
}
`;
const RAIN_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
varying vec2 vUv;
varying float vA;
void main() {
  float a = vA * uAmount * (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
/** Drops arriving on the ground: a small crown that jumps up and is gone. */
const SPLASH_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uCam;
uniform float uSide;
varying vec2 vUv;
varying float vQ;
varying float vA;
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main() {
  vUv = uv;
  float at = uTime * (2.2 + aSeed.w) + aSeed.z * 9.0;
  float k = floor(at);
  vQ = fract(at);
  vec2 spot = vec2(h11(aSeed.x * 913.0 + k * 7.13), h11(aSeed.y * 517.0 + k * 3.71)) * uSide;
  spot = mod(spot - uCam.xz + uSide * 0.5, uSide) - uSide * 0.5 + uCam.xz;
  vec3 p = vec3(spot.x, 0.012, spot.y);
  float d = length(cameraPosition - p);
  float s = (0.05 + 0.07 * vQ) * (0.7 + aSeed.w * 0.7);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += (position.xy + vec2(0.0, 0.5)) * vec2(s * 1.7, s);
  gl_Position = projectionMatrix * mv;
  vA = smoothstep(uSide * 0.5, uSide * 0.2, d) * (1.0 - vQ);
}
`;
const SPLASH_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
varying vec2 vUv;
varying float vQ;
varying float vA;
void main() {
  vec2 p = vUv * 2.0 - vec2(1.0, 0.0);
  // two arms of water leaning out
  float arm = abs(abs(p.x) - (0.25 + p.y * 0.42));
  float a = smoothstep(0.16, 0.04, arm) * smoothstep(1.7, 0.2, p.y) + smoothstep(0.5, 0.1, length(p * vec2(1.0, 3.0))) * 0.5;
  a *= vA * uAmount;
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Rain {
  readonly group = new THREE.Group();
  private readonly fall: THREE.ShaderMaterial;
  private readonly hit: THREE.ShaderMaterial;
  private readonly splash: THREE.Mesh;
  /** No drop nearer to the eyes than this (inside a car). */
  set near(m: number) {
    this.fall.uniforms.uNear.value = m;
  }
  /** How much of it, eased: 0 under a roof .. 1. */
  want = 1;
  private now = 1;

  constructor(count = 950, drops = 240) {
    const uCam = { value: new THREE.Vector3() };
    this.fall = new THREE.ShaderMaterial({
      vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uCam, uBox: { value: new THREE.Vector3(22, 11, 22) }, uLong: { value: 0.42 }, uNear: { value: 0.25 }, uColor: { value: new THREE.Color('#b9c6ea') }, uAmount: { value: 0.4 } },
    });
    this.hit = new THREE.ShaderMaterial({
      vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uCam, uSide: { value: 17 }, uColor: { value: new THREE.Color('#c9d6f4') }, uAmount: { value: 0.55 } },
    });
    const rain = new THREE.Mesh(instanced(count, 4), this.fall);
    this.splash = new THREE.Mesh(instanced(drops, 4), this.hit);
    for (const m of [rain, this.splash]) {
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.group.add(m);
    }
    rain.onBeforeRender = (_r, _s, camera) => {
      uCam.value.setFromMatrixPosition(camera.matrixWorld);
      this.fall.uniformsNeedUpdate = true;
    };
  }

  update(time: number, dt: number): void {
    this.now += (this.want - this.now) * (1 - Math.exp(-dt * 4));
    this.fall.uniforms.uTime.value = time;
    this.hit.uniforms.uTime.value = time;
    this.fall.uniforms.uAmount.value = 0.4 * this.now;
    this.group.visible = this.now > 0.02;
  }
}

// ------------------------------------------------------------------ steam

const STEAM_VERT = /* glsl */ `
attribute vec4 aAt;     // place, size
attribute vec4 aTint;   // colour, strength
attribute vec2 aPhase;  // which puff of the source, how fast
uniform float uTime;
varying vec2 vUv;
varying vec4 vC;
varying float vR;
void main() {
  float q = fract(uTime * aPhase.y + aPhase.x);
  float s = aAt.w * (0.45 + q * 1.5);
  vec3 p = aAt.xyz;
  p.y += q * aAt.w * 2.6;
  p.x += sin(aPhase.x * 40.0 + q * 3.0) * 0.16 * aAt.w - q * 0.25 * aAt.w;
  p.z += cos(aPhase.x * 23.0 + q * 2.6) * 0.16 * aAt.w;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  float a = aPhase.x * 30.0 + q * 1.4;
  vec2 c = vec2(position.x * cos(a) - position.y * sin(a), position.x * sin(a) + position.y * cos(a));
  mv.xy += c * s;
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vR = aPhase.x * 17.0;
  vC = vec4(aTint.rgb, aTint.a * smoothstep(0.0, 0.18, q) * (1.0 - q) * smoothstep(0.7, 2.4, d) * smoothstep(60.0, 40.0, d));
}
`;
const STEAM_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vC;
varying float vR;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = smoothstep(1.0, 0.15, r + (n(p * 1.9 + vR) - 0.5) * 0.9) * vC.a;
  if (a < 0.006) discard;
  gl_FragColor = vec4(vC.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
/** x, y, z, size, strength, colour. */
export type SteamSource = [number, number, number, number, number, string?];

export class Steam {
  readonly mesh: THREE.Mesh;
  private readonly m: THREE.ShaderMaterial;
  private readonly per = 6;

  constructor() {
    this.m = new THREE.ShaderMaterial({ vertexShader: STEAM_VERT, fragmentShader: STEAM_FRAG, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  set(list: readonly SteamSource[]): void {
    const n = list.length * this.per;
    const g = instanced(n, 1);
    const at = new Float32Array(n * 4);
    const tint = new Float32Array(n * 4);
    const ph = new Float32Array(n * 2);
    const c = new THREE.Color();
    list.forEach(([x, y, z, size, k, color = '#ffd9ae'], i) => {
      c.set(color);
      for (let j = 0; j < this.per; j += 1) {
        const o = i * this.per + j;
        at.set([x, y, z, size], o * 4);
        tint.set([c.r, c.g, c.b, k], o * 4);
        ph.set([(j + ((i * 0.37) % 1)) / this.per, 0.2 / Math.sqrt(size)], o * 2);
      }
    });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 2));
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = n > 0;
  }

  update(time: number): void {
    this.m.uniforms.uTime.value = time;
  }
}

// ------------------------------------------------------------------ sky

const SKY_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;
/** Low rain clouds lit from below by the city, and the towers that stand behind the alley. */
const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFlash;
varying vec3 vD;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vD);
  float a = atan(d.z, d.x);
  float e = d.y / max(length(d.xz), 1e-3);
  vec2 q = d.xz / max(0.12, d.y + 0.22);
  float cl = n2(q * 1.4 + uTime * 0.02) * 0.55 + n2(q * 3.3 - uTime * 0.03) * 0.3 + n2(q * 8.0) * 0.15;
  vec3 low = vec3(0.2, 0.105, 0.19);
  vec3 mid = vec3(0.06, 0.062, 0.14);
  vec3 top = vec3(0.022, 0.03, 0.08);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.55, e));
  c = mix(c, top, smoothstep(0.5, 2.2, e));
  c *= 0.62 + 0.8 * cl;
  c += vec3(0.62, 0.7, 1.0) * uFlash * (0.25 + cl * 0.9);
  for (int k = 0; k < 3; k += 1) {
    float f = float(k) / 2.0;
    float n = mix(26.0, 11.0, f);
    float x = a * n + float(k) * 37.0;
    float id = floor(x) + float(k) * 91.0;
    float roof = mix(0.24, 0.34, f) * (0.35 + pow(h1(id), 1.6) * 1.9);
    float inX = abs(fract(x) - 0.5);
    float wide = 0.3 + 0.17 * h1(id + 4.0);
    if (e < roof && inX < wide) {
      c = mix(vec3(0.085, 0.066, 0.12), vec3(0.028, 0.032, 0.062), f) * (0.85 + 0.3 * h1(id + 3.0));
      vec2 w = vec2(fract(x) * mix(9.0, 13.0, f), (roof - e) * mix(130.0, 70.0, f));
      vec2 cell = floor(w);
      vec2 r = fract(w);
      float on = step(0.7, h2(cell + id * 3.1));
      float pane = step(0.2, r.x) * step(r.x, 0.82) * step(0.3, r.y) * step(r.y, 0.76);
      vec3 tone = mix(vec3(1.0, 0.7, 0.36), vec3(0.8, 0.9, 1.0), step(0.7, h2(cell * 1.7 + id)));
      c = mix(c, tone * mix(0.22, 0.55, f), on * pane);
      c += vec3(0.4, 0.46, 0.7) * uFlash * 0.4;
    }
    // the red lamp on the highest ones
    float hi = step(0.72, h1(id));
    vec2 g = vec2((fract(x) - 0.5) / n, (e - roof - 0.008)) * 260.0;
    c += vec3(1.0, 0.12, 0.08) * hi * exp(-dot(g, g) * 0.5) * (0.4 + 0.6 * step(0.5, fract(uTime * 0.5 + h1(id + 1.0))));
  }
  c = mix(c, vec3(0.05, 0.04, 0.075), smoothstep(0.05, -0.1, e));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class AlleySky {
  readonly mesh: THREE.Mesh;
  private readonly m: THREE.ShaderMaterial;

  constructor() {
    this.m = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } } });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), this.m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = SKY_ORDER;
  }

  update(time: number, flash: number): void {
    this.m.uniforms.uTime.value = time;
    this.m.uniforms.uFlash.value = flash;
  }
}
