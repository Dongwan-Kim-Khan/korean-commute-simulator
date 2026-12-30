import * as THREE from 'three';
import { worldTime } from '../../world/Baked';
import type { Box2 } from '../../world/Rooms';

const RAYS = 46;

const VERT = /* glsl */ `
attribute vec2 aAt;   // how far out (0..1), how far to the side (-1..1)
varying vec2 vAt;
void main() {
  vAt = aAt;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
uniform float uTime;
varying vec2 vAt;
void main() {
  float r = vAt.x;
  float side = smoothstep(1.0, 0.72, abs(vAt.y));
  float a = (0.34 + 0.66 * pow(1.0 - r, 0.8)) * smoothstep(1.0, 0.9, r) * side;
  // a slow wave running outward: this is a look, not a lamp
  a *= 0.86 + 0.14 * sin(r * 22.0 - uTime * 7.0);
  gl_FragColor = vec4(uColor, a * uAlpha);
}
`;

/** Nearest hit of a ray on boxes at least `tall` high (m); max if there is none. */
export function cast(boxes: readonly Box2[], x: number, z: number, dx: number, dz: number, max: number, tall: number): number {
  let best = max;
  for (const b of boxes) {
    if ((b.top ?? 0.95) < tall) continue;
    const ix = 1 / (Math.abs(dx) < 1e-6 ? 1e-6 : dx);
    const iz = 1 / (Math.abs(dz) < 1e-6 ? 1e-6 : dz);
    const ax = (b.minX - x) * ix;
    const bx = (b.maxX - x) * ix;
    const az = (b.minZ - z) * iz;
    const bz = (b.maxZ - z) * iz;
    const t0 = Math.max(Math.min(ax, bx), Math.min(az, bz));
    const t1 = Math.min(Math.max(ax, bx), Math.max(az, bz));
    if (t1 < Math.max(t0, 0) || t0 >= best) continue;
    best = Math.max(0, t0);
  }
  return best;
}

const CALM = new THREE.Color('#ffe08a');
const WARN = new THREE.Color('#ff9a30');
const HOT = new THREE.Color('#ff2f20');

/**
 * What somebody is looking at, drawn as light: a fan on the floor and a thin sheet from the eyes down to it.
 * Things higher than the player cut it off, and whoever stands in the shade is not seen.
 */
export class Eye {
  readonly group = new THREE.Group();
  private readonly pos: THREE.BufferAttribute[] = [];
  private readonly at: THREE.BufferAttribute[] = [];
  private readonly mats: THREE.ShaderMaterial[] = [];
  /** 0..1: how sure they are. */
  gauge = 0;
  /** Where they look (rad), from where. */
  yaw = 0;
  x = 0;
  z = 0;
  on = true;
  /** Things at least this high are in the way of the look (m): less for somebody who stands on a chair. */
  over = 1.2;
  private shown = 0;

  constructor(public range: number, public half: number, private readonly high: number) {
    for (const k of [0, 1]) {
      const g = new THREE.BufferGeometry();
      const pos = new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 3), 3);
      const at = new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 2), 2);
      pos.setUsage(THREE.DynamicDrawUsage);
      at.setUsage(THREE.DynamicDrawUsage);
      const idx: number[] = [];
      for (let i = 0; i < RAYS; i += 1) idx.push(0, i + 1, i + 2);
      g.setAttribute('position', pos);
      g.setAttribute('aAt', at);
      g.setIndex(idx);
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: CALM.clone() }, uAlpha: { value: 0 }, uTime: worldTime },
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = k === 0 ? 1 : 5;
      this.pos.push(pos);
      this.at.push(at);
      this.mats.push(m);
      this.group.add(mesh);
    }
  }

  /** Is the player in the light? h = feet above the floor, low = sliding or under a desk. */
  sees(boxes: readonly Box2[], px: number, pz: number, h: number, low: boolean): boolean {
    if (!this.on) return false;
    const dx = px - this.x;
    const dz = pz - this.z;
    const d = Math.hypot(dx, dz) || 1e-3;
    const tall = low ? 0.7 : this.over + h;
    // up on a desk: everybody sees that, whichever way they look
    if (h > 0.5) {
      if (d > this.range * 1.7) return false;
    } else {
      if (d > this.range) return false;
      let a = Math.atan2(dx, dz) - this.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > this.half && d > 0.9) return false;
    }
    return cast(boxes, this.x, this.z, dx / d, dz / d, d, tall) >= d - 0.05;
  }

  /** Every frame. boxes = what stands about. */
  draw(boxes: readonly Box2[], dt: number, floor = 0): void {
    this.shown += ((this.on ? 1 : 0) - this.shown) * (1 - Math.exp(-dt * 8));
    this.group.visible = this.shown > 0.02;
    if (!this.group.visible) return;
    const near = boxes.filter((b) => (b.top ?? 0.95) >= this.over && b.minX < this.x + this.range && b.maxX > this.x - this.range && b.minZ < this.z + this.range && b.maxZ > this.z - this.range);
    for (const [k, p] of this.pos.entries()) {
      p.setXYZ(0, this.x, floor + (k === 0 ? 0.02 : this.high), this.z);
      this.at[k].setXY(0, 0, 0);
    }
    for (let i = 0; i <= RAYS; i += 1) {
      const s = (i / RAYS) * 2 - 1;
      const a = this.yaw + s * this.half;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const t = cast(near, this.x, this.z, dx, dz, this.range, this.over);
      const q = t / this.range;
      this.pos[0].setXYZ(i + 1, this.x + dx * t, floor + 0.02, this.z + dz * t);
      this.pos[1].setXYZ(i + 1, this.x + dx * t, floor + this.high + (0.06 - this.high) * q, this.z + dz * t);
      for (const at of this.at) at.setXY(i + 1, q, s);
    }
    for (const p of this.pos) p.needsUpdate = true;
    for (const p of this.at) p.needsUpdate = true;
    const g = this.gauge;
    for (const [k, m] of this.mats.entries()) {
      const c = m.uniforms.uColor.value as THREE.Color;
      if (g < 0.5) c.lerpColors(CALM, WARN, g * 2);
      else c.lerpColors(WARN, HOT, (g - 0.5) * 2);
      m.uniforms.uAlpha.value = this.shown * (k === 0 ? 0.62 + g * 0.3 : 0.1 + g * 0.1);
    }
  }
}

