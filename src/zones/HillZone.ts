import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { Sink, softBox, TOY, type ToyMood } from '../entities/Toy';
import { Brawl, type Cast } from '../game/Brawl';
import { foeLook, type FoeOpts } from '../game/foes';
import type { FightStyle } from '../game/Fight';
import { STARS } from '../game/names';
import { startStar } from '../game/stars';
import { WORLD, type Drive, type GameApi, type ShadowPut, type Way, type Zone } from '../game/zone';
import { HillWorld, type Spot } from '../world/HillWorld';
import { makeRoom, type Room } from '../world/Rooms';

/**
 * Thursday: the bus gives up on the snow at the top of the hill, so the way home goes down it in a red rubber
 * tub. Steer, hop, fly off ramps, kick whoever rides up beside you. Half way there is a playground where the
 * way is barred on foot, and at the shops something very large and round starts rolling behind.
 *
 * Riding is simple arithmetic on (x, u): x along the hill, u to the side of the middle of the road.
 */
const COURSE = [
  'top', 'v1', 'v2', 'v1', 'v3', 'v4', 'v1', 'v3', 'v2', 'v1', 'tun',
  'yard', 'p1', 'p2', 'p4', 'p3', 'p1', 'p3', 'p4', 'p2', 'p1', 'p3', 'tun',
  'm1', 'm3', 'm1', 'm2', 'v4', 'm2', 'm1', 'm3', 'v1', 'm2', 'fin',
];
const YARD = COURSE.indexOf('yard');
const BALL = COURSE.lastIndexOf('tun') + 1;
const END = COURSE.length - 1;

type ThingId = 'carA' | 'carB' | 'carC' | 'truck' | 'barrier' | 'heap' | 'sand' | 'ramp' | 'trash' | 'snowman' | 'plow' | 'ice';
type Act = 'crash' | 'light' | 'soft' | 'trip' | 'ramp' | 'truck' | 'man' | 'burst' | 'ice';
const THINGS: Record<ThingId, { hx: number; hu: number; h: number; act: Act; shade: number }> = {
  carA: { hx: 2.15, hu: 0.92, h: 1.35, act: 'crash', shade: 1.5 },
  carB: { hx: 2.25, hu: 0.92, h: 1.55, act: 'crash', shade: 1.5 },
  carC: { hx: 2.1, hu: 0.92, h: 1.35, act: 'crash', shade: 1.5 },
  truck: { hx: 2.6, hu: 0.92, h: 2.0, act: 'truck', shade: 1.6 },
  barrier: { hx: 0.25, hu: 1.15, h: 0.95, act: 'light', shade: 0.6 },
  heap: { hx: 0.95, hu: 1.2, h: 0.5, act: 'soft', shade: 0 },
  sand: { hx: 0.3, hu: 1.0, h: 0.48, act: 'trip', shade: 0.5 },
  ramp: { hx: 1.5, hu: 1.0, h: 0.8, act: 'ramp', shade: 0.7 },
  trash: { hx: 0.7, hu: 0.8, h: 0.8, act: 'burst', shade: 0.6 },
  snowman: { hx: 0.45, hu: 0.5, h: 1.4, act: 'man', shade: 0.45 },
  plow: { hx: 2.6, hu: 1.3, h: 2.1, act: 'crash', shade: 1.7 },
  ice: { hx: 1.8, hu: 0.95, h: 0.1, act: 'ice', shade: 0 },
};
interface Thing {
  id: ThingId;
  x: number;
  u: number;
  mesh: THREE.Group;
  done: boolean;
  /** Knocked loose: flies off. */
  vel: THREE.Vector3 | null;
  spin: number;
  /** Driving: m/s along the road (up the hill is negative). */
  v: number;
}
type Put = [ThingId, number, number, number?];

/** What stands in the way, by kind of road. x within the piece (0..36), u to the side; mirrored at random. */
const STREET: Put[][] = [
  [['ice', 8, -1.4], ['carB', 18, 2.0], ['ice', 27, 1.2], ['snowman', 13, 1.6], ['snowman', 33, -1.6]],
  [['trash', 8, 0.4], ['snowman', 14, 2.2], ['snowman', 16, 2.2], ['barrier', 23, 1.7], ['barrier', 23, -0.5], ['heap', 32, 0.8]],
  [['carA', 9, -2.0], ['carC', 24, 2.0], ['snowman', 16, 0.6], ['snowman', 18.5, 0.2]],
  [['sand', 16, -2.1], ['sand', 16, 0], ['sand', 16, 2.1], ['snowman', 24, -1.2], ['snowman', 26, 0], ['snowman', 28, 1.2]],
  [['truck', 18, -1.5], ['heap', 18, 2.0], ['snowman', 29, -1.5], ['snowman', 31, -1.5]],
  [['barrier', 10, 1.8], ['barrier', 10, -0.4], ['carB', 26, -1.9], ['snowman', 19, -2.2]],
  [['heap', 8, 1.6], ['trash', 17, -1.4], ['carC', 28, 1.9], ['snowman', 22, 1.8]],
  [['ramp', 12, 0], ['sand', 18, -2.1], ['sand', 18, 0], ['sand', 18, 2.1], ['snowman', 30, 0]],
  [['carB', 8, 2.0], ['carA', 18, -1.9], ['carC', 29, 2.0], ['snowman', 13, -1], ['snowman', 24, 1]],
];
const PARK: Put[][] = [
  [['ice', 8, 2], ['heap', 14, -4], ['ice', 17, -1.5], ['snowman', 23, 1], ['snowman', 25, 2.5], ['snowman', 27, 4], ['barrier', 33, -2], ['barrier', 33, 0.3]],
  [['ramp', 8, 4.5], ['snowman', 15, 4.5], ['snowman', 17, 4.5], ['heap', 12, -1], ['trash', 20, 2], ['heap', 27, -4.5], ['ramp', 29, 0], ['snowman', 20, -5.5]],
  [['snowman', 8, -5], ['snowman', 10, -4], ['snowman', 12, -3], ['heap', 18, 1], ['ramp', 24, 4.5], ['snowman', 31, 4.5], ['snowman', 33, 4.5]],
  [['ramp', 10, -3.5], ['heap', 16, 3], ['snowman', 18, -3.5], ['snowman', 20, -3.5], ['barrier', 28, 0], ['barrier', 28, 2.3], ['snowman', 28, -5]],
  [['heap', 7, -2], ['heap', 12, 4], ['snowman', 14, 0], ['snowman', 16, 1.5], ['snowman', 18, 3], ['ramp', 27, 0], ['trash', 22, -5]],
  [['sand', 12, -4.2], ['sand', 12, -2.1], ['sand', 12, 0], ['sand', 12, 2.1], ['snowman', 20, 5], ['snowman', 22, 4], ['snowman', 24, 3], ['heap', 30, -3]],
];
const MARKET: Put[][] = [
  [['ice', 9, 1.3], ['trash', 19, 0], ['snowman', 14, -2.3], ['ice', 29, -1.2], ['snowman', 24, 2.4]],
  [['heap', 8, -1.8], ['carB', 19, 1.9], ['snowman', 13, 0.8], ['snowman', 25, -1], ['trash', 32, -1.4]],
  [['trash', 8, 1.8], ['carC', 18, -1.9], ['trash', 28, 0.9], ['snowman', 13, 0]],
  [['barrier', 9, -1.7], ['barrier', 9, 0.5], ['trash', 20, -1.7], ['carA', 30, 1.9], ['snowman', 15, 2.2]],
  [['ramp', 10, 1.3], ['trash', 10, -1.8], ['snowman', 18, 1.3], ['carB', 27, -1.8]],
  [['sand', 14, -2.1], ['sand', 14, 0], ['sand', 14, 2.1], ['trash', 24, 1.6], ['snowman', 30, -1]],
];

