import * as THREE from 'three';
import { BONES, Sink, TOY, toyMaterial, toyMesh, writeBones, type Skinner, type Weight } from './Toy';

/**
 * Toy commuter (Korean winter wardrobe), built from smooth primitives into ONE skinned mesh per person:
 * body, limbs, head, face and hair are a single draw call, bent by 19 bones that are plain Object3Ds.
 * Root sits on the floor; local forward is +Z, local +X is the character's left.
 *
 * Design rules:
 * - round toy forms with soft shading and a rim light; no facets, no outlines
 * - big head on a small body; knees and elbows bend like rubber hose
 * - the face is drawn on: tall white eyes with big dark pupils (they roll to the side: 흘깃보기), heavy
 *   eyelids of somebody on the way home, short brows, a small mouth
 * - mittens, chunky shoes, no fingers
 */

export type Outfit = 'suit' | 'padding' | 'coat' | 'hoodie' | 'casual' | 'uniform';
export type HairStyle = 'short' | 'twoblock' | 'bob' | 'ponytail' | 'bun' | 'perm' | 'long' | 'beanie' | 'cap' | 'bald';
/** What a fighter does with body and arms (see poseAttack). */
/** The colour of an attack says what helps: gold = hit back, blue = jump, red = out of the way. */
export const WARN = { hit: new THREE.Color('#ffb400'), back: new THREE.Color('#ffb400'), jump: new THREE.Color('#2f8cff'), hang: new THREE.Color('#2f8cff'), side: new THREE.Color('#ff2a1c'), duck: new THREE.Color('#2f8cff') };

export type AttackStyle = 'shove' | 'swing' | 'poke' | 'charge' | 'throw' | 'hug' | 'kick' | 'slam';

/** Joints by name: upper arm, forearm, thigh, shin, foot. */
export type JointName = 'chest' | 'head' | 'uaL' | 'faL' | 'uaR' | 'faR' | 'thL' | 'shL' | 'thR' | 'shR' | 'ftL' | 'ftR';
const JOINT: Record<JointName, number> = { chest: 0, head: 1, uaL: 2, faL: 3, uaR: 4, faR: 5, thL: 6, shL: 7, thR: 8, shR: 9, ftL: 10, ftR: 11 };
/**
 * What a pose of somebody's own is made of. Angles in rad; an arm at rx -1.5 points straight ahead, at -3 straight
 * up; rz + takes the left arm away from the body and the right one across it; a forearm at rx -2 is folded up.
 */
export interface Poser {
  /** This joint goes to these angles, by weight k (0..1). */
  to(j: JointName, k: number, rx: number, ry?: number, rz?: number): void;
  /** On top of whatever it is doing. */
  add(j: JointName, rx: number, ry?: number, rz?: number): void;
}
export type BoneName = 'hip' | 'chest' | 'head' | 'uaL' | 'faL' | 'uaR' | 'faR' | 'thL' | 'shL' | 'thR' | 'shR' | 'ftL' | 'ftR' | 'hem';
/**
 * Sews things nobody else wears into the one mesh of a person (look.wear), so that they cost no draw call and
 * bend with the body. Metres at height 1, feet at 0, front = +z, left = +x. On an arm or a leg x is counted
 * from the middle of that limb (arms hang straight down: elbow y 0.79, palm y 0.545; knee 0.27). The middle of
 * the head is y 1.385, its radius 0.262. Take shapes from shape(), so that they are made once.
 */
export interface Tailor {
  /** Height and width of whoever wears it. */
  h: number;
  w: number;
  /** z of the front of the body where its radius is r (chest 0.212, belly 0.222). */
  front(r: number): number;
  put(bone: BoneName, g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, o?: {
    s?: number | [number, number, number];
    r?: [number, number, number];
    /** Shows its own colour, 0..1. */
    glow?: number;
    /** Not drawn on people far away. */
    fine?: boolean;
    /** Long coats and robes: moves with chest, hips and the swinging hem by height. */
    robe?: boolean;
  }): void;
  /** Shells and patches made for the head (hats, bands, things drawn on the face). */
  onHead(g: THREE.BufferGeometry, color: string, glow?: number): void;
}

/** t = seconds, windup and strike 0..1 as in every attack. */
export type OwnPose = (p: Poser, t: number, windup: number, strike: number) => void;

export interface PersonLook {
  skin: string;
  top: string;
  bottom: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: Outfit;
  height: number; // 0.9..1.1
  width: number; // 0.9..1.2
  hat?: string; // beanie / cap colour
  backpack?: string;
  phone?: boolean;
  tie?: string;
  darkCircles?: boolean;
  bag?: string;
  scarf?: string;
  mask?: boolean; // KF94
  glasses?: boolean;
  earphones?: boolean;
  gloves?: string;
  lanyard?: string;
  shoes?: string;
  /** Apron over the clothes (stall and restaurant people). */
  apron?: string;
  /** Flushed cheeks and nose. */
  flushed?: boolean;
  /** Tie round the head. */
  headband?: string;
  /** How far the eyes are open at rest, 0.4..1. */
  eyes?: number;
  /** Shut eyes are two happy arcs, and the mouth smiles (with eyes: 0 a calm smile until something hits them). */
  smile?: boolean;
  /** Wraparound sunglasses, colour of the lens. */
  shades?: string;
  /** Hood over the head. */
  hood?: string;
  /** Bare arms: all of them, or from the elbow. */
  bare?: 'arms' | 'half';
  /** Sleeves in another colour than the top. */
  sleeves?: string;
  /** Legs bare from above the knee. */
  shorts?: boolean;
  /** Bath slippers with three stripes instead of shoes. */
  slippers?: string;
  /** Socks (with slippers or shorts). */
  socks?: string;
  /** Anything else, sewn on. */
  wear?: (t: Tailor) => void;
}

// ---- bones
const B = {
  hip: 0, chest: 1, head: 2, uaL: 3, faL: 4, uaR: 5, faR: 6, thL: 7, shL: 8, thR: 9, shR: 10, ftL: 11, ftR: 12, pup: 13, lid: 14, brL: 15, brR: 16, mouth: 17, hem: 18,
} as const;

// ---- proportions at height 1, width 1 (metres)
const HR = 0.262; // head radius
const HEAD_Y = 1.385;
const HIP_Y = 0.5;
const KNEE_Y = 0.27;
const ANKLE_Y = 0.07;
const WAIST_Y = 0.68;
const HEM_Y = 0.6; // the skirt of a long coat hangs from here
const NECK_Y = 1.13;
const SHOULDER_Y = 1.0;
const ELBOW_Y = 0.79;
const WRIST_Y = 0.59;
const EYE_AZ = 0.37;
const EYE_EL = -0.03;
const EYE_RA = 0.17;
const EYE_RE = 0.215;
const BROW_EL = 0.335;
const MOUTH_EL = -0.5;
const INK = '#2b211f';

const cache = new Map<string, THREE.BufferGeometry>();
/** A shape made once and kept: things to sew on (look.wear). */
export const shape = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => geo(`own-${key}`, make);
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

const matCache = new Map<string, THREE.Material>();
/** Toy material in one colour (loose parts made by other files). */
export function mat(color: string, _opts: { rough?: number; emissive?: string } = {}): THREE.Material {
  let m = matCache.get(color);
  if (!m) {
    m = toyMaterial({ color });
    matCache.set(color, m);
  }
  return m;
}

const tmpC = new THREE.Color();
function shade(hex: string, k: number): string {
  tmpC.set(hex).multiplyScalar(k);
  tmpC.r = Math.min(1, tmpC.r);
  tmpC.g = Math.min(1, tmpC.g);
  tmpC.b = Math.min(1, tmpC.b);
  return `#${tmpC.getHexString()}`;
}
function blend(a: string, b: string, t: number): string {
  return `#${tmpC.set(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

// ---------------------------------------------------------------- the head as a surface

/** Point of the head along a direction (unit), `lift` metres above the skin. Chubby cheeks, flat chin. */
function headPoint(dx: number, dy: number, dz: number, lift: number, out: THREE.Vector3): THREE.Vector3 {
  const g = Math.exp(-(((dy + 0.36) / 0.36) ** 2));
  const r = HR + lift;
  return out.set(dx * r * 1.03 * (1 + 0.065 * g), dy * r * (dy < 0 ? 0.95 : 1), dz * r * 0.97 * (1 + 0.035 * g));
}
const dirTo = (az: number, el: number, out: THREE.Vector3): THREE.Vector3 => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

const P0 = new THREE.Vector3();
const P1 = new THREE.Vector3();

function headBall(): THREE.BufferGeometry {
  return geo('head', () => {
    const g = new THREE.SphereGeometry(1, 22, 16).rotateY(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      P0.fromBufferAttribute(p, i);
      headPoint(P0.x, P0.y, P0.z, 0, P1);
      p.setXYZ(i, P1.x, P1.y, P1.z);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** An ellipse drawn on the head around (az, el), radii in radians. `arch` bends it up in the middle. */
export function patch(az: number, el: number, ra: number, re: number, lift: number, opts: { arch?: number; from?: number; to?: number; inner?: number; tilt?: number; rings?: number } = {}): THREE.BufferGeometry {
  const key = `patch${[az, el, ra, re, lift, opts.arch ?? 0, opts.from ?? 0, opts.to ?? 0, opts.inner ?? 0, opts.tilt ?? 0, opts.rings ?? 1].join(',')}`;
  return geo(key, () => {
    const segs = Math.max(ra, re) < 0.06 ? 10 : 18;
    // a wide one needs a few rings to follow the head
    const rings = opts.rings ?? 1;
    const f0 = opts.from ?? 0;
    const f1 = opts.to ?? Math.PI * 2;
    const inner = opts.inner ?? 0;
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    const c = Math.cos(opts.tilt ?? 0);
    const s = Math.sin(opts.tilt ?? 0);
    for (let r = 0; r <= rings; r += 1) {
      const rho = inner + ((1 - inner) * r) / rings;
      for (let i = 0; i <= segs; i += 1) {
        const phi = f0 + ((f1 - f0) * i) / segs;
        const u0 = Math.cos(phi) * rho * ra;
        const v0 = Math.sin(phi) * rho * re + (opts.arch ?? 0) * (1 - (u0 / ra) ** 2);
        const u = u0 * c - v0 * s;
        const v = u0 * s + v0 * c;
        dirTo(az + u / Math.cos(el), el + v, P0);
        headPoint(P0.x, P0.y, P0.z, lift, P1);
        pos.push(P1.x, P1.y, P1.z);
        nor.push(P0.x, P0.y, P0.z);
      }
    }
    if (inner === 0) {
      // the inner ring is all one point
      pos.splice(3, segs * 3);
      nor.splice(3, segs * 3);
      for (let i = 0; i < segs; i += 1) idx.push(0, 1 + i, 2 + i);
      for (let r = 1; r < rings; r += 1) {
        for (let i = 0; i < segs; i += 1) {
          const q = 1 + (r - 1) * (segs + 1) + i;
          const b = q + segs + 1;
          idx.push(q, b, b + 1, q, b + 1, q + 1);
        }
      }
    } else {
      for (let i = 0; i < segs; i += 1) {
        const b = i + segs + 1;
        idx.push(i, b, b + 1, i, b + 1, i + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  });
}

type Az = (az: number) => number;
const DEG = Math.PI / 180;

/**
 * A shell of hair (or hat) over the head: from the crown down to `edge(az)` degrees, `thick(az, t)` metres
 * thick, its rim rolled back under to the skin. az 0 = the face, ±180 = the back.
 */
export function shell(key: string, edge: Az, thick: (az: number, t: number) => number, start: Az = () => 0, segs = 28): THREE.BufferGeometry {
  return geo(`shell-${key}`, () => {
    const rings = 8;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i += 1) {
      const az = -180 + (360 * i) / segs;
      const e = edge(az);
      const s0 = start(az);
      for (let r = 0; r <= rings + 1; r += 1) {
        const t = Math.min(1, r / rings);
        const th = (s0 + (e - s0) * t) * DEG + (r > rings ? 0.015 : 0);
        // round shoulder at the rim, then tuck in under the surface of the head
        let lift = thick(az, t) * (r > rings ? 0 : Math.sqrt(Math.max(0.05, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2.4 * 0.8)));
        if (s0 > 0 && t < 0.25) lift *= Math.sqrt(Math.max(0, t / 0.25));
        if (r > rings) lift = -0.012;
        dirTo(az * DEG, Math.PI / 2 - th, P0);
        headPoint(P0.x, P0.y, P0.z, lift, P1);
        pos.push(P1.x, P1.y, P1.z);
      }
    }
    const row = rings + 2;
    for (let i = 0; i < segs; i += 1) {
      for (let r = 0; r < row - 1; r += 1) {
        const a = i * row + r;
        const b = a + row;
        idx.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // same normal on both sides of the seam at the back of the head
    const n = g.attributes.normal;
    for (let r = 0; r < row; r += 1) {
      const a = r;
      const b = segs * row + r;
      P0.fromBufferAttribute(n, a).add(P1.fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, P0.x, P0.y, P0.z);
      n.setXYZ(b, P0.x, P0.y, P0.z);
    }
    return g;
  });
}

/** Smooth step between an angle at the front, at the ears and at the back. */
const hairline = (front: number, side: number, back: number): Az => (az) => {
  const a = Math.abs(az);
  return a < 90 ? front + (side - front) * THREE.MathUtils.smoothstep(a, 18, 84) : side + (back - side) * THREE.MathUtils.smoothstep(a, 90, 165);
};

/** A turned shape around y from [radius, y] points. */
function lathe(key: string, pts: [number, number][], segs: number): THREE.BufferGeometry {
  return geo(`lathe-${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), segs));
}

