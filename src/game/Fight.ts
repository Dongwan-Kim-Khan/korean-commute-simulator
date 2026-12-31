import * as THREE from 'three';
import { makeProp, type PropKind } from '../entities/Props';
import type { Npc } from '../entities/Npc';
import type { AttackStyle } from '../entities/Person';
import { inRoom, openingAt, sameSpace, standTop, wallCrossed, type Opening, type Room, type WallSide } from '../world/Rooms';
import { Bits } from '../systems/Bits';
import { Motes } from '../systems/Motes';
import { Overlay } from '../systems/Overlay';
import type { Body } from './Body';
import { hand, warm } from './cast/kit';
import { LooseThings } from './Loose';
import type { GameApi } from './zone';

/**
 * Villains who fight back.
 *
 * Every attack is announced: a red '!' and a wind-up long enough to answer (step aside, jump, slide, or hit
 * at the last moment = 반격). Only a few may attack at the same time (tokens), the rest circle and wait,
 * so a crowd is dangerous but readable. What each one does is something people do on the way home: shoulder
 * through, swing a backpack round, poke with a long umbrella, throw things, grab an arm and not let go.
 */
/** What helps against a blow: hit back in the last moment, jump, get out of the way, kick the thing back, hang from a strap. */
export type Ask = 'hit' | 'jump' | 'side' | 'back' | 'hang' | 'duck';
/** Something on its way to the player: what helps, how many seconds there are left, and whose it is. */
export interface Coming {
  ask: Ask;
  left: number;
  n: Npc | null;
  /** The answer to it counts already (hitting back only does at the very end). */
  open: boolean;
  /** It is the blow of `n` itself: whoever gets out of its way has got out of all of it. */
  whole: boolean;
}
/** Where it is going to land, drawn on the floor while it is announced: a fan before them, all round them, a lane toward the player. */
export interface Area {
  shape: 'fan' | 'round' | 'lane';
  /** Metres from the middle of them (a lane: how long it is). */
  r: number;
  /** Half the width of a lane (m) or half the opening of a fan (rad). */
  w?: number;
  /** Round, but where the player stands and not round them. */
  there?: boolean;
  /** Goes along with them (a top on its way down the aisle): it is not laid down anywhere. */
  along?: boolean;
}
/**
 * The place a blow is meant for. It is laid on the floor the moment the blow is announced and stays there, whatever
 * the player does: whoever is out of it in time is not hit. If it came along with the player there would be no way out.
 */
export interface Spot {
  shape: Area['shape'];
  x: number;
  z: number;
  yaw: number;
  r: number;
  w: number;
}
export const LANE = 0.5;
export const FAN = 0.72;
/** Is somebody at (x, z) in it, or at most `pad` metres beside it? */
export function inSpot(s: Spot, x: number, z: number, pad = 0): boolean {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = Math.hypot(dx, dz);
  if (s.shape === 'round') return d < s.r + pad;
  const sin = Math.sin(s.yaw);
  const cos = Math.cos(s.yaw);
  const along = dx * sin + dz * cos;
  const across = Math.abs(dx * cos - dz * sin);
  if (s.shape === 'lane') return across < s.w + pad && along > -0.3 && along < s.r + pad;
  // right on their toes counts, whatever the angle
  return d < 0.35 || (d < s.r + pad && Math.atan2(across, along) < s.w + pad / Math.max(0.4, d));
}

export type FightStyle = 'shove' | 'swing' | 'charge' | 'poke' | 'throw' | 'hug' | 'noise' | 'boss';

interface StyleDef {
  hp: number;
  speed: number;
  /** Distance at which the blow lands, and the distance kept while waiting. */
  reach: number;
  ring: number;
  dmg: number;
  /** Seconds: announced, blow, open to anything afterwards; pause between attacks. */
  wind: number;
  strike: number;
  recover: number;
  cool: [number, number];
  push: number;
  pose: AttackStyle;
  /** Metres covered during the blow. */
  lunge: number;
}

export const STYLES: Record<FightStyle, StyleDef> = {
  shove: { hp: 4, speed: 2.8, reach: 1.15, ring: 1.9, dmg: 9, wind: 0.6, strike: 0.15, recover: 0.6, cool: [0.8, 1.8], push: 5.5, pose: 'shove', lunge: 0.6 },
  swing: { hp: 6, speed: 2.4, reach: 1.4, ring: 2.1, dmg: 14, wind: 0.74, strike: 0.34, recover: 0.95, cool: [1.4, 2.6], push: 7, pose: 'swing', lunge: 0.5 },
  charge: { hp: 6, speed: 2.6, reach: 0.72, ring: 4.4, dmg: 18, wind: 0.8, strike: 0.72, recover: 1.15, cool: [1.8, 3.2], push: 8, pose: 'charge', lunge: 6 },
  poke: { hp: 4, speed: 2.6, reach: 2.0, ring: 2.7, dmg: 11, wind: 0.55, strike: 0.16, recover: 0.7, cool: [1.1, 2.2], push: 4.5, pose: 'poke', lunge: 0.35 },
  throw: { hp: 3, speed: 2.7, reach: 11, ring: 6.2, dmg: 8, wind: 0.62, strike: 0.2, recover: 0.6, cool: [1.5, 2.6], push: 2.5, pose: 'throw', lunge: 0 },
  hug: { hp: 4, speed: 3.3, reach: 0.98, ring: 1.7, dmg: 6, wind: 0.5, strike: 0.3, recover: 0.9, cool: [1.4, 2.8], push: 0, pose: 'hug', lunge: 1.1 },
  noise: { hp: 5, speed: 0.9, reach: 1.2, ring: 1.6, dmg: 5, wind: 0.6, strike: 0.2, recover: 0.6, cool: [2, 3], push: 5, pose: 'shove', lunge: 0.4 },
  boss: { hp: 40, speed: 2.7, reach: 1.6, ring: 2.6, dmg: 18, wind: 0.7, strike: 0.2, recover: 0.95, cool: [0.9, 1.6], push: 9, pose: 'slam', lunge: 0.8 },
};

/** What the boss does next: bag down on the floor, a run-up, three folders, a stamp that shakes the floor. */
export type BossMove = 'slam' | 'charge' | 'volley' | 'quake';
const BOSS_MOVES: Record<BossMove, StyleDef> = {
  slam: { ...STYLES.boss },
  charge: { ...STYLES.boss, reach: 0.9, dmg: 22, wind: 0.85, strike: 0.95, recover: 1.25, push: 10, pose: 'charge', lunge: 8.5 },
  volley: { ...STYLES.boss, reach: 14, dmg: 10, wind: 0.75, strike: 1.05, recover: 0.95, pose: 'throw', lunge: 0 },
  quake: { ...STYLES.boss, reach: 0, dmg: 16, wind: 0.95, strike: 0.22, recover: 0.9, pose: 'slam', lunge: 0 },
};

/**
 * A move of somebody's own (villains.ts, zones): announced with the same '!' and wind-up as every other blow,
 * then `act` runs every frame until `strike` seconds are over, then they stand open for `recover` seconds.
 * Give a fighter a list of these (ArmOpts.moves) and they pick one that fits the distance.
 */
export interface Move {
  id: string;
  /** Seconds: announced, acting, open to anything afterwards. */
  wind: number;
  strike: number;
  recover: number;
  /** Pause before their next move. */
  cool: [number, number];
  /** Distance to the player (m) in which it may start. They walk up to `far` when it is their turn. */
  near: number;
  far: number;
  pose?: AttackStyle;
  /** What helps against it. Left out: 반격 if there is an `answer`, kicking it back if they throw, else out of the way. */
  ask?: Ask | (() => Ask);
  /** Where it lands. Left out: from the reach and the ask. */
  area?: Area | null;
  /** While it is going on: what to do this very moment (a rope coming round, high or low). */
  now?(n: Npc): Ask | null;
  /** The next time it comes round to the player, `t` seconds after the blow began (below 0 while it is announced). */
  due?(n: Npc, t: number): { ask: Ask; left: number } | null;
  /** 반격 works on it when the player is this near (m). Leave out for things that cannot be answered. */
  answer?: number;
  /** The answer still counts while they are acting (a run-up). */
  running?: boolean;
  /** How much they want to do this one now (default 1, 0 = not now). */
  want?(n: Npc, d: number): number;
  /** The '!' goes up. */
  start?(n: Npc): void;
  /** Every frame while winding up, q = 0..1. */
  ready?(n: Npc, q: number, dt: number): void;
  /** Every frame of the blow itself: q = 0..1, first = the first frame. Return true to end it early. */
  act(n: Npc, q: number, dt: number, first: boolean): boolean | void;
  end?(n: Npc): void;
  /** What follows at once, without an opening in between (하나 둘 셋). */
  next?(n: Npc): string | null;
  /** Does not turn after the player while winding up. */
  still?: boolean;
  /** No '!' over the head: whatever they do says it well enough. */
  silent?: boolean;
}

export type FightState = 'idle' | 'near' | 'wind' | 'strike' | 'recover' | 'stagger' | 'hold' | 'ko';

export interface Fighter {
  style: FightStyle;
  hp: number;
  max: number;
  /** Written beside their strength on the endless train (0 = nothing is). */
  lv: number;
  /** Long padding: a plain kick bounces off. Anything with a run-up, a slide, a throw or a wall does not. */
  armor: boolean;
  state: FightState;
  t: number;
  cool: number;
  /** Circling direction. */
  side: number;
  token: boolean;
  /** How long they have had it without starting anything (s). */
  turnT: number;
  /** Notices the player from this far (m). */
  sight: number;
  awake: boolean;
  /** Has nothing against the player: goes on with their own thing, and only fights when somebody kicks them on purpose. */
  calm: boolean;
  dmgK: number;
  speedK: number;
  windK: number;
  /** Direction of the blow, fixed when it is announced (things that are thrown: when they leave the hand). */
  dx: number;
  dz: number;
  /** Where it is meant for (null = it goes where they go). */
  spot: Spot | null;
  /** The player got out of it in the very last moment: they stumble over their own blow. */
  slip: boolean;
  /** Counts their blows. */
  no: number;
  landed: boolean;
  /** Knock-back still to slide off. */
  readonly push: THREE.Vector2;
  prop: PropKind;
  lines: string[];
  /** The next opening on the way to the player, looked up now and then. */
  via: Opening | null;
  viaT: number;
  onKo: ((n: Npc) => void) | null;
  move: BossMove;
  /** Things already thrown in this volley. */
  shots: number;
  /** The same plain thing over and over: how often by now, and since when. Then the arms go up (s left). */
  same: number;
  sameAt: number;
  cover: number;
  /** Since when the arms are up. */
  coverAt: number;
  /** Moves of their own; `mv` is the one going on. */
  moves: Move[] | null;
  mv: Move | null;
  mvDef: StyleDef | null;
  /** Fights like a boss: everything but an answer bounces off unless they are open (recover, stagger). */
  guard: boolean;
  /** Seconds in which the bag does not get through their guard again. */
  wary: number;
  /** How much of a blow gets through to them (1). */
  soft: number;
  /** Distance they keep while it is not their turn (m). */
  ring: number;
  /** Their own business, every frame, also before they have noticed anybody (and while they sit). */
  tick: ((n: Npc, dt: number) => void) | null;
  /** First say in what a blow does to them (out of reach, the bag goes first…). Null = the usual. */
  react: ((b: Blow, n: Npc) => BlowResult | null) | null;
  /** Their own way of getting about between moves. True = dealt with. `d` = distance to the player. */
  brain: ((n: Npc, dt: number, d: number) => boolean) | null;
  /** The big ones: no way past these shares of their strength without a struggle, nor to the end (duel.ts). */
  duel: Duel | null;
}
export interface Duel {
  /** Falling, 1..0. */
  marks: number[];
  k: number;
  /** It is about to come to that. */
  due: 'mid' | 'end' | null;
  wait: number;
  play(what: 'mid' | 'end', k: number): void;
  /** The last third: 1 = as soon as they are on their feet again, 2 = faster, and red in the face. */
  fury: 0 | 1 | 2;
  rage(): void;
  /** Every frame of it. */
  boil(dt: number): void;
  /** They bring their own music, or want none. */
  hush?: boolean;
}

