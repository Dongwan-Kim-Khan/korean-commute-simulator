import * as THREE from 'three';
import { Sink, toyMaterial, worldToy } from '../entities/Toy';

/**
 * Small things in the air by the hundred, one draw call per sort:
 *  - puffs: balls of cotton (steam, smoke, extinguisher, dust). They swell, drift and shrink away again, lit
 *    like everything else, so a cloud looks like part of the toy world and gets dark when the lamps go out
 *  - icons: flat drawings that always face the eyes (hearts, ♪, chat, sweat). They shine by themselves
 */
export type IconKind = 'heart' | 'note' | 'notes' | 'like' | 'haha' | 'star' | 'drop' | 'dots' | 'paper' | 'bang' | 'feather' | 'spark' | 'sticker' | 'won' | 'huh' | 'shine';
const ICONS: IconKind[] = ['heart', 'note', 'notes', 'like', 'haha', 'star', 'drop', 'dots', 'paper', 'bang', 'feather', 'spark', 'sticker', 'won', 'huh', 'shine'];

export interface MoteOpts {
  vx?: number;
  vy?: number;
  vz?: number;
  /** Seconds, metres across. */
  life?: number;
  size?: number;
  color?: THREE.ColorRepresentation;
  /** Falls (+) or rises (-), m/s². */
  g?: number;
  /** Slows down, per second. */
  drag?: number;
  /** Turns (icons), rad and rad/s. */
  rot?: number;
  spin?: number;
  /** How much larger it is at the end (puffs). */
  grow?: number;
}
interface Mote {
  on: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  size: number;
  g: number;
  drag: number;
  rot: number;
  spin: number;
  grow: number;
  cell: number;
  r: number;
  gr: number;
  b: number;
}
const blank = (): Mote => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 0.1, g: 0, drag: 0, rot: 0, spin: 0, grow: 0, cell: 0, r: 1, gr: 1, b: 1 });

const MAX_PUFF = 260;
const MAX_ICON = 160;
const C = new THREE.Color();
const M4 = new THREE.Matrix4();

