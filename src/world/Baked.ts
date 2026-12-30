import * as THREE from 'three';
import { makeRoom, type Box2, type Rail, type Room, type Seat, type Stuff } from './Rooms';
import { REST, unpack, type Unpacked } from './unpack';

/**
 * A world whose light was traced beforehand (assets_src/worlds/bake.mjs): drawn without a single lamp, as
 * paint × stored light, so a room full of soft shadows costs as much as a plain one. One program for all of
 * them; patterns (tiles, bricks, planks, snow…) are drawn in the shader from the place of the pixel.
 */
interface Chunk {
  id: string;
  v: [number, number];
  i: [number, number];
  lo: [number, number, number];
  hi: [number, number, number];
}
interface SignDef {
  p: [number, number, number];
  w: number;
  h: number;
  yaw: number;
  text: string;
  chunk: string;
  style?: string;
  slot?: string;
  pitch?: number;
  flat?: boolean;
}
interface GlowDef {
  p: [number, number, number];
  s: number;
  c: string;
  a: number;
  chunk: string;
  flat?: boolean;
  sy?: number;
}
export interface Mark {
  x: number;
  z: number;
  yaw: number;
  [k: string]: unknown;
}
interface RoomDef {
  id: string;
  box: [number, number, number, number];
  floor: number;
  ceil: number | null;
  space?: string;
  solids: { b: [number, number, number, number]; top?: number; stuff?: Stuff; base?: number; stand?: number | false }[];
  rails: [number, number, number, number, number][];
  seats: { p: [number, number, number]; yaw: number; to: [number, number]; pink?: boolean; bench?: boolean }[];
  z0?: number;
}
interface ProbeDef {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  nx: number;
  nz: number;
  rgb: string;
}
export interface BakedJson {
  name: string;
  range: number;
  lm: [number, number];
  verts: number;
  chunks: Chunk[];
  rooms: RoomDef[];
  signs: SignDef[];
  glows: GlowDef[];
  marks: Record<string, Mark[]>;
  probes: ProbeDef[];
  data: Record<string, unknown>;
  /** Which words the picture <name>.signs.webp holds (SignBoard.code). */
  board?: string;
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aPaint;
attribute vec4 aLight;
attribute vec4 aMap;
attribute vec4 aKind;
varying vec4 vPaint;
varying vec4 vLight;
varying vec2 vMap;
varying vec3 vP;
varying vec3 vW;
flat varying vec4 vKind;
void main() {
  // paint is stored as seen (sRGB); light as a square root
  vPaint = vec4(pow(aPaint.rgb, vec3(2.2)), aPaint.a);
  vLight = aLight;
  // two numbers of two bytes each
  vMap = vec2(aMap.x + aMap.y * 256.0, aMap.z + aMap.w * 256.0) * (255.0 / 65535.0);
  vKind = aKind;
  vP = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;
uniform float uRange;
uniform vec3 uGain;
uniform float uTime;
uniform float uGlow;
uniform float uLamp;   // how much of the lamps stays on when the light is turned down
uniform vec4 uStrip;   // lamps overhead for the shine on floors: height, spacing (0 = lines), half width, offset
uniform vec3 uShine;
varying vec4 vPaint;
varying vec4 vLight;
varying vec2 vMap;
varying vec3 vP;
varying vec3 vW;
flat varying vec4 vKind;

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// a line every 1.0, softened to the size of a pixel (no shimmer far away)
float gridLine(float x, float w) {
  float fw = fwidth(x) + 1e-5;
  float d = abs(fract(x - 0.5) - 0.5);
  return (1.0 - smoothstep(w, w + fw * 1.2, d)) * clamp(1.4 - fw * 2.2, 0.0, 1.0);
}

void main() {
  vec3 L = vLight.a > 0.5 ? texture2D(uMap, vMap).rgb : vLight.rgb;
  L = L * L * uRange * uGain;
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  vec3 an = abs(n);
  vec2 q = an.y > an.x && an.y > an.z ? vP.xz : an.x > an.z ? vec2(vP.z, vP.y) : vP.xy;
  vec3 c = vPaint.rgb;
  float gloss = vKind.y / 255.0;
  int k = int(vKind.x + 0.5);
  if (k == 1) {
    // square tiles
    vec2 t = q * 2.5;
    float line = max(gridLine(t.x, 0.02), gridLine(t.y, 0.02));
    c *= 0.95 + 0.09 * h21(floor(t));
    c = mix(c, c * 0.62, line * 0.75);
    gloss *= 1.0 - line;
  } else if (k == 2) {
    // bricks, every other row half a brick over
    vec2 t = q * vec2(4.6, 13.0);
    float row = floor(t.y);
    t.x += mod(row, 2.0) * 0.5;
    float line = max(gridLine(t.x, 0.03), gridLine(t.y, 0.07));
    c *= 0.86 + 0.26 * h21(vec2(floor(t.x), row));
    c = mix(c, vec3(0.42, 0.38, 0.35) * 0.6, line * 0.6);
  } else if (k == 3) {
    vec2 t = q * vec2(0.8, 7.0);
    float row = floor(t.y);
    t.x += h21(vec2(row, 3.0));
    float line = max(gridLine(t.x, 0.004), gridLine(t.y, 0.035));
    c *= 0.88 + 0.2 * h21(vec2(floor(t.x), row)) + 0.06 * sin(q.x * 34.0 + row * 9.0 + sin(q.x * 9.0) * 2.0);
    c = mix(c, c * 0.45, line * 0.8);
  } else if (k == 4) {
    float s = vn(q * 38.0) * 0.5 + vn(q * 90.0) * 0.5;
    c *= 0.84 + 0.3 * s + 0.12 * (vn(q * 0.9) - 0.5);
  } else if (k == 5) {
    // carpet tiles, turned a quarter each time
    vec2 t = q * 2.0;
    vec2 id = floor(t);
    float turn = mod(id.x + id.y, 2.0);
    float rib = sin((turn > 0.5 ? q.x : q.y) * 220.0);
    float fw = fwidth(q.x) + fwidth(q.y);
    c *= 0.95 + 0.05 * turn + 0.07 * rib * clamp(1.0 - fw * 55.0, 0.0, 1.0) + 0.05 * (h21(id) - 0.5);
  } else if (k == 6) {
    // snow: soft dunes, blue in the hollows, a few sparks
    float d = vn(q * 1.4) * 0.6 + vn(q * 5.0) * 0.4;
    c *= mix(vec3(0.86, 0.9, 1.0), vec3(1.03), d);
    vec2 g = floor(q * 90.0);
    float sp = step(0.9965, h21(g)) * (0.5 + 0.5 * sin(uTime * 2.0 + h21(g + 7.0) * 40.0 + dot(vW - cameraPosition, vec3(3.0))));
    c += sp * 0.9;
  } else if (k == 7) {
    // big wall / ceiling panels
    vec2 t = q * vec2(1.0 / 1.2, 1.0 / 0.6);
    float line = max(gridLine(t.x, 0.008), gridLine(t.y, 0.014));
    c = mix(c, c * 0.7, line * 0.7);
  } else if (k == 8) {
    // paving blocks
    vec2 t = q * vec2(3.2, 6.4);
    float row = floor(t.y);
    t.x += mod(row, 2.0) * 0.5;
    float line = max(gridLine(t.x, 0.035), gridLine(t.y, 0.055));
    c *= 0.84 + 0.3 * h21(vec2(floor(t.x), row));
    c = mix(c, c * 0.5, line * 0.7);
  } else if (k == 9) {
    float s = h21(floor(q * 130.0));
    float fw = fwidth(q.x) + fwidth(q.y);
    c *= 1.0 + (step(0.86, s) * 0.22 - step(s, 0.12) * 0.2) * clamp(1.0 - fw * 45.0, 0.0, 1.0);
  } else if (k == 10) {
    float r = an.y > max(an.x, an.z) ? q.x : q.x;
    c *= 0.82 + 0.3 * smoothstep(-0.6, 0.6, sin(r * 62.8)) * clamp(1.3 - fwidth(r) * 22.0, 0.0, 1.0);
  }
  vec3 col = c * L;
  if (gloss > 0.02) {
    // the lamps overhead, seen in the floor: where the mirrored look meets their height
    vec3 V = normalize(vW - cameraPosition);
    vec3 R = reflect(V, n);
    float f = 0.06 + 0.94 * pow(1.0 - max(0.0, -dot(V, n)), 5.0);
    float s = 0.0;
    if (uStrip.x > 0.0 && R.y > 0.02) {
      vec2 hit = vP.xz + R.xz * ((uStrip.x - vP.y) / R.y);
      float w = uStrip.z + (1.0 - gloss) * 0.35;
      float dz = abs(abs(hit.y - floor(hit.y / 30.0 + 0.5) * 30.0) - uStrip.w);
      s = smoothstep(w, w * 0.25, dz) * exp(-length(R.xz / R.y) * 0.18);
      if (uStrip.y > 0.0) s *= smoothstep(0.62, 0.5, abs(fract(hit.x / uStrip.y) - 0.5) * 2.0 * 0.62);
    }
    col += (uShine * s + L * 0.25) * f * gloss * (n.y > 0.5 ? 1.0 : 0.45);
  }
  float flick = vKind.z < 0.5 ? 1.0 : 0.82 + 0.18 * sin(uTime * (9.0 + vKind.z * 3.7) + vKind.z * 5.0) * step(0.2, fract(uTime * 0.37 + vKind.z * 0.31));
  if (vKind.z > 8.5) flick = 0.12 + 0.88 * step(0.45, fract(uTime * 1.35)); // hazard lights
  col = mix(col, vPaint.rgb * uGlow * flick * (uLamp + (1.0 - uLamp) * max(uGain.r, max(uGain.g, uGain.b))), vPaint.a);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

/** One clock for everything that flickers. */
export const worldTime = { value: 0 };

/**
 * A sky (windows of a whole town, clouds, lamps) is the dearest pixel there is, and two thirds of it are behind houses and
 * the road: after everything solid, at the far end of the depth, so that only what is left open is worked out at all.
 */
export const SKY_ORDER = 20;

export type WorldMaterial = THREE.ShaderMaterial;

function worldMaterial(map: THREE.Texture, range: number): WorldMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uMap: { value: map },
      uRange: { value: range },
      uGain: { value: new THREE.Color(1, 1, 1) },
      uTime: worldTime,
      uGlow: { value: 1.25 },
      uLamp: { value: 0.4 },
      uStrip: { value: new THREE.Vector4(0, 0, 0.1, 0) },
      uShine: { value: new THREE.Color(0.9, 0.88, 0.82) },
    },
  });
}