interface Rider {
  n: Npc;
  ride: THREE.Group;
  kind: 'tub' | 'sack' | 'board';
  x: number;
  u: number;
  v: number;
  w: number;
  y: number;
  vy: number;
  t: number;
  state: 'come' | 'side' | 'wind' | 'bump' | 'back' | 'out';
  side: 1 | -1;
  hp: number;
  hit: boolean;
  life: number;
}
/** Where riders join, from in front or behind (piece, x in it, which side). */
const RIDERS: [number, number, 1 | -1, Rider['kind']][] = [
  [3, 10, 1, 'sack'], [6, 4, -1, 'board'], [8, 6, 1, 'tub'],
  [YARD + 2, 10, -1, 'board'], [YARD + 3, 20, 1, 'sack'], [YARD + 5, 4, 1, 'tub'], [YARD + 6, 12, -1, 'board'], [YARD + 8, 0, 1, 'sack'], [YARD + 9, 6, -1, 'tub'],
  [BALL + 2, 6, -1, 'board'], [BALL + 4, 20, 1, 'tub'], [BALL + 6, 0, -1, 'sack'], [BALL + 8, 0, 1, 'board'],
];
/** Where the plough comes up from below (piece the player is in, which side it keeps to). */
const PLOWS: [number, 1 | -1][] = [[5, -1], [8, 1], [BALL + 2, 1], [BALL + 6, -1]];
const TAUNT = ['비켜 비켜', '길 좀 같이 씁시다', '여기 제 길인데요', '브레이크 없어요'];

const RIDE_KEYS = [['A D', '방향'], ['W', '더 빨리'], ['S', '천천히'], ['Space', '뛰어넘기'], ['클릭', '옆 사람 차기']] as const;

const G = 15;
/** Riders keep this far in front of the player's shoulder. */
const AHEAD = 1.5;
const HOP = 4.7;
const BASE_V = 12.8;

export class HillZone implements Zone {
  readonly id = 'hill';
  private readonly world = new HillWorld();
  private readonly mood_: ToyMood = { sky: '#a9b8ec', ground: '#6a6f96', key: '#ffd29a', rim: '#cfdcff', amb: 0.4, keyK: 0.42, rimK: 0.5, dir: [0.35, 0.85, 0.32] };
  private readonly tint = new THREE.Color();
  private readonly here: Spot = { y: 0, z: 0, dy: 0, dz: 0, half: 3, piece: null as never };
  private readonly there: Spot = { y: 0, z: 0, dy: 0, dz: 0, half: 3, piece: null as never };
  private rooms!: { top: Room; ride: Room; yard: Room };
  private phase: 'top' | 'ride' | 'yard' | 'boss' | 'clear' | 'home' = 'top';
  /** He has had his last duck. */
  private bossDown = false;
  private t = 0;
  private brawl: Brawl | null = null;
  private readonly things: Thing[] = [];
  private readonly riders: Rider[] = [];
  private nextRider = 0;
  private nextPlow = 0;
  /** Seconds of ice under the tub. */
  private slip = 0;
  // ---- the tub
  private readonly tub = new THREE.Group();
  private readonly spare = new THREE.Group();
  private x = 0;
  private u = 0;
  private v = 0;
  private w = 0;
  private y = 0;
  private vy = 0;
  private air = 0;
  private off = false;
  private safe = 0;
  private spin = 0;
  private heading = Math.PI / 2;
  private lookYaw = 0;
  private lookPitch = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private idle = 9;
  private lookBack = 0;
  /** The eyes go to a side by themselves for a moment (rad). */
  private backFor = 0;
  private glance = 0;
  private glanceNow = 0;
  private sinceHit = 9;
  private leg = 0;
  // ---- the ball
  private readonly ball = new THREE.Group();
  private ballX = -99;
  private ballV = 0;
  private ballR = 2.6;
  private ballOn = false;
  private ballDone = false;
  private readonly bossCar = new THREE.Group();
  private bossHit = false;
  private seenIt = false;
  private readonly cars: { mesh: THREE.Group; z: number; v: number; x: number }[] = [];
  private lipped = false;

  build(game: GameApi): void {
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.world.group.visible = false;
  }

  async load(): Promise<void> {
    if (this.world.baked) return;
    await this.world.load();
    const w = this.world;
    const g = w.group;
    // the player's tub: a little larger than life and forward, so its rim shows at the bottom of the view
    const t = w.thing('tub');
    t.scale.set(1.5, 1.6, 1.5);
    t.position.set(0, -0.02, 0.36);
    this.tub.add(t, knees());
    this.spare.add(w.thing('tub'));
    g.add(this.tub, this.spare, this.ball, this.bossCar);
    this.ball.add(snowball());
    this.bossCar.add(w.thing('boss'));
    for (let i = 0; i < 5; i += 1) {
      const mesh = w.thing((['carB', 'carA', 'truck', 'carC', 'carA'] as const)[i]);
      g.add(mesh);
      this.cars.push({ mesh, z: -50 + i * 23, v: i % 2 ? -9 - i : 10 + i, x: [47.4, 52.7, 49.2, 54.8, 47.6][i] });
    }
  }

  hide(): void {
    this.world.group.visible = false;
    this.clear();
  }

  private clear(): void {
    for (const t of this.things) t.mesh.removeFromParent();
    this.things.length = 0;
    for (const r of this.riders) r.ride.removeFromParent();
    this.riders.length = 0;
    this.brawl?.dispose();
    this.brawl = null;
  }

  // ---------------------------------------------------------------- a run

  reset(game: GameApi, from: string | null = null): void {
    this.clear();
    const w = this.world;
    w.group.visible = true;
    w.lay(COURSE);
    const top = w.pieces[0];
    const yard = w.pieces[YARD];
    const floor = (x: number, z: number): number => {
      const s = w.road(x, this.there);
      return s.y + Math.max(0, Math.abs(z - s.z) - s.half) * 0.35;
    };
    const ride = makeRoom('hill-ride', { minX: -40, maxX: w.length + 80, minZ: -600, maxZ: 600 }, 0, null, 'hill');
    ride.floorAt = floor;
    const a = w.baked.room('top', 'hill-top', top.x0, top.z0);
    a.floorAt = (x) => w.road(x, this.there).y;
    const b = w.baked.room('yard', 'hill-yard', yard.x0, yard.z0);
    b.floorAt = (x) => w.road(x, this.there).y;
    if (b.rails) for (const r of b.rails) r.y += w.road(yard.x0 + 25, this.there).y;
    this.rooms = { top: a, ride, yard: b };
    this.phase = 'top';
    this.t = 0;
    this.leg = 0;
    this.v = 0;
    this.w = 0;
    this.u = 0;
    this.safe = 0;
    this.spin = 0;
    this.nextRider = 0;
    this.nextPlow = 0;
    this.slip = 0;
    this.ballOn = false;
    this.ballDone = false;
    this.ballX = -99;
    this.bossHit = false;
    this.seenIt = false;
    this.lipped = false;
    this.lookBack = 0;
    this.sinceHit = 9;
    game.setEnvironment({ fog: '#2b2438', fogNear: 55, fogFar: 230 });
    this.furnish(game);
    const s = w.road(top.x0 + 24, this.there);
    this.spare.position.set(top.x0 + 24, s.y, s.z + 3.7);
    this.spare.visible = true;
    const end = w.pieces[END];
    const home = w.road(end.x0 + 63.5, this.there);
    this.bossCar.position.set(end.x0 + 63.5, home.y, home.z + 2.3);
    this.bossCar.rotation.set(0, 0, 0);
    this.bossCar.scale.set(1, 1, 1);
    this.tub.visible = false;
    this.ball.visible = false;
    this.bossDown = false;
    if (from === 'yard') this.phase = 'yard';
    else if (from === 'ducks') this.phase = 'boss';
    else if (from === 'ride2') {
      this.board(game, yard.x0 + 44, 4);
      this.leg = 1;
      this.nextRider = RIDERS.findIndex((r) => r[0] > YARD);
    } else if (from === 'ride1') this.board(game, top.x0 + 25, 5);
    else if (from === 'ball') {
      this.board(game, w.pieces[BALL].x0 - 30, 9);
      this.leg = 2;
      this.nextRider = RIDERS.findIndex((r) => r[0] > BALL);
      this.nextPlow = PLOWS.findIndex((r) => r[0] > BALL);
    } else {
      this.fightTop(game);
      // people who gave up on the bus
      for (const [x, z, yaw] of [[6.9, 4.5, Math.PI - 0.4], [8.9, 4.4, Math.PI + 0.5], [4.6, 2.6, 1.9]] as const) {
        const n = game.spawnNpc('none', game.randomLook('stand'), top.x0 + x, top.z0 + z, yaw, a, this);
        n.state = 'stand';
      }
    }
    if (this.phase === 'yard') this.fightYard(game);
  }