export type BlowKind = 'front' | 'punch' | 'hook' | 'knee' | 'head' | 'push' | 'mule' | 'bag' | 'axe' | 'spin' | 'slide' | 'fly' | 'both' | 'stomp' | 'counter' | 'thrown' | 'wall' | 'item' | 'special' | 'vehicle' | 'slam';
export interface Blow {
  kind: BlowKind;
  dx: number;
  dz: number;
  dmg: number;
  /** Not meant for them: they stood next to whoever it was meant for. */
  stray?: boolean;
  /** Everything behind it: enough to open a guard. */
  full?: boolean;
}
/** What the player does to somebody on purpose. All the rest (somebody flying past, a bin, the brake) just happens to people. */
const MEANT: ReadonlySet<BlowKind> = new Set<BlowKind>(['front', 'punch', 'hook', 'knee', 'head', 'push', 'mule', 'bag', 'axe', 'spin', 'slide', 'fly', 'both', 'stomp', 'counter', 'wall', 'slam']);
/** A quick one: a long padded coat swallows it, a rucksack bounces it off. */
const LIGHT: ReadonlySet<BlowKind> = new Set<BlowKind>(['front', 'punch', 'hook', 'knee', 'head']);
export const light = (k: BlowKind): boolean => LIGHT.has(k);
/** Leaves them on their feet, as long as they have some strength left. */
const STANDING: ReadonlySet<BlowKind> = new Set<BlowKind>([...LIGHT, 'spin', 'item', 'wall']);
/** Gets through a guard. The bag does too, but nobody falls for that twice in a row. */
const THROUGH: ReadonlySet<BlowKind> = new Set<BlowKind>(['counter', 'item', 'special', 'vehicle', 'thrown', 'wall', 'bag', 'slam']);
/** Blows people see coming when they come one after the other. */
const PLAIN: ReadonlySet<BlowKind> = new Set<BlowKind>(['front', 'punch', 'knee', 'head', 'spin', 'counter']);
/** One click after the other. */
const ROW: ReadonlySet<BlowKind> = new Set<BlowKind>(['front', 'punch', 'knee', 'head', 'push', 'spin']);
/** What the n-th in a row of the same is still worth, and how often somebody steps out of its way. */
const STALE = [1, 0.8, 0.55, 0.4, 0.3];
const SEEN_IT = [0, 0.35, 0.65, 0.85, 0.92];
/** What a blow did: bounced off, hurt, knocked off their feet, or finished. */
export type BlowResult = 'block' | 'hurt' | 'trip' | 'ko';

export type ArmOpts = Partial<Pick<Fighter, 'hp' | 'lv' | 'armor' | 'sight' | 'awake' | 'calm' | 'dmgK' | 'speedK' | 'windK' | 'prop' | 'lines' | 'onKo' | 'moves' | 'guard' | 'soft' | 'ring' | 'tick' | 'react' | 'brain'>> & {
  /** So many times the strength they have by themselves. */
  hpK?: number;
};

/** A wave running along the floor: jump when it arrives. */
interface Shock {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  r: number;
  max: number;
  speed: number;
  dmg: number;
  room: Room;
  from: Npc | null;
  hit: boolean;
}

/** A place on the floor where something comes down in a moment, whatever the one it is from is doing meanwhile. */
export interface MarkOpts {
  x: number;
  z: number;
  r: number;
  /** Seconds until then. */
  sec: number;
  dmg: number;
  push?: number;
  /** Higher off the floor than this is out of it (m). */
  high?: number;
  /** It is there: did it meet the player? */
  land?(hit: boolean): void;
  /** Every frame until then, 0..1. */
  come?(q: number): void;
  /** A strip instead of a circle: r long, half as wide as w. */
  w?: number;
  yaw?: number;
}
interface Mark extends MarkOpts {
  n: Npc;
  t: number;
  spot: Spot;
}

export interface Shot {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  from: Npc;
  room: Room;
  back: boolean;
  /** Has touched the player already. */
  met: boolean;
  dmg: number;
  life: number;
  o: ShotOpts;
}

/** Something thrown, in all its ways. Everything left out = like every other thrown thing. */
export interface ShotOpts {
  prop?: PropKind;
  mesh?: THREE.Object3D;
  scale?: number;
  dmg?: number;
  /** Radians off the straight line. */
  spread?: number;
  /** m/s along the floor (10.5) and how it falls (9 m/s²). */
  speed?: number;
  fall?: number;
  /** Leaves from here instead of the shoulder, goes there instead of to the player. */
  from?: THREE.Vector3;
  to?: THREE.Vector3;
  /** Tumbling, rad/s round x, y, z. */
  spin?: [number, number, number];
  /** How near it has to come (0.4 m). */
  r?: number;
  /** Seconds in the air at most (2.6). */
  life?: number;
  /** Cannot be kicked back. */
  solid?: boolean;
  /** Touches the player. True = that was it, no blow. False = not yet, ask again; otherwise it is asked once. */
  onHit?(s: Shot): boolean | void;
  /** Came back and met somebody. True = that was it, no blow. */
  onBack?(n: Npc, s: Shot): boolean | void;
  /** On the floor (wall = null) or against a wall. True = it stays there (Bits.leave), do not take it away. */
  onLand?(s: Shot, wall: WallSide | null): boolean | void;
  fly?(s: Shot, dt: number): void;
}

/** Steam, smoke: in it the health drains and the view goes. */
export interface CloudOpts {
  room: Room;
  x: number;
  z: number;
  r: number;
  /** Health per second in the middle of it. */
  dps: number;
  life: number;
  /** Height of the middle above the floor. */
  y?: number;
  color?: string;
  /** The same colour before the eyes, 'r,g,b'. */
  haze?: string;
  /** Stays with them until they are out of it. */
  from?: Npc | null;
  follow?: boolean;
  /** Balls of cotton per second. */
  rate?: number;
}
interface Cloud extends CloudOpts {
  t: number;
  acc: number;
}

export interface FightHost {
  readonly api: GameApi;
  readonly body: Body;
  camYaw(): number;
  /** The player takes a blow. False = it missed (dodged, untouchable). */
  hurt(dmg: number, dx: number, dz: number, push: number, from: Npc | null): boolean;
  /** Something of the player's hit somebody. */
  blow(n: Npc, b: Blow, power: number): void;
  /** Dodged, sent something back… : style points. */
  style(what: 'dodge' | 'return' | 'free' | 'caught'): void;
}

/** How far into a wind-up the answer still counts as 반격 (s before the blow). */
const COUNTER_WINDOW = 0.42;
const ARC = 0.62; // cos of the half-angle in which an attacker can hit
/** Seconds from the '!' of one to the '!' of the next one. */
const GAP = 0.55;
/** How long somebody whose turn it is may take to get to the player before it is another one's (s). */
const TURN = 3.5;

export class Fight {
  /** Overtime: quicker off the mark, less warning, one more of them at a time. */
  late = false;
  private many = 1;
  private pace = 1;
  private warn = 1;
  /** How many may attack at the same time, and how hard, fast and suddenly. */
  dmgK = 1;
  get tokens(): number {
    return Math.max(1, this.many - (this.mercy >= 2 ? 1 : 0)) + (this.late ? 1 : 0);
  }
  set tokens(v: number) {
    this.many = v;
  }
  get speedK(): number {
    return this.pace * (this.late ? 1.13 : 1);
  }
  set speedK(v: number) {
    this.pace = v;
  }
  get windK(): number {
    return this.warn * (this.late ? 0.85 : 1) * (1 + 0.07 * this.mercy) * this.drag * (this.glass ? 1.16 : 1);
  }
  set windK(v: number) {
    this.warn = v;
  }
  /** The picture belongs to somebody's entrance or to a struggle (Cine): nobody else moves a finger. */
  still = false;
  /** Whatever anybody was about to do is off. */
  hush(): void {
    for (const n of this.host.api.npcs) {
      const f = n.f;
      if (!f || f.state === 'ko' || f.state === 'idle' || f.state === 'near') continue;
      this.set(n, f.awake ? 'near' : 'idle');
      f.cool = Math.max(f.cool, 0.7);
    }
    for (const s of this.shots) s.life = 0;
    for (const s of this.shocks) s.hit = true;
    this.marks.length = 0;
  }
  /** Falls at the same place in a row (0..5): fewer of them at a time, more warning, and less harm done (Game.hurtPlayer). */
  mercy = 0;
  /** A computer that only just keeps up: the '!' stays a little longer (1..1.25). */
  drag = 1;
  /** Played on glass with two thumbs: more notice, and more time to hit back in. */
  glass = false;
  /** Seconds between the '!' of one and that of the next: time to breathe. */
  gap = GAP;
  private lull = 0;
  /** Somebody has hold of the player's arm. */
  holder: Npc | null = null;
  holdN = 0;
  readonly shots: Shot[] = [];
  private readonly shocks: Shock[] = [];
  private readonly shockPool: THREE.Mesh[] = [];
  private readonly clouds: Cloud[] = [];
  private readonly marks: Mark[] = [];
  private motesNow: Motes | null = null;
  private overlay: Overlay | null = null;
  private bitsNow: Bits | null = null;
  /** Things that stand about and can be kicked. */
  readonly things: LooseThings;
  /** Seconds before a blow in which hitting back counts. */
  counterWindow = COUNTER_WINDOW;
  private readonly d = new THREE.Vector2();
  private readonly v = new THREE.Vector3();
  private quiet = 0;

  constructor(private readonly host: FightHost) {
    this.things = new LooseThings(host);
  }

  reset(): void {
    this.rows.clear();
    this.past.n = null;
    this.holder = null;
    this.holdN = 0;
    for (const s of this.shots) s.mesh.removeFromParent();
    this.shots.length = 0;
    for (const s of this.shocks) this.dropShock(s);
    this.shocks.length = 0;
    // one lies ready, so that its shader is made behind the title and not when somebody shouts
    if (this.shockPool.length === 0) this.shockPool.push(this.makeShock());
    this.clouds.length = 0;
    this.marks.length = 0;
    this.motes.clear();
    this.screen.clear();
    this.bits.clear();
    this.things.clear();
    this.counterWindow = COUNTER_WINDOW + (this.glass ? 0.16 : 0);
    this.tokens = 1;
    this.dmgK = 1;
    this.speedK = 1;
    this.windK = 1;
    this.gap = GAP;
    this.lull = 0;
    this.quiet = 0;
    this.recent.length = 0;
    this.recentAt = 0;
  }

  /** Nobody starts anything for a moment. */
  breathe(sec = this.gap): void {
    this.lull = Math.max(this.lull, sec * (this.late ? 0.4 : 1 + 0.25 * this.mercy));
  }

  /** Balls of cotton and small signs in the air. */
  get motes(): Motes {
    if (!this.motesNow) {
      this.motesNow = new Motes();
      this.host.api.scene.add(this.motesNow.group, warm());
    }
    return this.motesNow;
  }

  /** Things people lose: hats, phones, half a flute. */
  get bits(): Bits {
    this.bitsNow ??= new Bits(this.host.api.scene);
    return this.bitsNow;
  }

  /** What sticks to the player's own eyes. */
  get screen(): Overlay {
    this.overlay ??= new Overlay(document.getElementById('fx-layer') ?? document.body);
    return this.overlay;
  }

  /** Make this person fight. */
  arm(n: Npc, style: FightStyle, opts: ArmOpts = {}): Fighter {
    const def = STYLES[style];
    const rng = this.host.api.rng;
    const hp = (opts.hp ?? def.hp) * (opts.hpK ?? 1);
    const f: Fighter = {
      style, hp, max: hp, lv: opts.lv ?? 0, armor: opts.armor ?? false, state: 'idle', t: 0, cool: 0.4 + rng() * 1.2, side: rng() < 0.5 ? 1 : -1, token: false, turnT: 0,
      sight: opts.sight ?? 9, awake: opts.awake ?? false, calm: opts.calm ?? false, dmgK: opts.dmgK ?? 1, speedK: opts.speedK ?? 1, windK: opts.windK ?? 1, dx: 0, dz: 0, spot: null, slip: false, no: 0, landed: false, push: new THREE.Vector2(),
      prop: opts.prop ?? 'cup', lines: opts.lines ?? [], via: null, viaT: 0, onKo: opts.onKo ?? null, move: 'slam', shots: 0, same: 0, sameAt: 0, cover: 0, coverAt: 0,
      moves: opts.moves ?? null, mv: null, mvDef: null, guard: opts.guard ?? false, wary: 0,
      soft: opts.soft ?? 1, ring: opts.ring ?? def.ring, tick: opts.tick ?? null, react: opts.react ?? null, brain: opts.brain ?? null, duel: null,
    };
    n.f = f;
    return f;
  }