/** Soft round halo, shared. */
let haloTex: THREE.Texture | null = null;
export function halo(): THREE.Texture {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

const HALO_VERT = /* glsl */ `
attribute vec4 aAt;    // place, width
attribute vec4 aTint;  // colour, strength
attribute float aHigh;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vUv = uv;
  vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0);
  mv.xy += position.xy * vec2(aAt.w, aHigh);
  gl_Position = projectionMatrix * mv;
}
`;
const HALO_FRAG = /* glsl */ `
uniform sampler2D uTex;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  gl_FragColor = vec4(vTint.rgb, vTint.a * texture2D(uTex, vUv).a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
let haloMat: THREE.ShaderMaterial | null = null;

/** How words are painted: background, ink, frame, weight. */
const STYLES: Record<string, { bg: string | null; ink: string; edge?: string; glow?: boolean; lit?: number; pad?: number; font?: string; col?: boolean }> = {
  lcd: { bg: '#0b1626', ink: '#ffd76a', lit: 1, pad: 0.16 },
  red: { bg: '#d23b32', ink: '#ffffff', lit: 0.8 },
  plate: { bg: '#e9edf0', ink: '#1d2a44', lit: 0.8 },
  floor: { bg: null, ink: 'rgba(255,255,255,0.75)', lit: 0.8 },
  paper: { bg: '#f5efe0', ink: '#2a2622', lit: 0.85 },
  exit: { bg: '#11824a', ink: '#ffffff', lit: 1.1 },
};
export type SignStyle = (typeof STYLES)[string];

/** Paint words into a canvas cell. Lines split at \n; as large as fits. */
export function paintSign(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, style: SignStyle): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (style.bg) {
    g.fillStyle = style.bg;
    g.fillRect(x, y, w, h);
  }
  if (style.edge) {
    g.strokeStyle = style.edge;
    g.lineWidth = Math.max(2, h * 0.05);
    g.strokeRect(x + g.lineWidth, y + g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2);
  }
  const lines = style.col ? [...text] : text.split('\n');
  const pad = (style.pad ?? 0.12) * Math.min(w, h);
  let size = ((h - pad * 2) / lines.length) * (style.col ? 0.96 : 0.86);
  const face = style.font ?? "900 %px 'Pretendard Variable', Pretendard, 'Malgun Gothic', 'Noto Sans KR', sans-serif";
  g.font = face.replace('%', String(size));
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  if (widest > w - pad * 2) size *= (w - pad * 2) / widest;
  g.font = face.replace('%', String(size));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = style.ink;
  if (style.glow) {
    g.shadowColor = style.ink;
    g.shadowBlur = size * 0.35;
  }
  const step = Math.min((h - pad * 2) / lines.length, size * 1.22);
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * step + size * 0.03));
  g.restore();
}

/** Words that change while somebody is looking (a screen): on a little texture of their own. */
interface Live {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  map: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  text: string;
}
interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  def: SignDef;
  live: Live | null;
}

/** A short number for a long text. */
function code(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * Words of a world on one texture. Those with a slot can be written again later, so each of them has a little
 * texture to itself: sending the big one to the graphics card once more stops the game for a tenth of a second.
 * The big one is a picture painted beforehand (assets_src/worlds/signs.mjs): painting it took a slow phone a second, and
 * every phone has other letters. Words or styles that are newer than the picture are painted here as before.
 */
export class SignBoard {
  readonly texture: THREE.Texture;
  readonly material: THREE.MeshBasicMaterial;
  /** What is on it. */
  readonly code: string;
  private readonly cells: Cell[] = [];
  private readonly live = new Map<string, Live>();
  readonly size: number;

  constructor(readonly defs: SignDef[], styles: Record<string, SignStyle> = {}, size = 1024, picture: HTMLImageElement | null = null, painted = '') {
    this.size = size;
    this.styles = { ...STYLES, ...styles };
    // shelves, tallest first; the scale that makes them all fit
    const key = (d: SignDef): string => `${d.slot ?? ''}|${d.text}|${d.style ?? ''}|${d.w.toFixed(2)}x${d.h.toFixed(2)}`;
    const uniq = new Map<string, SignDef>();
    for (const d of defs) if (!d.slot && !uniq.has(key(d))) uniq.set(key(d), d);
    let ppm = 260;
    const place = (): Map<string, { x: number; y: number; w: number; h: number }> | null => {
      const list = [...uniq.entries()].map(([k, d]) => ({ k, w: Math.max(8, Math.ceil(d.w * ppm)), h: Math.max(8, Math.ceil(d.h * ppm)) })).sort((a, b) => b.h - a.h);
      const out = new Map<string, { x: number; y: number; w: number; h: number }>();
      let x = 0;
      let y = 0;
      let row = 0;
      for (const s of list) {
        if (s.w + 2 > size) return null;
        if (x + s.w + 2 > size) {
          x = 0;
          y += row + 2;
          row = 0;
        }
        row = Math.max(row, s.h);
        if (y + row > size) return null;
        out.set(s.k, { x, y, w: s.w, h: s.h });
        x += s.w + 2;
      }
      return out;
    };
    let cells = place();
    while (!cells && ppm > 20) {
      ppm *= 0.9;
      cells = place();
    }
    this.code = code(`${size}${[...uniq.keys()].join()}${JSON.stringify(this.styles)}`);
    if (picture && painted === this.code) {
      this.texture = new THREE.Texture(picture);
      this.texture.needsUpdate = true;
    } else {
      if (picture) console.warn('the signs are newer than their picture: node assets_src/worlds/signs.mjs');
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const paint = c.getContext('2d')!;
      for (const [k, d] of uniq) {
        const cell = cells?.get(k);
        if (cell) paintSign(paint, cell.x, cell.y, cell.w, cell.h, d.text, this.styles[d.style ?? 'plate'] ?? STYLES.plate);
      }
      this.texture = new THREE.CanvasTexture(c);
    }
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true, vertexColors: true });
    for (const d of defs) {
      if (!d.slot) {
        this.cells.push({ ...(cells?.get(key(d)) ?? { x: 0, y: 0, w: 1, h: 1 }), def: d, live: null });
        continue;
      }
      let l = this.live.get(key(d));
      if (!l) {
        const q = Math.min(260, 640 / d.w);
        const e = document.createElement('canvas');
        e.width = Math.max(8, Math.ceil(d.w * q));
        e.height = Math.max(8, Math.ceil(d.h * q));
        const map = new THREE.CanvasTexture(e);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        const material = this.material.clone();
        material.map = map;
        l = { g: e.getContext('2d')!, w: e.width, h: e.height, map, material, text: d.text };
        paintSign(l.g, 0, 0, l.w, l.h, d.text, this.styles[d.style ?? 'plate'] ?? STYLES.plate);
        this.live.set(key(d), l);
      }
      this.cells.push({ x: 0, y: 0, w: l.w, h: l.h, def: d, live: l });
    }
  }
  private readonly styles: Record<string, SignStyle>;

  /** All the signs of one chunk (origin = that of the world): one mesh, and one more for every screen. */
  meshes(chunk: string): THREE.Mesh[] {
    const all = this.cells.filter((c) => c.def.chunk === chunk);
    const out: THREE.Mesh[] = [];
    const flat = all.filter((c) => !c.live);
    if (flat.length > 0) out.push(new THREE.Mesh(this.quads(flat, this.size, this.size), this.material));
    for (const l of this.live.values()) {
      const own = all.filter((c) => c.live === l);
      if (own.length > 0) out.push(new THREE.Mesh(this.quads(own, l.w, l.h), l.material));
    }
    return out;
  }

  private quads(cells: Cell[], W: number, H: number): THREE.BufferGeometry {
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    cells.forEach((c) => {
      const d = c.def;
      const o = pos.length / 3;
      const cy = Math.cos(d.yaw);
      const sy = Math.sin(d.yaw);
      const cp = Math.cos(d.pitch ?? 0);
      const sp = Math.sin(d.pitch ?? 0);
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const a = (u - 0.5) * d.w;
        const b = (v - 0.5) * d.h;
        // lying on the floor: read from the side the yaw points to
        if (d.flat) pos.push(d.p[0] + a * cy - b * sy, d.p[1], d.p[2] - a * sy - b * cy);
        else {
          // leaning forward by pitch: the top comes toward the reader
          const f = b * sp;
          pos.push(d.p[0] + a * cy + f * sy, d.p[1] + b * cp, d.p[2] - a * sy + f * cy);
        }
        uv.push((c.x + u * c.w) / W, 1 - (c.y + (1 - v) * c.h) / H);
        const lit = (this.styles[d.style ?? 'plate'] ?? STYLES.plate).lit ?? 1;
        col.push(lit, lit, lit);
      }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  /** Off the graphics card until they are drawn again. */
  rest(): void {
    this.texture.dispose();
    for (const l of this.live.values()) l.map.dispose();
  }

  /** How bright all of them are. */
  dim(k: number): void {
    this.material.color.setScalar(k);
    for (const l of this.live.values()) l.material.color.setScalar(k);
  }

  /** Write something else on every sign of that slot. */
  write(slot: string, text: string): void {
    for (const { def, live: l } of this.cells) {
      if (def.slot !== slot || !l || l.text === text) continue;
      l.text = text;
      l.g.clearRect(0, 0, l.w, l.h);
      paintSign(l.g, 0, 0, l.w, l.h, text, this.styles[def.style ?? 'plate'] ?? STYLES.plate);
      l.map.needsUpdate = true;
    }
  }
}

export class Baked {
  readonly material: WorldMaterial;
  readonly signs: SignBoard;
  private readonly geo = new Map<string, THREE.BufferGeometry>();
  private readonly signMesh = new Map<string, THREE.Mesh[]>();
  private readonly haloGeo = new Map<string, THREE.InstancedBufferGeometry>();
  private readonly light: { def: ProbeDef; rgb: Uint8Array }[] = [];
  private readonly tmp = new THREE.Color();

  constructor(readonly json: BakedJson, bin: Unpacked, private readonly map: THREE.Texture, styles: Record<string, SignStyle> = {}, signSize = 1024, board: HTMLImageElement | null = null) {
    this.material = worldMaterial(map, json.range);
    for (const c of json.chunks) {
      const g = new THREE.BufferGeometry();
      const [v0, n] = c.v;
      const rest = new THREE.InterleavedBuffer(bin.rest.subarray(v0 * REST, (v0 + n) * REST), REST);
      g.setAttribute('position', new THREE.BufferAttribute(bin.place.subarray(v0 * 3, (v0 + n) * 3), 3));
      g.setAttribute('aPaint', new THREE.InterleavedBufferAttribute(rest, 4, 0, true));
      g.setAttribute('aLight', new THREE.InterleavedBufferAttribute(rest, 4, 4, true));
      g.setAttribute('aMap', new THREE.InterleavedBufferAttribute(rest, 4, 8, true));
      g.setAttribute('aKind', new THREE.InterleavedBufferAttribute(rest, 4, 12, false));
      const ix = bin.index.subarray(c.i[0], c.i[0] + c.i[1]);
      g.setIndex(new THREE.BufferAttribute(c.v[1] < 65536 ? new Uint16Array(ix) : ix, 1));
      const lo = new THREE.Vector3(...c.lo);
      const hi = new THREE.Vector3(...c.hi);
      g.boundingBox = new THREE.Box3(lo, hi);
      g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      this.geo.set(c.id, g);
    }
    for (const d of json.probes) this.light.push({ def: d, rgb: Uint8Array.from(atob(d.rgb), (ch) => ch.charCodeAt(0)) });
    this.signs = new SignBoard(json.signs, styles, signSize, board, json.board);
    for (const c of json.chunks) this.signMesh.set(c.id, this.signs.meshes(c.id));
  }

  /** Off the graphics card. It goes up again by itself when it is drawn next. */
  rest(): void {
    for (const g of [...this.geo.values(), ...this.haloGeo.values()]) g.dispose();
    for (const l of this.signMesh.values()) for (const m of l) m.geometry.dispose();
    this.map.dispose();
    this.signs.rest();
  }

  /** A mesh of one chunk, with its words and, if asked for, its halos. Share the geometry as often as needed. */
  piece(id: string, material: THREE.Material = this.material, glow = false): THREE.Group {
    const g = new THREE.Group();
    const geo = this.geo.get(id);
    if (!geo) throw new Error(`${this.json.name}: no chunk ${id}`);
    g.add(new THREE.Mesh(geo, material));
    for (const s of this.signMesh.get(id) ?? []) g.add(new THREE.Mesh(s.geometry, s.material));
    const h = glow ? this.halos(id) : null;
    if (h) g.add(h);
    return g;
  }

  get pieces(): string[] {
    return this.json.chunks.map((c) => c.id);
  }

  /** The halos of one chunk in one go (a sprite each made a hundred draws along the avenue). Null: it has none. */
  halos(chunk: string): THREE.Mesh | null {
    let geo = this.haloGeo.get(chunk);
    if (!geo) {
      const list = this.json.glows.filter((d) => d.chunk === chunk);
      if (list.length === 0) return null;
      geo = new THREE.InstancedBufferGeometry();
      const q = new THREE.PlaneGeometry(1, 1);
      geo.setIndex(q.index);
      geo.setAttribute('position', q.attributes.position);
      geo.setAttribute('uv', q.attributes.uv);
      const c = new THREE.Color();
      geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((d) => [...d.p, d.s])), 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((d) => [...c.set(d.c).toArray(), d.a])), 4));
      geo.setAttribute('aHigh', new THREE.InstancedBufferAttribute(new Float32Array(list.map((d) => d.sy ?? d.s)), 1));
      geo.instanceCount = list.length;
      const box = new THREE.Box3();
      const p = new THREE.Vector3();
      for (const d of list) box.expandByPoint(p.set(...d.p));
      geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      geo.boundingSphere.radius += Math.max(...list.map((d) => Math.max(d.s, d.sy ?? 0)));
      this.haloGeo.set(chunk, geo);
    }
    haloMat ??= new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTex: { value: halo() } },
    });
    const m = new THREE.Mesh(geo, haloMat);
    // light on top of whatever words are behind it
    m.renderOrder = 1;
    return m;
  }

  /** The light at a place (0 = dark, 1 = white paint looks white). */
  probe(id: string, x: number, z: number, out: THREE.Color = this.tmp): THREE.Color {
    const l = this.light.find((q) => q.def.id === id) ?? this.light[0];
    if (!l) return out.setScalar(0.8);
    const { def: d, rgb } = l;
    const u = THREE.MathUtils.clamp((x - d.x0) / (d.x1 - d.x0), 0, 1) * (d.nx - 1);
    const v = THREE.MathUtils.clamp((z - d.z0) / (d.z1 - d.z0), 0, 1) * (d.nz - 1);
    const i = Math.min(d.nx - 2, Math.floor(u));
    const j = Math.min(d.nz - 2, Math.floor(v));
    const fu = u - i;
    const fv = v - j;
    const at = (a: number, b: number, k: number): number => {
      const q = rgb[(b * d.nx + a) * 3 + k] / 255;
      return q * q * this.json.range;
    };
    const mix = (k: number): number => (at(i, j, k) * (1 - fu) + at(i + 1, j, k) * fu) * (1 - fv) + (at(i, j + 1, k) * (1 - fu) + at(i + 1, j + 1, k) * fu) * fv;
    return out.setRGB(mix(0), mix(1), mix(2));
  }

  /** The room of that name, moved by (dx, dz) and up by dy. */
  room(def: string, id: string, dx = 0, dz = 0, dy = 0): Room {
    const r = this.json.rooms.find((q) => q.id === def);
    if (!r) throw new Error(`${this.json.name}: no room ${def}`);
    const [x0, x1, z0, z1] = r.box;
    const room = makeRoom(id, { minX: x0 + dx, maxX: x1 + dx, minZ: z0 + dz, maxZ: z1 + dz }, r.floor + dy, r.ceil === null ? null : r.ceil + dy, r.space);
    for (const s of r.solids) {
      const zz = r.z0 ?? 0;
      const box: Box2 = { minX: s.b[0] + dx, maxX: s.b[1] + dx, minZ: s.b[2] - zz + dz, maxZ: s.b[3] - zz + dz };
      if (s.top !== undefined) box.top = s.top;
      if (s.stuff) box.stuff = s.stuff;
      if (s.base !== undefined) box.base = s.base;
      if (s.stand !== undefined) box.stand = s.stand;
      room.obstacles.push(box);
    }
    const zz = r.z0 ?? 0;
    room.rails = r.rails.map(([a, b, c, d, y]): Rail => ({ x0: a + dx, z0: b - zz + dz, x1: c + dx, z1: d - zz + dz, y: y + dy }));
    r.seats.forEach((s, i) => {
      const seat: Seat = {
        id: i, pos: new THREE.Vector3(s.p[0] + dx, s.p[1] + dy, s.p[2] - zz + dz), yaw: s.yaw, aisle: new THREE.Vector2(s.to[0] + dx, s.to[1] - zz + dz), occupant: null, bag: false, reserved: false, pink: s.pink ?? false,
      };
      if (s.bench) seat.bench = true;
      room.seats.push(seat);
    });
    return room;
  }

  marks(name: string): Mark[] {
    return this.json.marks[name] ?? [];
  }
}

const cache = new Map<string, Promise<Baked>>();
const here = new Map<string, Baked>();

/** The worlds of the other days leave the graphics card (each is some 35 MB there, and a phone shuts pages that take too much). */
export function keepOnly(names: readonly string[]): void {
  for (const [name, b] of here) if (!names.includes(name)) b.rest();
}

export function loadBaked(name: string, styles: Record<string, SignStyle> = {}, signSize = 1024): Promise<Baked> {
  let p = cache.get(name);
  if (!p) {
    // index.html has asked for the first world already; once only, so that another try goes to the net again
    const early = window.__EARLY__?.name === name ? window.__EARLY__ : null;
    if (early) window.__EARLY__ = undefined;
    const get = async (ext: string): Promise<Response> => {
      const r = (early && (await early[ext]?.catch(() => null))) || (await fetch(new URL(`worlds/${name}.${ext}${window.__WORLDS__ ?? ''}`, document.baseURI)));
      if (!r.ok) throw new Error(`${name}.${ext}: ${r.status}`);
      return r;
    };
    /** Decoded away from the page's own thread, so that the graphics card can have it at once. */
    const picture = async (ext: string): Promise<HTMLImageElement> => {
      const img = new Image();
      img.src = URL.createObjectURL(await (await get(ext)).blob());
      await img.decode();
      return img;
    };
    p = (async () => {
      const json = get('json').then((r) => r.json() as Promise<BakedJson>);
      const [bin, light, board] = await Promise.all([
        Promise.all([json, get('bin').then((r) => r.arrayBuffer())]).then(([j, b]) => unpack(b, j.verts)),
        picture('webp'),
        picture('signs.webp').catch(() => null),
      ]);
      const map = new THREE.Texture(light);
      map.needsUpdate = true;
      map.flipY = false;
      map.colorSpace = THREE.NoColorSpace;
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      map.magFilter = THREE.LinearFilter;
      await document.fonts?.ready;
      const baked = new Baked(await json, bin, map, styles, signSize, board);
      here.set(name, baked);
      return baked;
    })();
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}
