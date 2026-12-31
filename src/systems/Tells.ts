import * as THREE from 'three';
import type { Area, Ask } from '../game/Fight';
import { WARN } from '../entities/Person';
import { keyUi } from '../ui/keys';

/**
 * Somebody is about to strike: a mark over them with a ring that closes in the moment of the blow, the place on the
 * floor where it lands filling up, and a glint in their hand when the answer starts to count. One colour says what
 * helps: gold = hit back, blue = jump, red = out of the way. What to press stands in the middle of the picture (Game.cue).
 */
export interface TellOpts {
  ask?: Ask;
  area?: Area | null;
  /** Where the glint shows. */
  hand?: THREE.Object3D;
  /** Seconds before the blow in which hitting back counts. */
  window?: number;
  boss?: boolean;
  /** Still going on? Knocked over meanwhile = gone at once. */
  on?: () => boolean;
  /** An answer would count right now. */
  ripe?: () => boolean;
  at?: (v: THREE.Vector3) => THREE.Vector3;
  yaw?: () => number;
  /** The player stands in it. */
  inside?: () => boolean;
  /** Only the place on the floor. */
  bare?: boolean;
  ting?: () => void;
}

const VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xz;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  mv.xyz *= 1.0 - 0.005; // toward the eye: never fights with the floor
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uShape; // 0 fan, 1 round, 2 lane
uniform float uSize;  // metres
uniform float uWide;  // half the opening of a fan (rad), half the width of a lane (m)
uniform float uQ;     // 0 announced .. 1 lands
uniform float uAlpha;
varying vec2 vP;
void main() {
  float r = length(vP);
  float along = r;
  float edge = 0.0;
  float px = 0.055 / uSize;
  if (uShape < 0.5) {
    float a = abs(atan(vP.x, vP.y));
    if (r > 1.0 || a > uWide) discard;
    edge = max(smoothstep(1.0 - px * 1.6, 1.0 - px * 0.6, r), smoothstep(uWide - px * 1.4 / max(r, 0.08), uWide - px * 0.5 / max(r, 0.08), a));
  } else if (uShape < 1.5) {
    if (r > 1.0) discard;
    edge = smoothstep(1.0 - px * 1.6, 1.0 - px * 0.6, r);
  } else {
    float w = uWide / uSize;
    if (abs(vP.x) > w || vP.y < 0.0 || vP.y > 1.0) discard;
    along = vP.y;
    edge = max(smoothstep(w - px, w - px * 0.4, abs(vP.x)), smoothstep(1.0 - px, 1.0 - px * 0.4, vP.y));
    // arrowheads running the way it goes
    float c = fract(vP.y * uSize * 0.8 - abs(vP.x) * uSize * 0.7 - uQ * 2.0);
    edge = max(edge, 0.45 * smoothstep(0.72, 0.8, c) * smoothstep(1.0, 0.92, c));
  }
  float full = 1.0 - smoothstep(uQ - px * 0.4, uQ, along);
  float front = full * smoothstep(uQ - 0.14, uQ, along);
  float a = 0.16 + 0.34 * full + 0.3 * front + 0.75 * edge;
  gl_FragColor = vec4(uColor * (1.0 + 0.35 * front), min(0.92, a) * uAlpha);
}`;

interface Tell {
  target: THREE.Object3D;
  t: number;
  dur: number;
  o: TellOpts;
  tinged: boolean;
  readonly el: HTMLElement;
  readonly ring: HTMLElement;
  /** At the edge of the picture while they are out of view. */
  readonly arrow: HTMLElement;
  readonly spot: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  look: string;
  /** 1 while the player stands in it, less once they are out. */
  shown: number;
  /** Middle of the mark on the screen; px = 0: not to be seen. */
  px: number;
  py: number;
}

const SHAPE = { fan: 0, round: 1, lane: 2 } as const;
const POOL = 9;

export class Tells {
  readonly live: Tell[] = [];
  private readonly pool: Tell[] = [];
  private readonly glints: { s: THREE.Sprite; t: number; hand: THREE.Object3D | null }[] = [];
  private readonly geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly v = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();

  constructor(private readonly group: THREE.Group, private readonly layer: HTMLElement) {
    // the first of an evening comes in the middle of a fight: made here, drawn once before the start
    for (let i = 0; i < POOL; i += 1) this.pool.push(this.make());
    const map = this.star();
    for (let i = 0; i < 3; i += 1) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      s.renderOrder = 23;
      s.visible = false;
      group.add(s);
      this.glints.push({ s, t: 1, hand: null });
    }
  }

  add(target: THREE.Object3D, dur: number, o: TellOpts = {}): void {
    const t = this.pool.pop() ?? this.make();
    t.target = target;
    t.t = 0;
    t.dur = Math.max(0.05, dur);
    t.o = o;
    t.tinged = false;
    t.look = '';
    t.px = 0;
    t.shown = 1;
    this.live.push(t);
  }

  clear(): void {
    for (const t of this.live) this.drop(t);
    this.live.length = 0;
    for (const g of this.glints) {
      g.t = 1;
      g.s.visible = false;
    }
  }

  /** Is there a mark over this head now? (Name tags keep out of its way.) */
  over(target: THREE.Object3D): boolean {
    return this.live.some((t) => t.target === target);
  }

  /** The places on the screen the marks take up. */
  boxes(out: { x: number; w: number; top: number; bottom: number }[]): void {
    for (const t of this.live) if (t.px > 0) out.push({ x: t.px, w: 58, top: t.py - 32, bottom: t.py + 32 });
  }

  private drop(t: Tell): void {
    t.el.style.display = 'none';
    t.arrow.style.display = 'none';
    t.spot.visible = false;
    this.pool.push(t);
  }

  private make(): Tell {
    const el = document.createElement('div');
    el.className = 'tell';
    el.style.display = 'none';
    const ring = document.createElement('i');
    const mark = document.createElement('b');
    mark.textContent = '!';
    el.append(ring, mark);
    const arrow = document.createElement('div');
    arrow.className = 'threat';
    arrow.style.display = 'none';
    this.layer.append(el, arrow);
    const spot = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uColor: { value: new THREE.Color() }, uShape: { value: 0 }, uSize: { value: 1 }, uWide: { value: 0.72 }, uQ: { value: 0 }, uAlpha: { value: 0 } },
    }));
    spot.renderOrder = 2;
    spot.visible = false;
    spot.frustumCulled = false;
    this.group.add(spot);
    return { target: this.group, t: 0, dur: 1, o: {}, tinged: false, el, ring, arrow, spot, look: '', shown: 1, px: 0, py: 0 };
  }

  /** dt = seconds of play, real = seconds of the clock on the wall. */
  update(dt: number, real: number, camera: THREE.Camera, width: number, height: number): void {
    for (let i = this.live.length - 1; i >= 0; i -= 1) {
      const t = this.live[i];
      t.t += dt;
      if (t.t > t.dur + 0.1 || (t.t < t.dur && t.o.on && !t.o.on())) {
        this.drop(t);
        this.live.splice(i, 1);
        continue;
      }
      this.draw(t, camera, width, height);
    }
    for (const g of this.glints) {
      if (g.t >= 1) continue;
      g.t = Math.min(1, g.t + real / 0.34);
      g.s.visible = g.t < 1;
      if (!g.hand) continue;
      g.hand.getWorldPosition(g.s.position);
      const far = g.s.position.distanceTo(camera.position);
      g.s.position.addScaledVector(this.v.copy(camera.position).sub(g.s.position).normalize(), 0.25);
      const k = Math.sin(Math.min(1, g.t * 1.15) * Math.PI);
      g.s.scale.setScalar((0.25 + 0.95 * k) * THREE.MathUtils.clamp(far / 2.6, 0.6, 2));
      g.s.material.rotation = 0.35 + g.t * 0.9;
      g.s.material.opacity = Math.min(1, k * 1.6);
    }
  }

  private draw(t: Tell, camera: THREE.Camera, width: number, height: number): void {
    const { o } = t;
    const ask = o.ask ?? 'hit';
    const left = Math.max(0, t.dur - t.t);
    const ripe = left > 0 && (o.ripe ? o.ripe() : left < (o.window ?? 0.42));
    if (!t.tinged && !o.bare && left < (o.window ?? 0.42)) {
      t.tinged = true;
      if (ask === 'hit' || o.boss) {
        const g = this.glints.find((q) => q.t >= 1);
        if (g && o.hand) {
          g.t = 0;
          g.hand = o.hand;
        }
        o.ting?.();
      }
    }
    const look = `tell tell-${ask}${ripe && ask === 'hit' ? ' now' : ''}${o.boss ? ' big' : ''}`;
    if (look !== t.look) {
      t.look = look;
      t.el.className = look;
      t.arrow.className = `threat threat-${ask}`;
    }
    // ---- over the head, but never off the top of the picture or under the boss's name
    const p = t.target.getWorldPosition(this.v);
    p.y += 0.62;
    const eye = this.v2.copy(p).applyMatrix4(camera.matrixWorldInverse);
    const off = eye.z > -0.1 || Math.abs(eye.x) > -eye.z * 0.95 * (width / height) * 0.62;
    const a = Math.atan2(eye.x, -eye.z);
    p.project(camera);
    const x = THREE.MathUtils.clamp((p.x * 0.5 + 0.5) * width, 60, width - 60);
    const y = THREE.MathUtils.clamp((-p.y * 0.5 + 0.5) * height, keyUi.touch && height > width ? 178 : Math.min(120, Math.max(100, height * 0.17)), height * 0.6);
    const seen = !off && !o.bare;
    t.el.style.display = seen ? '' : 'none';
    t.px = seen ? x : 0;
    t.py = y;
    if (seen) {
      const pop = 1 + (1 - Math.min(1, t.t / 0.1)) * 0.8;
      const s = THREE.MathUtils.clamp(3.4 / Math.max(0.5, -eye.z), 0.72, 1.15) * THREE.MathUtils.clamp(height / 720, 1, 1.4) * pop;
      t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      t.ring.style.transform = `scale(${(1 + (left / t.dur) * 1.9).toFixed(3)})`;
    }
    t.arrow.style.display = off && !o.bare ? '' : 'none';
    if (off && !o.bare) {
      const rx = Math.min(width * 0.4, 300);
      const ry = Math.min(height * 0.34, 230);
      t.arrow.style.transform = `translate(-50%, -50%) translate(${(Math.sin(a) * rx).toFixed(1)}px, ${(-Math.cos(a) * ry).toFixed(1)}px) rotate(${a.toFixed(3)}rad) scale(${left < 0.42 ? 1.3 : 1})`;
    }
    // ---- on the floor
    const { spot } = t;
    const area = o.area;
    spot.visible = !!area && !!o.at;
    if (!area || !o.at) return;
    o.at(spot.position);
    spot.rotation.y = o.yaw?.() ?? 0;
    spot.scale.set(area.r, 1, area.r);
    const u = spot.material.uniforms;
    (u.uColor.value as THREE.Color).copy(WARN[ask]);
    u.uShape.value = SHAPE[area.shape];
    u.uSize.value = area.r;
    u.uWide.value = area.w ?? (area.shape === 'fan' ? 0.72 : 0.5);
    // out of it: it pales, and that is how one knows
    t.shown += ((o.inside && !o.inside() ? 0.42 : 1) - t.shown) * 0.3;
    u.uQ.value = Math.min(1, t.t / t.dur);
    u.uAlpha.value = t.shown * Math.min(1, t.t / 0.12) * (left > 0 ? 1 : Math.max(0, 1 - (t.t - t.dur) / 0.1));
  }

  /** A star with four long points. */
  private star(): THREE.Texture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const x = c.getContext('2d')!;
    x.translate(64, 64);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 62);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, '#fff4c4');
    g.addColorStop(1, 'rgba(255,214,90,0)');
    x.fillStyle = g;
    x.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 63 : 9;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
}