  enter(game: GameApi): void {
    if (this.phase === 'ride') game.body.set('ride');
  }

  begin(game: GameApi): void {
    if (this.phase === 'top') {
      game.banner('폭설', '버스는 여기까지');
      this.brawl?.start();
      game.later(3200, () => this.phase === 'top' && game.say(game.npcs.find((n) => n.kind === 'none') ?? null, '버스 끊겼대요', 2));
    } else if (this.phase === 'yard') {
      game.banner('놀이터', '');
      this.brawl?.start();
    } else if (this.phase === 'boss') game.later(900, () => this.ducks(game));
  }

  /** Somebody has been busy here since it started to snow. */
  private ducks(game: GameApi): void {
    if (this.phase !== 'boss') return;
    const p = this.world.pieces[YARD];
    const r = this.rooms.yard;
    startStar(game, this, 'duck', r, {
      x: Math.min(game.player.pos.x + 6.5, p.x0 + 31), z: p.z0, hp: 34, dmgK: 0.86,
      onDown: () => {
        this.bossDown = true;
      },
    });
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    const w = this.world;
    if (this.phase === 'ride') return { room: this.rooms.ride, x: this.x, z: w.road(this.x, this.there).z, yaw: Math.PI / 2 };
    if (this.phase === 'yard' || this.phase === 'boss') {
      const p = w.pieces[YARD];
      return { room: this.rooms.yard, x: p.x0 + 13, z: p.z0, yaw: Math.PI / 2 };
    }
    return { room: this.rooms.top, x: 8.2, z: -0.6, yaw: Math.PI / 2 };
  }

  private cast(room: Room, style: FightStyle, x: number, z: number, opts: FoeOpts = {}, come = false): Cast {
    return { style, room, x: room.minX + x, z: (room.minZ + room.maxZ) / 2 + z, come, opts };
  }

  private fightTop(game: GameApi): void {
    const r = this.rooms.top;
    this.brawl = new Brawl(game, this, [
      [this.cast(r, 'shove', 21.5, 0.6), this.cast(r, 'throw', 27, -2.6, { prop: 'snowball' })],
      [this.cast(r, 'swing', 38, 1.5, {}, true), this.cast(r, 'shove', 39, -1.2, {}, true), this.cast(r, 'throw', 40, 0.4, { prop: 'snowball' }, true)],
    ]);
    game.fight.tokens = 2;
    for (const j of this.brawl.jobs()) j();
  }

  private fightYard(game: GameApi): void {
    const r = this.rooms.yard;
    const ball: FoeOpts = { prop: 'snowball' };
    this.brawl = new Brawl(game, this, [
      [this.cast(r, 'throw', 12, 5.6, ball), this.cast(r, 'throw', 14, -5.5, ball), this.cast(r, 'shove', 10, 0.6)],
      [this.cast(r, 'hug', 30, -6.5, {}, true), this.cast(r, 'shove', 31, 6, {}, true), this.cast(r, 'throw', 33, 2.5, ball, true), this.cast(r, 'swing', 33, -1, {}, true)],
    ], { dmgK: 1.05 });
    game.fight.tokens = 3;
    for (const j of this.brawl.jobs()) j();
  }

  /** Things on the road, drawn by lot. */
  private furnish(game: GameApi): void {
    const w = this.world;
    const bag = (list: Put[][]): (() => Put[]) => {
      let left: Put[][] = [];
      return () => {
        if (left.length === 0) left = [...list];
        return left.splice(Math.floor(game.rng() * left.length), 1)[0];
      };
    };
    const next = { street: bag(STREET), park: bag(PARK), market: bag(MARKET) };
    w.pieces.forEach((p, i) => {
      const k = p.lane.kind;
      if (k === 'flat' || k === 'tunnel' || k === 'end') return;
      const flip = game.rng() < 0.5 ? -1 : 1;
      let put = next[k]();
      // the first stretch teaches: one car, then something to hop over; nothing in the way when the ball comes
      if (i === 1) put = [['snowman', 14, 0], ['carA', 24, -1.9], ['snowman', 29, 1.6]];
      if (i === 2) put = [['sand', 18, -2.1], ['sand', 18, 0], ['sand', 18, 2.1], ['snowman', 26, 0]];
      if (p.id === 'v4') put = [['snowman', 5, 1.2], ['snowman', 31, -1.4], ['snowman', 33, 0]];
      if (p.id === 'p4') put = [['snowman', 5, 3], ['snowman', 33, 3], ['snowman', 34, -3]];
      if (i === BALL) put = [['snowman', 24, 1.2]];
      for (const [id, x, u] of put) this.place(id, p.x0 + x, u * flip);
    });
  }

  private place(id: ThingId, x: number, u: number, v = 0): Thing {
    const s = this.world.road(x, this.there);
    const mesh = this.world.thing(id);
    mesh.position.set(x, s.y, s.z + u);
    mesh.rotation.set(0, -Math.atan(s.dz), Math.atan(s.dy), 'YXZ');
    this.world.group.add(mesh);
    const t: Thing = { id, x, u, mesh, done: false, vel: null, spin: 0, v };
    this.things.push(t);
    if (v < 0) mesh.scale.set(-1, 1, -1); // nose up the hill
    return t;
  }

  /** The plough on its way up: it pushes aside whatever stands in its half of the road. */
  private updatePlows(game: GameApi, dt: number): void {
    const next = PLOWS[this.nextPlow];
    if (next && this.phase === 'ride' && this.x > this.world.pieces[next[0]].x0) {
      this.nextPlow += 1;
      this.place('plow', this.x + 105, next[1] * 1.75, -6.5);
      game.audio.horn('bus', 0.35, 0);
      game.later(1900, () => this.phase === 'ride' && game.audio.horn('bus', 0.8, next[1] * 0.4));
    }
    for (const t of this.things) {
      if (t.v === 0 || t.done || t.vel) continue;
      t.x += t.v * dt;
      const s = this.world.road(t.x, this.there);
      t.mesh.position.set(t.x, s.y, s.z + t.u);
      t.mesh.rotation.set(0, -Math.atan(s.dz), Math.atan(s.dy), 'YXZ');
      for (const o of this.things) {
        if (o === t || o.done || o.vel || o.v !== 0 || o.id === 'ice' || Math.abs(o.x - t.x) > 3.2 || Math.abs(o.u - t.u) > THINGS[o.id].hu + 1.1) continue;
        o.vel = new THREE.Vector3(-3, 3.5, (Math.sign(o.u - t.u) || 1) * 5);
        o.spin = 4;
        game.fx.landDust(o.mesh.position, 12, 3);
      }
      if (t.x < this.x - 30) {
        t.done = true;
        t.mesh.visible = false;
      }
    }
  }

  // ---------------------------------------------------------------- getting in

  private board(game: GameApi, x: number, v: number): void {
    this.phase = 'ride';
    this.x = x;
    const s = this.world.road(x, this.here);
    this.u = 0;
    this.v = v;
    this.w = 0;
    this.y = s.y;
    this.vy = 0;
    this.off = false;
    this.tub.visible = true;
    this.spare.visible = false;
    this.heading = Math.atan2(1, s.dz);
    this.lastYaw = this.heading;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.idle = 9;
    this.t = 0;
    void game;
  }

  private ride(game: GameApi, x: number, v: number): void {
    const z = game.player.pos.y;
    this.board(game, x, v);
    this.u = THREE.MathUtils.clamp(z - this.here.z, -2, 2);
    game.placePlayer(this.rooms.ride, this.x, this.here.z + this.u, this.heading);
    game.body.set('ride');
    game.audio.slide();
    game.feel.addTrauma(0.3);
  }