/** At the top of the picture: an eye that opens as somebody becomes sure, a bar that fills, and at its end the one who comes then. */
export class EyeGauge {
  private readonly box: HTMLDivElement;
  private readonly fill: HTMLElement;
  private readonly lid: SVGPathElement;
  private readonly ball: SVGCircleElement;
  private readonly note: HTMLElement;
  private shown = false;

  constructor() {
    this.box = document.createElement('div');
    this.box.hidden = true;
    this.box.id = 'seen-eye';
    // css: menu.css #seen-eye
    this.box.innerHTML = '<svg viewBox="12 18 76 64"><path d="M20 50 Q50 50 80 50 Q50 50 20 50Z" fill="#fff" stroke="#1d1a24" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="50" r="9" fill="#20242d"/></svg><div class="fill"><i></i><b></b></div><svg class="face" viewBox="0 0 64 64"><path class="skin" d="M12 28C12 12 52 12 52 28V38C52 52 42 60 32 60S12 52 12 38Z" stroke="#1d1a24" stroke-width="4"/><path d="M9 30C6 8 24 3 32 4s28 2 23 26c-4-10-10-13-23-13S13 20 9 30Z" fill="#3a3640" stroke="#1d1a24" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/><path d="M17 27l11 6M47 27l-11 6" stroke="#1d1a24" stroke-width="5" stroke-linecap="round"/><circle cx="23.5" cy="38" r="3.6" fill="#1d1a24"/><circle cx="40.5" cy="38" r="3.6" fill="#1d1a24"/><path d="M23 52q9-8 18 0" stroke="#1d1a24" stroke-width="4.5" stroke-linecap="round" fill="none"/></svg>';
    this.fill = this.box.querySelector('.fill i')!;
    this.ball = this.box.querySelector('circle')!;
    this.lid = this.box.querySelector('path')!;
    this.note = this.box.querySelector('b')!;
    // under the cards (receipt, messages), over the picture
    const card = document.querySelector('.screen');
    if (card) card.before(this.box);
    else document.getElementById('app')?.append(this.box);
  }

  drop(): void {
    this.box.remove();
  }

  /**
   * g = how sure they are, hidden = nobody sees the player now, chase = they are after the player already
   * (then g is how much longer the player has to stay out of sight).
   */
  set(g: number, show: boolean, hidden: boolean, chase = false): void {
    if (show !== this.shown) {
      this.shown = show;
      this.box.hidden = !show;
    }
    if (!show) return;
    const q = Math.min(1, g);
    this.box.style.setProperty('--c', chase ? (hidden ? '#7df0b8' : '#ff5a48') : hidden && q < 0.05 ? '#7df0b8' : q > 0.66 ? '#ff5a48' : q > 0.33 ? '#ff9a30' : '#ffe08a');
    this.fill.style.transform = `scaleX(${q.toFixed(3)})`;
    const o = chase ? 26 : 2 + q * 24;
    this.lid.setAttribute('d', `M20 50 Q50 ${50 - o} 80 50 Q50 ${50 + o} 20 50Z`);
    this.ball.setAttribute('r', (chase ? 11 : 4 + q * 7).toFixed(1));
    this.box.classList.toggle('hot', chase);
    this.box.classList.toggle('near', q > 0.5);
    const text = chase ? (hidden ? '숨는 중' : '쫓아온다') : hidden ? '안 보임' : q > 0.66 ? '들키기 직전' : '보이는 중';
    if (this.note.textContent !== text) this.note.textContent = text;
  }
}