/** Points along a smooth curve through a few [radius, y] knots. */
function smooth(knots: [number, number][], n: number): [number, number][] {
  const c = new THREE.CatmullRomCurve3(knots.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
}

const TORSO: Record<Outfit, { pts: [number, number][]; depth: number; shoulder: number; arm: number }> = {
  suit: { pts: smooth([[0, 0.455], [0.19, 0.46], [0.224, 0.5], [0.2, 0.68], [0.216, 0.88], [0.205, 1.0], [0.13, 1.085], [0.055, 1.13], [0, 1.14]], 22), depth: 0.78, shoulder: 0.2, arm: 0.074 },
  uniform: { pts: smooth([[0, 0.455], [0.19, 0.46], [0.224, 0.5], [0.205, 0.68], [0.218, 0.88], [0.205, 1.0], [0.13, 1.085], [0.055, 1.13], [0, 1.14]], 22), depth: 0.8, shoulder: 0.2, arm: 0.075 },
  hoodie: { pts: smooth([[0, 0.47], [0.185, 0.47], [0.215, 0.5], [0.232, 0.58], [0.222, 0.76], [0.222, 0.92], [0.19, 1.03], [0.11, 1.1], [0, 1.13]], 22), depth: 0.84, shoulder: 0.205, arm: 0.082 },
  casual: { pts: smooth([[0, 0.47], [0.185, 0.47], [0.21, 0.5], [0.218, 0.6], [0.208, 0.78], [0.212, 0.92], [0.185, 1.03], [0.1, 1.1], [0, 1.13]], 22), depth: 0.82, shoulder: 0.2, arm: 0.074 },
  coat: { pts: smooth([[0, 0.33], [0.22, 0.33], [0.257, 0.36], [0.238, 0.55], [0.212, 0.74], [0.222, 0.9], [0.2, 1.02], [0.12, 1.095], [0, 1.13]], 24), depth: 0.84, shoulder: 0.208, arm: 0.084 },
  // 롱패딩: six soft rolls with a crease between them
  padding: {
    pts: (() => {
      const base = (y: number) => (y < 0.9 ? THREE.MathUtils.lerp(0.232, 0.25, THREE.MathUtils.smoothstep(y, 0.28, 0.6)) : THREE.MathUtils.lerp(0.25, 0.165, THREE.MathUtils.smoothstep(y, 0.9, 1.1)));
      const out: [number, number][] = [[0, 0.27], [0.18, 0.268]];
      const y0 = 0.28;
      const y1 = 1.09;
      const rolls = 6;
      for (let i = 0; i < rolls; i += 1) {
        for (const t of [0, 0.18, 0.5, 0.82]) {
          const y = y0 + ((y1 - y0) * (i + t)) / rolls;
          out.push([base(y) + 0.03 * Math.sqrt(Math.sin(Math.PI * t)) - 0.004, y]);
        }
      }
      out.push([0.15, 1.1], [0.06, 1.13], [0, 1.135]);
      return out;
    })(),
    depth: 0.88, shoulder: 0.232, arm: 0.098,
  },
};

const bend = (mid: number, half: number): Weight => (_x, y) => 1 - THREE.MathUtils.smoothstep(y, mid - half, mid + half);

const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
function at(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return M4.compose(P0.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), P1.set(sx, sy, sz));
}

const PUPPET = toyMaterial({ puppet: true });

interface Joint {
  g: THREE.Object3D;
  rx: number;
  ry: number;
  rz: number;
}

export class Person {
  readonly root = new THREE.Group();
  /** Animation time that was skipped while this person was animated at half rate. */
  lagDt = 0;
  /** Tumble / squash pivot at body center. */
  readonly pose = new THREE.Group();
  readonly head = new THREE.Group();
  readonly look: PersonLook;
  /** The one mesh that is this person. */
  readonly skin: THREE.Mesh;

  readonly chest = new THREE.Group();
  readonly armL = new THREE.Group();
  readonly armR = new THREE.Group();
  private readonly foreL = new THREE.Group();
  private readonly foreR = new THREE.Group();
  /** Palms: hang things a person carries here (forward = +z, the arm comes from +y). */
  readonly handL = new THREE.Group();
  readonly handR = new THREE.Group();
  readonly thighL = new THREE.Group();
  readonly thighR = new THREE.Group();
  private readonly shinL = new THREE.Group();
  private readonly shinR = new THREE.Group();
  private readonly footL = new THREE.Group();
  private readonly footR = new THREE.Group();
  private readonly pupils = new THREE.Group();
  private readonly lids = new THREE.Group();
  private readonly browL = new THREE.Group();
  private readonly browR = new THREE.Group();
  private readonly mouth = new THREE.Group();
  private readonly hem = new THREE.Group();
  private readonly bones: THREE.Object3D[];
  private readonly rest: Float32Array;
  private readonly boneArr = new Float32Array(BONES * 16);
  private readonly joints: Joint[] = [];

  readonly backpackMesh: THREE.Object3D | null = null;
  readonly phoneMesh: THREE.Object3D | null = null;
  readonly tieMesh: THREE.Object3D | null = null;
  readonly bagMesh: THREE.Object3D | null = null;
  private readonly sweat: THREE.Mesh;
  private readonly pas: THREE.Mesh;
  private readonly bodyCenterY: number;
  private readonly mouthW: number;
  private readonly mouthH: number;
  private readonly seed: number;

  /** Pupil target offset in [-1,1] (x = toward the character's left, y = up). */
  readonly gaze = new THREE.Vector2();
  private readonly gazeNow = new THREE.Vector2();
  /** 1 = open, ~0.4 = half shut, 0 = closed. */
  lidOpen = 1;
  private lidNow = 1;
  walkPhase = 0;
  walkAmount = 0;
  /** 0..1 on top of walking: elbows up, long strides, leaning into it. */
  run = 0;
  phoneUp = false;
  armsUp = 0; // 0..1 flailing
  holdUp = 0; // 0..1 both arms straight up (carrying overhead)
  holdHead = 0; // 0..1 both mittens on top of the head (seeing stars)
  gunUp = 0; // 0..1 right arm straight up (warning shot)
  kick = 0; // 0..1 right leg kick
  attention = 0; // 0..1 stiff stand
  mouthOpen = 0; // 0..1
  sitting = false;
  sweatAmount = 0;
  browAngry = 0;
  /** 0..1 worried brows (inner ends up) without needing a sweat drop: the 눈치 face. */
  worry = 0;
  /** Head yaw in rad relative to the body (small: a glance is mostly the eyes). */
  headTurn = 0;
  /** Head pitch, + = looking down. */
  headDown = 0;
  /** 0..1 flat out on the floor, limbs anywhere. */
  splay = 0;
  /** 0..1 right hand on a strap overhead. */
  strap = 0;
  /** 0..1 hands in the coat pockets. */
  pockets = 0;
  /** 0..1 hit in the chest: folds over and comes back by itself. */
  flinch = 0;
  /** White flash of the whole body, 0..1, decays by itself. */
  flash = 0;
  /** About to strike: the whole body takes the colour of what helps against it, 0..1. */
  warn = 0;
  warnAs: keyof typeof WARN = 'hit';
  private headTurnNow = 0;
  private browNow = 0;
  private blinkTimer = 2;

  // ---- subway poses (all optional, 0 = off)
  /** 0..1 seated with the knees wide apart (쩍벌). */
  legSpread = 0;
  /** 0..1 lying on the back along local Z at seat height, head toward local -Z (좌석 눕기). */
  lying = 0;
  /** 0..1 standing, leaning back on something (문 기대기). */
  lean = 0;
  /** 0..1 patting pockets and digging in a bag (개찰구 카드 찾기). */
  rummage = 0;
  /** 0..1 shoulders bobbing to music (휴대 스피커). */
  dance = 0;
  /** 0..1 both arms pushed out in front (먼저 타기, 문에 가방 끼우기). */
  reach = 0;
  private subwayPoseOn = false;