  /** The body is in the tub: everything about where it goes is decided here. */
  drive(game: GameApi, dt: number, d: Drive): void {
    if (dt <= 0) return;
    this.sinceHit += dt;
    this.safe = Math.max(0, this.safe - dt);
    const s = this.world.road(this.x, this.here);
    const grounded = !this.off;
    // ---- along: the hill pulls, leaning forward helps, leaning back brakes
    const steep = Math.max(0, -s.dy - 0.17);
    const flat = Math.max(0, 0.13 + s.dy);
    let want = BASE_V + this.leg * 1.2 + d.y * (d.y > 0 ? 2.8 : 5) + steep * 26 - flat * 60;
    if (this.v < want) this.v = Math.min(want, this.v + dt * (this.v < 7 ? 9 : 4.2));
    else this.v += (want - this.v) * (1 - Math.exp(-dt * 0.8));
    // home: it runs out in front of the gate
    const stop = this.world.pieces[END].x0 + 106;
    if (this.x > stop - 24) this.v = Math.min(this.v, Math.sqrt(Math.max(0, 2 * 6.5 * (stop - this.x))));
    this.v = Math.max(0, this.v);
    // ---- to the side
    this.slip = Math.max(0, this.slip - dt);
    const k = this.slip > 0 ? 0.5 : grounded ? 5 : 1.4;
    const steer = this.lookBack > 0 ? 0 : d.x;
    this.w += (steer * (6.6 + this.v * 0.16) - this.w) * (1 - Math.exp(-dt * k));
    this.u += this.w * dt;
    const lim = s.half - 0.45;
    if (Math.abs(this.u) > lim) {
      const side = Math.sign(this.u);
      if (Math.abs(this.w) > 3.2) {
        game.audio.puff();
        game.feel.addTrauma(0.16);
        game.fx.landDust(this.spotAt(this.x + 0.5, this.u + side * 0.4, 0.3), 9, 2.6);
      }
      this.u = side * lim;
      this.w *= -0.35;
      this.v *= 1 - dt * 0.9;
    }
    this.x += this.v * dt;
    // ---- up and down
    const g = this.world.road(this.x, this.here);
    if (grounded) {
      if (d.jump) {
        this.vy = Math.max(0, this.v * g.dy) + HOP + this.v * g.dy * 0.35;
        this.off = true;
        this.air = 0;
        game.audio.jump();
      } else {
        // the ground falls away faster than the tub does: off it goes
        const next = this.y + this.vy * dt - G * dt * dt;
        if (next > g.y + 0.03 && this.vy > this.v * g.dy + 1.4) {
          this.off = true;
          this.air = 0;
        } else {
          this.vy = this.v * g.dy;
          this.y = g.y;
        }
      }
    }
    if (this.off) {
      this.air += dt;
      this.vy -= G * dt;
      this.y += this.vy * dt;
      if (this.y <= g.y) {
        const hit = this.v * g.dy - this.vy;
        this.off = false;
        this.y = g.y;
        this.vy = this.v * g.dy;
        if (this.air > 0.25) {
          game.audio.land(Math.min(1.4, 0.5 + hit * 0.08));
          game.feel.addTrauma(Math.min(0.55, hit * 0.045));
          game.feel.kickPitch(Math.min(0.12, hit * 0.012));
          game.fx.landDust(this.spotAt(this.x + 0.4, this.u, 0.1), 18, 3);
          if (this.air > 0.9) game.fx.pop(this.air > 1.3 ? '붕' : '착지', this.spotAt(this.x + 2.4, this.u, 1.3), 'good', 0.9);
        }
      }
    }
    this.lip(game);
    this.meet(game);
    // ---- the body goes with it
    const b = game.body;
    b.room = this.rooms.ride;
    b.pos.set(this.x, g.z + this.u);
    b.vel.set(this.v, this.v * g.dz + this.w);
    b.y = this.y;
    b.vy = this.off ? this.vy : 0;
    this.view(game, dt, g);
    game.audio.setSled(this.off ? 0 : this.v, Math.abs(this.w));
    game.audio.setWind(this.v);
  }

  /** Eyes: along the road unless the player looks somewhere else, and back to it when they stop. */
  private view(game: GameApi, dt: number, s: Spot): void {
    const h = Math.atan2(1, s.dz + (this.w / Math.max(6, this.v)) * 0.55);
    this.heading += (h - this.heading) * (1 - Math.exp(-dt * 7));
    const dy = game.camYaw - this.lastYaw;
    const dp = game.camPitch - this.lastPitch;
    if (Math.abs(dy) > 1e-4 || Math.abs(dp) > 1e-4) {
      this.lookYaw += Math.atan2(Math.sin(dy), Math.cos(dy));
      this.lookPitch += dp;
      this.idle = 0;
    } else this.idle += dt;
    this.lookYaw = THREE.MathUtils.clamp(this.lookYaw, -3.1, 3.1);
    this.lookPitch = THREE.MathUtils.clamp(this.lookPitch, -0.6, 0.7);
    if (this.idle > 0.55) {
      this.lookYaw *= Math.exp(-dt * 3.2);
      this.lookPitch *= Math.exp(-dt * 3.2);
    }
    let back = 0;
    if (this.lookBack > 0) {
      if (this.backFor < this.lookBack) this.backFor = this.lookBack;
      this.lookBack -= dt;
      if (this.lookBack <= 0) this.backFor = 0;
      const q = this.backFor - this.lookBack;
      back = THREE.MathUtils.smoothstep(q, 0, 0.28) * (1 - THREE.MathUtils.smoothstep(q, this.backFor - 0.35, this.backFor)) * Math.PI;
    }
    this.glanceNow += (this.glance - this.glanceNow) * (1 - Math.exp(-dt * (Math.abs(this.glance) > 0.5 ? 26 : 9)));
    this.glance *= Math.exp(-dt * 7);
    const pitch = 0.11 + Math.atan(-s.dy) * 0.62 * Math.cos(back) + this.lookPitch - (this.off ? 0.05 : 0);
    const yaw = this.heading + this.lookYaw + back + this.spin + this.glanceNow;
    game.aim(yaw, pitch);
    this.lastYaw = game.camYaw;
    this.lastPitch = game.camPitch;
    this.spin *= Math.exp(-dt * 5);
    game.tilt(THREE.MathUtils.clamp(this.w * 0.017, -0.13, 0.13) + this.spin * 0.3);
  }

  private spotAt(x: number, u: number, up: number, out = new THREE.Vector3()): THREE.Vector3 {
    const s = this.world.road(x, this.there);
    return out.set(x, s.y + up, s.z + u);
  }

  // ---------------------------------------------------------------- what is in the way

  private meet(game: GameApi): void {
    const up = this.y - this.world.road(this.x, this.there).y;
    for (const t of this.things) {
      if (t.done || t.vel || Math.abs(t.x - this.x) > 5) continue;
      const d = THINGS[t.id];
      const dx = this.x - t.x;
      const du = this.u - t.u;
      const at = this.spotAt(t.x, t.u, 0.6);
      switch (d.act) {
        case 'man':
          if (Math.abs(dx) < 0.95 && Math.abs(du) < 1.0 && up < 1.3) {
            t.done = true;
            t.mesh.visible = false;
            game.stat('snowmen');
            game.audio.puff();
            game.audio.coin(Math.min(9, game.stats.snowmen % 10));
            game.fx.landDust(at, 20, 4);
            game.fx.puff(at, 10);
            game.fx.pop(`눈사람 ${game.stats.snowmen}`, at.setY(at.y + 0.9), 'good', 0.85);
            game.heal(1);
          }
          break;
        case 'ramp':
          if (Math.abs(du) < 1.05 && dx > 0.2 && dx < 1.6 && up < 0.7) {
            t.done = true;
            this.fly(game, 6.2);
          } else if (Math.abs(du) < 1.05 && dx > -1.5 && dx <= 0.2) this.y = Math.max(this.y, this.world.road(this.x, this.there).y + ((dx + 1.5) / 2.4) * 0.8);
          break;
        case 'truck':
          if (Math.abs(du) < 0.98 && dx > -4.2 && dx < -2.0 && up < 1) {
            this.y = Math.max(this.y, this.world.road(this.x, this.there).y + ((dx + 4.1) / 1.9) * 0.74);
            if (dx > -2.6) {
              t.done = true;
              this.fly(game, 8.2);
            }
          } else if (dx > -2.2 && dx < 2.8 && Math.abs(du) < d.hu + 0.36 && up < 1.9) this.crash(game, t, 14);
          break;
        case 'crash':
          if (Math.abs(dx) < d.hx + 0.35 && Math.abs(du) < d.hu + 0.34 && up < d.h) this.crash(game, t, 14);
          break;
        case 'light':
          if (Math.abs(dx) < 0.7 && Math.abs(du) < d.hu + 0.25 && up < 0.8) {
            this.knock(t, game);
            this.crash(game, t, 8, true);
          }
          break;
        case 'soft':
          if (Math.abs(dx) < d.hx && Math.abs(du) < d.hu + 0.2 && up < 0.35) {
            t.done = true;
            this.v *= 0.72;
            game.audio.puff();
            game.feel.addTrauma(0.3);
            game.fx.landDust(at, 26, 4);
            game.fx.snowfall(at, 26, 0.7);
          }
          break;
        case 'trip':
          if (Math.abs(dx) < 0.6 && Math.abs(du) < d.hu + 0.25 && up < 0.42) {
            t.done = true;
            this.stumble(game, at);
          }
          break;
        case 'ice':
          if (Math.abs(dx) < 1.8 && Math.abs(du) < d.hu + 0.2 && up < 0.1 && this.slip <= 0) {
            this.slip = 0.85;
            this.w += (Math.sign(this.w) || (game.rng() < 0.5 ? -1 : 1)) * 2.6;
            this.spin = Math.sign(this.w) * -0.35;
            this.v += 1.2;
            game.audio.slide();
            game.fx.pop('미끄덩', this.spotAt(this.x + 2.2, this.u, 1.2), 'small', 0.9);
          }
          break;
        case 'burst':
          if (Math.abs(dx) < 1 && Math.abs(du) < d.hu + 0.25 && up < 0.75) {
            t.done = true;
            this.v *= 0.8;
            game.audio.bagDrop(1.1);
            game.audio.puff();
            game.feel.addTrauma(0.3);
            game.fx.debris(at, 18);
            this.knock(t, game);
          }
          break;
        default:
          break;
      }
    }
  }

