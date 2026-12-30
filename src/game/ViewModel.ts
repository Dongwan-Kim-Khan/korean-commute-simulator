import * as THREE from 'three';
import '../entities/Goods';
import { makeProp, type PropKind } from '../entities/Props';
import { easeMood, handToy, makeRig, Sink, softBox, toyMaterial, type MoodName, type Skinner, type ToyMood } from '../entities/Toy';

/**
 * First-person body. The player never sees a face: two arms with real fingers, two legs, the special item
 * (부장님 총), the tie on its way up round the head and its tails while 각성. What the hands and feet do is most of
 * what a move feels like: they pump while running, float in the air, grip a strap overhead, throw a punch-up guard.
 *
 * Everything lives in its own tiny scene in camera space (x right, y up, -z forward) and is drawn after the
 * world with the depth buffer cleared, so nothing ever sinks into a wall or a passenger's head. The FOV is
 * fixed: world FOV punches don't stretch the hands.
 */

/** What the player's body is doing as a whole (see Moves.ts). */
export type MoveKind = 'walk' | 'air' | 'slide' | 'fly' | 'hang' | 'dash' | 'down' | 'ride';
/** The leg on its way out. */
export type LegKind = 'none' | 'front' | 'left' | 'spin' | 'fly' | 'slide' | 'both' | 'push' | 'mule' | 'knee' | 'axe' | 'jab' | 'cross' | 'hookL' | 'hookR' | 'head' | 'bag';
/** Done with the arms: the legs stay where they are. */
const ARMS: ReadonlySet<LegKind> = new Set<LegKind>(['jab', 'cross', 'hookL', 'hookR', 'head', 'bag']);
/** ... and of those the ones for which the right hand has to be empty. */
export const RIGHT_HAND: ReadonlySet<LegKind> = new Set<LegKind>(['cross', 'hookR', 'head', 'knee', 'bag']);

export interface ViewState {
  aspect: number;
  /** 0..1 walking amount and the walk cycle phase (rad). */
  walk: number;
  phase: number;
  /** 0..1 sprinting on top of walking. */
  run: number;
  seated: boolean;
  /** What the hands carry. */
  hold: 'none' | 'npc' | 'item';
  /** 0..1 special item raised. */
  special: number;
  /** 0..1 recoil after the shot. */
  recoil: number;
  move: MoveKind;
  /** m/s up. */
  vy: number;
  leg: LegKind;
  /** 0 → 1 through the kick; holds where the leg stays out (slide, fly). */
  legT: number;
  /** Hanging: swing angle (rad, + = forward), and whether it is a strap (a bus, a carriage) or only a bar. */
  swing: number;
  strap: boolean;
  /** 1 → 0 after being hit. */
  hurt: number;
  /** 0..1 somebody in front is about to strike: hands come up. */
  guard: number;
  /** The bag wound back over the shoulder, 0..1 (-1 = it hangs where it always does). */
  load: number;
  awaken: boolean;
  time: number;
}

/** Things one has put on. */
export interface Worn {
  /** White cotton, red rubber. */
  gloves?: boolean;
  /** Something iron in the shoes. */
  iron?: boolean;
  /** Red long johns: they look out at the wrist. */
  red?: boolean;
}

interface Style {
  sleeve: string;
  cuff: string;
  shirt: string | null;
  stripe: string | null;
  skin: string;
  leg: string;
  shoe: string;
  sole: string;
  /** Tied round the head while 각성: the tie. And its stripes. */
  band: string;
  bandMark: string;
  watch: boolean;
  /** Gloves: the colour of what they are dipped in. */
  rubber?: string;
}

// 김 대리: navy suit, white shirt cuff, a watch that says it is long past six, loosened red tie
const STYLE: Style = { sleeve: '#2c3a5c', cuff: '#223050', shirt: '#f6f4ee', stripe: null, skin: '#f0cba8', leg: '#2a3048', shoe: '#6b4430', sole: '#e2d3ba', band: '#d04246', bandMark: '#f6c65c', watch: true };

const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const EU = new THREE.Euler();
const VA = new THREE.Vector3();
const VB = new THREE.Vector3();
function at(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return M4.compose(VA.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), VB.set(sx, sy, sz));
}

/** Critically damped follow. */
function follow(cur: THREE.Vector3, to: THREE.Vector3, k: number): void {
  cur.lerp(to, k);
}

const FINGERS: { x: number; len: number; r: number }[] = [
  { x: -0.0345, len: 0.062, r: 0.0142 },
  { x: -0.0115, len: 0.07, r: 0.0146 },
  { x: 0.0118, len: 0.065, r: 0.0142 },
  { x: 0.0345, len: 0.05, r: 0.013 },
];
const KNUCKLE_Z = -0.1;
/** How high the hand with the raised gun is, of half the picture: so that the whole gun is in it. */
const GUN_UP = -0.14;
/** Seconds for getting the tie from the collar up round the head. */
const KNOT = 0.46;
/** Hands live in camera space: their light always comes over the left shoulder. */
const KEY_DIR: [number, number, number] = [-0.5, 0.72, 0.48];

/** One arm: elbow at the back, fingers at -z, palm down. The left one is the right one mirrored. */
class Arm {
  readonly root = new THREE.Group();
  private readonly palm = new THREE.Group();
  private readonly base: THREE.Group[] = [];
  private readonly tip: THREE.Group[] = [];
  private readonly thumbA = new THREE.Group();
  private readonly thumbB = new THREE.Group();
  /** Things held in this hand: origin in the palm, -z along the fingers. */
  readonly grip = new THREE.Group();
  mesh: THREE.Mesh | null = null;
  private readonly bones: THREE.Object3D[];
  private readonly rest: number[];

  readonly pos = new THREE.Vector3(0, -1, -0.5);
  readonly rot = new THREE.Vector3();
  readonly toPos = new THREE.Vector3(0, -1, -0.5);
  readonly toRot = new THREE.Vector3();
  /** 0 = flat open hand, 1 = fist. */
  curl = 0.5;
  toCurl = 0.5;
  /** Wrist bend, + = hand up. */
  wrist = 0;
  toWrist = 0;
  /** Fingers spread (falling, braking). */
  spread = 0;
  toSpread = 0;