  // ---- fighting
  attack: AttackStyle | null = null;
  /** 0..1 pulling back before the blow, then 0..1 through it. */
  windup = 0;
  strike = 0;
  /** A pose nobody else has, over all the others (playing a flute, both feet on a scooter). */
  own: OwnPose | null = null;
  /** On top of that, for a moment (arms up). */
  over: OwnPose | null = null;
  /** The whole body turned (rad) and raised (m) on top of the pose: spinning, hanging, lying in wait. */
  readonly turn = new THREE.Euler();
  raise = 0;
  /** 0..1 the skirt of a long coat spread out, by turning on the spot. */
  flare = 0;
  private turned = false;
  private readonly poser: Poser = {
    to: (j, k, rx, ry = 0, rz = 0) => this.mix(JOINT[j], k, rx, ry, rz),
    add: (j, rx, ry = 0, rz = 0) => {
      const q = this.joints[JOINT[j]];
      q.rx += rx;
      q.ry += ry;
      q.rz += rz;
    },
  };

  /** Extra light on this person alone (a sign or a lamp close by). */
  readonly local = new THREE.Color(0, 0, 0);

  constructor(look: PersonLook) {
    this.look = look;
    const h = look.height;
    const w = look.width;
    this.seed = (look.height * 7919 + look.width * 104729 + look.top.charCodeAt(1) * 31 + look.hair.charCodeAt(2)) % 6.28;
    this.bodyCenterY = 0.74 * h;
    this.root.add(this.pose);
    this.pose.position.y = this.bodyCenterY;

    const T = TORSO[look.outfit];
    const shX = T.shoulder * w;
    const hipX = 0.092 * w;
    const rest = (o: THREE.Object3D, parent: THREE.Object3D, x: number, y: number, z: number, px: number, py: number, pz: number) => {
      o.position.set(x - px, y - py, z - pz);
      parent.add(o);
      return [x, y, z];
    };
    const cy = this.bodyCenterY;
    const R: number[][] = [];
    R[B.hip] = [0, cy, 0];
    R[B.chest] = rest(this.chest, this.pose, 0, WAIST_Y * h, 0, 0, cy, 0);
    R[B.head] = rest(this.head, this.chest, 0, HEAD_Y * h, 0, 0, WAIST_Y * h, 0);
    for (const s of [1, -1] as const) {
      const L = s > 0;
      const ua = L ? this.armL : this.armR;
      const fa = L ? this.foreL : this.foreR;
      const hand = L ? this.handL : this.handR;
      R[L ? B.uaL : B.uaR] = rest(ua, this.chest, s * shX, SHOULDER_Y * h, 0, 0, WAIST_Y * h, 0);
      R[L ? B.faL : B.faR] = rest(fa, ua, s * shX, ELBOW_Y * h, 0, s * shX, SHOULDER_Y * h, 0);
      rest(hand, fa, s * shX, (WRIST_Y - 0.045) * h, 0.01, s * shX, ELBOW_Y * h, 0);
      const th = L ? this.thighL : this.thighR;
      const sh = L ? this.shinL : this.shinR;
      const ft = L ? this.footL : this.footR;
      R[L ? B.thL : B.thR] = rest(th, this.pose, s * hipX, HIP_Y * h, 0, 0, cy, 0);
      R[L ? B.shL : B.shR] = rest(sh, th, s * hipX, KNEE_Y * h, 0, s * hipX, HIP_Y * h, 0);
      R[L ? B.ftL : B.ftR] = rest(ft, sh, s * hipX, ANKLE_Y * h, 0, s * hipX, KNEE_Y * h, 0);
    }
    const hy = HEAD_Y * h;
    R[B.pup] = rest(this.pupils, this.head, 0, hy, 0, 0, hy, 0);
    const lidTop = Math.sin(EYE_EL + EYE_RE * 1.2) * HR;
    R[B.lid] = rest(this.lids, this.head, 0, hy + lidTop, 0, 0, hy, 0);
    for (const s of [1, -1] as const) {
      dirTo(s * EYE_AZ, BROW_EL, P0);
      headPoint(P0.x, P0.y, P0.z, 0, P1);
      R[s > 0 ? B.brL : B.brR] = rest(s > 0 ? this.browL : this.browR, this.head, P1.x, hy + P1.y, P1.z, 0, hy, 0);
    }
    dirTo(0, MOUTH_EL, P0);
    headPoint(P0.x, P0.y, P0.z, 0, P1);
    R[B.mouth] = rest(this.mouth, this.head, P1.x, hy + P1.y, P1.z, 0, hy, 0);
    R[B.hem] = rest(this.hem, this.pose, 0, HEM_Y * h, 0, 0, cy, 0);
    this.rest = new Float32Array(R.flat());
    this.bones = [
      this.pose, this.chest, this.head, this.armL, this.foreL, this.armR, this.foreR, this.thighL, this.shinL, this.thighR, this.shinR, this.footL, this.footR,
      this.pupils, this.lids, this.browL, this.browR, this.mouth, this.hem,
    ];
    for (const g of [this.chest, this.head, this.armL, this.foreL, this.armR, this.foreR, this.thighL, this.shinL, this.thighR, this.shinR, this.footL, this.footR]) this.joints.push({ g, rx: 0, ry: 0, rz: 0 });

    const k = new Sink();
    this.buildBody(k, T, h, w, shX, hipX);
    const mouthRoll = Math.abs(Math.sin(this.seed * 5.1));
    this.mouthW = 0.95 + mouthRoll * 0.45;
    this.mouthH = 0.22 + (1 - mouthRoll) * 0.2;
    this.buildHead(k, hy);
    look.wear?.(this.tailor(k, T, h, w, shX, hipX, hy));
    const g = k.build(true);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8 * h, 0), 1.35);
    this.skin = new THREE.Mesh(g, PUPPET);
    this.skin.onBeforeRender = () => {
      writeBones(this.bones, this.rest, this.boneArr);
      // (nearly everybody's is the same one; somebody with a coat like no other brings their own)
      const m = this.skin.material as THREE.ShaderMaterial;
      const u = m.uniforms;
      u.uBones.value = this.boneArr;
      const hit = u.uHit.value as THREE.Vector4;
      if (this.warn > 0.02 && this.flash < 0.3) {
        const c = WARN[this.warnAs];
        hit.set(c.r, c.g, c.b, this.warn * (0.34 + 0.14 * Math.sin(performance.now() * (this.warn > 0.7 ? 0.045 : 0.02))));
      } else hit.set(1, 1, 1, this.flash);
      u.uLocal.value = this.local;
      m.uniformsNeedUpdate = true;
    };
    this.root.add(this.skin);

    // ---- loose things: they can be taken away, so they are their own meshes
    if (look.tie) {
      const tie = toyMesh([
        [new THREE.BoxGeometry(0.05, 0.2, 0.014).translate(0, -0.09, 0), look.tie],
        [new THREE.SphereGeometry(0.028, 8, 6).scale(1.2, 0.8, 0.7), shade(look.tie, 0.85)],
      ]);
      tie.position.set(0.012, 1.0 * h - WAIST_Y * h, T.depth * 0.216 * w + 0.004);
      tie.rotation.set(-0.12, 0, 0.18); // loosened
      this.chest.add(tie);
      this.tieMesh = tie;
    }
    if (look.phone) {
      const phone = toyMesh([
        [new THREE.BoxGeometry(0.075, 0.15, 0.014), '#20242d'],
        [new THREE.BoxGeometry(0.066, 0.136, 0.004).translate(0, 0, 0.0075), '#a9d2ff', 0.85],
      ]);
      phone.position.set(0, -0.045, 0.062);
      phone.rotation.set(0.15, Math.PI, 0);
      this.handR.add(phone);
      this.phoneMesh = phone;
    }
    if (look.backpack) {
      const c = look.backpack;
      const bp = new THREE.Group();
      const m = toyMesh([
        [new THREE.CapsuleGeometry(0.16, 0.17, 5, 14).scale(1.18, 1, 0.72), c],
        [new THREE.CapsuleGeometry(0.1, 0.05, 4, 12).rotateZ(Math.PI / 2).scale(1.05, 0.95, 0.55).translate(0, -0.07, -0.1), shade(c, 0.82)],
        [new THREE.TorusGeometry(0.035, 0.009, 6, 12).translate(0, 0.25, 0), shade(c, 0.6)],
        [new THREE.BoxGeometry(0.036, 0.36, 0.022).translate(0.115, 0.0, 0.125), shade(c, 0.6)],
        [new THREE.BoxGeometry(0.036, 0.36, 0.022).translate(-0.115, 0.0, 0.125), shade(c, 0.6)],
        [new THREE.BoxGeometry(0.05, 0.02, 0.012).translate(0, 0.02, -0.122), '#f0e9d8'],
      ]);
      bp.add(m);
      bp.position.set(0, 0.9 * h - this.bodyCenterY, -0.27);
      this.pose.add(bp);
      this.backpackMesh = bp;
    }
    if (look.bag) {
      const c = look.bag;
      const bag = toyMesh([
        [new THREE.BoxGeometry(0.34, 0.24, 0.1).translate(0, -0.2, 0), c],
        [new THREE.BoxGeometry(0.345, 0.03, 0.105).translate(0, -0.1, 0), shade(c, 0.75)],
        [new THREE.TorusGeometry(0.06, 0.011, 6, 14, Math.PI).translate(0, -0.08, 0), shade(c, 0.6)],
        [new THREE.BoxGeometry(0.045, 0.03, 0.012).translate(0, -0.13, 0.054), '#d9b25a'],
      ]);
      bag.rotation.y = Math.PI / 2;
      this.handL.add(bag);
      this.bagMesh = bag;
    }

    // sweat drop by the temple
    this.sweat = new THREE.Mesh(
      geo('sweat', () => {
        const s = new Sink();
        s.add(new THREE.SphereGeometry(0.03, 10, 8), '#8fd8ff', null, 0, 0, null, 0.4);
        s.add(new THREE.ConeGeometry(0.0272, 0.06, 10).translate(0, 0.038, 0), '#8fd8ff', null, 0, 0, null, 0.4);
        return s.build(false);
      }),
      TOY,
    );
    this.sweat.position.set(0.2, 0.12, 0.17);
    this.sweat.visible = false;
    this.head.add(this.sweat);

    // 파스 (pain relief patch), shown after a lesson
    this.pas = new THREE.Mesh(
      geo('pas', () => {
        const s = new Sink();
        s.add(patch(-0.35, 0.62, 0.3, 0.13, 0.034, { tilt: 0.6 }), '#f6efe2');
        s.add(patch(-0.35, 0.62, 0.12, 0.13, 0.036, { tilt: 0.6 }), '#e6d8bd');
        return s.build(false);
      }),
      TOY,
    );
    this.pas.visible = false;
    this.head.add(this.pas);

    // every joint starts where the idle pose wants it
    this.animate(1, this.seed, 0.5);
  }

  // ---------------------------------------------------------------- modelling

  private tailor(k: Sink, T: (typeof TORSO)[Outfit], h: number, w: number, shX: number, hipX: number, hy: number): Tailor {
    const limb: Partial<Record<BoneName, number>> = { uaL: shX, faL: shX, uaR: -shX, faR: -shX, thL: hipX, shL: hipX, ftL: hipX, thR: -hipX, shR: -hipX, ftR: -hipX };
    const robe: Skinner = (_x, y, _z, out) => {
      const low = y < 0.63 * h;
      out[0] = low ? B.hem : B.hip;
      out[1] = low ? B.hip : B.chest;
      out[2] = low ? THREE.MathUtils.smoothstep(y, 0.5 * h, 0.63 * h) : THREE.MathUtils.smoothstep(y, (WAIST_Y - 0.05) * h, (WAIST_Y + 0.16) * h);
    };
    return {
      h, w,
      front: (r) => r * w * T.depth,
      put: (bone, g, color, x, y, z, o = {}) => {
        const s = o.s ?? 1;
        const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
        const [rx, ry, rz] = o.r ?? [0, 0, 0];
        const m = at((limb[bone] ?? 0) + x, y * h, z, sx, sy, sz, rx, ry, rz);
        if (o.robe) k.skinned(g, color, m, robe, o.glow ?? 0);
        else k[o.fine ? 'fine' : 'add'](g, color, m, B[bone], B[bone], null, o.glow ?? 0);
      },
      onHead: (g, color, glow = 0) => k.add(g, color, at(0, hy, 0), B.head, B.head, null, glow),
    };
  }

  private buildBody(k: Sink, T: (typeof TORSO)[Outfit], h: number, w: number, shX: number, hipX: number): void {
    const L = this.look;
    const long = L.outfit === 'padding' || L.outfit === 'coat';
    const glove = L.gloves ?? L.skin;
    const shoe = L.shoes ?? '#22242a';
    const waist: Weight = (_x, y) => THREE.MathUtils.smoothstep(y, (WAIST_Y - 0.1) * h, (WAIST_Y + 0.16) * h);
    const torso = lathe(`torso-${L.outfit}`, T.pts, 20);
    // the skirt of a long coat has a bone of its own: it swings with the legs and folds up when sitting
    const body: Skinner = (_x, y, _z, out) => {
      if (long && y < 0.63 * h) {
        out[0] = B.hem;
        out[1] = B.hip;
        out[2] = THREE.MathUtils.smoothstep(y, 0.5 * h, 0.63 * h);
      } else {
        out[0] = B.hip;
        out[1] = B.chest;
        out[2] = waist(0, y, 0);
      }
    };
    k.skinned(torso, L.top, at(0, 0, 0, w, h, w * T.depth), body);
    const front = (r: number) => r * w * T.depth; // z of the torso front at a radius

    // ---- outfit details
    if (L.outfit === 'suit' || L.outfit === 'uniform') {
      // open collar: a white shirt wedge with lapels on both sides
      const shirt = L.outfit === 'suit' ? '#f6f4ee' : '#dfe9f2';
      k.add(geo('shirtV', () => new THREE.SphereGeometry(0.1, 14, 10)), shirt, at(0, 1.0 * h, front(0.142), 0.72, 1.25, 0.42), B.chest);
      const lapel = geo('lapel', () => new THREE.CapsuleGeometry(0.02, 0.15, 3, 8));
      for (const s of [1, -1]) k.add(lapel, shade(L.top, 0.74), at(s * 0.062 * w, 0.985 * h, front(0.212), 1, h, 0.5, -0.12, 0, s * 0.34), B.chest);
      const btn = geo('button', () => new THREE.SphereGeometry(0.013, 8, 6));
      for (const y of [0.76, 0.68]) k.fine(btn, shade(L.top, 0.5), at(0, y * h, front(0.207), 1, 1, 0.6), B.hip, B.chest, waist);
      if (L.outfit === 'uniform') {
        k.fine(geo('badge', () => new THREE.BoxGeometry(0.05, 0.022, 0.01)), '#e8c65a', at(0.09 * w, 0.93 * h, front(0.2), 1, 1, 1, 0, 0.35, 0), B.chest);
      }
    } else if (L.outfit === 'padding') {
      k.fine(geo('zip', () => new THREE.CapsuleGeometry(0.009, 0.42, 2, 6)), shade(L.top, 0.55), at(0, 0.84 * h, front(0.277), 1, h, 1), B.hip, B.chest, waist);
      k.add(geo('collarPad', () => new THREE.TorusGeometry(0.125, 0.05, 8, 18)), shade(L.top, 0.92), at(0, 1.105 * h, 0.005, w, w * 0.94, 1, Math.PI / 2 - 0.12, 0, 0), B.chest);
      // hood lying on the back
      k.add(geo('hoodDown', () => new THREE.SphereGeometry(0.15, 16, 12)), shade(L.top, 0.94), at(0, 1.07 * h, -0.17, 1.16 * w, 0.72, 0.72, 0.35, 0, 0), B.chest);
      const pk = geo('pocketSlit', () => new THREE.CapsuleGeometry(0.008, 0.1, 2, 6));
      for (const s of [1, -1]) k.fine(pk, shade(L.top, 0.6), at(s * 0.16 * w, 0.66 * h, front(0.222), 1, 1, 1, 0, 0, s * -0.25), B.hip, B.chest, waist);
    } else if (L.outfit === 'coat') {
      const lapel = geo('lapelC', () => new THREE.CapsuleGeometry(0.03, 0.17, 3, 8));
      for (const s of [1, -1]) k.add(lapel, shade(L.top, 0.82), at(s * 0.072 * w, 0.98 * h, front(0.212), 1, h, 0.5, -0.14, 0, s * 0.36), B.chest);
      k.add(geo('knit', () => new THREE.SphereGeometry(0.1, 14, 10)), blend(L.bottom, '#f4eee2', 0.7), at(0, 1.02 * h, front(0.138), 0.62, 1.05, 0.42), B.chest);
      k.add(geo('belt', () => new THREE.TorusGeometry(0.2, 0.021, 8, 24)), shade(L.top, 0.66), at(0, 0.735 * h, 0, 1.075 * w, 1.075 * w * T.depth, 1, Math.PI / 2, 0, 0), B.hip, B.chest, waist);
      k.fine(geo('buckle', () => new THREE.BoxGeometry(0.055, 0.05, 0.02)), shade(L.top, 0.45), at(0.03, 0.735 * h, front(0.226)), B.hip, B.chest, waist);
      const btn = geo('buttonC', () => new THREE.SphereGeometry(0.017, 8, 6));
      for (const y of [0.86, 0.64]) for (const s of [1, -1]) k.fine(btn, shade(L.top, 0.45), at(s * 0.05, y * h, front(y > 0.8 ? 0.212 : 0.216), 1, 1, 0.6), B.hip, B.chest, waist);
    } else if (L.outfit === 'hoodie') {
      k.add(geo('hoodTorus', () => new THREE.TorusGeometry(0.135, 0.058, 8, 18)), L.top, at(0, 1.085 * h, -0.025, 1.02 * w, 1.04, 1.05, Math.PI / 2 - 0.42, 0, 0), B.chest);
      k.add(geo('hoodBack', () => new THREE.SphereGeometry(0.14, 16, 12)), shade(L.top, 0.94), at(0, 1.03 * h, -0.17, 1.05 * w, 0.95, 0.6, 0.3, 0, 0), B.chest);
      k.add(geo('kanga', () => new THREE.CapsuleGeometry(0.05, 0.14, 4, 10).rotateZ(Math.PI / 2)), shade(L.top, 0.88), at(0, 0.68 * h, front(0.203), 1, 1.05, 0.45), B.hip, B.chest, waist);
      const cord = geo('cord', () => new THREE.CapsuleGeometry(0.007, 0.1, 2, 6));
      for (const s of [1, -1]) k.fine(cord, '#f3f0e8', at(s * 0.042, 0.97 * h, front(0.222), 1, 1, 1, -0.1, 0, s * 0.06), B.chest);
      k.add(geo('hem', () => new THREE.TorusGeometry(0.205, 0.02, 8, 24)), shade(L.top, 0.8), at(0, 0.5 * h, 0, 1.03 * w, 1.03 * w * T.depth, 1.3, Math.PI / 2, 0, 0), B.hip);
    } else {
      // knitted jumper: crew neck and a chest stripe
      k.add(geo('crew', () => new THREE.TorusGeometry(0.095, 0.024, 8, 20)), shade(L.top, 0.78), at(0, 1.085 * h, 0.004, w, w * 0.92, 1, Math.PI / 2 - 0.12, 0, 0), B.chest);
      k.add(lathe('stripe', [[0.2095, 0.8], [0.2125, 0.82], [0.2145, 0.86], [0.213, 0.88]], 20), blend(L.top, '#fff6e6', 0.75), at(0, 0, 0, w * 1.012, h, w * T.depth * 1.012), B.hip, B.chest, waist);
      k.add(geo('hem', () => new THREE.TorusGeometry(0.205, 0.02, 8, 24)), shade(L.top, 0.8), at(0, 0.5 * h, 0, 1.0 * w, 1.0 * w * T.depth, 1.2, Math.PI / 2, 0, 0), B.hip);
    }
    if (!long) k.add(lathe('pelvis', [[0, 0.43], [0.15, 0.435], [0.192, 0.47], [0.2, 0.53], [0.18, 0.58], [0, 0.585]], 18), L.bottom, at(0, 0, 0, w, h, w * T.depth * 1.02), B.hip);
    if (L.apron) {
      k.add(lathe('apron', [[0.222, 0.42], [0.236, 0.5], [0.226, 0.7], [0.228, 0.9], [0.222, 0.96]], 20), L.apron, at(0, 0, 0.028, w * 0.98, h, w * T.depth * 0.98), B.hip, B.chest, waist);
    }
    if (L.scarf) {
      k.add(geo('scarf', () => new THREE.TorusGeometry(0.125, 0.062, 8, 18)), L.scarf, at(0, 1.11 * h, 0.012, 1.02, 1.0, 1.05, Math.PI / 2 - 0.1, 0, 0), B.chest);
      k.add(geo('scarfTail', () => new THREE.CapsuleGeometry(0.044, 0.2, 4, 10)), shade(L.scarf, 0.92), at(0.075, 0.95 * h, front(0.235) + 0.015, 1, 1, 0.42, -0.1, 0, 0.12), B.chest);
    }
    if (L.lanyard) {
      const cord = geo('lanyardCord', () => new THREE.CapsuleGeometry(0.007, 0.22, 2, 6));
      for (const s of [1, -1]) k.fine(cord, L.lanyard, at(s * 0.045, 0.985 * h, front(0.225), 1, 1, 1, -0.14, 0, s * -0.36), B.chest);
      k.add(geo('idCard', () => new THREE.BoxGeometry(0.075, 0.1, 0.01)), '#fbfaf4', at(0, 0.83 * h, front(0.235)), B.chest);
      k.fine(geo('idStripe', () => new THREE.BoxGeometry(0.075, 0.026, 0.013)), L.lanyard, at(0, 0.862 * h, front(0.235)), B.chest);
    }
    // neck
    k.add(geo('neck', () => new THREE.CylinderGeometry(0.062, 0.07, 0.12, 14)), shade(L.skin, 0.92), at(0, NECK_Y * h, 0), B.chest, B.head, (_x, y) => THREE.MathUtils.smoothstep(y, (NECK_Y - 0.05) * h, (NECK_Y + 0.05) * h));

    // ---- arms: one tube from the shoulder to the cuff, bent at the elbow
    const r = T.arm;
    const puffy = L.outfit === 'padding';
    const armPts: [number, number][] = [];
    const armLen = SHOULDER_Y - WRIST_Y;
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const roll = puffy ? 0.012 * Math.abs(Math.sin(t * Math.PI * 4)) : 0;
      armPts.push([THREE.MathUtils.lerp(r * 1.08, r * 0.8, t) + roll, -armLen * t]);
    }
    const arm = lathe(`arm-${r}-${puffy}`, [[0, r * 0.98], [r * 0.55, r * 0.84], [r * 0.95, r * 0.42], ...armPts, [r * 0.55, -armLen - 0.004], [0, -armLen - 0.004]].reverse() as [number, number][], 12);
    // ---- legs
    const legPts: [number, number][] = [[0, 0.09], [0.075, 0.07], [0.1, 0.02], [0.101, -0.04], [0.094, -0.1], [0.086, -0.17], [0.083, -0.2], [0.082, -0.23], [0.081, -0.27], [0.079, -0.33], [0.079, -0.4], [0.08, -0.425], [0.05, -0.43], [0, -0.43]];
    const leg = lathe('leg', legPts.slice().reverse() as [number, number][], 12);
    const mitten = geo('mitten', () => new THREE.SphereGeometry(0.069, 12, 9));
    const thumb = geo('thumb', () => new THREE.SphereGeometry(0.027, 7, 5));
    const cuff = geo('cuff', () => new THREE.TorusGeometry(1, 0.2, 6, 14));
    const shoeTop = geo('shoeTop', () => new THREE.SphereGeometry(0.09, 14, 9));
    const sole = geo('sole', () => new THREE.CylinderGeometry(0.088, 0.09, 0.034, 14));
    const lace = geo('lace', () => new THREE.CapsuleGeometry(0.006, 0.05, 2, 6).rotateZ(Math.PI / 2));
    for (const s of [1, -1] as const) {
      const lf = s > 0;
      const ua = lf ? B.uaL : B.uaR;
      const fa = lf ? B.faL : B.faR;
      const elbow = bend(ELBOW_Y * h, 0.07 * h);
      const sleeve = L.sleeves ?? L.top;
      k.add(arm, L.bare ? L.skin : sleeve, at(s * shX, SHOULDER_Y * h, 0, Math.sqrt(w) * (L.bare ? 0.9 : 1), h, Math.sqrt(w) * (L.bare ? 0.9 : 1)), ua, fa, elbow);
      if (L.bare === 'half') k.add(lathe('sleeveShort', [[0.062, -0.17], [0.09, -0.168], [0.088, -0.08], [0.083, 0], [0.074, 0.05], [0.03, 0.082], [0, 0.084]], 14), sleeve, at(s * shX, SHOULDER_Y * h, 0, Math.sqrt(w), h, Math.sqrt(w)), ua);
      if (!L.bare) k.add(cuff, shade(sleeve, 0.76), at(s * shX, (WRIST_Y + 0.012) * h, 0, r * 0.78, r * 0.78, r * 0.7, Math.PI / 2, 0, 0), fa);
      k.add(mitten, glove, at(s * shX, (WRIST_Y - 0.045) * h, 0.006, 0.94, 1.1, 0.9), fa);
      k.fine(thumb, glove, at(s * (shX - 0.02), (WRIST_Y - 0.03) * h, 0.062), fa);
      const th = lf ? B.thL : B.thR;
      const sh = lf ? B.shL : B.shR;
      const ft = lf ? B.ftL : B.ftR;
      k.add(leg, L.shorts ? L.skin : L.bottom, at(s * hipX, HIP_Y * h, 0, w * (L.shorts ? 0.88 : 1), h, w * (L.shorts ? 0.88 : 1)), th, sh, bend(KNEE_Y * h, 0.065 * h));
      if (L.shorts) k.add(lathe('shortsLeg', [[0.07, -0.19], [0.112, -0.188], [0.113, -0.1], [0.106, 0.03], [0.08, 0.08], [0, 0.095]], 14), L.bottom, at(s * hipX, HIP_Y * h, 0, w, h, w), th);
      if (L.socks) k.add(lathe('sock', [[0.03, 0.03], [0.083, 0.035], [0.082, 0.1], [0.087, 0.155], [0.079, 0.165], [0.04, 0.165]], 14), L.socks, at(s * hipX, 0, 0, w, h, w), ft, sh, (_x, y) => THREE.MathUtils.smoothstep(y, 0.06 * h, 0.1 * h));
      if (L.slippers) {
        // 삼선 슬리퍼: the toes look out in front
        k.add(shoeTop, L.socks ?? L.skin, at(s * hipX, 0.052, 0.04, 0.84, 0.5, 1.36), ft);
        k.add(sole, shade(L.slippers, 0.8), at(s * hipX, 0.02, 0.046, 1.08, 1.2, 1.62), ft);
        k.add(shoeTop, L.slippers, at(s * hipX, 0.06, 0.062, 0.98, 0.66, 0.66), ft);
        for (const q of [-0.024, 0, 0.024]) k.fine(geo('stripe3', () => new THREE.TorusGeometry(0.0885, 0.006, 5, 12, Math.PI)), '#fbfaf4', at(s * hipX, 0.058, 0.062 + q, 0.99, 0.69 - Math.abs(q) * 2.4, 1), ft);
        continue;
      }
      k.add(shoeTop, shoe, at(s * hipX, 0.055, 0.042, 0.92, 0.68, 1.42), ft);
      k.add(sole, blend(shoe, '#f4efe4', 0.72), at(s * hipX, 0.017, 0.042, 0.95, 1, 1.45), ft);
      for (const z of [0.06, 0.085]) k.fine(lace, blend(shoe, '#ffffff', 0.5), at(s * hipX, 0.112 - (z - 0.06) * 0.6, z), ft);
    }
  }

  private buildHead(k: Sink, hy: number): void {
    const L = this.look;
    const M = at(0, hy, 0).clone();
    const skin = L.skin;
    k.add(headBall(), skin, M, B.head);
    const ear = geo('ear', () => new THREE.SphereGeometry(0.05, 9, 7));
    for (const s of [1, -1]) {
      k.add(ear, shade(skin, 0.94), at(s * 0.268, hy - 0.025, -0.012, 0.45, 1, 0.8), B.head);
      k.fine(ear, shade(skin, 0.76), at(s * 0.281, hy - 0.025, -0.004, 0.28, 0.58, 0.45), B.head);
    }
    if (L.earphones) {
      const pod = geo('pod', () => new THREE.CapsuleGeometry(0.014, 0.03, 3, 8));
      for (const s of [1, -1]) k.fine(pod, '#fbfbfb', at(s * 0.283, hy - 0.045, 0.012, 1, 1, 1, 0, 0, s * 0.15), B.head);
    }

    const D = (g: THREE.BufferGeometry, color: string, bone = B.head as number) => k.add(g, color, M, bone);
    const d = (g: THREE.BufferGeometry, color: string, bone = B.head as number) => k.fine(g, color, M, bone);
    // ---- eyes
    for (const s of [1, -1]) {
      D(patch(s * EYE_AZ, EYE_EL + 0.014, EYE_RA * 1.13, EYE_RE * 1.11, 0.0026), INK);
      D(patch(s * EYE_AZ, EYE_EL, EYE_RA, EYE_RE, 0.0044), '#fffdf6');
      D(patch(s * EYE_AZ, EYE_EL - 0.004, 0.098, 0.125, 0.0064), '#201a1d', B.pup);
      d(patch(s * EYE_AZ + 0.034, EYE_EL + 0.05, 0.034, 0.038, 0.0078), '#ffffff', B.pup);
      d(patch(s * EYE_AZ - 0.03, EYE_EL - 0.058, 0.017, 0.019, 0.0078), '#e6e2f2', B.pup);
      // eyelid with a dark lash line, scaled down from the top of the eye
      D(patch(s * EYE_AZ, EYE_EL, EYE_RA * 1.17, EYE_RE * 1.17, 0.0092), shade(skin, 0.93), B.lid);
      if (L.smile) D(patch(s * EYE_AZ, EYE_EL - 0.075, EYE_RA * 1.02, EYE_RE * 0.86, 0.0106, { from: Math.PI * 0.08, to: Math.PI * 0.92, inner: 0.74 }), INK, B.lid);
      else d(patch(s * EYE_AZ, EYE_EL, EYE_RA * 1.2, EYE_RE * 1.2, 0.0102, { from: Math.PI * 1.04, to: Math.PI * 1.96, inner: 0.88 }), INK, B.lid);
      // brows
      D(patch(s * EYE_AZ, BROW_EL, 0.155, 0.032, 0.006, { arch: 0.03, tilt: s * -0.05 }), L.hairStyle === 'bald' ? shade(skin, 0.5) : shade(L.hair, 0.85), s > 0 ? B.brL : B.brR);
      if (L.darkCircles) d(patch(s * EYE_AZ, EYE_EL, EYE_RA * 1.16, EYE_RE * 1.3, 0.0018, { from: Math.PI * 1.08, to: Math.PI * 1.92, inner: 0.6 }), blend(skin, '#7a5470', 0.62));
    }
    if (L.mask) {
      k.add(shell('mask', (az) => (Math.abs(az) < 66 ? 144 - 12 * (Math.abs(az) / 66) : 98.5), (az, t) => (Math.abs(az) < 62 ? 0.02 + 0.014 * Math.cos(az * DEG * 1.3) * Math.sin(Math.PI * t) : 0.004), (az) => (Math.abs(az) < 66 ? 98 + 9 * Math.sin(Math.min(1, Math.abs(az) / 26) * (Math.PI / 2)) - 6 * THREE.MathUtils.smoothstep(Math.abs(az), 34, 66) : 97), 40), '#f8f9fa', M, B.head);
      k.fine(geo('maskFold', () => new THREE.CapsuleGeometry(0.0035, 0.15, 2, 6).rotateZ(Math.PI / 2)), '#cfd6de', at(0, hy - 0.128, 0.266, 1, 1, 1), B.head);
    } else {
      k.add(geo('nose', () => new THREE.SphereGeometry(0.026, 9, 7)), L.flushed ? blend(skin, '#e0523e', 0.6) : shade(skin, 0.9), at(0, hy - 0.062, 0.252, 1.05, 0.85, 0.7), B.head);
      const blush = blend(skin, L.flushed ? '#e8463a' : '#f07b74', L.flushed ? 0.62 : 0.42);
      for (const s of [1, -1]) D(patch(s * 0.68, -0.31, L.flushed ? 0.2 : 0.145, L.flushed ? 0.15 : 0.1, 0.0022), blush);
      if (L.smile) D(patch(0, MOUTH_EL + 0.055, 0.165, 0.17, 0.004, { from: Math.PI, to: Math.PI * 2, rings: 2 }), '#6b2a2e', B.mouth);
      else D(patch(0, MOUTH_EL, 0.105, 0.105, 0.004), '#5c2529', B.mouth);
    }
    if (L.shades) {
      D(patch(0, EYE_EL + 0.035, 0.84, 0.245, 0.013, { rings: 4 }), '#1c1d24');
      D(patch(0, EYE_EL + 0.035, 0.78, 0.195, 0.0185, { rings: 4 }), L.shades);
      for (const s of [1, -1]) D(patch(s * 0.36 - 0.1, EYE_EL + 0.12, 0.13, 0.026, 0.0215, { tilt: 0.12 }), '#fff8ea');
    }
    if (L.glasses) {
      const ring = geo('glassRing', () => new THREE.TorusGeometry(0.066, 0.0065, 6, 20));
      for (const s of [1, -1]) k.add(ring, '#23252b', at(s * 0.094, hy - 0.008, 0.253, 1, 0.94, 1, -0.02, s * 0.36, 0), B.head);
      k.fine(geo('bridge', () => new THREE.CapsuleGeometry(0.005, 0.03, 2, 6).rotateZ(Math.PI / 2)), '#23252b', at(0, hy + 0.004, 0.274), B.head);
      const temple = geo('temple', () => new THREE.CapsuleGeometry(0.0055, 0.1, 2, 5).rotateX(Math.PI / 2));
      for (const s of [1, -1]) {
        k.fine(temple, '#23252b', at(s * 0.202, hy, 0.19, 1, 1, 1, 0, s * -0.76, 0), B.head);
        k.fine(temple, '#23252b', at(s * 0.266, hy + 0.002, 0.088, 1, 1, 1, 0, s * -0.3, 0), B.head);
      }
    }
    this.buildHair(k, M, hy);
    if (L.hood) {
      const e = hairline(47, 134, 150);
      D(shell('hoodUp', e, (az, t) => 0.066 + 0.035 * THREE.MathUtils.smoothstep(Math.abs(az), 100, 170) * Math.sin(Math.PI * t)), L.hood);
    }
    if (L.headband) {
      k.add(shell('band', () => 66, (_az, t) => 0.045 + 0.01 * Math.sin(Math.PI * t), () => 52), L.headband, M, B.head);
      k.add(geo('bandTail', () => new THREE.CapsuleGeometry(0.022, 0.15, 3, 8)), L.headband, at(0.2, hy + 0.02, -0.22, 1, 1, 0.35, 0.3, 0.4, 0.5), B.head);
    }
  }

  private buildHair(k: Sink, M: THREE.Matrix4, hy: number): void {
    const L = this.look;
    const hair = L.hair;
    const add = (g: THREE.BufferGeometry, c: string, m: THREE.Matrix4 = M) => k.add(g, c, m, B.head);
    const zig = (n: number, amp: number) => (az: number) => amp * Math.abs(((((az / 360) * n) % 1) + 1) % 1 - 0.5) * 2;
    const teeth = zig(18, 7);
    switch (L.hairStyle) {
      case 'bald':
        add(shell('bald', (az) => 98 + 14 * THREE.MathUtils.smoothstep(Math.abs(az), 66, 120), (az, t) => (Math.abs(az) < 68 ? -0.014 : 0.03 * THREE.MathUtils.smoothstep(Math.abs(az), 66, 96) * Math.sqrt(Math.sin(Math.PI * Math.min(1, t + 0.12)))), (az) => 97 - 25 * THREE.MathUtils.smoothstep(Math.abs(az), 66, 100)), hair);
        break;
      case 'short': {
        const e = hairline(52, 84, 112);
        add(shell('short', (az) => e(az) + (Math.abs(az) < 70 ? teeth(az) : 0), (az, t) => 0.036 + 0.012 * Math.cos(az * DEG) * (1 - t)), hair);
        break;
      }
      case 'twoblock': {
        // short clipped sides under a parted top
        const e = hairline(56, 92, 116);
        add(shell('tb-under', (az) => (Math.abs(az) < 58 ? 40 : e(az)), () => 0.013), shade(hair, 1.35));
        add(shell('tb-top', (az) => 50 + 24 * Math.exp(-(((az - 52) / 26) ** 2)) + 20 * Math.exp(-(((az + 42) / 24) ** 2)) + (Math.abs(az) > 95 ? 14 : 0) + teeth(az) * 0.5, (az, t) => 0.05 + 0.014 * Math.cos(az * DEG) * (1 - t)), hair);
        break;
      }
      case 'bob': {
        const e = hairline(60, 126, 134);
        add(shell('bob', (az) => e(az) + (Math.abs(az) < 34 ? teeth(az) * 0.4 : 0), (az, t) => 0.042 + 0.03 * THREE.MathUtils.smoothstep(Math.abs(az), 40, 90) * t), hair);
        break;
      }
      case 'ponytail': {
        const e = hairline(50, 82, 112);
        add(shell('pony', e, () => 0.027), hair);
        add(geo('tail', () => new THREE.CapsuleGeometry(0.062, 0.2, 6, 14)), hair, at(0, hy + 0.0, -0.335, 1, 1, 0.85, 0.32, 0, 0));
        add(geo('hairTie', () => new THREE.TorusGeometry(0.042, 0.017, 8, 16)), '#d0444f', at(0, hy + 0.115, -0.277, 1, 1, 1, 0.5, 0, 0));
        break;
      }
      case 'bun': {
        const e = hairline(50, 84, 114);
        add(shell('bunHair', e, () => 0.028), hair);
        add(geo('bun', () => new THREE.SphereGeometry(0.095, 16, 12)), hair, at(0, hy + 0.262, -0.12, 1.05, 0.9, 1.05));
        add(geo('hairTie', () => new THREE.TorusGeometry(0.042, 0.017, 8, 16)), '#e0a94a', at(0, hy + 0.215, -0.1, 1.35, 1.35, 1, Math.PI / 2 - 0.45, 0, 0));
        break;
      }
      case 'perm': {
        const e = hairline(54, 92, 118);
        add(shell('permBase', e, () => 0.04), hair);
        const curl = geo('curl', () => new THREE.SphereGeometry(0.068, 9, 6));
        for (let i = 0; i < 24; i += 1) {
          const ring = i < 11 ? 0 : i < 19 ? 1 : 2;
          const n = ring === 0 ? 11 : ring === 1 ? 8 : 5;
          const a = ((i % n) / n) * Math.PI * 2 + ring * 0.4;
          const el = ring === 0 ? 0.42 : ring === 1 ? 0.88 : 1.32;
          if (ring === 0 && Math.cos(a) > 0.86) continue;
          dirTo(a, el - (Math.cos(a) < 0 && ring === 0 ? 0.42 : 0), P0);
          headPoint(P0.x, P0.y, P0.z, 0.036, P1);
          const v = P1.clone();
          add(curl, i % 3 === 0 ? shade(hair, 1.14) : hair, at(v.x, hy + v.y, v.z, 1.02));
        }
        break;
      }
      case 'long': {
        const e = hairline(54, 122, 138);
        add(shell('long', (az) => e(az) - 9 * Math.exp(-(((az - 14) / 9) ** 2)), (az, t) => 0.034 + 0.026 * THREE.MathUtils.smoothstep(Math.abs(az), 40, 100) * t), hair);
        add(geo('longBack', () => new THREE.CapsuleGeometry(0.17, 0.24, 6, 18)), hair, at(0, hy - 0.24, -0.128, 1.22, 1, 0.56, 0.06, 0, 0));
        break;
      }
      case 'beanie': {
        const hat = L.hat ?? '#d9a62a';
        const e = hairline(66, 92, 112);
        add(shell('beanieHair', (az) => e(az) + (Math.abs(az) < 60 ? teeth(az) * 0.6 : 0), () => 0.02), hair);
        add(shell('beanie', (az) => 62 + 10 * (1 - Math.cos(az * DEG)) * 0.5, (_az, t) => 0.05 + 0.05 * (1 - t) ** 2), hat);
        add(shell('beanieFold', (az) => 68 + 10 * (1 - Math.cos(az * DEG)) * 0.5, () => 0.066, (az) => 50 + 10 * (1 - Math.cos(az * DEG)) * 0.5), shade(hat, 0.84));
        add(geo('pom', () => new THREE.SphereGeometry(0.066, 14, 10)), blend(hat, '#fff8ea', 0.75), at(0, hy + 0.385, -0.02));
        break;
      }
      case 'cap': {
        const hat = L.hat ?? hair;
        const e = hairline(64, 92, 112);
        add(shell('capHair', e, () => 0.018), hair);
        add(shell('capCrown', () => 66, (_az, t) => 0.046 + 0.022 * (1 - t)), hat);
        add(shell('capBand', () => 68, () => 0.052, () => 60), shade(hat, 0.8));
        add(geo('brim', () => new THREE.CylinderGeometry(0.17, 0.18, 0.02, 20, 1, false, -Math.PI / 2, Math.PI)), shade(hat, 0.72), at(0, hy + 0.12, 0.205, 1.16, 1, 1.12, 0.3, 0, 0));
        add(geo('capButton', () => new THREE.SphereGeometry(0.02, 8, 6)), shade(hat, 0.7), at(0, hy + 0.332, 0));
        break;
      }
    }
  }

  // ---------------------------------------------------------------- per frame

  showPas(): void {
    this.pas.visible = true;
  }

  get headWorldY(): number {
    return this.root.position.y + HEAD_Y * this.look.height;
  }

  private near = true;
  /** Far people are drawn without buttons, laces, lashes and the like. */
  setDetail(near: boolean): void {
    if (near === this.near) return;
    this.near = near;
    const g = this.skin.geometry;
    g.setDrawRange(0, near ? Infinity : (g.userData.main as number));
  }

  private band: THREE.Mesh | null = null;
  /** 각성: the loosened tie goes round the head. */
  tieOnHead(on: boolean): void {
    if (!this.tieMesh || !this.look.tie) return;
    this.tieMesh.visible = !on;
    if (on && !this.band) {
      const s = new Sink();
      s.add(shell('band', () => 66, (_az, t) => 0.045 + 0.01 * Math.sin(Math.PI * t), () => 52), this.look.tie);
      this.band = new THREE.Mesh(s.build(false), TOY);
      this.head.add(this.band);
    }
    if (this.band) this.band.visible = on;
  }


  private set(i: number, rx: number, ry = 0, rz = 0): void {
    const j = this.joints[i];
    j.rx = rx;
    j.ry = ry;
    j.rz = rz;
  }
  private mix(i: number, k: number, rx: number, ry: number, rz: number): void {
    if (k <= 0) return;
    const j = this.joints[i];
    j.rx += (rx - j.rx) * k;
    j.ry += (ry - j.ry) * k;
    j.rz += (rz - j.rz) * k;
  }

  /** Targets for every joint this frame, layered from idle up to the pose that matters most. */
  private poseTargets(t: number): void {
    const p = this.walkPhase;
    const a = Math.min(1.2, this.walkAmount);
    const run = this.run * Math.min(1, a);
    const at_ = this.attention;
    const s = Math.sin(p);
    const c = Math.cos(p);
    const idle = Math.sin(t * 1.7 + this.seed) * (1 - at_);
    const slow = Math.sin(t * 0.6 + this.seed * 3) * (1 - at_);
    // indices into joints: 0 chest 1 head 2 uaL 3 faL 4 uaR 5 faR 6 thL 7 shL 8 thR 9 shR 10 ftL 11 ftR
    const stride = (0.62 + run * 0.35) * a;
    this.set(0, 0.03 * a + run * 0.2 + idle * 0.012, s * -0.12 * a, slow * 0.018);
    this.set(1, -run * 0.12 + this.headDown, 0, slow * -0.02);
    this.set(6, s * stride, 0, 0.02);
    this.set(8, -s * stride, 0, -0.02);
    this.set(7, 0.08 * a + (1.05 + run * 0.5) * a * Math.max(0, -c));
    this.set(9, 0.08 * a + (1.05 + run * 0.5) * a * Math.max(0, c));
    this.set(10, -s * 0.3 * a);
    this.set(11, s * 0.3 * a);
    const elbow = -0.18 - 0.2 * a - run * 1.1;
    this.set(2, -s * (0.55 + run * 0.35) * a + idle * 0.03, 0, 0.1 * (1 - at_) + 0.03);
    this.set(4, s * (0.55 + run * 0.35) * a - idle * 0.03, 0, -0.1 * (1 - at_) - 0.03);
    this.set(3, elbow * (1 - at_));
    this.set(5, elbow * (1 - at_));

    const pk = this.pockets * (1 - at_) * (1 - run);
    if (pk > 0) {
      this.mix(2, pk, 0.12, 0, 0.3);
      this.mix(4, pk, 0.12, 0, -0.3);
      this.mix(3, pk, -0.55, 0, -0.42);
      this.mix(5, pk, -0.55, 0, 0.42);
    }
    if (this.phoneMesh?.visible && !this.phoneUp && a < 0.6) {
      // reading: elbow in, the phone in front of the chest
      this.mix(4, 0.9, -0.5, 0, -0.02);
      this.mix(5, 0.9, -1.5, 0, 0.36);
      this.joints[1].rx += 0.2;
    }
    if (this.sitting) {
      const sp = this.legSpread;
      this.mix(6, 1, -1.5, 0, 0.06 + 0.72 * sp);
      this.mix(8, 1, -1.5, 0, -0.06 - 0.72 * sp);
      this.mix(7, 1, 1.42 + 0.1 * sp, 0, -0.35 * sp);
      this.mix(9, 1, 1.42 + 0.1 * sp, 0, 0.35 * sp);
      this.mix(10, 1, 0.05, 0, 0);
      this.mix(11, 1, 0.05, 0, 0);
      this.mix(2, 1, -0.42, 0, 0.12);
      this.mix(3, 1, -0.72, 0, -0.3);
      if (!this.phoneMesh?.visible || this.phoneUp) {
        this.mix(4, 1, -0.42, 0, -0.12);
        this.mix(5, 1, -0.72, 0, 0.3);
      }
    }
    if (this.phoneUp) {
      // speakerphone: held flat in front of the mouth, for everybody to hear
      this.mix(4, 1, -1.32, 0, -0.06);
      this.mix(5, 1, -1.62 + Math.sin(t * 5 + this.seed) * 0.05, 0, 0.5);
    }
    if (this.strap > 0) {
      this.mix(4, this.strap, -2.75 + idle * 0.03, 0, -0.12);
      this.mix(5, this.strap, -0.3, 0, 0.05);
    }
    if (this.holdUp > 0) {
      this.mix(2, this.holdUp, -2.95, 0, 0.15);
      this.mix(4, this.holdUp, -2.95, 0, -0.15);
      this.mix(3, this.holdUp, -0.1, 0, 0);
      this.mix(5, this.holdUp, -0.1, 0, 0);
    }
    if (this.holdHead > 0) {
      this.mix(2, this.holdHead, -2.35, 0, 0.42);
      this.mix(4, this.holdHead, -2.35, 0, -0.42);
      this.mix(3, this.holdHead, -1.15, 0, -0.5);
      this.mix(5, this.holdHead, -1.15, 0, 0.5);
      this.joints[1].rx += 0.22 * this.holdHead;
    }
    if (this.gunUp > 0) {
      this.mix(4, this.gunUp, -3.0, 0, -0.1);
      this.mix(5, this.gunUp, -0.05, 0, 0);
    }
    if (this.rummage > 0) {
      const r = this.rummage;
      this.mix(2, r, -0.75 + Math.sin(t * 9) * 0.25, 0, 0.1);
      this.mix(3, r, -1.35 + Math.sin(t * 9 + 1) * 0.3, 0, -0.35);
      this.mix(4, r, -0.6 + Math.sin(t * 9 + 2.1) * 0.3, 0, -0.1);
      this.mix(5, r, -1.3 + Math.sin(t * 9 + 3) * 0.35, 0, 0.35);
      this.joints[1].rx += 0.3 * r;
    }
    if (this.reach > 0) {
      this.mix(2, this.reach, -1.45, 0, 0.06);
      this.mix(4, this.reach, -1.45, 0, -0.06);
      this.mix(3, this.reach, -0.15, 0, 0);
      this.mix(5, this.reach, -0.15, 0, 0);
      this.joints[0].rx += 0.14 * this.reach;
    }
    if (this.kick > 0) {
      const k = Math.sin(Math.min(1, this.kick) * Math.PI);
      this.mix(8, k, -1.5, 0, 0);
      this.mix(9, k, 0.1, 0, 0);
    }
    if (this.attack && (this.windup > 0 || this.strike > 0)) this.poseAttack(t);
    this.own?.(this.poser, t, this.windup, this.strike);
    this.over?.(this.poser, t, this.windup, this.strike);
    if (this.splay > 0) {
      const q = this.splay;
      this.mix(2, q, -0.5 + Math.sin(this.seed) * 0.6, 0, 1.25);
      this.mix(4, q, 0.3 + Math.cos(this.seed) * 0.5, 0, -1.35);
      this.mix(3, q, -0.7, 0, 0);
      this.mix(5, q, -0.35, 0, 0);
      this.mix(6, q, -0.35, 0, 0.32);
      this.mix(8, q, 0.05, 0, -0.38);
      this.mix(7, q, 0.6, 0, 0);
      this.mix(9, q, 0.15, 0, 0);
      this.mix(1, q, -0.1, 0.35 * Math.sin(this.seed * 2), 0);
    }
    if (this.lying > 0) {
      const q = this.lying;
      this.mix(6, q, 0.05, 0, 0.05);
      this.mix(7, q, 0.15, 0, 0);
      this.mix(8, q, -0.75, 0, -0.05);
      this.mix(9, q, 1.3, 0, 0);
      this.mix(2, q, -2.6, 0, 0.35); // hand behind the head
      this.mix(3, q, -1.6, 0, -0.4);
      this.mix(4, q, -0.15, 0, -0.1);
      this.mix(5, q, -0.9, 0, 0.5);
    }
    if (this.flinch > 0) {
      const q = this.flinch;
      this.joints[0].rx += 0.55 * q;
      this.joints[1].rx += 0.35 * q;
      this.mix(2, q * 0.8, -0.9, 0, 0.5);
      this.mix(4, q * 0.8, -0.9, 0, -0.5);
    }
  }

  private poseAttack(t: number): void {
    const u = this.windup * (1 - this.strike);
    const k = this.strike;
    switch (this.attack) {
      case 'shove':
        // both palms back to the chest, then out
        this.mix(2, Math.max(u, k), u > k ? -0.5 : -1.5, 0, 0.1);
        this.mix(4, Math.max(u, k), u > k ? -0.5 : -1.5, 0, -0.1);
        this.mix(3, Math.max(u, k), u > k ? -2.1 : -0.1, 0, -0.15);
        this.mix(5, Math.max(u, k), u > k ? -2.1 : -0.1, 0, 0.15);
        this.joints[0].rx += -0.28 * u + 0.35 * k;
        this.mix(8, u, 0.35, 0, 0);
        break;
      case 'swing':
        // turns away to load the bag, then the whole body comes round
        this.joints[0].ry += 0.9 * u - 0.7 * k;
        this.mix(2, Math.max(u, k), -0.5, 0, 0.9);
        this.mix(4, Math.max(u, k), -0.5, 0, -0.9);
        break;
      case 'poke':
        this.mix(4, Math.max(u, k), u > k ? 0.7 : -1.5, 0, -0.1);
        this.mix(5, Math.max(u, k), u > k ? -1.9 : 0, 0, 0);
        this.joints[0].rx += 0.2 * k;
        this.joints[0].ry += -0.5 * u + 0.4 * k;
        break;
      case 'charge':
        this.joints[0].rx += 0.3 * u + 0.42 * k;
        this.joints[0].ry += 0.55 * Math.max(u, k);
        this.joints[1].rx += 0.15;
        this.mix(4, Math.max(u, k), 0.4, 0, -0.25);
        this.mix(5, Math.max(u, k), -1.7, 0, 0);
        break;
      case 'throw':
        this.mix(4, Math.max(u, k), u > k ? -2.7 : -0.9, 0, -0.2);
        this.mix(5, Math.max(u, k), u > k ? -1.2 : 0, 0, 0);
        this.joints[0].rx += -0.22 * u + 0.4 * k;
        this.joints[0].ry += -0.4 * u + 0.35 * k;
        break;
      case 'hug': {
        const q = Math.max(u, k);
        const wob = Math.sin(t * 6) * 0.1;
        this.mix(2, q, -1.35 + wob, 0, 0.75 * (1 - k));
        this.mix(4, q, -1.35 - wob, 0, -0.75 * (1 - k));
        this.mix(3, q, -0.25 - 0.8 * k, 0, 0);
        this.mix(5, q, -0.25 - 0.8 * k, 0, 0);
        this.joints[0].rx += 0.25 * q;
        break;
      }
      case 'kick':
        this.mix(8, Math.max(u, k), u > k ? 0.8 : -1.65, 0, 0);
        this.mix(9, Math.max(u, k), u > k ? 1.3 : 0.05, 0, 0);
        this.joints[0].rx += 0.15 * u - 0.35 * k;
        this.mix(2, Math.max(u, k), -0.6, 0, 0.9);
        this.mix(4, Math.max(u, k), 0.4, 0, -0.9);
        break;
      case 'slam': {
        // both fists up over the head, then down
        const q = Math.max(u, k);
        this.mix(2, q, u > k ? -3.0 : -0.9, 0, 0.12);
        this.mix(4, q, u > k ? -3.0 : -0.9, 0, -0.12);
        this.mix(3, q, u > k ? -0.6 : -0.1, 0, 0);
        this.mix(5, q, u > k ? -0.6 : -0.1, 0, 0);
        this.joints[0].rx += -0.35 * u + 0.7 * k;
        break;
      }
      default:
        break;
    }
  }

  /** Animate limbs/face. `rngBlink` in [0,1). */
  animate(dt: number, t: number, rngBlink: number): void {
    this.flinch = Math.max(0, this.flinch - dt * 3.2);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.poseTargets(t);
    const quick = this.strike > 0 || this.windup > 0 || this.kick > 0 || this.gunUp > 0;
    const k = 1 - Math.exp(-dt * (this.walkAmount > 0.1 ? 26 : quick ? 30 : 13));
    for (const j of this.joints) {
      const r = j.g.rotation;
      const x = (j.rx - r.x) * k;
      const y = (j.ry - r.y) * k;
      const z = (j.rz - r.z) * k;
      // in one go: every write to a rotation works out the whole turn again
      if (x * x + y * y + z * z > 1e-10) r.set(r.x + x, r.y + y, r.z + z);
    }
    // wild limbs are added straight on (easing would iron them flat)
    if (this.armsUp > 0) {
      const f = this.armsUp;
      const w1 = Math.sin(t * 21 + this.seed);
      const w2 = Math.sin(t * 18 + this.seed * 2);
      this.armL.rotation.set(-2.3 * f + w1 * 0.55 * f, 0, 0.55 * f);
      this.armR.rotation.set(-2.3 * f - w2 * 0.55 * f, 0, -0.55 * f);
      this.foreL.rotation.x = -0.6 * f + w2 * 0.5 * f;
      this.foreR.rotation.x = -0.6 * f - w1 * 0.5 * f;
      this.thighL.rotation.x = -0.5 * f + w2 * 0.5 * f;
      this.thighR.rotation.x = -0.3 * f - w1 * 0.5 * f;
      this.shinL.rotation.x = 0.8 * f + w1 * 0.5 * f;
      this.shinR.rotation.x = 0.6 * f + w2 * 0.5 * f;
    }
    const h = this.look.height;
    // seated: the hips sink into the seat, the thighs lie on it and the shins reach the floor
    const seat = this.sitting && this.lying < 0.5 ? 1 : 0;
    const thY = HIP_Y * h - this.bodyCenterY + seat * 0.3;
    this.thighL.position.set(this.rest[B.thL * 3], thY, seat * 0.07);
    this.thighR.position.set(this.rest[B.thR * 3], thY, seat * 0.07);
    const shin = seat ? 1.45 : 1;
    this.shinL.scale.set(1, shin, 1);
    this.shinR.scale.set(1, shin, 1);
    this.footL.scale.set(1, 1 / shin, 1);
    this.footR.scale.set(1, 1 / shin, 1);
    // coat skirt: follows the stride a beat late; folded up on the lap when sitting
    const hem = this.hem;
    const sway = seat ? 0 : Math.sin(this.walkPhase - 0.6) * 0.1 * Math.min(1, this.walkAmount);
    hem.rotation.x += ((seat ? -0.5 : -0.05 * this.walkAmount - this.run * 0.18) - hem.rotation.x) * k;
    hem.rotation.z += (sway - hem.rotation.z) * k;
    hem.scale.y += ((seat ? 0.34 : 1 - this.flare * 0.32) - hem.scale.y) * k;
    const wide = 1 + this.flare * 0.95;
    hem.scale.x += (wide - hem.scale.x) * k;
    hem.scale.z += (wide - hem.scale.z) * k;
    const breathe = 1 + Math.sin(t * 1.9 + this.seed) * 0.006;
    this.chest.scale.set(1, breathe, 1);

    this.pose.position.y = this.bodyCenterY + (this.sitting ? -0.32 : 0) + Math.abs(Math.sin(this.walkPhase)) * (0.035 + this.run * 0.05) * Math.min(1, this.walkAmount);

    // ---- face
    const kg = 1 - Math.exp(-dt * 14);
    this.gazeNow.lerp(this.gaze, kg);
    const gx = THREE.MathUtils.clamp(this.gazeNow.x, -1, 1);
    const gy = THREE.MathUtils.clamp(this.gazeNow.y, -1, 1);
    this.pupils.rotation.y = gx * 0.088;
    this.pupils.rotation.x = -gy * 0.085;
    this.headTurnNow += (this.headTurn - this.headTurnNow) * (1 - Math.exp(-dt * 9));
    this.head.rotation.y += this.headTurnNow - 0 * this.head.rotation.y;
    this.head.rotation.y = this.headTurnNow + this.joints[1].ry;

    this.blinkTimer -= dt;
    let lid = this.lidOpen * (this.look.eyes ?? 1);
    if (this.blinkTimer < 0) {
      lid = 0;
      if (this.blinkTimer < -0.12) this.blinkTimer = 2 + rngBlink * 3.4;
    }
    if (this.armsUp > 0.3) lid = 1;
    this.lidNow += (lid - this.lidNow) * (1 - Math.exp(-dt * 30));
    this.lids.scale.y = Math.max(0.0001, 1 - THREE.MathUtils.clamp(this.lidNow, 0, 1));
    this.lids.scale.x = this.lidNow > 0.985 ? 0.0001 : 1;

    // brows: angry = inner ends down; worried = inner ends up
    const worry = Math.min(1, Math.max(this.worry, this.sweatAmount * 1.4, this.armsUp * 0.8));
    const angry = Math.max(this.browAngry, this.attack ? 0.9 : 0);
    this.browNow += (angry - worry * 0.8 - this.browNow) * (1 - Math.exp(-dt * 12));
    const br = this.browNow;
    this.browL.rotation.z = br * 0.5;
    this.browR.rotation.z = -br * 0.5;
    const by = -Math.max(0, br) * 0.026 + Math.max(0, -br) * 0.018;
    this.browL.position.y = this.rest[B.brL * 3 + 1] - HEAD_Y * h + by;
    this.browR.position.y = this.rest[B.brR * 3 + 1] - HEAD_Y * h + by;

    const talk = this.phoneUp ? Math.abs(Math.sin(t * 13 + this.seed)) * 0.7 : 0;
    const open = Math.max(this.mouthOpen, this.armsUp, talk, this.strike * 0.8);
    this.mouth.scale.set(this.mouthW * (1 - open * 0.15), this.mouthH + open * 0.95, 1);

    this.sweat.visible = this.sweatAmount > 0.05;
    if (this.sweat.visible) {
      const s = (t * 0.8) % 1;
      const sc = 0.7 + this.sweatAmount * 0.6;
      this.sweat.position.y = 0.17 - s * 0.14;
      this.sweat.scale.setScalar(sc);
    }

    // ---- whole-body subway poses
    const posed = this.lying > 0 || this.lean > 0 || this.dance > 0;
    if (posed) {
      this.subwayPoseOn = true;
      if (this.lying > 0) {
        this.pose.rotation.set((-Math.PI / 2) * this.lying, 0, 0);
        this.pose.position.y = THREE.MathUtils.lerp(this.pose.position.y, 0.71, this.lying);
      } else {
        const bob = Math.sin(t * 7.2) * this.dance;
        this.pose.rotation.set(-0.2 * this.lean, 0, bob * 0.09);
        this.pose.position.y += Math.abs(bob) * 0.03;
      }
    } else if (this.subwayPoseOn || this.turned) {
      this.subwayPoseOn = false;
      this.pose.rotation.set(0, 0, 0);
    }
    this.turned = this.turn.x !== 0 || this.turn.y !== 0 || this.turn.z !== 0;
    if (this.turned) {
      this.pose.rotation.x += this.turn.x;
      this.pose.rotation.y += this.turn.y;
      this.pose.rotation.z += this.turn.z;
    }
    this.pose.position.y += this.raise;
  }

  setVisible(v: boolean): void {
    this.root.visible = v;
  }

  /** Frees the GPU buffers this person owns (cached shapes stay). */
  dispose(): void {
    this.skin.geometry.dispose();
    if (this.skin.material !== PUPPET) (this.skin.material as THREE.Material).dispose();
    this.band?.geometry.dispose();
    for (const o of [this.backpackMesh, this.phoneMesh, this.tieMesh, this.bagMesh]) {
      o?.traverse((q) => {
        if (q instanceof THREE.Mesh) q.geometry.dispose();
      });
    }
  }
}

export const SKINS = ['#f7d3b2', '#efc39d', '#e2ae85', '#fae0c8', '#d39a70'];
export const HAIRS = ['#2a2221', '#33261f', '#4a3222', '#74492e', '#22242f', '#8f8a86'];
/** Korean winter commute, but warm: long padding in beige, khaki, burgundy, mustard… a few black ones stay. */
export const PADDINGS = ['#26262e', '#dcc4a0', '#77804c', '#9a323f', '#e0a52e', '#efe8da', '#33559a', '#d4785a', '#3f7a5f', '#8570b8', '#2b2d38', '#efb9b2'];
export const COATS = ['#bd8f5e', '#94603f', '#cda66e', '#65754f', '#8a4046', '#454f72'];
export const TOPS = ['#33559a', '#d65c42', '#44895f', '#e6ab35', '#8160b0', '#ddcba6', '#2f79a8', '#c44f64', '#ece5d5', '#54989a'];
export const BOTTOMS = ['#2f3444', '#404c6c', '#384a68', '#64523f', '#5077a3', '#4a4642'];
export const ACCENTS = ['#df4a45', '#f3bd3c', '#4588dc', '#f4efe4', '#34a57d', '#f48940'];
