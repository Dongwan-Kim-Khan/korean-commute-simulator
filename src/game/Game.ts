import * as THREE from 'three';
import { Blobs } from '../systems/Blobs';
import { easeMood, toyMesh, worldToy } from '../entities/Toy';
import { AdaptiveQuality } from '../core/AdaptiveQuality';
import { Input } from '../core/Input';
import { Loop } from '../core/Loop';
import { createRenderer, drawn, resizeRenderer } from '../core/Renderer';
import { addressParams, TESTING } from '../core/testing';
import type { Post } from '../core/Post';
import { Npc, VILLAIN_INFO, type VillainKind } from '../entities/Npc';
import { ACCENTS, BOTTOMS, COATS, HAIRS, PADDINGS, Person, SKINS, TOPS, type Outfit, type PersonLook } from '../entities/Person';
import { Audio } from '../systems/Audio';
import { Feel } from '../systems/Feel';
import { Fx, overlayBox, type AimKind } from '../systems/Fx';
import { keepOnly } from '../world/Baked';
import { Guide } from './Guide';
import { after, Neck, wrap, type Stance } from './Neck';
import { Thumb, type Task, type Verb } from './Thumb';
import { createSeededRandom } from '../utils/random';
import { makeRoom, moveWalker, openingAt, pushOutBox, sameSpace, standTop, wallCrossed, wallNormal, type Box2, type Opening, type Room, type Seat, type Stuff, type WallSide, type WindowPane } from '../world/Rooms';
import { TrainZone } from '../zones/TrainZone';
import { AlleyZone } from '../zones/AlleyZone';
import { HillZone } from '../zones/HillZone';
import { OfficeZone } from '../zones/OfficeZone';
import { MondayZone } from '../zones/MondayZone';
import { StoreZone } from '../zones/StoreZone';
import { WORLD, type BubbleKind, type Button, type Environment, type GameApi, type SpawnOpts, type Zone } from './zone';
import { Front } from '../ui/Front';
import { HpBars } from '../ui/HpBars';
import { hide, place, tellUp } from '../ui/dom';
import { ON_GLASS } from '../ui/glass';
import { keyUi, words } from '../ui/keys';
import { rehearse } from '../ui/rehearse';
import { ATTACKS, FIND, ROW, TRICKS, TRICK_ORDER, type Attack, type Trick } from './Attacks';
import { RIGHT_HAND, ViewModel, type LegKind, type Worn } from './ViewModel';
import { aside, Campaign, DAYS, UPGRADES, newStats, thousands, won, type Aside, type DayId, type Mods, type RunStats } from './Campaign';
import { Menu } from '../ui/Menu';
import { Body, BODY_R, GRAVITY } from './Body';
import { pageKey } from './book';
import type { FoeOpts } from './foes';
import { startDanso, type DansoOpts } from './danso';
import { RANKS, Style } from './Style';
import { startStar, type StarOpts, type TrainStar } from './stars';
import { spawnVillain, type VillainId } from './villains';
import { Cine } from './Cine';
import { back, fall, glory } from './cuts';
import { forget } from './duel';
import { forceFinish, type FinishId } from './finish';
import { Fight, type ArmOpts, type Ask, type Blow, type BlowKind, type BlowResult, type Coming, type FightStyle } from './Fight';

type Phase = 'title' | 'play' | 'won' | 'lost';

/** Where a run can go on from after a fall, and what it was like when it got there. */
interface Checkpoint {
  id: string;
  stats: RunStats;
  time: number;
}

interface HeldItem {
  kind: 'npc' | 'phone' | 'backpack' | 'item';
  npc: Npc;
  mesh: THREE.Object3D | null;
}

interface FlyingItem {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  outside: boolean;
  room: Room;
}

/** Lite tier from an earlier run this session (?lite=1 forces it, ?lite=0 never); far people animate at half rate. */
function createQuality(params: URLSearchParams): AdaptiveQuality {
  let lite = params.get('lite') === '1';
  if (!lite && params.get('lite') !== '0') {
    try {
      lite = sessionStorage.getItem('toegeun.lite') === '1';
    } catch {
      /* storage blocked */
    }
  }
  return new AdaptiveQuality(lite);
}

const PLAYER_R = BODY_R;
const WALK_SPEED = 3.3;
const RUN_SPEED = 5.4; // Shift, or the stick pushed all the way
const NPC_WALK = 1.35;

// ---- game feel tuning
const HOME_WALK_MAX = 6; // s a kicked passenger gets to walk back to their seat before they just stand beside it
const AUTO_SIT = 0.7; // s standing still next to a free seat before the player sits down
const KICK_WINDUP = 0.07; // s of lean-back before the kick connects
const HITSTOP_KICK = 0.075;
const HITSTOP_KICK_BIG = 0.11; // 급정거 / 각성 kick
/** A swing that hits nothing kicks the camera at this fraction of a hit. */
const MISS_KICK = 0.3;
const EYE_HEIGHT = 1.6;
const NEAR = 0.05; // what is nearer to the camera than this is not drawn (m)
const EYE_SEATED = 1.12;
const AIM_STEPS = 48;
const AIM_DT = 0.02;
/** Swept off your feet by a car: seconds in the air, flat on the back, getting up; the eyes' height lying down. */
const KNOCK_FALL = 0.5;
const KNOCK_LIE = 0.95;
const KNOCK_RISE = 0.6;
const KNOCK_EYE = 0.36;
/** 공격 held down: from here on the bag comes up; let go before BAG_MIN and nothing comes of it, BAG_FULL has it all. */
const BAG_UP = 0.2;
const BAG_MIN = 0.34;
const BAG_FULL = 0.85;
/** How far a blow sends somebody and how high, and the word for it. */
const FAR: Record<BlowKind, number> = { front: 6.5, punch: 4.8, hook: 5.4, knee: 4.6, head: 5.8, push: 9.6, mule: 8.8, bag: 10.4, axe: 2.8, spin: 6, slide: 3.4, fly: 8.6, both: 9.6, stomp: 1.4, counter: 9.8, thrown: 5, wall: 3, item: 5.2, special: 5, vehicle: 9, slam: 1.6 };
const UP: Record<BlowKind, number> = { front: 2.6, punch: 2.4, hook: 2.7, knee: 4.8, head: 2.4, push: 2.2, mule: 2.7, bag: 3.7, axe: 1.6, spin: 3.0, slide: 4.9, fly: 2.8, both: 3.0, stomp: 0.6, counter: 3.4, thrown: 2.6, wall: 1.5, item: 2.9, special: 2.6, vehicle: 4.6, slam: 2.2 };
const WORD: Record<BlowKind, string> = { front: '퍽!', punch: '퍽!', hook: '훅!', knee: '무릎!', head: '박치기!', push: '밀어차기!', mule: '뒤차기!', bag: '가방 홈런!', axe: '내려찍기!', spin: '휙 퍽!', slide: '슬라이딩!', fly: '날아차기!', both: '양발차기!', stomp: '꾹', counter: '', thrown: '퍽!', wall: '쿵', item: '명중', special: '쿵', vehicle: '쾅', slam: '' };
/** The same while they are still on their feet. */
const TAP: Partial<Record<BlowKind, string>> = { punch: '팍', hook: '훅', knee: '윽', head: '쿵', spin: '휙' };
const ORIGIN = new THREE.Vector2();
const FOE_ROOM = 0.88; // m between the player and somebody who is after them
const NICK = 0.36; // s before a blow lands: a step aside this late is one by a hair
const NICK_GLASS = 0.5; // the same for a thumb, which cannot help being later
const CLEAN_PRESS = 0.3; // s without a press before it: only then can it be a 반격
const COMBO_GAP = 0.85; // s without a kick: the next one is the first again
const STREAK_GAP = 3; // s without a hit: the count of hits in a row starts over
const LUNGE = 1.95; // m: a fighter this near is stepped up to by the kick itself
const LEAP = 4.6; // m: and up to here a thumb throws the whole body at them
const HOP = 0.62; // s before something along the floor arrives: from here on a jump goes over it
const STRAP = 1.6; // m to a strap or a bar that a thumb reaches
const SWUNG = 150; // px of a mouse: whoever has turned the view so far knows that a finger can
const LAST = 66; // of 100 hurt: from here on the gun goes off by itself when there are too many of them
const NOWHERE_TO = new THREE.Vector2();
/** Fingers and nothing else (index.html has looked). */
const PHONE = !!(window as { __PHONE__?: boolean }).__PHONE__;
const SHOW_GAP = 150; // s between two looks from outside at people without a name
/** Blows worth such a look, when somebody is the last one to go over. */
const SHOWY: ReadonlySet<BlowKind> = new Set<BlowKind>(['both', 'fly', 'counter', 'spin', 'bag', 'push', 'mule', 'knee', 'axe', 'head', 'stomp', 'thrown', 'wall', 'vehicle']);
/** What the people on their feet do not have to go round (Loose.settle). */
const overLow = (b: Box2): boolean => b.low === true;
/** Walking into a wall this far beside an open door slides into the door. */
const DOOR_SLIP = 0.6;
const LEG = 1.0; // m from the player's middle to a solid thing the shoe still reaches

/** Seconds until the lid takes another one, by how good it is. */
const LID = [16, 11, 7];

/** Per-flight cosmetic state of a flying passenger. */
interface FlyFeel {
  sliding: boolean;
  dustT: number;
  trailT: number;
}

const PHONE_LINES = ['어 그래그래', '아니 그게 아니라니까?', '내가 언제!', '#@$%! 진짜', '야 됐고 들어봐', '으하하하 미쳤나 봐'];
const BLOCKER_LINES = ['저 곧 내려요', '다음에 내려요', '밀지 마세요', '뒤에도 자리 없어요'];
const VIOLENCE_MURMUR = ['수군수군', '저 사람 뭐야', '와 속 시원하다', '나도 하고 싶었는데', '눈 마주치지 마'];
/** Somebody who only happened to stand there. */
const OOPS = ['아이고', '저는 왜요', '누가 밀었어', '어어어', '저 그냥 서 있었는데요', '아 깜짝이야'];
/** Who is on the way home. */
const HERO: PersonLook = {
  skin: '#f0cba8', top: '#2c3546', bottom: '#262b35', hair: '#1c1a1a', hairStyle: 'twoblock', outfit: 'suit',
  height: 1.02, width: 1, tie: '#c4373a', darkCircles: true, bag: '#3a2b22', lanyard: '#2f6fd1', shoes: '#1d1b1a',
};

/** The solid thing a kick at nobody would meet. */
interface SolidHit {
  x: number;
  z: number;
  floor: number;
  stuff: Stuff;
  room: Room;
  side: WallSide | null;
  box: Box2 | null;
  /** A window at eye level. */
  pane: Opening | null;
  /** A door that is shut. */
  door: boolean;
}

/** Sitting in a seat that is not free: whose, for how long, and whether they have said so yet. */
interface Borrow {
  kind: 'taken' | 'priority';
  owner: Npc | null;
  t: number;
  asked: boolean;
}

