import * as THREE from 'three';
import { Tells, type TellOpts } from './Tells';
import { place } from '../ui/dom';
import { keyUi } from '../ui/keys';

export type PopStyle = 'hit' | 'snap' | 'gun' | 'glass' | 'strike' | 'good' | 'bad' | 'small';
/** 0 = lands somewhere, 1 = leaves through a window/door, 2 = hits a passenger. */
export type AimKind = 0 | 1 | 2;

interface Overlay {
  el: HTMLElement;
  pos: THREE.Vector3;
  follow: (() => THREE.Vector3 | null) | null;
  life: number;
  maxLife: number;
  offsetY: number;
  /** Bubbles only: speech kind and the size measured once when it was made. */
  kind?: 'say' | 'driver' | 'loud' | 'think';
  w?: number;
  h?: number;
  /** Bubbles only: projected anchor, whether it is in front of the camera, and the eased push upward off its neighbours. */
  px?: number;
  py?: number;
  shown?: boolean;
  push?: number;
}

/** Screen box that name tags and bubbles stay inside: under the HUD, above the row of keys (or the thumbs), off the edges. */
export function overlayBox(width: number, height: number): { top: number; bottom: number; side: number } {
  if (!keyUi.touch) return { top: 90, bottom: height - 70, side: 8 };
  const upright = height > width;
  return { top: upright ? 118 : 74, bottom: height - (upright ? 200 : 40), side: 8 };
}

/** Most ordinary 'say' bubbles on screen at once; the oldest ends first. */
const MAX_SAY_BUBBLES = 3;
const BUBBLE_GAP = 4;

interface Particle {
  alive: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  rot: number;
  spin: number;
  size: number;
  /** Height it comes to rest at (the floor under the place it started from). */
  floor: number;
  /** Dust only: white snow instead of grey dust, and how hard it falls. */
  snow: boolean;
  g: number;
  kind: 0 | 1 | 2; // 0 dust, 1 glass shard, 2 ceiling debris
}

/** Somebody has wound up for a blow: '!' over the head, and a ring that closes on it as the moment comes. */
interface StarRing {
  group: THREE.Group;
  target: THREE.Object3D;
  life: number;
}

/** Pooled camera-facing comic sprite: 0 star burst, 1 speed lines, 2 ring pulse. */
interface Burst {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  mode: 0 | 1 | 2;
  age: number;
  hold: number;
  life: number;
  size: number;
  rot: number;
}

interface Crack {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

const BURST_POOL = 12;
const BURST_IN = 0.05;
const BURST_FADE = 0.1;
const CRACK_LIFE = 0.24;
const AIM_DOTS = 22;
/** Dot colour per aim result: lands / leaves through a window / hits a passenger. */
const AIM_COLORS = [new THREE.Color('#ffffff'), new THREE.Color('#ffd84a'), new THREE.Color('#ff8a4a')] as const;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const DUST_COLOR = new THREE.Color('#cbbfa8');
const SNOW_COLOR = new THREE.Color('#f6f9ff');

/** Cheap deterministic 0..1 hash for cosmetic variance. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Game-y feedback without gore: Korean onomatopoeia pops, speech bubbles,
 * dust/glass/debris particles, comic impact bursts, dizzy stars,
 * throw-aim preview and a screen flash.
 */
export class Fx {
  readonly group = new THREE.Group();
  /** Floor height at (x, z) where the player is: the road is a kerb lower than the pavement, the platform 9 m down. */
  floorAt: (x: number, z: number) => number = () => 0;
  /** Out in the street whatever gets kicked up is snow. */
  snowy = false;
  private readonly overlays: Overlay[] = [];
  private readonly placed: { x: number; w: number; top: number; bottom: number }[] = [];
  private readonly particles: Particle[] = [];
  private readonly dustMesh: THREE.InstancedMesh;
  private readonly shardMesh: THREE.InstancedMesh;
  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly rings: StarRing[] = [];
  private readonly starGeo = new THREE.OctahedronGeometry(0.05, 0);
  private readonly starMat = new THREE.MeshBasicMaterial({ color: '#ffe14a' });
  private readonly flashSprite: THREE.Sprite;
  private flashLife = 0;
  private readonly twinkles: { sprite: THREE.Sprite; life: number }[] = [];
  private readonly bursts: Burst[] = [];
  private burstCursor = 0;
  private readonly burstMaps: THREE.Texture[];
  private readonly cracks: Crack[] = [];
  private readonly marks: THREE.Mesh[] = [];
  private markCursor = 0;
  private readonly aimDots: THREE.InstancedMesh;
  private readonly aimDotMat: THREE.MeshBasicMaterial;
  private readonly aimPane: THREE.Mesh;
  private readonly aimRing: THREE.Mesh;
  private aimPulse = 0;
  private flashEl: HTMLDivElement | null = null;
  private spawnCursor = 0;
  private seq = 0;
  private readonly reducedMotion: boolean;
  /** Whoever is about to strike. */
  readonly tells: Tells;
  /** Gameplay seconds of this frame (slowed by hitstop and slow motion), for things tied to somebody's move. */
  gameDt = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly MAX = 260;