  private fly(game: GameApi, vy: number): void {
    this.vy = vy;
    this.off = true;
    this.air = 0;
    this.v += 0.8;
    game.audio.throwWhoosh(1.1);
    game.feel.punchFov(7);
    game.fx.landDust(this.spotAt(this.x, this.u, 0.6), 12, 3);
  }

  private stumble(game: GameApi, at: THREE.Vector3): void {
    this.v *= 0.55;
    this.vy = 2.6;
    this.off = true;
    this.air = 0;
    game.audio.wallThud(0.8);
    game.fx.landDust(at, 16, 3);
    if (this.safe <= 0) game.hurt(6, 0, 0.01, 0, null);
    game.hint('hop', '{jump} 뛰어넘기');
  }

  /** Into something hard: the tub spins, half the health of a bad day goes, and on it slides. */
  private crash(game: GameApi, t: Thing, dmg: number, through = false): void {
    if (this.safe > 0) {
      // sliding along it
      if (!through) {
        const side = Math.sign(this.u - t.u) || 1;
        this.u += side * 0.05;
      }
      return;
    }
    const side = Math.sign(this.u - t.u) || (this.u > 0 ? -1 : 1);
    this.safe = 1.1;
    game.hurt(dmg, 0, side * 0.01, 0, null);
    game.stat('tumbles');
    game.audio.clang(1.1);
    game.audio.wallThud(1.2);
    game.feel.addTrauma(0.75);
    game.hitstop(0.09);
    game.fx.burst(this.spotAt(this.x + 0.8, this.u, 0.9), 1.2, 0.06);
    game.fx.landDust(this.spotAt(this.x + 0.6, this.u, 0.2), 22, 4);
    game.fx.pop('쾅', this.spotAt(this.x + 1.6, this.u, 1.5), 'hit', 1.1);
    this.v *= through ? 0.6 : 0.34;
    this.w = side * (through ? 2 : 7);
    this.spin = side * -0.9;
    if (!through) {
      // round it, whichever way is open
      const lim = this.world.road(t.x, this.there).half - 0.5;
      const want = t.u + side * (THINGS[t.id].hu + 0.5);
      this.u = Math.abs(want) < lim ? want : t.u - side * (THINGS[t.id].hu + 0.5);
      this.w = Math.abs(want) < lim ? side * 2 : -side * 2;
    }
  }

  private knock(t: Thing, game: GameApi): void {
    t.vel = new THREE.Vector3(this.v * 0.9 + 3, 4 + game.rng() * 2, (t.u - this.u) * 4);
    t.spin = 6 + game.rng() * 6;
  }

  // ---------------------------------------------------------------- the others on the hill

  private join(game: GameApi, side: 1 | -1, kind: Rider['kind']): void {
    const ahead = game.rng() < 0.4;
    const x = this.x + (ahead ? 46 : -13);
    const s = this.world.road(x, this.there);
    const n = game.spawnNpc('shoulder', foeLook(game), x, s.z + side * 2, Math.PI / 2, this.rooms.ride, this);
    n.state = 'seated';
    n.person.sitting = kind !== 'board';
    n.label = kind === 'board' ? '보드 타는 사람' : kind === 'sack' ? '포대 타는 사람' : '대야 타는 사람';
    const ride = this.world.thing(kind);
    if (kind === 'tub') ride.scale.setScalar(1.25);
    this.world.group.add(ride);
    this.riders.push({ n, ride, kind, x, u: side * 2, v: ahead ? 7 : this.v + 5, w: 0, y: s.y, vy: 0, t: 0, state: 'come', side, hp: 2, hit: false, life: 0 });
    n.pos.set(x, s.z + side * 2);
  }