  /** Fighters who are still in it. */
  alive(filter?: (n: Npc) => boolean): number {
    let c = 0;
    for (const n of this.host.api.npcs) if (n.f && n.f.state !== 'ko' && n.state !== 'gone' && (!filter || filter(n))) c += 1;
    return c;
  }

  /** Somebody who is after the player is here right now. */
  engaged(): boolean {
    const { body, api } = this.host;
    return api.npcs.some((n) => n.f !== null && n.f.awake && n.f.state !== 'ko' && n.state !== 'gone' && sameSpace(n.room, body.room));
  }

  set(n: Npc, s: FightState): void {
    const f = n.f!;
    f.state = s;
    f.t = 0;
    const p = n.person;
    if (s !== 'wind') p.warn = 0;
    if (s !== 'wind' && s !== 'strike') f.slip = false;
    if (s !== 'wind' && s !== 'strike' && s !== 'hold') {
      f.token = false;
      p.attack = null;
      p.windup = 0;
      p.strike = 0;
    }
    if (s !== 'hold' && this.holder === n) this.holder = null;
  }

  // ---------------------------------------------------------------- being hit

  /** The state a blow leaves this fighter in. */
  damage(n: Npc, b: Blow): BlowResult {
    const f = n.f!;
    if (f.state === 'ko') return 'ko';
    const boss = f.style === 'boss' || f.guard;
    const off = !f.awake && !boss;
    // they only happened to stand there: down they go, but it is not the player they are cross with
    const chance = off && (b.stray === true || !MEANT.has(b.kind));
    if (!chance) {
      f.awake = true;
      f.calm = false;
      // caught unawares it hurts twice as much
      if (off) b = { ...b, dmg: b.dmg * 2 };
    }
    const own = f.react?.(b, n) ?? null;
    if (own) {
      if (own === 'ko') this.set(n, 'ko');
      else if (own === 'trip') this.set(n, 'stagger');
      return own;
    }
    if (chance) {
      f.hp -= b.dmg * f.soft;
      this.set(n, f.hp > 0.3 ? 'idle' : 'ko');
      return f.hp > 0.3 ? 'trip' : 'ko';
    }
    if (boss) return this.damageBoss(n, f, b);
    const c = this.covered(n, f, b);
    if (c === 'up') return 'block';
    if (c === 'open') b = { ...b, dmg: b.dmg * 1.6 };
    if (f.armor && light(b.kind) && !this.host.api.mods.rough) {
      f.cool = Math.min(f.cool, 0.35);
      n.person.flinch = 0.25;
      return 'block';
    }
    f.hp -= b.dmg * f.soft;
    if (f.hp <= 0.3) {
      this.set(n, 'ko');
      return 'ko';
    }
    // too late to stop it with a plain kick (a bag on its way round or a run-up: almost at once)
    const late = f.style === 'swing' || f.style === 'charge' ? 0.12 : 0.45 * this.def(f).wind * f.windK * this.windK;
    if (light(b.kind) && ((f.state === 'wind' && f.t > late) || f.state === 'strike')) {
      n.person.flash = 0.7;
      return 'hurt';
    }
    this.set(n, 'stagger');
    f.cool = Math.max(f.cool, 0.7);
    if (!STANDING.has(b.kind)) return 'trip';
    n.person.flinch = 1;
    n.person.flash = 0.85;
    const k = b.kind === 'spin' ? 6.4 : b.kind === 'punch' ? 2.2 : b.kind === 'hook' ? 3.4 : 4.6;
    f.push.set(b.dx * k, b.dz * k);
    return 'hurt';
  }

  /** The n-th click in a row on the same person ends on two arms. 99 = never. */
  guardAfter = 3;
  /** Arms up against more of the same; anything else goes through, and how. */
  private covered(n: Npc, f: Fighter, b: Blow): 'up' | 'open' | null {
    const { api } = this.host;
    if (!ROW.has(b.kind)) {
      f.same = 0;
      if (f.cover <= 0) return null;
      f.cover = 0;
      api.fx.pop('뚫림', api.headPos(n), 'strike', 1.15);
      api.audio.synth('coverOpen', (s) => {
        s.knock([740, 1490, 2230], 0.22, 0.09);
        s.noise(0.12, 2600, 1.2, 0.3, 'bandpass');
      });
      return 'open';
    }
    if (!f.awake || f.calm || f.armor || !n.standing || api.mods.rough) return null;
    f.same = api.time - f.sameAt < 2.2 ? f.same + 1 : 1;
    f.sameAt = api.time;
    if (f.cover <= 0 && (f.same < this.guardAfter || f.hp - b.dmg * f.soft <= 0.3)) return null;
    // nobody holds their arms up for ever: whoever could not hit back in all that time (cornered, not their turn) lets them sink
    if (f.cover <= 0) f.coverAt = api.time;
    else if (api.time - f.coverAt > 2.2) {
      f.cover = 0;
      f.same = 1;
      return null;
    }
    f.cover = Math.max(f.cover, f.cover > 0 ? 0.55 : 1.5);
    f.same = 0;
    if (f.state === 'stagger') this.set(n, 'near');
    // and now it is their turn
    f.cool = Math.min(f.cool, 0.4);
    n.person.flinch = 0;
    n.person.over ??= (p) => {
      const k = Math.min(1, f.cover * 5);
      if (k <= 0 || f.state === 'ko') {
        n.person.over = null;
        return;
      }
      hand(p, 'L', k, 0.06, 1.3, 0.34, [1, -0.8, 0]);
      hand(p, 'R', k, -0.06, 1.2, 0.36, [-1, -0.8, 0]);
      p.to('head', k, 0.28, 0, 0);
      p.add('chest', 0.12 * k);
    };
    return 'up';
  }

  /** Does this bounce off? Wait for an opening, make one with 반격, or swing the bag. */
  blocks(n: Npc, b: Blow): boolean {
    const f = n.f!;
    if (!f.guard && f.style !== 'boss') return false;
    if (f.state === 'recover' || f.state === 'stagger') return false;
    return !THROUGH.has(b.kind) || (b.kind === 'bag' && (f.wary > 0 || !b.full));
  }

  /** The player's blows of late, the newest last. */
  private readonly recent: BlowKind[] = [];
  private recentAt = 0;
  /** How many of the same came before this one, without anything else in between. */
  private row(k: BlowKind): number {
    if (PLAIN.has(k) || this.host.api.time - this.recentAt > 7) return 0;
    let c = 0;
    // down on them or through the air at them: the same jump
    const same = (q: BlowKind): BlowKind => (q === 'axe' || q === 'stomp' ? 'fly' : q);
    for (let i = this.recent.length - 1; i >= 0 && same(this.recent[i]) === same(k); i -= 1) c += 1;
    return c;
  }

  /** What a blow of this kind is worth now: the same thing again and again gets weak. Ask once per blow. */
  worth(k: BlowKind): number {
    const { api } = this.host;
    const c = this.row(k);
    if (api.time - this.recentAt > 7) this.recent.length = 0;
    this.recentAt = api.time;
    this.recent.push(k);
    if (this.recent.length > 6) this.recent.shift();
    return STALE[Math.min(c, STALE.length - 1)];
  }

  /** Third time the same flying kick: they have seen it coming. */
  dodges(n: Npc, k: BlowKind): boolean {
    const f = n.f;
    if (!f || !f.awake || f.calm || f.guard || f.style === 'boss' || !n.standing || (f.state !== 'near' && f.state !== 'wind')) return false;
    const c = this.row(k);
    if (this.host.api.rng() >= SEEN_IT[Math.min(c, SEEN_IT.length - 1)]) return false;
    const { body } = this.host;
    const dx = n.pos.x - body.pos.x;
    const dz = n.pos.y - body.pos.y;
    const l = Math.hypot(dx, dz) || 1;
    f.push.set((-dz / l) * 7 * f.side, (dx / l) * 7 * f.side);
    f.side = -f.side;
    n.person.flinch = 0.35;
    if (f.state === 'near') f.cool = Math.min(f.cool, 0.2);
    return true;
  }

  private damageBoss(n: Npc, f: Fighter, b: Blow): BlowResult {
    const open = f.state === 'recover' || f.state === 'stagger';
    if (this.blocks(n, b)) {
      n.person.flinch = 0.2;
      // whoever flies into a guard is right where they want them
      if (!light(b.kind)) f.cool = Math.min(f.cool, 0.25);
      return 'block';
    }
    const { duel } = f;
    n.person.flash = 0.9;
    if (duel) {
      if (duel.due) return 'hurt';
      const mark = duel.k < duel.marks.length ? duel.marks[duel.k] * f.max : 0;
      if (f.hp - b.dmg * (open ? 1.5 : 1) * f.soft <= mark) {
        // as far as this goes without a struggle
        f.hp = Math.max(0.5, Math.min(f.hp, mark));
        duel.due = mark > 0 ? 'mid' : 'end';
        duel.wait = 0.24;
        this.set(n, 'stagger');
        f.t = -9;
        n.person.flinch = 1;
        f.push.set(b.dx * 3, b.dz * 3);
        return 'hurt';
      }
    }
    f.hp -= b.dmg * (open ? 1.5 : 1) * f.soft;
    if (f.hp <= 0) {
      this.set(n, 'ko');
      return 'ko';
    }
    if (b.kind === 'counter' || b.kind === 'item' || (b.kind === 'bag' && !open)) {
      this.set(n, 'stagger');
      f.t = b.kind === 'bag' ? -0.55 : -0.9; // a long opening
      if (b.kind === 'bag') f.wary = 7;
      n.person.flinch = 1;
      f.push.set(b.dx * 5, b.dz * 5);
      return 'hurt';
    }
    n.person.flinch = open ? 1 : 0.6;
    f.push.set(b.dx * (open ? 3 : 2.2), b.dz * (open ? 3 : 2.2));
    return 'hurt';
  }

  /** Back on their feet after a fall, with some fight left. */
  rise(n: Npc): void {
    const f = n.f!;
    this.set(n, 'stagger');
    if (!f.awake) this.set(n, 'idle');
    f.t = 0.15;
    f.cool = 0.5 + this.host.api.rng() * 0.6;
  }

  /** Seconds from their '!' to the blow. A boss gives a little more notice than anybody else. */
  private windOf(f: Fighter): number {
    return this.def(f).wind * f.windK * this.windK * (f.guard && !this.late ? 1.14 : 1) * (f.duel?.fury === 2 ? 0.92 : 1);
  }

  /** What to do about the blow somebody is winding up for. */
  askOf(f: Fighter): Ask {
    const m = f.mv;
    if (m) {
      if (m.ask) return typeof m.ask === 'function' ? m.ask() : m.ask;
      if (m.answer) return 'hit';
      return m.pose === 'throw' ? 'back' : 'side';
    }
    if (f.style === 'throw' || (f.style === 'boss' && f.move === 'volley')) return 'back';
    if (f.style === 'noise' || (f.style === 'boss' && f.move === 'quake')) return 'jump';
    return 'hit';
  }

  private areaOf(f: Fighter, ask: Ask): Area | null {
    const m = f.mv;
    if (m && m.area !== undefined) return m.area;
    const reach = this.def(f).reach;
    if (ask === 'jump') return { shape: 'round', r: 3.2, along: true };
    // what flies is there to be seen by itself
    if (ask === 'back') return null;
    const run = m ? !!m.running : f.style === 'charge' || (f.style === 'boss' && f.move === 'charge');
    if (run) return { shape: 'lane', r: Math.min(7, Math.max(3, m ? m.far + 0.6 : 6.5)), w: 0.55 };
    if (m) return { shape: 'fan', r: Math.min(4, m.far + 0.25) };
    if (f.style === 'boss') return { shape: 'round', r: 1.15, there: true };
    if (f.style === 'swing') return { shape: 'round', r: reach + 0.2 };
    if (f.style === 'poke') return { shape: 'lane', r: reach + 0.4, w: 0.36 };
    return { shape: 'fan', r: reach + 0.3 + this.def(f).lunge * 0.4 };
  }