  constructor(private readonly layer: HTMLElement) {
    this.reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.dustMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.022, 0),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 }),
      this.MAX,
    );
    for (let i = 0; i < this.MAX; i += 1) this.dustMesh.setColorAt(i, DUST_COLOR);
    this.shardMesh = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.06, 0),
      new THREE.MeshBasicMaterial({ color: '#bfe6fb', transparent: true, opacity: 0.8 }),
      this.MAX,
    );
    this.debrisMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.012, 0.05), new THREE.MeshBasicMaterial({ color: '#f1ece0' }), 48);
    for (const mesh of [this.dustMesh, this.shardMesh, this.debrisMesh]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    this.group.add(this.dustMesh, this.shardMesh, this.debrisMesh);
    for (let i = 0; i < this.MAX; i += 1) {
      this.particles.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, rot: 0, spin: 0, size: 1, floor: 0, snow: false, g: 1.2, kind: 0 });
    }

    this.flashSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.makeBurstTexture('#fff3b0'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.flashSprite.visible = false;
    this.group.add(this.flashSprite);

    // Comic impact sprites (pooled; one material each so opacity/rotation are independent)
    this.burstMaps = [this.makeStarTexture(), this.makeLinesTexture(), this.makeRingTexture()];
    for (let i = 0; i < BURST_POOL; i += 1) {
      const mat = new THREE.SpriteMaterial({ map: this.burstMaps[0], transparent: true, depthWrite: false, depthTest: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 20;
      this.group.add(sprite);
      this.bursts.push({ sprite, mat, mode: 0, age: 0, hold: 0, life: 0, size: 1, rot: 0 });
    }

    // Window crack flash (replaces the pane for a blink when it shatters)
    const crackTex = this.makeCrackTexture();
    for (let i = 0; i < 3; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.cracks.push({ mesh, mat, life: 0 });
    }

    // Bullet marks on the ceiling (three bullets → three marks)
    const markMat = new THREE.MeshBasicMaterial({ map: this.makeMarkTexture(), transparent: true, depthWrite: false });
    const markGeo = new THREE.PlaneGeometry(0.34, 0.34).rotateX(Math.PI / 2);
    for (let i = 0; i < 3; i += 1) {
      const mesh = new THREE.Mesh(markGeo, markMat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.marks.push(mesh);
    }

    // Throw-aim preview: flowing dots + window highlight + landing ring
    this.aimDotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false });
    this.aimDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 8, 6), this.aimDotMat, AIM_DOTS);
    this.aimDots.frustumCulled = false;
    this.aimDots.renderOrder = 15;
    this.aimDots.visible = false;
    this.aimPane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: this.makeFrameTexture(),
        color: '#ffd21f',
        transparent: true,
        depthWrite: false,
        depthTest: false, // a hint, not scenery: must read through the crowd and the held body
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.aimPane.renderOrder = 13;
    this.aimPane.visible = false;
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.28, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, fog: false }),
    );
    this.aimRing.renderOrder = 14;
    this.aimRing.visible = false;
    this.group.add(this.aimDots, this.aimPane, this.aimRing);

    // the first stars of an evening come in the middle of a fight: made here, drawn once before the start
    this.tells = new Tells(this.group, layer);
    const star = new THREE.Mesh(this.starGeo, this.starMat);
    star.visible = false;
    this.group.add(star);
  }

  /** Big Korean onomatopoeia that pops at a world point. */
  pop(text: string, pos: THREE.Vector3, style: PopStyle = 'hit', scale = 1, follow: (() => THREE.Vector3) | null = null): void {
    const el = document.createElement('div');
    el.className = `pop pop-${style}`;
    el.textContent = text;
    el.style.setProperty('--s', String(scale));
    el.style.setProperty('--r', `${(Math.sin(pos.x * 13 + pos.z * 7) * 12).toFixed(1)}deg`);
    this.layer.appendChild(el);
    this.overlays.push({ el, pos: pos.clone(), follow, life: 0.9, maxLife: 0.9, offsetY: 0 });
  }

  /** Speech bubble that follows a moving point. */
  /** The camera is somewhere else and what is said is a subtitle: one line at a time, whatever was said before is over. */
  set film(on: boolean) {
    this.filming = on;
    if (on) for (const o of this.overlays) o.life = 0;
  }
  private filming = false;
  bubble(text: string, follow: () => THREE.Vector3 | null, dur = 2.2, kind: 'say' | 'driver' | 'loud' | 'think' = 'say'): { end(): void } {
    const el = document.createElement('div');
    el.className = `bubble bubble-${kind}`;
    el.textContent = text;
    this.layer.appendChild(el);
    if (this.filming && kind === 'loud') for (const q of this.overlays) if (q.kind === 'loud') q.life = 0;
    if (kind === 'say') {
      let live = 0;
      for (const q of this.overlays) if (q.kind === 'say' && q.life > 0.12) live += 1;
      // overlays are in creation order, so the first live one is the oldest
      for (let i = 0; live >= MAX_SAY_BUBBLES && i < this.overlays.length; i += 1) {
        const q = this.overlays[i];
        if (q.kind === 'say' && q.life > 0.12) {
          q.life = 0.12;
          live -= 1;
        }
      }
    }
    const p = follow();
    // measured once here: reading the size every frame would force a layout per bubble
    const o: Overlay = { el, pos: p ? p.clone() : new THREE.Vector3(), follow, life: dur, maxLife: dur, offsetY: 0, kind, w: el.offsetWidth || 90, h: el.offsetHeight || 30 };
    this.overlays.push(o);
    // Cut a bubble short (e.g. the moment its speaker leaves through a window)
    return { end: () => { o.life = Math.min(o.life, 0.12); } };
  }

  clearOverlays(): void {
    this.tells.clear();
    for (const o of this.overlays) o.el.remove();
    this.overlays.length = 0;
    for (const r of this.rings) r.group.removeFromParent();
    this.rings.length = 0;
    for (const m of this.marks) m.visible = false;
    for (const b of this.bursts) {
      b.sprite.visible = false;
      b.life = 0;
    }
    for (const c of this.cracks) {
      c.mesh.visible = false;
      c.life = 0;
    }
    this.hideAim();
  }

  /** Warn: this person strikes in `dur` seconds. */
  alert(target: THREE.Object3D, dur: number, o?: TellOpts): void {
    this.tells.add(target, dur, o);
  }

  // ------------------------------------------------------------ particles

  dust(pos: THREE.Vector3, count = 30, spread = 1.2): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      this.spawn(0, pos, this.v.set(Math.cos(a) * spread * (0.3 + ((i * 37) % 10) / 14), -0.2 - ((i * 13) % 7) / 10, Math.sin(a) * spread * 0.6), 1.2);
    }
  }

  puff(pos: THREE.Vector3, count = 10): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      this.spawn(0, pos, this.v.set(Math.cos(a) * 1.6, 0.6 + (i % 3) * 0.3, Math.sin(a) * 1.6), 0.5);
    }
  }

  /** Snow coming down off the branches: clumps first, then the fine stuff. */
  snowfall(pos: THREE.Vector3, count = 60, radius = 1.15): void {
    const was = this.snowy;
    this.snowy = true;
    for (let i = 0; i < count; i += 1) {
      const a = hash(i * 4.7 + this.seq) * Math.PI * 2;
      const r = Math.sqrt(hash(i * 2.9 + this.seq)) * radius;
      const clump = i % 3 === 0;
      this.v2.set(pos.x + Math.cos(a) * r, pos.y + (hash(i * 6.1) - 0.5) * 0.9, pos.z + Math.sin(a) * r);
      this.spawn(0, this.v2, this.v.set(0, -hash(i * 8.3) * 1.4, 0), clump ? 1.5 : 2.6, clump ? 1.8 + hash(i * 1.1) * 2 : 0.7 + hash(i * 1.1) * 0.7, clump ? 6.5 : 2.2);
    }
    this.seq += 1;
    this.snowy = was;
  }

  /** Flat ring of dust hugging the floor (landings). */
  landDust(pos: THREE.Vector3, count = 10, speed = 2.2): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + hash(this.seq + i) * 0.5;
      const sp = speed * (0.6 + hash(this.seq + i * 3.1) * 0.6);
      this.spawn(0, pos, this.v.set(Math.cos(a) * sp, 0.25 + hash(i * 1.7 + this.seq) * 0.5, Math.sin(a) * sp), 0.55, 1.5 + hash(i + this.seq * 0.3) * 1.3);
    }
    this.seq += 1;
  }

  /** One soft puff left behind a fast-moving body (arc trail / floor slide). */
  trail(pos: THREE.Vector3, vx: number, vy: number, vz: number, size = 1.6, life = 0.42): void {
    this.seq += 1;
    const j = hash(this.seq) - 0.5;
    this.spawn(0, pos, this.v.set(vx + j * 0.5, vy + hash(this.seq * 1.9) * 0.3, vz - j * 0.5), life, size);
  }

  shards(pos: THREE.Vector3, dir: THREE.Vector3, count = 26): void {
    for (let i = 0; i < count; i += 1) {
      const k = i / count;
      const out = 1.6 + k * 4.2;
      this.spawn(
        1,
        this.v2.set(pos.x + Math.sin(i * 12.9) * 0.32, pos.y + Math.cos(i * 4.7) * 0.3, pos.z),
        this.v.set(dir.x * out + Math.sin(i * 7.1) * 1.8, 0.6 + Math.cos(i * 3.3) * 2.4, dir.z * out + Math.cos(i * 5.7) * 1.5),
        1.5,
        0.55 + hash(i * 2.3) * 1.35,
      );
    }
  }

  /** Ceiling chips: big flat flakes that flutter down slowly, plus fine dust. */
  debris(pos: THREE.Vector3, count = 14): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + hash(i * 3.3) * 0.8;
      const sp = 0.35 + hash(i * 5.1) * 1.1;
      this.spawn(2, pos, this.v.set(Math.cos(a) * sp, -0.2 - hash(i * 7.7) * 1.4, Math.sin(a) * sp * 0.7), 2.4 + hash(i * 1.3) * 1.0, 1.1 + hash(i * 9.1) * 1.3);
    }
  }

  // ------------------------------------------------------------ flashes & comic sprites

  muzzle(pos: THREE.Vector3): void {
    this.flashSprite.position.copy(pos);
    this.flashSprite.scale.setScalar(0.9);
    this.flashSprite.visible = true;
    this.flashLife = 0.12;
  }

  /**
   * Comic impact burst at a contact point: jagged star that pops in, holds through the
   * hitstop, then fades; optional radial speed lines behind it.
   */
  burst(pos: THREE.Vector3, size = 1, hold = 0.08, lines = true): void {
    const rot = hash(pos.x * 3.1 + pos.z * 7.7 + this.seq) * Math.PI * 2;
    this.seq += 1;
    if (lines) this.takeBurst(1, pos, size * 1.1, 0, 0.2, rot);
    this.takeBurst(0, pos, size, hold, BURST_IN + hold + BURST_FADE, rot);
  }

  /** Expanding ring pulse (landing thump, glare resolve, window exit). */
  ring(pos: THREE.Vector3, size = 1, life = 0.34): void {
    this.takeBurst(2, pos, size, 0, life, 0);
  }

  /** Full-screen flash (inline-styled overlay; no stylesheet needed). */
  flash(peak = 0.5, ms = 120, color = '#ffffff'): void {
    if (!this.flashEl) {
      this.flashEl = document.createElement('div');
      this.flashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;';
      this.layer.prepend(this.flashEl);
    } else if (!this.flashEl.isConnected) {
      this.layer.prepend(this.flashEl);
    }
    this.flashEl.style.background = color;
    const top = this.reducedMotion ? Math.min(peak, 0.18) : peak;
    if (typeof this.flashEl.animate === 'function') {
      this.flashEl.animate([{ opacity: top }, { opacity: top * 0.35, offset: 0.35 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
    }
  }

  /** White crack over a pane for a blink as it shatters. `z` is the wall plane. */
  paneCrack(cx: number, cy: number, z: number, w: number, h: number): void {
    let c = this.cracks[0];
    for (const k of this.cracks) if (k.life < c.life) c = k;
    c.mesh.position.set(cx, cy, z);
    c.mesh.scale.set(w, h, 1);
    c.mat.opacity = 1;
    c.mesh.visible = true;
    c.life = CRACK_LIFE;
  }

  /** Dark scorch + hole on the ceiling. */
  ceilingMark(pos: THREE.Vector3): void {
    const m = this.marks[this.markCursor];
    this.markCursor = (this.markCursor + 1) % this.marks.length;
    m.position.copy(pos);
    m.rotation.y = hash(pos.x * 5.3 + pos.z * 2.9) * Math.PI * 2;
    m.visible = true;
  }

  twinkle(pos: THREE.Vector3): void {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.makeBurstTexture('#ffffff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    s.position.copy(pos);
    s.scale.setScalar(0.1);
    this.group.add(s);
    this.twinkles.push({ sprite: s, life: 0.9 });
  }

  starsOn(target: THREE.Object3D, duration: number): void {
    const group = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const st = new THREE.Mesh(this.starGeo, this.starMat);
      const a = (i / 4) * Math.PI * 2;
      st.position.set(Math.cos(a) * 0.26, 0.28, Math.sin(a) * 0.26);
      group.add(st);
    }
    target.add(group);
    this.rings.push({ group, target, life: duration });
  }

  // ------------------------------------------------------------ throw aim

  /**
   * Dotted arc along `pts` (xyz triples, `n` points). Dots flow from the hands to the end.
   * Hides the window highlight / landing ring; call `aimPaneAt` / `aimRingAt` afterwards.
   */
  setAim(pts: Float32Array, n: number, kind: AimKind, time: number): void {
    this.aimPane.visible = false;
    this.aimRing.visible = false;
    if (n < 2) {
      this.aimDots.visible = false;
      return;
    }
    this.aimDots.visible = true;
    this.aimDotMat.color.copy(AIM_COLORS[kind]);
    (this.aimRing.material as THREE.MeshBasicMaterial).color.copy(this.aimDotMat.color);
    this.aimPulse = 0.5 + 0.5 * Math.sin(time * 9);
    const phase = (time * 1.5) % 1;
    const last = n - 1;
    // one dot per ~0.2 m so short arcs do not clump into a blob
    let len = 0;
    for (let i = 0; i < last; i += 1) {
      const a = i * 3;
      len += Math.hypot(pts[a + 3] - pts[a], pts[a + 4] - pts[a + 1], pts[a + 5] - pts[a + 2]);
    }
    const dots = Math.max(3, Math.min(AIM_DOTS, Math.round(len / 0.2)));
    this.q.identity();
    for (let i = 0; i < dots; i += 1) {
      const f = ((i + phase) / dots) * last;
      const a = Math.min(last - 1, Math.floor(f));
      const k = f - a;
      const ia = a * 3;
      this.v.set(
        pts[ia] + (pts[ia + 3] - pts[ia]) * k,
        pts[ia + 1] + (pts[ia + 4] - pts[ia + 1]) * k,
        pts[ia + 2] + (pts[ia + 5] - pts[ia + 2]) * k,
      );
      const u = f / last;
      // fade in at the hands, shrink toward the end
      this.s.setScalar(Math.min(1, u * 6 + 0.15) * (1.15 - u * 0.55) * (kind === 1 ? 1.2 : 1));
      this.m.compose(this.v, this.q, this.s);
      this.aimDots.setMatrixAt(i, this.m);
    }
    this.aimDots.count = dots;
    this.aimDots.instanceMatrix.needsUpdate = true;
  }

  /** Glow the opening the throw will leave through ("창문 각"). */
  aimPaneAt(cx: number, cy: number, z: number, w: number, h: number): void {
    this.aimPane.visible = true;
    this.aimPane.position.set(cx, cy, z);
    this.aimPane.scale.set(w, h, 1);
    (this.aimPane.material as THREE.MeshBasicMaterial).opacity = 0.6 + this.aimPulse * 0.4;
  }

  /** Landing / target marker on the floor. */
  aimRingAt(x: number, y: number, z: number, radius = 1): void {
    this.aimRing.visible = true;
    this.aimRing.position.set(x, y, z);
    this.aimRing.scale.setScalar(radius * (0.92 + this.aimPulse * 0.16));
  }

  hideAim(): void {
    this.aimDots.visible = false;
    this.aimPane.visible = false;
    this.aimRing.visible = false;
  }

  /**
   * Keep bubbles inside the safe box and off each other. The driver's and the loud lines keep their
   * spot; the rest are pushed up above them, oldest first, so two bubbles never swap places. The push
   * eases in and out, and sizes come from creation, so there is no layout read here.
   */
  private placeBubbles(dt: number, width: number, height: number): void {
    const box = overlayBox(width, height);
    const placed = this.placed;
    placed.length = 0;
    // what they say goes above the mark over their head
    this.tells.boxes(placed);
    const ease = Math.min(1, dt * 14);
    for (let pass = 0; pass < 2; pass += 1) {
      for (const o of this.overlays) {
        if (!o.kind || !o.shown || o.px === undefined || o.py === undefined) continue;
        if ((o.kind === 'driver' || o.kind === 'loud' ? 0 : 1) !== pass) continue;
        const w = o.w ?? 90;
        const h = o.h ?? 30;
        const x = Math.max(box.side + w / 2, Math.min(width - box.side - w / 2, o.px));
        // the bubble sits 6 px above its anchor (margin-top in the css)
        const base = Math.max(box.top + h, Math.min(box.bottom, o.py - 6));
        let bottom = base;
        for (let guard = 0; guard <= placed.length; guard += 1) {
          let moved = false;
          for (const q of placed) {
            if (Math.abs(x - q.x) < (w + q.w) / 2 && bottom > q.top - BUBBLE_GAP && bottom - h < q.bottom + BUBBLE_GAP) {
              bottom = q.top - BUBBLE_GAP;
              moved = true;
            }
          }
          if (!moved) break;
        }
        bottom = Math.max(bottom, box.top + h); // out of room above: overlap rather than cover the HUD
        const want = base - bottom;
        o.push = o.push === undefined ? want : o.push + (want - o.push) * ease;
        bottom = base - o.push;
        placed.push({ x, w, top: bottom - h, bottom });
        place(o.el, x, bottom + 6);
      }
    }
  }

  /** Lowest bottom edge at or above `bottom` where a box of this size covers no speech bubble (as laid out this frame). */
  above(x: number, w: number, bottom: number, h: number): number {
    for (let guard = 0; guard <= this.placed.length; guard += 1) {
      const q = this.placed.find((b) => Math.abs(x - b.x) < (w + b.w) / 2 && bottom > b.top - 3 && bottom - h < b.bottom + 3);
      if (!q) break;
      bottom = q.top - 3;
    }
    return bottom;
  }

  // ------------------------------------------------------------ update

  update(dt: number, camera: THREE.Camera, width: number, height: number): void {
    // Overlays
    for (let i = this.overlays.length - 1; i >= 0; i -= 1) {
      const o = this.overlays[i];
      o.life -= dt;
      if (o.life <= 0) {
        o.el.remove();
        this.overlays.splice(i, 1);
        continue;
      }
      if (o.follow) {
        const p = o.follow();
        if (p) o.pos.copy(p);
      }
      this.v.copy(o.pos).project(camera);
      const behind = this.v.z > 1;
      const x = (this.v.x * 0.5 + 0.5) * width;
      const y = (-this.v.y * 0.5 + 0.5) * height;
      o.el.style.display = behind ? 'none' : '';
      if (o.kind) {
        o.px = x;
        o.py = y;
        o.shown = !behind;
      } else {
        place(o.el, x, y);
      }
      const k = o.life / o.maxLife;
      if (o.el.classList.contains('pop')) o.el.style.opacity = String(Math.min(1, k * 3));
      else o.el.style.opacity = String(Math.min(1, k * 4));
    }

    this.placeBubbles(dt, width, height);
    this.tells.update(this.gameDt, dt, camera, width, height);

    // Particles
    let dustCount = 0;
    let shardCount = 0;
    let debrisCount = 0;
    for (const p of this.particles) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      if (p.kind === 0) {
        p.v.y -= p.g * dt;
        p.v.multiplyScalar(1 - Math.min(1, dt * (p.g > 3 ? 0.5 : 1.5)));
      } else if (p.kind === 1) {
        p.v.y -= 9.8 * dt;
      } else {
        // flakes: light, draggy, fluttering sideways as they fall
        p.v.y -= 2.4 * dt;
        p.v.multiplyScalar(1 - Math.min(1, dt * 1.6));
        p.p.x += Math.sin(p.rot * 0.9) * 0.25 * dt;
      }
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < p.floor) {
        p.p.y = p.floor;
        if (p.kind === 2) {
          p.v.set(0, 0, 0);
          p.spin = 0;
        } else p.v.set(p.v.x * 0.4, Math.abs(p.v.y) * 0.25, p.v.z * 0.4);
      }
      p.rot += p.spin * dt;
      this.e.set(p.rot, p.rot * 0.7, 0);
      this.q.setFromEuler(this.e);
      if (p.kind === 0) {
        this.s.setScalar(Math.min(1, p.life * 2) * 1.2 * p.size);
        this.m.compose(p.p, this.q, this.s);
        this.dustMesh.setColorAt(dustCount, p.snow ? SNOW_COLOR : DUST_COLOR);
        this.dustMesh.setMatrixAt(dustCount++, this.m);
      } else if (p.kind === 1) {
        this.s.setScalar(p.size);
        this.m.compose(p.p, this.q, this.s);
        this.shardMesh.setMatrixAt(shardCount++, this.m);
      } else if (debrisCount < 48) {
        this.s.setScalar(Math.min(1, p.life * 3) * p.size);
        this.m.compose(p.p, this.q, this.s);
        this.debrisMesh.setMatrixAt(debrisCount++, this.m);
      }
    }
    if (dustCount > 0 || this.dustMesh.count > 0) {
      this.dustMesh.count = dustCount;
      this.dustMesh.instanceMatrix.needsUpdate = true;
      if (this.dustMesh.instanceColor) this.dustMesh.instanceColor.needsUpdate = true;
    }
    if (shardCount > 0 || this.shardMesh.count > 0) {
      this.shardMesh.count = shardCount;
      this.shardMesh.instanceMatrix.needsUpdate = true;
    }
    if (debrisCount > 0 || this.debrisMesh.count > 0) {
      this.debrisMesh.count = debrisCount;
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }

    // Star rings
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.life -= dt;
      r.group.rotation.y += dt * 6;
      if (r.life <= 0) {
        r.group.removeFromParent();
        this.rings.splice(i, 1);
      }
    }

    // Muzzle flash
    if (this.flashLife > 0) {
      this.flashLife -= dt;
      const k = Math.max(0, this.flashLife / 0.12);
      this.flashSprite.scale.setScalar(0.4 + (1 - k) * 0.8);
      if (this.flashLife <= 0) {
        this.flashSprite.visible = false;
      }
    }

    // Comic bursts (in a film the camera may be right beside one: never more than half of the picture)
    const tall = this.filming && camera instanceof THREE.PerspectiveCamera ? 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) : 0;
    const most = (b: Burst, part: number): number => (tall ? Math.min(1, (part * tall * camera.position.distanceTo(b.sprite.position)) / b.size) : 1);
    for (const b of this.bursts) {
      if (b.life <= 0) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.life = 0;
        b.sprite.visible = false;
        continue;
      }
      if (b.mode === 0) {
        const grow = Math.min(1, b.age / BURST_IN);
        const out = Math.max(0, (b.age - BURST_IN - b.hold) / BURST_FADE);
        b.sprite.scale.setScalar(b.size * (0.45 + 0.55 * easeOutBack(grow)) * (1 + out * 0.45) * most(b, 0.55));
        b.mat.opacity = 1 - out;
        // two-pose "boil" so the drawing feels hand-animated
        b.mat.rotation = b.rot + (Math.floor(b.age / 0.045) % 2 === 0 ? 0 : 0.16);
      } else if (b.mode === 1) {
        const k = b.age / b.life;
        const e = 1 - (1 - k) * (1 - k);
        b.sprite.scale.setScalar(b.size * (0.9 + e * 0.75) * most(b, 0.7));
        b.mat.opacity = (1 - k) * 0.9;
        b.mat.rotation = b.rot;
      } else {
        const k = b.age / b.life;
        const e = 1 - Math.pow(1 - k, 3);
        b.sprite.scale.setScalar(b.size * (0.25 + e * 1.75));
        b.mat.opacity = (1 - k) * 0.9;
      }
    }

    // Pane crack flashes
    for (const c of this.cracks) {
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      const k = c.life / CRACK_LIFE;
      c.mat.opacity = k * k;
    }

    for (let i = this.twinkles.length - 1; i >= 0; i -= 1) {
      const t = this.twinkles[i];
      t.life -= dt;
      const k = 1 - t.life / 0.9;
      const sc = Math.sin(Math.min(1, k) * Math.PI) * 4.5;
      t.sprite.scale.setScalar(Math.max(0.01, sc));
      t.sprite.material.rotation = k * 3;
      if (t.life <= 0) {
        t.sprite.removeFromParent();
        t.sprite.material.dispose();
        this.twinkles.splice(i, 1);
      }
    }
  }

  private takeBurst(mode: 0 | 1 | 2, pos: THREE.Vector3, size: number, hold: number, life: number, rot: number): void {
    // prefer a free sprite, otherwise recycle round-robin
    let b: Burst | null = null;
    for (let i = 0; i < BURST_POOL; i += 1) {
      const c = this.bursts[(this.burstCursor + i) % BURST_POOL];
      if (c.life <= 0) {
        b = c;
        this.burstCursor = (this.burstCursor + i + 1) % BURST_POOL;
        break;
      }
    }
    if (!b) {
      b = this.bursts[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % BURST_POOL;
    }
    b.mode = mode;
    b.age = 0;
    b.hold = hold;
    b.life = life;
    b.size = size;
    b.rot = rot;
    b.mat.map = this.burstMaps[mode];
    b.mat.opacity = 1;
    b.mat.rotation = rot;
    b.sprite.position.copy(pos);
    b.sprite.scale.setScalar(size * 0.45);
    b.sprite.renderOrder = mode === 0 ? 21 : 20;
    b.sprite.visible = true;
  }

  private spawn(kind: 0 | 1 | 2, pos: THREE.Vector3, vel: THREE.Vector3, life: number, size = 1, g = 1.2): void {
    // ring cursor: O(1) in the common case, no array scans per particle
    let p: Particle | null = null;
    for (let i = 0; i < this.MAX; i += 1) {
      const c = this.particles[this.spawnCursor];
      this.spawnCursor = (this.spawnCursor + 1) % this.MAX;
      if (!c.alive) {
        p = c;
        break;
      }
    }
    if (!p) return;
    p.alive = true;
    p.kind = kind;
    p.snow = this.snowy;
    p.g = g;
    p.p.copy(pos);
    p.v.copy(vel);
    p.life = life;
    p.floor = Math.min(this.floorAt(pos.x, pos.z) + 0.02, pos.y);
    p.rot = kind === 0 ? 0 : hash(this.spawnCursor) * 6;
    p.spin = kind === 2 ? 3 + hash(this.spawnCursor * 1.7) * 5 : 6 + ((life * 37) % 8);
    p.size = size;
  }

  // ------------------------------------------------------------ textures

  private burstTex: Map<string, THREE.Texture> = new Map();

  private makeBurstTexture(color: string): THREE.Texture {
    const cached = this.burstTex.get(color);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.translate(64, 64);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
    g.addColorStop(0, color);
    g.addColorStop(0.3, 'rgba(255,220,120,0.6)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 62 : 18;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.burstTex.set(color, t);
    return t;
  }

  private canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.Texture {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    draw(ctx, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Comic "POW" star: jagged gold star, ink outline, white core. */
  private makeStarTexture(): THREE.Texture {
    return this.canvasTexture(256, (ctx, size) => {
      const h = size / 2;
      ctx.translate(h, h);
      ctx.lineJoin = 'miter';
      const star = (outer: number, inner: number, points: number, twist: number): void => {
        ctx.beginPath();
        for (let i = 0; i < points * 2; i += 1) {
          const a = (i / (points * 2)) * Math.PI * 2 + twist;
          // uneven spikes read as hand-drawn
          const r = i % 2 === 0 ? outer * (0.8 + hash(i * 3.7 + points) * 0.2) : inner * (0.85 + hash(i * 5.3) * 0.3);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      };
      star(118, 62, 11, 0.1);
      ctx.fillStyle = '#ffd21f';
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#1b1b26';
      ctx.stroke();
      star(84, 40, 9, 0.45);
      ctx.fillStyle = '#fff7d0';
      ctx.fill();
      star(48, 20, 7, 0.2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    });
  }

  /** Radial speed lines (집중선) with an empty centre. */
  private makeLinesTexture(): THREE.Texture {
    return this.canvasTexture(256, (ctx, size) => {
      const h = size / 2;
      ctx.translate(h, h);
      ctx.fillStyle = '#ffffff';
      const n = 22;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2 + hash(i * 2.1) * 0.2;
        const r0 = 52 + hash(i * 4.3) * 30;
        const r1 = 96 + hash(i * 6.1) * 30;
        const w = 0.018 + hash(i * 8.9) * 0.03;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a - w) * r1, Math.sin(a - w) * r1);
        ctx.lineTo(Math.cos(a + w) * r1, Math.sin(a + w) * r1);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  private makeRingTexture(): THREE.Texture {
    return this.canvasTexture(128, (ctx, size) => {
      const h = size / 2;
      const g = ctx.createRadialGradient(h, h, h * 0.62, h, h, h * 0.98);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.95)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    });
  }

  /** Shatter lines radiating from the centre over a faint white sheet. */
  private makeCrackTexture(): THREE.Texture {
    return this.canvasTexture(256, (ctx, size) => {
      const h = size / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      for (let i = 0; i < 13; i += 1) {
        let a = (i / 13) * Math.PI * 2 + hash(i * 3.3) * 0.3;
        let x = h;
        let y = h;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s += 1) {
          a += (hash(i * 7.1 + s * 2.3) - 0.5) * 0.7;
          const len = 22 + hash(i + s * 5.7) * 30;
          x += Math.cos(a) * len;
          y += Math.sin(a) * len;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // a couple of rings tie the spokes into a web
      ctx.lineWidth = 3;
      for (const r of [34, 70]) {
        ctx.beginPath();
        for (let i = 0; i <= 13; i += 1) {
          const a = (i / 13) * Math.PI * 2;
          const rr = r * (0.85 + hash(i * 9.7 + r) * 0.3);
          ctx.lineTo(h + Math.cos(a) * rr, h + Math.sin(a) * rr);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(h, h, 14, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** Glowing border with a faint fill for the "this window" highlight. */
  private makeFrameTexture(): THREE.Texture {
    return this.canvasTexture(128, (ctx, size) => {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(0, 0, size, size);
      // solid border, then a soft inner glow
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, size - 12, size - 12);
      for (let i = 0; i < 8; i += 1) {
        ctx.strokeStyle = `rgba(255,255,255,${(0.5 - i * 0.06).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(13 + i * 2, 13 + i * 2, size - 26 - i * 4, size - 26 - i * 4);
      }
    });
  }

  private makeMarkTexture(): THREE.Texture {
    return this.canvasTexture(64, (ctx, size) => {
      const h = size / 2;
      const g = ctx.createRadialGradient(h, h, 0, h, h, h);
      g.addColorStop(0, 'rgba(10,10,12,1)');
      g.addColorStop(0.22, 'rgba(14,13,14,0.95)');
      g.addColorStop(0.3, 'rgba(40,36,34,0.55)');
      g.addColorStop(1, 'rgba(40,36,34,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    });
  }
}