  private updateRiders(game: GameApi, dt: number): void {
    const next = RIDERS[this.nextRider];
    if (next && this.phase === 'ride' && this.x > this.world.pieces[next[0]].x0 + next[1]) {
      this.nextRider += 1;
      this.join(game, next[2], next[3]);
      game.hint('rider', '느낌표에 {hit}', { dur: 3.5 });
    }
    for (let i = this.riders.length - 1; i >= 0; i -= 1) {
      const r = this.riders[i];
      const n = r.n;
      r.t += dt;
      r.life += dt;
      const gone = n.state === 'flying' || n.state === 'down' || n.state === 'gone' || !game.npcs.includes(n);
      if (gone && r.state !== 'out') {
        r.state = 'out';
        r.t = 0;
      }
      const s = this.world.road(r.x, this.there);
      const lim = s.half - 0.5;
      if (r.state === 'out') {
        // the empty thing slides on a bit
        r.v *= Math.exp(-dt * 0.9);
        r.w *= Math.exp(-dt * 2);
      } else {
        const dx = this.x + AHEAD - r.x;
        const beside = Math.abs(dx) < 1.4;
        let want = this.v + THREE.MathUtils.clamp(dx * 1.3, -5, 6);
        let wu = this.u + r.side * 1.75;
        if (Math.abs(wu) > lim) {
          // no room there: over to the other side, behind the player's back
          if (r.state === 'come' || r.state === 'side') r.side = -r.side as 1 | -1;
          wu = THREE.MathUtils.clamp(wu, -lim, lim);
        }
        switch (r.state) {
          case 'come':
            if (beside && Math.abs(r.u - this.u) < 2.6) {
              r.state = 'side';
              r.t = 0;
              game.say(n, TAUNT[Math.floor(game.rng() * TAUNT.length)], 1.3, 'loud');
            }
            break;
          case 'side':
            if (r.t > 0.75 + game.rng() * 0.5 && beside && Math.abs(Math.abs(r.u - this.u) - 1.75) < 0.7 && this.safe <= 0) {
              r.state = 'wind';
              r.t = 0;
              n.person.attack = 'shove';
              game.fx.alert(n.person.head, 0.62);
              game.audio.alert(r.side);
            }
            break;
          case 'wind':
            n.person.windup = Math.min(1, r.t / 0.4);
            wu = this.u + r.side * 2.0;
            // a look at who is coming
            this.glance = -r.side * 0.34;
            if (r.t > 0.62) {
              r.state = 'bump';
              r.t = 0;
              r.hit = false;
              r.w = -r.side * 9;
              n.person.strike = 1;
              game.audio.swish();
            }
            break;
          case 'bump':
            r.w = -r.side * 9 * (1 - r.t / 0.34);
            r.u += r.w * dt;
            if (!r.hit && Math.abs(r.u - this.u) < 1.0 && Math.abs(dx) < 1.7) {
              r.hit = true;
              const high = this.y - s.y > 0.9;
              if (!high && game.hurt(9, 0, -r.side * 0.01, 0, n)) {
                this.w = -r.side * 8;
                this.v *= 0.9;
                game.audio.kickHit(0.9);
                game.feel.addTrauma(0.4);
              }
            }
            if (r.t > 0.34) {
              r.state = 'back';
              r.t = 0;
              n.person.attack = null;
              n.person.windup = 0;
              n.person.strike = 0;
            }
            want = this.v;
            wu = r.u;
            break;
          case 'back':
            wu = this.u + r.side * 2.6;
            want -= 1.5;
            if (r.t > 1.4) {
              r.state = 'side';
              r.t = 0;
            }
            break;
          default:
            break;
        }
        // round what stands in the way
        for (const t of this.things) {
          if (t.done || t.vel || THINGS[t.id].act === 'man' || THINGS[t.id].act === 'ice') continue;
          const ahead = t.x - r.x;
          if (ahead > -2 && ahead < 9 && Math.abs(wu - t.u) < THINGS[t.id].hu + 0.7) wu = t.u + (Math.sign(r.u - t.u) || 1) * (THINGS[t.id].hu + 0.9);
        }
        if (r.life > 17 && r.state !== 'wind' && r.state !== 'bump') want = this.v - 6;
        if (r.state !== 'bump' && Math.abs(r.x - this.x) < 2.4 && Math.abs(wu - this.u) < 1.45) {
          const s2 = Math.sign(r.u - this.u) || r.side;
          wu = this.u + s2 * 1.45;
          if (Math.abs(wu) > lim) want = Math.min(want, this.v - 4);
        }
        r.v += (want - r.v) * (1 - Math.exp(-dt * 2.6));
        if (r.state !== 'bump') {
          r.w += (THREE.MathUtils.clamp((wu - r.u) * 3.2, -6, 6) - r.w) * (1 - Math.exp(-dt * 7));
          r.u += r.w * dt;
        }
      }
      r.u = THREE.MathUtils.clamp(r.u, -lim, lim);
      r.x += r.v * dt;
      const g = this.world.road(r.x, this.there);
      // they jump where the road does
      if (r.y > g.y + 0.02) {
        r.vy -= G * dt;
        r.y = Math.max(g.y, r.y + r.vy * dt);
      } else if (r.y + r.v * g.dy * dt - 0.02 > g.y) r.y -= G * dt * dt;
      else {
        r.vy = r.v * g.dy;
        r.y = g.y;
      }
      const yaw = Math.atan2(1, g.dz + r.w * 0.05);
      r.ride.position.set(r.x, r.y, g.z + r.u);
      r.ride.rotation.set(0, yaw - Math.PI / 2 + (r.state === 'out' ? r.t * 5 : 0), Math.atan(g.dy) * 0.9, 'YXZ');
      if (r.state !== 'out') {
        n.pos.set(r.x, g.z + r.u);
        n.lift = r.y - g.y + (r.kind === 'board' ? 0.06 : r.kind === 'sack' ? -0.34 : -0.26);
        n.yaw = yaw + (r.kind === 'board' ? Math.PI / 2 : 0);
        n.person.armsUp = r.kind === 'board' ? 0.35 : r.y > g.y + 0.2 ? 1 : 0;
        game.lookAt(n, game.player.pos, 0.8);
      }
      if (r.x < this.x - 26 || r.x > this.x + 90 || (r.state === 'out' && r.t > 6) || this.phase !== 'ride') {
        r.ride.removeFromParent();
        if (r.state !== 'out') game.removeNpc(n);
        this.riders.splice(i, 1);
      }
    }
  }

  /** Somebody on another sled is near enough to be kicked. */
  beside(): boolean {
    return this.riders.some((r) => r.state !== 'out' && r.x - this.x < 3 && r.x - this.x > -1 && Math.abs(r.u - this.u) < 2.4);
  }

  /** 공격 on the way down: whoever is beside. */
  onHit(game: GameApi): boolean {
    if (this.phase !== 'ride') return false;
    const clean = this.sinceHit > 0.3;
    this.sinceHit = 0;
    let best: Rider | null = null;
    for (const r of this.riders) {
      if (r.state === 'out' || r.x - this.x > 3.2 || r.x - this.x < -1 || Math.abs(r.u - this.u) > 2.6) continue;
      if (!best || Math.abs(r.x - this.x) < Math.abs(best.x - this.x)) best = r;
    }
    if (!best) {
      game.swing('left');
      game.audio.whoosh();
      return true;
    }
    const r = best;
    const side = Math.sign(r.u - this.u) || r.side;
    game.swing(side > 0 ? 'front' : 'left');
    this.glance = -Math.atan2(r.u - this.u, Math.max(0.4, r.x - this.x)) * 1.05;
    const s = this.world.road(this.x, this.there);
    // back at them the moment they come: that is the end of it
    const answer = clean && ((r.state === 'wind' && r.t > 0.2) || (r.state === 'bump' && !r.hit));
    r.hp -= answer ? 9 : 1;
    if (answer) {
      game.stat('counters');
      game.audio.counter();
      game.fx.flash(0.24, 90, '#fff2c8');
      game.fx.pop('반격', game.headPos(r.n).add(new THREE.Vector3(0, 0.3, 0)), 'strike', 1.2);
      game.slowmo(0.45);
    }
    if (r.hp <= 0) {
      r.state = 'out';
      r.t = 0;
      r.w = side * 5;
      r.n.pos.set(r.x, s.z + r.u);
      game.strike(r.n, { kind: 'vehicle', dx: 0.62, dz: side * 0.78, dmg: 9 }, 1.15);
    } else {
      r.state = 'back';
      r.t = 0;
      r.u += side * 0.3;
      r.w = side * 8;
      r.v -= 2.5;
      r.n.person.flinch = 1;
      r.n.person.flash = 0.8;
      r.n.person.attack = null;
      r.n.person.windup = 0;
      game.audio.kickHit(0.9);
      game.fx.burst(this.spotAt(r.x, r.u, 0.9), 0.8, 0.04);
      game.fx.pop('퍽', game.headPos(r.n), 'hit', 0.9);
      game.feel.addTrauma(0.3);
      game.hitstop(0.05);
      game.stat('streak', 0);
    }
    return true;
  }

  // ---------------------------------------------------------------- something large and round

  private startBall(game: GameApi): void {
    this.ballOn = true;
    this.leg = 2;
    this.ballX = this.x - 27;
    this.ballV = 13.5;
    this.ball.visible = true;
    this.lookBack = 1.5;
    this.safe = 2;
    game.checkpoint('ball');
    game.audio.brake();
    game.feel.addTrauma(0.6);
    game.slowmo(0.7);
    game.later(250, () => game.fx.pop('굴러온다', game.headPos(null).add(new THREE.Vector3(-3, 0.6, 0)), 'strike', 1.3));
    game.later(1700, () => game.hint('ball', '{fwd} 더 빨리', { dur: 3 }));
  }