  /** The blow is announced: from now on it goes there and nowhere else. */
  private lay(n: Npc, f: Fighter, ask: Ask, area: Area | null): void {
    const { body } = this.host;
    f.spot = null;
    f.slip = false;
    // where a boss has to be dodged he reckons with where the player is going
    const lead = ask === 'side' && (f.guard || f.style === 'boss') ? 0.24 : 0;
    const v = Math.min(1, 4 / Math.max(1e-3, body.vel.length()));
    const px = body.pos.x + body.vel.x * v * lead;
    const pz = body.pos.y + body.vel.y * v * lead;
    if (!f.mv?.still) {
      const dx = px - n.pos.x;
      const dz = pz - n.pos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      f.dx = dx / d;
      f.dz = dz / d;
    }
    if (!area || area.along || (f.mv?.still && f.mv.area === undefined)) return;
    const yaw = f.mv?.still ? n.yaw : Math.atan2(f.dx, f.dz);
    f.spot = { shape: area.shape, x: area.there ? px : n.pos.x, z: area.there ? pz : n.pos.y, yaw, r: area.r, w: area.w ?? (area.shape === 'fan' ? FAN : LANE) };
  }

  /** The player stands where this one is about to hit. */
  private aimedAt(n: Npc, f: Fighter, pad = 0.06): boolean {
    const { body } = this.host;
    if (f.spot) return inSpot(f.spot, body.pos.x, body.pos.y, pad);
    return this.dist(n) < (f.mv?.area?.r ?? this.def(f).reach) + 0.2;
  }

  /** Whose blow lands within `sec` seconds where the player stands now. */
  threat(sec = 0.5): { n: Npc; left: number } | null {
    const { body, api } = this.host;
    let best: { n: Npc; left: number } | null = null;
    for (const n of api.npcs) {
      const f = n.f;
      if (!f || !sameSpace(n.room, body.room) || !n.standing) continue;
      const ask = this.askOf(f);
      if (ask === 'back') continue;
      let left = Infinity;
      if (f.state === 'wind') left = this.windOf(f) - f.t;
      else if (f.state === 'strike' && !f.landed && this.dist(n) < 2.4) left = 0;
      if (left > sec || (best && best.left <= left) || !this.aimedAt(n, f)) continue;
      best = { n, left };
    }
    return best;
  }

  /** Out of it by a hair: once the blow is over they stand there wide open. */
  slipped(n: Npc): void {
    if (n.f) n.f.slip = true;
  }