/** Where the player is before the day's world is there. */
const NOWHERE = makeRoom('nowhere', { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }, 0, null);
/** Seconds between two tries at a world that did not come. */
const RETRY_S = [1, 3];
/** A turn for the page: taps and pictures between two long pieces of work. */
const breathe = (): Promise<void> => new Promise((ok) => window.setTimeout(ok, 0));

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, NEAR, 500);
  private readonly input: Input;
  private readonly audio = new Audio();
  private silent = false;
  private readonly fx: Fx;
  private readonly allZones: Zone[];
  /** The legs of the day being played. */
  private zones: Zone[] = [];
  /** The leg the player is in; nothing until the first world has come. */
  private zone!: Zone;
  private readonly api: GameApi;
  private clockOffset = 0;
  private readonly loop = new Loop(
    (d) => this.step(d),
    () => this.render(),
    (ms, upd, ren) => this.recordFrame(ms, upd, ren),
  );
  /** Frame-time record: every frame of the last 5 s, and the long ones (> 50 ms) with where the time went. */
  private readonly frameRing: { at: number; ms: number }[] = [];
  private readonly longFrames: { at: number; ms: number; update: number; render: number; room: string; phase: string }[] = [];
  /** False until the first day can be started: its world here, its people made, every shader linked, all of it drawn once. */
  private ready = false;
  private prewarmMs = 0;
  private prewarmCount = 0;
  private warmDrawMs = 0;
  /** When the start got how far (ms since the page was opened), for the tests. */
  private readonly marks: Record<string, number> = {};
  private mark(name: string): void {
    this.marks[name] ??= Math.round(performance.now());
  }
  /** The people were made anew: warm() is wanted the next frame the title is up. */
  private prewarmDue = false;
  private perfFrames = 0;
  private perfMsSum = 0;
  private perfLong = 0;
  private worst5 = 0;

  private readonly params = addressParams();
  /** Desktop post stack (bloom, occlusion): only with ?fx=1. */
  private post: Post | null = null;
  /** Shaders are being linked and everything drawn once: the title keeps its picture meanwhile. */
  private warming = false;
  /** The start was tapped before the day could start: it goes ahead as soon as it can. */
  private startQueued = false;
  /** The world of the day did not come: the next tap on the button asks for it again. */
  private failed = false;
  /** Adaptive resolution (fraction of the capped device pixel ratio) and the lite tier, both from measured frame times. */
  private readonly quality = createQuality(this.params);
  /** The game is in first person. ?cam=3 is a camera over the shoulder, for comparison. */
  private readonly fp = this.params.get('cam') !== '3';
  private readonly vm = new ViewModel();
  private readonly blobs = new Blobs();
  private eyeY = EYE_HEIGHT;
  private readonly lowQ = this.params.get('q') === 'low';
  private liteOn = this.quality.lite;
  private rng = createSeededRandom(1742);

  // Player
  private player!: Person;
  private readonly body = new Body();
  private readonly pPos = this.body.pos;
  private readonly pVel = this.body.vel;
  private pYaw = -Math.PI / 2;
  private pSeat: Seat | null = null;
  private get pRoom(): Room {
    return this.body.room;
  }
  private set pRoom(r: Room) {
    this.body.room = r;
  }
  private fight!: Fight;
  private readonly cine: Cine;
  /** Seconds in which the picture comes back from there to the player's own eyes, and where it comes from. */
  private backT = 0;
  private readonly backPos = new THREE.Vector3();
  private readonly backQ = new THREE.Quaternion();
  /** The leg on its way: which, how far (0..1), how long the whole swing takes. */
  private leg: LegKind = 'none';
  private legT = 0;
  private legDur = 0.34;
  private comboStep = -1;
  private comboT = 9;
  private kickCool = 0;
  /** 공격 pressed a little early: it is done the moment the last one is over. */
  private kickBuf = 0;
  private kickNow: Attack = ATTACKS.front;
  /** Seconds the button has been down since the bag began to come up; -1 = it is not. */
  private load = -1;
  /** On the way down with the heel first. */
  private axing = false;
  /** What the slide or the flying kick going on is worth (Fight.worth). */
  private sweepK = 1;
  /** The body cannot do anything yet: it ran into a guard or landed on nothing. */
  private stunT = 0;
  /** People this slide / flying kick / swing has already hit. */
  private readonly swept = new Set<Npc>();
  /** Hits in a row. */
  private streak = 0;
  private streakT = 0;
  private readonly style = new Style();
  /** What this run has been like, for the stars, the wages and the to-do list. */
  private stats: RunStats = newStats();
  private hurtT = 0;
  /** Who took how much, for the tests. */
  private readonly blows: Record<string, number> = {};
  /** The same the other way round (tests): kind/state they were in → how often, and how much it took off. */
  private readonly dealt: Record<string, number[]> = {};
  private hurtSafe = 0;
  /** Seconds since the last blow taken (핫팩 warms up again after a while). */
  private calmT = 0;
  /** The view leans away from a blow (rad, eased back to 0). */
  private camRoll = 0;
  /** Where the head is on its way there (being hit throws it to the side within two or three pictures, not within one). */
  private rollNow = 0;
  /** How far a round kick has turned the shoulders (rad). */
  private twist = 0;
  /** Lean given by whatever carries the player: how far it wants the view, and how far the view is. */
  private tiltTo = 0;
  private camTilt = 0;
  /** Extra field of view of a fast move, eased. */
  private fovMove = 0;
  private guard = 0;
  private seatK = 0;
  /**
   * The eyes go where the body goes. But where it goes further than its own speed takes it (onto a seat, to a grab rail,
   * out of the way of somebody), they take a tenth of a second for it: `eyesOff` is what they still have to make, `wasAt`
   * and `wasV` are the body's place and speed in the last picture.
   */
  private readonly eyesOff = new THREE.Vector2();
  private readonly wasAt = new THREE.Vector2();
  private readonly wasV = new THREE.Vector2();
  private wasT = 0;
  /** How far the head hangs back on a grab rail (rad), and how much of hanging and of sliding there is in it. */
  private hangP = 0;
  private hangK = 0;
  private slideK = 0;
  private lastFoe: Npc | null = null;
  // ---- the week
  private readonly camp: Campaign;
  private readonly menu: Menu;
  private day: DayId = 'mon';
  /** The day is played in overtime (야근 모드): everything hits harder and comes sooner. */
  private late = false;
  /** What the day and the bought things change. */
  private mod: Mods;
  private revives = 0;
  /** The last place a run can go on from after falling over, and what it was like up to there. */
  private check: Checkpoint | null = null;
  /** The world of the picked day is still on its way, or being put together. */
  private dayLoading = true;
  private hintT = 0;
  private bannerRun = 0;
  private held: HeldItem | null = null;
  private heldBubble: { end(): void } | null = null;
  /** Canvas size in CSS px, kept by a ResizeObserver: reading clientWidth after the HUD writes forces a layout every frame. */
  private cssW = 1;
  private cssH = 1;
  private disposed = false;
  private readonly cleanups: (() => void)[] = [];
  private titleHideTimer = 0;
  /** performance.now() when the result card appeared; Space / Enter retry only after a short moment. */
  private resultAt = 0;
  private gunPose = 0;
  /** Eyelids shut by a zone (dozing off on the bus), 0..1. */
  private dozeLid = 0;

  // NPCs
  private npcs: Npc[] = [];
  /** Knocked-out fighters to take off the stage at the end of this step. */
  private readonly leaving: Npc[] = [];
  private readonly flyingItems: FlyingItem[] = [];
  /** Thrown things that came to rest on a floor: kept so the next run can clear them away. */
  private readonly restingItems: THREE.Object3D[] = [];
  /** Counts runs, so a delayed callback from an old run never fires into the next one. */
  private runId = 0;
  private clock = 0;
  private timers: { at: number; run: number; fn: () => void; whilePlaying: boolean }[] = [];
  /** For tests: steps per frame, and a player that plays by itself. */
  private fast = 1;
  private bot: (() => void) | null = null;

  // Run state
  private phase: Phase = 'title';
  private frame = 0;
  private playTime = 0;
  private rage = 10;
  private sleepy = 0;
  private forceCount = 0;
  private strikes = 0;
  private ammo = 3;
  private awaken = 0;
  private violence = 0;
  /** Who the view is pointed at (name tag). */
  private aimTarget: Npc | null = null;
  private meleeTarget: Npc | null = null;
  private seatTarget: Seat | null = null;
  private blockerTalk = 2;
  private endTimer = 0;
  private score = 0;

  // Camera & feel
  private camYaw = -Math.PI / 2;
  private camPitch = 0.3;
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private hitstop = 0;
  private slowmo = 0;
  private time = 0;
  /** Game feel (see systems/Feel.ts): shake, FOV punch, squash-and-stretch. */
  private readonly feel = new Feel();
  private kickWind = 0;
  /** 공격 picked something up: seconds until it is thrown by itself (-1 = nothing pending). */
  private autoThrow = -1;
  private sitWait = 0;
  /** Seconds since the last 공격 (nobody is sat down while they are still watching their throw land). */
  private sinceHit = 9;
  /** Tests switch the automatic sitting off while they walk the lessons one by one. */
  private autoSitOn = true;
  /** The seat the player just got up from: not sat on again until they have walked away. */
  private noSitSeat: Seat | null = null;
  private borrow: Borrow | null = null;
  /** The priority seats, and a seat that is somebody's, have been tried once: now the player knows. */
  private priorityTried = false;
  private takenTried = false;
  /** Asleep on a bench: no getting up. */
  private pinned = false;
  /** Seconds left of turning round while sitting down. */
  private sitTurn = 0;
  /** Where that turn ends: the way the seat faces, or the person asking for it back. */
  private turnYaw = 0;
  private turnPitch = 0;
  /** Knocked over by a car: seconds since (-1 = on their feet), and seconds during which it cannot happen again. */
  private knockT = -1;
  private knockSafe = 0;
  /** A button the player is looking at, within reach (a stop bell, a lift). */
  private button: Button | null = null;
  private toeT = 0;
  private kickTarget: Npc | null = null;
  /** Additive player lean (rad, + = forward), removed again before the next sim step. */
  private leanNow = 0;
  private leanApplied = 0;
  private gunRecoil = 0;
  private readonly flyFeel = new WeakMap<Npc, FlyFeel>();
  private readonly aimPts = new Float32Array(AIM_STEPS * 3);
  private readonly aimEnd = { x0: 0, x1: 0, y0: 0, y1: 0, plane: 0, wallZ: true, ring: false };

  // Diagnostics
  private fpsAcc = 0;
  private fpsFrames = 0;
  private fps = 0;
  private pausedForScreenshot = false;
  /** Paused by the player. */
  private halted = false;
  /** The page is on its way out and the run has been settled. */
  private left = false;
  /** Waiting for the player to pick one of three. */
  private reducedMotion = false;

  // DOM
  private readonly el: Record<string, HTMLElement> = {};

  private readonly v2 = new THREE.Vector2();
  private readonly v2b = new THREE.Vector2();
  private readonly v3 = new THREE.Vector3();
  private readonly v3b = new THREE.Vector3();

  constructor(private readonly canvas: HTMLCanvasElement, private readonly front: Front) {
    this.renderer = createRenderer(canvas);
    this.watchViewport();
    for (const id of [
      'fx-layer', 'streak', 'style', 'found', 'hurt', 'clock', 'rage-fill', 'sleep-fill',
      'objective', 'force-count', 'ammo', 'target-tag', 'target-name', 'prompt',
      'screen-title', 'screen-result', 'fps', 'vignette', 'lid-top', 'lid-bottom',
      'thumbs', 'stick', 'knob', 'btn-act', 'btn-jump', 'btn-start', 'btn-card', 'btn-retry', 'btn-next', 'btn-other', 'awaken', 'screen-pause', 'btn-quit', 'btn-sound', 'ware', 'curtain', 'boss', 'boss-name', 'boss-fill', 'banner', 'hint', 'key-own', 'goals', 'pause-goals', 'cue', 'charge', 'boss-state',
    ]) {
      const node = document.getElementById(id);
      if (!node) throw new Error(`Missing #${id}`);
      this.el[id] = node;
    }
    for (const id of ['screen-title', 'screen-pause', 'screen-result', 'boss', 'banner', 'key-own']) tellUp(id.replace('screen-', ''), this.el[id]);
    this.fx = new Fx(this.el['fx-layer']);
    this.guide = new Guide(this.el['fx-layer']);
    this.hpBars = new HpBars(this.el['fx-layer']);
    this.fx.floorAt = (x, z) => (this.pRoom ? this.pRoom.floorAt(x, z) : 0);
    this.thumb = new Thumb(this.el['btn-act']);
    this.input = new Input(canvas, { stick: this.el['stick'], knob: this.el['knob'], act: this.el['btn-act'], jump: this.el['btn-jump'] }, () => this.setTouch(true), (on, byPlayer) => {
      document.getElementById('app')?.classList.toggle('locked', on);
      // ESC, or off to another window: the run waits
      if (byPlayer && this.phase === 'play') this.halt(true);
    });
    // a throw-away week for tests: nothing read from or written to the browser
    this.camp = new Campaign(!this.params.has('fresh'));
    this.mod = this.camp.mods();
    this.menu = new Menu(this.camp, {
      pick: (day) => void this.pickDay(day),
      visit: (where) => void this.visit(where),
      sound: (name) => this.menuSound(name),
      late: (on) => {
        if (this.phase !== 'title' || this.dayLoading) return;
        this.late = on;
        this.applyMods();
        this.resetRun();
      },
      scene: () => this.snapshot(),
    });
    this.el['btn-start'].onclick = null; // (index.html took the presses until now)
    this.listen(this.el['btn-start'], 'click', () => {
      if (this.failed) this.tryAgain();
      else this.startRun();
    });
    this.listen(this.el['btn-card'], 'click', () => {
      this.menuSound('tap');
      this.front.off();
      this.setTitleCopy();
    });
    this.listen(this.el['btn-retry'], 'click', () => {
      this.payOff();
      this.check = null;
      this.startRun();
    });
    this.listen(this.el['btn-next'], 'click', () => this.goNext());
    this.listen(this.el['btn-other'], 'click', () => this.backToTitle());
    // a phone has no ESC: there the clock stops the game
    this.listen(this.el['clock'], 'click', () => {
      if (this.touch && this.phase === 'play') this.halt(true);
    });
    // a laptop with a screen that can be touched: back to the keys with the first of them
    this.listen(window, 'keydown', () => {
      if (!PHONE) this.setTouch(false);
    });
    // leaving the page stops the game
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden && this.phase === 'play') this.halt(true);
    });
    // closed or loaded again in the middle of a run: how far it got and what it earned stay
    this.listen(window, 'pagehide', () => this.leave());
    this.listen(window, 'pageshow', (e) => {
      if (this.left && (e as PageTransitionEvent).persisted) window.location.reload();
    });
    // a phone short of memory takes the graphics away for a while; three.js puts all of it back, piece by piece
    this.listen(this.canvas, 'webglcontextlost', () => {
      if (this.phase === 'play') this.halt(true);
    });
    this.listen(this.canvas, 'webglcontextrestored', () => {
      if (this.phase === 'title') this.prewarmDue = true;
      else void this.prewarm();
    });
    // a click anywhere on the pause card goes on
    this.listen(this.el['screen-pause'], 'click', () => this.goOn());
    this.listen(this.el['btn-quit'], 'click', (e) => {
      e.stopPropagation(); // not 'go on' as well
      this.backToTitle();
    });
    this.silence(safeStorage(SILENT) === '1');
    this.listen(this.el['btn-sound'], 'click', (e) => {
      // the card behind it would take the same tap for 'go on'
      e.stopPropagation();
      this.silence(!this.silent);
      try {
        window.localStorage.setItem(SILENT, this.silent ? '1' : '0');
      } catch {
        /* private mode */
      }
    });
    this.feel.firstPerson = this.fp;

    this.api = this.makeApi();
    this.fight = new Fight({
      api: this.api,
      body: this.body,
      camYaw: () => this.camYaw,
      hurt: (dmg, dx, dz, push, from) => this.hurtPlayer(dmg, dx, dz, push, from),
      blow: (n, b, power) => this.strike(n, b, power),
      style: (what) => {
        if (what === 'return') this.stats.returns += 1;
        else if (what === 'caught') this.stats.caught += 1;
      },
    });
    this.cine = new Cine({
      api: this.api,
      presses: () => {
        // (one button is whatever is asked for)
        const tap = this.input.consume('tap');
        return { hit: this.input.consume('hit') || tap, jump: this.input.consume('jump') || tap, dash: this.input.consume('dash') };
      },
      eye: () => {
        const p = this.camera.position.clone();
        return { p, l: this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(p), fov: this.camera.fov };
      },
      put: (x, z, yaw, up) => {
        this.pPos.set(x, z);
        this.pVel.set(0, 0);
        this.body.y = this.pRoom.floorAt(x, z) + up;
        this.pYaw = yaw;
        this.camYaw = yaw;
      },
      onAir: (on) => this.onAir(on),
    });
    this.body.onJump = () => this.audio.jump();
    this.body.onLand = (v) => {
      if (this.axing) this.axeLands();
      else if (this.flew && this.swept.size === 0) this.stunT = Math.max(this.stunT, 0.3); // a flying kick at nothing: back on the feet first
      this.flew = false;
      if (v < 2) return;
      this.audio.land(Math.min(1.3, v / 6));
      if (v > 5) this.fx.landDust(this.v3.set(this.pPos.x, this.body.y + 0.05, this.pPos.y), 7, 1.8);
      if (v > 8) this.feel.addTrauma(0.2);
    };
    this.body.onHang = (on) => this.audio.strap(on);
    this.body.place(NOWHERE, 0, 0);
    this.allZones = [new AlleyZone(), new MondayZone(), new HillZone(), new TrainZone(), new OfficeZone(), new StoreZone()];
    this.camp.built = (d) => this.allZones.some((z) => DAYS[d].zones.includes(z.id));
    this.scene.fog = new THREE.Fog('#4c3650', 60, 270);
    this.scene.add(this.fx.group, this.blobs.mesh);
    if (this.params.get('fx') === '1' && !this.lowQ) {
      void import('../core/Post').then((m) => {
        this.post = new m.Post(this.renderer, this.scene, this.camera, true);
      });
    }
    for (const z of this.allZones) z.build(this.api);
    this.menu.card();
    this.applyMods();
    // the dev server shows the numbers (the tuning reads them back); a built page only with ?fps; ?fps=0 always hides them
    const fpsParam = this.params.get('fps');
    this.el['fps'].hidden = fpsParam === '0' || !(import.meta.env.DEV || fpsParam !== null);
    resizeRenderer(this.renderer, this.camera, this.cssW, this.cssH, this.pixelRatioCap());
    if (PHONE || this.params.has('touch')) this.setTouch(true);
    this.installTestHooks();
    this.publishDiagnostics();
  }

  /** The title card is plain HTML and up by now: the week goes on where it was left, and that day is put together behind the card. */
  start(): void {
    this.mark('code');
    const day = this.params.get('day') as DayId | null;
    void this.pickDay(day && DAYS[day] ? day : this.camp.next());
    if (window.__PRESSED__) this.startRun(); // somebody was faster than the code
    // while the world is on its way: the hands and the effects can be linked
    void breathe()
      .then(() => this.prewarm())
      .then(() => this.mark('common shaders'));
  }

  /** The first picture of the world, and from here on the button starts the day at once. */
  private open(): void {
    this.loop.start();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.disposed) return;
        this.ready = true;
        this.mark('ready');
        this.setTitleCopy();
        const app = document.getElementById('app')!;
        app.classList.add('open');
        // the title is looked at for a moment: time to draw the words and signs of the whole day once
        rehearse(app);
        // the store is small: here before anybody goes there
        window.setTimeout(() => {
          const store = this.allZones.find((z) => z.id === 'store');
          if (store && this.phase === 'title' && !this.disposed) void this.fetchZone(store).catch(() => undefined);
        }, 2500);
      }),
    );
  }

  dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.titleHideTimer);
    for (const c of this.cleanups) c();
    this.loop.stop();
    this.input.dispose();
    this.audio.dispose();
    this.fx.clearOverlays();
    this.renderer.dispose();
    window.__THREE_GAME_DIAGNOSTICS__ = undefined;
    window.__THREE_GAME_TEST_HOOKS__ = undefined;
  }

  /** The canvas size is read once per change, not once per frame. */
  private watchViewport(): void {
    const measure = (): void => {
      this.cssW = this.canvas.clientWidth;
      this.cssH = this.canvas.clientHeight;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(this.canvas);
    // iOS toolbars move the visual viewport without a window resize
    const vv = window.visualViewport;
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    vv?.addEventListener('resize', measure);
    // the first frames after a tab return are slow whatever the device is
    const onVisible = (): void => {
      if (!document.hidden) this.quality.hold();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.cleanups.push(() => {
      document.removeEventListener('visibilitychange', onVisible);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      vv?.removeEventListener('resize', measure);
    });
  }

  private listen(target: EventTarget, type: string, fn: (e: Event) => void): void {
    target.addEventListener(type, fn);
    this.cleanups.push(() => target.removeEventListener(type, fn));
  }

  // ---------------------------------------------------------------- setup

  private randomLook(kind: VillainKind | 'stand' | 'seat'): PersonLook {
    const r = this.rng;
    const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    // Winter commute: most people in long padding; blockers are almost all padding.
    const roll = r();
    const outfit: Outfit =
      kind === 'blocker' ? (roll < 0.75 ? 'padding' : 'coat')
      : roll < 0.45 ? 'padding' : roll < 0.62 ? 'coat' : roll < 0.8 ? 'suit' : roll < 0.92 ? 'hoodie' : 'casual';
    const top = outfit === 'padding' ? pick(PADDINGS) : outfit === 'coat' ? pick(COATS) : pick(TOPS);
    const hairStyle = pick(['short', 'twoblock', 'twoblock', 'bob', 'ponytail', 'bun', 'perm', 'long', 'beanie', 'cap', 'bald'] as const);
    const look: PersonLook = {
      skin: pick(SKINS),
      top,
      bottom: pick(BOTTOMS),
      hair: hairStyle === 'perm' && r() < 0.5 ? '#8d8a86' : pick(HAIRS),
      hairStyle,
      outfit,
      height: 0.92 + r() * 0.16,
      width: 0.95 + r() * 0.18 + (outfit === 'padding' ? 0.06 : 0),
      hat: pick(ACCENTS),
      scarf: r() < 0.3 ? pick(ACCENTS) : undefined,
      mask: r() < 0.32,
      glasses: r() < 0.22,
      earphones: r() < 0.3,
      gloves: r() < 0.35 ? pick(['#2a2a2e', '#5a4636', '#8a1f2a']) : undefined,
      shoes: pick(['#22242a', '#22242a', '#e9e6df', '#4a3a2e']),
    };
    if (kind === 'phone') {
      look.phone = true;
      look.mask = false; // the mouth has to flap
      look.earphones = false;
    }
    if (kind === 'backpack') look.backpack = pick(['#2b2f36', '#3f5f4a', '#6a3a3a', '#26446a']);
    if (kind === 'seat' && r() < 0.6) look.phone = true;
    return look;
  }

  private spawnNpc(kind: VillainKind, look: PersonLook, x: number, z: number, yaw: number, room: Room, owner: Zone | null = null, parent?: THREE.Object3D): Npc {
    const n = new Npc(look, kind);
    n.room = room;
    n.zone = owner;
    n.pos.set(x, z);
    n.home.set(x, z);
    n.yaw = yaw;
    n.turnTarget = yaw;
    n.talkTimer = 0.5 + this.rng() * 2;
    n.turnTimer = 2 + this.rng() * 2;
    n.bubbleCooldown = 2 + this.rng() * 4;
    (parent ?? this.scene).add(n.person.root);
    this.npcs.push(n);
    n.sync();
    return n;
  }

  /** Take a just-built person out of the run (not in npcs, not drawn) until the zone releases it. */
  private holdNpc(n: Npc): void {
    n.person.root.visible = false;
    const i = this.npcs.indexOf(n);
    if (i >= 0) this.npcs.splice(i, 1);
  }

  private releaseNpc(n: Npc): void {
    this.npcs.push(n);
    n.sync();
  }

  /** Give a kicked passenger's seat back to the room: they are not coming back to it. */
  private releaseHome(n: Npc): void {
    if (!n.homeSeat) return;
    n.homeSeat.reserved = false;
    n.homeSeat = null;
  }

  private removeNpc(n: Npc): void {
    this.releaseHome(n);
    n.person.root.removeFromParent();
    n.person.dispose();
    if (n.seat && n.seat.occupant === 'npc') n.seat.occupant = null;
    n.seat = null;
    n.state = 'gone';
    const i = this.npcs.indexOf(n);
    if (i >= 0) this.npcs.splice(i, 1);
    if (this.aimTarget === n) this.aimTarget = null;
    if (this.meleeTarget === n) this.meleeTarget = null;
    if (this.kickTarget === n) this.kickTarget = null;
  }

  private seatNpc(n: Npc, seat: Seat): void {
    n.seat = seat;
    seat.occupant = 'npc';
    n.state = 'seated';
    n.person.sitting = true;
    n.pos.set(seat.pos.x, seat.pos.z);
    n.yaw = seat.yaw;
    n.sync();
  }

  private getUp(n: Npc): void {
    const s = n.seat;
    if (s) {
      s.occupant = null;
      n.seat = null;
      n.pos.set(s.aisle.x, s.aisle.y);
    }
    n.state = 'stand';
    n.person.sitting = false;
    n.sync();
    this.feel.punch(n.person.root, 0.86, 1.22, 0.86, { hold: 0.03, dur: 0.4, freq: 4, decay: 9 });
  }

  private worn = '';
  /** Bought on the way and put on: the hands one looks at, and whoever the camera sees from outside. */
  private wear(w: Worn | null): void {
    this.vm.wear(w);
    const now = `${!!w?.gloves}${!!w?.iron}`;
    if (now === this.worn) return;
    this.worn = now;
    const old = this.player;
    const p = new Person({ ...HERO, ...(w?.gloves ? { gloves: '#fbfaf2' } : null), ...(w?.iron ? { shoes: '#8b97ac' } : null) });
    p.root.position.copy(old.root.position);
    p.root.rotation.copy(old.root.rotation);
    p.setVisible(!this.fp);
    old.root.removeFromParent();
    old.dispose();
    this.player = p;
    this.scene.add(p.root);
    if (this.awaken > 0) p.tieOnHead(true);
  }

  private resetRun(): void {
    this.halt(false);
    this.cine.stop();
    this.cine.hideCard();
    this.cutDue = null;
    this.backT = 0;
    this.applyMods();
    this.audio.beginRun();
    this.runId += 1;
    for (const n of this.npcs) {
      n.person.root.removeFromParent();
      n.person.dispose();
    }
    this.npcs = [];
    for (const f of this.flyingItems) f.mesh.removeFromParent();
    this.flyingItems.length = 0;
    for (const m of this.restingItems) m.removeFromParent();
    this.restingItems.length = 0;
    // a snatched phone / backpack still in the hand is a scene child of its own
    this.held?.mesh?.removeFromParent();
    this.fx.clearOverlays();
    this.feel.reset();
    this.heldBubble = null;
    this.player?.root.removeFromParent();
    this.player?.dispose();
    this.rng = createSeededRandom(1742);

    // Player — 김 대리 (loosened tie, dark circles). In first person only the hands show.
    this.player = new Person(HERO);
    this.worn = 'falsefalse';
    this.vm.wear(null);
    this.player.setVisible(!this.fp);
    this.scene.add(this.player.root);
    this.autoThrow = -1;
    this.sitWait = 0;
    this.noSitSeat = null;
    this.borrow = null;
    this.priorityTried = false;
    this.takenTried = false;
    this.pinned = false;
    this.sitTurn = 0;
    this.knockT = -1;
    this.knockSafe = 0;
    this.button = null;
    this.toeT = 0;
    this.body.place(NOWHERE, 0, 0);
    this.fight.reset();
    this.leg = 'none';
    this.legT = 0;
    this.comboStep = -1;
    this.comboT = 9;
    this.load = -1;
    this.axing = false;
    this.flew = false;
    this.stunT = 0;
    this.kickCool = 0;
    this.kickBuf = 0;
    this.swept.clear();
    this.streak = 0;
    this.streakT = 0;
    this.style.reset();
    // Monday is for finding out what the button does
    this.fight.guardAfter = this.day === 'mon' ? 99 : this.day === 'tue' ? 4 : 3;
    this.stats = newStats();
    this.calmT = 0;
    this.revives = 0;
    this.hurtT = 0;
    this.hurtSafe = 0;
    this.camRoll = 0;
    this.rollNow = 0;
    this.camTilt = 0;
    this.tiltTo = 0;
    this.fovMove = 0;
    this.seatK = 0;
    this.lastFoe = null;
    this.pYaw = -Math.PI / 2;
    this.pSeat = null;
    this.held = null;
    // nothing of the last run's hands, kick or slow-mo carries over
    this.kickWind = 0;
    this.kickTarget = null;
    this.aimTarget = null;
    this.meleeTarget = null;
    this.seatTarget = null;
    this.sinceHit = 9;
    this.overT = 0;
    this.lesson.n = 0;
    this.lesson.who = null;
    this.lesson.t = 0;
    this.hitstop = 0;
    this.slowmo = 0;
    this.gunPose = 0;
    this.gunRecoil = 0;
    this.leanNow = 0;
    this.leanApplied = 0;
    this.vm.reset();
    this.camYaw = -Math.PI / 2;
    this.camPitch = this.fp ? 0.1 : 0.3;

    this.phase = 'title';
    this.playTime = 0;
    this.rage = 10;
    this.sleepy = 0;
    this.forceCount = 0;
    this.strikes = 0;
    this.ammo = this.mod.ammo;
    this.lidT = 0;
    this.paced = 0;
    this.awaken = 0;
    this.redK = 0;
    this.surge = 0;
    this.cutDue = null;
    this.cutAt = -99;
    this.shownAt = Math.max(this.shownAt, this.time - SHOW_GAP + 45); // (getting up again does not wind the clock back)
    this.beat = 0;
    this.beatT = 0;
    this.audio.setTight(0);
    this.cine.edge = this.late ? 0.4 : 0;
    this.violence = 0;
    this.endTimer = 0;
    this.score = 0;
    this.dozeLid = 0;
    this.setTitleCopy();
    this.clockOffset = 0;
    this.showBoss('', null);
    this.el['hint'].hidden = true;
    this.el['banner'].hidden = true;

    document.getElementById('app')?.classList.toggle('shopping', this.day === 'store');
    document.getElementById('app')?.classList.toggle('drilling', this.day === 'drill');
    // Zones: everyone respawns, then the run starts in the day's first leg, or where it can go on from
    const day = DAYS[this.day];
    this.zones = this.allZones.filter((z) => day.zones.includes(z.id));
    for (const z of this.allZones) if (!this.zones.includes(z)) z.hide?.(this.api);
    const at = this.params.get('from'); // tests: start at a checkpoint
    const resume = this.check ?? (at ? { id: at, stats: newStats(), time: 0 } : null);
    const from = resume?.id ?? null;
    this.fight.mercy = this.late || this.day === 'inf' || this.falls.at !== (from ?? 'start') ? 0 : Math.min(5, this.falls.n);
    for (const z of this.zones) z.reset(this.api, from);
    this.zone = this.zones.find((z) => z.id === day.start) ?? this.zones[0];
    this.audio.setBus(0, 0);
    const st = this.zone.testStart(this.api);
    this.placePlayer(st.room, st.x, st.z, st.yaw);
    this.zone.enter(this.api);
    if (resume) {
      // the same run goes on: what was done before the fall still counts
      this.stats = { ...resume.stats, retries: resume.stats.retries + 1 };
      this.playTime = resume.time;
      this.forceCount = this.stats.taught;
      this.strikes = this.stats.strikes;
      this.check = { ...resume, stats: { ...this.stats } };
    }
    this.updateHud();
  }

  private setTitleCopy(): void {
    const b = this.el['btn-start'];
    // on the first picture whoever has been here before goes on with their week; on the time card it is picked
    const on = this.front.up && document.documentElement.classList.contains('back') && !this.failed && !this.startQueued;
    const { id, day, place } = DAYS[this.menu.day];
    setText(b.querySelector('b')!, this.failed ? '다시 받기' : this.startQueued ? '불러오는 중' : on ? '이어하기' : '게임 시작');
    setText(b.querySelector('small')!, !on ? '' : id === 'inf' ? place : `${day}요일`);
    b.classList.toggle('wait', this.startQueued);
  }

  private menuSound(name: 'tap' | 'no' | 'ping' | 'send' | 'stamp' | 'coin'): void {
    const a = this.audio;
    a.unlock();
    if (name === 'tap') a.tick();
    else if (name === 'coin') a.coin();
    else if (name === 'no') a.bump();
    else if (name === 'ping') a.ping();
    else if (name === 'send') a.tick();
    else a.stamp();
  }

  /** What has been bought counts from here on. */
  private applyMods(): void {
    this.mod = this.camp.mods();
    if (this.late) this.mod.hurt *= 1.35;
    this.fight.late = this.late;
    this.el['clock'].classList.toggle('late', this.late);
    this.body.jumpBoost = this.mod.jump;
  }

  /** What a leg needs from the net, asked for once however often its day is picked. */
  private readonly coming = new Map<Zone, Promise<void>>();
  private fetchZone(z: Zone): Promise<void> {
    let p = this.coming.get(z);
    if (!p) {
      p = z.load?.(this.api) ?? Promise.resolve();
      p.catch(() => this.coming.delete(z));
      this.coming.set(z, p);
    }
    return p;
  }

  /** Counts picked days: whatever was under way for the one before stops there. */
  private picks = 0;
  /** A day on the time card: its world is fetched and put together, then the title shows it. */
  private async pickDay(day: DayId, check: Checkpoint | null = null): Promise<void> {
    if (this.phase !== 'title') return;
    const legs = this.allZones.filter((z) => DAYS[day].zones.includes(z.id));
    if (legs.length === 0) return;
    const no = (this.picks += 1);
    const stale = (): boolean => no !== this.picks || this.disposed || this.phase !== 'title';
    if (!aside(day)) this.menu.setDay(day);
    this.failed = false;
    this.dayLoading = true;
    this.setTitleCopy();
    for (let i = 0; ; i += 1) {
      try {
        await Promise.all(legs.map((z) => this.fetchZone(z)));
        break;
      } catch (e) {
        console.warn('the world did not come', e);
        if (!stale() && i < RETRY_S.length) await new Promise((ok) => window.setTimeout(ok, RETRY_S[i] * 1000));
        if (stale()) return;
        if (i < RETRY_S.length) continue;
        this.noWorld();
        return;
      }
    }
    if (stale()) return;
    this.mark('world');
    if (!aside(day) && day !== this.falls.day) {
      this.falls.n = 0;
      this.falls.day = day;
    }
    this.day = day;
    this.late = !aside(day) && (this.menu.late || this.params.has('late')); // ?late: for the tests
    this.check = check;
    this.applyMods();
    await breathe();
    if (stale()) return;
    this.resetRun();
    keepOnly(legs.map((z) => z.id));
    this.mark('people');
    await breathe();
    if (stale()) return;
    await this.warm();
    if (stale()) return;
    this.dayLoading = false;
    this.setTitleCopy();
    if (!this.ready) this.open();
  }

  /** No connection: the button says so, and a tap on it asks again. */
  private noWorld(): void {
    this.failed = true;
    this.startQueued = false;
    window.clearTimeout(this.titleHideTimer);
    this.menu.hangUp();
    this.el['btn-start'].classList.remove('tapped');
    this.el['screen-title'].hidden = false;
    this.front.again();
    this.setTitleCopy();
  }

  private tryAgain(): void {
    this.audio.unlock();
    const day = this.menu.day;
    void this.pickDay(day);
    this.startQueued = true;
    this.setTitleCopy();
  }

  /** The main button of the receipt: the next day, or on from the last checkpoint. */
  private goNext(): void {
    if (this.phase !== 'won' && this.phase !== 'lost') return;
    const b = this.el['btn-next'];
    if (b.hidden) {
      this.check = null;
      this.startRun();
    } else if (b.dataset.do === 'resume') this.startRun();
    else {
      const day = b.dataset.do as DayId;
      this.backToTitle();
      void this.pickDay(day);
    }
  }

  /** Out shopping: the day to go on with afterwards, and where in it (a fall that can go on from a checkpoint). */
  private trip: { day: DayId; check: Checkpoint | null; home: boolean } | null = null;

  /** Black over everything while one place makes way for another. */
  private async curtain(on: boolean): Promise<void> {
    this.el['curtain'].classList.toggle('on', on);
    if (on) await new Promise((ok) => window.setTimeout(ok, 260));
  }

  /** From the time card or from the receipt to the convenience store or the practice car. */
  private async visit(where: Aside = 'store'): Promise<void> {
    if (this.trip || this.disposed || this.menu.busy) return;
    const over = this.phase === 'won' || this.phase === 'lost';
    if (!over && this.phase !== 'title') return;
    const next = this.el['btn-next'].dataset.do as DayId | 'resume' | undefined;
    const trip = {
      day: !over ? this.menu.day : this.phase === 'won' && next && next !== 'resume' ? next : this.day,
      check: this.phase === 'lost' && this.day !== 'inf' ? this.check : null,
      home: false,
    };
    this.trip = trip;
    this.audio.unlock();
    if (this.params.get('lock') !== '0') this.input.captureMouse(true); // now, while it is still their click
    await this.curtain(true);
    window.clearTimeout(this.titleHideTimer);
    this.el['btn-start'].classList.remove('tapped');
    this.startQueued = false;
    this.menu.clearToasts();
    this.phase = 'title';
    this.el['screen-result'].hidden = true;
    await this.pickDay(where);
    if (this.failed || this.day !== where) {
      // no way there: back to the card
      this.trip = null;
      this.input.captureMouse(false);
      this.menu.toast(DAYS[where].place, '문이 안 열립니다');
      void this.curtain(false);
      void this.pickDay(trip.day);
      return;
    }
    this.begin();
    void this.curtain(false);
  }

  /** Out of there: to the time card, or straight on from the checkpoint. */
  private async goHome(): Promise<void> {
    const trip = this.trip ?? { day: this.menu.day, check: null, home: false };
    if (trip.home) return;
    trip.home = true;
    this.trip = trip;
    this.input.captureMouse(trip.check !== null && this.params.get('lock') !== '0');
    await this.curtain(true);
    this.halt(false);
    this.phase = 'title';
    this.input.consume('start');
    this.menu.clearToasts();
    this.el['screen-title'].hidden = trip.check !== null;
    await this.pickDay(trip.day, trip.check);
    this.trip = null;
    if (trip.check && !this.failed && this.phase === 'title') this.begin();
    else this.menu.card();
    void this.curtain(false);
  }

  private reviveNow(): void {
    this.revives += 1;
    this.sleepy = 50;
    this.knockSafe = 1.5;
    this.hurtSafe = 1.5;
    if (this.mayCut(-1) && back(this.api, () => this.upAgain())) return;
    this.slowmo = 0.7;
    this.upAgain();
  }
  private upAgain(): void {
    this.fx.flash(0.5, 260, '#d8ffe4');
    this.fx.pop('청심환', this.headPos(null), 'good', 1.5);
    this.audio.coin(5);
    for (const n of [...this.npcs]) {
      if (!n.f || n.f.state === 'ko' || !n.canInteract || !sameSpace(n.room, this.pRoom)) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 3) this.strike(n, { kind: 'special', dx: dx / d, dz: dz / d, dmg: 1 }, 1);
    }
  }

  // ---------------------------------------------------------------- words on the screen

  private showBanner(title: string, sub: string): void {
    const b = this.el['banner'];
    b.children[0].textContent = title;
    b.children[1].textContent = sub;
    b.hidden = true;
    void b.offsetWidth; // the animation starts over
    b.hidden = false;
    this.bannerRun += 1;
    const run = this.bannerRun;
    this.later(2400, () => {
      if (run === this.bannerRun) b.hidden = true;
    }, false);
  }

  /** A lesson, at the moment it is needed: once per save unless `again`. {jump} {hit} {run} {gun} turn into keys or buttons. */
  private showHint(key: string, text: string, opts: { dur?: number; again?: boolean } = {}): void {
    if (this.touch && key in ON_GLASS) {
      const own = ON_GLASS[key];
      if (own === null) return;
      text = own;
    }
    if (!opts.again && !this.camp.once('hints', key)) return;
    const h = this.el['hint'];
    // said again while it still stands there: the keys go on with what they are showing
    if (h.hidden || this.hintSaid !== text) words(h, text);
    this.hintSaid = text;
    h.hidden = false;
    this.hintT = opts.dur ?? 4;
  }

  private hintSaid = '';

  private showBoss(name: string, left: number | null): void {
    this.el['boss'].hidden = left === null;
    if (left === null) {
      this.el['boss'].classList.remove('fury');
      return;
    }
    setText(this.el['boss-name'], name);
    this.el['boss-fill'].style.width = `${Math.max(0, left) * 100}%`;
  }

  private keyRow: readonly (readonly [string, string])[] | null = null;
  /** What the keys do now, if it is not the usual. */
  private showKeys(row: readonly (readonly [string, string])[] | null): void {
    if (row === this.keyRow) return;
    this.keyRow = row;
    const e = this.el['key-own'];
    e.hidden = row === null;
    e.replaceChildren();
    for (const [key, word] of row ?? []) {
      const k = document.createElement('kbd');
      k.textContent = key;
      e.append(k, word);
    }
  }

  private readonly guide: Guide;
  private readonly hpBars: HpBars;
  /** The arrow for somebody who does not know where to go, or where the last one is. */
  private showWay(dt: number): void {
    const { guide, body } = this;
    if (this.phase !== 'play' || this.pSeat || body.move === 'ride' || this.knockT >= 0) {
      guide.reset();
      this.wayTo = null;
      this.eyeOn = null;
      return;
    }
    const { way } = guide;
    let near = Infinity;
    let who: Npc | null = null;
    for (const n of this.npcs) {
      if (!n.f?.awake || n.f.state === 'ko' || n.state === 'gone' || n.state === 'flying' || !sameSpace(n.room, this.pRoom)) continue;
      const d = n.pos.distanceTo(this.pPos);
      if (d >= near) continue;
      near = d;
      who = n;
    }
    way.near = 1.7;
    way.id = 0;
    way.left = -1;
    way.keep = 6;
    way.look = undefined;
    let patience = this.zone.guide?.(this.api, way) ?? 0;
    const off = patience > 0 ? Math.hypot(way.at.x - this.pPos.x, way.at.z - this.pPos.y) : Infinity;
    // something to press there: for a while thumbs get it into the picture by themselves, and then it is their own business
    this.eyeOn = null;
    if (way.look === undefined || off > 4) this.eyeT = 0;
    else if (off < 2.6 && !this.button) {
      this.eyeT += dt;
      if (this.eyeT < 5) this.eyeOn = this.eyeAt.set(way.at.x, way.look, way.at.z);
    }
    this.wayTo = off > 0.9 && off < Infinity && this.eyeT < 5 ? this.wayAt.set(way.at.x, way.at.z) : null;
    if (patience <= 0 && who && near > 5) {
      way.at.copy(this.headPos(who));
      way.at.y += 0.45;
      way.near = 4;
      way.id = -1;
      patience = 6;
    }
    guide.update(dt, patience, near < 5, this.pPos.x, this.pPos.y, this.camera, this.cssW, this.cssH);
  }

  /** The two stars that are not simply getting home, with how far along they are. */
  private updateGoals(): void {
    this.showKeys(this.zone.keys?.(this.api) ?? null);
    if (this.hintT > 0) {
      this.hintT -= 1 / 60;
      if (this.hintT <= 0) this.el['hint'].hidden = true;
    }
    this.stats.time = this.playTime;
    const lines = DAYS[this.day].missions
      .slice(this.day === 'inf' ? 0 : 1)
      .map((m) => {
        const now = m.now?.(this.stats);
        const ok = this.day !== 'inf' && m.now && m.done(this.stats) && now?.includes('/');
        return `${ok ? '★' : now === '실패' || (now === '0:00') ? '×' : '☆'} ${m.text}${now && now !== '실패' ? `  ${now}` : ''}`;
      });
    setText(this.el['goals'], lines.join('\n'));
    if (this.halted) setText(this.el['pause-goals'], lines.join('\n'));
  }

  private placePlayer(room: Room, x: number, z: number, yaw: number): void {
    // a step or two away in the middle of it all (onto a chair, into the lift): the view glides there, it does not jump
    const { position, quaternion } = this.camera;
    const near = this.fp && this.phase === 'play' && !this.cine.on && Math.hypot(x - position.x, z - position.z) < 2.6;
    if (near) {
      this.backPos.copy(position);
      this.backQ.copy(quaternion);
    }
    this.body.place(room, x, z);
    this.pYaw = yaw;
    this.camYaw = yaw;
    this.pSeat = null;
    this.player.sitting = false;
    this.syncPlayer();
    this.snapCamera();
    if (near) this.backT = 0.3;
  }

  private setEnvironment(env: Partial<Environment>): void {
    const fog = this.scene.fog as THREE.Fog;
    if (env.fog) fog.color.set(env.fog);
    if (env.fogNear !== undefined) fog.near = env.fogNear;
    if (env.fogFar !== undefined) fog.far = env.fogFar;
  }

  /** Result card -> title card, to pick the other commuter. */
  /** Given up half way: what has been earned until then is paid all the same. */
  private payOff(): void {
    const half = this.phase === 'lost' ? this.check !== null && this.day !== 'inf' : this.phase === 'play' && this.halted;
    if (!half) return;
    const s = { ...this.stats, time: this.playTime, taught: this.forceCount, strikes: this.strikes };
    const pay = this.camp.settle(this.day, this.day === 'inf', s, this.late);
    if (pay.sum > 0) this.menu.toast('받은 돈', won(pay.sum));
    for (const a of pay.unlocked) this.menu.achieved(a);
  }

  /** The page goes away: the same as giving up, only that nobody is there to see the money. */
  private leave(): void {
    if (this.left || aside(this.day)) return;
    this.left = true;
    if (this.phase === 'play') this.halted = true;
    this.payOff();
  }

  private backToTitle(): void {
    if (this.phase !== 'won' && this.phase !== 'lost' && !this.halted) return;
    if (aside(this.day)) {
      void this.goHome();
      return;
    }
    this.input.captureMouse(false);
    this.menu.clearToasts();
    this.payOff();
    // the title-hide timer of the run that just ended must not hide the card again
    window.clearTimeout(this.titleHideTimer);
    this.el['btn-start'].classList.remove('tapped');
    this.check = null;
    this.applyMods();
    this.resetRun();
    this.menu.card();
    // Enter on this button is also the 'start' key: that press must not start the run from the title it just opened
    this.input.consume('start');
    this.startQueued = false;
    this.el['screen-result'].hidden = true;
    this.el['screen-title'].hidden = false;
    this.prewarmDue = true;
    this.snapCamera();
  }

  private silence(on: boolean): void {
    this.silent = on;
    this.audio.silence(on);
    setText(this.el['btn-sound'], on ? '소리 켜기' : '소리 끄기');
  }

  /** Pause: everything waits behind a card, also the sound and whatever was about to be said. */
  private halt(on: boolean): void {
    if (this.halted === on) return;
    this.halted = on;
    this.el['screen-pause'].hidden = !on;
    setText(this.el['btn-quit'], aside(this.day) ? '나가기' : '기록 카드로');
    if (on) this.updateGoals();
    this.audio.hold(on);
    // a key still held from before must not count as a press of 'go on'
    if (on) this.input.reset();
    else this.quality.hold();
  }

  /** On with the run, the mouse captured again (a browser may refuse that right after ESC: then the next press asks). */
  private goOn(): void {
    if (!this.halted) return;
    this.halt(false);
    this.input.captureMouse(true);
  }

  /** Nothing is missing any more: the day is here and everything of it has been drawn once. */
  private canStart(): boolean {
    return this.ready && !this.dayLoading && !this.warming && !this.prewarmDue;
  }

  private startRun(): void {
    if (this.disposed) return;
    this.audio.unlock();
    if (this.phase === 'won' || this.phase === 'lost') {
      this.resetRun();
      this.begin();
      return;
    }
    const b = this.el['btn-start'];
    if (this.phase !== 'title' || this.menu.busy || b.classList.contains('tapped')) return;
    // the phone buzzes the first time a day is played, and can be read while the rest of the day is still coming
    const day = this.menu.day;
    const chats = DAYS[day].intro;
    const tell = chats.length > 0 && !this.params.has('nostory') && this.camp.once('read', `${day}-worker-in`);
    if (!tell && !this.canStart()) {
      this.startQueued = true;
      this.setTitleCopy();
      return;
    }
    b.classList.add('tapped');
    const go = (): void => {
      this.el['screen-title'].hidden = true;
      b.classList.remove('tapped');
      this.setTitleCopy();
      if (tell) this.menu.story(chats, '출발', () => this.begin(), () => this.canStart());
      else this.front.off();
    };
    // the way is cleared, then off home
    if (this.front.up && !this.params.has('nostory')) {
      this.audio.swish();
      this.front.go(() => {
        this.audio.kickHit(1.3);
        this.audio.strike();
      }, go);
    } else {
      this.audio.card();
      this.titleHideTimer = window.setTimeout(go, tell ? 500 : 450);
    }
    if (!tell) this.begin(false);
  }

  /** Off they go. */
  private begin(hideTitle = true): void {
    if (this.phase !== 'title') return;
    this.quality.hold(3000);
    this.phase = 'play';
    if (hideTitle) {
      this.el['screen-title'].hidden = true;
      this.front.off();
    }
    this.el['screen-result'].hidden = true;
    // a mouse looks around by itself from here on (?lock=0: only while dragging)
    if (this.params.get('lock') !== '0') this.input.captureMouse(true);
    this.input.consume('hit');
    this.input.consume('jump');
    this.snapCamera();
    this.zone.begin?.(this.api);
  }

  // ---------------------------------------------------------------- loop

  private update(realDt: number): void {
    this.frame += 1;
    this.fpsAcc += realDt;
    this.fpsFrames += 1;
    if (this.fpsAcc >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsFrames = 0;
      if (!this.el['fps'].hidden) {
        const info = this.renderer.info.render;
        this.worst5 = 0;
        for (const f of this.frameRing) if (f.ms > this.worst5) this.worst5 = f.ms;
        this.el['fps'].textContent = `${this.fps.toFixed(0)} fps · 5초 최장 ${this.worst5.toFixed(0)}ms · ${info.calls} calls · ${(info.triangles / 1000).toFixed(0)}k tris · ${this.npcs.length + 1} people`;
      }
    }
    const ratio = this.pixelRatioCap();
    resizeRenderer(this.renderer, this.camera, this.cssW, this.cssH, ratio, Math.max(0.5, ratio * this.quality.scale) / ratio);
    // first person wants a wider view (a 9:16 phone is narrow sideways); 각성 pulls it wider still, without a jump
    this.redK += ((this.awaken > 0 ? 1 : 0) - this.redK) * (1 - Math.exp(-realDt * 8));
    this.surge *= Math.exp(-realDt * 5);
    this.camera.fov = (this.fp ? (this.camera.aspect < 1 ? 84 : 68) : this.camera.aspect < 1 ? 70 : 62) + (this.fp ? this.redK * (7 + Math.sin(this.time * 9) * 0.8) + this.fovMove : 0);
    this.camera.updateProjectionMatrix();
    if (this.pausedForScreenshot) {
      this.publishDiagnostics();
      return;
    }
    if (this.halted) {
      const go = this.input.consume('start') || this.input.readMove(this.v2).lengthSq() > 0.25;
      if (go && !this.menu.busy) this.goOn();
      this.input.endFrame();
      this.publishDiagnostics();
      return;
    }

    // Space / Enter also retry from the result card, but only once it has been up a moment: the
    // 공격 presses that ended the run must not skip the receipt
    const card = (this.phase === 'won' || this.phase === 'lost') && !this.el['screen-result'].hidden && performance.now() - this.resultAt > 700;
    if (this.input.consume('start')) {
      if (this.menu.busy) this.menu.press();
      else if (this.phase === 'title') this.startRun();
      else if (card) this.goNext();
    }
    if (this.phase === 'title' && this.prewarmDue && !this.dayLoading) void this.warm();
    if (this.canStart()) {
      this.menu.goOn();
      if (this.startQueued) {
        this.startQueued = false;
        this.setTitleCopy();
        if (this.phase === 'title') this.startRun();
      }
    }

    // Feel: hitstop / slowmo scale gameplay time only
    let scale = 1;
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      // at speed on the sled a world that stands still looks like a stutter and not like a blow
      scale = this.body.move === 'ride' ? 0.6 : 0.04;
    } else if (this.slowmo > 0) {
      this.slowmo -= realDt;
      // ease back to full speed over the last 0.12 s instead of snapping
      scale = 0.35 + 0.65 * (1 - Math.min(1, Math.max(0, this.slowmo) / 0.12));
    }
    this.cine.step(realDt);
    const { cine } = this;
    if (cine.on) scale = Math.min(scale, 1) * cine.rate;
    const dt = this.reducedMotion ? 0 : realDt * scale;
    this.time += dt;
    this.runTimers(realDt);
    this.feelPre(realDt);

    for (const z of this.zones) {
      if (this.phase === 'play') z.update(this.api, dt);
      z.animate?.(this.api, dt);
    }

    this.input.tick(realDt);
    if (cine.on) this.syncPlayer();
    else if (this.phase === 'play') {
      this.playTime += dt;
      if (this.touch) this.updateThumb(realDt, dt);
      this.updatePlayer(dt);
      this.updateTargets();
      this.updateActions(dt);
      this.updateGauges(dt);
      this.runCut();
    } else if (this.phase === 'won' || this.phase === 'lost') {
      this.endTimer += realDt;
      this.updatePlayer(dt);
    }
    this.fight.update(dt);
    if (!cine.on) this.teach(realDt);
    this.updateNpcs(dt);
    this.updateFlyingItems(dt);
    this.animatePeople(dt);
    this.updateCamera(realDt);
    this.cullPeople();
    this.updateViewModel(realDt);
    this.fx.snowy = this.zone.snowy ? this.zone.snowy(this.api) : this.pRoom.space === 'street';
    this.fx.gameDt = dt;
    this.fx.update(realDt, this.camera, this.cssW, this.cssH);
    this.loopDt = realDt;
    this.updateHud();
    if (cine.on) this.guide.reset();
    else {
      this.coach(realDt);
      this.showWay(realDt);
    }
    this.syncPlace();
    this.input.endFrame();
    this.publishDiagnostics();
  }

  /** Pixels per CSS pixel the canvas is made with: the screen's own, within a cap and a pixel budget. */
  private pixelRatioCap(): number {
    const css = Math.max(1, this.cssW * this.cssH);
    const budget = Math.sqrt(1.4e6 / css); // ~1.4 MP keeps big laptop screens and 3x phones sane
    return Math.max(0.5, Math.min(window.devicePixelRatio || 1, this.lowQ ? 1 : 1.5, budget));
  }

  /** Somebody with a name is here, awake or on the way in. */
  private bossNow(): Npc | null {
    const { on, star } = this.cine;
    if (on && star?.f?.duel && star.f.state !== 'ko') return star;
    return this.npcs.find((n) => n.f?.duel && n.f.awake && n.f.state !== 'ko' && n.state !== 'gone' && sameSpace(n.room, this.pRoom)) ?? null;
  }

  /** The light on people, the ambience and the music belong to the place the player is in. */
  private syncPlace(): void {
    const title = this.phase === 'title';
    // the light eases over when they walk into another place
    if (this.zone.mood) easeMood(worldToy, this.zone.mood(this.api), title ? 1 : 0.08);
    if (this.zone.sound) {
      const s = this.zone.sound(this.api);
      this.audio.setScene(s.scene);
      const duel = title || this.phase !== 'play' ? null : this.bossNow()?.f?.duel;
      this.audio.setMusic(title ? null : duel && s.music ? (duel.hush ? null : 'boss') : s.music);
      this.audio.setPace(duel?.fury === 2 ? 1.07 : 1);
    }
  }

  private warms = 0;
  /**
   * Shader compiles and texture uploads happen the first time something is drawn, and on this laptop one new material
   * group froze the game for 2 to 4 s (the station appearing, the train pulling in). So the whole day, hidden or not, is
   * compiled and drawn once behind the title, and nothing may come new after that. The title keeps its last picture until
   * all is linked (render() draws nothing meanwhile). A later call takes over from one that is still under way.
   */
  private async warm(): Promise<void> {
    const no = (this.warms += 1);
    this.warming = true;
    this.prewarmDue = false;
    try {
      const linking = this.prewarm();
      // the driver is busy now and the page is not: time to open the audio device (it stays suspended until a tap;
      // doing it inside the tap froze the first half second of the run)
      if (!this.ready) {
        await breathe();
        if (!this.disposed) this.audio.unlock();
        this.mark('audio');
      }
      await linking;
      this.mark('linked');
      if (no === this.warms && !this.disposed) this.warmDraw();
      this.mark('drawn');
    } finally {
      if (no === this.warms) this.warming = false;
    }
  }

  /** Everything on the stage but the worlds of the other days. */
  private eachToday(fn: (o: THREE.Object3D) => void): void {
    for (const top of [...this.scene.children]) if (top.name !== WORLD || top.visible) top.traverse(fn);
  }

  /** Every texture up, every shader on its way: the driver's own threads link them, the page goes on. */
  private prewarm(): Promise<unknown> {
    const t0 = performance.now();
    const hidden: THREE.Object3D[] = [];
    const seen = new Set<THREE.Texture>();
    this.eachToday((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        for (const v of Object.values(mat)) {
          const tex = v as THREE.Texture | null;
          if (tex && tex.isTexture && tex.image && !seen.has(tex)) {
            seen.add(tex);
            this.renderer.initTexture(tex);
          }
        }
      }
    });
    const world = this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    for (const o of hidden) o.visible = false;
    const hands = this.fp ? this.vm.prewarm(this.renderer) : null;
    this.prewarmMs = Math.round(performance.now() - t0);
    this.prewarmCount += 1;
    return Promise.all([world, hands]);
  }

  /**
   * The first real draw of a program is where ANGLE links and compiles it (about 450 ms for the first strike's
   * effects), and compile() does not do that. So everything, hidden or not, is drawn once into a 1x1 scissor and
   * everything is put back.
   */
  private warmDraw(): void {
    const t0 = performance.now();
    const hidden: THREE.Object3D[] = [];
    // today's world as a whole, also what is behind the player or a kilometre down the line: the first look at a
    // station cost 100 ms and more. The worlds of the other days stay in their boxes.
    const culled: THREE.Object3D[] = [];
    this.eachToday((o) => {
      if (o.frustumCulled) {
        culled.push(o);
        o.frustumCulled = false;
      }
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    const r = this.renderer;
    r.setScissorTest(true);
    r.setScissor(0, 0, 1, 1);
    r.render(this.scene, this.camera);
    if (this.fp) this.vm.warmDraw(r);
    r.setScissorTest(false);
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    // a program is only asked whether it came out right when it is first used, and that waits for the driver
    for (const p of r.info.programs ?? []) (p as unknown as { getUniforms(): unknown }).getUniforms();
    this.warmDrawMs = Math.round(performance.now() - t0);
  }

  /** Lite tier, once and for the rest of the session: far people animate at half rate. */
  private applyLite(): void {
    this.liteOn = true;
    try {
      sessionStorage.setItem('toegeun.lite', '1');
    } catch {
      /* storage blocked: lite just starts over next session */
    }
  }

  /** Milliseconds per frame lately. */
  private pace = 16;
  private recordFrame(ms: number, update: number, render: number): void {
    const at = performance.now();
    const ring = this.frameRing;
    ring.push({ at, ms });
    while (ring.length > 0 && at - ring[0].at > 5000) ring.shift();
    if (document.hidden || this.pausedForScreenshot || this.halted) return;
    if (this.phase === 'play' && !this.params.has('fixedres')) {
      this.quality.push(ms, render);
      if (this.quality.lite && !this.liteOn) this.applyLite();
    }
    if (this.phase === 'play' && ms < 250) {
      this.pace += (ms - this.pace) * 0.03;
      this.fight.drag = 1 + THREE.MathUtils.clamp((this.pace - 28) / 40, 0, 0.25);
    }
    this.perfFrames += 1;
    this.perfMsSum += ms;
    if (ms > 50) {
      this.perfLong += 1;
      this.longFrames.push({ at: +(at / 1000).toFixed(2), ms: Math.round(ms), update: Math.round(update), render: Math.round(render), room: this.pRoom.id, phase: this.phase });
      if (this.longFrames.length > 80) this.longFrames.shift();
    }
  }

  private render(): void {
    if (this.warming && this.phase === 'title') return; // half of it is not linked yet: the last picture stays
    // behind the first picture nobody sees it: once, to have it, and again when somebody is about to go
    if (this.front.up && this.phase === 'title' && this.ready && !this.el['screen-title'].hidden && !this.el['btn-start'].classList.contains('tapped')) return;
    // several passes per frame (world, bloom, hands): count them all
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    if (this.post) this.post.render();
    else this.renderer.render(this.scene, this.camera);
    if (this.fp && !this.cine.on) this.vm.render(this.renderer);
  }

  /** The camera leaves the player's eyes, or comes back to them. */
  private onAir(on: boolean): void {
    document.getElementById('app')?.classList.toggle('cine', on);
    // (a thumb on the stick stays there all through it)
    this.input.fingers.whole = on;
    this.fx.film = on;
    const b = this.body;
    const p = this.player;
    if (on) {
      if (this.held) this.throwHeld();
      if (this.pSeat && this.mayStand()) this.standUp();
      this.autoThrow = -1;
      this.load = -1;
      this.kickWind = 0;
      this.kickBuf = 0;
      this.leg = 'none';
      this.axing = false;
      this.flew = false;
      this.stunT = 0;
      this.slowmo = 0;
      this.knockT = -1;
      this.backT = 0;
      if (b.move !== 'ride') b.place(this.pRoom, this.pPos.x, this.pPos.y);
      p.walkAmount = 0;
      p.run = 0;
      this.fight.hush();
      this.fight.still = true;
      return;
    }
    this.fight.still = false;
    this.backPos.copy(this.camera.position);
    this.backQ.copy(this.camera.quaternion);
    this.backT = this.phase === 'play' ? 0.3 : 0;
    p.own = null;
    p.kick = 0;
    p.armsUp = 0;
    p.mouthOpen = 0;
    p.browAngry = 0;
    p.raise = 0;
    p.turn.set(0, 0, 0);
    p.setVisible(!this.fp);
    if (b.move !== 'ride') b.place(this.pRoom, this.pPos.x, this.pPos.y);
    this.camPitch = 0.04;
    this.camRoll = 0;
    this.hurtSafe = Math.max(this.hurtSafe, 0.8);
    this.kickCool = Math.max(this.kickCool, 0.15);
    this.input.consume('hit');
    this.input.consume('jump');
    this.input.consume('dash');
  }

  /** What is on the screen right now, for the card that is sent after a run. */
  private snapshot(): HTMLCanvasElement | null {
    const out = document.createElement('canvas');
    const k = Math.min(1, 1000 / drawn.y);
    out.width = Math.round(drawn.x * k);
    out.height = Math.round(drawn.y * k);
    const g = out.getContext('2d');
    if (!g) return null;
    this.render(); // the browser clears a canvas it has shown: read it in the same breath
    g.drawImage(this.canvas, 0, this.canvas.height - drawn.y, drawn.x, drawn.y, 0, 0, out.width, out.height);
    return out;
  }

  /** First-person hands: pose from the current verb, light from the place. */
  private updateViewModel(dt: number): void {
    if (!this.fp) return;
    // somebody close in front winds up: the hands come up by themselves
    let near = false;
    for (const n of this.npcs) if (n.f?.state === 'wind' && n.f.style !== 'throw' && n.pos.distanceTo(this.pPos) < 2.6) near = true;
    this.guard += ((near ? 1 : 0) - this.guard) * (1 - Math.exp(-dt * 12));
    this.vm.setMood('street');
    this.vm.update(dt, {
      aspect: this.camera.aspect,
      walk: this.reducedMotion ? 0 : this.player.walkAmount,
      phase: this.player.walkPhase,
      seated: this.pSeat !== null,
      hold: this.held ? (this.held.kind === 'npc' ? 'npc' : 'item') : 'none',
      special: Math.min(1, this.gunPose),
      recoil: this.gunRecoil,
      run: this.player.run,
      move: this.pSeat ? 'walk' : this.knockT >= 0 ? 'air' : this.body.move,
      vy: this.knockT >= 0 ? -3 : this.body.vy,
      leg: this.body.move === 'slide' ? 'slide' : this.body.move === 'fly' ? 'fly' : this.leg,
      legT: this.legT,
      swing: this.body.swing,
      strap: this.pRoom.ceil !== null,
      hurt: this.hurtT,
      guard: this.guard,
      load: this.load > BAG_UP ? Math.min(1, (this.load - BAG_UP) / (BAG_FULL - BAG_UP)) : 0,
      awaken: this.awaken > 0,
      time: this.time,
    });
  }

  /** A delayed call tied to this run: it never fires into the result card or into the next run. */
  private later(ms: number, fn: () => void, whilePlaying = true): void {
    this.timers.push({ at: this.clock + ms / 1000, run: this.runId, fn, whilePlaying });
  }

  private runTimers(realDt: number): void {
    this.clock += realDt;
    if (this.timers.length === 0) return;
    const due = this.timers.filter((t) => t.at <= this.clock);
    if (due.length === 0) return;
    this.timers = this.timers.filter((t) => t.at > this.clock);
    due.sort((a, b) => a.at - b.at);
    for (const t of due) if (t.run === this.runId && (!t.whilePlaying || this.phase === 'play')) t.fn();
  }

  /** One frame; a test can ask for several steps in one (fast) and have something done before each (bot). */
  private step(realDt: number): void {
    for (let i = 1; i < this.fast; i += 1) {
      this.bot?.();
      this.update(1 / 60);
    }
    this.bot?.();
    this.update(realDt);
  }

  // ---------------------------------------------------------------- player

  private updatePlayer(dt: number): void {
    const b = this.body;
    if (this.pSeat && this.mayStand() && this.phase === 'play' && this.input.readMove(this.v2).lengthSq() > 0.25) {
      // get up and walk on
      this.standUp();
    }
    if (this.pSeat) {
      this.player.sitting = true;
      this.pPos.set(this.pSeat.pos.x, this.pSeat.pos.z);
      b.y = this.pRoom.floorAt(this.pPos.x, this.pPos.y);
      this.pYaw = this.pSeat.yaw;
      this.player.walkAmount = 0;
      this.syncPlayer();
      return;
    }
    // something carries them: the zone drives it
    if (b.move === 'ride' && this.zone.drive) {
      const m = this.input.readMove(this.v2);
      const going = this.phase === 'play';
      if (!going) m.set(0, 0);
      this.input.consume('dash');
      b.t += dt;
      this.zone.drive(this.api, dt, { x: m.x, y: m.y, jump: this.input.consume('jump') && going, held: going && this.input.isHeld('jump') });
      if (b.move === 'ride') b.settle(dt, DOOR_SLIP);
      this.pYaw = this.camYaw;
      this.player.walkAmount = 0;
      this.player.run = 0;
      this.syncPlayer();
      return;
    }
    // knocked over: sliding on the back, no say in it until back on their feet
    if (this.knockT >= 0) {
      this.knockT += dt;
      if (this.knockT >= KNOCK_FALL + KNOCK_LIE + KNOCK_RISE) {
        this.knockT = -1;
        this.knockSafe = 1.5;
      }
    } else this.knockSafe = Math.max(0, this.knockSafe - dt);
    const down = this.knockT >= 0;
    const caught = this.fight.holder !== null;
    const move = this.readSteps(this.v2);
    if (this.phase !== 'play' || down) move.set(0, 0);
    if (caught) move.multiplyScalar(0.25);
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    // forward f=(fx,fz); right r=(-fz, fx)
    const wx = fx * move.y + -fz * move.x;
    const wz = fz * move.y + fx * move.x;
    const running = this.input.running && move.y > -0.2;
    const speed = (running ? RUN_SPEED : WALK_SPEED) * this.mod.speed * (this.awaken > 0 ? 1.25 : 1) * (this.held?.kind === 'npc' ? 0.7 : 1) * (this.load > BAG_UP ? 0.55 : 1) * (this.stunT > 0 ? 0.35 : 1);
    // Ice: you keep sliding the way you were going
    const grip = down ? 0.25 : this.gripAt(this.pRoom, this.pPos.x, this.pPos.y);

    // ---- jump, hang from a strap, quick step
    const free = this.phase === 'play' && !down && !caught;
    const jump = this.input.consume('jump');
    const dash = this.input.consume('dash');
    if (free && b.move !== 'ride') {
      if (dash && this.sidestep(this.touch ? NOWHERE_TO : move, wx, wz)) {
        /* out of the way */
      } else if (jump) {
        const step = b.move === 'air' && b.t > 0.1 && !this.held && !this.axing ? this.stepUp(fx, fz) : null;
        if (step) this.stomp(step, true);
        else if (b.move === 'walk' && !this.held && b.hang(fx, fz)) {
          /* a strap in reach beats a hop under a low roof */
        } else b.jump();
      } else if (b.move === 'air' && b.t > 0.1 && !this.held && this.input.isHeld('jump') && b.findRail(0.7)) b.hang(fx, fz);
    }
    // Vehicle inertia: braking throws you forward (+x)
    const accel = this.pRoom.accel;
    // per second, not per frame: the same shove at 30, 60 and 144 fps (and none to speak of in hitstop)
    if (accel < -3 && b.grounded) this.pVel.x += Math.min(-accel * 0.05 * dt * 60, 0.6);
    const fromX = this.pPos.x;
    const fromZ = this.pPos.y;
    b.step(dt, { x: wx, z: wz, speed, grip }, free && this.input.isHeld('jump'), this.camYaw);

    if (this.mod.steps > 0 && this.phase === 'play' && b.move === 'walk') {
      this.paced += Math.min(0.4, Math.hypot(this.pPos.x - fromX, this.pPos.y - fromZ));
      if (this.paced > 10) {
        this.paced -= 10;
        this.heal(this.mod.steps);
      }
    }

    // Collide with standing NPCs (blockers are walls of flesh). A slide, a flying kick or a quick step goes through: see sweep()
    let pushingBlocker = false;
    this.overT -= dt;
    const through = (b.move !== 'walk' && b.move !== 'air') || this.overT > 0;
    for (const n of this.npcs) {
      // somebody on the floor is stepped over, not walked around
      if (!n.standing || !sameSpace(n.room, this.pRoom)) continue;
      const dx = this.pPos.x - n.pos.x;
      const dz = this.pPos.y - n.pos.y;
      const d = Math.hypot(dx, dz);
      if (d > 0.8 || d < 1e-4) continue;
      const over = b.y - n.room.floorAt(n.pos.x, n.pos.y);
      if (over > 1.1) {
        // coming down on somebody's head
        if (b.move === 'air' && b.vy < -0.6 && over < 1.68 * n.person.look.height && d < 0.46) this.stomp(n);
        continue;
      }
      if (through) continue;
      // anyone who has been taught (hit once, or a villain who gave in) squeezes aside and never blocks again
      const meek = n.data.cowed === 1 || (n.resolved && n.kind !== 'none');
      const foe = n.f !== null && n.f.state !== 'hold';
      const min = foe ? FOE_ROOM : meek ? 0.36 : PLAYER_R + n.radius;
      if (d < min) {
        const push = min - d;
        if (foe) {
          // whoever is after the player keeps their face out of the player's
          n.pos.x -= (dx / d) * push * 0.75;
          n.pos.y -= (dz / d) * push * 0.75;
          this.pPos.x += (dx / d) * push * 0.25;
          this.pPos.y += (dz / d) * push * 0.25;
          continue;
        }
        if (meek) {
          n.pos.x -= (dx / d) * push;
          n.pos.y -= (dz / d) * push;
        } else if (n.kind === 'none' && n.state !== 'attention') {
          // polite passengers step aside
          n.pos.x -= (dx / d) * push * 0.6;
          n.pos.y -= (dz / d) * push * 0.6;
          this.pPos.x += (dx / d) * push * 0.4;
          this.pPos.y += (dz / d) * push * 0.4;
        } else {
          this.pPos.x += (dx / d) * push;
          this.pPos.y += (dz / d) * push;
          if (n.kind === 'blocker' && !n.resolved && this.pVel.lengthSq() > 0.3) pushingBlocker = true;
        }
      }
    }
    if (pushingBlocker) this.rage += dt * 6;
    const before = this.pRoom;
    b.settle(dt, DOOR_SLIP);
    if (this.pRoom !== before) this.onPlayerRoom(before, this.pRoom);
    this.sweep();

    const sp = this.pVel.length();
    if (this.fp) {
      this.pYaw = this.camYaw; // the body faces where the eyes look
    } else if (sp > 0.25) {
      const targetYaw = Math.atan2(this.pVel.x, this.pVel.y);
      this.pYaw = lerpAngle(this.pYaw, targetYaw, 1 - Math.exp(-dt * 12));
    }
    const onFeet = !down && b.move === 'walk';
    const fast = onFeet ? THREE.MathUtils.clamp((sp - WALK_SPEED * 1.1) / 1.2, 0, 1) : 0;
    this.player.run += (fast - this.player.run) * (1 - Math.exp(-dt * 8));
    this.player.walkAmount = onFeet ? Math.min(1, sp / WALK_SPEED) : 0;
    if (onFeet) this.player.walkPhase += dt * sp * (4.2 - 1.35 * this.player.run); // longer strides when running
    // steps are for ground that goes by, not for legs that push against a door
    const went = this.pRoom === before && dt > 1e-4 ? Math.hypot(this.pPos.x - fromX, this.pPos.y - fromZ) / dt : sp;
    this.wentNow = went;
    if (onFeet) this.audio.walk(dt, Math.min(sp, went), this.surfaceAt());
    this.syncPlayer();
  }

  /**
   * Shift: a quick step where the feet are going. With no key held it goes the shortest way out of whatever is about to
   * land; forward is running, unless something is about to land. In the very last moment time stands still for it, and
   * whoever struck stumbles after their own blow.
   */
  private sidestep(move: THREE.Vector2, wx: number, wz: number): boolean {
    const { body: b, fight } = this;
    const t = fight.threat(0.85);
    let x = wx;
    let z = wz;
    if (move.lengthSq() < 0.1) {
      const out = fight.wayOut() ?? (this.touch ? this.clearOf() : null);
      if (!out) return false;
      x = out.x;
      z = out.y;
    } else if (move.y >= 0.5 && !t) return false;
    if (!b.dash(x, z)) return false;
    this.audio.whoosh();
    this.trick('dash');
    this.feel.punchFov(2);
    const right = -Math.cos(this.camYaw) * x + Math.sin(this.camYaw) * z;
    this.camRoll = right * 0.06;
    if (t && t.left < (this.touch ? NICK_GLASS : NICK)) {
      fight.slipped(t.n);
      this.slowmo = Math.max(this.slowmo, 0.62);
      this.hurtSafe = Math.max(this.hurtSafe, 0.45);
      this.stats.dodges += 1;
      this.rage += 10;
      this.audio.throwWhoosh(1.2);
      this.audio.ting();
      this.fx.flash(0.16, 120, '#cfe6ff');
      this.fx.pop('휙', this.headPos(null).add(this.v3b.set(0, 0.1, 0)), 'good', 1.3);
    }
    return true;
  }

  /** What the shoes are on. */
  private surfaceAt(): 'snow' | 'hard' {
    return this.zone.snowy?.(this.api) ? 'snow' : 'hard';
  }

  private gripAt(room: Room, x: number, z: number): number {
    return this.zone.gripAt?.(room, x, z) ?? 1;
  }

  /** Whoever the slide or the flying kick runs into. */
  private sweep(): void {
    const b = this.body;
    const kind: BlowKind | null = b.move === 'slide' ? 'slide' : b.move === 'fly' ? 'fly' : null;
    if (!kind) {
      if (this.swept.size > 0 && b.move !== 'air') this.swept.clear();
      return;
    }
    if (this.phase !== 'play') return;
    const reach = kind === 'fly' ? 0.86 : 0.74;
    for (const n of this.npcs) {
      if (this.swept.has(n) || !n.canInteract || !sameSpace(n.room, b.room)) continue;
      // people in their seats keep their feet in
      if (n.state === 'seated' && (kind === 'slide' || !n.isVillain)) continue;
      const dx = n.pos.x - b.pos.x;
      const dz = n.pos.y - b.pos.y;
      const along = dx * b.dir.x + dz * b.dir.y;
      const across = Math.abs(dx * b.dir.y - dz * b.dir.x);
      if (along < -0.3 || along > reach || across > 0.5) continue;
      if (b.y - n.room.floorAt(n.pos.x, n.pos.y) > (kind === 'fly' ? 1.45 : 0.6)) continue;
      if (this.swept.size === 0) this.sweepK = 0;
      this.swept.add(n);
      if (this.fight.dodges(n, kind)) {
        this.stepped(n);
        continue;
      }
      if (this.sweepK === 0) this.sweepK = this.worth(kind, n);
      this.trick(kind);
      // out to the side they were on, a little
      const side = (dx * -b.dir.y + dz * b.dir.x) * 0.5;
      const vx = b.dir.x - b.dir.y * side;
      const vz = b.dir.y + b.dir.x * side;
      const l = Math.hypot(vx, vz) || 1;
      const res = this.strike(n, { kind, dx: vx / l, dz: vz / l, dmg: (kind === 'fly' ? 2.6 : 2) * this.sweepK }, this.power());
      if (res === 'block') {
        // as good as a wall
        b.vel.set(-b.dir.x * 4.4, -b.dir.y * 4.4);
        if (kind === 'fly') b.launch(2.2);
        else b.set('walk');
        b.airKick = false;
        this.stunT = 0.5;
        this.feel.addTrauma(0.35);
        return;
      }
      if (kind === 'fly') {
        // on through the crowd; whoever is sent off gives the leg back
        if (res === 'ko') b.airKick = true;
        b.vy = Math.max(b.vy, 1.4);
      }
    }
  }

  /** Everybody within reach and in front (cos of the half-angle): the round kick, both feet from the strap. */
  private areaBlow(kind: BlowKind, reach: number, cos: number, dmg: number, power: number, full = false): void {
    let k = 0;
    const aimed = this.kickTarget ?? this.meleeTarget;
    this.kickTarget = null;
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    let any = false;
    for (const n of [...this.npcs]) {
      // whoever is minding their own business in a seat keeps their head down
      if (!n.canInteract || !sameSpace(n.room, this.pRoom) || (n.state === 'seated' && (!n.isVillain || (n.f && !n.f.awake && n !== aimed)))) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      if (d > reach + this.mod.reach || (dx * fx + dz * fz) / d < cos) continue;
      if (Math.abs(n.room.floorAt(n.pos.x, n.pos.y) - this.body.y) > 1.3) continue;
      any = true;
      if (kind === 'axe' && this.fight.dodges(n, kind)) {
        this.stepped(n);
        continue;
      }
      if (k === 0) k = this.worth(kind, n);
      this.strike(n, { kind, dx: (dx / d) * 0.6 + fx * 0.4, dz: (dz / d) * 0.6 + fz * 0.4, dmg: dmg * k, stray: n !== aimed && kind !== 'bag', full }, power);
    }
    if (!any && kind === 'axe') return;
    if (!any) {
      const solid = this.solidAhead();
      if (solid) this.kickSolid(solid);
      else {
        this.audio.whoosh();
        this.feel.addTrauma(0.09);
      }
    }
  }

  private flew = false;
  /** The heel comes down: whoever stands round it goes over. */
  private axeLands(): void {
    this.axing = false;
    if (this.phase !== 'play') return;
    if (this.foeNear(1.75, -0.3)) this.trick('axe');
    this.areaBlow('axe', 1.75, -0.3, 1.9, this.power());
    this.audio.wallThud(1);
    this.feel.addTrauma(0.38);
    this.fx.landDust(this.v3.set(this.pPos.x + Math.sin(this.camYaw) * 0.6, this.body.y + 0.05, this.pPos.y + Math.cos(this.camYaw) * 0.6), 14, 3.2);
    this.stunT = Math.max(this.stunT, 0.16);
  }

  /** How hard the player hits right now. */
  private power(kind?: BlowKind): number {
    const m = this.mod;
    const own = kind === 'punch' || kind === 'hook' || kind === 'head' ? m.fist : kind === 'bag' ? m.bag : 1;
    return (this.awaken > 0 ? 1.5 : 1) * (this.pRoom.accel < -3 ? 1.5 : 1) * m.power * own * (this.sleepy > 60 ? m.last : 1) * this.style.power;
  }

  /** They saw it coming. */
  private stepped(n: Npc): void {
    this.audio.whoosh();
    this.fx.pop('피함', this.headPos(n), 'small', 0.95);
    this.showHint('mix', '다른 기술 섞기', { dur: 3.5 });
  }

  /** How much this blow counts: less for the fourth flying kick in a row, more for a mix. */
  private worth(kind: BlowKind, n: Npc): number {
    const k = this.fight.worth(kind);
    if (k <= 0.55) this.fx.pop('또 그거?', this.headPos(n).add(this.v3b.set(0, 0.3, 0)), 'small', 0.9);
    return k;
  }

  /** Something from the list has worked: it gets its tick (TRICKS). */
  private trick(kind: BlowKind | 'row' | 'return' | 'dash'): void {
    const id = (kind === 'spin' ? 'row' : kind) as Trick;
    if (!(id in TRICKS) || !this.camp.once('hints', `trick-${id}`)) return;
    // found out by doing it: worth a coin
    const n = TRICK_ORDER.filter((t) => this.camp.data.hints.includes(`trick-${t}`)).length;
    this.camp.data.money += FIND;
    this.camp.save();
    this.audio.coin(3);
    const e = this.el['found'];
    setText(e.children[0] as HTMLElement, TRICKS[id].name);
    setText(e.children[1] as HTMLElement, `${n}/${TRICK_ORDER.length}  +${FIND}원`);
    e.hidden = true;
    void e.offsetWidth;
    e.hidden = false;
    this.foundT = 2.4;
  }
  private foundT = 0;

  /** Off somebody's head: nobody is in the way for this long. */
  private overT = 0;
  /** Whoever is near enough in front to step on while in the air. */
  private stepUp(fx: number, fz: number): Npc | null {
    let best: Npc | null = null;
    let near = 1.35;
    for (const n of this.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.standing || !sameSpace(n.room, this.pRoom)) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz);
      if (d >= near || (d > 0.5 && (dx * fx + dz * fz) / d < 0.45)) continue;
      near = d;
      best = n;
    }
    return best;
  }

  /** Down on somebody's head, and off it again; `up` = from in front of them, with the second press. */
  private stomp(n: Npc, up = false): void {
    if (up) {
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz) || 1;
      this.pVel.set((dx / d) * 5.2, (dz / d) * 5.2);
      this.overT = 0.62;
      this.audio.jump();
      this.feel.kickPitch(0.08);
    }
    const l = this.pVel.length() || 1;
    this.trick('stomp');
    this.axing = false;
    this.strike(n, { kind: 'stomp', dx: this.pVel.x / l, dz: this.pVel.y / l, dmg: (up ? 1 : 2.2) * this.worth('stomp', n) }, 1);
    this.body.launch(4.9);
    this.body.airKick = true;
  }

  /** How often time has waited for an answer in this run, for whom last, and how much of the wait is left. */
  private readonly lesson = { n: 0, who: null as Npc | null, t: 0 };
  /**
   * What the red mark is about cannot be told in a line. The first times, time nearly stands still in the moment when
   * hitting back counts; once it has worked nobody needs it again.
   */
  private teach(realDt: number): void {
    // (one button has its own way: Thumb)
    if (this.touch) return;
    const L = this.lesson;
    if (L.t > 0) L.t -= realDt;
    if (L.n >= 3 || this.late || this.phase !== 'play' || this.stats.counters + this.camp.data.totals.counters > 0) return;
    const n = this.fight.counterable();
    if (n && n !== L.who) {
      L.n += 1;
      L.t = 1;
      this.slowmo = Math.max(this.slowmo, 0.9);
    }
    L.who = n;
  }

  /** The lid takes the next blow in so many seconds. */
  private lidT = 0;
  /** Metres walked towards the next bit of health. */
  private paced = 0;
  /** 펑: whoever else stands round the player is on the way out. */
  private brolly(but: Npc): void {
    const r = 1.7 + 0.45 * this.mod.wave;
    this.fx.ring(new THREE.Vector3(this.pPos.x, this.body.y + 0.6, this.pPos.y), r, 0.32);
    this.audio.throwWhoosh(1.2);
    this.audio.puff();
    for (const n of [...this.npcs]) {
      if (n === but || !n.f?.awake || n.f.state === 'ko' || !n.canInteract || !sameSpace(n.room, this.pRoom)) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      if (d < r) this.strike(n, { kind: 'special', dx: dx / d, dz: dz / d, dmg: 0.8 + 0.6 * this.mod.wave }, 1);
    }
  }

  // ---- the camera leaves the player's eyes for a moment (cuts.ts)

  /** Asked for during this frame, and when the last one was. */
  private cutDue: (() => void) | null = null;
  private cutAt = -99;
  /** The kind of the last blow of the player's own that took somebody off their feet. */
  private lastKind: BlowKind = 'front';
  /** Nothing speaks against it, and the last one was at least `gap` seconds ago. */
  private mayCut(gap: number): boolean {
    const { move } = this.body;
    if (gap >= 0 && this.awaken <= 0 && this.rage >= 100) return false; // 각성 is next, and that is never filmed
    return this.phase === 'play' && !this.cine.on && !this.cutDue && !this.reducedMotion && !this.held && !this.pSeat && !this.fight.holder && this.knockT < 0 && move !== 'ride' && move !== 'hang' && this.time - this.cutAt > gap && !this.params.has('nocuts');
  }
  private askCut(fn: () => void): void {
    this.cutAt = this.time;
    this.cutDue = fn;
  }
  private runCut(): void {
    const fn = this.cutDue;
    this.cutDue = null;
    if (fn && this.phase === 'play' && !this.cine.on) fn();
  }
  /** When people without a name were last seen from outside. */
  private shownAt = -99;
  /** People without a name: every few seconds it is in the way, now and then it is something. One clock for all there is of it. */
  private mayShow(): boolean {
    return this.time - this.shownAt > SHOW_GAP && this.mayCut(6);
  }
  /** The last one of a lot goes over, and nobody is left whose turn it would be. */
  private lastDown(n: Npc): void {
    const { lastKind } = this;
    if (!SHOWY.has(lastKind) || !this.mayShow() || !sameSpace(n.room, this.pRoom)) return;
    this.askCut(() => {
      if (glory(this.api, n, lastKind)) this.shownAt = this.time;
    });
  }
  /** Those with a name who have been seen reeling from an answer: once each. */
  private readonly reeled = new WeakSet<Npc>();

  /** 반격: hit back in the last moment before the blow. */
  private counter(n: Npc): void {
    if (this.mod.wave > 0) this.brolly(n);
    this.stats.counters += 1;
    this.hurtSafe = 0.6;
    this.vm.slap();
    this.load = -1;
    this.trick('counter');
    this.fight.worth('counter');
    // the open hand swats it aside, and then whatever comes to mind
    const leg = (['front', 'push', 'mule', 'hookR'] as const)[Math.floor(this.rng() * 4)];
    this.swing(leg, leg === 'hookR' ? 0.4 : 0.46, 0.16);
    this.audio.counter();
    this.fx.flash(0.28, 90, '#fff2c8');
    const dx = n.pos.x - this.pPos.x;
    const dz = n.pos.y - this.pPos.y;
    const l = Math.hypot(dx, dz) || 1;
    this.fx.pop('반격', this.headPos(n).add(this.v3b.set(0, 0.35, 0)), 'strike', 1.25);
    this.strike(n, { kind: 'counter', dx: dx / l, dz: dz / l, dmg: 4 }, 1.2);
    this.hitstop = Math.max(this.hitstop, 0.13);
    this.slowmo = Math.max(this.slowmo, 0.5);
    // the first time against somebody with a name: the whole of it
    const { f } = n;
    if (f?.duel && f.state === 'stagger' && !f.duel.due && !this.reeled.has(n) && this.mayCut(9)) {
      this.reeled.add(n);
      this.askCut(() => {
        const left = Math.max(0.6, 0.55 - f.t);
        glory(this.api, n, 'counter', { dur: 0.62, reel: true }, () => this.fight.stun(n, left, false));
      });
    }
  }

  private swing(leg: LegKind, dur: number, from = 0): void {
    // the right hand is needed: away with the gun
    if (RIGHT_HAND.has(leg)) this.gunPose = 0;
    this.leg = leg;
    this.legDur = dur;
    this.legT = from;
  }

  /**
   * Something of the player's lands on somebody: a foot, a thrown thing, a whole person. Ordinary people and
   * plain villains go flying at once; the ones who fight back take a few, and a long padded coat swallows a
   * plain kick.
   */
  private strike(n: Npc, b: Blow, power = 1): BlowResult {
    const f = n.room.floorAt(n.pos.x, n.pos.y);
    const at = new THREE.Vector3(n.pos.x - b.dx * 0.22, f + (b.kind === 'slide' ? 0.35 : 0.9), n.pos.y - b.dz * 0.22);
    const { lead } = n;
    if (lead?.f && lead.f.state !== 'ko') {
      // one of two: both feel it, but only once
      n.person.flinch = 1;
      n.person.flash = 0.8;
      if (this.time - lead.struckAt < 0.05) return 'hurt';
      n = lead;
    }
    n.struckAt = this.time;
    if (n.kind === 'phone' && n.hasPhone) this.dropPhone(n);
    if (n.kind === 'backpack' && n.hasBackpack) this.dropBackpack(n);
    // hammering away at somebody with a name, whatever the button says: not much behind it
    if (this.touch && this.thumb.blind >= 3 && n.f && (n.f.guard || n.f.style === 'boss')) b = { ...b, dmg: b.dmg * 0.5 };
    const before = n.f ? [n.f.hp, n.f.state] : null;
    const res = n.f ? this.fight.damage(n, power > 1 ? { ...b, dmg: b.dmg * power } : b) : 'ko';
    if (TESTING && before && n.f) {
      const k = `${b.kind}/${before[1]}${res === 'block' ? '/x' : ''}`;
      const d = (this.dealt[k] ??= [0, 0]);
      d[0] += 1;
      d[1] = +(d[1] + (before[0] as number) - n.f.hp).toFixed(1);
    }
    if (res === 'block') {
      this.audio.puff();
      const boss = n.f?.style === 'boss' || n.f?.guard;
      this.fx.pop(boss || (n.f && n.f.cover > 0) ? '막음' : '퉁', this.headPos(n), 'small', 1);
      if (boss) this.showHint('guard', '{hold} 가방으로 뚫기', { dur: 4.5 });
      else if (n.f && n.f.cover > 0) this.showHint('cover', '{left} {right} + {hit}', { dur: 4 });
      this.fx.puff(at, 7);
      if (!this.shooting) {
        this.feel.addTrauma(0.2);
        this.feel.kickPitch(0.05);
      }
      this.squashAlong(n, b.dx, b.dz, 0.86, 0.02);
      this.hitstop = Math.max(this.hitstop, 0.03);
      if (this.body.move === 'walk') this.pVel.set(-b.dx * 3.2, -b.dz * 3.2);
      return res;
    }
    // nobody gets anything for kicking a crowd but room
    const wall = n.data.wall === 1;
    if (!wall) this.countHit(b.kind === 'counter' ? 2 : 1);
    this.show(b.kind);
    if (!wall) this.rage += (n.f ? 5 : 3) * this.style.rage * this.mod.rage;
    if (n.f && !n.f.awake && !wall) this.oops(n);
    if (res === 'hurt') {
      const fist = b.kind === 'punch';
      const hard = b.kind === 'head' || b.kind === 'knee' || b.kind === 'bag';
      if (fist) at.y = f + 1.35;
      this.hitstop = Math.max(this.hitstop, b.kind === 'spin' || hard ? 0.075 : fist ? 0.04 : 0.055);
      if (!this.shooting) {
        this.feel.addTrauma(hard ? 0.42 : fist ? 0.24 : 0.32);
        this.feel.punchFov(hard ? 2.6 : fist ? 1.2 : 1.8);
        this.feel.kickPitch(b.kind === 'head' ? 0.12 : 0.06);
      }
      this.squashAlong(n, b.dx, b.dz, hard ? 0.64 : fist ? 0.8 : 0.72, 0.05);
      if (fist) this.audio.punch();
      else if (b.kind === 'bag') this.audio.bagHit(1);
      else this.audio.kickHit(hard ? 1 : 0.85);
      this.fx.burst(at, hard ? 1 : fist ? 0.62 : 0.8, 0.05);
      this.fx.pop(TAP[b.kind] ?? '퍽', this.headPos(n), 'hit', hard ? 1 : fist ? 0.72 : 0.85);
      this.witness(false, n);
      return res;
    }
    // ---- off their feet
    const ko = res === 'ko';
    const seat = n.state === 'seated' && n.kind === 'none' ? n.seat : null;
    const spin = this.v3b;
    const flip = this.rng() < 0.5 ? 1 : -1;
    if (seat) {
      // an ordinary passenger sitting down: bounced up out of the seat and dumped in the aisle (no long flight)
      const ax = seat.aisle.x - seat.pos.x;
      const az = seat.aisle.y - seat.pos.z;
      const al = Math.hypot(ax, az) || 1;
      n.startFlying(this.v3.set((ax / al) * 2.4, 3.4, (az / al) * 2.4), spin.set(0, 0, 5 * flip));
      // the seat is still theirs: nobody (the player included) sits in it while they are on the floor
      n.homeSeat = seat;
      seat.reserved = true;
      this.fx.bubble('아 왜요', () => this.headPos(n), 1.3, 'loud');
    } else {
      const far = FAR[b.kind] * (ko ? 1 : 0.72);
      const up = UP[b.kind] * (ko ? 1 : 0.86);
      if (b.kind === 'slide') spin.set(9 * flip, 0, 7);
      else spin.set(this.rng() * 4 - 2, 0, (b.kind === 'counter' || b.kind === 'bag' ? 15 : 10) * flip);
      n.startFlying(this.v3.set(b.dx * far * power, up * Math.sqrt(power), b.dz * far * power), spin);
    }
    this.lastKind = b.kind;
    n.flyPos.set(n.pos.x, f + 0.8, n.pos.y);
    n.flyTime = 0;
    n.chain = { count: 0, striked: false };
    n.person.flash = 0.8;
    // Impact frame: both bodies freeze, target squashes along the kick, comic burst at the shoe
    const big = power > 1.05 || b.kind === 'counter' || b.kind === 'both' || b.kind === 'fly' || b.kind === 'bag' || b.kind === 'push';
    const stop = big ? HITSTOP_KICK_BIG : HITSTOP_KICK;
    this.hitstop = Math.max(this.hitstop, stop);
    this.player.kick = 0.5; // leg fully extended on the frozen frame
    this.leanNow = 0.2;
    if (!this.shooting) {
      this.feel.addTrauma(big ? 0.62 : 0.5);
      this.feel.punchFov(big ? 4 : 2.5);
      this.feel.kickPitch(0.08); // and snaps back up on contact
    }
    this.squashAlong(n, b.dx, b.dz, b.kind === 'stomp' ? 1.3 : 0.62, stop);
    if (b.kind === 'bag') this.audio.bagHit(1.2);
    this.audio.kickHit(big ? 1.25 : 1);
    this.fx.burst(at, big ? 1.35 : 1.0, stop);
    const word = b.kind === 'bag' && !ko ? '가방!' : WORD[b.kind];
    if (word) this.fx.pop(this.pRoom.accel < -3 && b.kind === 'front' ? '급정거 킥!' : word, this.headPos(n), 'hit', big ? 1.15 : 1);
    this.fx.puff(this.v3.set(n.pos.x, f + 0.9, n.pos.y), 8);
    this.fx.landDust(this.v3.set(this.pPos.x, this.body.y + 0.05, this.pPos.y), 6, 1.6);
    if (n.f && !ko) this.witness(false, n);
    else {
      if (n.kind === 'none') this.stats.innocents += 1;
      const how = ({ slide: 'slides', fly: 'flies', both: 'swings', stomp: 'stomps', vehicle: 'rides' } as const)[b.kind as 'slide'];
      if (how) this.stats[how] += 1;
      this.forceAct(n);
      if (n.f) this.knockedOut(n);
    }
    return res;
  }

  private oopsT = 0;
  /** Knocked over without having done anything: a word about it, one at a time. */
  private oops(n: Npc): void {
    if (this.time - this.oopsT < 0.9 && this.time >= this.oopsT) return;
    this.oopsT = this.time;
    this.fx.bubble(OOPS[Math.floor(this.rng() * OOPS.length)], () => this.headPos(n), 1.4);
  }

  /** The last blow a fighter takes. */
  /** Money, there and then. */
  private tip(v: number, at?: THREE.Vector3): void {
    v = Math.round((v * this.mod.money) / 10) * 10;
    if (v <= 0) return;
    this.stats.tips += v;
    this.audio.coin();
    if (!at) return;
    this.fx.pop(`+${thousands(v)}원`, this.v3.copy(at).setY(at.y + 0.3), 'good', 1.05);
    for (let i = 0; i < Math.min(9, 3 + v / 400); i += 1) {
      const a = this.rng() * Math.PI * 2;
      this.fight.motes.icon('won', at.x, at.y, at.z, { vx: Math.cos(a) * 1.3, vy: 2 + this.rng() * 1.6, vz: Math.sin(a) * 1.3, g: 7, life: 0.8, size: 0.12, color: '#ffd24a', spin: 6 });
    }
  }

  private knockedOut(n: Npc): void {
    if (this.mod.leech > 0) this.heal(this.mod.leech);
    if (this.style.rank >= 2) this.stats.style += 1;
    n.f?.onKo?.(n);
    this.zone.down?.(this.api, n);
  }

  /** Health back, in points (the bar holds mod.maxHp of them). */
  private heal(v: number): void {
    this.sleepy = Math.max(0, this.sleepy - (v * 100) / this.mod.maxHp);
  }

  /** Something of the player's own has landed: how it looked. */
  private show(kind: BlowKind): void {
    if (kind === 'vehicle' || kind === 'special' || !this.style.land(kind)) return;
    const r = this.style.rank;
    this.audio.combo(3 + r * 2);
    const e = this.el['style'];
    e.classList.remove('up');
    void e.offsetWidth;
    e.classList.add('up');
    if (r === 3) this.fx.flash(0.22, 160, '#ffe9a8');
  }

  /** Hits in a row, without a long pause and without being hit. */
  private countHit(by = 1): void {
    this.streak += by;
    this.streakT = STREAK_GAP;
    this.stats.streak = Math.max(this.stats.streak, this.streak);
    if (this.streak >= 2) this.audio.combo(this.streak);
  }

  /** Falls in a row at the same place: from the second try on everybody goes a little easier on the player. */
  private readonly falls = { day: '' as DayId | '', at: '', n: 0 };

  /** The next part of the way: a breath. */
  private rest(): void {
    this.fight.mercy = Math.floor(this.fight.mercy / 2);
    if (this.late || this.day === 'inf') return;
    const v = Math.min(30, (this.sleepy * this.mod.maxHp) / 100);
    if (v < 5) return;
    this.heal(v);
    this.audio.coin(3);
    this.fx.pop(`체력 +${Math.round(v)}`, this.headPos(null).add(new THREE.Vector3(0, -0.3, 0)), 'good', 1);
  }

  /** The player takes a blow. False = it did not touch them. */
  private hurtPlayer(dmg: number, dx: number, dz: number, push: number, from: Npc | null): boolean {
    if (this.phase !== 'play' || this.cine.on) return false;
    const steady = push === 0 && dx === 0 && dz === 0; // a drain (an arm lock, noise), not a blow
    const d = (dmg * this.mod.hurt * (1 - 0.15 * this.fight.mercy) * 100) / this.mod.maxHp;
    const by = from ? (from.who ?? from.f?.style ?? from.kind) : 'thing';
    if (steady) {
      this.blows[`${by}~`] = (this.blows[`${by}~`] ?? 0) + d;
      this.sleepy = Math.min(100, this.sleepy + d);
      this.lastFoe = from;
      return true;
    }
    if (this.body.safe || this.hurtSafe > 0 || this.knockT >= 0 || this.knockSafe > 0) return false;
    if (from && this.fight.isOut(from)) return false;
    if (this.mod.lid > 0 && this.lidT <= 0) {
      this.lidT = LID[Math.min(LID.length, this.mod.lid) - 1];
      this.hurtSafe = 0.5;
      this.vm.slap();
      this.audio.clang(1.1);
      this.fx.pop('대앵', this.headPos(null), 'strike', 1.35);
      this.fx.flash(0.22, 90, '#ffe9a8');
      this.feel.addTrauma(0.3);
      return false;
    }
    if (this.pSeat) this.standUp();
    if (this.body.move === 'hang') this.body.release();
    this.sleepy = Math.min(100, this.sleepy + d);
    this.lastFoe = from;
    this.blows[by] = (this.blows[by] ?? 0) + d;
    this.rage += d * 0.9;
    this.hurtT = 1;
    this.load = -1;
    this.axing = false;
    // nobody is hit twice before they know what hit them
    this.hurtSafe = 0.45 + (this.late ? 0 : Math.min(0.5, this.fight.gap * 0.4));
    this.fight.breathe(this.fight.gap * 0.8 + 0.2);
    this.stats.hurt += 1;
    this.style.hurt();
    this.calmT = 0;
    this.streak = 0;
    this.streakT = 0;
    if (this.body.move === 'slide') this.body.set('walk');
    this.pVel.x += dx * push;
    this.pVel.y += dz * push;
    this.hitstop = Math.max(this.hitstop, 0.05);
    this.feel.addTrauma(0.35 + Math.min(0.35, dmg * 0.018));
    this.feel.kickPitch(-0.06);
    this.feel.punchFov(-2.5);
    // the head goes with the blow: to the left when it comes from the right
    this.camRoll = THREE.MathUtils.clamp((-Math.cos(this.camYaw) * dx + Math.sin(this.camYaw) * dz) * 0.14, -0.14, 0.14);
    this.audio.hurt(0.7 + Math.min(0.5, dmg * 0.03));
    const eye = this.camera.position;
    this.fx.burst(this.v3.set(eye.x - dx * 0.55, eye.y - 0.25, eye.z - dz * 0.55), 0.7, 0.03, false);
    if (this.held && this.held.kind !== 'npc') this.throwHeld();
    return true;
  }

  /** The seated player may get up by moving: a seat on the way is only a rest; the last one of the day is pinned by its zone. */
  private mayStand(): boolean {
    return !this.pinned;
  }

  private standUp(): void {
    const s = this.pSeat;
    if (!s) return;
    s.occupant = null;
    this.noSitSeat = s;
    this.pSeat = null;
    this.player.sitting = false;
    this.body.place(this.pRoom, s.aisle.x, s.aisle.y);
    this.syncPlayer();
  }

  /** Swept off their feet: flung along (vx, vz), flat on the back for a moment, then up again. */
  private knockDown(vx: number, vz: number): boolean {
    if (this.phase !== 'play' || this.cine.on || this.knockT >= 0 || this.knockSafe > 0 || this.pSeat) return false;
    if (this.held) this.throwHeld();
    this.autoThrow = -1;
    this.kickWind = 0;
    this.kickTarget = null;
    this.knockT = 0;
    this.body.set('walk');
    this.leg = 'none';
    this.pVel.set(vx, vz);
    this.hitstop = Math.max(this.hitstop, 0.09);
    this.feel.addTrauma(0.75);
    this.feel.punchFov(6);
    this.audio.kickHit(1.2);
    this.fx.burst(this.headPos(null), 0.9, 0.05);
    this.witness(true);
    this.later(KNOCK_FALL * 1000 + 90, () => {
      this.audio.wallThud(0.9);
      this.audio.stars();
      this.feel.addTrauma(0.35);
      this.fx.landDust(this.v3.set(this.pPos.x, this.pRoom.floorAt(this.pPos.x, this.pPos.y) + 0.06, this.pPos.y), 14, 2.4);
    });
    // on the back, looking up
    this.later(KNOCK_FALL * 1000 + 480, () => this.fx.bubble('눈 온다', () => this.headPos(null), 1.1, 'think'));
    return true;
  }

  /** 0 = on their feet, 1 = flat on the back. */
  private knockPose(): number {
    const t = this.knockT;
    if (t < 0) return 0;
    if (t < KNOCK_FALL) return (t / KNOCK_FALL) ** 2;
    const up = (t - KNOCK_FALL - KNOCK_LIE) / KNOCK_RISE;
    return up <= 0 ? 1 : 1 - THREE.MathUtils.smoothstep(up, 0, 1);
  }

  /** Hit by a moving car: up over the roofs, a star like anybody thrown through a window. */
  private launch(n: Npc, vx: number, vz: number): void {
    if (n.outside || n.state === 'gone' || n.state === 'grabbed') return;
    const from = new THREE.Vector3();
    if (n.state === 'flying') from.copy(n.flyPos);
    else from.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + 0.8, n.pos.y);
    n.startFlying(this.v3.set(vx, 5, vz), this.v3b.set(this.rng() * 6 - 3, 0, 11));
    n.flyPos.copy(from);
    n.flyTime = 0;
    n.outside = true;
    n.outsideTimer = 0.9;
    n.data.exitSpeed = 0;
    n.chain = null;
    if (from.distanceTo(this.camera.position) < 22) {
      this.hitstop = Math.max(this.hitstop, 0.06);
      this.slowmo = Math.max(this.slowmo, 0.35);
      this.feel.addTrauma(0.35);
      this.audio.kickHit(1.2);
      this.fx.burst(from, 1.2, 0.05);
      this.fx.pop('쿵', this.v3.copy(from).setY(from.y + 0.9), 'hit', 1.2);
    }
    this.creditVillain(n);
    this.witness(false, n);
  }

  private syncPlayer(): void {
    const r = this.player.root;
    r.position.set(this.pPos.x, this.pSeat ? this.pSeat.pos.y : this.body.y, this.pPos.y);
    r.rotation.set(0, this.pYaw, 0);
    // lean with vehicle acceleration when standing
    const lean = this.pSeat ? 0 : THREE.MathUtils.clamp(-this.pRoom.accel * 0.02, -0.18, 0.18);
    this.player.pose.rotation.x = THREE.MathUtils.lerp(this.player.pose.rotation.x, lean * Math.sin(this.pYaw), 0.2);
    this.player.pose.rotation.z = THREE.MathUtils.lerp(this.player.pose.rotation.z, -lean * Math.cos(this.pYaw), 0.2);
  }

  /** The player walked through a door / portal into another room. */
  private onPlayerRoom(from: Room, to: Room): void {
    this.zone.onRoom?.(this.api, from, to);
  }

  // ---------------------------------------------------------------- one button (a touch screen)

  /** Fingers play: one button for everything (and a little one to jump), the head turns by itself, and a picture that is kind to a battery. */
  private touch = false;
  private readonly thumb: Thumb;
  private readonly neck = new Neck();
  /** The eyes come after the body when 공격 turns it round at once (rad, runs out). */
  private yawLag = 0;
  private readonly task: Task = { verb: 'hit', word: '공격', now: false, mash: false, soon: false, near: 0, free: false };
  /** What the task is an answer to, and what is written in the middle of the picture about it. */
  private danger: Coming | null = null;
  private askNow: Ask | null = null;
  /** Where to go next. */
  private wayTo: THREE.Vector2 | null = null;
  private readonly wayAt = new THREE.Vector2();
  private eyeOn: THREE.Vector3 | null = null;
  private readonly eyeAt = new THREE.Vector3();
  private eyeT = 0;
  /** Seconds the stick has been pushing against something, and how fast the feet really went. */
  private stuckT = 0;
  private wentNow = 0;
  /** Seconds until the gun may go off by itself again. */
  private gunRest = 0;
  private leapt = false;
  /** Seconds the stick has been in use at all. */
  private walked = 0;
  /** How far a finger has turned the view so far (px of a mouse), and whether and for how long it has been shown that it can. */
  private swung = 0;
  private sways = false;
  private swayed = 0;

  private setTouch(on: boolean): void {
    if (on === this.touch) return;
    this.touch = on;
    keyUi.touch = on;
    document.documentElement.classList.toggle('touch', on);
    this.input.glass = on;
    if (on) this.input.captureMouse(false);
    this.fight.glass = on;
    this.loop.minMs = on ? 10.5 : 0; // 120 Hz → 60, 90 Hz stays
    this.quality.sixty = on;
    this.thumb.reset();
    this.neck.reset();
    this.askNow = null;
  }

  private stance(): Stance {
    return { yaw: this.camYaw, pos: this.pPos, room: this.pRoom, stick: this.input.readMove(this.v2), npcs: this.npcs, shots: this.fight.shots, way: this.wayTo, look: this.button !== null, shelf: !!this.button?.ware };
  }

  /** Where the stick sends the feet: what of it steers (Neck) is a bend forward, not a step sideways. */
  private readSteps(out: THREE.Vector2): THREE.Vector2 {
    this.input.readMove(out);
    const k = this.touch ? this.neck.steer : 0;
    if (k > 0) out.set(out.x * (1 - 0.8 * k), out.y > -0.3 ? Math.max(out.y, 0.4 * k) : out.y);
    return out;
  }

  /** Somebody who is after the player stands this near. */
  private foeBy(reach: number): boolean {
    return this.npcs.some((n) => after(n, this.pRoom) && n.pos.distanceTo(this.pPos) < reach);
  }

  /** What the button is for right now. */
  private taskNow(): Task {
    const t = this.task;
    const b = this.body;
    const set = (verb: Verb, word: string, now = false): Task => {
      t.verb = verb;
      t.word = word;
      t.now = now;
      return t;
    };
    t.mash = false;
    t.soon = false;
    t.free = false;
    this.danger = null;
    this.askNow = null;
    if (this.knockT >= 0) return set('hit', '공격');
    const word = this.button?.word.replace(/\{\w+\}/g, '').trim() ?? '';
    if (this.day === 'store') return set('press', word || '담기', word !== '' && !this.button?.ware?.poor);
    if (b.move === 'ride') {
      t.free = true;
      return this.zone.beside?.(this.api) ?? true ? set('hit', '공격', true) : set('jump', '점프');
    }
    if (this.fight.holder) {
      t.mash = true;
      return set('hit', '연타', true);
    }
    if (b.move === 'hang') return set('hit', '공격', this.foeNear(2, 0.45));
    const c = (this.danger = this.fight.coming());
    // (answered already: what is left of it goes by)
    if (c && this.hurtSafe <= c.left + 0.06) {
      const strap = c.ask === 'hang' && b.findRail(STRAP) !== null;
      const ask: Ask = c.ask === 'hang' && !strap ? 'side' : c.ask;
      const feet = b.move === 'walk' || b.move === 'slide';
      if (ask === 'back') {
        this.askNow = ask;
        return set('hit', '반격', true);
      }
      if (ask === 'hit') {
        // from the moment it is announced: hands off, and then once, when the ring is full
        t.soon = !c.open;
        t.near = 1 - (c.left - this.fight.counterWindow) / 0.4;
        this.askNow = ask;
        return set('answer', '반격', true);
      }
      if (feet) {
        this.askNow = ask;
        if (ask === 'jump') {
          t.soon = c.left > HOP;
          t.near = 1 - (c.left - HOP) / 0.4;
          if (t.soon) this.askNow = null;
          return set('jump', '점프', true);
        }
        return ask === 'hang' ? set('hang', '매달리기', true) : ask === 'duck' ? set('duck', '숙이기', true) : set('side', '회피', true);
      }
    }
    // something the place itself asks for
    const z = b.move === 'walk' ? (this.zone.asks?.(this.api) ?? null) : null;
    if (z === 'jump') return set('jump', '점프', true);
    if (z === 'duck') return set('duck', '숙이기', true);
    if (z === 'hang' && b.findRail(STRAP)) return set('hang', '매달리기', true);
    if (this.button && !this.foeBy(LUNGE)) return set('press', word, !this.button.ware?.poor);
    if (this.mayTakeSeat()) return set('press', '앉기', true);
    const n = this.meleeTarget;
    if (n && !n.f && n.pos.distanceTo(this.pPos) < 1.2) {
      if ((n.kind === 'phone' && n.hasPhone) || (n.kind === 'backpack' && n.hasBackpack) || n.snatch) return set('hit', '뺏기', true);
      if (n.isVillain && n.state === 'seated') return set('hit', '던지기', true);
    }
    const f = n?.f;
    const reels = f?.state === 'recover' || f?.state === 'stagger';
    // both arms up against more of the same, or a coat that swallows it: something with more behind it
    if (f?.awake && !reels && (f.cover > 0 || f.armor) && n!.pos.distanceTo(this.pPos) < LUNGE) return set('push', '밀치기', true);
    // the guard is down
    return set('hit', '공격', !!f && reels && (f.guard || f.style === 'boss'));
  }

  /** Once a frame, before the player moves: what the thumb did, and what needs no thumb at all. */
  private updateThumb(real: number, dt: number): void {
    const { thumb, input, body: b } = this;
    const t = this.taskNow();
    // the first times the world waits for it
    if (thumb.update(real, t) && !this.late) this.slowmo = Math.max(this.slowmo, 1);
    if (b.move === 'walk') this.climb(dt);
    this.lastResort(dt);
    // on the strap until it has gone by
    const c = this.danger;
    if (b.move === 'hang') {
      const more = this.fight.coming(true);
      if ((more && more.ask !== 'hit' && more.ask !== 'back') || this.zone.asks?.(this.api) === 'hang') input.keep('jump', 0.35);
    }
    if (input.isHeld('tap') && t.verb === 'hit' && b.move === 'walk') input.keep('hit', real * 1.5);
    // thrown from right in front of them: a press of a moment ago was meant for it
    if (c?.ask === 'back' && c.left < 0.2 && thumb.meant && thumb.rest < 0.32 && this.knockT < 0) {
      thumb.meant = false;
      this.faceFoe();
      input.put('hit');
    }
    // how to walk, and then what to press: shown until it has been done once
    const { classList } = this.el['thumbs'];
    if (this.walked < 0.6 && input.fingers.push > 0.5) {
      this.walked += real;
      if (this.walked >= 0.6) classList.replace('new', 'new2');
    }
    // that the picture can be turned: shown at the first quiet moment to somebody who has not found out by then
    if (this.swung < SWUNG) {
      this.swung += Math.abs(input.look.x);
      const show = this.swung < SWUNG && this.swayed < 7 && this.walked >= 0.6 && !classList.contains('new2') && !this.foeBy(5.5);
      if (show) this.swayed += real;
      if (show !== this.sways) {
        this.sways = show;
        classList.toggle('look', show);
      }
    }
    if (this.knockT >= 0) return;
    // the jump button is the big one while that is about getting off the floor; at any other time it is a jump and nothing else
    if (input.consume('hop')) {
      const early = t.soon && (c?.left ?? 0) > HOP + 0.35;
      if ((t.verb === 'jump' || t.verb === 'hang') && !early) this.press(t.verb, c, thumb.own());
      else input.put('jump');
      return;
    }
    if (!input.consume('tap')) return;
    if (input.fingers.onPicture && this.pickAt()) return;
    classList.remove('new2');
    const lesson = thumb.lesson > 0;
    this.press(thumb.press(), c, lesson);
  }

  /** The thumb wants this done. `lesson`: the world was waiting for it. */
  private press(verb: Verb, c: Coming | null, lesson: boolean): void {
    const { input, body: b } = this;
    if (lesson) this.slowmo = Math.min(this.slowmo, 0.12);
    const left = c?.left ?? 0;
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    // a button that was right is right: nothing that is on its way now hurts any more
    const cover = (sec: number): void => {
      this.hurtSafe = Math.max(this.hurtSafe, Math.min(1.6, sec));
      if (c?.whole && c.n?.f) this.fight.getOut(c.n);
    };
    switch (verb) {
      case 'jump':
        if (b.move !== 'ride') cover(left + 0.45);
        input.put('jump', left + 0.4);
        return;
      case 'hang':
        cover(left + 0.5);
        if (b.hang(fx, fz, STRAP)) input.keep('jump', left + 0.6);
        else input.put('jump', 0.4);
        return;
      case 'side':
        cover(left + 0.45);
        b.dashCool = 0;
        input.put('dash');
        return;
      case 'duck':
        cover(left + 0.4);
        this.swept.clear();
        b.slide(fx, fz);
        this.audio.slide();
        this.feel.punchFov(4);
        return;
      case 'answer':
        this.answer = c?.n ?? null;
        if (this.answer) this.turnTo(this.answer.pos.x - this.pPos.x, this.answer.pos.y - this.pPos.y, 0.3);
        input.put('hit');
        return;
      case 'push':
        this.shove = true;
        this.faceFoe();
        input.put('hit');
        return;
      default:
        if (verb === 'press' && this.mayTakeSeat()) {
          this.sitDown(this.seatTarget!);
          return;
        }
        this.faceFoe();
        input.put('hit');
    }
  }

  private gaze: THREE.Vector3 | null = null;
  private gazeT = 0;
  private readonly ray = new THREE.Raycaster();
  /** Something to take was touched in the picture itself: the eyes go there, and the button is for that then. */
  private pickAt(): boolean {
    if (!this.zone.pick) return false;
    const { at } = this.input.fingers;
    this.ray.setFromCamera(new THREE.Vector2((at.x / this.cssW) * 2 - 1, 1 - (at.y / this.cssH) * 2), this.camera);
    this.gaze = this.zone.pick(this.api, this.ray.ray);
    this.gazeT = 0.7;
    return this.gaze !== null;
  }

  /** A seat that is really free, and nobody about who minds: a press sits down (standing still does too). */
  private mayTakeSeat(): boolean {
    const s = this.seatTarget;
    return s !== null && !s.bench && this.autoSitOn && s !== this.noSitSeat && !this.button && !this.held && !this.pSeat && this.seatKind(s) === 'free' && this.body.move === 'walk' && !this.fight.engaged();
  }

  /** Out of the way of the last thing announced, to whichever side there is room on. */
  private clearOf(): THREE.Vector2 | null {
    const n = this.danger?.n;
    const b = this.body;
    const yaw = n ? Math.atan2(this.pPos.x - n.pos.x, this.pPos.y - n.pos.y) : this.camYaw;
    for (const a of [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) {
      const x = Math.sin(yaw + a);
      const z = Math.cos(yaw + a);
      if (!this.solidAt(this.pPos.x + x * 1.1, this.pPos.y + z * 1.1, b.y + 0.4)) return this.sideV.set(x, z);
    }
    return null;
  }
  private readonly sideV = new THREE.Vector2();

  /** Nothing to walk through there: a wall, or something higher than `y`. */
  private solidAt(x: number, z: number, y: number): boolean {
    const r = this.pRoom;
    if (x < r.minX + 0.2 || x > r.maxX - 0.2 || z < r.minZ + 0.2 || z > r.maxZ - 0.2) return true;
    const floor = r.floorAt(x, z);
    return r.obstacles.some((o) => !o.low && x > o.minX - 0.2 && x < o.maxX + 0.2 && z > o.minZ - 0.2 && z < o.maxZ + 0.2 && floor + (o.top ?? 0.95) > y && floor + (o.base ?? 0) < y + 1);
  }

  /** The stick pushes against something low: over it, or under it, without being asked. */
  private climb(dt: number): void {
    const b = this.body;
    const m = this.readSteps(this.v2);
    if (m.lengthSq() < 0.1 || this.pSeat || this.held || this.knockT >= 0 || this.fight.holder || this.wentNow > 1) {
      this.stuckT = Math.min(0, this.stuckT + dt);
      return;
    }
    this.stuckT += dt;
    if (this.stuckT < 0.12) return;
    const l = m.length();
    const x = (Math.sin(this.camYaw) * m.y - Math.cos(this.camYaw) * m.x) / l;
    const z = (Math.cos(this.camYaw) * m.y + Math.sin(this.camYaw) * m.x) / l;
    const px = this.pPos.x + x * 0.46;
    const pz = this.pPos.y + z * 0.46;
    const floor = this.pRoom.floorAt(px, pz);
    let over = false;
    for (const o of this.pRoom.obstacles) {
      if (o.low || px < o.minX - 0.06 || px > o.maxX + 0.06 || pz < o.minZ - 0.06 || pz > o.maxZ + 0.06) continue;
      const base = floor + (o.base ?? 0) - b.y;
      if (base > 0.74 && base < 1.76) {
        // room to slide through
        this.stuckT = -0.7;
        this.swept.clear();
        b.slide(x, z);
        this.audio.slide();
        return;
      }
      if (base >= 1.76) continue;
      const top = floor + (o.top ?? 0.95) - b.y;
      const thin = o.stand === false && Math.min(o.maxX - o.minX, o.maxZ - o.minZ) <= 0.3;
      if (top <= 0.32) continue;
      if (top > 1.14 || (standTop(o) === null && !thin)) return; // no way over that
      over = true;
    }
    if (!over) return;
    this.stuckT = -0.6;
    this.input.put('jump', 0.34);
  }

  /** The gun needs no button: it goes off by itself when there is no other way out. */
  private lastResort(dt: number): void {
    this.gunRest -= dt;
    if (this.gunRest > 0 || this.sleepy < LAST || this.ammo <= 0 || this.day === 'store' || this.pSeat || this.knockT >= 0 || this.body.move !== 'walk') return;
    let many = 0;
    for (const n of this.npcs) if (after(n, this.pRoom) && n.pos.distanceTo(this.pPos) < 3.4) many += n.f!.guard || n.f!.style === 'boss' ? 2 : 1;
    if (many < 2) return;
    this.gunRest = 9;
    this.showHint('gun-self', '위험하면 저절로 탕', { dur: 3 });
    this.warningShot();
  }

  /** What the finger has turned the view that the eyes have not done yet (px): thirty pictures a second would show every step of it. */
  private readonly glide = new THREE.Vector2();
  /** Two thumbs: see Neck.ts. */
  private turnHead(dt: number): void {
    this.yawLag *= Math.exp(-dt * 17);
    if (Math.abs(this.yawLag) < 0.004) this.yawLag = 0;
    const { neck, body, input } = this;
    if (this.phase !== 'play' || this.pSeat || this.knockT >= 0 || body.move === 'ride' || this.fight.holder) {
      neck.reset();
      input.mayRun = true;
      return;
    }
    this.camYaw += neck.turn(dt, this.stance(), input.fingers.dragging);
    input.mayRun = !neck.near;
    this.gazeT -= dt;
    if (neck.idle === 0 || this.gazeT <= 0) this.gaze = null;
    const ware = this.button?.ware ? this.button.at : null;
    const to = this.gaze ?? ware ?? (neck.near ? null : this.eyeOn);
    if (to && neck.steer === 0 && neck.idle > (this.gaze ? 0.25 : 1)) {
      // on the thing that was touched; and by and by on the one that is nearest to the middle, unless the feet are on their way
      const d = this.v3.copy(to).sub(this.camera.position);
      if (to === ware) d.y -= 0.24;
      const k = 1 - Math.exp(-dt * (this.gaze ? 11 : ware ? 3 : 4.5));
      this.camPitch += (-Math.atan2(d.y, Math.hypot(d.x, d.z)) - this.camPitch) * k;
      if (to !== ware || input.fingers.push < 0.2) this.camYaw += wrap(Math.atan2(d.x, d.z) - this.camYaw) * k;
      return;
    }
    // a thumb never moves quite level: after a while the head comes up again
    if (neck.idle > 0.9 && !this.button) this.camPitch += (0.1 - this.camPitch) * (1 - Math.exp(-dt * 1.5));
  }

  /** 공격 goes to whoever is after the player, beside or behind them too. */
  private faceFoe(): void {
    if (this.pSeat || this.held || this.fight.holder || this.body.move === 'ride') return;
    const s = this.stance();
    const to = this.neck.aim(s, this.meleeTarget);
    if (!to) return;
    const [x, z] = 'person' in to ? [to.pos.x, to.pos.y] : [to.pos.x, to.pos.z];
    this.turnTo(x - this.pPos.x, z - this.pPos.y, 0.62);
  }

  /** The body faces (dx, dz) at once, the eyes a moment later. Less than `slack` (rad) off is good enough. */
  private turnTo(dx: number, dz: number, slack: number): void {
    const a = wrap(Math.atan2(dx, dz) - this.camYaw);
    if (Math.abs(a) < slack) return;
    this.camYaw += a;
    this.pYaw = this.camYaw;
    this.yawLag = wrap(this.yawLag - a);
    this.updateTargets();
  }

  /** Nobody in reach of a kick: at the nearest of them with the whole body, through the air or along the floor. */
  private leap(): boolean {
    const b = this.body;
    if (b.move !== 'walk' || this.kickWind > 0 || this.kickCool > 0) return false;
    const by = this.meleeTarget && this.meleeTarget.pos.distanceTo(this.pPos) < LUNGE ? this.meleeTarget : null;
    // somebody whose feet are off the floor: nothing else gets up there
    const up = by && (by.data.up ?? 0) > 0.5 ? by : null;
    // (whoever hammers away stays where they are)
    if (!up && (by || !this.thumb.meant)) return false;
    const n = up ?? this.neck.leap(this.stance(), LUNGE, LEAP);
    if (!n) return false;
    const dx = n.pos.x - this.pPos.x;
    const dz = n.pos.y - this.pPos.y;
    const d = Math.hypot(dx, dz);
    for (let s = 0.5; s < d - 0.5; s += 0.3) if (this.solidAt(this.pPos.x + (dx / d) * s, this.pPos.y + (dz / d) * s, b.y + 0.34)) return false;
    this.turnTo(dx, dz, 0.05);
    this.swept.clear();
    this.leapt = up !== null || !this.leapt;
    if (this.leapt) {
      b.launch(2.3);
      b.fly(dx, dz, 0);
      this.flew = true;
      this.audio.throwWhoosh(0.9);
      this.feel.punchFov(5);
    } else {
      b.slide(dx, dz);
      this.audio.slide();
      this.feel.punchFov(4);
      this.fx.landDust(this.v3.set(this.pPos.x, b.y + 0.05, this.pPos.y), 8, 2);
    }
    return true;
  }

  // ---------------------------------------------------------------- targeting & actions

  private updateTargets(): void {
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    let best: Npc | null = null;
    let bestScore = Infinity;
    for (const n of this.npcs) {
      if (!n.canInteract || !sameSpace(n.room, this.pRoom)) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz);
      if (d < 0.3 || d > 7.5) continue;
      const cos = (dx * fx + dz * fz) / d;
      if (cos < 0.88) continue;
      const ang = Math.acos(Math.min(1, cos));
      let s = ang * 3 + d * 0.12;
      if (n.isVillain) s *= 0.45;
      if (n.kind === 'none' && n.state === 'seated') s += 0.6;
      if (s < bestScore) {
        bestScore = s;
        best = n;
      }
    }
    this.aimTarget = best;

    // Melee: close and roughly in front of the player body
    const pfx = Math.sin(this.pYaw);
    const pfz = Math.cos(this.pYaw);
    let mBest: Npc | null = null;
    let mScore = Infinity;
    for (const n of this.npcs) {
      if (!n.canInteract || !sameSpace(n.room, this.pRoom)) continue;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz);
      if (d > (n.f || n.lead ? LUNGE + this.mod.reach : 1.2)) continue;
      if (Math.abs(n.room.floorAt(n.pos.x, n.pos.y) - this.body.y) > 1.1) continue;
      const cos = (dx * pfx + dz * pfz) / Math.max(d, 1e-3);
      if (cos < 0.2) continue;
      const s = d - cos * 0.4 + (n.isVillain || n.lead ? -0.3 : 0) + (n.state === 'seated' && n.kind === 'none' ? 0.8 : 0);
      if (s < mScore) {
        mScore = s;
        mBest = n;
      }
    }
    this.meleeTarget = mBest;
    this.button = this.zone.button && !this.held && !this.pSeat ? this.zone.button(this.api) : null;

    // Seat nearby: a free one first; one that is somebody's (or kept for somebody) can be tried too, right up against it
    this.seatTarget = null;
    if (!this.held) {
      let best = Infinity;
      for (const s of this.pRoom.seats) {
        const kind = this.seatKind(s);
        if (!kind) continue;
        const d = Math.hypot(s.pos.x - this.pPos.x, s.pos.z - this.pPos.y);
        const cost = d + (kind === 'free' ? 0 : 1);
        if (d < (kind === 'free' ? 1.0 : 0.62) && cost < best) {
          best = cost;
          this.seatTarget = s;
        }
      }
    }
  }

  /** What sitting down here would be: a free seat, one whose owner is on the floor, a priority seat, or null = no. */
  private seatKind(s: Seat): 'free' | 'taken' | 'priority' | null {
    if (s.occupant !== null) return null;
    if (s.bag) return s.pink ? 'priority' : null;
    return s.reserved ? 'taken' : 'free';
  }

  private updateActions(dt: number): void {
    this.player.lidOpen = 1;
    this.player.browAngry = this.rage > 70 ? 0.6 : 0;

    // --- 공격: one button, the game picks the move
    // a finger that taps the picture means whoever is in reach there
    if (this.input.consume('hit')) this.hit();
    this.kickCool = Math.max(0, this.kickCool - dt);
    this.comboT += dt;
    this.kickBuf -= dt;
    if (this.kickBuf > 0 && this.kickWind <= 0 && this.kickCool <= 0) {
      this.kickBuf = 0;
      this.hit();
    }
    this.stunT = Math.max(0, this.stunT - dt);
    this.updateBag(dt);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.6);
    this.hurtSafe = Math.max(0, this.hurtSafe - dt);
    this.style.update(dt);
    if (this.streakT > 0) {
      this.streakT -= dt;
      if (this.streakT <= 0) this.streak = 0;
    }
    if (this.autoThrow >= 0) {
      this.autoThrow -= dt;
      if (this.autoThrow < 0 && this.held) this.throwHeld();
    }
    this.updateAutoSit(dt);
    this.updateBorrow(dt);
    this.toeT -= dt;
    // --- 부장님 총 (천장 경고사격)
    if (this.input.consume('gun') && this.knockT < 0 && this.day !== 'store') this.warningShot();

    this.gunPose = Math.max(0, this.gunPose - dt * 1.4);
    this.player.gunUp = Math.min(1, this.gunPose * 2);
    this.player.holdUp = this.held?.kind === 'npc' ? 1 : 0;

    // keep the held thing attached
    if (this.held) {
      if (this.held.kind === 'npc') {
        const n = this.held.npc;
        const r = n.person.root;
        if (this.fp) {
          // carried across the top of the view, between the two raised hands
          const hp = this.holdPoint(this.v3);
          r.position.set(hp.x, hp.y - n.person.pose.position.y, hp.z);
        } else r.position.set(this.pPos.x, this.pRoom.floorAt(this.pPos.x, this.pPos.y) + 1.32, this.pPos.y);
        r.rotation.set(0, this.pYaw + Math.PI / 2, 0);
        n.person.pose.rotation.set(0, 0, Math.PI / 2 + Math.sin(this.time * 9) * 0.08);
        n.person.armsUp = 1;
      } else if (this.held.mesh) {
        const hand = this.fp ? this.vm.toWorld(this.camera, 0.2, -0.06, -0.62, this.v3) : this.player.armR.localToWorld(this.v3.set(0, -0.5, 0.12));
        this.held.mesh.position.copy(hand);
        this.held.mesh.rotation.y = this.pYaw;
      }
    }
  }

  private lookAt(n: Npc, p: THREE.Vector2, gain: number): void {
    const dx = p.x - n.pos.x;
    const dz = p.y - n.pos.y;
    const d = Math.hypot(dx, dz) || 1;
    // local +x of a person = (cos yaw, -sin yaw)
    const lx = (dx * Math.cos(n.yaw) - dz * Math.sin(n.yaw)) / d;
    n.person.gaze.set(THREE.MathUtils.clamp(lx * gain * 1.6, -1, 1), 0.1);
  }

  /** Where a carried person hangs (body centre): overhead in third person, up in front of the eyes in first. */
  private holdPoint(out: THREE.Vector3): THREE.Vector3 {
    const room = this.pRoom;
    const fl = room.floorAt(this.pPos.x, this.pPos.y);
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    if (!this.fp) return out.set(this.pPos.x + fx * 0.3, fl + 1.6, this.pPos.y + fz * 0.3);
    let y = this.body.y + EYE_HEIGHT + 0.5;
    if (room.ceil !== null) y = Math.min(y, room.ceil - 0.34);
    return out.set(this.pPos.x + fx * 0.62, y, this.pPos.y + fz * 0.62);
  }

  // ---------------------------------------------------------------- 흘깃보기

  /**
   * The player just hit, threw or shot: people nearby sneak looks at them. The more violence so
   * far, the more people look, the longer and the more openly. Staging only — no gauge, no penalty.
   */
  private witness(loud = false, victim: Npc | null = null): void {
    const v = this.violence;
    const radius = loud ? 12 : Math.min(9, 3.4 + v * 0.9);
    const maxN = loud ? 14 : Math.min(10, 3 + Math.floor(v * 1.3));
    const bold = THREE.MathUtils.clamp((v - 2.2) / 4, 0, 1);
    const dur = Math.min(6, 2 + v * 0.55) + (loud ? 1.2 : 0);
    const seen: { n: Npc; d: number }[] = [];
    for (const n of this.npcs) {
      if (n === victim || !sameSpace(n.room, this.pRoom) || n.isVillain) continue;
      if (!(n.state === 'stand' || n.state === 'walk' || n.state === 'seated' || n.state === 'attention')) continue;
      const d = Math.hypot(n.pos.x - this.pPos.x, n.pos.y - this.pPos.y);
      if (d < radius) seen.push({ n, d });
    }
    seen.sort((a, b) => a.d - b.d);
    for (let i = 0; i < seen.length && i < maxN; i += 1) {
      const { n, d } = seen[i];
      if (n.glanceT <= 0) {
        n.glanceDelay = 0.1 + i * 0.05 + d * 0.035;
        n.glancePhase = this.rng() * 0.4;
      }
      n.glanceT = Math.max(n.glanceT, dur * (0.75 + this.rng() * 0.5));
      n.glanceBold = Math.min(1, Math.max(n.glanceBold, bold * (0.6 + this.rng() * 0.7)));
      if (n.state === 'stand' && n.kind === 'none' && d < 1.8) n.backOff = 0.34;
    }
  }

  private updateGlance(n: Npc, dt: number): void {
    const p = n.person;
    if (n.glanceT <= 0) {
      // back to minding their own business
      if (n.kind === 'none') p.gaze.lerp(this.v2b.set(0, p.look.phone ? -0.9 : -0.4), Math.min(1, dt * 2));
      return;
    }
    if (n.glanceDelay > 0) {
      n.glanceDelay -= dt;
      return;
    }
    n.glanceT -= dt;
    if (n.glanceT <= 0 || !(n.state === 'stand' || n.state === 'walk' || n.state === 'seated' || n.state === 'attention')) {
      n.glanceT = 0;
      n.glanceBold = 0;
      n.avertT = 0;
      n.backOff = 0;
      p.worry = 0;
      p.headTurn = 0;
      if (n.data.fakePhone) {
        p.phoneUp = false;
        n.data.fakePhone = 0;
      }
      return;
    }
    n.glancePhase += dt;
    const dx = this.pPos.x - n.pos.x;
    const dz = this.pPos.y - n.pos.y;
    const d = Math.hypot(dx, dz) || 1;
    const c = Math.cos(n.yaw);
    const sn = Math.sin(n.yaw);
    const lx = (dx * c - dz * sn) / d; // + = toward the character's left
    const lz = (dx * sn + dz * c) / d; // + = in front of them
    const side = lx >= 0 ? 1 : -1;
    const headY = p.root.position.y + (n.state === 'seated' ? 1.0 : 1.4 * p.look.height);
    const gy = THREE.MathUtils.clamp(((this.camera.position.y - headY) / d) * 1.8, -0.8, 0.9);
    // Is the player looking straight at me? Then I was never looking.
    const facing = (-dx * Math.sin(this.camYaw) - dz * Math.cos(this.camYaw)) / d;
    const bold = n.glanceBold;
    if (facing > 0.955 && d < 6 && bold < 0.7 && n.avertT <= 0 && this.phase === 'play') n.avertT = 0.6 + (1 - bold) * 0.5;
    n.avertT -= dt;
    const cycle = 1.15 + (1 - bold) * 0.5;
    const peeking = bold >= 0.7 || n.glancePhase % cycle < 0.62 + bold * 0.5;
    if (n.avertT > 0) {
      // caught: eyes drop to the phone or the floor, anywhere but the player
      p.gaze.set(-side * 0.5, -0.9);
      p.worry = 1;
      p.headTurn = -side * 0.14;
      p.sweatAmount = Math.max(p.sweatAmount, 0.75);
      if (p.phoneMesh && n.kind === 'none' && !p.phoneUp) {
        p.phoneUp = true;
        n.data.fakePhone = 1;
      }
    } else if (peeking) {
      // the head barely moves, the pupils roll over to the player
      p.gaze.set(lz < 0 ? side : THREE.MathUtils.clamp(lx * 2, -1, 1), gy);
      p.worry = 0.8;
      p.headTurn = bold * THREE.MathUtils.clamp(Math.atan2(lx, Math.max(0.25, lz)), -0.6, 0.6);
      if (d < 2.8) p.sweatAmount = Math.max(p.sweatAmount, 0.5);
    } else {
      p.gaze.set(0, -0.5);
      p.worry = 0.45;
      p.headTurn = 0;
    }
    // half a step away
    if (n.backOff > 0 && n.state === 'stand') {
      const step = Math.min(n.backOff, dt * 1.6);
      n.backOff -= step;
      n.pos.x -= (dx / d) * step;
      n.pos.y -= (dz / d) * step;
      p.walkAmount = 0.5;
      p.walkPhase += dt * 9;
    }
    // they talk about somebody who has been hitting people, not about somebody in the wrong seat
    if (bold > 0.3 && this.violence > 2.2 && !this.borrow && n.kind === 'none' && n.bubbleCooldown <= 0 && this.rng() < dt * 0.22) {
      n.bubbleCooldown = 8;
      this.fx.bubble(VIOLENCE_MURMUR[Math.floor(this.rng() * VIOLENCE_MURMUR.length)], () => this.headPos(n), 1.6, 'think');
    }
  }

  /** What a villain does once taught (by hand or 부장님 총). */
  private complyAction(n: Npc): void {
    if (n.zone?.comply) {
      n.zone.comply(this.api, n);
      return;
    }
    // out of the way, to wherever the place has room for them
    n.hasPhone = false;
    n.person.phoneUp = false;
    n.target = n.room.takeSlot?.(n.pos.x, n.pos.y) ?? null;
    if (n.target && (n.state === 'stand' || n.state === 'attention')) n.state = 'walk';
  }

  /**
   * 공격. No aiming and no holding: the press lands at once and what happens depends on who is in front.
   *  - something to take (speakerphone, backpack, what a zone put in their hands): snatched and flung away in one go
   *  - a villain sitting down, or anyone while 각성: lifted and thrown
   *  - anyone else standing in reach: kicked
   *  - a button in the middle of the view: pressed
   *  - nobody: the kick meets whatever solid thing is there (car, wall, window), or swings at air
   */
  private hit(): void {
    if (this.knockT >= 0) return;
    if (this.day === 'store') {
      // nobody kicks anything here
      if (!this.button) return;
      this.vm.grab();
      this.zone.press?.(this.api, this.button.at);
      return;
    }
    if (this.body.move === 'ride' && this.zone.onHit?.(this.api)) return;
    // an answer is one press at the right moment, not one of many
    // whoever is being shown how may have been hammering away until now
    const clean = this.sinceHit > CLEAN_PRESS || this.lesson.t > 0;
    this.sinceHit = 0;
    if (this.fight.struggle()) return;
    if (this.held) {
      this.autoThrow = -1;
      this.throwHeld();
      return;
    }
    const b = this.body;
    // timing first: a blow about to land, then a thing on its way through the air
    const sure = this.answer && this.fight.answers(this.answer) ? this.answer : null;
    this.answer = null;
    const foe = sure ?? (clean ? this.fight.counterable() : null);
    if (foe) {
      this.counter(foe);
      return;
    }
    if (this.fight.returnShot()) {
      this.swing(this.rng() < 0.5 ? 'left' : 'front', 0.32, 0.2);
      this.trick('return');
      this.countHit();
      return;
    }
    if (b.move === 'slide' || b.move === 'fly' || b.move === 'dash' || b.move === 'ride') return;
    if (this.stunT > 0.1) return;
    if (b.move === 'hang') {
      this.trick('both');
      this.startKick(ATTACKS.both, null);
      b.swingV += 1.4;
      return;
    }
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    if (b.move === 'air') {
      if (!b.airKick || this.axing) return;
      // somebody right under the nose: down on them with the heel. Further off: through the air at them
      if (this.foeNear(1.4, 0.1)) {
        this.axing = true;
        b.airKick = false;
        b.vy = Math.min(b.vy, 1.2);
        b.vel.multiplyScalar(0.6);
        this.swing('axe', 0.5);
        this.audio.swish();
        this.feel.kickPitch(-0.1);
        return;
      }
      this.swept.clear();
      b.fly(fx, fz, this.camPitch);
      this.flew = true;
      this.audio.throwWhoosh(0.9);
      this.feel.punchFov(5);
      return;
    }
    if (this.button && !(this.touch && this.foeNear(LUNGE, -1))) {
      this.vm.grab();
      this.zone.press?.(this.api, this.button.at);
      return;
    }
    const n = this.meleeTarget;
    const near = n !== null && Math.hypot(n.pos.x - this.pPos.x, n.pos.y - this.pPos.y) < 1.2;
    if (n && near && !n.f) {
      const takes = (n.kind === 'phone' && n.hasPhone) || (n.kind === 'backpack' && n.hasBackpack && !!n.person.backpackMesh) || !!n.snatch;
      const lifts = n.isVillain && (n.state === 'seated' || this.awaken > 0);
      if (takes || lifts) {
        this.grab(n);
        const got = this.held as { kind: string } | null;
        if (got) this.autoThrow = got.kind === 'npc' ? 0.22 : 0.14;
        return;
      }
    }
    if (this.touch && this.leap()) return;
    // at a run the kick is a slide
    if (b.move === 'walk' && this.input.running && this.pVel.length() > 4 && this.kickWind <= 0) {
      this.swept.clear();
      b.slide(this.pVel.x, this.pVel.y);
      this.audio.slide();
      this.feel.punchFov(4);
      this.fx.landDust(this.v3.set(this.pPos.x, b.y + 0.05, this.pPos.y), 8, 2);
      return;
    }
    this.kick();
  }

  /** The solid thing right in front of the shoe, if any. */
  private solidAhead(): SolidHit | null {
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    let room = this.pRoom;
    for (let s = 0.2; s <= LEG; s += 0.04) {
      const x = this.pPos.x + fx * s;
      const z = this.pPos.y + fz * s;
      const floor = room.floorAt(x, z);
      const side = wallCrossed(room, x, z, 0);
      if (side) {
        const o = openingAt(room, side, x, floor + 0.7, z, false);
        if (o?.next && (o.kind === 'door' || o.kind === 'portal')) room = o.next;
        else {
          // looking at a window (not down at the panel under it): that is what gets hit
          const a = side === 'minZ' || side === 'maxZ' ? x : z;
          const pane = this.camPitch < 0.5 ? (room.openings.find((q) => q.side === side && q.kind === 'pane' && a > q.from && a < q.to) ?? null) : null;
          const stuff: Stuff = pane ? 'glass' : 'wall';
          const door = room.openings.some((q) => q.side === side && q.kind === 'door' && a > q.from - 0.1 && a < q.to + 0.1);
          return { x, z, floor, stuff, room, side, box: null, pane, door };
        }
      }
      for (const b of room.obstacles) {
        if (this.body.y > floor + (b.top ?? 0.95) - 0.1 || (b.base ?? 0) > this.body.y - floor + 1.4) continue;
        if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return { x, z, floor, stuff: b.stuff ?? 'metal', room, side: null, box: b, pane: null, door: false };
      }
    }
    return null;
  }

  /** A kick at a thing instead of a person: it sounds like what it is made of, and whoever it belongs to answers. */
  private kickSolid(h: SolidHit): void {
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const at = new THREE.Vector3(h.x - fx * 0.08, h.floor + 0.8, h.z - fz * 0.08);
    const pop = (text: string, scale = 0.9) => this.fx.pop(text, at.clone().setY(at.y + 0.45), 'hit', scale);
    this.hitstop = Math.max(this.hitstop, 0.035);
    this.feel.kickPitch(0.06);
    this.feel.addTrauma(0.26);
    this.feel.punchFov(1.2);
    this.fx.burst(at, 0.6, 0.02, false);
    this.fx.puff(at, 5);
    this.witness();
    if (h.box?.onKick) {
      h.box.onKick(fx, fz, this.power());
      return;
    }
    switch (h.stuff) {
      case 'glass':
        if (h.pane?.pane && h.pane.pane.broken <= 0 && h.side) {
          const nrm = wallNormal(h.side);
          const wall = h.room[h.side];
          this.breakPane(h.pane.pane);
          this.fx.shards(at.clone().setY(1.4), new THREE.Vector3(nrm.x, 0, nrm.z), 40);
          this.fx.paneCrack((h.pane.from + h.pane.to) / 2, (h.pane.y0 + h.pane.y1) / 2, wall - nrm.z * 0.01, h.pane.to - h.pane.from, h.pane.y1 - h.pane.y0);
          this.audio.glass();
          pop('와장창!', 1.2);
          this.violence += 1;
          return;
        }
        this.audio.clang(0.6);
        pop('텅');
        return;
      case 'car':
        this.audio.clang(1);
        pop('깡', 1.1);
        return;
      case 'bus':
        this.audio.wallThud(0.9);
        pop('쾅', 1.1);
        return;
      case 'gate':
        this.audio.clang(0.7);
        this.audio.gate(0.6);
        pop('덜컹');
        return;
      case 'metal':
        this.audio.clang(0.9);
        pop('깡');
        break;
      case 'wood':
        this.audio.wallThud(0.6);
        pop('퍽');
        // the snow comes off the branches
        if ((h.box?.top ?? 0) > 2) {
          const cx = h.box ? (h.box.minX + h.box.maxX) / 2 : h.x;
          const cz = h.box ? (h.box.minZ + h.box.maxZ) / 2 : h.z;
          this.fx.snowfall(new THREE.Vector3(cx, h.floor + 3.2, cz));
          this.later(260, () => this.fx.pop('후두둑', new THREE.Vector3(cx, h.floor + 2.1, cz), 'small', 0.9));
        }
        return;
      case 'snow':
        this.audio.footstep('snow', 1.4);
        this.fx.landDust(at.clone().setY(h.floor + 0.3), 16, 2.6);
        pop('푹');
        return;
      case 'seat':
        this.audio.bump();
        pop('툭', 0.8);
        return;
      default:
        this.audio.wallThud(0.8);
        pop('쿵');
    }
    // walls and iron posts kick back
    if (this.toeT <= 0) {
      this.toeT = 14;
      this.later(420, () => this.fx.bubble('아 발가락', () => this.headPos(null), 1.2, 'think'));
    }
  }

  /** Sitting is automatic: stand still by a free seat for a moment. */
  private updateAutoSit(dt: number): void {
    if (this.noSitSeat && Math.hypot(this.noSitSeat.pos.x - this.pPos.x, this.noSitSeat.pos.z - this.pPos.y) > 1.6) this.noSitSeat = null;
    const seat = this.seatTarget;
    this.sinceHit += dt;
    const kind = seat ? this.seatKind(seat) : null;
    const kept = (kind === 'priority' && this.priorityTried) || (kind === 'taken' && this.takenTried);
    const ok = this.autoSitOn && this.sinceHit > 1.2 && !this.fight.engaged() && this.phase === 'play' && !this.pSeat && !this.held && seat && !kept && seat !== this.noSitSeat && this.pVel.lengthSq() < 0.25 && this.kickWind <= 0 && this.knockT < 0 && this.body.move === 'walk'
      // leaning on the keys against something is not standing still
      && this.input.readMove(this.v2).lengthSq() < 0.02;
    if (!ok) {
      this.sitWait = 0;
      return;
    }
    this.sitWait += dt;
    if (this.sitWait >= (kind === 'free' ? AUTO_SIT : AUTO_SIT + 0.3)) {
      this.sitWait = 0;
      this.sitDown(seat);
    }
  }

  private grab(n: Npc): void {
    // Snatch the offending object first; otherwise lift the person.
    if (n.kind === 'phone' && n.hasPhone) {
      n.hasPhone = false;
      n.person.phoneUp = false;
      if (n.person.phoneMesh) n.person.phoneMesh.visible = false;
      const m = toyMesh([[new THREE.BoxGeometry(0.08, 0.15, 0.02), '#2f4a72', 0.4]]);
      this.scene.add(m);
      this.held = { kind: 'phone', npc: n, mesh: m };
      this.fx.pop('뺏음!', this.headPos(n), 'snap', 0.8);
      this.heldBubble = this.fx.bubble('야 내 폰!', () => this.headPos(n), 1.8, 'loud');
      this.snatchFeel(n);
      return;
    }
    if (n.kind === 'backpack' && n.hasBackpack && n.person.backpackMesh) {
      n.hasBackpack = false;
      n.person.backpackMesh.visible = false;
      const m = n.person.backpackMesh.clone();
      m.visible = true;
      this.scene.add(m);
      this.held = { kind: 'backpack', npc: n, mesh: m };
      this.fx.pop('쑥!', this.headPos(n), 'snap', 0.8);
      this.fx.bubble('어 제 가방요', () => this.headPos(n), 1.6, 'loud');
      this.snatchFeel(n);
      return;
    }
    if (n.snatch) {
      const s = n.snatch;
      n.snatch = null;
      this.scene.attach(s.mesh);
      this.held = { kind: 'item', npc: n, mesh: s.mesh };
      this.fx.pop('쑥!', this.headPos(n), 'snap', 0.8);
      this.snatchFeel(n);
      return;
    }
    if (n.state === 'seated' && n.kind === 'none') {
      this.fx.bubble('앉은 사람은 봐준다', () => this.headPos(n), 1.3, 'think');
      return;
    }
    if (n.seat) {
      n.seat.occupant = null;
      n.seat = null;
    }
    n.state = 'grabbed';
    n.person.sitting = false;
    this.held = { kind: 'npc', npc: n, mesh: null };
    this.fx.pop('번쩍!', this.headPos(n), 'snap', 0.9);
    this.heldBubble = this.fx.bubble('어어 잠깐만요', () => this.headPos(n), 1.6, 'loud');
    // Feel: the victim stretches as they are yanked up, the player dips under the weight
    this.audio.grab();
    this.vm.grab();
    this.feel.kickPitch(-0.05);
    this.witness(false, n);
    this.feel.punch(n.person.root, 0.8, 1.3, 0.8, { hold: 0.04, dur: 0.4, freq: 4.2, decay: 10 });
    this.feel.punch(this.player.root, 1.08, 0.88, 1.08, { dur: 0.3, freq: 4, decay: 11 });
    this.feel.punchFov(1.5);
    this.fx.landDust(this.v3.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + 0.05, n.pos.y), 6, 1.4);
  }

  private throwHeld(): void {
    const h = this.held;
    if (!h) return;
    this.held = null;
    this.heldBubble?.end();
    this.heldBubble = null;
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const power = this.awaken > 0 ? 1.5 : 1;
    if (h.kind === 'npc') {
      const n = h.npc;
      const hp = this.holdPoint(new THREE.Vector3());
      n.pos.set(hp.x, hp.z);
      n.room = this.pRoom;
      n.startFlying(this.v3.set(fx * 7.5 * power, 1.6, fz * 7.5 * power), this.v3b.set(this.rng() * 6 - 3, this.rng() * 2, 8 + this.rng() * 4));
      n.flyPos.copy(hp);
      this.vm.throwNow();
      this.feel.kickPitch(-0.07);
      n.flyTime = 0;
      n.chain = { count: 0, striked: false };
      this.fx.pop('으랏차!', this.headPos(n), 'hit', 0.9);
      // Feel: release = FOV punch + heave lunge + stretch along the throw
      this.audio.throwWhoosh(power);
      this.feel.punchFov(3.2 * power);
      this.feel.addTrauma(0.12);
      this.leanNow = 0.3;
      this.squashAlong(n, fx, fz, 1.3, 0.03);
      this.feel.punch(this.player.root, 0.94, 1.1, 0.94, { dur: 0.3, freq: 4, decay: 11 });
      this.fx.burst(this.v3.set(this.pPos.x + fx * 0.45, 1.75, this.pPos.y + fz * 0.45), 0.55, 0.02);
      this.forceAct(n);
    } else if (h.mesh) {
      const pos = h.mesh.position.clone();
      this.flyingItems.push({
        mesh: h.mesh,
        pos,
        vel: new THREE.Vector3(fx * 9 * power, 3.5, fz * 9 * power),
        spin: new THREE.Vector3(9, 5, 7),
        life: 3,
        outside: false,
        room: this.pRoom,
      });
      this.audio.throwWhoosh(0.7);
      this.feel.punchFov(2 * power);
      this.leanNow = 0.22;
      this.vm.throwNow();
      this.feel.kickPitch(-0.05);
      this.witness(false, h.npc);
      const n = h.npc;
      if (!n.resolved) {
        n.resolved = true;
        this.forceCount += 1;
        this.rage = Math.max(0, this.rage - 10);
        this.violence += 1;
        this.complyAction(n);
      }
    }
  }

  /** Somebody to hit within `reach` metres, in front of the player (cos of the half-angle). */
  private foeNear(reach: number, cos: number): boolean {
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    return this.npcs.some((n) => {
      if (!n.canInteract || !n.isVillain || !sameSpace(n.room, this.pRoom)) return false;
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz) || 1e-3;
      return d < reach && (dx * fx + dz * fz) / d > cos;
    });
  }

  /** What 공격 is right now: where the player is going, how often it was pressed, how near they stand. */
  private pickAttack(n: Npc | null): Attack {
    const m = this.input.readMove(this.v2);
    // with nobody there it is a kick at the air, whichever way the feet go
    if (n) {
      // (a thumb says so: see taskNow)
      if (this.shove) {
        this.shove = false;
        this.comboStep = -1;
        this.butt = !this.butt;
        return this.butt ? ATTACKS.push : ATTACKS.hookR;
      }
      if (m.y < -0.45) {
        this.comboStep = -1;
        return ATTACKS.mule;
      }
      if (Math.abs(m.x) > 0.6 && m.y < 0.45) {
        this.comboStep = Math.min(this.comboStep + 1, ROW - 2);
        return m.x < 0 ? ATTACKS.hookL : ATTACKS.hookR;
      }
    }
    this.comboStep = this.comboT < COMBO_GAP ? (this.comboStep + 1) % ROW : 0;
    switch (this.comboStep) {
      case 0:
        return ATTACKS.front;
      case 1:
        return ATTACKS.jab;
      case 2:
        return ATTACKS.cross;
      case 3:
        if (n && m.y > 0.45) {
          this.comboStep = -1;
          return ATTACKS.push;
        }
        this.butt = !this.butt;
        return this.butt ? ATTACKS.knee : ATTACKS.head;
      default:
        return ATTACKS.spin;
    }
  }
  private butt = false;
  /** The next blow is one that gets past two arms. */
  private shove = false;
  /** The button said 반격, and this is who for. */
  private answer: Npc | null = null;

  /** 공격 held down: the bag goes up over the shoulder; let go, and it comes round. */
  private updateBag(dt: number): void {
    const may = this.input.isHeld('hit') && this.day !== 'store' && this.body.move === 'walk' && !this.held && !this.fight.holder && !this.pSeat && this.knockT < 0 && !this.button && this.stunT <= 0;
    if (this.load < 0) {
      if (may && this.kickWind <= 0 && this.kickCool <= 0 && this.leg === 'none') this.load = 0;
      return;
    }
    if (may) {
      const was = this.load;
      this.load += dt;
      if (was < BAG_UP && this.load >= BAG_UP) this.audio.zip();
      if (was < BAG_FULL && this.load >= BAG_FULL) {
        this.audio.ting();
        this.feel.punchFov(1.5);
      }
      return;
    }
    const t = this.load;
    this.load = -1;
    if (t < BAG_MIN || this.input.isHeld('hit') || this.body.move !== 'walk' || this.stunT > 0) return;
    const k = Math.min(1, (t - BAG_MIN) / (BAG_FULL - BAG_MIN));
    this.sinceHit = 0;
    this.comboStep = -1;
    this.bagK = k;
    this.startKick(ATTACKS.bag, this.meleeTarget);
    this.audio.throwWhoosh(0.8 + 0.5 * k);
    this.pVel.x += Math.sin(this.camYaw) * (1.5 + 2.5 * k);
    this.pVel.y += Math.cos(this.camYaw) * (1.5 + 2.5 * k);
  }
  private bagK = 0;

  private kick(): void {
    if (this.kickWind > 0 || this.kickCool > 0) {
      this.kickBuf = 0.18;
      return;
    }
    const n = this.meleeTarget;
    const c = this.pickAttack(n);
    if (!n && !c.area) {
      const solid = this.solidAhead();
      if (solid) {
        this.comboT = 0;
        this.kickCool = 0.24;
        this.comboStep = 0;
        this.swing('front', 0.34, 0.1);
        this.kickSolid(solid);
        return;
      }
    }
    this.startKick(c, n);
    if (c.go) {
      // near enough to touch first: a hook goes round them, a kick to the rear leaves only once it has landed
      const far = n ? Math.hypot(n.pos.x - this.pPos.x, n.pos.y - this.pPos.y) - 1.1 : 0;
      const near = Math.max(0, Math.min(8, far / c.wind));
      this.moveBy(c.kind === 'mule' ? near : Math.max(c.go[0], near), c.go[1]);
      if (c.go[1]) this.camRoll = Math.sign(c.go[1]) * 0.07;
    } else if (n) {
      // a step into it, if they are a little too far
      const dx = n.pos.x - this.pPos.x;
      const dz = n.pos.y - this.pPos.y;
      const d = Math.hypot(dx, dz);
      if (d > 1.02) {
        const v = Math.min(9, (d - 0.88) / c.wind);
        this.pVel.set((dx / d) * v, (dz / d) * v);
      }
    }
  }

  /** The body thrown forward (+) and to the right (+) of the view, m/s. */
  private moveBy(forward: number, right: number): void {
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    this.pVel.set(fx * forward - fz * right, fz * forward + fx * right);
  }

  /** The leg goes out: anticipation for `wind` seconds, then contact (from feelPre). */
  private startKick(c: Attack, n: Npc | null): void {
    if (this.kickWind > 0 || this.kickCool > 0) {
      this.kickBuf = 0.18;
      return;
    }
    this.kickNow = c;
    this.kickTarget = n;
    this.kickWind = c.wind;
    this.player.kick = 1;
    this.swing(c.leg, c.dur);
    this.audio.swish();
    if (c.kind === 'punch') this.feel.kickPitch(-0.03);
    else if (c.kind === 'head') this.feel.kickPitch(0.2); // chin up, then down on them
    else this.feel.kickPitch(n || c.leg !== 'front' ? -0.12 : -0.07); // the view dips as the leg comes up
  }

  /** The moment the foot arrives. */
  private kickLands(): void {
    const c = this.kickNow;
    this.kickCool = c.cool;
    this.comboT = 0;
    if (c.kind === 'head') this.feel.kickPitch(-0.3);
    if (c.area) {
      const [reach, cos] = c.area;
      const more = c.kind === 'both' ? 1 + Math.min(0.3, Math.abs(this.body.swingV) * 0.06) : 1;
      if (this.meleeTarget || this.foeNear(reach, cos)) this.trick(c.kind);
      this.areaBlow(c.kind, reach, cos, c.kind === 'bag' ? c.dmg * (1 + this.bagK) : c.dmg, this.power(c.kind) * more, c.kind === 'bag' && this.bagK > 0.96);
      return;
    }
    const n = this.kickTarget ?? this.meleeTarget;
    this.kickTarget = null;
    if (n) {
      this.kickContact(n);
      if (c.kind === 'mule' && c.go) this.moveBy(c.go[0], 0);
    } else {
      // a swing at nothing still kicks the view, at 30 % of a hit; no penalty
      this.audio.whoosh();
      this.feel.addTrauma(0.3 * MISS_KICK);
    }
  }

  /** The kick lands: launch + the whole impact stack on one frame. */
  private kickContact(n: Npc): void {
    const dx = n.pos.x - this.pPos.x;
    const dz = n.pos.y - this.pPos.y;
    const d = Math.hypot(dx, dz);
    if (d > 1.75 + this.mod.reach || !n.canInteract || !this.npcs.includes(n)) {
      this.audio.whoosh(); // target got away during the wind-up
      return;
    }
    const { kind, dmg } = this.kickNow;
    this.trick(kind);
    this.strike(n, { kind, dx: Math.sin(this.pYaw), dz: Math.cos(this.pYaw), dmg: dmg * this.worth(kind, n) }, this.power(kind));
  }

  /**
   * Volume-preserving squash (amount < 1) or stretch (amount > 1) of a person along a
   * world direction, held for `hold` seconds and then wobbling back to rest.
   */
  private squashAlong(n: Npc, dx: number, dz: number, amount: number, hold: number): void {
    const root = n.person.root;
    const c = Math.cos(root.rotation.y);
    const s = Math.sin(root.rotation.y);
    const len = Math.hypot(dx, dz) || 1;
    // world direction → root-local (local +x = (cos yaw, -sin yaw))
    const lx = (dx * c - dz * s) / len;
    const lz = (dx * s + dz * c) / len;
    const perp = 1 / Math.sqrt(amount);
    this.feel.punch(root, perp + (amount - perp) * lx * lx, perp, perp + (amount - perp) * lz * lz, { hold, dur: 0.45, freq: 3.4, decay: 8 });
  }

  /** Small-object snatch feedback (phone / backpack). */
  private snatchFeel(n: Npc): void {
    this.audio.snatch();
    this.vm.grab();
    this.witness(false, n);
    this.feel.punch(n.person.root, 1.1, 0.86, 1.1, { dur: 0.3, freq: 5, decay: 11 });
    this.feel.punchFov(1);
    this.fx.burst(this.headPos(n).sub(this.v3b.set(0, 0.55, 0)), 0.45, 0.02, false);
  }

  private dropPhone(n: Npc): void {
    n.hasPhone = false;
    n.person.phoneUp = false;
    if (n.person.phoneMesh) n.person.phoneMesh.visible = false;
    const m = toyMesh([[new THREE.BoxGeometry(0.08, 0.15, 0.02), '#2f4a72', 0.4]]);
    this.scene.add(m);
    this.flyingItems.push({ mesh: m, pos: this.headPos(n), vel: new THREE.Vector3(0, 4, 0.5), spin: new THREE.Vector3(12, 4, 6), life: 2.5, outside: false, room: n.room });
  }

  private dropBackpack(n: Npc): void {
    if (!n.person.backpackMesh) return;
    n.hasBackpack = false;
    n.person.backpackMesh.visible = false;
    const m = n.person.backpackMesh.clone();
    m.visible = true;
    this.scene.add(m);
    this.flyingItems.push({ mesh: m, pos: this.headPos(n).sub(this.v3b.set(0, 0.4, 0)), vel: new THREE.Vector3(0, 3, -1), spin: new THREE.Vector3(6, 3, 2), life: 2.5, outside: false, room: n.room });
  }

  private forceAct(n: Npc): void {
    this.violence += 1;
    this.witness(false, n);
    if (n.kind !== 'none' && !n.resolved) {
      n.resolved = true;
      this.forceCount += 1;
      if (!aside(this.day)) this.camp.meet(pageKey(n.kind, n.who));
      this.rage = Math.max(0, this.rage - 9);
    } else if (n.kind === 'none') {
      // hitting innocent passengers: they are offended, rage relief is small
      this.rage = Math.max(0, this.rage - 2);
      this.violence += 1;
    }
  }

  /** While the shot is dealt out: those it hits do not shake the view as well. */
  private shooting = false;
  private warningShot(): void {
    if (this.ammo <= 0) {
      this.fx.pop('찰칵', this.headPos(null), 'small', 0.7);
      return;
    }
    this.ammo -= 1;
    // one more blow in the middle of it all: no film of it, and none of whoever goes over last because of it
    this.cutAt = this.time;
    this.gunPose = 1.2;
    const room = this.pRoom;
    const fl = room.floorAt(this.pPos.x, this.pPos.y);
    const ceilY = room.ceil;
    const hand = this.fp ? this.vm.muzzle(this.camera, this.v3) : this.v3.set(this.pPos.x, fl + 2.15, this.pPos.y);
    if (room.ceil !== null) hand.y = Math.min(hand.y, room.ceil - 0.12);
    this.fx.muzzle(hand);
    if (ceilY !== null) this.fx.dust(this.v3b.set(this.pPos.x + Math.sin(this.camYaw) * 1.4, ceilY - 0.07, this.pPos.y + Math.cos(this.camYaw) * 1.4), 26, 1.1);
    if (this.fp) this.shout('탕!', 0.3, 1.4);
    else this.fx.pop('탕!', hand.clone().add(new THREE.Vector3(0, 0.1, 0)), 'gun', 1.4);
    this.audio.gun();
    this.hitstop = 0.12;
    // Feel: recoil, white flash, slow ceiling flakes, a mark on the ceiling
    const ceilX = this.pPos.x + Math.sin(this.camYaw) * 1.4;
    const ceilZ = this.pPos.y + Math.cos(this.camYaw) * 1.4;
    this.feel.addTrauma(0.5);
    this.feel.punchFov(3.5);
    this.feel.kickPitch(this.fp ? 0.08 : 0.022); // the muzzle jumps; whoever it was meant for stays in view
    this.gunRecoil = 1;
    this.leanNow = -0.16;
    this.feel.punch(this.player.root, 1.07, 0.88, 1.07, { hold: 0.05, dur: 0.35, freq: 4, decay: 10 });
    this.fx.flash(0.5, 130);
    if (ceilY !== null) {
      this.fx.debris(this.v3b.set(ceilX, ceilY - 0.05, ceilZ), 18);
      this.fx.ceilingMark(this.v3b.set(ceilX, ceilY - 0.012, ceilZ));
    }
    if (this.fp) this.fx.burst(hand, 0.42, 0.1);
    else this.fx.burst(this.v3b.set(this.pPos.x, fl + 2.2, this.pPos.y), 0.8, 0.1);
    this.audio.debris();
    this.audio.gasp();
    // Everyone flinches first (ducks, staggered by distance) — the snap comes after
    for (const n of this.npcs) {
      if (n.state === 'gone' || n.state === 'flying' || n.state === 'grabbed' || n.state === 'down') continue;
      const d = Math.hypot(n.pos.x - this.pPos.x, n.pos.y - this.pPos.y);
      if (d > 14) continue;
      this.feel.punch(n.person.root, 1.13, 0.78, 1.13, { delay: 0.03 + d * 0.012, hold: 0.09, dur: 0.3, freq: 4.5, decay: 12 });
      n.person.gaze.set(0, 0.6);
    }
    this.rage = Math.max(0, this.rage - 30);
    this.violence += 1.5;
    this.witness(true);

    // Everyone standing in the way snaps to the rear in a neat line: 착착착
    const near = (n: Npc) => sameSpace(n.room, room) && Math.hypot(n.pos.x - this.pPos.x, n.pos.y - this.pPos.y) < 12;
    // Seated villains in earshot straighten up too
    for (const n of this.npcs) {
      if (n.state === 'seated' && n.isVillain && !n.f && near(n)) {
        this.creditVillain(n);
        this.complyAction(n);
      }
    }
    const standing = this.npcs
      .filter((n) => (n.state === 'stand' || n.state === 'walk') && near(n))
      .sort((a, b) => Math.hypot(a.pos.x - this.pPos.x, a.pos.y - this.pPos.y) - Math.hypot(b.pos.x - this.pPos.x, b.pos.y - this.pPos.y));
    room.resetSlots?.();
    let i = 0;
    for (const n of standing) {
      if (n.f) {
        // whoever is in a fight is blown over instead of lining up; the recoil is the player's, once, not theirs
        this.shooting = true;
        this.fight.scare(n);
        this.shooting = false;
        continue;
      }
      if (n.zone && n.isVillain) {
        this.creditVillain(n);
        this.complyAction(n);
      }
      const slot = n.room.takeSlot?.(n.pos.x, n.pos.y) ?? null;
      if (!slot) continue;
      n.snapFrom.copy(n.pos);
      n.snapTo.copy(slot);
      n.snapDelay = 0.42 + i * 0.09; // after the flinch has read
      n.snapT = 0;
      n.state = 'attention';
      n.target = null;
      n.person.attention = 1;
      if (n.kind !== 'none' && !n.resolved) {
        n.resolved = true;
        this.forceCount += 1;
        if (n.kind === 'phone') {
          n.person.phoneUp = false;
          n.hasPhone = false;
          if (n.person.phoneMesh) n.person.phoneMesh.visible = false;
        }
      }
      i += 1;
    }
  }

  /** Count a villain as taught once (score, rage relief). */
  private creditVillain(n: Npc): void {
    if (n.kind === 'none' || n.resolved) return;
    n.resolved = true;
    this.forceCount += 1;
    if (!aside(this.day)) this.camp.meet(pageKey(n.kind, n.who));
    this.rage = Math.max(0, this.rage - 9);
  }

  private sitDown(seat: Seat): void {
    const kind = this.seatKind(seat);
    this.pSeat = seat;
    this.sitTurn = 0.7;
    this.turnYaw = seat.yaw;
    this.turnPitch = 0.04;
    seat.occupant = 'player';
    this.player.sitting = true;
    if (seat.bench) {
      this.audio.bump();
      this.fx.pop('털썩', this.headPos(null), 'small', 0.9);
      return;
    }
    if (kind === 'taken' || kind === 'priority') {
      // not really a free seat: the whole place looks up
      this.borrow = { kind, owner: kind === 'taken' ? (this.npcs.find((n) => n.homeSeat === seat) ?? null) : null, t: 0, asked: false };
      this.audio.bump();
      this.fx.pop('털썩', this.headPos(null), 'small', 0.9);
      this.stare(4);
      if (kind === 'priority') this.later(900, () => this.borrow && this.fx.bubble('다들 쳐다본다', () => this.headPos(null), 1.5, 'think'));
      return;
    }
    this.settle(seat);
  }

  /** Everybody around looks straight at the player. */
  private stare(dur: number): void {
    for (const n of this.npcs) {
      if (n.isVillain || !sameSpace(n.room, this.pRoom) || !n.canInteract) continue;
      const d = n.pos.distanceTo(this.pPos);
      if (d > 9) continue;
      if (n.glanceT <= 0) n.glanceDelay = 0.15 + d * 0.05;
      n.glanceT = Math.max(n.glanceT, dur);
      n.glanceBold = 1;
    }
  }

  /**
   * In a seat that is not free. A priority seat: a few seconds of being looked at, then up again. The seat of
   * somebody who was kicked out of it: they come back, ask for it, and get it. If they never come back
   * (thrown out of a window, got off, out cold, no way through), it is a seat like any other.
   */
  private updateBorrow(dt: number): void {
    const b = this.borrow;
    if (!b) return;
    const seat = this.pSeat;
    if (!seat) {
      this.borrow = null;
      return;
    }
    b.t += dt;
    if (b.kind === 'priority') {
      if (b.t < 2.7) return;
      this.priorityTried = true;
      this.standUp();
      this.borrow = null;
      this.fx.bubble('비워 두자', () => this.headPos(null), 1.4, 'think');
      return;
    }
    const o = b.owner;
    if (!o || o.homeSeat !== seat || o.state === 'gone' || !this.npcs.includes(o) || (!b.asked && (o.f?.state === 'ko' || b.t > 10))) {
      this.borrow = null;
      if (o?.homeSeat === seat) o.homeSeat = null;
      seat.reserved = false;
      this.settle(seat);
      return;
    }
    if (!b.asked) {
      if (!o.standing || Math.hypot(o.pos.x - seat.aisle.x, o.pos.y - seat.aisle.y) > 0.95) return;
      b.asked = true;
      this.takenTried = true;
      b.t = 0;
      this.fx.bubble('거기 제 자리인데요', () => this.headPos(o), 1.8);
      // they stand beside the seat, out of view: the eyes go up to them
      this.sitTurn = 0.6;
      this.turnYaw = Math.atan2(o.pos.x - this.pPos.x, o.pos.y - this.pPos.y);
      this.turnPitch = -0.16;
      this.stare(3);
      return;
    }
    if (b.t < 1.9) return;
    this.borrow = null;
    this.standUp();
    this.fx.bubble('아 네', () => this.headPos(null), 1.1, 'think');
    if (o.standing) {
      o.homeSeat = null;
      seat.reserved = false;
      o.person.walkAmount = 0;
      this.seatNpc(o, seat);
    }
  }

  /** Really seated: that is what the run is about. */
  private settle(seat: Seat): void {
    this.fx.pop('착석!', this.v3.set(seat.pos.x, seat.pos.y + 1.65, seat.pos.z), 'strike', 1.3);
    if (this.zone.onSit?.(this.api, seat)) {
      this.audio.resolve();
      return;
    }
    this.finish('won', '앉았다', [`착석      ${this.clockText()}`]);
  }

  /** End of the run: receipt with the totals (zones add their own lines on top). */
  private finish(result: 'won' | 'lost', title: string, lines: string[]): void {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.phase = result;
    this.endTimer = 0;
    this.audio.endRun(); // trot / train stop, ambience and music step back under the receipt
    if (result === 'won') this.audio.win();
    else this.audio.lose();
    const st = this.stats;
    st.time = this.playTime;
    st.taught = this.forceCount;
    st.strikes = this.strikes;
    // falling over at a place the run can go on from is not the end of it: nothing is paid out yet (payOff does if they give up)
    const goesOn = result === 'lost' && this.check !== null && this.day !== 'inf';
    if (result === 'lost') {
      const at = this.check?.id ?? 'start';
      this.falls.n = this.falls.at === at ? this.falls.n + 1 : 1;
      this.falls.at = at;
    }
    if (goesOn && this.check) this.check.stats.retries = Math.max(this.check.stats.retries, st.retries);
    const over = result === 'won' || this.day === 'inf';
    const pay = goesOn ? null : this.camp.settle(this.day, over, { ...st }, this.late);
    this.score = result === 'won' ? 1000 + st.taught * 120 + st.strikes * 300 : 0;
    this.showBoss('', null);
    this.el['hint'].hidden = true;
    const card = (): void => {
      if (this.phase !== result) return;
      this.menu.receipt({ day: this.day, late: this.late, won: over, title, lines, stats: st, pay, checkpoint: goesOn });
      this.el['screen-result'].hidden = false;
      this.resultAt = performance.now();
    };
    this.later(
      result === 'won' ? 1500 : 1000,
      () => {
        if (this.phase !== result) return;
        this.input.captureMouse(false); // the receipt has buttons
        const chats = DAYS[this.day].outro;
        if (result === 'won' && chats.length > 0 && !this.params.has('nostory') && this.camp.once('read', `${this.day}-worker-out`)) this.menu.story(chats, '닫기', card);
        else card();
      },
      false,
    );
  }

  private lose(): void {
    if (this.cine.on) return;
    const seen = !this.reducedMotion && !this.pSeat && this.body.move !== 'ride' && this.phase === 'play' && !this.params.has('nocuts');
    if (!seen) this.isDown();
    else fall(this.api, this.lastFoe && this.calmT < 3 ? this.lastFoe : null, () => this.isDown());
  }
  private isDown(): void {
    const own = this.zone.lost?.(this.api);
    const by = this.lastFoe && this.calmT < 3 && this.lastFoe.kind !== 'none' ? (this.lastFoe.label ?? VILLAIN_INFO[this.lastFoe.kind].name) : null;
    if (own) this.finish('lost', own[0], own[1]);
    else if (by) this.finish('lost', '쓰러졌다', [`마지막 한 방  ${by}`]);
    else this.finish('lost', '길에서 졸았다', ['눈 떠 보니 회사 앞', '아직 퇴근 못 함']);
  }

  // ---------------------------------------------------------------- gauges

  private updateGauges(dt: number): void {
    // Phone villain blaring nearby
    for (const n of this.npcs) {
      if (n.kind === 'phone' && n.hasPhone && n.state !== 'gone' && n.room === this.pRoom) {
        const d = n.pos.distanceTo(this.pPos);
        if (d < 4.5) this.rage += dt * 4 * (1 - d / 4.5) * 1.6;
      }
    }
    if (this.awaken > 0) {
      this.awaken -= dt;
      if (this.awaken <= 0) {
        this.rage = 50;
        this.player.tieOnHead(false);
      }
    } else if (this.rage >= 100 && !this.cutDue) this.seeRed(); // (the last one of a lot is on the way down: after that)
    this.rage = THREE.MathUtils.clamp(this.rage, 0, 100);
    this.calmT += dt;
    if (this.mod.regen > 0 && this.calmT > 5) this.heal(this.mod.regen * dt);
    // a seat is a rest (not the bench at the stop)
    if (this.pSeat && !this.borrow && this.pRoom.space !== 'street') this.sleepy = Math.max(0, this.sleepy - dt * 2);
    if (this.sleepy >= 100) {
      this.sleepy = 100;
      if (this.revives < this.mod.revive) this.reviveNow();
      else this.lose();
    }
    this.violence = Math.max(0, this.violence - dt * 0.12);
    this.lidT = Math.max(0, this.lidT - dt);
    // not much left, and somebody still after them: that can be heard
    const low = this.fight.engaged() ? THREE.MathUtils.clamp((this.sleepy - 64) / 30, 0, 1) : 0;
    this.audio.setTight(low);
    this.beat = Math.max(0, this.beat - dt * 2.4);
    if (low <= 0) return;
    this.beatT -= dt;
    if (this.beatT > 0) return;
    this.beatT = THREE.MathUtils.lerp(1.02, 0.54, low);
    this.beat = 0.5 + 0.5 * low;
    this.audio.heart(this.beat);
    this.feel.punchFov(-0.9 * this.beat);
  }
  private beat = 0;
  private beatT = 0;

  /** 0..1, eased: how much of it can be seen; and what is left of the first moment of it. */
  private redK = 0;
  private surge = 0;
  /** 각성: the tie goes round the head. In the middle of it all: nothing stops for it, the eyes stay where they are, and whoever hits meanwhile hits. */
  private seeRed(): void {
    this.cutAt = this.time;
    this.awaken = 10;
    this.surge = 1;
    this.coachT = Math.min(this.coachT, 0.8);
    this.player.tieOnHead(true);
    this.vm.knot();
    this.audio.awaken();
    this.audio.synth('tieUp', (e) => {
      e.sweep(0.2, 700, 2600, 1.6, 0.3, 0, 0.8);
      e.noise(0.09, 2100, 1.4, 0.45, 'bandpass', 0.24);
    });
    this.fx.flash(0.3, 160, '#ff5a2a');
    this.feel.addTrauma(0.35);
    this.feel.punchFov(4);
    if (this.fp) this.shout('각성', 0.3, 1.6);
    else this.fx.pop('각성', this.headPos(null).add(this.v3b.set(0, 0.5, 0)), 'gun', 1.6);
    const { motes } = this.fight;
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const r = 1 + (i % 3) * 0.22;
      motes.puff(this.pPos.x + Math.cos(a) * r, this.body.y + 0.08, this.pPos.y + Math.sin(a) * r, { vx: Math.cos(a) * 0.4, vy: 1.5 + (i % 3) * 0.6, vz: Math.sin(a) * 0.4, life: 0.55, size: 0.08, grow: 1.6, color: i % 2 ? '#ff7a3a' : '#ffd06a' });
    }
  }

  // ---------------------------------------------------------------- NPCs

  private updateNpcs(dt: number): void {
    const playing = this.phase === 'play';
    this.blockerTalk -= dt;
    for (const n of this.npcs) {
      n.bubbleCooldown -= dt;
      n.bumpCooldown -= dt;
      if (n.f && playing && (n.state === 'stand' || n.state === 'walk')) this.fight.think(n, dt);
      if (!playing && n.state !== 'flying') continue;
      if (n.zone?.updateNpc && playing && n.state !== 'gone') n.zone.updateNpc(this.api, n, dt);

      // Villain behaviours
      if (n.kind === 'phone' && n.hasPhone && n.standing) {
        n.person.phoneUp = true;
        n.talkTimer -= dt;
        if (n.talkTimer <= 0) {
          n.talkTimer = 2 + this.rng() * 1.6;
          const line = PHONE_LINES[Math.floor(this.rng() * PHONE_LINES.length)];
          this.fx.bubble(line, () => this.headPos(n), 1.8, 'loud');
          if (n.pos.distanceTo(this.pPos) < 8) this.audio.chirp();
        }
      }
      if (n.kind === 'backpack' && n.hasBackpack && n.state === 'stand' && !n.resolved) {
        n.turnTimer -= dt;
        if (n.turnTimer <= 0) {
          n.turnTimer = 2.8 + this.rng() * 1.5;
          n.turnTarget = n.yaw + (this.rng() < 0.5 ? 1 : -1) * (1.6 + this.rng());
        }
        const prev = n.yaw;
        n.yaw = lerpAngle(n.yaw, n.turnTarget, 1 - Math.exp(-dt * 5));
        const turning = Math.abs(n.yaw - prev) > dt * 0.8;
        // backpack sits behind the body
        const bx = n.pos.x - Math.sin(n.yaw) * 0.42;
        const bz = n.pos.y - Math.cos(n.yaw) * 0.42;
        if (turning && n.bumpCooldown <= 0 && Math.hypot(bx - this.pPos.x, bz - this.pPos.y) < 0.55) {
          n.bumpCooldown = 1.2;
          this.rage += 8;
          this.pVel.x += (this.pPos.x - bx) * 6;
          this.pVel.y += (this.pPos.y - bz) * 6;
          this.audio.bump();
          this.fx.pop('툭', this.v3.set(bx, 1.2, bz), 'small', 0.8);
        }
      }
      if (n.kind === 'blocker' && !n.resolved && n.state === 'stand' && n.bubbleCooldown <= 0 && this.blockerTalk <= 0 && n.pos.distanceTo(this.pPos) < 2.5) {
        n.bubbleCooldown = 6 + this.rng() * 4;
        this.blockerTalk = 3.5;
        this.fx.bubble(BLOCKER_LINES[Math.floor(this.rng() * BLOCKER_LINES.length)], () => this.headPos(n), 1.6, 'think');
      }
      if (n.kind === 'bagseat' && !n.resolved && n.bubbleCooldown <= 0 && n.pos.distanceTo(this.pPos) < 2.2) {
        n.bubbleCooldown = 6;
        this.fx.bubble('zz', () => this.headPos(n), 1.6, 'think');
      }

      this.updateGlance(n, dt);
      if (n.state !== 'flying') n.person.sweatAmount = Math.max(0, n.person.sweatAmount - dt * 0.4);

      switch (n.state) {
        case 'walk':
          if (n.homeSeat) {
            // back to the seat they were kicked out of; if the way is blocked they stand beside it for good
            n.data.homeT -= dt;
            if (n.data.homeT <= 0) {
              this.releaseHome(n);
              n.state = 'stand';
              break;
            }
          }
          if (n.homeSeat && n.homeSeat.occupant === 'player') {
            // their seat has been taken meanwhile: they come and stand in front of it
            const hx = n.homeSeat.aisle.x - n.pos.x;
            const hz = n.homeSeat.aisle.y - n.pos.y;
            if (Math.hypot(hx, hz) < 0.8) {
              n.data.homeT = HOME_WALK_MAX;
              n.person.walkAmount = 0;
              n.yaw = lerpAngle(n.yaw, Math.atan2(n.homeSeat.pos.x - n.pos.x, n.homeSeat.pos.z - n.pos.y), 1 - Math.exp(-dt * 8));
              break;
            }
          }
          if (n.target) {
            this.v2.copy(n.target).sub(n.pos);
            const d = Math.max(1e-3, this.v2.length());
            if (d < 0.08) {
              n.pos.copy(n.target);
              if (n.homeSeat) {
                const home = n.homeSeat;
                n.homeSeat = null;
                home.reserved = false;
                n.person.walkAmount = 0;
                this.seatNpc(n, home);
                break;
              }
              n.state = 'stand';
              n.person.walkAmount = 0;
            } else {
              this.v2.multiplyScalar(Math.min(NPC_WALK, d * 4) / d);
              // round the player, not into them
              const ox = this.pPos.x - n.pos.x;
              const oz = this.pPos.y - n.pos.y;
              if (Math.hypot(ox, oz) < 0.75 && this.v2.x * ox + this.v2.y * oz > 0) this.v2.rotateAround(ORIGIN, this.v2.x * oz - this.v2.y * ox > 0 ? -1.2 : 1.2);
              // no way through: here is as good as there
              const { data } = n;
              if (data.goX !== n.target.x || data.goZ !== n.target.y || d < data.goBest - 0.04) {
                data.goX = n.target.x;
                data.goZ = n.target.y;
                data.goBest = d;
                data.goT = 0;
              } else if ((data.goT += dt) > 2.6 && !n.homeSeat) {
                n.target = null;
                n.state = 'stand';
                break;
              }
              n.pos.addScaledVector(this.v2, dt);
              n.yaw = lerpAngle(n.yaw, Math.atan2(this.v2.x, this.v2.y), 1 - Math.exp(-dt * 10));
              n.person.walkAmount = 0.8;
              n.person.walkPhase += dt * 6;
            }
          } else {
            n.state = 'stand';
          }
          break;
        case 'stand':
          if (n.f) break;
          n.person.walkAmount *= 0.9;
          // brake slide
          if (n.room.accel < -3) n.pos.x += -n.room.accel * 0.012 * dt * 10;
          break;
        case 'attention':
          if (n.snapT >= 0) {
            n.snapDelay -= dt;
            if (n.snapDelay <= 0) {
              const before = n.snapT;
              n.snapT = Math.min(1, n.snapT + dt / 0.2);
              const k = easeOutBack(n.snapT);
              n.pos.lerpVectors(n.snapFrom, n.snapTo, k);
              n.person.root.position.y = Math.sin(n.snapT * Math.PI) * 0.35;
              n.yaw = n.data.snapYaw ?? n.yaw;
              if (before === 0) {
                this.audio.snap(this.npcs.indexOf(n) % 8);
                this.fx.pop('착!', this.headPos(n), 'snap', 0.75);
              }
              if (n.snapT >= 1) n.snapT = -1;
            }
          }
          break;
        case 'down':
          n.downTimer -= dt;
          n.person.pose.rotation.set(-Math.PI / 2 + Math.sin(this.time * 3) * 0.05, 0, 0);
          if (n.downTimer <= 0 && n.f?.state === 'ko' && n.kind === 'boss' && this.day === 'fri') break;
          if (n.downTimer <= 0 && n.f?.state === 'ko') {
            // done for today
            this.fx.puff(this.v3.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + 0.3, n.pos.y), 12);
            this.leaving.push(n);
            n.state = 'gone';
            n.person.setVisible(false);
            break;
          }
          if (n.downTimer <= 0) {
            n.state = 'stand';
            n.person.pose.rotation.set(0, 0, 0);
            n.person.armsUp = 0;
            n.person.splay = 0;
            if (n.f) {
              this.fight.rise(n);
              break;
            }
            n.person.showPas();
            this.fx.puff(this.v3.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + 0.3, n.pos.y), 6);
            if (n.kind !== 'none') this.complyAction(n);
            else {
              this.fx.bubble('저 아닌데요', () => this.headPos(n), 1.6);
              if (n.homeSeat) {
                n.target = n.homeSeat.aisle.clone();
                n.data.homeT = HOME_WALK_MAX;
              } else n.target = n.room.takeSlot?.(n.pos.x, n.pos.y) ?? null;
              n.state = 'walk';
            }
          }
          break;
        case 'flying':
          this.updateFlying(n, dt);
          break;
        default:
          break;
      }
    }

    if (this.leaving.length > 0) {
      for (const n of this.leaving) this.removeNpc(n);
      this.leaving.length = 0;
    }
    // Separation between grounded NPCs + static collision
    for (let i = 0; i < this.npcs.length; i += 1) {
      const a = this.npcs[i];
      if (!(a.standing || a.state === 'down') || a.state === 'attention') continue;
      for (let j = i + 1; j < this.npcs.length; j += 1) {
        const b = this.npcs[j];
        if (!(b.standing || b.state === 'down') || b.state === 'attention' || !sameSpace(b.room, a.room)) continue;
        const dx = a.pos.x - b.pos.x;
        const dz = a.pos.y - b.pos.y;
        const d = Math.hypot(dx, dz);
        const min = a.radius + b.radius - 0.04;
        if (d < min && d > 1e-4) {
          const push = (min - d) * 0.5;
          a.pos.x += (dx / d) * push;
          a.pos.y += (dz / d) * push;
          b.pos.x -= (dx / d) * push;
          b.pos.y -= (dz / d) * push;
        }
      }
      a.room = moveWalker(a.pos, a.radius, a.room, 0, overLow);
    }
    for (const n of this.npcs) {
      if (n.state === 'attention' && n.snapT > 0) {
        n.person.root.position.x = n.pos.x;
        n.person.root.position.z = n.pos.y;
        n.person.root.rotation.y = n.yaw;
      } else n.sync();
      if (n.state === 'down') {
        n.person.root.position.y = n.room.floorAt(n.pos.x, n.pos.y);
      }
    }
  }

  private updateFlying(n: Npc, dt: number): void {
    const p = n.flyPos;
    const v = n.flyVel;
    v.y -= GRAVITY * dt;
    p.addScaledVector(v, dt);
    const pose = n.person.pose;
    pose.rotation.x += n.spin.x * dt;
    pose.rotation.y += n.spin.y * dt;
    pose.rotation.z += n.spin.z * dt;
    let ff = this.flyFeel.get(n);
    if (!ff) {
      ff = { sliding: false, dustT: 0, trailT: 0 };
      this.flyFeel.set(n, ff);
    }
    if (n.flyTime === 0) {
      ff.sliding = false;
      ff.dustT = 0;
      ff.trailT = 0;
    }

    if (n.outside) {
      // Feel: sail flat past the window while the slow-mo lasts (the camera looks down through
      // the pane, so anything that rises is hidden by the wall), then rocket up to become a star
      v.y += (0.9 - n.outsideTimer < 0.2 ? GRAVITY * 0.85 : GRAVITY + 34) * dt;
      p.x -= (n.data.exitSpeed ?? 0) * dt;
      n.outsideTimer -= dt;
      if (n.outsideTimer <= 0) {
        // Ping! becomes a star in the dusk sky
        const dir = this.v3.copy(v).setY(0).normalize();
        this.fx.twinkle(this.v3b.set(p.x + dir.x * 25, 14 + this.rng() * 6, p.z + dir.z * 25));
        this.audio.twinkle();
        n.state = 'gone';
        this.releaseHome(n);
        n.person.setVisible(false);
        n.outside = false;
      }
    } else {
      const room = n.room;
      const floor = room.floorAt(p.x, p.z);
      // Ceiling
      if (room.ceil !== null && p.y > room.ceil - 0.35) {
        p.y = room.ceil - 0.35;
        v.y = -Math.abs(v.y) * 0.3;
      }
      // Walls — windows and open doors let people through
      const side = wallCrossed(room, p.x, p.z, 0.3);
      if (side) {
        const o = openingAt(room, side, p.x, p.y, p.z, true);
        if (o && (o.kind === 'door' || o.kind === 'portal') && o.next) {
          // Out through an open door into the next room: keep flying there, a little past the shared
          // wall plane so the paired door on the other side does not send the body straight back
          const nrm = wallNormal(side);
          const over = (p.x * nrm.x + p.z * nrm.z) - (room[side] * (nrm.x + nrm.z));
          if (sameSpace(room, o.next)) {
            // the kerb: nothing to squeeze through, they are on the road once they are over it
            if (over > 0) n.room = o.next;
          } else {
            if (over < 0.35) {
              p.x += nrm.x * (0.35 - over);
              p.z += nrm.z * (0.35 - over);
            }
            n.room = o.next;
            o.onPass?.(p.x, p.y, p.z, true);
          }
        } else if (o) {
          this.exitThrough(n, room, side, o);
          return;
        } else {
          const nrm = wallNormal(side);
          const lim = room[side] - (nrm.x + nrm.z) * 0.3;
          if (nrm.x !== 0) {
            p.x = lim;
            this.wallHitFeel(n, nrm.x, 0, Math.abs(v.x), p.x, p.y, p.z);
            v.x = -v.x * 0.4;
          } else {
            p.z = lim;
            this.wallHitFeel(n, 0, nrm.z, Math.abs(v.z), p.x, p.y, p.z);
            v.z = -v.z * 0.4;
          }
        }
      }
      // Seats / furniture: slide off toward the aisle when low. Tall things (a car, the side of the bus) bounce them back.
      for (const b of n.room.obstacles) {
        const tall = (b.top ?? 0.95) > 1;
        const pad = tall ? 0.22 : 0;
        if (p.y >= floor + (b.top ?? 0.95) || p.x <= b.minX - pad || p.x >= b.maxX + pad || p.z <= b.minZ - pad || p.z >= b.maxZ + pad) continue;
        this.v2.set(p.x, p.z);
        pushOutBox(this.v2, 0.3, b);
        const nx = this.v2.x - p.x;
        const nz = this.v2.y - p.z;
        p.x = this.v2.x;
        p.z = this.v2.y;
        if (!tall) {
          v.x *= 0.5;
          v.z = 0;
        } else if (Math.abs(nx) > Math.abs(nz)) {
          if (v.x * nx < 0) {
            this.wallHitFeel(n, -Math.sign(nx), 0, Math.abs(v.x), p.x, p.y, p.z);
            v.x *= -0.4;
          }
        } else if (v.z * nz < 0) {
          this.wallHitFeel(n, 0, -Math.sign(nz), Math.abs(v.z), p.x, p.y, p.z);
          v.z *= -0.4;
        }
        if (b.stuff === 'car' && n.flyTime > 0.05 && !n.data.dented) {
          n.data.dented = 1;
          this.audio.clang(0.8);
          b.onKick?.(v.x, v.z, 1);
        }
        break;
      }
      n.flyTime += dt;
      const fl = n.room.floorAt(p.x, p.z);
      if (n.flyTime > 4 && !n.outside) {
        p.y = fl + 0.32;
        v.set(0, 0, 0);
      }
      // Knock other standing passengers (bowling)
      const chain = n.chain;
      const speed = Math.hypot(v.x, v.z);
      if (chain && speed > 2.2 && p.y < fl + 1.7) {
        for (const o of this.npcs) {
          if (o === n || !(o.state === 'stand' || o.state === 'walk' || o.state === 'attention')) continue;
          if (Math.hypot(o.pos.x - p.x, o.pos.y - p.z) < 0.55) {
            const did = o.f ? this.fight.damage(o, { kind: 'thrown', dx: 0, dz: 0, dmg: 2 }) : 'ko';
            if (did === 'block') {
              // into a board, a bag, a row of linked arms: back they come
              v.multiplyScalar(-0.35);
              break;
            }
            o.startFlying(this.v3.set(v.x * 0.75, 2.4, v.z * 0.75), this.v3b.set(this.rng() * 6 - 3, 0, 9));
            o.flyPos.set(o.pos.x, fl + 0.8, o.pos.y);
            o.flyTime = 0;
            o.chain = chain;
            chain.count += 1;
            this.stats.bowl = Math.max(this.stats.bowl, chain.count + 1);
            v.multiplyScalar(0.8);
            // Feel: every pin gets its own burst + squash, pitch climbs with the chain
            const stop = Math.min(0.09, 0.045 + chain.count * 0.012);
            this.hitstop = Math.max(this.hitstop, stop);
            this.audio.chainHit(chain.count);
            this.squashAlong(o, v.x, v.z, 0.68, stop);
            const strike = chain.count >= 2 && !chain.striked;
            if (!strike) this.fx.burst(this.v3.set((o.pos.x + p.x) / 2, fl + 0.95, (o.pos.y + p.z) / 2), 0.6 + Math.min(4, chain.count) * 0.08, stop, false);
            this.feel.addTrauma(0.14);
            this.feel.punchFov(0.8);
            if (!strike) this.fx.pop('퍽!', this.headPos(o), 'hit', 0.9);
            this.countHit();
            const out = did === 'ko';
            if (out) this.forceAct(o);
            if (out && o.f) this.knockedOut(o);
            if (o.f && !o.f.awake) this.oops(o);
            if (chain.count >= 2 && !chain.striked) {
              chain.striked = true;
              this.strikes += 1;
              // Read it like a scoreboard: centred in front of the camera, not on the far pile of bodies
              this.camera.getWorldDirection(this.v3b);
              this.fx.pop('스트라이크', this.v3.copy(this.camera.position).addScaledVector(this.v3b, 2.4).add(this.v3b.set(0, 0.35, 0)), 'strike', 1.6);
              this.audio.strike();
              this.hitstop = Math.max(this.hitstop, 0.11);
              this.feel.addTrauma(0.35);
              this.feel.punchFov(3.5);
            }
          }
        }
      }
      // Floor: bounce, then lie down
      if (p.y < fl + 0.32) {
        p.y = fl + 0.32;
        const hs = Math.hypot(v.x, v.z);
        if (Math.abs(v.y) > 3) {
          // Feel: landing squash, cartoon boing, flat dust ring; hard landings nudge the camera
          const hard = Math.min(1, Math.abs(v.y) / 9);
          this.feel.punch(n.person.root, 1.12 + hard * 0.18, 0.78 - hard * 0.2, 1.12 + hard * 0.18, { dur: 0.36, freq: 4.2, decay: 9 });
          this.audio.bounce(0.55 + hard * 0.55);
          this.fx.landDust(this.v3.set(p.x, fl + 0.06, p.z), 7 + Math.round(hard * 7), 1.6 + hard * 1.4);
          if (hard > 0.45) this.feel.addTrauma(0.1 + hard * 0.12);
          v.y = Math.abs(v.y) * 0.32;
          v.x *= 0.55;
          v.z *= 0.55;
        } else if (hs > 1.3) {
          // Feel: skid along the floor on their back, kicking up dust, before lying still
          v.y = 0;
          // ice: long penguin slides
          const grip = Math.max(0.12, this.gripAt(n.room, p.x, p.z));
          const keep = Math.max(0, hs - 8.5 * grip * dt) / hs;
          v.x *= keep;
          v.z *= keep;
          n.spin.multiplyScalar(Math.max(0, 1 - dt * 14));
          const k = 1 - Math.exp(-dt * 16);
          const tau = Math.PI * 2;
          pose.rotation.x += (-Math.PI / 2 + Math.round((pose.rotation.x + Math.PI / 2) / tau) * tau - pose.rotation.x) * k;
          pose.rotation.y += (Math.round(pose.rotation.y / tau) * tau - pose.rotation.y) * k;
          pose.rotation.z += (Math.round(pose.rotation.z / tau) * tau - pose.rotation.z) * k;
          if (!ff.sliding) {
            ff.sliding = true;
            this.audio.slide();
          }
          ff.dustT -= dt;
          if (ff.dustT <= 0) {
            ff.dustT = 0.05;
            this.fx.trail(this.v3.set(p.x, fl + 0.08, p.z), -v.x * 0.25, 0.5, -v.z * 0.25, 2.2, 0.5);
          }
        } else {
          n.state = 'down';
          // stays down a good while; once up, squeezes aside (see the player collision)
          n.downTimer = n.f ? (n.f.state === 'ko' ? 2.4 : 0.85) : 4.5;
          if (!n.f) n.data.cowed = 1;
          n.person.splay = 1;
          n.pos.set(p.x, p.z);
          n.room = moveWalker(n.pos, n.radius, n.room, 0, overLow);
          n.person.armsUp = 0;
          n.person.root.position.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y), n.pos.y);
          this.fx.starsOn(n.person.head, 1.6);
          this.fx.pop('쿵', this.v3.set(n.pos.x, fl + 0.6, n.pos.y), 'small', 0.9);
          this.audio.stars();
          return;
        }
      }
    }
    // Feel: a few puffs along the arc make the trajectory readable
    ff.trailT -= dt;
    if (ff.trailT <= 0 && !ff.sliding && v.lengthSq() > 20) {
      ff.trailT = 0.045;
      this.fx.trail(p, v.x * 0.05, 0.1, v.z * 0.05, 1.5, 0.36);
    }
    // keep the body centre on the flight point while the root scale is punched
    n.person.root.position.set(p.x, p.y - n.person.pose.position.y * n.person.root.scale.y, p.z);
  }

  /** Whoever owns the window takes the glass out of it. */
  private breakPane(p: WindowPane): void {
    p.smash?.();
  }

  /** A thrown body leaves the world through a window pane / open exit: slow-mo, glass, then a star. */
  private exitThrough(n: Npc, room: Room, side: WallSide, o: Opening): void {
    const p = n.flyPos;
    const v = n.flyVel;
    const nrm = wallNormal(side);
    const wallC = room[side];
    n.outside = true;
    n.outsideTimer = 0.9;
    n.data.exitSpeed = room.speed;
    this.stats.windows += 1;
    // out of the window is out of the fight
    if (n.f && n.f.state !== 'ko') {
      this.fight.set(n, 'ko');
      this.forceAct(n);
      this.knockedOut(n);
    }
    v.multiplyScalar(1.25);
    v.y = THREE.MathUtils.clamp(v.y, -0.4, 0.6); // flat exit: the silhouette stays framed by the window
    const hit = nrm.x !== 0 ? new THREE.Vector3(wallC, p.y, p.z) : new THREE.Vector3(p.x, p.y, wallC);
    if (o.kind === 'pane' && o.pane) {
      if (o.pane.broken <= 0) {
        this.breakPane(o.pane);
        this.fx.shards(hit.clone(), new THREE.Vector3(nrm.x, 0, nrm.z), 48);
        // white crack over the whole pane for a blink, so the break reads before the shards spread
        if (nrm.z !== 0) this.fx.paneCrack((o.from + o.to) / 2, (o.y0 + o.y1) / 2, wallC - nrm.z * 0.01, o.to - o.from, o.y1 - o.y0);
        this.audio.glass();
      }
      this.fx.pop('와장창!', new THREE.Vector3(hit.x, o.y1 + 0.3, hit.z), 'glass', 1.3);
    } else {
      o.onPass?.(p.x, p.y, p.z, true);
      this.fx.pop('하차!', new THREE.Vector3(p.x, room.floorAt(p.x, p.z) + 1.6, p.z), 'glass', 1.1);
    }
    this.slowmo = 0.6;
    this.hitstop = 0.07;
    // Feel: push in on the exit, pop the body bigger so the silhouette reads against the dusk
    this.feel.punchFov(-3);
    this.feel.addTrauma(0.3);
    this.feel.punch(n.person.root, 1.4, 1.4, 1.4, { hold: 0.07, dur: 0.7, freq: 0.6, decay: 2.5 });
    this.fx.ring(hit, 1.5, 0.35);
    if (n.kind !== 'none') this.rage = Math.max(0, this.rage - 6);
  }

  /** Body slams into a wall: thud, squash against it, small burst; silent for gentle taps. */
  private wallHitFeel(n: Npc, nx: number, nz: number, speed: number, x: number, y: number, z: number): void {
    if (speed < 2.2) return;
    const power = Math.min(1, speed / 8);
    this.audio.wallThud(0.5 + power * 0.6);
    this.squashAlong(n, nx, nz, 0.75 - power * 0.12, 0.03);
    this.fx.burst(this.v3.set(x, y, z), 0.5 + power * 0.4, 0.03, false);
    this.fx.puff(this.v3, 4);
    this.feel.addTrauma(0.08 + power * 0.14);
  }

  private updateFlyingItems(dt: number): void {
    for (let i = this.flyingItems.length - 1; i >= 0; i -= 1) {
      const f = this.flyingItems[i];
      f.life -= dt;
      f.vel.y -= GRAVITY * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.spin.x * dt;
      f.mesh.rotation.y += f.spin.y * dt;
      f.mesh.rotation.z += f.spin.z * dt;
      if (f.outside) {
        f.pos.x -= f.room.speed * dt;
      } else {
        const room = f.room;
        const side = wallCrossed(room, f.pos.x, f.pos.z, 0.1);
        if (side) {
          const o = openingAt(room, side, f.pos.x, f.pos.y, f.pos.z, false);
          const nrm = wallNormal(side);
          if (o && o.next && (o.kind === 'door' || o.kind === 'portal')) {
            if (!sameSpace(room, o.next) || (f.pos.x - room[side]) * nrm.x + (f.pos.z - room[side]) * nrm.z > 0) f.room = o.next;
          } else if (o) {
            f.outside = true;
            f.life = 1.0;
            const hit = nrm.x !== 0 ? new THREE.Vector3(room[side], f.pos.y, f.pos.z) : new THREE.Vector3(f.pos.x, f.pos.y, room[side]);
            if (o.kind === 'pane' && o.pane) {
              if (o.pane.broken <= 0) {
                this.breakPane(o.pane);
                this.fx.shards(hit.clone(), new THREE.Vector3(nrm.x, 0, nrm.z), 26);
                if (nrm.z !== 0) this.fx.paneCrack((o.from + o.to) / 2, (o.y0 + o.y1) / 2, room[side] - nrm.z * 0.01, o.to - o.from, o.y1 - o.y0);
                this.audio.glass();
              }
              this.fx.pop('와장창!', f.pos.clone(), 'glass', 1.1);
            } else {
              o.onPass?.(f.pos.x, f.pos.y, f.pos.z, false);
            }
            this.fx.ring(hit, 1.1, 0.3);
            this.fx.pop('창밖으로', f.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), 'strike', 0.8);
            this.slowmo = 0.35;
            this.feel.punchFov(-2);
            this.feel.addTrauma(0.18);
          } else if (nrm.x !== 0) {
            f.pos.x = room[side] - nrm.x * 0.1;
            f.vel.x *= -0.4;
          } else {
            f.pos.z = room[side] - nrm.z * 0.1;
            f.vel.z *= -0.4;
          }
        }
        const fl = f.room.floorAt(f.pos.x, f.pos.z);
        if (f.room.ceil !== null && f.pos.y > f.room.ceil - 0.1) {
          f.pos.y = f.room.ceil - 0.1;
          f.vel.y = -Math.abs(f.vel.y) * 0.3;
        }
        if (f.pos.y < fl + 0.08) {
          f.pos.y = fl + 0.08;
          if (Math.abs(f.vel.y) > 2) {
            this.audio.clack();
            this.fx.landDust(this.v3.set(f.pos.x, fl + 0.05, f.pos.z), 4, 1);
          }
          f.vel.y = Math.abs(f.vel.y) * 0.3;
          f.vel.x *= 0.6;
          f.vel.z *= 0.6;
        }
      }
      f.mesh.position.copy(f.pos);
      if (f.life <= 0) {
        if (f.outside) {
          this.fx.twinkle(new THREE.Vector3(f.pos.x, 12, f.pos.z + Math.sign(f.pos.z) * 20));
          this.audio.twinkle();
          f.mesh.removeFromParent();
          this.flyingItems.splice(i, 1);
        } else if (f.pos.y <= f.room.floorAt(f.pos.x, f.pos.z) + 0.1) {
          // stays on the floor
          this.zone.settle?.(f.mesh, f.room);
          this.restingItems.push(f.mesh);
          this.flyingItems.splice(i, 1);
        } else {
          f.life = 0.5;
        }
      }
    }
  }

  private readonly putShadow = (x: number, y: number, z: number, r: number, up = 0, a = 0.5, stretch = 1, yaw = 0): void => this.blobs.put(x, y, z, r, up, a, stretch, yaw);

  private animatePeople(dt: number): void {
    const t = this.reducedMotion ? 0 : this.time;
    const cam = this.camera.position;
    this.blobs.begin();
    for (const [i, n] of this.npcs.entries()) {
      if (n.state === 'gone') continue;
      n.person.root.getWorldPosition(this.v3);
      const dx = this.v3.x - cam.x;
      const dz = this.v3.z - cam.z;
      const d2 = dx * dx + dz * dz;
      // (whoever was in the last picture)
      const shown = n.person.root.visible;
      // Far people are not drawn at all (the street is long); near faces get full detail
      n.person.root.visible = d2 < 38 * 38 || n.state === 'flying';
      if (d2 < 30 * 30) {
        const lift = n.state === 'flying' || n.state === 'grabbed' ? Math.max(0, this.v3.y + n.person.pose.position.y * 0.6 - n.room.floorAt(this.v3.x, this.v3.z)) : 0;
        const flat = n.state === 'down' ? 1.7 : 1;
        this.blobs.put(this.v3.x, lift > 0 ? n.room.floorAt(this.v3.x, this.v3.z) : this.v3.y, this.v3.z, 0.36 * n.person.look.width, lift, n.state === 'seated' ? 0.3 : 0.55, flat, n.yaw);
      }
      // faces (pupils, brows, mouth) only up close; closer still on phones, where they are a pixel or two
      n.person.setDetail(d2 < (this.touch ? 4.6 * 4.6 : 6.5 * 6.5));
      // people beyond 14 m (lite tier) move every other frame, those behind the player's back every third, with the time of all of them
      const every = !shown && (this.liteOn || this.touch) ? 3 : this.liteOn && d2 > 14 * 14 ? 2 : 1;
      if (every > 1 && n.state !== 'flying' && n.state !== 'grabbed' && (this.frame + i) % every !== 0) {
        n.person.lagDt += dt;
        continue;
      }
      n.person.animate(dt + n.person.lagDt, t, this.rng());
      n.person.lagDt = 0;
      if (n.state === 'down') n.person.pose.position.y = 0.28;
      if (n.state === 'flying' || n.state === 'grabbed') n.person.walkAmount = 0;
    }
    this.player.kick = Math.max(0, this.player.kick - dt * 4);
    this.player.animate(dt, t, this.rng());
    this.zone.shadows?.(this.api, this.putShadow);
    if (!this.pSeat && this.knockT < 0 && this.body.move !== 'ride') {
      const g = this.body.support(this.body.y + 0.05);
      this.blobs.put(this.pPos.x, g, this.pPos.y, 0.34, this.body.y - g, 0.5);
    }
    this.blobs.end();
  }

  // ---------------------------------------------------------------- camera

  private readonly view = new THREE.Frustum();
  private readonly viewM = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere(undefined, 2.6);
  /** Whoever is out of the picture is left out as a whole, before all their parts are placed and looked through. */
  private cullPeople(): void {
    const c = this.camera;
    c.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this.viewM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const n of this.npcs) {
      const r = n.person.root;
      // whoever flies is far from where they stand
      if (this.cine.on && n.state === 'flying' && n !== this.cine.star && (this.cine.cast?.(n) === false || n.flyPos.distanceTo(c.position) < 0.9)) r.visible = false;
      if (!r.visible || n.state === 'flying' || n.state === 'grabbed') continue;
      r.getWorldPosition(this.ball.center).y += 0.8;
      r.visible = this.view.intersectsSphere(this.ball);
      // nobody stands in front of the camera of a big moment
      if (this.cine.on && this.cine.cast && !this.cine.cast(n)) r.visible = false;
      if (this.cine.on && n !== this.cine.star && Math.hypot(this.ball.center.x - c.position.x, this.ball.center.z - c.position.z) < Math.max(0.85, c.near + 0.45)) r.visible = false;
    }
    // ... nor does anything that was left on the floor
    for (const o of this.aside) o.visible = true;
    this.aside.length = 0;
    if (!this.cine.on) return;
    for (const { obj, o } of this.fight.things.list) {
      if (!obj.visible || Math.hypot(obj.position.x - c.position.x, obj.position.z - c.position.z) > 0.55 + Math.max(o.rx, o.rz)) continue;
      obj.visible = false;
      this.aside.push(obj);
    }
  }
  /** Things on the floor that are not drawn in this frame. */
  private readonly aside: THREE.Object3D[] = [];

  /**
   * A film in a train, and the camera is over the seats: the boards at the ends of the benches would take half of the picture. What is
   * nearer than their edge on the aisle is left out, as if the car had been sawn open there. Metres.
   */
  private cutaway(c: THREE.PerspectiveCamera): number {
    const { star } = this.cine;
    const r = star?.room ?? this.pRoom;
    const p = c.position;
    const mid = (r.minZ + r.maxZ) / 2;
    const side = p.z < mid ? -1 : 1;
    const dir = c.getWorldDirection(this.v3);
    const floor = r.floorAt(p.x, p.z);
    let near = NEAR;
    for (const b of r.obstacles) {
      if (b.stuff !== 'seat' || ((b.minZ + b.maxZ) / 2 - mid) * side < 0) continue;
      const edge = side > 0 ? b.minZ : b.maxZ;
      if ((p.z - edge) * side < -0.05) continue;
      const y = Math.max((floor + 0.3 - p.y) * dir.y, (floor + 1.3 - p.y) * dir.y);
      for (const x of [b.minX, b.maxX]) if (Math.abs(x - p.x) < 1) near = Math.max(near, (x - p.x) * dir.x + (edge - p.z) * dir.z + y + 0.04);
    }
    if (near === NEAR) return near;
    // never into the two it is about
    if (star) near = Math.min(near, Math.hypot(star.pos.x - p.x, star.pos.y - p.z) - 0.6);
    if (this.cine.me) near = Math.min(near, Math.hypot(this.pPos.x - p.x, this.pPos.y - p.z) - 0.6);
    return THREE.MathUtils.clamp(near, NEAR, 0.7);
  }

  private updateCamera(dt: number): void {
    this.feelPost();
    const { cine } = this;
    if (!cine.on && this.camera.near !== NEAR) {
      this.camera.near = NEAR;
      this.camera.updateProjectionMatrix();
    }
    if (cine.on) {
      const c = this.camera;
      this.player.setVisible(cine.me || !this.fp);
      c.position.copy(cine.pos);
      c.lookAt(cine.look);
      if (cine.roll !== 0) c.rotateZ(cine.roll);
      c.near = this.cutaway(c);
      // an upright or square window keeps the two of them in the picture
      c.fov = cine.fov * (c.aspect < 1.5 ? Math.min(1.5, 1.5 / c.aspect) : 1);
      c.updateProjectionMatrix();
      this.feel.reduced = this.reducedMotion;
      this.feel.applyCamera(c);
      return;
    }
    if (this.fp) {
      this.updateCameraFp(dt);
      return;
    }
    const look = this.input.look;
    this.camYaw -= look.x * 0.0055;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + look.y * 0.0035, -0.45, 0.7);
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const seated = this.pSeat !== null;
    const room = this.pRoom;
    const fl = room.floorAt(this.pPos.x, this.pPos.y);
    const head = this.v3.set(this.pPos.x, seated && this.pSeat ? this.pSeat.pos.y + 1.25 : fl + 1.62, this.pPos.y);
    const portrait = this.camera.aspect < 1;
    const dist = seated ? 2.4 : portrait ? 3.4 : 2.7;
    const shoulder = seated ? 0 : portrait ? 0.22 : 0.36;
    const desired = this.v3b.set(
      head.x - fx * dist * Math.cos(this.camPitch) + -fz * shoulder,
      head.y + 0.22 + Math.sin(this.camPitch) * dist,
      head.z - fz * dist * Math.cos(this.camPitch) + fx * shoulder,
    );
    // Stay inside the room the player is in (walls, ceiling); outdoors only the building fronts bound it
    desired.x = THREE.MathUtils.clamp(desired.x, room.minX + 0.25, room.maxX - 0.12);
    desired.z = THREE.MathUtils.clamp(desired.z, room.minZ + 0.14, room.maxZ - 0.14);
    desired.y = THREE.MathUtils.clamp(desired.y, fl + 0.6, room.ceil !== null ? room.ceil - 0.12 : fl + 6);
    const k = 1 - Math.exp(-dt * 14);
    this.camPos.lerp(desired, k);
    this.camera.position.copy(this.camPos);
    this.camLook.set(head.x + fx * 2.2, head.y - 0.25 - Math.sin(this.camPitch) * 1.4, head.z + fz * 2.2);
    this.camera.lookAt(this.camLook);
    // Feel: tiny trauma shake (≤ 0.06 units), pitch kick, FOV punch / glare push-in
    this.feel.reduced = this.reducedMotion;
    this.feel.applyCamera(this.camera);
  }

  /** The body is at (x, z) now: how much of the way there is left to the eyes (`eyesOff`). `dt` is real time. */
  private follow(x: number, z: number, dt: number): void {
    const gone = Math.max(0, this.time - this.wasT);
    this.wasT = this.time;
    const sx = x - this.wasAt.x;
    const sz = z - this.wasAt.y;
    this.wasAt.set(x, z);
    const step = Math.hypot(sx, sz);
    if (step > 2.4 || this.backT > 0) this.eyesOff.set(0, 0); // another place altogether, or a scene was on
    else {
      // what its speed does not explain, nor what it did all along (carried by something); being held up explains itself
      let ox = 0;
      let oz = 0;
      let odd = Infinity;
      for (const v of [this.pVel, this.wasV]) {
        let x1 = sx - v.x * gone;
        let z1 = sz - v.y * gone;
        const back = x1 * v.x + z1 * v.y;
        if (back < 0) {
          const k = back / v.lengthSq();
          x1 -= v.x * k;
          z1 -= v.y * k;
        }
        const q = Math.hypot(x1, z1);
        if (q >= odd) continue;
        odd = q;
        ox = x1;
        oz = z1;
      }
      if (odd > 0.05) this.eyesOff.set(this.eyesOff.x - ox, this.eyesOff.y - oz).clampLength(0, 1.3);
    }
    if (gone > 1e-3) this.wasV.set((this.wasV.x + sx / gone) / 2, (this.wasV.y + sz / gone) / 2);
    this.eyesOff.multiplyScalar(Math.exp(-dt * 13));
    if (this.eyesOff.lengthSq() < 1e-6) this.eyesOff.set(0, 0);
  }

  /**
   * First person: the camera is the player's eyes at 1.6 m. Drag turns the head, walking bobs it,
   * the vehicle leans it. The player's collision radius keeps it out of walls and other heads;
   * only the ceiling needs a clamp (bob + shake under a 2.35 m bus roof).
   */
  private updateCameraFp(dt: number): void {
    if (this.touch && dt < 0.2 && !this.stiff) this.turnHead(dt);
    let { look } = this.input;
    if (this.touch) {
      const k = 1 - Math.exp(-dt / 0.028);
      const { glide } = this;
      glide.add(look);
      look = this.v2.copy(glide).multiplyScalar(k);
      glide.sub(look);
    }
    this.camYaw -= look.x * 0.0046;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + look.y * 0.0036, -1.2, 1.1);
    if (this.sitTurn > 0) {
      // sitting down turns the body round: the eyes end up looking where the seat faces, not at its back
      this.sitTurn = this.pSeat ? this.sitTurn - dt : 0;
      const k = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
      if (this.pSeat) {
        this.camYaw = lerpAngle(this.camYaw, this.turnYaw, k);
        this.camPitch += (this.turnPitch - this.camPitch) * k;
      }
    }
    const room = this.pRoom;
    const fl = room.floorAt(this.pPos.x, this.pPos.y);
    // knocked over: up in an arc, then flat on the back looking at the sky
    const lay = this.knockPose();
    const hop = this.knockT >= 0 && this.knockT < KNOCK_FALL ? Math.sin((this.knockT / KNOCK_FALL) * Math.PI) * 0.55 : 0;
    const b = this.body;
    // sitting down and getting up ease; the feet and what they do come from the body, with no lag of its own
    if (this.pSeat) this.eyeY = this.pSeat.pos.y + EYE_SEATED;
    this.seatK += ((this.pSeat ? 1 : 0) - this.seatK) * (1 - Math.exp(-dt * 11));
    const stand = this.pSeat ? fl + EYE_HEIGHT : b.eyeY + (KNOCK_EYE - EYE_HEIGHT) * lay + hop;
    const eyes = stand + (this.eyeY - stand) * this.seatK;
    const fast = b.move === 'ride' ? THREE.MathUtils.clamp((this.pVel.length() - 7) * 1.05, 0, 15) : b.move === 'fly' ? 9 : b.move === 'slide' ? 7 : b.move === 'dash' ? 4 : this.player.run * 4.5;
    this.fovMove += ((this.pSeat || this.reducedMotion ? 0 : fast) - this.fovMove) * (1 - Math.exp(-dt * 9));
    this.camRoll *= Math.exp(-dt * 7);
    this.rollNow += (this.camRoll - this.rollNow) * (1 - Math.exp(-dt * 48));
    if (b.move !== 'ride') this.tiltTo *= Math.exp(-dt * 7);
    this.camTilt += (this.tiltTo - this.camTilt) * (1 - Math.exp(-dt * 14)); // (a bend begins at once, a head does not)
    const walk = this.reducedMotion || this.pSeat ? 0 : this.player.walkAmount;
    const ph = this.player.walkPhase;
    const bobY = Math.sin(ph * 2) * (0.03 + 0.022 * this.player.run) * walk;
    const bobX = Math.cos(ph) * (0.02 + 0.016 * this.player.run) * walk;
    let y = eyes + bobY;
    if (room.ceil !== null) y = Math.min(y, room.ceil - 0.2);
    const ex = this.pSeat ? this.pSeat.pos.x : this.pPos.x;
    const ez = this.pSeat ? this.pSeat.pos.z : this.pPos.y;
    this.follow(ex, ez, dt);
    // right = (-cos yaw, sin yaw)
    this.camera.position.set(ex + this.eyesOff.x - Math.cos(this.camYaw) * bobX, y, ez + this.eyesOff.y + Math.sin(this.camYaw) * bobX);
    this.camPos.copy(this.camera.position);
    // braking / pulling away tips the head with the vehicle
    const lean = this.pSeat ? 0 : THREE.MathUtils.clamp(-room.accel * 0.006, -0.05, 0.05);
    const tip = this.reducedMotion ? 0 : lay;
    const calm = this.reducedMotion ? 0 : 1;
    // hanging: the head swings with the body; a round kick twists the shoulders; a slide leans back
    const hang = b.move === 'hang';
    this.hangP = hang ? -b.swing * 0.3 : this.hangP * Math.exp(-dt * 9);
    this.hangK += ((hang ? 1 : 0) - this.hangK) * (1 - Math.exp(-dt * 10));
    this.slideK += ((b.move === 'slide' ? 1 : 0) - this.slideK) * (1 - Math.exp(-dt * 16));
    // (another blow may come before the round kick is all the way round: the shoulders come back, they do not jump)
    this.twist = this.leg === 'spin' ? Math.sin(this.legT * Math.PI * 2) * -0.24 : Math.abs(this.twist) < 0.001 ? 0 : this.twist * Math.exp(-dt * 16);
    const roll = this.rollNow + this.camTilt + this.slideK * 0.075 + this.hangK * Math.sin(this.time * 2.1) * 0.02;
    const pitch = this.camPitch + (-0.85 - this.camPitch) * tip + this.hangP * calm;
    this.camera.rotation.set(-pitch + lean * Math.sin(this.camYaw), this.camYaw + this.yawLag + Math.PI + this.twist * calm, Math.cos(ph) * (0.006 + 0.006 * this.player.run) * walk - lean * Math.cos(this.camYaw) + tip * 0.3 + roll * calm, 'YXZ');
    if (this.backT > 0) {
      this.backT -= dt;
      const k = THREE.MathUtils.smoothstep(this.backT / 0.3, 0, 1);
      this.camera.position.lerp(this.backPos, k);
      this.camera.quaternion.slerp(this.backQ, k);
    }
    this.feel.reduced = this.reducedMotion;
    this.feel.applyCamera(this.camera);
  }

  // ---------------------------------------------------------------- game feel

  /** Runs every frame before the simulation: real-time feel clocks, kick wind-up, aim preview. */
  private feelPre(realDt: number): void {
    this.feel.update(realDt);
    // take last frame's additive lean off again so the sim sees its own pose
    this.player.pose.rotation.x -= this.leanApplied;
    this.leanApplied = 0;

    // Kick: lean back while winding up, then connect
    if (this.kickWind > 0) {
      this.kickWind -= realDt;
      this.leanNow = -0.3 * Math.min(1, 1.35 - Math.max(0, this.kickWind) / KICK_WINDUP);
      if (this.kickWind <= 0) {
        if (this.phase === 'play') this.kickLands();
        else this.leanNow = 0;
      }
    } else if (this.hitstop <= 0) {
      this.leanNow *= Math.exp(-realDt * 9);
      if (Math.abs(this.leanNow) < 0.002) this.leanNow = 0;
    }
    if (this.hitstop <= 0) this.gunRecoil *= Math.exp(-realDt * 10);
    // the leg stays out while the picture is frozen on the hit
    if (this.leg !== 'none' && this.hitstop <= 0) {
      this.legT += realDt / this.legDur;
      if (this.legT >= 1) this.leg = 'none';
    }

    if (this.held && this.phase === 'play') this.updateAim();
    else this.fx.hideAim();
  }

  /** Runs after people are animated: additive lean + gun-arm recoil on top of the base pose. */
  private feelPost(): void {
    if (this.fp) return; // no body to lean: the view model and the camera kick carry it
    if (this.leanNow !== 0 && !this.pSeat) {
      this.player.pose.rotation.x += this.leanNow;
      this.leanApplied = this.leanNow;
    }
    if (this.gunRecoil > 0.01) {
      this.player.armR.rotation.x -= this.gunRecoil * 0.55;
      this.player.armR.rotation.z -= this.gunRecoil * 0.12;
    }
  }

  /**
   * Throw preview: integrate the same launch the throw would use until its first contact,
   * draw it as flowing dots, and glow the window / door it would leave through.
   */
  private updateAim(): void {
    const h = this.held;
    if (!h) return;
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const power = this.awaken > 0 ? 1.5 : 1;
    const person = h.kind === 'npc';
    let x: number;
    let y: number;
    let z: number;
    let vy: number;
    const sp = (person ? 7.5 : 9) * power;
    if (person) {
      const hp = this.holdPoint(this.v3);
      x = hp.x;
      z = hp.z;
      y = hp.y;
      vy = 1.6;
    } else if (h.mesh) {
      x = h.mesh.position.x;
      y = h.mesh.position.y;
      z = h.mesh.position.z;
      vy = 3.5;
    } else return;
    const vx = fx * sp;
    const vz = fz * sp;
    let room = this.pRoom;
    const margin = person ? 0.3 : 0.1;
    const rest = person ? 0.32 : 0.08;
    const pts = this.aimPts;
    const end = this.aimEnd;
    end.ring = false;
    let kind: AimKind = 0;
    let n = 0;
    let fl = room.floorAt(x, z);
    for (let i = 0; i < AIM_STEPS; i += 1) {
      pts[n * 3] = x;
      pts[n * 3 + 1] = y;
      pts[n * 3 + 2] = z;
      n += 1;
      vy -= GRAVITY * AIM_DT;
      x += vx * AIM_DT;
      y += vy * AIM_DT;
      z += vz * AIM_DT;
      fl = room.floorAt(x, z);
      if (person && room.ceil !== null && y > room.ceil - 0.35) {
        y = room.ceil - 0.35;
        vy = -Math.abs(vy) * 0.3;
      }
      const side = wallCrossed(room, x, z, margin);
      if (side) {
        const o = openingAt(room, side, x, y, z, person);
        const nrm = wallNormal(side);
        if (o?.next && sameSpace(room, o.next)) {
          // over the kerb and on
          if ((x - room[side]) * nrm.x + (z - room[side]) * nrm.z > 0) room = o.next;
          continue;
        }
        if (o && (o.kind === 'pane' || o.kind === 'exit' || o.next !== null)) {
          // it leaves through this opening: glow it
          kind = 1;
          end.x0 = o.from;
          end.x1 = o.to;
          end.y0 = o.kind === 'pane' ? o.y0 : fl + 0.1;
          end.y1 = o.kind === 'pane' ? o.y1 : Math.min(o.y1, fl + 2.05);
          end.plane = room[side] - (nrm.x + nrm.z) * 0.02;
          end.wallZ = nrm.z !== 0;
          // carry the arc a little past the wall so it visibly leaves
          if (nrm.x !== 0) x = room[side] + nrm.x * 0.35;
          else z = room[side] + nrm.z * 0.35;
        } else if (nrm.x !== 0) x = room[side] - nrm.x * margin;
        else z = room[side] - nrm.z * margin;
        break;
      }
      if (person && y < fl + 0.95) {
        let blocked = false;
        for (const b of room.obstacles) {
          if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) {
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }
      if (person && y < fl + 1.7) {
        let hit: Npc | null = null;
        for (const o of this.npcs) {
          if (o === h.npc || !sameSpace(o.room, room) || !(o.state === 'stand' || o.state === 'walk' || o.state === 'attention')) continue;
          const dx = o.pos.x - x;
          const dz = o.pos.y - z;
          if (dx * dx + dz * dz < 0.3) {
            hit = o;
            break;
          }
        }
        if (hit) {
          kind = 2;
          end.ring = true;
          end.x0 = hit.pos.x;
          end.x1 = hit.pos.y;
          break;
        }
      }
      if (y < fl + rest) {
        y = fl + rest;
        end.ring = true;
        end.x0 = x;
        end.x1 = z;
        break;
      }
    }
    if (n < AIM_STEPS) {
      pts[n * 3] = x;
      pts[n * 3 + 1] = y;
      pts[n * 3 + 2] = z;
      n += 1;
    }
    this.fx.setAim(pts, n, kind, this.time);
    if (kind === 1 && end.wallZ) this.fx.aimPaneAt((end.x0 + end.x1) / 2, (end.y0 + end.y1) / 2, end.plane, end.x1 - end.x0, end.y1 - end.y0);
    else if (end.ring) this.fx.aimRingAt(end.x0, fl + (kind === 2 ? 1.95 : 0.04), end.x1, kind === 2 ? 0.9 : 1);
  }

  private snapCamera(): void {
    this.eyeY = this.pRoom.floorAt(this.pPos.x, this.pPos.y) + EYE_HEIGHT;
    this.seatK = this.pSeat ? 1 : 0;
    this.camPos.set(this.pPos.x + 2, 1.9, this.pPos.y + 0.4);
    this.updateCamera(1);
  }

  // ---------------------------------------------------------------- HUD

  private clockText(): string {
    const [h0, m0] = DAYS[this.day].clock;
    const minutes = h0 * 60 + m0 + Math.floor(this.playTime / 8) + this.clockOffset;
    return `${Math.floor(minutes / 60) % 24}:${String(minutes % 60).padStart(2, '0')}`;
  }

  private readonly headV = new THREE.Vector3();
  private readonly headOf = (n: Npc): THREE.Vector3 => n.person.head.getWorldPosition(this.headV);
  private loopDt = 0;
  private cueNow: Ask | 'free' | null = null;
  private static readonly CUES: Record<Ask | 'free', string> = {
    hit: '{hit} 반격', back: '{hit} 반격', jump: '{jump} 점프', hang: '{hang} 매달리기', side: '{dodge} 회피', duck: '{run} {hit} 숙이기', free: '{mash} 뿌리치기',
  };
  /** What to press this very moment, in the middle of the picture: the colour is that of the mark over their head. */
  private updateCue(): void {
    const may = this.phase === 'play' && !this.cine.on && !this.late && this.knockT < 0 && !this.pSeat;
    const ask = may ? (this.fight.holder ? 'free' : this.touch ? this.askNow : this.fight.cue()) : null;
    if (ask !== this.cueNow) {
      this.cueNow = ask;
      const c = this.el['cue'];
      c.hidden = ask === null;
      if (ask) {
        c.className = `tell-${ask === 'free' ? 'hit' : ask}`;
        words(c, this.touch ? this.task.word : Game.CUES[ask]);
      }
    }
    const q = this.load > BAG_UP ? Math.min(1, (this.load - BAG_UP) / (BAG_FULL - BAG_UP)) : 0;
    hide(this.el['charge'], q <= 0);
    if (q > 0) {
      this.el['charge'].style.setProperty('--q', q.toFixed(3));
      this.el['charge'].classList.toggle('full', q >= 1);
    }
    if (!this.el['boss'].hidden) {
      const f = this.npcs.find((n) => n.f && (n.f.guard || n.f.style === 'boss') && n.f.awake && n.f.state !== 'ko' && sameSpace(n.room, this.pRoom))?.f;
      const open = f?.state === 'recover' || f?.state === 'stagger';
      setText(this.el['boss-state'], !f ? '' : open ? '빈틈' : '막는 중');
      this.el['boss'].classList.toggle('open', !!f && open);
      this.el['boss'].classList.toggle('fury', f?.duel?.fury === 2);
    }
  }

  private coachT = 9;
  /** One more thing the button can do, now and then, while there is somebody to try it on. Each once per save. */
  private coach(dt: number): void {
    if (this.phase !== 'play' || this.late || this.touch || this.params.has('nostory')) return;
    this.coachT -= dt;
    if (this.coachT > 0 || this.hintT > 0 || this.cueNow || this.pSeat || this.body.move !== 'walk') return;
    const { hints } = this.camp.data;
    if (!this.npcs.some((n) => n.f?.awake && !n.f.guard && n.f.state === 'near' && sameSpace(n.room, this.pRoom) && n.pos.distanceTo(this.pPos) < 5)) return;
    const next = (['hook', 'bag', 'mule', 'slide', 'axe', 'push', 'stomp'] as const).find((t) => !hints.includes(`trick-${t}`) && !hints.includes(`tell-${t}`));
    this.coachT = next ? 20 : 1e9;
    if (next) this.showHint(`tell-${next}`, `${TRICKS[next].how}  ?`, { dur: 5 });
  }

  private rankNow = -1;
  /** On the right: what it looks like, how far to the next word, how many in a row. */
  private updateStyle(): void {
    if (this.foundT > 0) {
      this.foundT -= this.loopDt;
      if (this.foundT <= 0) this.el['found'].hidden = true;
    }
    const e = this.el['style'];
    const { rank, share, value } = this.style;
    hide(e, value < 0.4 && this.streak < 2);
    if (e.hidden) return;
    if (rank !== this.rankNow) {
      this.rankNow = rank;
      setText(e.children[0] as HTMLElement, RANKS[rank]);
      e.dataset.rank = String(rank);
    }
    ((e.children[1] as HTMLElement).children[0] as HTMLElement).style.width = `${Math.round(share * 100)}%`;
    setText(this.el['streak'], this.streak >= 2 ? `${this.streak}연타` : '');
  }

  private updateHud(): void {
    setText(this.el['clock'], this.clockText());
    this.el['rage-fill'].style.width = `${this.awaken > 0 ? 100 : this.rage}%`;
    this.el['sleep-fill'].style.width = `${100 - this.sleepy}%`;
    this.el['sleep-fill'].classList.toggle('low', this.sleepy > 70);
    this.updateStyle();
    // red round the edges: a blow, a heart that is heard, somebody who has lost his temper
    const mad = this.el['boss'].classList.contains('fury') ? 0.2 + 0.12 * Math.sin(this.time * 14.7) : 0;
    this.el['hurt'].style.opacity = Math.max(this.hurtT * 0.75, this.beat * 0.62, mad).toFixed(2);
    setText(this.el['force-count'], String(this.forceCount));
    const dots = '●'.repeat(this.ammo) + '○'.repeat(Math.max(0, this.mod.ammo - this.ammo));
    setText(this.el['ammo'], dots);
    hide(this.el['awaken'], !(this.awaken > 0));
    if (this.awaken > 0) setText(this.el['awaken'], `각성  ${Math.ceil(this.awaken)}초 동안 세다`);
    setText(this.el['objective'], this.zone.objective(this.api));
    this.updateGoals();
    this.updateCue();
    const playing = this.phase === 'play';
    if (playing && !this.cine.on) this.hpBars.update(this.loopDt, this.npcs, (n) => sameSpace(n.room, this.pRoom), this.pPos, this.headOf, this.camera, this.cssW, this.cssH);
    else this.hpBars.clear();

    // Sleepiness: vignette + closing eyelids
    const sl = this.sleepy / 100;
    this.el['vignette'].style.opacity = Math.min(0.85, sl * 0.9 + (this.awaken > 0 ? 0.3 + this.surge * 0.5 : 0)).toFixed(3);
    this.el['vignette'].classList.toggle('red', this.awaken > 0);
    const lid = Math.max(this.dozeLid, sl > 0.65 ? ((sl - 0.65) / 0.35) * (0.55 + Math.sin(this.time * 1.3) * 0.12) : 0);
    this.el['lid-top'].style.transform = `translateY(${-100 + lid * 100}%)`;
    this.el['lid-bottom'].style.transform = `translateY(${100 - lid * 100}%)`;

    // Target tag
    const t = this.aimTarget;
    const tag = this.el['target-tag'];
    if (this.phase === 'play' && !this.cine.on && t && !this.held && !this.fx.tells.over(t.person.head) && !((t.f?.guard || t.f?.style === 'boss') && !this.el['boss'].hidden)) {
      const p = this.headPos(t).add(this.v3b.set(0, 0.55, 0)).project(this.camera);
      if (p.z < 1) {
        // inside the safe box: under the HUD, above the buttons, not half off the side (the tag is about 110 x 28 px)
        const w = this.cssW;
        const box = overlayBox(this.cssW, this.cssH);
        const tx = Math.max(55 + box.side, Math.min(w - 55 - box.side, (p.x * 0.5 + 0.5) * w));
        const ty = this.fx.above(tx, 100, Math.max(box.top + 28, Math.min(box.bottom, this.hpBars.top(t) ?? (-p.y * 0.5 + 0.5) * this.cssH)), 24);
        place(tag, tx, ty);
        hide(tag, ty < box.top + 24 || !t.isVillain || t.data.wall === 1); // a bubble fills the top of the picture: what they say matters more
        const info = VILLAIN_INFO[t.kind];
        const name = t.isVillain ? (t.label ?? info.name) : t.kind !== 'none' ? '정신 차림' : '승객';
        if (this.el['target-name'].textContent !== name) this.el['target-name'].textContent = name;
        tag.classList.toggle('villain', t.isVillain);
      } else hide(tag, true);
    } else hide(tag, true);

    // Sitting is automatic, so the only words are the cue to stop by a free seat (low on the screen, clear of faces).
    let prompt = '';
    if (this.phase === 'play' && !this.pSeat) {
      if (this.seatTarget && this.seatTarget !== this.noSitSeat && !this.held && this.body.move === 'walk' && !this.fight.engaged()) {
        const kind = this.seatKind(this.seatTarget);
        if (kind === 'priority') prompt = this.priorityTried ? '노약자석. 비워 두자' : '노약자석';
        else prompt = kind === 'taken' && this.takenTried ? '주인 있는 자리' : '멈추면 앉는다';
      }
      if (this.button) prompt = this.button.ware ? '' : this.button.word;
      // (the one button says so itself)
      if (this.touch && (this.button || this.mayTakeSeat())) prompt = '';
    } else if (this.phase === 'play' && this.mayStand()) prompt = '움직이면 일어난다';
    hide(this.el['prompt'], prompt === '');
    if (this.promptNow !== prompt) {
      this.promptNow = prompt;
      words(this.el['prompt'], prompt);
    }
    this.showWare();
  }
  private promptNow = '';

  private wareNow = '';
  /** Over the thing that is looked at: what it is, what it does, what it costs, and how to take it. */
  private showWare(): void {
    const e = this.el['ware'];
    const b = this.phase === 'play' && this.button?.ware ? this.button : null;
    const p = b ? this.v3.copy(b.at).project(this.camera) : null;
    hide(e, !p || p.z >= 1);
    if (!b?.ware || !p || p.z >= 1) return;
    const [w, h] = [this.cssW, this.cssH];
    const x = Math.max(130, Math.min(w - 130, (p.x * 0.5 + 0.5) * w));
    const y = Math.max(150, Math.min(h - 40, (-p.y * 0.5 + 0.5) * h));
    e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    const { name, does, price, poor, had = 0, of = 1, more = '' } = b.ware;
    const now = [name, does, price, poor, had, of, more, b.word].join('|');
    if (now === this.wareNow) return;
    this.wareNow = now;
    const [tag, small, how] = e.children as unknown as HTMLElement[];
    const [title, dots, cost] = tag.children as unknown as HTMLElement[];
    title.textContent = name;
    dots.replaceChildren(...Array.from({ length: of > 1 ? of : 0 }, (_, i) => {
      const d = document.createElement('u');
      d.classList.toggle('got', i < had);
      return d;
    }));
    cost.textContent = price;
    small.textContent = does;
    if (more) {
      const plus = document.createElement('em');
      plus.textContent = more;
      small.append(plus);
    }
    e.classList.toggle('poor', !!poor);
    words(how, b.word);
    e.classList.remove('new');
    void e.offsetWidth;
    e.classList.add('new');
  }

  // ---------------------------------------------------------------- zones

  /** What zones may touch: a narrow façade over this class (see game/zone.ts). */
  private makeApi(): GameApi {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const g = this;
    const player = {
      get pos() {
        return g.pPos;
      },
      get vel() {
        return g.pVel;
      },
      get yaw() {
        return g.pYaw;
      },
      get room() {
        return g.pRoom;
      },
      get person() {
        return g.player;
      },
      get seat() {
        return g.pSeat;
      },
      get down() {
        return g.knockT >= 0 || g.knockSafe > 0;
      },
    };
    return {
      get scene() {
        return g.scene;
      },
      get camera() {
        return g.camera;
      },
      get fx() {
        return g.fx;
      },
      get audio() {
        return g.audio;
      },
      get feel() {
        return g.feel;
      },
      get npcs() {
        return g.npcs;
      },
      player,
      get phase() {
        return g.phase;
      },
      get playTime() {
        return g.playTime;
      },
      get time() {
        return g.time;
      },
      rng: () => g.rng(),
      spawnNpc: (kind, look, x, z, yaw, room, owner, opts?: SpawnOpts) => g.spawnNpc(kind, look, x, z, yaw, room, owner, opts?.parent),
      removeNpc: (n) => g.removeNpc(n),
      releaseHome: (n) => g.releaseHome(n),
      holdNpc: (n) => g.holdNpc(n),
      releaseNpc: (n) => g.releaseNpc(n),
      seatNpc: (n, seat) => g.seatNpc(n, seat),
      getUp: (n) => g.getUp(n),
      randomLook: (kind) => g.randomLook(kind),
      headPos: (n) => g.headPos(n),
      lookAt: (n, p, gain) => g.lookAt(n, p, gain),
      say: (n, text, dur = 1.8, kind: BubbleKind = 'say') => g.fx.bubble(text, () => g.headPos(n), dur, kind),
      sayAt: (follow, text, dur = 1.8, kind: BubbleKind = 'say') => g.fx.bubble(text, follow, dur, kind),
      later: (ms, fn) => g.later(ms, fn),
      addRage: (v) => {
        g.rage = THREE.MathUtils.clamp(g.rage + v, 0, 100);
      },
      hitstop: (s) => {
        g.hitstop = Math.max(g.hitstop, s);
      },
      slowmo: (s) => {
        g.slowmo = Math.max(g.slowmo, s);
      },
      credit: (n) => g.creditVillain(n),
      placePlayer: (room, x, z, yaw) => g.placePlayer(room, x, z, yaw),
      knockDown: (vx, vz) => g.knockDown(vx, vz),
      launch: (n, vx, vz) => g.launch(n, vx, vz),
      setEnvironment: (env) => g.setEnvironment(env),
      finish: (result, title, lines) => g.finish(result, title, lines),
      addMinutes: (min) => {
        g.clockOffset += min;
      },
      get stats() {
        return g.stats;
      },
      get fight() {
        return g.fight;
      },
      get cine() {
        return g.cine;
      },
      get body() {
        return g.body;
      },
      get day() {
        return g.day;
      },
      get camYaw() {
        return g.camYaw;
      },
      get camPitch() {
        return g.camPitch;
      },
      get health() {
        return ((100 - g.sleepy) / 100) * g.mod.maxHp;
      },
      get touch() {
        return g.touch;
      },
      stat: (key, by = 1) => {
        g.stats[key] += by;
      },
      tip: (v, at) => g.tip(v, at),
      known: (who) => this.camp.data.dex[`v:${who}`] ?? 0,
      purse: {
        left: () => g.stats.tips - g.stats.paid,
        pay: (v) => {
          if (g.stats.tips - g.stats.paid < v) return false;
          g.stats.paid += v;
          return true;
        },
      },
      hurt: (dmg, dx, dz, push, from = null) => g.hurtPlayer(dmg, dx, dz, push, from),
      strike: (n, b, power = 1) => g.strike(n, b, power),
      heal: (v) => g.heal(v),
      banner: (title, sub = '') => g.showBanner(title, sub),
      hint: (key, text, opts) => g.showHint(key, text, opts),
      boss: (name, left) => g.showBoss(name, left),
      message: (from, text) => g.menu.toast(from, text),
      checkpoint: (id) => {
        if (g.check?.id !== id) g.rest();
        g.check = { id, stats: { ...g.stats, taught: g.forceCount, strikes: g.strikes }, time: g.playTime };
      },
      mayCut: (gap) => g.mayCut(gap),
      mayShow: () => g.mayShow(),
      shown: () => {
        g.shownAt = g.time;
      },
      lastDown: (n) => g.lastDown(n),
      aim: (yaw, pitch) => {
        g.camYaw = yaw;
        if (pitch !== undefined) g.camPitch = pitch;
      },
      tilt: (roll) => {
        g.tiltTo = roll;
      },
      swing: (leg, dur = 0.4) => g.swing(leg, dur),
      reload: (n = 1) => {
        g.ammo = Math.min(g.mod.ammo, g.ammo + n);
      },
      get mods() {
        return g.mod;
      },
      get lid() {
        return g.mod.lid > 0 ? 1 - g.lidT / LID[Math.min(LID.length, g.mod.lid) - 1] : 0;
      },
      get late() {
        return g.late;
      },
      shop: {
        money: () => g.camp.data.money,
        level: (id) => g.camp.level(id),
        buy: (id) => {
          const u = UPGRADES.find((q) => q.id === id);
          const p = u ? g.camp.price(u) : null;
          return u && p !== null && g.camp.buy(u) ? p : 0;
        },
        done: () => {
          for (const a of g.camp.check()) g.menu.achieved(a);
          g.applyMods();
        },
      },
      wear: (what) => g.wear(what),
      carry: (things) => g.vm.carry(things),
      knows: (id) => g.camp.data.hints.includes(`trick-${id}`),
      leave: () => void g.goHome(),
      doze: (lid) => {
        g.dozeLid = lid;
      },
      pinSeat: (on) => {
        g.pinned = on;
      },
      nowSit: () => {
        g.noSitSeat = null;
        const s = g.pSeat;
        if (!s || s.pink || s.bench || g.borrow) return false;
        g.settle(s);
        return true;
      },
    };
  }

  /** A big word that stays before the eyes, `y` above the middle: a place ahead would be run past at once. */
  private shout(text: string, y: number, scale: number): void {
    const at = new THREE.Vector3();
    const here = (): THREE.Vector3 => this.vm.toWorld(this.camera, 0, y, -1, at);
    this.fx.pop(text, here(), 'gun', scale, here);
  }

  private headPos(n: Npc | null): THREE.Vector3 {
    if (!n && this.fp) {
      // "at the player" in first person = a little in front of the eyes, where a pop can be read
      const out = new THREE.Vector3(0, -0.12, -1.25);
      return this.camera.localToWorld(out);
    }
    const person = n ? n.person : this.player;
    return person.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0));
  }

  // ---------------------------------------------------------------- tests

  private readonly seenKinds = new Set<string>();
  /** A head that does not help (to compare). */
  private stiff = false;
  private installTestHooks(): void {
    if (!TESTING) return; // they skip, teleport and win the run
    window.__THREE_GAME_TEST_HOOKS__ = {
      /** The people themselves, to put somebody exactly where something went wrong. */
      npcs: () => this.npcs,
      seed: (value: number) => {
        this.rng = createSeededRandom(value);
      },
      setState: (name: string) => {
        if (!['title', 'active-play', 'won', 'lost'].includes(name)) throw new Error(`Unknown test state: ${name}`);
        this.resetRun();
        if (name !== 'title') this.startRun();
        if (name === 'won') {
          const seat = this.pRoom.seats.find((s) => s.occupant === null && !s.bag && !s.reserved && !s.bench);
          if (seat) this.sitDown(seat);
        }
        if (name === 'lost') {
          this.sleepy = 100;
          this.lose();
        }
        this.render();
        this.publishDiagnostics();
        return { state: name };
      },
      setPausedForScreenshot: (paused: boolean) => {
        this.pausedForScreenshot = paused;
      },
      setReducedMotion: (enabled: boolean) => {
        this.reducedMotion = enabled;
      },
      hideDebugUi: () => {},
    };
    window.__TOEGEUN_DEBUG__ = {
      scene: () => this.scene,
      /** All of it, for the pictures (assets_src/front). */
      game: () => this,
      sleep: () => {
        this.sleepy = 100;
      },
      rage: (v: number) => {
        this.rage = v;
      },
      people: () =>
        this.npcs.map((n) => ({ kind: n.kind, state: n.state, room: n.room.id, x: +n.pos.x.toFixed(2), z: +n.pos.y.toFixed(2), resolved: n.resolved })),
      /** Somebody who fights back, `dist` metres in front of the player (turn = rad off the view). */
      foe: (style: FightStyle, dist = 3, turn = 0, opts: ArmOpts = {}) => {
        const a = this.camYaw + turn;
        const n = this.spawnNpc('shover', this.randomLook('stand'), this.pPos.x + Math.sin(a) * dist, this.pPos.y + Math.cos(a) * dist, a + Math.PI, this.pRoom);
        n.state = 'stand';
        this.fight.arm(n, style, opts);
        return this.npcs.indexOf(n);
      },
      /** Fingers or keys, whatever this machine has. */
      touch: (on: boolean) => this.setTouch(on),
      stiff: (on: boolean) => {
        this.stiff = on;
      },
      /** The one button: what it is for, what is on its way, and what the player does. */
      thumb: () => ({ ...this.task, danger: this.danger && { ask: this.danger.ask, left: +this.danger.left.toFixed(2) }, move: this.body.move, safe: +this.hurtSafe.toFixed(2), rest: +this.thumb.rest.toFixed(2), room: this.body.room.id, raw: ((c) => c && { ask: c.ask, left: +c.left.toFixed(2), open: c.open })(this.fight.coming()), rooms: this.npcs.filter((n) => n.who).map((n) => `${n.who}@${n.room.id} ${n.state} d${n.pos.distanceTo(this.pPos).toFixed(2)}`) }),
      /** One of the villains, awake, `dist` metres in front of the player. */
      villain: (id: VillainId, dist = 4, turn = 0, opts: FoeOpts = {}) => {
        const a = this.camYaw + turn;
        const n = spawnVillain(this.api, this.zone, id, this.pRoom, this.pPos.x + Math.sin(a) * dist, this.pPos.y + Math.cos(a) * dist, { yaw: a + Math.PI, sight: 20, ...opts });
        return this.npcs.indexOf(n);
      },
      /** The player right in front of the first of them, face to face. */
      facing: (dist = 1.4) => {
        const n = this.npcs[0];
        if (!n) return null;
        const h = n.person.head.getWorldPosition(new THREE.Vector3());
        this.body.place(this.pRoom, h.x + Math.sin(n.yaw) * dist, h.z + Math.cos(n.yaw) * dist);
        this.syncPlayer();
        this.camYaw = n.yaw + Math.PI;
        this.camPitch = Math.atan2(this.camera.position.y - h.y, dist);
        return [h.x, h.y, h.z];
      },
      /** Somebody of a kind without a name of their own. */
      person: (kind: VillainKind, dist = 2, look: Partial<PersonLook> = {}) => {
        const n = this.spawnNpc(kind, { ...this.randomLook(kind), ...look }, this.pPos.x + Math.sin(this.camYaw) * dist, this.pPos.y + Math.cos(this.camYaw) * dist, this.camYaw + Math.PI, this.pRoom);
        n.state = 'stand';
      },
      /** The 단소 살인마 with everything that belongs to him, `dist` metres ahead. */
      danso: (dist = 6, opts: Partial<DansoOpts> = {}) => {
        startDanso(this.api, this.zone, this.pRoom, { x: this.pPos.x + Math.sin(this.camYaw) * dist, z: this.pPos.y + Math.cos(this.camYaw) * dist, ...opts });
      },
      /** The same for any of the big ones. */
      star: (who: TrainStar, dist = 6, opts: Partial<StarOpts> = {}) => {
        startStar(this.api, this.zone, who, this.pRoom, { x: this.pPos.x + Math.sin(this.camYaw) * dist, z: this.pPos.y + Math.cos(this.camYaw) * dist, ...opts });
      },
      /** Makes the last fighter (or the first of these) do one of their own moves now. */
      go: (move: string, who?: string) => {
        const n = [...this.npcs].reverse().find((q) => q.f && q.f.state !== 'ko' && (!who || q.who === who));
        return n ? this.fight.go(n, move, true) : false;
      },
      /** What somebody of that name can do. */
      movesOf: (who: string) => this.npcs.find((q) => q.who === who)?.f?.moves?.map((m) => ({ id: m.id, wind: m.wind, strike: m.strike, recover: m.recover, near: m.near, far: m.far })) ?? [],
      zone: () => (this.zone as unknown as { debug?(g: GameApi): unknown }).debug?.(this.api),
      zoneDo: (name: string, ...a: unknown[]) => (this.zone as unknown as Record<string, (...x: unknown[]) => unknown>)[name](this.api, ...a),
      /** On to car i of the endless train. */
      leap: (i: number, wish?: TrainStar) => (this.zone as unknown as { leap?(g: GameApi, i: number, w?: TrainStar): void }).leap?.(this.api, i, wish),
      /** Money for the way. */
      tip: (v: number) => this.tip(v, this.headPos(null)),
      /** Something from the cart, for nothing. */
      perk: (id: string, n = 1) => (this.zone as unknown as { perk?(g: GameApi, id: string, n: number): void }).perk?.(this.api, id, n),
      /** The camera is away from the player's eyes: what has to be pressed. */
      cine: () => ({ on: this.cine.on, want: this.cine.want, left: +this.cine.left.toFixed(2), due: +this.cine.due.toFixed(3), t: +this.cine.t.toFixed(2) }),
      /** Where the camera stands, which way it looks, and what stands in this room (for boards.mjs). */
      view: () => {
        const c = this.camera;
        c.updateMatrixWorld();
        const head = (p: Person): number[] => p.head.getWorldPosition(new THREE.Vector3()).toArray();
        const star = this.cine.star;
        const r = star?.room ?? this.pRoom;
        return { m: c.matrixWorld.toArray(), near: c.near, fov: c.fov, aspect: c.aspect, him: star ? head(star.person) : null, me: this.cine.me ? head(this.player) : null, body: this.player.root.uuid, star: star ? this.npcs.indexOf(star) : -1, state: star?.state, room: r.id, box: [r.minX, r.maxX, r.minZ, r.maxZ], seats: r.obstacles.filter((b) => b.stuff === 'seat').map((b) => [b.minX, b.maxX, b.minZ, b.maxZ]) };
      },
      /** The strength of the last fighter with a duel (0..1), or of the last one at all. */
      worn: (share: number) => {
        const n = [...this.npcs].reverse().find((q) => q.f?.duel) ?? [...this.npcs].reverse().find((q) => q.f);
        if (n?.f) n.f.hp = n.f.max * share;
      },
      strangers: () => forget(),
      finish: (id: FinishId | null) => forceFinish(id),
      /** One of the short ones (cuts.ts), now. */
      cut: (what: string, how: BlowKind = 'front') => {
        const n = [...this.npcs].reverse().find((q) => q.f && q.f.state !== 'ko' && q.state !== 'gone');
        if (what === 'back') back(this.api, () => this.upAgain());
        else if (what === 'fall') fall(this.api, n ?? null, () => this.isDown());
        else if (what === 'fury' && n?.f?.duel) {
          n.f.duel.fury = 2;
          n.f.duel.rage();
        } else if (what === 'last' && n) {
          const dx = n.pos.x - this.pPos.x;
          const dz = n.pos.y - this.pPos.y;
          const l = Math.hypot(dx, dz) || 1;
          this.strike(n, { kind: how, dx: dx / l, dz: dz / l, dmg: 999, full: true }, 1);
          glory(this.api, n, how);
        } else if (what === 'answer' && n) glory(this.api, n, 'counter', { dur: 0.62, reel: true }, () => this.fight.stun(n, 1, false));
      },
      duel: (what: 'mid' | 'end', k = 0) => [...this.npcs].reverse().find((q) => q.f?.duel)?.f?.duel?.play(what, k),
      /** How much of the picture is pure black (0..1): where a world has a hole. */
      black: () => {
        const c = this.snapshot();
        const g = c?.getContext('2d');
        if (!c || !g) return -1;
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        let all = 0;
        for (let i = 0; i < d.length; i += 4 * 7) {
          all += 1;
          if (d[i] + d[i + 1] + d[i + 2] < 4) n += 1;
        }
        return n / all;
      },
      offer: () => (this.zone as unknown as { offer?(g: GameApi): void }).offer?.(this.api),
      zoneCall: (name: string, ...a: unknown[]) => (this.zone as unknown as Record<string, (...x: unknown[]) => unknown>)[name](...a),
      hp: (v: number) => {
        this.sleepy = 100 - v;
      },
      fast: (k: number) => {
        this.fast = k;
      },
      bot: (fn: (() => void) | null) => {
        this.bot = fn;
      },
      hint: (text: string) => this.showHint('', text, { again: true }),
      halt: () => this.halt(true),
      visit: (where?: Aside) => this.visit(where),
      /** For the little films: the clock stands still, and every tick() is one picture. */
      film: (on: boolean) => (on ? this.loop.stop() : this.loop.start()),
      /** Draw with this part of the pixels (needs ?fixedres, or the governor takes it back). */
      sharp: (k: number) => {
        this.quality.scale = k;
      },
      tick: (dt: number, n = 2) => {
        for (let i = 0; i < n; i += 1) this.update(dt / n);
        this.render();
      },
      money: (v: number) => {
        this.camp.data.money = v;
        this.menu.card();
      },
      save: () => this.camp.data,
      blows: () => this.blows,
      dealt: () => this.dealt,
      guide: () => (this.guide.on ? { x: this.guide.way.at.x, y: this.guide.way.at.y, z: this.guide.way.at.z } : null),
      time: () => this.playTime,
      god: (on: boolean) => {
        this.mod.hurt = on ? 0 : 1;
      },
      win: () => this.finish('won', '집 도착', ['시험용']),
      lose: () => this.lose(),
      day: (d: DayId) => this.pickDay(d),
      air: () => this.fight.debugAir(),
      /** Pages of the villain book that could be met so far. */
      met: () => {
        for (const n of this.npcs) if (n.f || n.isVillain) this.seenKinds.add(pageKey(n.kind, n.who));
        return [...this.seenKinds];
      },
      foes: () => this.npcs.filter((n) => n.f).map((n) => ({ ...this.fight.debugMove(n), lift: +n.lift.toFixed(2), i: n.person.root.id, who: n.who, mv: n.f!.mv?.id ?? null, style: n.f!.style, t: +n.f!.t.toFixed(2), awake: n.f!.awake, calm: n.f!.calm, wall: n.data.wall === 1, armor: n.f!.armor, move: n.f!.move, st: n.f!.state, hp: n.f!.hp, npc: n.state, x: +n.pos.x.toFixed(2), z: +n.pos.y.toFixed(2), d: +n.pos.distanceTo(this.pPos).toFixed(2), room: n.room.id })),
      threat: (sec = 1) => this.fight.debugThreat(sec),
      tokens: (k: number) => {
        this.fight.tokens = k;
      },
      /** Where a point of the world is in the picture (px; the third below 1 = in front of the eyes). */
      screen: (x: number, y: number, z: number) => {
        const p = new THREE.Vector3(x, y, z).project(this.camera);
        return [(p.x * 0.5 + 0.5) * this.cssW, (0.5 - p.y * 0.5) * this.cssH, p.z];
      },
      body: () => ({ move: this.body.move, y: +this.body.y.toFixed(2), vy: +this.body.vy.toFixed(2), v: +this.pVel.length().toFixed(2), x: +this.pPos.x.toFixed(2), z: +this.pPos.y.toFixed(2), swing: +this.body.swing.toFixed(2), hp: Math.round(100 - this.sleepy), streak: this.streak, best: this.stats.streak, hurt: this.stats.hurt, counters: this.stats.counters, leg: this.leg, combo: this.comboStep, held: this.fight.holder?.f?.style ?? null, foe: this.lastFoe?.f?.style ?? null }),
      rails: () => this.pRoom.rails ?? [],
      /** Nobody else on the stage. */
      empty: (which: boolean | 'awake' = false) => {
        for (const n of [...this.npcs]) if (!which || (which === 'awake' ? n.f?.awake : n.f)) this.removeNpc(n);
      },
      objective: () => this.el['objective'].textContent ?? '',
      autoSit: (on: boolean) => {
        this.autoSitOn = on;
      },
      /** Free seats of the room the player is in (pace bot). */
      seats: () => this.pRoom.seats.filter((q) => q.occupant === null && !q.bag && !q.reserved && !q.bench).map((q) => ({ x: +q.pos.x.toFixed(2), z: +q.pos.z.toFixed(2), ax: +q.aisle.x.toFixed(2), az: +q.aisle.y.toFixed(2) })),
      /** Solid things of that room within r metres. */
      solids: (r = 12) =>
        this.pRoom.obstacles
          .filter((b) => b.maxX > this.pPos.x - r && b.minX < this.pPos.x + r)
          .map((b) => ({ stuff: b.stuff ?? '', top: b.top ?? 0, x0: +b.minX.toFixed(2), x1: +b.maxX.toFixed(2), z0: +b.minZ.toFixed(2), z1: +b.maxZ.toFixed(2) })),
      /** Every seat of that room, with what sitting on it would be. */
      seatKinds: () => this.pRoom.seats.map((q) => ({ x: +q.pos.x.toFixed(2), z: +q.pos.z.toFixed(2), kind: q.bench ? 'bench' : (this.seatKind(q) ?? 'no'), pink: q.pink })),
      teleport: (x: number, z: number) => {
        this.body.place(this.pRoom, x, z);
        this.syncPlayer();
      },
      look: (yaw: number, pitch = 0.3, faceYaw?: number) => {
        this.camYaw = yaw;
        this.camPitch = pitch;
        this.pYaw = faceYaw ?? yaw;
        this.syncPlayer();
      },
      stats: () => ({
        gone: this.npcs.filter((n) => n.state === 'gone').length,
        flying: this.npcs.filter((n) => n.state === 'flying').length,
        down: this.npcs.filter((n) => n.state === 'down').length,
        strikes: this.strikes,
        held: this.held?.kind ?? null,
        melee: this.meleeTarget?.kind ?? null,
        bell: !!this.button,
        knocked: this.knockT >= 0,
        borrow: this.borrow?.kind ?? null,
        aim: this.aimTarget?.kind ?? null,
        ammo: this.ammo,
        violence: +this.violence.toFixed(2),
        glancing: this.npcs.filter((n) => n.glanceT > 0).length,
        seated: !!this.pSeat,
        doze: +this.dozeLid.toFixed(2),
        freeSeats: this.pRoom.seats.filter((s) => s.occupant === null && !s.bag && !s.reserved && !s.bench).length,
        room: this.pRoom.id,
        zone: this.zone.id,
        halted: this.halted,
        yaw: +this.camYaw.toFixed(3),
        pitch: +this.camPitch.toFixed(3),
      }),
    };
  }

  private publishDiagnostics(): void {
    if (!TESTING) return;
    const info = this.renderer.info;
    window.__THREE_GAME_DIAGNOSTICS__ = {
      frame: this.frame,
      elapsed: this.playTime,
      score: this.score,
      targetScore: 1,
      complete: this.phase === 'won',
      phase: this.phase,
      fps: this.fps,
      perf: {
        frames: this.perfFrames,
        avgFps: this.perfMsSum > 0 ? +((this.perfFrames * 1000) / this.perfMsSum).toFixed(1) : 0,
        long: this.perfLong,
        worst5: Math.round(this.worst5),
        scale: this.quality.scale,
        quality: { scale: this.quality.scale, lite: this.quality.lite, locked: this.quality.locked, changes: this.quality.changes },
        prewarm: `${this.prewarmCount}x, last ${this.prewarmMs}ms, warm draw ${this.warmDrawMs}ms`,
        ready: this.ready,
        marks: this.marks,
        longFrames: this.longFrames.slice(-40),
      },
      rage: this.rage,
      sleepy: this.sleepy,
      forceCount: this.forceCount,
      npcs: this.npcs.length,
      player: {
        position: { x: this.pPos.x, y: 0, z: this.pPos.y },
        speed: this.pVel.length(),
      },
      renderer: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        programs: this.renderer.info.programs?.length ?? 0,
      },
      canvas: {
        clientWidth: this.cssW,
        clientHeight: this.cssH,
        width: this.canvas.width,
        height: this.canvas.height,
        drawn: [drawn.x, drawn.y],
        dpr: Math.min(window.devicePixelRatio || 1, this.lowQ ? 1 : 2),
      },
    };
  }
}

/** Assigning textContent replaces the text node even for the same string, which dirties layout. */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

const SILENT = 'toegeun-silent';
function safeStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