const VERT = /* glsl */ `
attribute vec4 aAt;   // place, size
attribute vec4 aTint; // colour, opacity
attribute vec2 aTurn; // angle, cell
varying vec2 vUv;
varying vec4 vTint;
void main() {
  float c = cos(aTurn.x), s = sin(aTurn.x);
  vec2 q = position.xy * aAt.w;
  vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
  mv.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  float k = floor(aTurn.y + 0.5);
  vUv = (vec2(mod(k, 4.0), 3.0 - floor(k / 4.0)) + uv) * 0.25;
  vTint = aTint;
  gl_Position = projectionMatrix * mv;
}
`;
const FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec4 t = texture2D(uMap, vUv);
  // white parts take the tint, dark outlines stay
  gl_FragColor = vec4(t.rgb * vTint.rgb, t.a * vTint.a);
  if (gl_FragColor.a < 0.02) discard;
  #include <colorspace_fragment>
}
`;

function atlas(): THREE.Texture {
  const S = 96;
  const c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 4;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ink = '#3a2b33';
  const draw: Record<IconKind, () => void> = {
    heart: () => blob(() => {
      g.moveTo(48, 78);
      g.bezierCurveTo(4, 48, 14, 14, 34, 16);
      g.bezierCurveTo(42, 17, 47, 24, 48, 30);
      g.bezierCurveTo(49, 24, 54, 17, 62, 16);
      g.bezierCurveTo(82, 14, 92, 48, 48, 78);
    }),
    note: () => glyph('♪', 88),
    notes: () => glyph('♫', 84),
    like: () => blob(() => {
      g.moveTo(20, 46);
      g.lineTo(36, 46);
      g.lineTo(50, 16);
      g.quadraticCurveTo(62, 16, 58, 38);
      g.lineTo(78, 40);
      g.quadraticCurveTo(84, 60, 74, 78);
      g.lineTo(20, 78);
      g.closePath();
    }),
    haha: () => glyph('ㅋㅋ', 48),
    star: () => blob(() => {
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 17 : 38;
        g.lineTo(48 + Math.cos(a) * r, 50 + Math.sin(a) * r);
      }
      g.closePath();
    }),
    drop: () => blob(() => {
      g.moveTo(48, 12);
      g.quadraticCurveTo(76, 48, 70, 62);
      g.arc(48, 62, 22, 0, Math.PI);
      g.quadraticCurveTo(20, 48, 48, 12);
    }),
    dots: () => {
      blob(() => g.roundRect(8, 20, 80, 46, 20));
      g.fillStyle = ink;
      for (const x of [28, 48, 68]) {
        g.beginPath();
        g.arc(x, 43, 6, 0, 7);
        g.fill();
      }
    },
    paper: () => {
      blob(() => g.roundRect(22, 12, 52, 72, 4));
      g.fillStyle = ink;
      g.fillRect(30, 24, 36, 9);
      g.fillRect(30, 42, 36, 4);
      g.fillRect(30, 52, 28, 4);
      g.fillRect(30, 62, 33, 4);
    },
    bang: () => glyph('!', 84),
    feather: () => {
      blob(() => {
        g.moveTo(16, 84);
        g.quadraticCurveTo(12, 34, 54, 12);
        g.quadraticCurveTo(84, 10, 78, 30);
        g.quadraticCurveTo(76, 66, 30, 72);
        g.closePath();
      });
      g.strokeStyle = 'rgba(120,104,160,.55)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(17, 82);
      g.quadraticCurveTo(34, 46, 68, 24);
      g.stroke();
    },
    spark: () => blob(() => {
      g.moveTo(48, 6);
      g.quadraticCurveTo(52, 44, 90, 48);
      g.quadraticCurveTo(52, 52, 48, 90);
      g.quadraticCurveTo(44, 52, 6, 48);
      g.quadraticCurveTo(44, 44, 48, 6);
    }),
    sticker: () => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(48, 48, 40, 0, 7);
      g.fill();
    },
    won: () => glyph('₩', 74),
    huh: () => glyph('?', 84),
    shine: () => {
      const r = g.createRadialGradient(48, 48, 0, 48, 48, 46);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.3, 'rgba(255,255,255,0.5)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 96, 96);
    },
  };
  function blob(path: () => void): void {
    g.beginPath();
    path();
    g.strokeStyle = ink;
    g.lineWidth = 9;
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
  }
  function glyph(s: string, size: number): void {
    g.font = `900 ${size}px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif`;
    g.strokeStyle = ink;
    g.lineWidth = 12;
    g.strokeText(s, 48, 52);
    g.fillStyle = '#fff';
    g.fillText(s, 48, 52);
  }
  ICONS.forEach((k, i) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * S, Math.floor(i / 4) * S, S, S);
    g.clip();
    g.translate((i % 4) * S, Math.floor(i / 4) * S);
    draw[k]();
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Motes {
  readonly group = new THREE.Group();
  private readonly puffs: Mote[] = Array.from({ length: MAX_PUFF }, blank);
  private readonly icons: Mote[] = Array.from({ length: MAX_ICON }, blank);
  private readonly puffMesh: THREE.InstancedMesh;
  private readonly iconMesh: THREE.Mesh;
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly turn: THREE.InstancedBufferAttribute;
  private readonly iconGeo: THREE.InstancedBufferGeometry;
  private p = 0;
  private i = 0;
  private live = 0;

  constructor() {
    const s = new Sink();
    // a little light of its own: steam is never grey underneath
    s.add(new THREE.SphereGeometry(0.5, 16, 11), '#ffffff', null, 0, 0, null, 0.3);
    this.puffMesh = new THREE.InstancedMesh(s.build(false), toyMaterial(), MAX_PUFF);
    this.puffMesh.frustumCulled = false;
    this.puffMesh.count = 0;
    this.puffMesh.setColorAt(0, C.set('#ffffff'));
    const q = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    g.setIndex(q.index);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ICON * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ICON * 4), 4);
    this.turn = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ICON * 2), 2);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aTint', this.tint);
    g.setAttribute('aTurn', this.turn);
    g.instanceCount = 0;
    this.iconGeo = g;
    this.iconMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uMap: { value: atlas() } }, transparent: true, depthWrite: false, toneMapped: false }));
    this.iconMesh.frustumCulled = false;
    this.iconMesh.renderOrder = 8;
    this.group.add(this.puffMesh, this.iconMesh);
  }

  private take(list: Mote[], from: number, x: number, y: number, z: number, o: MoteOpts): Mote {
    const m = list[from];
    m.on = true;
    m.t = 0;
    m.x = x;
    m.y = y;
    m.z = z;
    m.vx = o.vx ?? 0;
    m.vy = o.vy ?? 0;
    m.vz = o.vz ?? 0;
    m.life = o.life ?? 1;
    m.size = o.size ?? 0.2;
    m.g = o.g ?? 0;
    m.drag = o.drag ?? 0;
    m.rot = o.rot ?? 0;
    m.spin = o.spin ?? 0;
    m.grow = o.grow ?? 0;
    C.set(o.color ?? '#ffffff');
    m.r = C.r;
    m.gr = C.g;
    m.b = C.b;
    return m;
  }

  puff(x: number, y: number, z: number, o: MoteOpts = {}): void {
    this.p = (this.p + 1) % MAX_PUFF;
    this.take(this.puffs, this.p, x, y, z, o);
  }

  icon(kind: IconKind, x: number, y: number, z: number, o: MoteOpts = {}): void {
    this.i = (this.i + 1) % MAX_ICON;
    this.take(this.icons, this.i, x, y, z, o).cell = ICONS.indexOf(kind);
  }

  clear(): void {
    for (const m of this.puffs) m.on = false;
    for (const m of this.icons) m.on = false;
    this.puffMesh.count = 0;
    this.iconGeo.instanceCount = 0;
    this.live = 0;
  }

  private move(m: Mote, dt: number): boolean {
    if (!m.on) return false;
    m.t += dt;
    if (m.t >= m.life) {
      m.on = false;
      return false;
    }
    m.vy -= m.g * dt;
    if (m.drag > 0) {
      const k = Math.exp(-m.drag * dt);
      m.vx *= k;
      m.vy *= k;
      m.vz *= k;
    }
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;
    m.rot += m.spin * dt;
    return true;
  }

  /** `eye`: what is about to fly into the player's eyes shrinks away before it gets there. */
  update(dt: number, eye?: THREE.Vector3): void {
    if (this.live === 0 && !this.puffs[this.p].on && !this.icons[this.i].on) return;
    let n = 0;
    const mat = this.puffMesh.instanceMatrix.array as Float32Array;
    for (const m of this.puffs) {
      if (!this.move(m, dt)) continue;
      const q = m.t / m.life;
      // quickly there, slowly gone
      let s = m.size * (1 + m.grow * q) * Math.min(1, q / 0.14) * (q > 0.6 ? 1 - ((q - 0.6) / 0.4) ** 2 : 1);
      if (eye) {
        const d = Math.hypot(m.x - eye.x, m.y - eye.y, m.z - eye.z);
        s = Math.min(s, Math.max(0, d - 0.35) * 0.42);
      }
      M4.makeScale(s, s, s).setPosition(m.x, m.y, m.z).toArray(mat, n * 16);
      this.puffMesh.setColorAt(n, C.setRGB(m.r, m.gr, m.b));
      n += 1;
    }
    this.puffMesh.count = n;
    if (n > 0) {
      this.puffMesh.instanceMatrix.needsUpdate = true;
      if (this.puffMesh.instanceColor) this.puffMesh.instanceColor.needsUpdate = true;
    }
    let k = 0;
    for (const m of this.icons) {
      if (!this.move(m, dt)) continue;
      const q = m.t / m.life;
      const s = m.size * (1 + m.grow * q) * (q < 0.12 ? 0.3 + (q / 0.12) * 0.7 : 1);
      this.at.setXYZW(k, m.x, m.y, m.z, s);
      this.tint.setXYZW(k, m.r, m.gr, m.b, q > 0.7 ? (1 - q) / 0.3 : 1);
      this.turn.setXY(k, m.rot, m.cell);
      k += 1;
    }
    this.iconGeo.instanceCount = k;
    if (k > 0) {
      this.at.needsUpdate = true;
      this.tint.needsUpdate = true;
      this.turn.needsUpdate = true;
    }
    this.live = n + k;
  }

  /** How bright the place is, for things that are lit by hand (0..1). */
  static light(): number {
    const s = worldToy.uSky.value;
    return Math.min(1, (s.r + s.g + s.b) / 3 + worldToy.uKey.value.r * 0.6);
  }
}