  constructor(readonly side: 1 | -1) {
    this.root.add(this.palm);
    const pts: number[][] = [[0, 0, 0], [0, 0, 0]];
    this.palm.add(this.grip);
    this.grip.position.set(0, -0.03, -0.07);
    for (const f of FINGERS) {
      const a = new THREE.Group();
      const b = new THREE.Group();
      a.position.set(f.x * side, 0.002, KNUCKLE_Z);
      b.position.set(0, 0, -f.len * 0.52);
      a.add(b);
      this.palm.add(a);
      this.base.push(a);
      this.tip.push(b);
    }
    this.thumbA.position.set(-0.043 * side, -0.008, -0.036);
    this.thumbB.position.set(-0.017 * side, -0.004, -0.032);
    this.thumbA.add(this.thumbB);
    this.palm.add(this.thumbA);
    for (let i = 0; i < 4; i += 1) pts.push([FINGERS[i].x * side, 0.002, KNUCKLE_Z]);
    for (let i = 0; i < 4; i += 1) pts.push([FINGERS[i].x * side, 0.002, KNUCKLE_Z - FINGERS[i].len * 0.52]);
    pts.push([-0.043 * side, -0.008, -0.036], [-0.06 * side, -0.012, -0.068]);
    this.bones = [this.root, this.palm, ...this.base, ...this.tip, this.thumbA, this.thumbB];
    this.rest = pts.flat();
  }