  /** The shortest way out of the place somebody is about to hit (unit vector), if the player is in one. */
  wayOut(): THREE.Vector2 | null {
    const { body } = this.host;
    const m = this.under(1);
    if (m && m.spot.shape === 'round') {
      const dx = body.pos.x - m.x;
      const dz = body.pos.y - m.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1) return this.d.set(dx / d, dz / d);
    }
    const t = this.threat(1.2);
    if (!t) return null;
    const f = t.n.f!;
    const s = f.spot;
    if (s?.shape === 'round') {
      const dx = body.pos.x - s.x;
      const dz = body.pos.y - s.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.1) return this.d.set(dx / d, dz / d);
    }
    // to the side they are on already, unless there is a wall
    const yaw = s ? s.yaw : Math.atan2(f.dx, f.dz);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const ox = body.pos.x - (s?.x ?? t.n.pos.x);
    const oz = body.pos.y - (s?.z ?? t.n.pos.y);
    let k = ox * rx + oz * rz >= 0 ? 1 : -1;
    if (!inRoom(body.room, body.pos.x + rx * k * 1.1, body.pos.y + rz * k * 1.1, 0)) k = -k;
    return this.d.set(rx * k, rz * k);
  }

  /** The answer counts from this moment on, if the player stands near enough. */
  ripe(n: Npc): boolean {
    const f = n.f;
    if (!f || f.state !== 'wind' || this.askOf(f) !== 'hit') return false;
    const far = f.mv ? f.mv.answer ?? 0 : f.style === 'charge' ? 2.5 : f.style === 'poke' ? 2.7 : f.style === 'boss' ? 2.3 : 2;
    return this.windOf(f) - f.t < this.counterWindow && this.dist(n) <= far;
  }

  /** Somebody in front is about to strike and can be answered right now. */
  counterable(): Npc | null {
    const { body, api } = this.host;
    const fx = Math.sin(this.host.camYaw());
    const fz = Math.cos(this.host.camYaw());
    let best: Npc | null = null;
    let near = Infinity;
    for (const n of api.npcs) {
      const f = n.f;
      if (!f || !sameSpace(n.room, body.room)) continue;
      if (f.mv) {
        const m = f.mv;
        if (!m.answer) continue;
        const left = this.windOf(f) - f.t;
        if (!((f.state === 'wind' && left < this.counterWindow) || (f.state === 'strike' && !f.landed && (f.t < 0.1 || m.running)))) continue;
        const ex = n.pos.x - body.pos.x;
        const ez = n.pos.y - body.pos.y;
        const e = Math.hypot(ex, ez) || 1;
        if (e > m.answer || (ex * fx + ez * fz) / e < 0.6 || e >= near) continue;
        near = e;
        best = n;
        continue;
      }
      if (f.style === 'throw') continue;
      if (f.style === 'noise' || (f.style === 'boss' && (f.move === 'volley' || f.move === 'quake'))) continue;
      const run = f.style === 'charge' || (f.style === 'boss' && f.move === 'charge');
      const wind = this.windOf(f);
      const ripe = (f.state === 'wind' && wind - f.t < this.counterWindow) || (f.state === 'strike' && !f.landed && (f.t < 0.1 || run));
      if (!ripe) continue;
      const dx = n.pos.x - body.pos.x;
      const dz = n.pos.y - body.pos.y;
      const d = Math.hypot(dx, dz) || 1;
      const far = run ? 2.5 : f.style === 'poke' ? 2.7 : f.style === 'boss' ? 2.3 : 2.0;
      if (d > far || (dx * fx + dz * fz) / d < 0.6 || d >= near) continue;
      near = d;
      best = n;
    }
    return best;
  }

  /** What to do this very moment, for the words in the middle of the picture. */
  cue(): Ask | null {
    const { body, api } = this.host;
    if (this.holder) return 'hit';
    const fx = Math.sin(this.host.camYaw());
    const fz = Math.cos(this.host.camYaw());
    for (const s of this.shots) {
      if (s.back || s.o.solid || s.met) continue;
      const dx = s.pos.x - body.pos.x;
      const dz = s.pos.z - body.pos.y;
      const d = Math.hypot(dx, dz);
      if (d < 2.9 && dx * s.vel.x + dz * s.vel.z < 0 && (dx * fx + dz * fz) / Math.max(d, 1e-3) > 0.45) return 'back';
    }
    if (this.counterable()) return 'hit';
    for (const s of this.shocks) {
      if (s.hit || !sameSpace(s.room, body.room)) continue;
      const d = Math.hypot(body.pos.x - s.x, body.pos.y - s.z);
      const eta = (d - s.r) / s.speed;
      if (d < s.max && eta > 0 && eta < 0.32 && body.y - s.room.floorAt(body.pos.x, body.pos.y) < 0.2) return 'jump';
    }
    if (this.under(0.6)) return 'side';
    for (const n of api.npcs) {
      const f = n.f;
      if (!f || !sameSpace(n.room, body.room)) continue;
      const d = this.dist(n);
      if (f.state === 'strike' && f.mv?.now) {
        const a = f.mv.now(n);
        if (a) return a;
      }
      if (f.state !== 'wind' || f.mv?.silent) continue;
      const ask = this.askOf(f);
      const left = this.windOf(f) - f.t;
      if (ask === 'hit' || ask === 'back') continue;
      // a wave along the floor has its own moment (above)
      if (ask === 'jump' && !f.mv?.area) continue;
      if (left < (ask === 'jump' ? 0.2 : 0.7) && (f.spot ? inSpot(f.spot, body.pos.x, body.pos.y, 0.06) : d < (this.areaOf(f, ask)?.r ?? 3) + 0.7)) return ask;
    }
    return null;
  }

  /** The blow the player got out of last with the right button, and whose it was: none of it hurts any more, however long it goes on. */
  private readonly past: { n: Npc | null; no: number } = { n: null, no: 0 };
  getOut(n: Npc): void {
    this.past.n = n;
    this.past.no = n.f!.no;
  }
  isOut(n: Npc): boolean {
    return n === this.past.n && n.f?.no === this.past.no;
  }

  private readonly next: Coming = { ask: 'hit', left: 0, n: null, open: true, whole: false };
  /** Rows of things on their own way along the floor (cast/big.ts roll): seconds until they are at the player, null = they will not be. */
  readonly rows = new Set<{ n: Npc; ask: Ask; left(): number | null }>();
  /**
   * What hurts next where the player stands now, from the moment it is announced (`cue` only speaks up at the very end).
   * For somebody with a single button, which has to be the right one by then. `all`: also the blow they are out of already.
   */
  coming(all = false): Coming | null {
    const { body, api } = this.host;
    const { next } = this;
    let any = false;
    const put = (ask: Ask, left: number, n: Npc | null, open = true, whole = false): void => {
      if (any && left >= next.left) return;
      any = true;
      next.whole = whole;
      next.ask = ask;
      next.left = Math.max(0, left);
      next.n = n;
      next.open = open;
    };
    if (this.holder) {
      put('hit', 0, this.holder);
      return next;
    }
    for (const s of this.shots) {
      if (s.back || s.met) continue;
      const dx = s.pos.x - body.pos.x;
      const dz = s.pos.z - body.pos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      const v = Math.hypot(s.vel.x, s.vel.z) || 1e-3;
      const by = -(dx * s.vel.x + dz * s.vel.z) / v; // how far it still has to where it is nearest
      if (by <= 0) continue;
      if (!s.o.solid) {
        if (d < 3.6) put('back', d / v, s.from);
      } else if (by / v < 0.75 && Math.abs(dx * s.vel.z - dz * s.vel.x) / v < 0.75) put('side', by / v, s.from);
    }
    for (const s of this.shocks) {
      if (s.hit || !sameSpace(s.room, body.room)) continue;
      const d = Math.hypot(body.pos.x - s.x, body.pos.y - s.z);
      const eta = (d - s.r) / s.speed;
      if (d < s.max && eta > -0.04 && eta < 0.72) put('jump', eta, s.from);
    }
    for (const r of this.rows) {
      const left = r.left();
      if (left !== null && left < 1) put(r.ask, left, r.n);
    }
    const m = this.under(1.3);
    if (m) put('side', m.sec - m.t, m.n);
    for (const n of api.npcs) {
      const f = n.f;
      if (!f || !n.standing || !sameSpace(n.room, body.room) || (!all && this.isOut(n))) continue;
      if (f.mv?.due && (f.state === 'wind' || f.state === 'strike')) {
        const c = f.mv.due(n, f.state === 'wind' ? f.t - this.windOf(f) : f.t);
        if (c && c.left < 1) put(c.ask, c.left, n);
        continue;
      }
      if (f.state === 'strike') {
        if (f.mv?.now) {
          const a = f.mv.now(n);
          if (a) put(a, 0, n, true, true);
          continue;
        }
        if (f.landed) continue;
        const ask = this.askOf(f);
        if (ask === 'hit' && this.answers(n, f)) put('hit', 0, n);
        if (ask === 'hit' || ask === 'back' || (ask === 'jump' && !f.mv?.area)) continue;
        // on its way along a lane, and not past them yet
        if (this.aimedAt(n, f) && this.dist(n) < 5.5 && (body.pos.x - n.pos.x) * f.dx + (body.pos.y - n.pos.y) * f.dz > -0.2) put(ask, 0, n, true, true);
        continue;
      }
      if (f.state !== 'wind' || (f.mv?.silent && !f.mv.area)) continue;
      const ask = this.askOf(f);
      const left = this.windOf(f) - f.t;
      if (ask === 'hit' && this.dist(n) <= this.farOf(f) + 0.3) put('hit', left, n, left < this.counterWindow);
      if (ask === 'hit' || ask === 'back') continue;
      if (ask === 'jump' && !f.mv?.area) {
        // a wave along the floor has its own moment (above), but right beside them there is no time left by then
        const eta = left + Math.max(0, this.dist(n) - 0.4) / 5.3;
        if (eta < 1) put('jump', eta, n);
        continue;
      }
      if (this.aimedAt(n, f)) put(ask, left, n, true, true);
    }
    return any ? next : null;
  }

  /** How near the player has to be to hit back (m). */
  private farOf(f: Fighter): number {
    if (f.mv) return f.mv.answer ?? 0;
    return f.style === 'charge' || (f.style === 'boss' && f.move === 'charge') ? 2.5 : f.style === 'poke' ? 2.7 : f.style === 'boss' ? 2.3 : 2;
  }

  /** Hitting back at this one works at this very moment, whichever way the player looks. */
  answers(n: Npc, f = n.f): boolean {
    if (!f || !sameSpace(n.room, this.host.body.room) || !n.standing || this.askOf(f) !== 'hit' || this.dist(n) > this.farOf(f) + 0.3) return false;
    if (f.state === 'wind') return this.windOf(f) - f.t < this.counterWindow;
    const run = f.mv ? f.mv.running : f.style === 'charge' || (f.style === 'boss' && f.move === 'charge');
    return f.state === 'strike' && !f.landed && (f.t < 0.1 || !!run);
  }

  /** Something thrown at the player is close enough to be kicked back. */
  returnShot(): boolean {
    const { body, api } = this.host;
    const fx = Math.sin(this.host.camYaw());
    const fz = Math.cos(this.host.camYaw());
    for (const s of this.shots) {
      if (s.back || s.o.solid) continue;
      const dx = s.pos.x - body.pos.x;
      const dz = s.pos.z - body.pos.y;
      const d = Math.hypot(dx, dz);
      if (d > 3.1 || (dx * fx + dz * fz) / Math.max(d, 1e-3) < 0.45) continue;
      s.back = true;
      s.life = 2;
      s.dmg = 3;
      const t = this.v.set(s.from.pos.x, s.from.room.floorAt(s.from.pos.x, s.from.pos.y) + 1.1, s.from.pos.y).sub(s.pos);
      const flat = Math.hypot(t.x, t.z);
      s.vel.copy(t).normalize().multiplyScalar(17);
      s.vel.y += 0.5 + flat * 0.12;
      api.audio.kickHit(0.9);
      api.fx.burst(s.pos.clone(), 0.8, 0.05);
      api.fx.pop('반격', s.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 'strike', 0.95);
      api.hitstop(0.07);
      this.host.style('return');
      return true;
    }
    return false;
  }

  /** Pull the arm free: a few presses in a row. */
  struggle(): boolean {
    const n = this.holder;
    if (!n?.f) return false;
    this.holdN += 1;
    n.person.flinch = 0.5;
    this.host.api.audio.bump();
    this.host.api.feel.addTrauma(0.18);
    if (this.holdN >= 3) {
      this.holder = null;
      const yaw = this.host.camYaw();
      this.host.style('free');
      this.host.blow(n, { kind: 'counter', dx: Math.sin(yaw), dz: Math.cos(yaw), dmg: 2 }, 1.1);
    }
    return true;
  }

  private def(f: Fighter): StyleDef {
    if (f.mvDef) return f.mvDef;
    return f.style === 'boss' ? BOSS_MOVES[f.move] : STYLES[f.style];
  }

  /** One of their own moves that fits the distance, not the same one twice if there is a choice. `here` = only what works from where they stand. */
  private pickOwn(n: Npc, f: Fighter, d: number, here = false): void {
    const fit = here ? f.moves!.filter((m) => d >= m.near && d <= m.far + 0.1 && (m.want?.(n, d) ?? 1) > 0) : [];
    const ms = fit.length > 0 ? fit : f.moves!;
    const w = ms.map((m) => Math.max(0, m.want?.(n, d) ?? 1) * (d < m.near ? 0.15 : 1) * (m === f.mv && ms.length > 1 ? 0.25 : 1));
    let q = this.host.api.rng() * w.reduce((s, v) => s + v, 0);
    let k = 0;
    while (k < ms.length - 1 && q > w[k]) {
      q -= w[k];
      k += 1;
    }
    this.take(f, ms[k]);
  }

  private take(f: Fighter, m: Move): void {
    if (m === f.mv) return;
    f.mv = m;
    f.mvDef = { ...STYLES[f.style], reach: m.far, wind: m.wind, strike: m.strike, recover: m.recover, cool: m.cool, pose: m.pose ?? STYLES[f.style].pose, lunge: 0 };
  }

  // ---- what a move of one's own is made of

  /** Starts one of their own moves right now. False = it is not their turn (unless `force`), or they are busy. */
  go(n: Npc, id: string, force = false): boolean {
    const f = n.f!;
    const m = f.moves?.find((q) => q.id === id);
    if (!m || f.state === 'ko' || (n.state !== 'stand' && n.state !== 'walk')) return false;
    if (!force && (f.state !== 'near' || f.cool > 0 || this.held(f) || (!f.token && this.tokensOut() >= this.tokens))) return false;
    f.awake = true;
    this.take(f, m);
    f.token = true;
    this.begin(n, f, this.def(f));
    return true;
  }

  /** Seeing stars for `sec` seconds: open to everything. */
  stun(n: Npc, sec: number, stars = true): void {
    const f = n.f!;
    if (f.state === 'ko') return;
    this.set(n, 'stagger');
    f.t = 0.55 - sec;
    if (stars) this.host.api.fx.starsOn(n.person.head, sec);
  }

  /** The player's special (a shot into the ceiling, a thousand pages on the head) meets somebody who fights back. */
  scare(n: Npc, dmg = 3): void {
    const f = n.f!;
    if (f.state === 'ko' || !(n.state === 'stand' || n.state === 'walk' || n.state === 'seated')) return;
    const { body } = this.host;
    const dx = n.pos.x - body.pos.x;
    const dz = n.pos.y - body.pos.y;
    const d = Math.hypot(dx, dz) || 1;
    this.host.blow(n, { kind: 'special', dx: dx / d, dz: dz / d, dmg }, 1);
    if ((f.state as FightState) !== 'ko' && (f.guard || f.style === 'boss')) this.stun(n, 1.8);
  }

  /** Metres to the player. */
  dist(n: Npc): number {
    const { body } = this.host;
    return Math.hypot(body.pos.x - n.pos.x, body.pos.y - n.pos.y);
  }

  /** Somebody at a run goes through whoever of their own is in the way. How many went over. */
  bowl(n: Npc, reach: number, dmg = 2): number {
    let c = 0;
    const f = n.f!;
    for (const o of [...this.host.api.npcs]) {
      if (o === n || !o.f || o.f.state === 'ko' || !(o.state === 'stand' || o.state === 'walk') || !sameSpace(o.room, n.room)) continue;
      const dx = o.pos.x - n.pos.x;
      const dz = o.pos.y - n.pos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      if (d > reach || (dx * f.dx + dz * f.dz) / d < 0.2) continue;
      this.host.blow(o, { kind: 'thrown', dx: f.dx * 0.7 + (dx / d) * 0.3, dz: f.dz * 0.7 + (dz / d) * 0.3, dmg }, 1);
      c += 1;
    }
    return c;
  }

  /** Hits the player if they are within `reach` of n (in front only, unless `round`). Once per move. */
  tryHit(n: Npc, reach: number, dmg: number, push = 5, o: { round?: boolean; high?: number; again?: boolean; under?: boolean } = {}): boolean {
    const f = n.f!;
    const { body } = this.host;
    if (f.landed && !o.again) return false;
    const dx = body.pos.x - n.pos.x;
    const dz = body.pos.y - n.pos.y;
    const d = Math.hypot(dx, dz) || 1e-3;
    if (!sameSpace(n.room, body.room) || d > reach + (f.spot ? 0.15 : 0)) return false;
    // what is drawn on the floor is what counts
    if (f.spot ? !inSpot(f.spot, body.pos.x, body.pos.y, 0.06) : !o.round && (dx * f.dx + dz * f.dz) / d < ARC) return false;
    if (body.y - n.room.floorAt(n.pos.x, n.pos.y) > (o.high ?? 1.05)) return false;
    // feet up on the strap: it goes through underneath
    if (o.under && body.move === 'hang') return false;
    f.landed = true;
    return this.host.hurt(dmg * f.dmgK * this.dmgK, o.round ? dx / d : f.dx, o.round ? dz / d : f.dz, push, n);
  }

  /** Takes hold of the player's arm (they shake it off with a few presses). */
  tryHold(n: Npc, reach: number, line = '어디 가'): boolean {
    const f = n.f!;
    const { api, body } = this.host;
    const d = Math.hypot(body.pos.x - n.pos.x, body.pos.y - n.pos.y);
    if (f.landed || this.isOut(n) || d > reach || (f.spot && !inSpot(f.spot, body.pos.x, body.pos.y, 0.06)) || this.holder || body.safe || !sameSpace(n.room, body.room) || body.y - n.room.floorAt(n.pos.x, n.pos.y) > 1.05) return false;
    f.landed = true;
    this.holder = n;
    this.holdN = 0;
    f.state = 'hold';
    f.t = 0;
    api.audio.grab();
    this.host.style('caught');
    api.say(n, line, 1.2, 'loud');
    api.hint('struggle', '{mash} 뿌리치기', { again: true, dur: 2.5 });
    return true;
  }

  /** Moves n along the direction of the blow at v m/s. False = ran into something solid (and stopped). */
  dashOn(n: Npc, v: number, dt: number): boolean {
    const f = n.f!;
    const x = n.pos.x;
    const z = n.pos.y;
    n.pos.x += f.dx * v * dt;
    n.pos.y += f.dz * v * dt;
    n.person.walkAmount = 1;
    n.person.run = v > 3 ? 1 : 0;
    n.person.walkPhase += dt * v * 3.4;
    if (!this.bumped(n)) return true;
    n.pos.set(x, z);
    return false;
  }

  /** Turns n (and the blow) toward the player. */
  aimAt(n: Npc, dt = 1, rate = 60): void {
    const f = n.f!;
    const { body } = this.host;
    const dx = body.pos.x - n.pos.x;
    const dz = body.pos.y - n.pos.y;
    const d = Math.hypot(dx, dz) || 1e-3;
    f.dx = dx / d;
    f.dz = dz / d;
    this.face(n, dx, dz, dt, rate);
  }

  /** Throws something at the player; it can be kicked back like everything else that flies. */
  throwAt(n: Npc, prop: PropKind, o: { dmg?: number; spread?: number; scale?: number; mesh?: THREE.Object3D } = {}): void {
    this.aimAt(n);
    this.fire(n, { ...o, prop });
  }

  /** What the boss does from here: not the same thing twice. */
  private pickMove(f: Fighter, d: number): BossMove {
    const hurt = 1 - f.hp / f.max;
    const w: Record<BossMove, number> = { slam: d < 2.7 ? 3 : 0, charge: d > 2.4 && d < 7.4 ? 2.2 : 0, volley: d > 3.4 ? 1.6 : 0.3, quake: hurt > 0.25 ? 1.8 : 0 };
    w[f.move] *= 0.25;
    let q = this.host.api.rng() * (w.slam + w.charge + w.volley + w.quake);
    for (const m of ['slam', 'charge', 'volley', 'quake'] as const) {
      q -= w[m];
      if (q <= 0) return m;
    }
    return 'slam';
  }

  // ---------------------------------------------------------------- thinking

  /** Once a frame, before the fighters. */
  update(dt: number): void {
    this.quiet = Math.max(0, this.quiet - dt);
    this.lull = Math.max(0, this.lull - dt);
    if (this.host.api.phase === 'play') {
      this.duels(dt);
      for (const n of this.host.api.npcs) {
        if (!n.f || n.state === 'gone') continue;
        n.f.cover = n.f.state === 'wind' || n.f.state === 'strike' ? 0 : Math.max(0, n.f.cover - dt);
        n.f.tick?.(n, dt);
      }
      this.updateClouds(dt);
    }
    this.things.update(dt);
    this.updateShots(dt);
    this.updateShocks(dt);
    this.updateMarks(dt);
    this.motes.update(dt, this.host.api.camera.position);
    this.bits.update(dt);
    this.screen.update(dt);
  }

  /** Somebody big has got to where only a struggle helps. */
  private duels(dt: number): void {
    if (this.still) return;
    const { api, body } = this.host;
    for (const n of api.npcs) {
      const d = n.f?.duel;
      if (!d) continue;
      if (d.fury === 2) d.boil(dt);
      else if (d.fury === 1 && !d.due && n.standing && n.f!.state === 'near' && body.move === 'walk' && sameSpace(n.room, body.room)) {
        d.fury = 2;
        d.rage();
        return;
      }
      if (!d.due) continue;
      d.wait -= dt;
      if (d.wait > 0 || !n.standing || body.move === 'ride') continue;
      if (!sameSpace(n.room, body.room)) {
        // knocked through a door: whatever comes now brings the two of them together again
        if (d.wait > -0.35) continue;
        const r = body.room;
        const yaw = this.host.camYaw();
        n.room = r;
        n.pos.set(THREE.MathUtils.clamp(body.pos.x + Math.sin(yaw) * 1.1, r.minX + 0.4, r.maxX - 0.4), THREE.MathUtils.clamp(body.pos.y + Math.cos(yaw) * 1.1, r.minZ + 0.4, r.maxZ - 0.4));
      }
      const what = d.due;
      d.due = null;
      if (what === 'mid') d.k += 1;
      d.play(what, d.k - 1);
      return;
    }
  }

  /** For tests: the move somebody is in, how long it is announced and from how near it can be answered. */
  debugMove(n: Npc): { wind: number; ans: number | null; ask: Ask | null } {
    const f = n.f!;
    return { wind: +this.windOf(f).toFixed(2), ans: f.mv ? (f.mv.answer ?? null) : null, ask: f.mv ? this.askOf(f) : null };
  }

  /** For tests: what is about to land where the player stands, and what is asked for. */
  debugThreat(sec = 1): { ask: Ask; left: number; d: number } | null {
    const m = this.under(sec);
    if (m) return { ask: 'side', left: +(m.sec - m.t).toFixed(2), d: 0 };
    const t = this.threat(sec);
    return t && { ask: this.askOf(t.n.f!), left: +t.left.toFixed(2), d: +this.dist(t.n).toFixed(2) };
  }

  /** For tests: what is on its way to the player through the air and along the floor. */
  debugAir(): { shots: { d: number; x: number; z: number; back: boolean; solid: boolean }[]; rings: number[]; clouds: number } {
    const { body } = this.host;
    return {
      shots: this.shots.map((s) => ({ d: +Math.hypot(s.pos.x - body.pos.x, s.pos.z - body.pos.y).toFixed(2), x: +s.pos.x.toFixed(2), z: +s.pos.z.toFixed(2), back: s.back, solid: !!s.o.solid })),
      // seconds until a ring is under the player's feet
      rings: this.shocks.filter((s) => !s.hit).map((s) => +((Math.hypot(body.pos.x - s.x, body.pos.y - s.z) - s.r) / s.speed).toFixed(2)),
      clouds: this.clouds.filter((c) => Math.hypot(body.pos.x - c.x, body.pos.y - c.z) < c.r).length,
    };
  }

  /** Not yet: somebody else has only just had their turn. The boss does not wait for anybody. */
  private held(f: Fighter): boolean {
    return this.lull > 0 && !f.guard && f.style !== 'boss';
  }

  private tokensOut(): number {
    const { room } = this.host.body;
    let c = 0;
    // whoever stayed behind in another room is not one of them
    for (const n of this.host.api.npcs) if (n.f?.token && n.canInteract && sameSpace(n.room, room)) c += 1;
    return c;
  }

  /** One fighter, one frame (only while standing). */
  think(n: Npc, dt: number): void {
    const f = n.f!;
    if (this.still) {
      n.person.walkAmount *= 0.85;
      return;
    }
    const { api, body } = this.host;
    const p = n.person;
    const def = this.def(f);
    f.t += dt;
    // the boss takes his breath between two moves, on his way over
    if (f.style !== 'boss' || f.state === 'near') f.cool -= dt;
    f.wary = Math.max(0, f.wary - dt);
    // knock-back slides off whatever they are doing
    if (f.push.lengthSq() > 0.01) {
      n.pos.addScaledVector(f.push, dt);
      f.push.multiplyScalar(Math.exp(-dt * 6.5));
    }
    p.run = 0;
    if (f.state === 'ko' || api.phase !== 'play') {
      p.walkAmount *= 0.85;
      return;
    }
    const dx = body.pos.x - n.pos.x;
    const dz = body.pos.y - n.pos.y;
    const d = Math.hypot(dx, dz) || 1e-3;
    const same = sameSpace(n.room, body.room);
    if (!f.awake) {
      if (same && !f.calm && d < f.sight && this.sees(n)) this.wake(n);
      else {
        p.walkAmount *= 0.9;
        return;
      }
    }
    // wherever they were going, that can wait
    if (n.state === 'walk' && n.target) {
      n.state = 'stand';
      n.target = null;
    }
    const lvl = Math.abs(n.room.floorAt(n.pos.x, n.pos.y) - body.y);
    switch (f.state) {
      case 'idle':
        this.set(n, 'near');
        break;
      case 'stagger':
        p.walkAmount *= 0.8;
        if (f.t > 0.55) this.set(n, 'near');
        break;
      case 'recover':
        p.walkAmount *= 0.8;
        p.sweatAmount = 0.6;
        if (f.t > def.recover) this.set(n, 'near');
        break;
      case 'near':
        this.approach(n, f, def, d, dx, dz, same, lvl, dt);
        break;
      case 'wind': {
        const wind = this.windOf(f);
        const q = Math.min(1, f.t / wind);
        p.warn = 0.25 + 0.75 * q;
        p.windup = Math.min(1, q * 1.6);
        p.walkAmount *= 0.8;
        f.mv?.ready?.(n, q, dt);
        if (!f.mv?.still) {
          if (this.askOf(f) === 'back') {
            // something to throw: aims until it leaves the hand
            if (q < 0.8) {
              this.face(n, dx, dz, dt, 9);
              f.dx = dx / d;
              f.dz = dz / d;
            }
          } else this.face(n, f.dx, f.dz, dt, 13);
        }
        if (f.t >= wind) {
          p.warn = 0;
          f.state = 'strike';
          f.t = 0;
          f.landed = false;
          api.audio.swish();
          f.shots = 0;
          if (f.mv) break;
          if (f.style === 'throw') this.shoot(n, f, def);
          else if (f.style === 'noise') this.shock(n, 7, 5.2, def.dmg * f.dmgK * this.dmgK * 1.6, '#ffd34a');
          else if (f.style === 'boss' && f.move === 'quake') {
            this.shock(n, 9, 6.2, def.dmg * f.dmgK * this.dmgK, '#ff7a4a');
            api.audio.wallThud(1.3);
            api.feel.addTrauma(0.5);
            api.fx.landDust(n.person.root.position.clone(), 14, 3);
          }
        }
        break;
      }
      case 'strike':
        this.strike(n, f, def, dt);
        break;
      case 'hold': {
        // hanging on to the player's arm
        const k = 1 - Math.exp(-dt * 14);
        const a = this.host.camYaw() + 0.5;
        n.pos.x += (body.pos.x + Math.sin(a) * 0.72 - n.pos.x) * k;
        n.pos.y += (body.pos.y + Math.cos(a) * 0.72 - n.pos.y) * k;
        this.face(n, dx, dz, dt, 14);
        p.strike = 1;
        this.host.hurt(def.dmg * f.dmgK * this.dmgK * dt, 0, 0, 0, n);
        if (f.t > 3.4 || !same) this.set(n, 'recover');
        break;
      }
      default:
        break;
    }
    // whatever they are doing, they look at the player
    if (f.state !== 'stagger') api.lookAt(n, body.pos, 0.7);
    p.browAngry = 0.8;
  }

  wake(n: Npc): void {
    const f = n.f!;
    if (f.awake) return;
    f.awake = true;
    f.calm = false;
    f.cool = Math.max(f.cool, 0.45);
    if (f.lines.length > 0 && this.quiet <= 0) {
      this.quiet = 1.1;
      this.host.api.say(n, f.lines[Math.floor(this.host.api.rng() * f.lines.length)], 1.4, 'loud');
    }
  }

  /** The back to the wall, and the player too near for what they are good at: out of there, past the player. */
  private slipPast(n: Npc, f: Fighter, dx: number, dz: number): void {
    const l = Math.hypot(dx, dz) || 1;
    // how far the way is open on that side (steps of half a metre)
    const open = (s: number): number => {
      for (let k = 1; k < 5; k += 1) {
        const x = n.pos.x + (-dz / l) * s * k * 0.5;
        const z = n.pos.y + (dx / l) * s * k * 0.5;
        if (!inRoom(n.room, x, z, 0.3) || !this.free(n, x, z)) return k;
      }
      return 5;
    };
    const s = open(1) >= open(-1) ? 1 : -1;
    f.push.set((-dz / l) * s * 7.5 + (dx / l) * 3, (dx / l) * s * 7.5 + (dz / l) * 3);
    n.person.flinch = 0.35;
  }

  /** Nothing tall between the two. */
  private sees(n: Npc): boolean {
    const { body } = this.host;
    for (const r of body.room === n.room ? [n.room] : [n.room, body.room]) {
      for (const b of r.obstacles) {
        if ((b.top ?? 0.95) < 1.5 || b.base !== undefined) continue;
        if (segHits(n.pos.x, n.pos.y, body.pos.x, body.pos.y, b.minX, b.maxX, b.minZ, b.maxZ)) return false;
      }
    }
    return true;
  }

  private face(n: Npc, dx: number, dz: number, dt: number, rate: number): void {
    let a = Math.atan2(dx, dz) - n.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    n.yaw += a * (1 - Math.exp(-dt * rate));
  }

  private approach(n: Npc, f: Fighter, def0: StyleDef, d: number, dx: number, dz: number, same: boolean, lvl: number, dt: number): void {
    const { api, body } = this.host;
    const p = n.person;
    let def = def0;
    let tx = body.pos.x;
    let tz = body.pos.y;
    let keep = f.ring;
    // a turn nobody can use (no way there, another room) is the next one's
    f.turnT = f.token ? f.turnT + dt : 0;
    if (f.token && (!same || f.turnT > TURN)) {
      f.token = false;
      f.turnT = 0;
      if (same) f.cool = Math.max(f.cool, 0.9 + api.rng() * 0.6);
    }
    const mayHit = f.cool <= 0 && !body.safe && same;
    if (f.moves && mayHit && f.token && f.t > 1.8) {
      // no way to get where that one starts from (cornered, somebody in the way): something else, then
      f.token = false;
      f.t = 0;
      if (f.mv && d < f.mv.near) this.slipPast(n, f, dx, dz);
      this.pickOwn(n, f, d, true);
    } else if (f.moves && mayHit && !f.token) this.pickOwn(n, f, d);
    else if (f.style === 'boss' && mayHit && !f.token) f.move = this.pickMove(f, d);
    if (f.moves) def = this.def(f);
    // (a big one knocked through a door comes back first: from in there they could hit without being hit)
    if ((same || !f.guard) && f.brain?.(n, dt, d)) return;
    if (f.state !== 'near') return;
    if (!same) {
      // round to the room the player is in, doorway by doorway
      f.viaT -= dt;
      if (f.viaT <= 0) {
        f.viaT = 0.35;
        f.via = route(n.room, body.room);
      }
      if (!f.via) {
        p.walkAmount *= 0.85;
        return;
      }
      const o = f.via;
      const alongX = o.side === 'minZ' || o.side === 'maxZ';
      const c = THREE.MathUtils.clamp(alongX ? n.pos.x : n.pos.y, o.from + 0.4, Math.max(o.from + 0.4, o.to - 0.4));
      const w = n.room[o.side] + (o.side === 'minX' || o.side === 'minZ' ? -0.5 : 0.5);
      tx = alongX ? c : w;
      tz = alongX ? w : c;
      keep = 0;
    } else if (mayHit && f.mv) {
      if (f.token || this.tokensOut() < this.tokens) {
        f.token = true;
        // up to where it can begin, or back until there is room for it
        keep = d > f.mv.far ? f.mv.far * 0.9 : d < f.mv.near ? f.mv.near * 1.15 : d;
      }
    } else if (mayHit && f.style !== 'throw' && f.style !== 'charge' && f.style !== 'noise' && !(f.style === 'boss' && f.move !== 'slam')) {
      // coming in for it, if it is their turn
      if (f.token || this.tokensOut() < this.tokens) {
        f.token = true;
        keep = def.reach * 0.86;
      }
    } else f.token = false;

    let mx = tx - n.pos.x;
    let mz = tz - n.pos.y;
    const m = Math.hypot(mx, mz) || 1e-3;
    mx /= m;
    mz /= m;
    let speed = def.speed * f.speedK * this.speedK * (f.duel?.fury === 2 ? 1.14 : 1);
    if (f.style === 'boss' && d > 5) speed *= 1.5;
    if (same) {
      this.face(n, dx, dz, dt, 8);
      const gap = d - keep;
      if (f.token) speed *= 1.35;
      if (Math.abs(gap) < 0.18 || (gap < 0 && !f.token)) {
        // in place: circle, or step back out of the crowd
        const back = gap < -0.2 ? -0.7 : 0;
        const cx = -mz * f.side;
        const cz = mx * f.side;
        mx = cx * 0.55 + mx * back;
        mz = cz * 0.55 + mz * back;
        speed *= 0.62;
        if (api.rng() < dt * 0.4) f.side = -f.side;
      } else if (f.mv && gap < 0) {
        // too near for what they are about to do: a few steps back
        mx = -mx;
        mz = -mz;
      }
      // near enough to start
      const far = f.style === 'charge' || (f.style === 'boss' && f.move === 'charge');
      const lob = f.style === 'throw' || (f.style === 'boss' && f.move === 'volley');
      const range = f.mv ? d >= f.mv.near && d <= f.mv.far + 0.1 : far ? d > 1.6 && d < 7.4 : lob ? d > 2.2 && d < 11 : f.style === 'noise' || (f.style === 'boss' && f.move === 'quake') ? d < 6 : d < def.reach + 0.42;
      if (mayHit && range && !this.held(f) && (!f.moves || f.mv) && lvl < 1.1 && (f.token || this.tokensOut() < this.tokens) && this.sees(n)) {
        f.token = true;
        this.begin(n, f, def);
        return;
      }
    } else this.face(n, mx, mz, dt, 8);
    this.steer(n, mx, mz);
    n.pos.x += this.d.x * speed * dt;
    n.pos.y += this.d.y * speed * dt;
    p.walkAmount += (Math.min(1, speed / 2) - p.walkAmount) * (1 - Math.exp(-dt * 10));
    p.run = speed > 3 ? 1 : 0;
    p.walkPhase += dt * speed * 3.6;
  }

  private begin(n: Npc, f: Fighter, def: StyleDef): void {
    const { api, body } = this.host;
    const p = n.person;
    f.state = 'wind';
    f.t = 0;
    f.no += 1;
    f.cool = (def.cool[0] + api.rng() * (def.cool[1] - def.cool[0])) / this.speedK;
    p.attack = def.pose;
    p.windup = 0;
    p.strike = 0;
    this.breathe();
    f.mv?.start?.(n);
    if (f.state !== 'wind') return;
    const ask = this.askOf(f);
    const area = this.areaOf(f, ask);
    this.lay(n, f, ask, area);
    const { spot } = f;
    if (f.mv?.silent && !f.mv.area) return;
    const dx = n.pos.x - body.pos.x;
    const dz = n.pos.y - body.pos.y;
    const yaw = this.host.camYaw();
    p.warnAs = ask;
    const floor = n.room.floorAt(n.pos.x, n.pos.y) + 0.03;
    api.fx.alert(p.head, this.windOf(f), {
      ask, area, hand: p.handR, window: this.counterWindow, boss: f.guard || f.style === 'boss', bare: f.mv?.silent,
      on: () => n.f?.state === 'wind' && n.f.mv === f.mv, ripe: () => this.ripe(n),
      at: (v) => (spot ? v.set(spot.x, floor, spot.z) : v.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + 0.03, n.pos.y)),
      yaw: () => (spot ? spot.yaw : Math.atan2(f.dx, f.dz)),
      inside: () => !spot || inSpot(spot, body.pos.x, body.pos.y, 0.06),
      ting: () => api.audio.ting(),
    });
    if (f.mv?.silent) return;
    api.audio.alert(THREE.MathUtils.clamp((-Math.cos(yaw) * dx + Math.sin(yaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1));
  }

  private strike(n: Npc, f: Fighter, def: StyleDef, dt: number): void {
    const { api, body } = this.host;
    const p = n.person;
    const q = Math.min(1, f.t / def.strike);
    p.strike = Math.min(1, q * 2.2);
    if (f.mv) {
      const m = f.mv;
      const first = f.shots === 0;
      f.shots = Math.max(1, f.shots);
      const over = m.act(n, q, dt, first) === true;
      // it may have become something else meanwhile (hanging on to the player, knocked over)
      if ((f.state as FightState) !== 'strike') return;
      if (over || f.t >= def.strike) {
        m.end?.(n);
        if (!f.landed) this.host.style('dodge');
        if ((f.state as FightState) !== 'strike') return;
        if (this.stumble(n, f)) return;
        const next = m.next?.(n);
        if (next && this.go(n, next, true)) return;
        this.set(n, 'recover');
      }
      return;
    }
    const run = f.style === 'charge' || (f.style === 'boss' && f.move === 'charge');
    if (f.style === 'boss' && f.move === 'volley') {
      // three folders, one after the other, a little to either side
      const k = Math.floor(f.t / 0.34);
      p.strike = (f.t % 0.34) / 0.34;
      p.windup = 1 - p.strike;
      this.face(n, body.pos.x - n.pos.x, body.pos.y - n.pos.y, dt, 8);
      if (k >= f.shots && f.shots < 3) {
        const d = Math.hypot(body.pos.x - n.pos.x, body.pos.y - n.pos.y) || 1;
        f.dx = (body.pos.x - n.pos.x) / d;
        f.dz = (body.pos.y - n.pos.y) / d;
        this.shoot(n, f, def, [0, 0.13, -0.13][f.shots]);
        f.shots += 1;
      }
    }
    if (def.lunge > 0) {
      const v = def.lunge / def.strike;
      const bx = n.pos.x;
      const bz = n.pos.y;
      n.pos.x += f.dx * v * dt;
      n.pos.y += f.dz * v * dt;
      if (run) {
        p.walkAmount = 1;
        p.run = 1;
        p.walkPhase += dt * 26;
        // into a wall or a desk: seeing stars, wide open
        if (this.bumped(n)) {
          n.pos.set(bx, bz);
          api.audio.wallThud(0.9);
          api.feel.addTrauma(0.2);
          api.fx.pop('쿵', api.headPos(n), 'hit', 0.9);
          api.fx.starsOn(p.head, 1.4);
          p.flinch = 1;
          this.set(n, 'stagger');
          f.t = -1;
          return;
        }
      }
    }
    if (!f.landed && f.style !== 'throw' && f.style !== 'noise' && !(f.style === 'boss' && (f.move === 'volley' || f.move === 'quake')) && (run || q > 0.35)) {
      const dx = body.pos.x - n.pos.x;
      const dz = body.pos.y - n.pos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      const round = f.style === 'swing' || (f.style === 'boss' && f.move === 'slam');
      const inArc = f.spot ? inSpot(f.spot, body.pos.x, body.pos.y, 0.06) : round || (dx * f.dx + dz * f.dz) / d > ARC;
      const high = body.y - n.room.floorAt(n.pos.x, n.pos.y);
      if (sameSpace(n.room, body.room) && d < def.reach + 0.12 && inArc && high < 1.05) {
        f.landed = true;
        if (f.style === 'hug') {
          if (!body.safe && !this.holder) {
            this.holder = n;
            this.holdN = 0;
            f.state = 'hold';
            f.t = 0;
            api.audio.grab();
            this.host.style('caught');
            api.say(n, '어디 가', 1.2, 'loud');
            api.hint('struggle', '{mash} 뿌리치기', { again: true, dur: 2.5 });
          }
          return;
        }
        if (this.host.hurt(def.dmg * f.dmgK * this.dmgK, f.dx, f.dz, def.push, n) && run) {
          this.set(n, 'recover');
          return;
        }
      }
    }
    if (f.t >= def.strike) {
      if (!f.landed && f.style !== 'throw' && f.style !== 'noise') this.host.style('dodge');
      if (!this.stumble(n, f)) this.set(n, 'recover');
    }
  }

  /** The blow went past the player by a hair: two steps after it, arms rowing. */
  private stumble(n: Npc, f: Fighter): boolean {
    if (!f.slip || f.landed) return false;
    f.slip = false;
    this.stun(n, f.guard || f.style === 'boss' ? 1.9 : 1.3);
    f.push.set(f.dx * 4, f.dz * 4);
    n.person.flinch = 0.6;
    return true;
  }

  private bumped(n: Npc): boolean {
    const { x, y: z } = n.pos;
    const r = n.room;
    if (!inRoom(r, x, z, -0.3)) {
      // an open side of the same place (kerb, doorway) is no wall
      return !r.openings.some((o) => {
        if (!o.next || !o.isOpen()) return false;
        const a = o.side === 'minZ' || o.side === 'maxZ' ? x : z;
        return a > o.from && a < o.to;
      });
    }
    return r.obstacles.some((b) => (b.top ?? 0.95) > 0.6 && (b.base ?? 0) < 1 && x > b.minX - 0.25 && x < b.maxX + 0.25 && z > b.minZ - 0.25 && z < b.maxZ + 0.25);
  }

  /** Straight on, or round whatever is in the way: the first of a fan of directions that is free. Result in this.d. */
  private steer(n: Npc, mx: number, mz: number): void {
    const base = Math.atan2(mx, mz);
    for (const a of [0, 0.6, -0.6, 1.15, -1.15, 1.8, -1.8]) {
      const s = base + a * (n.f?.side ?? 1);
      const x = Math.sin(s);
      const z = Math.cos(s);
      if (this.free(n, n.pos.x + x * 0.85, n.pos.y + z * 0.85) && this.free(n, n.pos.x + x * 0.4, n.pos.y + z * 0.4)) {
        this.d.set(x, z);
        return;
      }
    }
    this.d.set(mx, mz);
  }

  private free(n: Npc, x: number, z: number): boolean {
    for (const b of n.room.obstacles) {
      if (b.base !== undefined && b.base > 1.6) continue;
      const top = standTop(b);
      if (top !== null && top <= 0.32) continue;
      if (x > b.minX - 0.26 && x < b.maxX + 0.26 && z > b.minZ - 0.26 && z < b.maxZ + 0.26) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- thrown things

  /** Throw this fighter's prop at the player (also used by zones for scripted throws). */
  shoot(n: Npc, f: Fighter, def: StyleDef = STYLES[f.style], spread = 0, scale = 1.5, own?: THREE.Object3D): void {
    this.fire(n, { prop: f.prop, mesh: own, dmg: def.dmg, spread, scale });
  }

  /** The same with everything about it up to whoever throws (see ShotOpts). */
  fire(n: Npc, o: ShotOpts): Shot {
    const { api, body } = this.host;
    const f = n.f!;
    const mesh = o.mesh ?? makeProp(o.prop ?? f.prop);
    mesh.scale.setScalar(o.scale ?? 1.5);
    mesh.rotation.set(0, n.yaw, 0);
    const from = o.from?.clone() ?? new THREE.Vector3(n.pos.x + f.dx * 0.4, n.room.floorAt(n.pos.x, n.pos.y) + 1.35, n.pos.y + f.dz * 0.4);
    const g = o.fall ?? 9;
    const v = o.speed ?? 10.5;
    const c = Math.cos(o.spread ?? 0);
    const s = Math.sin(o.spread ?? 0);
    let ax: number;
    let az: number;
    let t: number;
    let ty: number;
    if (o.to) {
      ax = o.to.x - from.x;
      az = o.to.z - from.z;
      t = Math.max(0.1, Math.hypot(ax, az) / v);
      ty = o.to.y;
    } else {
      // leads the player a little
      const d = Math.max(0.8, Math.hypot(body.pos.x - n.pos.x, body.pos.y - n.pos.y));
      t = d / v;
      ax = body.pos.x + body.vel.x * t * 0.55 - from.x;
      az = body.pos.y + body.vel.y * t * 0.55 - from.z;
      ty = body.y + 1.15;
    }
    const vel = new THREE.Vector3((ax * c - az * s) / t, (ty - from.y) / t + 0.5 * g * t, (ax * s + az * c) / t);
    mesh.position.copy(from);
    api.scene.add(mesh);
    const shot: Shot = { mesh, pos: from, vel, from: n, room: n.room, back: false, met: false, dmg: (o.dmg ?? STYLES.throw.dmg) * f.dmgK * this.dmgK, life: o.life ?? 2.6, o };
    this.shots.push(shot);
    api.audio.throwWhoosh(0.5);
    f.landed = true;
    return shot;
  }

  // ---------------------------------------------------------------- waves along the floor

  /** Sound or a stamp running outward from somebody: over it, or it hits. */
  shock(from: Npc, max: number, speed: number, dmg: number, color: string): void {
    const mesh = this.shockPool.pop() ?? this.makeShock();
    (mesh.material as THREE.MeshBasicMaterial).color.set(color);
    mesh.visible = true;
    this.shocks.push({ mesh, x: from.pos.x, z: from.pos.y, r: 0.4, max, speed, dmg, room: from.room, from, hit: false });
    this.placeShock(this.shocks[this.shocks.length - 1]);
  }

  /** Something is on its way down to a place on the floor. */
  mark(n: Npc, o: MarkOpts): void {
    const { api, body } = this.host;
    const lane = o.w !== undefined;
    const spot: Spot = { shape: lane ? 'lane' : 'round', x: o.x, z: o.z, yaw: o.yaw ?? 0, r: o.r, w: o.w ?? 0 };
    const m: Mark = { ...o, n, t: 0, spot };
    this.marks.push(m);
    const floor = n.room.floorAt(o.x, o.z) + 0.03;
    api.fx.alert(n.person.head, o.sec, {
      ask: 'side', area: { shape: spot.shape, r: o.r, w: o.w }, bare: true, on: () => this.marks.includes(m),
      at: (v) => v.set(o.x, floor, o.z), yaw: () => spot.yaw, inside: () => inSpot(spot, body.pos.x, body.pos.y, 0.06),
    });
  }

  private updateMarks(dt: number): void {
    const { body } = this.host;
    for (let i = this.marks.length - 1; i >= 0; i -= 1) {
      const m = this.marks[i];
      m.t += dt;
      m.come?.(Math.min(1, m.t / m.sec));
      if (m.t < m.sec) continue;
      this.marks.splice(i, 1);
      const f = m.n.f;
      let hit = false;
      if (f && f.state !== 'ko' && sameSpace(m.n.room, body.room) && inSpot(m.spot, body.pos.x, body.pos.y, 0.04) && body.y - m.n.room.floorAt(m.x, m.z) < (m.high ?? 1.05)) {
        const dx = body.pos.x - m.x;
        const dz = body.pos.y - m.z;
        const d = Math.hypot(dx, dz) || 1e-3;
        hit = this.host.hurt(m.dmg * f.dmgK * this.dmgK, dx / d, dz / d, m.push ?? 5, m.n);
      }
      m.land?.(hit);
    }
  }
  /** The next one that comes down where the player stands, within `sec` seconds. */
  private under(sec: number): Mark | null {
    const { body } = this.host;
    let best: Mark | null = null;
    for (const m of this.marks) if (m.sec - m.t < sec && inSpot(m.spot, body.pos.x, body.pos.y, 0.06) && (!best || m.sec - m.t < best.sec - best.t)) best = m;
    return best;
  }

  private makeShock(): THREE.Mesh {
    const g = new THREE.CylinderGeometry(1, 1.02, 1, 56, 1, true);
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 32;
    const x = c.getContext('2d')!;
    const gr = x.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 4, 32);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    mesh.renderOrder = 6;
    mesh.visible = false;
    this.host.api.scene.add(mesh);
    return mesh;
  }

  private placeShock(s: Shock): void {
    const h = 0.42;
    s.mesh.scale.set(s.r, h, s.r);
    s.mesh.position.set(s.x, s.room.floorAt(s.x, s.z) + h / 2, s.z);
    (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * Math.min(1, (s.max - s.r) / 1.5);
  }

  private dropShock(s: Shock): void {
    s.mesh.visible = false;
    this.shockPool.push(s.mesh);
  }

  private updateShocks(dt: number): void {
    const { body } = this.host;
    for (let i = this.shocks.length - 1; i >= 0; i -= 1) {
      const s = this.shocks[i];
      s.r += s.speed * dt;
      if (s.r >= s.max) {
        this.dropShock(s);
        this.shocks.splice(i, 1);
        continue;
      }
      this.placeShock(s);
      if (s.hit || !sameSpace(s.room, body.room)) continue;
      const dx = body.pos.x - s.x;
      const dz = body.pos.y - s.z;
      const d = Math.hypot(dx, dz) || 1e-3;
      if (Math.abs(d - s.r) > 0.3) continue;
      s.hit = true;
      if (body.y - s.room.floorAt(body.pos.x, body.pos.y) > 0.26 || body.move === 'hang') this.host.style('dodge');
      else this.host.hurt(s.dmg, dx / d, dz / d, 4.5, s.from);
    }
  }

  // ---------------------------------------------------------------- steam and smoke

  cloud(o: CloudOpts): void {
    this.clouds.push({ ...o, t: 0, acc: 0 });
  }

  private updateClouds(dt: number): void {
    const { api, body } = this.host;
    for (let i = this.clouds.length - 1; i >= 0; i -= 1) {
      const c = this.clouds[i];
      c.t += dt;
      const gone = c.follow && c.from && (!c.from.f || c.from.f.state === 'ko' || c.from.state === 'gone');
      if (c.t >= c.life || gone) {
        this.clouds.splice(i, 1);
        continue;
      }
      if (c.follow && c.from) {
        c.x = c.from.pos.x;
        c.z = c.from.pos.y;
      }
      const y = c.room.floorAt(c.x, c.z) + (c.y ?? 1);
      // thick at once, thinner at the end
      const k = Math.min(1, c.t / 0.35) * Math.min(1, (c.life - c.t) / 0.8);
      c.acc += dt * (c.rate ?? 16) * k;
      while (c.acc > 1) {
        c.acc -= 1;
        const a = api.rng() * Math.PI * 2;
        const q = Math.sqrt(api.rng()) * c.r * 0.85;
        this.motes.puff(c.x + Math.cos(a) * q, y + (api.rng() - 0.6) * 0.7, c.z + Math.sin(a) * q, {
          vx: Math.cos(a) * 0.12, vy: 0.25 + api.rng() * 0.3, vz: Math.sin(a) * 0.12, life: 0.9 + api.rng() * 0.6, size: c.r * (0.24 + api.rng() * 0.24), grow: 0.6, color: c.color ?? '#f4f1ec',
        });
      }
      if (!sameSpace(c.room, body.room)) continue;
      const d = Math.hypot(body.pos.x - c.x, body.pos.y - c.z);
      if (d > c.r) continue;
      const deep = k * Math.min(1, (c.r - d) / (c.r * 0.45));
      this.screen.fog(0.35 + 0.5 * deep, c.haze);
      if (c.dps > 0) this.host.hurt(c.dps * deep * this.dmgK * dt, 0, 0, 0, c.from ?? null);
    }
  }

  private updateShots(dt: number): void {
    const { api, body } = this.host;
    for (let i = this.shots.length - 1; i >= 0; i -= 1) {
      const s = this.shots[i];
      const o = s.o;
      s.life -= dt;
      s.vel.y -= (s.back ? 4 : (o.fall ?? 9)) * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      s.mesh.rotation.x += dt * (o.spin?.[0] ?? 11);
      s.mesh.rotation.y += dt * (o.spin?.[1] ?? 0);
      s.mesh.rotation.z += dt * (o.spin?.[2] ?? 7);
      o.fly?.(s, dt);
      let done = s.life <= 0;
      let keep = false;
      if (!done && s.pos.y < s.room.floorAt(s.pos.x, s.pos.z) + 0.05) {
        done = true;
        keep = o.onLand?.(s, null) === true;
      }
      // through open doors, against everything else
      const side = done ? null : wallCrossed(s.room, s.pos.x, s.pos.z, 0);
      if (side) {
        const way = openingAt(s.room, side, s.pos.x, s.pos.y, s.pos.z, true);
        if (way?.next && way.kind !== 'pane') s.room = way.next;
        else {
          done = true;
          keep = o.onLand?.(s, side) === true;
        }
      }
      const l = Math.hypot(s.vel.x, s.vel.z) || 1;
      if (done) {
        // it is over
      } else if (!s.back) {
        const d = Math.hypot(s.pos.x - body.pos.x, s.pos.z - body.pos.y);
        if (d < (o.r ?? 0.4) && s.pos.y > body.y && s.pos.y < body.y + body.eye + 0.15) {
          // met once: while nothing can hurt the player it flies on through them, and does not spill, stick or sing again every frame
          if (!s.met && api.mods.magnet > 0 && api.rng() < api.mods.magnet) {
            // straight down, as if it had never been thrown
            s.met = true;
            s.vel.set(0, -2, 0);
            api.fx.pop('툭', s.pos.clone(), 'small', 1);
            api.audio.bump();
            continue;
          }
          const met = s.met ? undefined : o.onHit?.(s);
          s.met = met !== false;
          if (met === true) done = true;
          else if (this.host.hurt(s.dmg, s.vel.x / l, s.vel.z / l, 2.5, s.from)) done = true;
        }
      } else {
        for (const n of api.npcs) {
          if (!n.canInteract || !sameSpace(n.room, body.room) || Math.hypot(n.pos.x - s.pos.x, n.pos.y - s.pos.z) > 0.5) continue;
          if (o.onBack?.(n, s) !== true) this.host.blow(n, { kind: 'item', dx: s.vel.x / l, dz: s.vel.z / l, dmg: 3 }, 1.15);
          done = true;
          break;
        }
      }
      if (done) {
        api.fx.puff(s.pos, 5);
        if (!keep) s.mesh.removeFromParent();
        this.shots.splice(i, 1);
      }
    }
  }
}

/** Does the segment a→b cross the box? */
export function segHits(ax: number, az: number, bx: number, bz: number, x0: number, x1: number, z0: number, z1: number): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;
  for (const [p, d, lo, hi] of [[ax, dx, x0, x1], [az, dz, z0, z1]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return false;
      continue;
    }
    let a = (lo - p) / d;
    let b = (hi - p) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

/** First doorway on the shortest way from one room to another (breadth first; there are only a few rooms). */
export function route(from: Room, to: Room): Opening | null {
  const seen = new Set<Room>([from]);
  let edge: { room: Room; first: Opening }[] = [];
  const walk = (room: Room, first: Opening | null, out: { room: Room; first: Opening }[]): Opening | null => {
    for (const o of room.openings) {
      if (!o.next || o.kind === 'pane' || o.kind === 'exit' || !o.isOpen() || seen.has(o.next)) continue;
      const f = first ?? o;
      if (sameSpace(o.next, to)) return f;
      seen.add(o.next);
      out.push({ room: o.next, first: f });
    }
    return null;
  };
  const hit = walk(from, null, edge);
  if (hit) return hit;
  for (let hop = 0; hop < 12 && edge.length > 0; hop += 1) {
    const next: { room: Room; first: Opening }[] = [];
    for (const e of edge) {
      const f = walk(e.room, e.first, next);
      if (f) return f;
    }
    edge = next;
  }
  return null;
}