  private updateBall(game: GameApi, dt: number): void {
    if (!this.ballOn) return;
    const end = this.world.pieces[END];
    const gap = this.x - this.ballX;
    if (!this.ballDone) {
      // as fast as it has to be: slower than a clean run, faster than a careless one
      const far = THREE.MathUtils.lerp(17, 10.5, THREE.MathUtils.clamp((this.x - this.world.pieces[BALL].x0) / 230, 0, 1)) - (game.late ? 2.5 : 0);
      const want = THREE.MathUtils.clamp(13.6 + (gap - far) * 0.75, 9.5, 25);
      this.ballV += (want - this.ballV) * (1 - Math.exp(-dt * 2.2));
      if (gap < 3.4 + this.ballR * 0.4 && this.safe <= 0 && this.x < end.x0 + 36) {
        game.hurt(26, 0.01, 0, 0, null);
        game.stat('tumbles');
        this.safe = 2.2;
        this.v = 19;
        this.fly(game, 5.5);
        this.ballV = 7;
        this.spin = 1.2;
        game.audio.wallThud(1.5);
        game.fx.pop('쿵', this.spotAt(this.x + 2, this.u, 1.4), 'hit', 1.3);
      }
      this.ballR = 2.6 + THREE.MathUtils.clamp((this.ballX - this.world.pieces[BALL].x0) / 260, 0, 1) * 0.7;
    }
    const s = this.world.road(this.ballX, this.there);
    // off the lip after the player
    const lip = end.x0 + 40;
    if (this.ballX > lip && !this.ballDone) {
      const land = this.bossCar.position;
      this.ball.position.y += this.vyBall * dt;
      this.vyBall -= G * dt;
      this.ballV = 15.5;
      this.ballX += this.ballV * dt;
      this.ball.position.x = this.ballX;
      const q = (this.ballX - lip) / Math.max(1, land.x - lip);
      if (!this.bossHit && !this.seenIt && q > 0.42) {
        this.seenIt = true;
        this.lookBack = 1.9;
        game.slowmo(0.9);
      }
      this.ball.position.z = THREE.MathUtils.lerp(s.z, land.z, Math.min(1, q));
      if (this.ball.position.y < land.y + this.ballR * 0.8 && this.ballX > land.x - 3) this.squash(game);
    } else if (!this.ballDone) {
      this.ballX += this.ballV * dt;
      this.ball.position.set(this.ballX, s.y + this.ballR * 0.92, s.z + Math.sin(this.ballX * 0.09) * Math.max(0, s.half - this.ballR + 0.5));
      this.vyBall = 6.5;
    }
    this.ball.scale.setScalar(this.ballR);
    if (!this.ballDone) this.ball.rotation.z -= (this.ballV * dt) / this.ballR;
    // nothing on the road survives it
    if (!this.ballDone) {
      for (const t of this.things) {
        if (t.done || t.vel || t.x > this.ballX + this.ballR || t.x < this.ballX - 6) continue;
        t.done = true;
        t.mesh.visible = false;
        const at = this.spotAt(t.x, t.u, 0.8);
        game.fx.landDust(at, 20, 5);
        game.audio.wallThud(0.7);
      }
      for (const r of this.riders) {
        if (r.state === 'out' || r.x > this.ballX + this.ballR || r.x < this.ballX - 5) continue;
        r.hp = 0;
        r.state = 'out';
        r.t = 0;
        game.strike(r.n, { kind: 'vehicle', dx: 0.8, dz: r.side * 0.6, dmg: 9 }, 1.3);
      }
      const near = THREE.MathUtils.clamp(1 - (gap - 5) / 20, 0, 1);
      game.audio.setRumble(near);
      if (near > 0.2) game.feel.addTrauma(near * near * dt * 2.4);
      // it throws snow ahead of itself
      if (gap < 11) {
        this.spray += dt;
        if (this.spray > 0.12) {
          this.spray = 0;
          game.fx.snowfall(this.spotAt(this.x + 1.5 + game.rng() * 4, (game.rng() - 0.5) * 6, 2.6), 5, 1.2);
        }
      }
      if (this.phase === 'ride' && this.x < end.x0 + 38) game.boss(`눈덩이  ${Math.max(0, Math.round(gap - 4))} m 뒤`, THREE.MathUtils.clamp((gap - 4) / 18, 0, 1));
      else game.boss('눈덩이', null);
    } else game.audio.setRumble(0);
  }
  private vyBall = 0;
  private spray = 0;

  /** It comes down on the one car that is parked where it should not be. */
  private squash(game: GameApi): void {
    this.ballDone = true;
    this.bossHit = true;
    const c = this.bossCar;
    this.ball.position.set(c.position.x, c.position.y + this.ballR * 0.72, c.position.z);
    c.scale.set(1.12, 0.34, 1.16);
    game.audio.wallThud(1.6);
    game.audio.glass();
    game.audio.clang(1.3);
    game.feel.addTrauma(0.8);
    const at = c.position.clone();
    at.y += 0.8;
    game.fx.landDust(at, 40, 7);
    game.fx.debris(at, 26);
    game.fx.snowfall(at.clone().setY(at.y + 2), 70, 3);
    game.fx.pop('와장창', at.setY(at.y + 3.2), 'hit', 1.6);
    game.boss('눈덩이', null);
  }

  /** The planks at the end of the road. */
  private lip(game: GameApi): void {
    const end = this.world.pieces[END];
    const t = this.x - end.x0;
    if (t < 8) return;
    if (t < 39) this.v = Math.max(this.v, 13 + t * 0.16);
    if (!this.lipped && t > 39.2) {
      this.lipped = true;
      this.v = 17.5;
      this.fly(game, 7.4);
      this.safe = 4;
      game.slowmo(1.5);
      game.feel.punchFov(12);
      game.audio.whoosh();
      game.audio.horn('car', 0.8, -0.4);
      game.later(500, () => game.audio.horn('bus', 0.7, 0.5));
    }
  }

  // ---------------------------------------------------------------- every frame of the run

  update(game: GameApi, dt: number): void {
    this.t += dt;
    const w = this.world;
    const p = game.player.pos;
    if (this.phase === 'top') {
      this.brawl?.update(dt);
      if (this.brawl?.done) {
        const s = this.spare.position;
        if (this.t > 1 && !this.told) {
          this.told = true;
          game.banner('대야', '타고 내려가기');
        }
        if (Math.hypot(p.x - s.x, p.y - s.z) < 1.35) {
          this.told = false;
          this.ride(game, s.x + 1, 5);
          game.checkpoint('ride1');
          game.hint('steer', '{steer} 방향  {jump} 뛰어넘기', { dur: 4 });
          game.banner('출발', '');
          this.brawl = null;
        }
      }
    } else if (this.phase === 'ride') {
      const i = w.pieces.indexOf(w.piece(this.x));
      if (this.leg === 0 && this.x > w.pieces[YARD].x0 + 13.5) this.arrive(game);
      if (this.leg >= 1 && !this.ballOn && i >= BALL && this.x > w.pieces[BALL].x0 + 6) this.startBall(game);
      const end = w.pieces[END];
      if (this.x > end.x0 + 100 && this.v < 2.5) {
        this.phase = 'home';
        this.t = 0;
        game.audio.setSled(0, 0);
        game.audio.setWind(0);
        game.later(900, () => game.message('부장님', '내 차 못 봤나'));
        game.later(3000, () => game.finish('won', '집 앞', ['대야는 화분으로 쓰기로 했다', `눈사람 ${game.stats.snowmen}개`]));
      }
    } else if (this.phase === 'yard') {
      this.brawl?.update(dt);
      if (this.brawl?.done) {
        this.phase = 'boss';
        this.brawl = null;
        game.checkpoint('ducks');
        game.later(700, () => this.ducks(game));
      }
    } else if (this.phase === 'boss') {
      if (this.bossDown && !game.cine.on) {
        this.phase = 'clear';
        const y = w.pieces[YARD];
        const s = w.road(y.x0 + 40, this.there);
        this.spare.position.set(y.x0 + 40, s.y, s.z);
        this.spare.visible = true;
        game.checkpoint('ride2');
        game.banner('길 뚫림', '대야로');
      }
    } else if (this.phase === 'clear') {
      const s = this.spare.position;
      if (Math.hypot(p.x - s.x, p.y - s.z) < 1.35) {
        this.leg = 1;
        this.ride(game, s.x + 1.5, 6);
        this.nextRider = Math.max(this.nextRider, RIDERS.findIndex((r) => r[0] > YARD));
        this.nextPlow = Math.max(this.nextPlow, PLOWS.findIndex((r) => r[0] > YARD));
      }
    }
    this.updateRiders(game, dt);
    this.updatePlows(game, dt);
    this.updateBall(game, dt);
    for (const t of this.things) {
      if (!t.vel) continue;
      t.vel.y -= G * dt;
      t.mesh.position.addScaledVector(t.vel, dt);
      t.mesh.rotation.x += t.spin * dt;
      t.mesh.rotation.z += t.spin * 0.6 * dt;
      if (t.mesh.position.y < this.world.road(t.mesh.position.x, this.there).y - 3) {
        t.vel = null;
        t.done = true;
        t.mesh.visible = false;
      }
    }
  }
  private told = false;

  /** Nose first into the snow bank of the playground. */
  private arrive(game: GameApi): void {
    const y = this.world.pieces[YARD];
    this.phase = 'yard';
    this.tub.visible = false;
    this.leg = 1;
    game.audio.setSled(0, 0);
    game.audio.setWind(0);
    game.audio.wallThud(1);
    game.audio.puff();
    game.feel.addTrauma(0.7);
    game.fx.landDust(this.spotAt(this.x + 1.2, this.u, 0.4), 40, 6);
    game.fx.snowfall(this.spotAt(this.x + 1.5, this.u, 2.2), 50, 1.6);
    for (const r of this.riders) {
      r.ride.removeFromParent();
      game.removeNpc(r.n);
    }
    this.riders.length = 0;
    game.placePlayer(this.rooms.yard, y.x0 + 14.5, y.z0 + THREE.MathUtils.clamp(this.u, -2, 2), Math.PI / 2);
    game.body.set('walk');
    game.checkpoint('yard');
    this.fightYard(game);
    this.brawl!.start();
    game.banner('놀이터', '');
  }