  build(s: Style, material: THREE.ShaderMaterial): void {
    if (this.mesh) {
      this.mesh.removeFromParent();
      this.mesh.geometry.dispose();
    }
    const k = new Sink();
    const side = this.side;
    const dark = `#${new THREE.Color(s.sleeve).multiplyScalar(0.72).getHexString()}`;
    // sleeve: soft folds, closing round the elbow far behind the screen edge
    const sleeve: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i += 1) {
      const t = i / 18;
      const fold = 0.0028 * Math.sin(t * 24) * (0.4 + t) + 0.0022 * Math.sin(t * 9.2 + 1);
      sleeve.push(new THREE.Vector2(0.0465 + t * 0.03 + fold, 0.05 + t * 0.56));
    }
    sleeve.unshift(new THREE.Vector2(0.036, 0.052));
    k.add(new THREE.LatheGeometry(sleeve, 16).rotateX(Math.PI / 2), s.sleeve, null, 0);
    if (s.shirt) {
      k.add(new THREE.LatheGeometry([[0.03, 0.026], [0.0405, 0.026], [0.043, 0.03], [0.043, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 16).rotateX(Math.PI / 2), s.shirt, null, 0);
      k.add(new THREE.TorusGeometry(0.0475, 0.004, 6, 18), dark, at(0, 0, 0.053), 0);
      const btn = new THREE.SphereGeometry(0.0052, 8, 6);
      for (const z of [0.068, 0.083, 0.098]) k.add(btn, dark, at(0.05 * side, -0.004, z, 0.6, 1, 1), 0);
    } else {
      // knitted rib cuff
      k.add(new THREE.LatheGeometry([[0.034, 0.018], [0.045, 0.02], [0.049, 0.03], [0.049, 0.062], [0.046, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateX(Math.PI / 2), s.cuff, null, 0);
      if (s.stripe) for (const z of [0.034, 0.05]) k.add(new THREE.TorusGeometry(0.0488, 0.0034, 6, 18), s.stripe, at(0, 0, z), 0);
    }
    // wrist and palm
    const wristSkin: Skinner = (_x, _y, z, o) => {
      o[0] = 0;
      o[1] = 1;
      o[2] = 1 - THREE.MathUtils.smoothstep(z, -0.02, 0.022);
    };
    k.skinned(new THREE.CylinderGeometry(0.029, 0.033, 0.07, 14, 4).rotateX(Math.PI / 2), s.skin, at(0, 0, 0.014, 1.12, 0.9, 1), wristSkin);
    k.add(softBox(0.1, 0.04, 0.104, 0.62, 18), s.skin, at(0.001 * side, 0, -0.054), 1);
    // ball of the thumb
    k.add(new THREE.SphereGeometry(0.0235, 12, 9), s.skin, at(-0.032 * side, -0.009, -0.036, 1, 0.8, 1.35, 0, 0.35 * side, 0), 1);
    // fingers
    FINGERS.forEach((f, i) => {
      const len = f.len + 0.02;
      const g = new THREE.CapsuleGeometry(f.r, len - f.r, 5, 12, 8).rotateX(Math.PI / 2);
      const z0 = KNUCKLE_Z + 0.02 - len / 2 - f.r * 0.5;
      const mid = KNUCKLE_Z - f.len * 0.52;
      const skin: Skinner = (_x, _y, z, o) => {
        const half = (KNUCKLE_Z + mid) / 2;
        if (z > half) {
          o[0] = 1;
          o[1] = 2 + i;
          o[2] = 1 - THREE.MathUtils.smoothstep(z, KNUCKLE_Z - 0.01, KNUCKLE_Z + 0.01);
        } else {
          o[0] = 2 + i;
          o[1] = 6 + i;
          o[2] = 1 - THREE.MathUtils.smoothstep(z, mid - 0.009, mid + 0.009);
        }
      };
      k.skinned(g, s.skin, at(f.x * side, 0.002, z0), skin);
      if (s.rubber) k.add(new THREE.SphereGeometry(f.r * 1.1, 10, 8), s.rubber, at(f.x * side, 0.0005, z0 - len / 2 + f.r * 0.9, 1, 1, 1.35), 6 + i);
      // nail
      else k.add(new THREE.SphereGeometry(0.0078, 8, 6), `#${new THREE.Color(s.skin).lerp(new THREE.Color('#ffe9df'), 0.6).getHexString()}`, at(f.x * side, f.r * 0.72 + 0.002, z0 - len / 2 + 0.004, 0.9, 0.42, 1.15), 6 + i);
    });
    const thumb = new THREE.CapsuleGeometry(0.0152, 0.052, 5, 12, 6).rotateX(Math.PI / 2);
    const thumbSkin: Skinner = (x, _y, z, o) => {
      const d = -z + Math.abs(x) * 0.3; // along the thumb
      o[0] = 10;
      o[1] = 11;
      o[2] = THREE.MathUtils.smoothstep(d, 0.076, 0.096);
    };
    k.skinned(thumb, s.skin, at(-0.0575 * side, -0.011, -0.064, 1, 1, 1, -0.06, 0.5 * side, 0), thumbSkin);
    if (s.rubber) {
      // the palm of it, and the yellow hem
      k.add(softBox(0.096, 0.026, 0.1, 0.6, 14), s.rubber, at(0.001 * side, -0.0105, -0.055), 1);
      k.add(new THREE.CylinderGeometry(0.0385, 0.0385, 0.03, 18).rotateX(Math.PI / 2), s.skin, at(0, 0, 0.012, 1.06, 0.95, 1), 0);
      k.add(new THREE.TorusGeometry(0.0385, 0.0042, 6, 20), '#ffb52e', at(0, 0, 0.026, 1.06, 0.95, 1), 0);
    }
    if (s.watch && side < 0) {
      k.add(new THREE.TorusGeometry(0.0345, 0.006, 8, 20).scale(1, 0.92, 1.6), '#3a2a22', at(0, 0, 0.016), 0);
      k.add(new THREE.CylinderGeometry(0.019, 0.02, 0.009, 18), '#d8b46a', at(0, 0.034, 0.016), 0);
      k.add(new THREE.CylinderGeometry(0.0155, 0.0155, 0.0095, 18), '#fdfbf4', at(0, 0.0348, 0.016), 0, 0, null, 0.55);
      k.add(new THREE.BoxGeometry(0.0022, 0.002, 0.011), '#20242d', at(0, 0.04, 0.011), 0);
      k.add(new THREE.BoxGeometry(0.009, 0.002, 0.0022), '#d04246', at(0.0045, 0.04, 0.016), 0);
    }
    this.mesh = makeRig(k.build(true), this.bones, this.rest, material);
    this.root.add(this.mesh);
  }

  apply(k: number): void {
    follow(this.pos, this.toPos, k);
    follow(this.rot, this.toRot, k);
    this.curl += (this.toCurl - this.curl) * k;
    this.wrist += (this.toWrist - this.wrist) * k;
    this.spread += (this.toSpread - this.spread) * k;
    const s = this.side;
    this.root.position.set(this.pos.x * s, this.pos.y, this.pos.z);
    this.root.rotation.set(this.rot.x, this.rot.y * s, this.rot.z * s, 'YXZ');
    this.palm.rotation.x = this.wrist;
    const c = this.curl;
    for (let i = 0; i < 4; i += 1) {
      this.base[i].rotation.set(-c * 1.42 - (1 - c) * 0.12, (i - 1.5) * -0.16 * this.spread * s, 0);
      this.tip[i].rotation.x = -c * 1.75 - (1 - c) * 0.16;
    }
    this.thumbA.rotation.set(-c * 0.5, (-0.2 * (1 - c) - 0.35 * this.spread + c * 0.15) * -s, c * 0.5 * -s);
    this.thumbB.rotation.set(-c * 0.35, c * 0.95 * -s, 0);
  }
}

/** One leg from above the knee to the shoe: straight along -z, toes up. */
class Leg {
  readonly root = new THREE.Group();
  readonly shin = new THREE.Group();
  private readonly foot = new THREE.Group();
  mesh: THREE.Mesh | null = null;

  constructor(readonly side: 1 | -1) {
    this.root.add(this.shin);
    this.shin.add(this.foot);
    this.shin.position.set(0, 0, -0.38);
    this.foot.position.set(0, 0, -0.4);
  }

  build(s: Style, material: THREE.ShaderMaterial): void {
    if (this.mesh) {
      this.mesh.removeFromParent();
      this.mesh.geometry.dispose();
    }
    const k = new Sink();
    const skin: Skinner = (_x, _y, z, o) => {
      o[0] = 0;
      o[1] = 1;
      o[2] = 1 - THREE.MathUtils.smoothstep(z, -0.44, -0.32);
    };
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const t = i / 16;
      prof.push(new THREE.Vector2(0.064 + t * 0.03 + 0.004 * Math.sin(t * 13), -0.76 + t * 0.86));
    }
    prof.unshift(new THREE.Vector2(0.045, -0.758));
    k.skinned(new THREE.LatheGeometry(prof, 16).rotateX(Math.PI / 2), s.leg, null, skin);
    // sock, shoe with the toes up, sole facing away
    k.add(new THREE.CylinderGeometry(0.047, 0.047, 0.08, 14).rotateX(Math.PI / 2), '#f2efe8', at(0, 0, -0.77), 2);
    k.add(softBox(0.115, 0.27, 0.12, 0.72, 18), s.shoe, at(0, 0.058, -0.845), 2);
    k.add(softBox(0.124, 0.29, 0.034, 0.6, 18), s.sole, at(0, 0.06, -0.903), 2);
    for (const y of [0.03, 0.055, 0.08]) k.add(new THREE.CapsuleGeometry(0.0055, 0.05, 2, 6).rotateZ(Math.PI / 2), s.sole, at(0, y, -0.79 - y * 0.2), 2);
    this.mesh = makeRig(k.build(true), [this.root, this.shin, this.foot], [0, 0, 0, 0, 0, -0.38, 0, 0, -0.78], material);
    this.root.add(this.mesh);
  }

  /** Hip point, thigh pitch (+ = up), knee bend (0 straight), sideways turn, ankle. */
  pose(x: number, y: number, z: number, thigh: number, knee: number, yaw = 0, ankle = 0, roll = 0): void {
    this.root.position.set(x * this.side, y, z);
    this.root.rotation.set(thigh, yaw * this.side, roll * this.side, 'YXZ');
    this.shin.rotation.x = -knee;
    this.foot.rotation.x = ankle;
  }
}

export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.02, 10);

  private readonly skinMat = toyMaterial({ puppet: true, light: handToy, fog: false });
  private readonly propMat = toyMaterial({ light: handToy, fog: false });
  private readonly bandMat = toyMaterial({ light: handToy, fog: false, double: true });
  private readonly right = new Arm(1);
  private readonly left = new Arm(-1);
  private readonly legR = new Leg(1);
  private readonly legL = new Leg(-1);
  private readonly gun = new THREE.Group();
  /** The briefcase, by its strap. */
  private readonly bag = new THREE.Group();
  private readonly band = new THREE.Group();
  private readonly rings: THREE.Mesh[] = [];
  private readonly bandTails: THREE.Mesh[] = [];

  /** Out shopping: hangs from the left hand, with what has been taken so far in it. */
  private readonly basket = new THREE.Group();
  private readonly inBasket = new THREE.Group();
  private basketOn = false;
  private basketK = 0;
  private reachT = 0;
  private throwT = 0;
  private slapT = 0;
  private knotT = 0;
  /** The tie between the two fists on its way up, one metre of it. */
  private readonly tie: THREE.Mesh;
  private bandK = 0;
  private landK = 0;
  private lastMove: MoveKind = 'walk';
  private hw = 0.3;
  private hh = 0.28;

  constructor() {
    this.setMood('street', 1);
    this.scene.add(this.camera);
    this.scene.add(this.right.root, this.left.root, this.legR.root, this.legL.root, this.band);
    this.buildGun();
    this.right.grip.add(this.gun, this.bag);
    this.gun.visible = false;
    this.bag.visible = false;
    this.basket.add(makeProp('basket', this.propMat), this.inBasket);
    this.basket.visible = false;
    this.basket.scale.setScalar(0.54);
    this.scene.add(this.basket);
    this.buildRings();
    this.right.build(STYLE, this.skinMat);
    this.left.build(STYLE, this.skinMat);
    this.legR.build(STYLE, this.skinMat);
    this.legL.build(STYLE, this.skinMat);
    this.buildBand(STYLE);
    this.tie = this.buildTie(STYLE);
    this.buildBag();
  }

  private worn = '';
  /** Bought on the way: from now on it is there to be seen. */
  wear(what: Worn | null): void {
    const now = what ? `${what.gloves}${what.iron}${what.red}` : '';
    if (now === this.worn) return;
    this.worn = now;
    const s: Style = { ...STYLE, ...(what?.gloves ? { skin: '#fbfaf2', rubber: '#e2433a', watch: false } : null), ...(what?.iron ? { shoe: '#8b97ac', sole: '#dfe6f0' } : null), ...(what?.red ? { shirt: '#d5222a' } : null) };
    this.right.build(s, this.skinMat);
    this.left.build(s, this.skinMat);
    this.legR.build(s, this.skinMat);
    this.legL.build(s, this.skinMat);
  }

  /** Light on the hands follows the place (warm bus, blue street, white subway). */
  setMood(mood: MoodName | ToyMood, k = 0.1): void {
    easeMood(handToy, mood, k, 1.04, 0.42, KEY_DIR);
  }

  private buildGun(): void {
    const k = new Sink();
    const dark = '#2a2d36';
    k.add(softBox(0.036, 0.046, 0.2, 0.25, 16), dark, at(0, 0.058, -0.075));
    k.add(softBox(0.032, 0.09, 0.046, 0.35, 14), '#5a3d2c', at(0, 0.004, 0.006, 1, 1, 1, -0.22, 0, 0));
    k.add(new THREE.TorusGeometry(0.017, 0.0045, 6, 14), dark, at(0, 0.026, -0.038, 1, 1, 1, 0, Math.PI / 2, 0));
    k.add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.012, 12).rotateX(Math.PI / 2), '#0f1014', at(0, 0.062, -0.176));
    k.add(softBox(0.01, 0.012, 0.018, 0.4, 8), '#e0b050', at(0, 0.085, -0.155));
    this.gun.add(new THREE.Mesh(k.build(false), this.propMat));
  }

  /** What everybody carries home and nobody opens there. Hangs from the grip along -z. */
  private buildBag(): void {
    const k = new Sink();
    k.add(softBox(0.46, 0.09, 0.32, 0.22, 20), '#7a4a2c', at(0, 0, -0.25));
    k.add(softBox(0.465, 0.05, 0.14, 0.25, 18), '#5c3620', at(0, 0.024, -0.16));
    k.add(new THREE.TorusGeometry(0.055, 0.012, 8, 18, Math.PI), '#3f2414', at(0, 0, -0.085, 1, 1, 1, Math.PI / 2, 0, 0));
    for (const x of [-0.13, 0.13]) k.add(softBox(0.04, 0.018, 0.035, 0.4, 10), '#e0b050', at(x, 0.052, -0.2));
    // papers that did not get finished
    k.add(new THREE.BoxGeometry(0.2, 0.006, 0.09), '#fbf7ea', at(0.07, 0.01, -0.42, 1, 1, 1, 0, 0.16, 0));
    k.add(new THREE.BoxGeometry(0.18, 0.006, 0.09), '#e9e2cc', at(-0.05, -0.012, -0.425, 1, 1, 1, 0, -0.1, 0));
    const m = new THREE.Mesh(k.build(false), this.propMat);
    // twice as big as a bag is: it goes by in a tenth of a second
    m.scale.setScalar(1.3);
    this.bag.add(m);
  }

  /** The strap handles the hands hold on to while hanging. */
  private buildRings(): void {
    for (const a of [this.right, this.left]) {
      const k = new Sink();
      k.add(new THREE.TorusGeometry(0.062, 0.0095, 10, 28), '#f7efe0', at(0, 0, 0));
      k.add(softBox(0.026, 0.05, 0.02, 0.4, 12), '#33363f', at(0, 0.084, 0));
      k.add(new THREE.BoxGeometry(0.018, 0.5, 0.005), '#4a4e5a', at(0, 0.34, 0));
      const m = new THREE.Mesh(k.build(false), this.propMat);
      m.visible = false;
      this.rings.push(m);
      this.scene.add(m);
      m.userData.arm = a;
    }
  }

  /** The two ends of it, hanging from the knot: a wide one with a point and a narrow one. */
  private buildBand(s: Style): void {
    for (const t of this.bandTails) {
      t.removeFromParent();
      t.geometry.dispose();
    }
    this.bandTails.length = 0;
    for (const [len, w0, w1] of [[0.18, 0.024, 0.05], [0.135, 0.02, 0.03]] as const) {
      const k = new Sink();
      const rows = 12;
      const at1 = (i: number): [number, number] => [(w0 + ((w1 - w0) * i) / rows) / 2, (-i / rows) * len];
      for (let i = 0; i < rows; i += 1) {
        const [a, y0] = at1(i);
        const [b, y1] = at1(i + 1);
        // stripes that run a little downhill
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([-a, y0, 0, a, y0 - 0.006, 0, b, y1 - 0.006, 0, -b, y1, 0], 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
        g.setIndex([0, 3, 2, 0, 2, 1]);
        k.add(g, i % 4 === 3 ? s.bandMark : s.band);
      }
      const [b, y] = at1(rows);
      const tip = new THREE.BufferGeometry();
      tip.setAttribute('position', new THREE.Float32BufferAttribute([-b, y, 0, b, y - 0.006, 0, 0, y - w1 * 0.6, 0], 3));
      tip.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      tip.setIndex([0, 2, 1]);
      k.add(tip, s.band);
      const tail = new THREE.Mesh(k.build(false), this.bandMat);
      tail.userData.rest = (tail.geometry.attributes.position.array as Float32Array).slice();
      tail.userData.len = len;
      tail.frustumCulled = false;
      this.band.add(tail);
      this.bandTails.push(tail);
    }
    this.band.visible = false;
  }

  /** Pulled tight from the left to the right, with its stripes. */
  private buildTie(s: Style): THREE.Mesh {
    const k = new Sink();
    const n = 26;
    const h = 0.021;
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [i / n - 0.5, (i + 1) / n - 0.5];
      const lean = 0.013;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([a - lean, -h, 0, b - lean, -h, 0, b + lean, h, 0, a + lean, h, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      k.add(g, i % 4 === 3 ? s.bandMark : s.band);
    }
    const m = new THREE.Mesh(k.build(false), this.bandMat);
    m.frustumCulled = false;
    m.visible = false;
    this.scene.add(m);
    return m;
  }

  /** The wind of the run in the two ends. */
  private wave(tail: THREE.Mesh, i: number, time: number, walk: number): void {
    const p = tail.geometry.attributes.position as THREE.BufferAttribute;
    const a = p.array as Float32Array;
    const rest = tail.userData.rest as Float32Array;
    const len = tail.userData.len as number;
    for (let v = 0; v < a.length; v += 3) {
      const t = -rest[v + 1] / len;
      a[v] = rest[v] + Math.sin(time * 9 + i * 1.7 - t * 3.6) * 0.02 * t * (1 + walk * 0.5);
      a[v + 2] = Math.sin(time * 7 + i * 2 - t * 4.4) * 0.035 * t;
    }
    p.needsUpdate = true;
  }

  /** A basket with these in it, or none. */
  carry(things: readonly PropKind[] | null): void {
    this.basketOn = things !== null;
    if (!things) return;
    if (things.length > this.inBasket.children.length) this.basketK = 1;
    for (const m of [...this.inBasket.children]) m.removeFromParent();
    things.forEach((kind, i) => {
      const m = makeProp(kind, this.propMat);
      // three beside each other, then the next row, then on top of those
      const [c, r, up] = [i % 3, Math.floor(i / 3) % 2, Math.floor(i / 6)];
      m.position.set((c - 1) * 0.115 + (up % 2) * 0.03, 0.02 + up * 0.075, 0.055 - r * 0.115);
      m.rotation.set(-0.18 + ((i * 37) % 10) * 0.012, ((i * 73) % 10) * 0.09 - 0.4, ((i * 53) % 10) * 0.05 - 0.22);
      m.scale.setScalar(0.8);
      this.inBasket.add(m);
    });
  }

  // ---- one-shot gestures

  /** Both hands shoot forward (잡기 / 뺏기). */
  grab(): void {
    this.reachT = 0.22;
  }

  /** Heave: hands push out and down (던지기). */
  throwNow(): void {
    this.throwT = 0.3;
  }

  /** 받아치기: the open left hand swats the blow aside. */
  slap(): void {
    this.slapT = 0.26;
  }

  /** 각성: up with the tie, over the eyes and tight round the head. Whatever else the hands have to do goes first. */
  knot(): void {
    this.knotT = KNOT;
  }

  /** A new run starts with idle hands: no half-played reach or throw. */
  reset(): void {
    this.reachT = 0;
    this.throwT = 0;
    this.slapT = 0;
    this.knotT = 0;
    this.landK = 0;
    this.carry(null);
    this.basket.visible = false;
  }

  /** World position of a camera-space point of the hands (muzzle, carried item). */
  toWorld(worldCamera: THREE.Camera, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    return worldCamera.localToWorld(out.set(x, y, z));
  }
  /** Where the muzzle of the raised gun is in the world: the hands are seen through a lens of their own. */
  muzzle(world: THREE.PerspectiveCamera, out: THREE.Vector3): THREE.Vector3 {
    const k = Math.tan((world.fov * Math.PI) / 360) / Math.tan((this.camera.fov * Math.PI) / 360);
    return this.toWorld(world, Math.min(0.17, this.hw * 0.5) * k, (this.hh * GUN_UP + 0.27) * k, -0.54, out);
  }

  update(dt: number, s: ViewState): void {
    const cam = this.camera;
    const portrait = s.aspect < 1;
    const fov = portrait ? 74 : 58;
    if (cam.fov !== fov || cam.aspect !== s.aspect) {
      cam.fov = fov;
      cam.aspect = s.aspect;
      cam.updateProjectionMatrix();
    }
    // half extents of the view at 0.5 m: rest poses hang off the screen edges on any aspect
    this.hh = 0.5 * Math.tan((fov * Math.PI) / 360);
    this.hw = this.hh * s.aspect;
    const hw = this.hw;
    const hh = this.hh;
    this.reachT = Math.max(0, this.reachT - dt);
    this.throwT = Math.max(0, this.throwT - dt);
    this.slapT = Math.max(0, this.slapT - dt);
    this.knotT = Math.max(0, this.knotT - dt);
    if (this.lastMove === 'air' && s.move === 'walk') this.landK = 1;
    this.lastMove = s.move;
    this.landK = Math.max(0, this.landK - dt * 5);

    const R = this.right;
    const L = this.left;
    const sin = Math.sin(s.phase);
    const idle = Math.sin(s.time * 1.6) * 0.004;
    const dip = this.landK * this.landK * 0.07;
    const restX = Math.min(0.25, hw * 0.62);
    let rate = 15;
    const set = (a: Arm, x: number, y: number, z: number, rx: number, ry: number, rz: number, curl: number, wrist = 0, spread = 0) => {
      a.toPos.set(x, y, z);
      a.toRot.set(rx, ry, rz);
      a.toCurl = curl;
      a.toWrist = wrist;
      a.toSpread = spread;
    };

    // ---- rest and walking: the right hand low at the edge, the left one comes and goes with the stride
    const w = s.walk;
    set(R, restX + 0.012 * Math.cos(s.phase) * w, -hh * 0.72 + idle + sin * 0.03 * w - dip, -0.52 - sin * 0.05 * w, 0.42, 0.34, -0.35, 0.62, 0.1);
    set(L, restX + 0.03, -hh * (1.25 - 0.4 * w) + idle - sin * 0.03 * w - dip, -0.48 + sin * 0.05 * w, 0.42, 0.34, -0.35, 0.62, 0.1);
    if (s.seated) {
      R.toPos.y = -hh * 0.98;
      L.toPos.y = -hh * 1.02;
    }
    // ---- sprint: fists pump right up into the view
    if (s.run > 0.05 && s.move === 'walk') {
      const q = s.run;
      for (const a of [R, L]) {
        const sw = a.side * sin;
        a.toPos.lerp(VA.set(restX * 0.86 - sw * 0.03, -hh * 0.62 + sw * 0.115 + Math.abs(Math.cos(s.phase)) * 0.02, -0.5 - sw * 0.13), q);
        a.toRot.lerp(VB.set(0.75 + sw * 0.55, 0.42, -0.9), q);
        a.toCurl += (0.98 - a.toCurl) * q;
        a.toWrist *= 1 - q;
      }
      rate = 22;
    }
    if (s.guard > 0.05 && s.hold === 'none') {
      const q = s.guard;
      R.toPos.lerp(VA.set(restX * 0.62, -hh * 0.5, -0.44), q);
      R.toRot.lerp(VB.set(1.05, 0.35, -0.5), q);
      L.toPos.lerp(VA.set(restX * 0.5, -hh * 0.34, -0.52), q);
      L.toRot.lerp(VB.set(1.1, 0.4, -0.5), q);
      R.toCurl += (0.95 - R.toCurl) * q;
      L.toCurl += (0.3 - L.toCurl) * q;
    }

    // ---- whole-body moves
    if (s.move === 'air') {
      // up: thrown back; falling: out to the sides, fingers wide
      const fall = THREE.MathUtils.clamp(-s.vy / 6, 0, 1);
      const flap = Math.sin(s.time * 21) * 0.02 * THREE.MathUtils.clamp((-s.vy - 5) / 4, 0, 1);
      for (const a of [R, L]) set(a, restX * (1.02 + fall * 0.28), -hh * (0.62 - fall * 0.42) + flap * a.side, -0.5, 0.35 + fall * 0.35, 0.5 - fall * 0.7, -0.5 + fall * 0.35, 0.75 - fall * 0.65, 0.2 + fall * 0.3, fall);
      rate = 13;
    } else if (s.move === 'slide') {
      set(R, restX * 0.9, -hh * 0.42, -0.5, 0.95, 0.5, -0.4, 0.35, 0.2, 0.4);
      set(L, restX * 1.35, -hh * 0.98, -0.36, -0.15, -0.5, 0.2, 0.1, 0.9, 0.8);
      rate = 20;
    } else if (s.move === 'fly') {
      set(R, restX * 1.0, -hh * 0.46, -0.4, 0.95, 0.75, -0.9, 1, 0);
      set(L, restX * 0.98, -hh * 0.4, -0.42, 1.0, 0.75, -0.9, 1, 0);
      rate = 24;
    } else if (s.move === 'hang') {
      // both hands round the bar overhead
      const x = Math.min(0.15, hw * 0.46);
      const y = hh * (0.4 + s.swing * 0.2);
      set(R, x, y, -0.5 - s.swing * 0.05, 1.2, 0.1, -0.08, 0.86, -0.1);
      set(L, x, y, -0.5 - s.swing * 0.05, 1.2, 0.1, -0.08, 0.86, -0.1);
      rate = 26;
    } else if (s.move === 'ride') {
      // both hands on the front edge of the sled / the chair
      set(R, restX * 0.72, -hh * 0.72 + Math.sin(s.time * 31) * 0.003, -0.5, 0.1, 0.25, -0.25, 0.86, 0.3);
      set(L, restX * 0.72, -hh * 0.72 + Math.cos(s.time * 29) * 0.003, -0.5, 0.1, 0.25, -0.25, 0.86, 0.3);
    } else if (s.move === 'dash') {
      set(R, restX * 1.1, -hh * 0.55, -0.48, 0.6, 0.6, -0.5, 0.9);
      set(L, restX * 0.9, -hh * 0.45, -0.5, 0.7, 0.5, -0.5, 0.9);
      rate = 24;
    }
    // a kick throws the arms the other way
    if (s.leg !== 'none' && !ARMS.has(s.leg) && s.leg !== 'knee' && s.move !== 'slide' && s.move !== 'fly' && s.move !== 'hang') {
      const q = Math.sin(Math.min(1, s.legT) * Math.PI);
      const a = s.leg === 'left' ? L : R;
      const b = s.leg === 'left' ? R : L;
      a.toPos.lerp(VA.set(restX * 1.25, -hh * 0.78, -0.38), q);
      b.toPos.lerp(VA.set(restX * 0.7, -hh * 0.4, -0.5), q);
      b.toRot.lerp(VB.set(1.0, 0.5, -0.8), q);
      b.toCurl = 1;
      rate = 24;
    }

    // ---- carrying
    if (s.hold === 'npc') {
      // somebody overhead: both palms up at the top corners
      const x = Math.min(0.25, hw * 0.66);
      const bob = sin * 0.012 * w;
      set(R, x, hh * 0.56 + bob, -0.56, 1.35, 0.25, 0.1, 0.12, 0.7, 0.6);
      set(L, x, hh * 0.56 - bob, -0.56, 1.35, 0.25, 0.1, 0.12, 0.7, 0.6);
    } else if (s.hold === 'item') {
      set(R, Math.min(0.17, hw * 0.5), -hh * 0.36 + sin * 0.012 * w, -0.46, 0.8, 0.2, -0.2, 0.7, 0);
    }
    if (this.reachT > 0) {
      const q = Math.sin((this.reachT / 0.22) * Math.PI);
      const x = Math.min(0.12, hw * 0.4);
      set(R, x, -hh * 0.16, -0.46 - q * 0.24, 0.2, -0.1, -0.7, 0.25 + 0.6 * (1 - q), 0.1, 0.5);
      set(L, x, -hh * 0.16, -0.46 - q * 0.24, 0.2, -0.1, -0.7, 0.25 + 0.6 * (1 - q), 0.1, 0.5);
      rate = 32;
    }
    if (this.throwT > 0) {
      const q = this.throwT / 0.3; // 1 → 0
      const x = Math.min(0.14, hw * 0.44);
      set(R, x, -hh * 0.12 - (1 - q) * 0.24, -0.74 + (1 - q) * 0.2, 0.3 - (1 - q) * 0.6, 0.1, 0, 0.05, 0.3, 1);
      set(L, x, -hh * 0.12 - (1 - q) * 0.24, -0.74 + (1 - q) * 0.2, 0.3 - (1 - q) * 0.6, 0.1, 0, 0.05, 0.3, 1);
      rate = 36;
    }
    if (this.slapT > 0) {
      const q = 1 - this.slapT / 0.26;
      set(L, 0.2 - q * 0.42, -hh * 0.02 + Math.sin(q * Math.PI) * 0.05, -0.52, 1.0, 0.2, -1.1 + q * 1.4, 0.05, 0.2, 0.5);
      rate = 40;
    }
    if (s.hurt > 0.02) {
      const q = s.hurt;
      for (const a of [R, L]) {
        a.toPos.lerp(VA.set(restX * 0.55, -hh * 0.1, -0.4), q * 0.8);
        a.toRot.lerp(VB.set(1.25, 0.5, -0.2), q * 0.8);
        a.toCurl += (0.15 - a.toCurl) * q;
        a.toSpread = q;
      }
      rate = 28;
    }

    if (this.basketOn) {
      // the basket low on the left, near enough to see what is in it; the right hand is free to take things
      set(L, restX * 1.02, -hh * 0.36 + sin * 0.012 * w - dip, -0.56, 0.25, 0.2, -0.1, 0.95, 0);
      rate = 14;
    }

    // ---- the tie: from the collar up over the eyes, and a tug to both sides
    const free = s.hold === 'none' && !this.basketOn && s.hurt < 0.3 && s.special <= 0.02 && s.load <= 0 && s.move !== 'hang' && s.move !== 'ride' && !ARMS.has(s.leg) && s.leg !== 'knee';
    const tying = this.knotT > 0 && free;
    if (tying) {
      const q = 1 - this.knotT / KNOT;
      const up = THREE.MathUtils.smoothstep(q, 0, 0.5);
      const tug = q > 0.56 ? Math.sin(((q - 0.56) / 0.44) * Math.PI) : 0;
      for (const a of [R, L]) set(a, restX * (0.42 + up * 0.62) + tug * 0.05, hh * (-0.52 + up * 1.24) + tug * 0.012, -0.47, 1.0 + up * 0.2, 0.3 + tug * 0.2, -0.45 + up * 0.2, 0.97);
      rate = 32;
    }

    // ---- fists, the forehead, the bag
    const T = THREE.MathUtils.clamp(s.legT, 0, 1);
    // out in a flash, there for a beat, back without hurry
    const hitK = T < 0.2 ? T / 0.2 : T < 0.45 ? 1 : 1 - (T - 0.45) / 0.55;
    const go = hitK * hitK * (3 - 2 * hitK);
    let bagOn = false;
    if (s.leg === 'jab' || s.leg === 'cross') {
      const a = s.leg === 'jab' ? L : R;
      const b = s.leg === 'jab' ? R : L;
      set(a, restX * 0.62 - go * restX * 0.5, -hh * 0.56 + go * hh * 0.5, -0.42 - go * 0.34, 0.75 - go * 0.33, 0.35 + go * 0.02, -0.5 + go * 0.45, 1, 0);
      set(b, restX * 0.52, -hh * 0.46, -0.4, 1.0, 0.4, -0.5, 1, 0);
      rate = 46;
    } else if (s.leg === 'hookL' || s.leg === 'hookR') {
      const a = s.leg === 'hookL' ? L : R;
      const b = s.leg === 'hookL' ? R : L;
      // from wide outside right across the picture
      const q = Math.min(1, T / 0.42);
      const e = q * q * (3 - 2 * q);
      set(a, restX * 1.75 - e * restX * 2.25, -hh * 0.2 + Math.sin(e * Math.PI) * hh * 0.24, -0.46 - Math.sin(e * Math.PI) * 0.22, 0.2, -0.75 + e * 2.0, -1.25, 1, 0);
      set(b, restX * 0.6, -hh * 0.5, -0.4, 1.0, 0.4, -0.5, 1, 0);
      rate = 44;
    } else if (s.leg === 'head') {
      // hold of the shoulders, and in with the forehead
      const q = Math.min(1, T / 0.24);
      for (const a of [L, R]) set(a, restX * (0.62 + q * 0.75), -hh * (0.3 + q * 0.3), -0.72 + q * 0.42, 0.35, -0.15 + q * 0.4, -1.2, 0.55, 0.2, 0.4);
      rate = 34;
    } else if (s.leg === 'knee') {
      // both hands pull down what the knee comes up to
      const q = Math.min(1, T / 0.22);
      for (const a of [L, R]) set(a, restX * 0.72, -hh * 0.05 - q * hh * 0.4, -0.62 + q * 0.06, 0.62, 0.3, -0.9, 0.8, -0.5 * q);
      rate = 38;
    } else if (s.leg === 'bag') {
      bagOn = true;
      // from over the right shoulder down across to the left
      const q = Math.min(1, T / 0.45);
      const e = 1 - (1 - q) * (1 - q);
      set(R, restX * 1.45 - e * restX * 1.55, hh * 0.42 - e * hh * 0.86, -0.44 - Math.sin(e * Math.PI) * 0.2, 0.7 - e * 0.35, -0.95 + e * 2.2, 0.35 - e * 0.75, 0.95, 0);
      set(L, restX * 1.3, -hh * 0.6, -0.42, 0.5, 0.2, -0.4, 0.3, 0.1, 0.5);
      rate = 40;
    } else if (s.load > 0) {
      bagOn = true;
      const q = s.load;
      const shake = q > 0.98 ? Math.sin(s.time * 52) * 0.004 : 0;
      set(R, restX * (1.05 + q * 0.45) + shake, -hh * 0.55 + q * hh * 1.02, -0.5 + q * 0.1, 0.35 + q * 0.75, -0.2 - q * 0.75, -0.1 + q * 0.35, 0.95, 0);
      set(L, restX * 0.72, -hh * 0.42, -0.5, 0.8, 0.3, -0.5, 0.2, 0.1, 0.4);
      rate = 18;
    }
    this.bag.visible = bagOn;

    // ---- special
    let gunOn = false;
    if (s.special > 0.02 && !bagOn) {
      // 부장님 총: the arm goes straight up, the barrel at the ceiling
      const q = Math.min(1, s.special * 1.6);
      set(R, Math.min(0.17, hw * 0.5), hh * (-0.8 + q * (0.8 + GUN_UP)) + s.recoil * 0.02, -0.56, 0.45 + q * 0.95 + s.recoil * 0.24, 0.42 - q * 0.3, -0.12, 0.9);
      rate = 34;
      gunOn = true;
    }
    this.gun.visible = gunOn;
    const k = 1 - Math.exp(-dt * rate);
    R.apply(k);
    L.apply(k);
    this.updateLegs(s, hh);
    for (const m of this.rings) {
      m.visible = s.move === 'hang' && s.strap;
      if (!m.visible) continue;
      const a = m.userData.arm as Arm;
      // the ring passes through the closed fist, its strap goes straight up
      a.grip.updateWorldMatrix(true, false);
      m.position.setFromMatrixPosition(a.grip.matrixWorld);
      m.position.y += 0.052;
      m.rotation.set(-0.15 - s.swing * 0.5, Math.PI / 2, 0, 'YXZ');
    }

    this.basket.visible = this.basketOn || L.pos.y > -hh * 1.6 && this.basket.visible;
    if (this.basket.visible) {
      this.basketK = Math.max(0, this.basketK - dt * 4);
      L.grip.updateWorldMatrix(true, false);
      this.basket.position.setFromMatrixPosition(L.grip.matrixWorld);
      this.basket.position.y -= 0.193 + this.basketK * this.basketK * 0.02;
      this.basket.rotation.set(0.5 + Math.sin(s.phase) * 0.03 * w, 0.3, Math.cos(s.phase) * 0.04 * w + Math.sin(this.basketK * 12) * this.basketK * 0.06);
    }

    // the tie between the two fists
    this.tie.visible = tying && this.knotT > KNOT * 0.2;
    if (this.tie.visible) {
      R.grip.updateWorldMatrix(true, false);
      L.grip.updateWorldMatrix(true, false);
      VA.setFromMatrixPosition(R.grip.matrixWorld);
      VB.setFromMatrixPosition(L.grip.matrixWorld);
      this.tie.position.lerpVectors(VA, VB, 0.5);
      VA.sub(VB);
      this.tie.rotation.set(0, -Math.atan2(VA.z, VA.x), Math.atan2(VA.y, VA.x), 'YZX');
      this.tie.scale.set(VA.length(), 1, 1);
    }

    // ---- 각성: the tie is tied round the head, its tails whip at the top right
    this.bandK += ((s.awaken && this.knotT < KNOT * 0.35 ? 1 : 0) - this.bandK) * (1 - Math.exp(-dt * 11));
    this.band.visible = this.bandK > 0.02;
    if (this.band.visible) {
      // out of the way of everything that matters: the upper right corner, blown outward
      this.band.position.set(hw * 0.72, hh * (1.36 - this.bandK * 0.36), -0.5);
      for (let i = 0; i < this.bandTails.length; i += 1) {
        const tl = this.bandTails[i];
        tl.position.set(i * 0.02, i * 0.008, -i * 0.004);
        tl.rotation.z = 0.42 + i * 0.4 + s.walk * 0.25;
        this.wave(tl, i, s.time, s.walk);
      }
    }
  }

  private updateLegs(s: ViewState, hh: number): void {
    const R = this.legR;
    const L = this.legL;
    const t = THREE.MathUtils.clamp(s.legT, 0, 1);
    // out fast, held for a beat, folded back
    const out = t < 0.22 ? t / 0.22 : t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
    const e = out * out * (3 - 2 * out);
    R.root.visible = false;
    L.root.visible = false;
    const low = -hh * 1.75;
    switch (s.leg) {
      case 'front':
      case 'left': {
        const a = s.leg === 'left' ? L : R;
        a.root.visible = e > 0.02;
        // knee first, then the shin snaps straight
        a.pose(0.07, low - (1 - e) * 0.34, 0.12, 0.62 + e * 0.02, (1 - e) * 1.9, 0.08, (1 - e) * 0.5);
        break;
      }
      case 'spin':
        // round the side: the heel sweeps right across the view
        R.root.visible = t > 0.01 && t < 0.99;
        R.pose(0.02, -hh * 0.92, 0.16, 0.3 + Math.sin(t * Math.PI) * 0.12, Math.abs(t - 0.5) * 0.7, 1.35 - t * 2.7, 0.1, 1.25);
        break;
      case 'push': {
        // the whole sole in the middle of the picture, held there until they are gone
        const q = t < 0.24 ? t / 0.24 : t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;
        const k = q * q * (3 - 2 * q);
        R.root.visible = k > 0.02;
        R.pose(0.01, low + hh * 0.2 - (1 - k) * 0.36, 0.2 - k * 0.14, 0.6 + k * 0.06, (1 - k) * 2.0, 0.02, -0.12 * k);
        break;
      }
      case 'mule': {
        // the hip turned in, the heel first
        const k = e;
        R.root.visible = k > 0.02;
        R.pose(-0.05, low + hh * 0.35 - (1 - k) * 0.3, 0.14, 0.55 + k * 0.05, (1 - k) * 1.7, 0.02, 0.35, -1.45);
        break;
      }
      case 'knee':
        R.root.visible = e > 0.02;
        R.pose(0.045, -0.8 + e * 0.4, -0.22 - e * 0.06, 0.55 + e * 0.42, 2.3, -0.06, 0.3);
        break;
      case 'axe': {
        // up over the head, and down with the heel
        const up = t < 0.3 ? t / 0.3 : Math.max(0, 1 - (t - 0.3) / 0.26);
        R.root.visible = t < 0.96;
        R.pose(0.03, -hh * 1.95, 0.2, 0.22 + up * 0.72 - (t > 0.56 ? (t - 0.56) * 0.9 : 0), 0.05 + (t < 0.14 ? 0.7 : 0), 0.02, 0.15);
        break;
      }
      case 'fly':
        R.root.visible = true;
        L.root.visible = true;
        R.pose(0.05, -hh * 1.12, 0.2, 0.3 + Math.sin(s.time * 40) * 0.004, 0.02, 0.05, -0.15);
        L.pose(0.1, -hh * 1.5, 0.12, 0.42, 1.7, 0.25, 0.3);
        break;
      case 'slide':
        R.root.visible = true;
        L.root.visible = true;
        R.pose(0.045, -hh * 1.55, 0.22, 0.34 + Math.sin(s.time * 47) * 0.004, 0.04, 0.04, 0.05);
        L.pose(0.13, -hh * 1.62, 0.16, 0.95, 1.75, 0.3, 0.2);
        break;
      case 'both':
        R.root.visible = e > 0.02;
        L.root.visible = e > 0.02;
        R.pose(0.09, low - (1 - e) * 0.34, 0.1, 0.64, (1 - e) * 1.9, 0.03, 0.05);
        L.pose(0.09, low - (1 - e) * 0.34, 0.1, 0.66, (1 - e) * 1.9, 0.03, 0.05);
        break;
      default:
        break;
    }
    if (s.move === 'hang' && s.leg === 'none') {
      // the feet dangle and trail the swing
      const q = THREE.MathUtils.clamp(s.swing * 1.2, 0, 1);
      if (q > 0.06) {
        R.root.visible = true;
        L.root.visible = true;
        R.pose(0.08, low - 0.16 + q * 0.2, 0.1, 0.35 + q * 0.3, 1.0 - q * 0.6);
        L.pose(0.08, low - 0.18 + q * 0.2, 0.1, 0.3 + q * 0.3, 1.1 - q * 0.6);
      }
    }
  }

  /** Compile the hands' shaders (gun, legs, headband included) before they are first shown. */
  prewarm(renderer: THREE.WebGLRenderer): void {
    const hidden = this.showAll();
    void renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    for (const o of hidden) o.visible = false;
  }

  /** One real draw of every part, hidden ones too (the caller has set the scissor), so the first strike links nothing. */
  warmDraw(renderer: THREE.WebGLRenderer): void {
    const hidden = this.showAll();
    this.render(renderer);
    for (const o of hidden) o.visible = false;
  }

  private showAll(): THREE.Object3D[] {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    return hidden;
  }

  render(renderer: THREE.WebGLRenderer): void {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
  }
}