  updateNpc(): void {}

  animate(game: GameApi, dt: number): void {
    const w = this.world;
    const x = game.player.pos.x;
    w.update(x, game.time);
    if (this.phase === 'ride' || this.phase === 'home') {
      const s = w.road(this.x, this.there);
      this.tub.visible = true;
      this.tub.position.set(this.x, this.y, s.z + this.u);
      this.tub.rotation.set(0, this.heading + this.spin * 2, 0, 'YXZ');
      // nose down the hill
      this.tub.rotateX(Math.atan(-s.dy) * (this.off ? 0.4 : 0.9));
      this.tub.rotateZ(THREE.MathUtils.clamp(-this.w * 0.02, -0.16, 0.16));
    }
    if (this.spare.visible) this.spare.rotation.y += dt * 0.5;
    const end = w.pieces[END];
    if (end && x > end.x0 - 160) {
      const y = w.road(end.x0 + 50, this.there).y;
      for (const c of this.cars) {
        c.z += c.v * dt;
        if (c.z > 62) c.z = -62;
        if (c.z < -62) c.z = 62;
        c.mesh.visible = true;
        c.mesh.position.set(end.x0 + c.x, y, end.z0 + c.z);
        c.mesh.rotation.y = c.v > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
    } else for (const c of this.cars) c.mesh.visible = false;
    for (const t of this.things) if (!t.done && !t.vel) t.mesh.visible = t.x > x - 25 && t.x < x + 130;
    for (const n of game.npcs) {
      if (Math.abs(n.pos.x - x) > 90) continue;
      w.probe(n.pos.x, n.pos.y, this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.34);
    }
  }

  /** Round shadows under things. */
  shadows(_game: GameApi, put: ShadowPut): void {
    if (this.tub.visible) {
      const g = this.world.road(this.x, this.there);
      put(this.x, g.y, g.z + this.u, 0.95, this.y - g.y, 0.55);
    }
    for (const t of this.things) {
      const r = THINGS[t.id].shade;
      if (t.done || t.vel || r === 0 || !t.mesh.visible) continue;
      const q = t.mesh.position;
      if (r > 1) for (const d of [-1.1, 0.9]) put(q.x + d, this.world.road(q.x + d, this.there).y, q.z, r, 0, 0.62);
      else put(q.x, q.y, q.z, r, 0, 0.5);
    }
    for (const r of this.riders) {
      const g = this.world.road(r.x, this.there);
      put(r.x, g.y, g.z + r.u, 0.8, r.y - g.y, 0.5);
    }
    if (this.ball.visible) put(this.ball.position.x, this.ball.position.y - this.ballR * 0.9, this.ball.position.z, this.ballR * 1.1, 0, 0.6);
    if (this.spare.visible) put(this.spare.position.x, this.spare.position.y, this.spare.position.z, 0.6, 0, 0.5);
  }

  mood(): ToyMood {
    return this.mood_;
  }

  sound(): { scene: 'street'; music: 'street' } {
    return { scene: 'street', music: 'street' };
  }

  snowy(): boolean {
    return true;
  }

  gripAt(): number {
    return 1;
  }

  keys(game: GameApi): typeof RIDE_KEYS | null {
    return game.body.move === 'ride' ? RIDE_KEYS : null;
  }

  guide(_game: GameApi, way: Way): number {
    if (this.phase !== 'clear' && !(this.phase === 'top' && this.brawl?.done)) return 0;
    way.at.copy(this.spare.position);
    way.at.y += 0.95;
    way.near = 1.1;
    return 5;
  }

  objective(game: GameApi): string {
    void game;
    if (this.phase === 'top') return this.brawl?.done ? '빨간 대야 타기' : `길 막는 사람 ${this.brawl?.remaining ?? 0}`;
    if (this.phase === 'yard') return `길 막는 사람 ${this.brawl?.remaining ?? 0}`;
    if (this.phase === 'boss') return STARS.duck.name;
    if (this.phase === 'clear') return '빨간 대야 타기';
    if (this.phase === 'home') return '';
    return `집까지 ${Math.max(0, Math.round((this.world.length - 16 - this.x) / 10) * 10)} m`;
  }

  lost(): [string, string[]] | null {
    const left = Math.max(0, Math.round(this.world.length - 16 - (this.phase === 'ride' ? this.x : 0)));
    return ['쓰러졌다', [this.phase === 'ride' ? `집까지 ${left} m 남음` : '눈밭에 누움']];
  }

  debug(): Record<string, unknown> {
    const next = this.things.filter((t) => !t.done && !t.vel && t.x > this.x - 1 && t.x < this.x + 24).map((t) => [t.id, +(t.x - this.x).toFixed(1), +t.u.toFixed(2)]);
    const s = this.spare.position;
    return {
      at: this.leg, phase: this.phase, x: +this.x.toFixed(1), u: +this.u.toFixed(2), v: +this.v.toFixed(1), y: +(this.y - this.world.road(this.x, this.there).y).toFixed(2), off: this.off, half: this.here.half,
      left: this.brawl?.remaining, goal: this.phase === 'clear' || (this.phase === 'top' && this.brawl?.done) ? [s.x, s.z] : null, gap: this.ballOn ? +(this.x - this.ballX).toFixed(1) : null, next,
      riders: this.riders.map((r) => [r.state, +(r.x - this.x).toFixed(1), +(r.u - this.u).toFixed(1), r.hp, +r.t.toFixed(2)]), piece: this.world.pieces.length ? this.world.pieces.indexOf(this.world.piece(this.x)) : 0,
    };
  }
}

/** Two knees in the tub. */
function knees(): THREE.Mesh {
  const k = new Sink();
  const m = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    k.add(softBox(0.2, 0.18, 0.46, 0.7, 14), '#28304f', m.makeRotationX(-0.5).setPosition(s * 0.15, 0.36, 0.2));
  }
  return new THREE.Mesh(k.build(false), TOY);
}

/** Snow, and what it has rolled over on the way. */
function snowball(): THREE.Mesh {
  const k = new Sink();
  const g = new THREE.IcosahedronGeometry(1, 5);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 5.1 + 1) * Math.sin(v.y * 4.3) * Math.sin(v.z * 4.7 + 2) * 0.07 + Math.sin(v.x * 13) * Math.sin(v.y * 11 + 1) * Math.sin(v.z * 12) * 0.025;
    v.multiplyScalar(1 + n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  k.add(g, '#eaf1fc');
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const stick = (dir: [number, number, number], geo: THREE.BufferGeometry, color: string, depth = 0.99): void => {
    const d = new THREE.Vector3(...dir).normalize();
    m.compose(d.clone().multiplyScalar(depth), q.setFromUnitVectors(up, d), new THREE.Vector3(1, 1, 1));
    k.add(geo, color, m);
  };
  stick([1, 0.2, 0.3], new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), '#8d8f92');
  stick([0.2, 1, 0.1], new THREE.BoxGeometry(0.5, 0.04, 0.28), '#c93a34', 1.02);
  stick([-0.4, 0.3, 1], new THREE.CylinderGeometry(0.11, 0.08, 0.16, 12), '#c33a2e');
  stick([0.1, -1, -0.3], new THREE.BoxGeometry(0.24, 0.2, 0.18), '#f0bf3c');
  stick([-1, -0.1, 0.2], new THREE.CylinderGeometry(0.13, 0.13, 0.07, 14), '#1d1f23', 1.01);
  stick([0.6, -0.6, 0.7], softBox(0.12, 0.3, 0.12, 0.6, 12), '#35659a');
  stick([-0.3, 0.7, -0.8], softBox(0.1, 0.24, 0.1, 0.6, 12), '#28304f');
  stick([0.7, 0.5, -0.7], new THREE.SphereGeometry(0.1, 12, 10), '#ee8a35');
  return new THREE.Mesh(k.build(false), TOY);
}
