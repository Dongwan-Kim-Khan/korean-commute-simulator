import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { ToyMood } from '../entities/Toy';
import { Brawl, type Cast } from '../game/Brawl';
import type { FoeOpts } from '../game/foes';
import { WORLD, type GameApi, type ShadowPut, type Way, type Zone } from '../game/zone';
import { spill } from '../game/cast/bus';
import { startDanso } from '../game/danso';
import { spawnVillain, type VillainId } from '../game/villains';
import type { AudioScene, MusicTrack } from '../systems/Audio';
import type { Ask } from '../game/Fight';
import { BLOCK, BUS_X, BUS_Z, HALL_Y, MondayWorld, UP, type Block, type MondayThing } from '../world/MondayWorld';
import { linkRooms, makeRamp, makeRoom, type Box2, type Opening, type Room, type Seat } from '../world/Rooms';
import { Things } from './monday/things';

/**
 * Monday: the way home everybody knows. The queue at the stop, the 1742 with its brakes, a hundred metres of
 * pavement, the station, and on line 1 somebody with a flute.
 *
 * It is the first day: whoever only stands in the way leaves the player alone (Cast.calm), at most one comes at
 * them at a time, and there is a breath in between. Overtime has none of that.
 *
 *   stop   somebody cuts in, five friends come along; the bus; boarding
 *   ride   the avenue is pulled past the bus: brakes, a change of lane, a stop on the way, the bell
 *   walk   flyers, two people with a kind face, scooters, smoke; the road is open, and cars are cars
 *   under  stairs full of phones, the gates, the train
 *   car    line 1, and whoever lives there
 */
type Phase = 'stop' | 'ride' | 'walk' | 'steps' | 'hall' | 'plat' | 'car' | 'boss' | 'seat' | 'end';

const PAVE = 5.6;
const ROAD = 13.2;
const FAR = 17.2;
const DROP = 0.15;
const LANES = { bus: -1.65, next: -4.95, near: -8.25, far: -11.55 };

/** The avenue in blocks. The part after the bell is always the last one. */
const START = ['stopA', 'shopA', 'shopB', 'works', 'stopB', 'side', 'shopB', 'shopA'];
const FILL = ['works', 'shopA', 'shopB', 'side'];
const LAST = ['stopB', 'works', 'side', 'gate', 'shopA'];
const BEFORE = ['shopB', 'shopA'];
const MID = 4 * BLOCK;
const CRUISE = 11.5;
/** With nobody left to deal with the driver steps on it. */
const HURRY = 16;
/** Doors open on the platform (s). */
const DWELL = 17;

interface Auto {
  id: MondayThing;
  mesh: THREE.Group;
  x: number;
  z: number;
  v: number;
  /** m/s it is doing now. */
  now: number;
  half: number;
  honk: number;
  hit: number;
}
interface Walker {
  mesh: THREE.Group;
  x: number;
  z: number;
  v: number;
  t: number;
}
interface Rooms {
  pave: Room;
  road: Room;
  far: Room;
  bus: Room;
  steps: Room | null;
  hall: Room | null;
  down: Room | null;
  plat: Room | null;
  car: Room | null;
}
/** One fight along the pavement: it starts when the player gets to x. */
interface Leg {
  x: number;
  brawl: Brawl;
}

const DRIVER = {
  go: ['출발합니다', '손잡이 꼭 잡으세요'],
  brake: ['어어 꽉 잡으세요', '잡으세요 잡으세요', '아이고 저 차가'],
  late: ['벨 눌러야 세워 드려요', '내리실 분 벨 누르세요'],
  many: '벨은 한 번만 누르세요',
  hit: ['운전 중입니다', '기사한테 왜 그래요', '저도 퇴근하고 싶어요'],
};
/** Friends, until somebody gets kicked. */
const DENY = ['저는 모르는 사람이에요', '저 일행 아니에요', '저 그냥 버스 기다려요', '오늘 처음 봐요'];
const CROWD = ['와', '속이 다 시원하네', '줄 서야지 줄', '아까부터 저러더라'];

/** Where the friends stand: a triangle with its point to the player. */
const PINS = [[26.2, 1.25], [27.0, 0.8], [27.0, 1.7], [27.8, 0.6], [27.8, 1.25]] as const;

const V = new THREE.Vector3();

export class MondayZone implements Zone {
  readonly id = 'monday';
  private readonly world = new MondayWorld();
  private readonly dusk: ToyMood = { sky: '#93a4e6', ground: '#7a6a80', key: '#ffc88e', rim: '#ff9a62', amb: 0.44, keyK: 0.44, rimK: 0.52, dir: [0.72, 0.62, 0.28] };
  private readonly lamps: ToyMood = { sky: '#eef2ff', ground: '#77727f', key: '#fff4e4', rim: '#e2eaff', amb: 0.42, keyK: 0.36, rimK: 0.36, dir: [0.12, 0.95, 0.28] };
  private readonly tint = new THREE.Color();
  private rooms!: Rooms;
  private phase: Phase = 'stop';
  private t = 0;
  /** Metres the bus has gone, its speed and what the pedal does. */
  private s = 0;
  private v = 0;
  private acc = 0;
  private course: string[] = [...START];
  private readonly laid = new Map<number, Block>();
  /** Where the bus is on its way to the stop it stands at (0 = there). */
  private busOff = 0;
  private busGone = false;
  private docked = false;
  private readonly busBox: Box2 = { minX: BUS_X, maxX: BUS_X + 11.4, minZ: -3.1, maxZ: -0.2, top: 2.7, stuff: 'bus' };
  private bell = false;
  private bells = 0;
  private final = -1;
  private midDone = false;
  private hold = 0;
  private brakeT = -1;
  private nextBrake = 0;
  private lane = 0;
  private laneT = -1;
  private laneFrom = 0;
  private laneTo = 0;
  private things!: Things;
  private brawl: Brawl | null = null;
  /** Everybody the player has met on this bus so far, and those still asleep in their seats. */
  private fights: Brawl[] = [];
  private sleepers: Brawl[] = [];
  private readonly jobs: (() => void)[] = [];
  private over = new WeakSet<Brawl>();
  private idle = 0;
  private wave = 0;
  private legs: Leg[] = [];
  private readonly autos: Auto[] = [];
  private readonly walkers: Walker[] = [];
  private readonly riders: Npc[] = [];
  private talked = 0;
  private trainAt = 0;
  private trainOff = -1;
  private openT = 0;
  private paid = false;
  private depart = 0;
  private light = 1;
  /** The seat somebody gave up for the player, and who else would like it. */
  private offer: Seat | null = null;
  private rival: Npc | null = null;
  private cutter: Npc | null = null;
  private friends: Npc[] = [];
  private beat = 0;
  private streamT = 0;
  private streamN = 0;
  private lids = 0;
  private told = 0;
  /** So many of those in the seats are kept for the second half. */
  private later = 0;

  build(game: GameApi): void {
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.world.group.visible = false;
    this.things = new Things(game, this.world.street, () => this.world.thing('kickb'));
  }

  async load(): Promise<void> {
    if (this.world.baked) return;
    await this.world.load();
    const w = this.world;
    const ids: MondayThing[] = ['carA', 'carB', 'taxi', 'carC', 'truck', 'carA', 'carB', 'taxi'];
    ids.forEach((id, i) => {
      const mesh = w.thing(id);
      w.street.add(mesh);
      const same = i < 2;
      const v = same ? 9.5 + i * 1.3 : -(8.4 + ((i * 7) % 5) * 0.7);
      const z = same ? LANES.next : i % 2 ? LANES.near : LANES.far;
      if (v < 0) mesh.rotation.y = Math.PI;
      this.autos.push({ id, mesh, x: -60 + i * 37, z, v, now: v, half: id === 'truck' ? 2.75 : 2.3, honk: 0, hit: 0 });
    });
    (['walkA', 'walkB', 'walkC', 'walkD', 'walkB', 'walkA', 'walkD', 'walkC'] as const).forEach((id, i) => {
      const mesh = w.thing(id);
      w.street.add(mesh);
      const v = (i % 2 ? 1.25 : -1.15) * (0.9 + (i % 3) * 0.12);
      if (v < 0) mesh.rotation.y = Math.PI;
      this.walkers.push({ mesh, x: i * 21 - 20, z: -14.4 - (i % 3) * 0.7, v, t: i });
    });
  }

  hide(): void {
    this.world.group.visible = false;
    this.clear();
  }

  private clear(): void {
    this.brawl?.dispose();
    this.brawl = null;
    for (const b of [...this.fights, ...this.sleepers]) b.dispose();
    this.fights = [];
    this.sleepers = [];
    this.jobs.length = 0;
    this.things?.clear();
    for (const l of this.legs) l.brawl.dispose();
    this.legs = [];
    this.riders.length = 0;
  }

  // ---------------------------------------------------------------- the avenue

  private idAt(i: number): string {
    return i < 0 ? BEFORE[(-i - 1) % 2] : (this.course[i] ?? FILL[i % FILL.length]);
  }

  /** The blocks that can be seen from the bus, laid where they are now. */
  private lay(): void {
    const lo = Math.floor((this.s - 72) / BLOCK);
    const hi = Math.floor((this.s + 178) / BLOCK);
    for (const [i, b] of this.laid) {
      if (i >= lo && i <= hi && b.id === this.idAt(i)) continue;
      this.world.remove(b);
      this.laid.delete(i);
    }
    for (let i = lo; i <= hi; i += 1) {
      const x = i * BLOCK - this.s;
      const b = this.laid.get(i);
      if (b) this.world.move(b, x);
      else this.laid.set(i, this.world.push(this.idAt(i), x));
    }
  }

  /** The pavement and the road where the avenue stands now, with everything on them. */
  private avenue(): void {
    const w = this.world;
    this.things.clear();
    const gate = this.final >= 0 && Math.abs(this.s - this.final) < 1 ? 3 * BLOCK : null;
    const x0 = -34;
    const lim = gate !== null ? gate + w.dims.stairs.x0 : 82;
    const end = gate !== null ? gate + 34 : 82;
    const pave = makeRoom('mon-pave', { minX: x0, maxX: lim, minZ: 0, maxZ: PAVE }, UP, null, 'street');
    const road = makeRoom('mon-road', { minX: x0, maxX: end, minZ: -ROAD, maxZ: 0 }, UP - DROP, null, 'street');
    const far = makeRoom('mon-far', { minX: x0, maxX: end, minZ: -FAR, maxZ: -ROAD }, UP, null, 'street');
    for (const b of this.laid.values()) {
      const r = w.baked.room(`p-${b.id}`, '', b.x, 0, UP);
      for (const o of r.obstacles) {
        if (o.maxX <= pave.minX || o.minX >= pave.maxX) continue;
        pave.obstacles.push(o);
        if (o.stuff !== 'metal') continue;
        if (o.top === 1.95) this.things.machine(o, pave);
        else if (o.top === 0.88) this.things.bin(o, pave);
      }
      // r.rails: the pole of a scaffold. Nobody expects to hang from anything on a pavement, so it is left alone
      for (const [x, z] of [[2, -13.8], [22, -13.8], [14, -14.1], [34, -14.1]]) {
        const X = b.x + x;
        if (X > far.minX && X < far.maxX) far.obstacles.push({ minX: X - 0.14, maxX: X + 0.14, minZ: z - 0.14, maxZ: z + 0.14, top: 5, stuff: 'metal' });
      }
    }
    // the doors of the bus come before the open kerb
    linkRooms(pave, 'minZ', road, pave.minX, pave.maxX, 'portal');
    linkRooms(road, 'minZ', far, far.minX, far.maxX, 'portal');
    this.rooms = { ...this.rooms, pave, road, far };
    this.dock(true);
    if (gate !== null) this.under(gate);
  }

  /** The bus stands at the kerb (or not): its doors lead somewhere, its side is solid. */
  private dock(on: boolean): void {
    const { pave, road, bus } = this.rooms;
    const drop = (r: Room): void => {
      for (let i = r.openings.length - 1; i >= 0; i -= 1) {
        const o = r.openings[i];
        if (o.kind === 'door' && (o.next === bus || o.next === pave || r === bus)) r.openings.splice(i, 1);
      }
    };
    drop(pave);
    drop(bus);
    const k = road.obstacles.indexOf(this.busBox);
    if (k >= 0) road.obstacles.splice(k, 1);
    this.docked = on;
    if (!on) return;
    const d = this.world.busDims;
    const doors: [Opening, Opening][] = [];
    for (const [span, door] of [[d.front, this.world.frontDoor], [d.back, this.world.backDoor]] as const) {
      const open = (): boolean => this.docked && door.open > 0.55 && Math.abs(this.busOff) < 0.2 && !this.busGone;
      doors.push(linkRooms(bus, 'maxZ', pave, BUS_X + span[0], BUS_X + span[1], 'door', open, 2.1));
    }
    // looked up first: before the kerb, and before the windows
    pave.openings.unshift(...doors.map((q) => q[1]));
    pave.openings.splice(pave.openings.length - 2, 2);
    bus.openings.unshift(...bus.openings.splice(bus.openings.length - 2, 2));
    road.obstacles.push(this.busBox);
  }

  private busRoom(game: GameApi): Room {
    const w = this.world;
    const r = w.baked.room('bus', 'mon-bus', BUS_X, BUS_Z, UP);
    const d = w.busDims;
    w.paneAt.forEach((p, i) => {
      w.glass(i, true);
      r.openings.push({
        side: p.side > 0 ? 'maxZ' : 'minZ', from: BUS_X + p.x0, to: BUS_X + p.x1, y0: UP + d.y[0], y1: UP + d.y[1], kind: 'pane', isOpen: () => true, next: null,
        pane: {
          index: i, side: p.side, minX: BUS_X + p.x0, maxX: BUS_X + p.x1, broken: 0,
          smash(): void {
            this.broken = 1;
            w.glass(i, false);
            game.later(900, () => game.sayAt(() => V.set(BUS_X + 10, UP + 1.9, BUS_Z - 0.7), '유리값 물어내셔야 돼요', 1.8, 'driver'));
          },
        },
      });
    });
    for (const s of r.seats) s.bench = true;
    return r;
  }

  /** Stairs, hall, stairs, platform, train: hung under the gate block at x. */
  private under(x: number): void {
    const w = this.world;
    const { hall: h, stairs: q, plat: p } = w.dims;
    w.setStation(x);
    const steps = makeRamp('mon-steps', { minX: x + q.x0, maxX: x + q.x1, minZ: q.z0, maxZ: q.z1 }, 'minX', UP, HALL_Y, null);
    const hall = w.baked.room('hall', 'mon-hall', x, 0);
    const down = makeRamp('mon-down', { minX: x + h.down[0], maxX: x + h.down[1], minZ: h.g0, maxZ: h.g1 }, 'minX', HALL_Y, 0, null);
    const plat = w.baked.room('plat', 'mon-plat', x, 0);
    const car = w.baked.room('car1', 'mon-car', x + p.car, 0);
    linkRooms(this.rooms.pave, 'maxX', steps, q.z0, q.z1);
    linkRooms(steps, 'maxX', hall, q.z0, q.z1);
    linkRooms(hall, 'maxX', down, h.g0, h.g1);
    linkRooms(down, 'maxX', plat, h.g0, h.g1);
    for (const o of plat.obstacles) if (o.top === 1.95) this.things.machine(o, plat);
    for (const s of car.seats) s.bench = true;
    for (const [a, b] of w.carDims.doors) linkRooms(plat, 'minZ', car, x + p.car + a, x + p.car + b, 'door', () => w.trainDoors.open > 0.55 && w.platDoors.open > 0.55, 2.05);
    // every way opens for whoever comes: nobody has to look for the right one
    for (const f of w.flaps) f.want = 0;
    this.rooms = { ...this.rooms, steps, hall, down, plat, car };
  }

  // ---------------------------------------------------------------- a run

  reset(game: GameApi, from: string | null = null): void {
    this.clear();
    const w = this.world;
    if (!w.baked) return;
    w.group.visible = true;
    game.fight.dmgK = 0.8;
    game.fight.windK = 1.15;
    game.fight.gap = 1.3;
    game.setEnvironment({ fog: '#4c3650', fogNear: 60, fogFar: 270 });
    this.rooms = { pave: null as never, road: null as never, far: null as never, bus: this.busRoom(game), steps: null, hall: null, down: null, plat: null, car: null };
    this.t = 0;
    this.v = 0;
    this.acc = 0;
    this.s = 0;
    this.busOff = 0;
    this.busGone = false;
    this.bell = false;
    this.bells = 0;
    this.midDone = false;
    this.hold = 0;
    this.brakeT = -1;
    this.lane = 0;
    this.laneT = -1;
    this.wave = 0;
    this.talked = 0;
    this.told = 0;
    this.trainAt = 0;
    this.trainOff = -1;
    this.depart = 0;
    this.light = 1;
    this.openT = 0;
    this.paid = false;
    this.offer = null;
    this.rival = null;
    this.idle = 0;
    this.cutter = null;
    this.friends = [];
    this.beat = 0;
    this.streamT = 0;
    this.streamN = 0;
    this.lids = 0;
    this.course = [...START];
    this.final = -1;
    w.street.position.z = 0;
    w.bus.position.x = BUS_X;
    w.frontDoor.snap(0);
    w.backDoor.snap(0);
    w.trainDoors.snap(0);
    w.platDoors.snap(0);
    w.depart(0);
    w.arrive(0);
    w.carLight(1);
    w.railSpeed = 0;
    w.run = 0;
    if (from === 'walk' || from === 'station' || from === 'car' || from === 'boss') {
      this.ring(true);
      this.s = this.final;
      this.midDone = true;
    }
    w.setStation(9999);
    this.lay();
    this.avenue();
    if (from === 'bus') {
      this.phase = 'ride';
      this.passengers(game);
      this.waveOn(game, 0);
      this.dock(false);
    } else if (from === 'walk') {
      this.phase = 'walk';
      w.backDoor.snap(1);
      this.street(game);
    } else if (from === 'station') {
      this.phase = 'steps';
      this.busGone = true;
      this.dock(false);
      this.belowGround(game);
    } else if (from === 'car' || from === 'boss') {
      this.phase = from;
      this.busGone = true;
      this.dock(false);
      this.depart = 70;
      this.trainOff = 0;
      w.depart(70);
      w.railSpeed = 16;
      this.inside(game);
    } else {
      this.phase = 'stop';
      this.busOff = -74;
      this.queue(game);
    }
    w.bus.visible = !this.busGone;
    // nobody sees this: the screen is still dark
    for (const j of this.jobs.splice(0)) j();
  }

  enter(): void {}

  begin(game: GameApi): void {
    if (this.phase === 'stop') {
      game.banner('버스 정류장', '줄 맨 앞, 32분째');
      this.walkTo(this.cutter!, 24.6, 1.25);
    } else if (this.phase === 'ride') {
      this.brawl?.start();
      this.driver(game, DRIVER.go[0]);
    } else if (this.phase === 'walk') game.banner('지하철역까지', '120 m');
    else if (this.phase === 'steps') game.banner('지하철역', '3번 출구');
    else if (this.phase === 'car') this.brawl?.start();
    else if (this.phase === 'boss') this.startBoss(game);
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    const r = this.rooms;
    if (!r?.pave) return { room: makeRoom('mon-none', { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }, 0, null), x: 0, z: 0, yaw: Math.PI / 2 };
    switch (this.phase) {
      case 'ride':
        return { room: r.bus, x: BUS_X + 8.9, z: BUS_Z + 0.1, yaw: -Math.PI / 2 };
      case 'walk':
        return { room: r.pave, x: BUS_X + 5.4, z: 1.3, yaw: Math.PI / 2 };
      case 'steps':
        return { room: r.pave, x: r.steps!.minX - 2.2, z: 3.6, yaw: Math.PI / 2 };
      case 'car':
      case 'boss':
        return { room: r.car!, x: r.car!.minX + 2.6, z: 0.1, yaw: Math.PI / 2 };
      default:
        return { room: r.pave, x: 23.3, z: 1.2, yaw: Math.PI / 2 };
    }
  }

  // ---------------------------------------------------------------- people

  /** The people of a fight, one after the other in the background (all of them at once behind the title). */
  private people(b: Brawl): void {
    this.jobs.push(...b.jobs(() => !this.over.has(b)));
  }
  private end(b: Brawl | null): void {
    if (!b) return;
    this.over.add(b);
    b.dispose();
  }

  private cast(who: VillainId, room: Room, x: number, z: number, opts: FoeOpts = {}, come = false): Cast {
    return { who, room, x, z, come, opts };
  }

  /** In the way, and nothing else. */
  private calm(c: Cast, to?: readonly [number, number]): Cast {
    return { ...c, calm: true, to };
  }

  private somebody(game: GameApi, room: Room, x: number, z: number, yaw: number, phone = true): Npc {
    const look = game.randomLook('stand');
    look.phone = phone;
    const n = game.spawnNpc('none', look, x, z, yaw, room, this);
    n.state = 'stand';
    return n;
  }

  /** In front of the office: the player heads the queue, for now. */
  private queue(game: GameApi): void {
    const p = this.rooms.pave;
    for (let i = 0; i < 4; i += 1) this.riders.push(this.somebody(game, p, 22.3 - i * 0.95, 1.25 + (i % 2) * 0.12, Math.PI / 2));
    // one steps in front, and a moment later the friends: five pins behind one ball
    this.cutter = spawnVillain(game, this, 'cutin', p, 26.3, 3.5, { yaw: Math.PI, sight: 0 });
    this.friends = PINS.map(([x, z]) => {
      const n = spawnVillain(game, this, 'group', p, x + 6, z + 1.6, { yaw: -Math.PI / 2, sight: 0 });
      game.holdNpc(n);
      return n;
    });
    this.brawl = new Brawl(game, this, [
      [this.cast('getoff', p, 36, 3.0, { lines: ['저도 타요', '잠시만요 저 타요'] }, true), this.calm(this.cast('jam', p, 35.2, 1.4, {}, true), [BUS_X + 11.0, 0.95])],
    ]);
    game.fight.tokens = 1;
    this.people(this.brawl);
  }

  private walkTo(n: Npc, x: number, z: number): void {
    if (!n.standing || !n.f || n.f.awake) return;
    n.state = 'walk';
    n.target = new THREE.Vector2(x, z);
  }

  /** How many of the first six are after the player. */
  private get pins(): number {
    return [this.cutter, ...this.friends].filter((n) => n?.f && n.f.awake && n.f.state !== 'ko').length;
  }

  /** Somebody has been kicked: one of the friends minds. The others have never seen them before. */
  private stepIn(game: GameApi): void {
    if (this.phase !== 'stop') return;
    this.beat = 4;
    const p = game.player.pos;
    const up = this.friends.filter((n) => n.standing && n.f && n.f.state !== 'ko' && !n.f.awake).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p));
    const all = game.fight.late;
    for (const n of all ? up.splice(0) : this.pins > 0 ? [] : up.splice(0, 1)) {
      n.f!.lines = ['왜 쳐요', '말로 하시죠'];
      n.f!.sight = 30;
      game.fight.wake(n);
    }
    up.forEach((n, i) => game.later(700 + i * 750, () => {
      if (!n.standing || !n.f || n.f.awake || n.f.state === 'ko') return;
      game.say(n, DENY[i % DENY.length], 1.8);
      this.walkTo(n, 28.6 + i * 1.1, 4.5 - (i % 2) * 0.7);
    }));
  }

  /** Everybody else on the bus: seats, straps, phones. Some of the sleepers will get up on the way. */
  private passengers(game: GameApi): void {
    const r = this.rooms.bus;
    // from the back to the front, so that whoever gets up is not right behind the driver
    const free = r.seats.filter((s) => !s.occupant && s.pos.x < BUS_X + 8.4);
    const seat = (): Seat => free.splice(Math.floor(game.rng() * free.length), 1)[0];
    const lots: VillainId[][] = game.fight.late ? [['iced'], ['group', 'group'], ['iced', 'getoff'], ['loud'], ['turtle', 'group'], ['getoff', 'iced']] : [['iced'], ['jam'], ['getoff']];
    this.later = Math.floor(lots.length / 2);
    for (const lot of lots) {
      if (free.length < lot.length) break;
      const b = new Brawl(game, this, [lot.map((who) => {
        const s = seat();
        return { who, room: r, x: s.pos.x, z: s.pos.z, seat: s };
      })]);
      this.people(b);
      this.sleepers.push(b);
    }
    for (const s of [...free, ...r.seats.filter((q) => q.pos.x >= BUS_X + 8.4)]) {
      if (game.rng() < 0.42) continue;
      this.jobs.push(() => {
        if (s.occupant) return;
        const n = game.spawnNpc('none', game.randomLook('seat'), s.pos.x, s.pos.z, s.yaw, r, this);
        game.seatNpc(n, s);
        if (game.rng() < 0.4) {
          n.person.lidOpen = 0.08;
          n.person.headDown = 0.35;
        }
      });
    }
  }

  private waveOn(game: GameApi, k: number): void {
    const r = this.rooms.bus;
    const X = BUS_X;
    const Z = BUS_Z;
    const waves: Cast[][][] = [
      [[this.cast('turtle', r, X + 7.1, Z + 0.1, { yaw: -Math.PI / 2 }), this.calm(this.cast('loud', r, X + 4.6, Z - 0.35, { yaw: Math.PI / 2 })), this.calm(this.cast('jam', r, X + 2.2, Z, { yaw: Math.PI / 2 }))]],
      [[this.cast('getoff', r, X + 1.3, Z, {}, true), this.calm(this.cast('group', r, X + 10.2, Z + 0.95, {}, true), [X + 8.4, Z - 0.35])], [this.cast('iced', r, X + 10.2, Z + 0.95, {}, true)]],
      [[this.cast('group', r, X + 3.4, Z - 0.1, { yaw: Math.PI / 2 }), this.calm(this.cast('exit', r, X + 5.3, Z + 0.55, { yaw: -Math.PI / 2 }))], [this.cast('loud', r, X + 1.2, Z, {}, true)]],
    ];
    this.wave = k + 1;
    this.brawl = new Brawl(game, this, waves[k], {}, game.fight.late ? 2 : 0);
    this.fights.push(this.brawl);
    game.fight.tokens = 1;
    this.people(this.brawl);
  }

  /** Still up and about on the bus. */
  private get busy(): number {
    return this.fights.reduce((s, b) => s + b.remaining, 0);
  }

  /** Nearly nobody left and still some way to go: the next one in the seats has an idea. */
  private stir(game: GameApi, dt: number, left: number): void {
    const { late } = game.fight;
    if (this.busy > (late ? 1 : 0) || this.hold > 0) {
      this.idle = 0;
      return;
    }
    this.idle += dt;
    // a moment to breathe, and some are kept for the second half
    if (this.idle < (late ? 0.5 : 4) || left < 40 || (!this.midDone && this.sleepers.length <= this.later)) return;
    const b = this.sleepers.shift();
    if (!b) return;
    this.idle = 0;
    this.fights.push(b);
    b.start();
  }

  /** The pavement between the stop and the station. */
  private street(game: GameApi): void {
    const p = this.rooms.pave;
    const leg = (x: number, waves: Cast[][]): void => {
      const b = new Brawl(game, this, waves);
      this.people(b);
      this.legs.push({ x, brawl: b });
    };
    const W = -Math.PI / 2;
    leg(24, [[this.cast('flyer', p, 34, 1.6, { yaw: W }), this.calm(this.cast('flyer', p, 39.5, 4.5, { yaw: W }))]]);
    leg(46, [[this.cast('dao', p, 57.5, 0.95, { yaw: W }), this.cast('dao', p, 58.6, 1.9, { yaw: W })]]);
    leg(70, [[this.cast('sticker', p, 79, 1.8, { yaw: W }), this.calm(this.cast('smoke', p, 91, 2.6, { yaw: W }))]]);
    leg(94, [[this.cast('kick', p, 117, 2.2, { yaw: W })]]);
    leg(116, [[this.cast('flyer', p, 129, 1.4, { yaw: W }), this.calm(this.cast('sticker', p, 132.5, 4.3, { yaw: W }))]]);
    game.fight.tokens = 1;
    // scooters for rent, left where somebody got off
    for (const [x, z, yaw] of [[29.5, 2.7, 1.2], [52.4, 1.6, 0.2], [73.6, 3.1, -0.9], [87, 1.9, 1.5], [104.6, 2.6, 0.3], [123.4, 2.2, 1.3]] as const) this.things.board(p, x, z, yaw);
    for (const [x, z, dir] of [[31, 3.2, 1], [44, 4.4, -1], [86, 3.8, 1], [98, 1.4, -1], [109, 4.4, 1], [122, 4.6, -1]] as const) {
      this.jobs.push(() => {
        const n = this.somebody(game, p, x, z, dir > 0 ? Math.PI / 2 : W, game.rng() < 0.6);
        n.state = 'walk';
        n.target = new THREE.Vector2(dir > 0 ? 134 : -20, z);
      });
    }
  }

  private belowGround(game: GameApi): void {
    const { hall } = this.rooms;
    const h = this.world.dims.hall;
    const g = this.world.station.position.x;
    const mid = h.ways[2];
    this.brawl = new Brawl(game, this, [
      [
        this.calm(this.cast('cardless', hall!, g + h.gx, mid, { yaw: Math.PI / 2 })), this.calm(this.cast('group', hall!, g + h.gx - 1.6, mid + 0.1, { yaw: Math.PI / 2, lines: ['아 뒤에 줄 안 보여요', '빨리요'] })),
        this.cast('getoff', hall!, g + h.x1 - 1, 3.2, { lines: ['지나갈게요', '버스 놓쳐요 버스'] }, true),
      ],
    ]);
    game.fight.tokens = 1;
    this.people(this.brawl);
    this.streamT = 0.2;
    this.streamN = 0;
  }

  /** In front of the train. */
  private crowdAtDoor(game: GameApi, again = false): void {
    const { plat } = this.rooms;
    const x = this.world.station.position.x + this.world.dims.plat.car;
    this.brawl = new Brawl(game, this, [
      again
        ? [this.cast('early', plat!, x + 9.8, 3.4, {}, true)]
        : [this.cast('early', plat!, x + 2.6, 3.4, { yaw: Math.PI }), this.calm(this.cast('early', plat!, x + 1.7, 2.7, { yaw: Math.PI })), this.calm(this.cast('early', plat!, x + 3.5, 2.8, { yaw: Math.PI }))],
    ]);
    game.fight.tokens = 1;
    this.people(this.brawl);
    if (again) this.brawl.start();
  }

  private inside(game: GameApi): void {
    const r = this.rooms.car!;
    if (this.phase === 'car') {
      const X = r.minX;
      this.brawl = new Brawl(game, this, [
        [this.cast('claim', r, X + 6.4, 0.3, { yaw: -Math.PI / 2 }), this.calm(this.cast('dumpling', r, X + 11, -0.3, { yaw: -Math.PI / 2 }))],
        [this.cast('pullup', r, X + 8.6, 0.4, { yaw: -Math.PI / 2 }), this.calm(this.cast('nail', r, X + 12.6, 0.2, { yaw: -Math.PI / 2 }))],
      ], {}, 0);
      game.fight.tokens = 1;
      this.people(this.brawl);
    }
    // somebody at the far end who would like to sit, but is not going to say so yet
    const far = r.seats.filter((s) => !s.occupant).sort((a, b) => b.pos.x - a.pos.x)[1];
    if (far) {
      this.rival = spawnVillain(game, this, 'early', r, far.pos.x, far.pos.z, { sight: 0, hp: 2, lines: [] });
      game.seatNpc(this.rival, far);
      this.rival.person.lidOpen = 0.08;
      this.rival.person.headDown = 0.35;
    }
    for (const s of r.seats) {
      if (s.occupant || game.rng() < 0.4) continue;
      this.jobs.push(() => {
        if (s.occupant) return;
        const n = game.spawnNpc('none', game.randomLook('seat'), s.pos.x, s.pos.z, s.yaw, r, this);
        game.seatNpc(n, s);
      });
    }
  }

  // ---------------------------------------------------------------- the driver and the bell

  private driver(game: GameApi, text: string, dur = 1.8): void {
    game.sayAt(() => V.set(BUS_X + 10.1, UP + 1.95, BUS_Z - 0.7), text, dur, 'driver');
  }
  private sign(text: string): void {
    this.world.baked.signs.write('led', text);
  }

  /** The last part of the way is laid down behind whatever is in sight already. */
  private ring(at0 = false): void {
    if (this.final >= 0) return;
    const seen = at0 ? 0 : Math.ceil((this.s + 130) / BLOCK);
    const from = Math.max(START.length, seen);
    while (this.course.length < from) this.course.push(FILL[this.course.length % FILL.length]);
    this.course.length = from;
    this.final = from * BLOCK;
    this.course.push(...LAST);
    this.bell = true;
  }

  button(game: GameApi): { at: THREE.Vector3; word: string } | null {
    if (this.phase !== 'ride' || !this.midDone || game.fight.holder) return null;
    const d = this.world.busDims;
    const eye = game.camera.position;
    const dir = game.camera.getWorldDirection(new THREE.Vector3());
    let best: THREE.Vector3 | null = null;
    let near = game.touch ? 0.8 : 0.3;
    for (const [x, y, z] of d.bells) {
      const p = V.set(BUS_X + x, UP + y, BUS_Z + z);
      const l = p.distanceTo(eye);
      if (l > (game.touch ? 1.9 : 1.5)) continue;
      const a = Math.acos(Math.min(1, p.clone().sub(eye).divideScalar(l).dot(dir)));
      if (a < near) {
        near = a;
        best = p.clone();
      }
    }
    // somebody in the way comes first
    if (!best || game.npcs.some((n) => n.f && n.f.awake && n.f.state !== 'ko' && n.standing && n.pos.distanceTo(game.player.pos) < 1.6)) return null;
    return { at: best, word: this.bell ? '벨 또 누르기' : '벨 누르기' };
  }

  /** The bus is about to stand on its brakes. */
  asks(): Ask | null {
    return this.phase === 'ride' && this.brakeT >= 0 && this.brakeT < 1.9 ? 'hang' : null;
  }

  press(game: GameApi, at: THREE.Vector3): void {
    game.audio.bell();
    game.fx.pop('딩동', at.clone().setY(at.y + 0.2), 'small', 0.9);
    game.stat('bells');
    this.bells += 1;
    if (!this.bell) {
      this.ring();
      this.sign('정차합니다');
      game.later(700, () => this.driver(game, '다음에 세워 드릴게요'));
    } else if (this.bells === 4) this.driver(game, DRIVER.many);
  }

  // ---------------------------------------------------------------- every frame of the run

  update(game: GameApi, dt: number): void {
    this.t += dt;
    this.jobs.shift()?.();
    for (const b of this.fights) b.update(dt);
    if (this.brawl && !this.fights.includes(this.brawl)) this.brawl.update(dt);
    this.things.update(dt, (x, z) => this.carAt(x, z));
    switch (this.phase) {
      case 'stop':
        this.atStop(game, dt);
        break;
      case 'ride':
        this.riding(game, dt);
        break;
      case 'walk':
        this.walking(game, dt);
        break;
      case 'steps':
      case 'hall':
      case 'plat':
        this.below(game, dt);
        break;
      default:
        this.onTrain(game, dt);
        break;
    }
    this.traffic(game, dt);
    this.engine(game);
  }

  /** The bus is heard: under one's feet, coming along the avenue, going on without one. */
  private engine(game: GameApi): void {
    const { room, pos } = game.player;
    const inside = room === this.rooms.bus;
    const far = Math.max(0, Math.abs(pos.x - (BUS_X + 5.5 + this.busOff)) - 5.5);
    const near = this.busGone ? 0 : inside ? 0.62 : 0.5 * THREE.MathUtils.clamp(1 - far / 46, 0, 1) ** 1.7;
    game.audio.setBus(near, this.busGone ? 0 : this.v);
  }

  private atStop(game: GameApi, dt: number): void {
    const w = this.world;
    const c = this.cutter;
    if (this.beat === 0 && this.t > 0.95) {
      this.beat = 1;
      if (c?.standing) game.say(c, '저 여기 있었는데요', 1.7);
      game.hint('kick', '{hit} 발차기', { again: true, dur: 3 });
    }
    if (this.beat === 1 && this.t > 1.5) {
      this.beat = 2;
      this.friends.forEach((n, i) => {
        game.releaseNpc(n);
        this.walkTo(n, PINS[i][0], PINS[i][1]);
      });
      if (c?.standing) game.later(250, () => c.standing && game.say(c, '어 여기야 여기', 1.4, 'loud'));
      game.later(900, () => this.friends[0]?.standing && game.say(this.friends[0], '우리 일행이에요', 1.6));
    }
    // one kick, and somebody has something to say about it. Left alone it is the one in front who starts pushing
    if (this.beat === 2) {
      const hit = [c, ...this.friends].some((n) => n?.f && (n.f.awake || n.f.state === 'ko'));
      if (hit || this.t > 8) {
        this.beat = 3;
        if (!hit && c?.f) {
          c.f.sight = 30;
          game.fight.wake(c);
        }
        game.later(hit ? 850 : 200, () => {
          if (hit || game.fight.late) this.stepIn(game);
          else this.beat = 4;
        });
      }
    }
    if (c && c.standing && c.state === 'stand' && !c.f?.awake) c.yaw += (Math.PI / 2 - c.yaw) * (1 - Math.exp(-dt * 9));
    // somebody who is late comes running once that is settled
    if (this.beat >= 4 && (this.pins === 0 || this.busOff === 0)) this.brawl?.start();
    // the cutter has gone: the queue has something to say
    if (this.talked === 0 && c?.f?.state === 'ko') {
      this.talked = 1;
      const n = this.riders[0];
      if (n) game.later(450, () => game.say(n, CROWD[Math.floor(game.rng() * CROWD.length)], 1.6));
    }
    // ---- the bus: called by the first kick, or by the clock
    const call = this.t > 7 || this.beat >= 3;
    if (this.busOff < 0 && (call || this.busOff > -74)) {
      const was = this.busOff;
      const v = Math.min(14, Math.sqrt(2 * 4 * -this.busOff) + 0.25);
      this.busOff = Math.min(0, this.busOff + v * dt);
      this.v = v;
      if (was === -74) {
        game.audio.horn('bus', 0.5, -0.6);
        this.passengers(game);
      }
      if (was < -7 && this.busOff >= -7) game.audio.brake();
      if (this.busOff >= -0.02) {
        this.busOff = 0;
        this.v = 0;
        w.frontDoor.want = 1;
        game.audio.busDoor(true);
        this.dock(true);
        this.driver(game, '앞문으로 타세요');
        this.sign('1742  지하철역 방면');
      }
    }
    const p = game.player;
    if (p.room === this.rooms.bus && p.pos.x > BUS_X + 7 && p.pos.y < BUS_Z + 0.95) this.board(game);
    else if (this.busOff === 0 && this.told < 2) {
      this.told = 2;
      game.banner('버스 왔다', '앞문으로');
    }
  }

  /** Books and phones lying on the pavement while it still stands under the player. */
  private readonly lying: THREE.Object3D[] = [];
  settle(mesh: THREE.Object3D, room: Room): void {
    if (room.space === 'street' && (this.phase === 'stop' || this.phase === 'ride')) this.lying.push(mesh);
    else if (room === this.rooms.plat) this.world.keep(mesh);
  }

  private board(game: GameApi): void {
    for (const m of this.lying.splice(0)) m.removeFromParent();
    this.phase = 'ride';
    this.t = 0;
    this.told = 0;
    game.audio.card();
    game.fx.pop('삑', V.set(BUS_X + 10.9, UP + 1.4, BUS_Z + 0.6), 'small', 0.9);
    this.world.frontDoor.want = 0;
    game.audio.busDoor(false);
    this.dock(false);
    // whoever is still out there stays there
    let late = 0;
    for (const n of [...game.npcs]) {
      if (n.room === this.rooms.bus) continue;
      if (n.f && n.f.state !== 'ko' && late === 0) {
        late = 1;
        game.say(n, '저도 타요', 1.6, 'loud');
      }
    }
    this.end(this.brawl);
    this.things.clear();
    this.waveOn(game, 0);
    game.checkpoint('bus');
    this.driver(game, DRIVER.go[0]);
    game.later(1600, () => this.brawl?.start());
    this.nextBrake = 56;
  }

  private riding(game: GameApi, dt: number): void {
    const w = this.world;
    // ---- the pedal
    const goal = !this.midDone ? MID : this.final >= 0 ? this.final : Infinity;
    const left = goal - this.s;
    const hurry = this.busy === 0 && (this.midDone ? this.bell && this.sleepers.length === 0 : this.sleepers.length <= this.later);
    let want = Math.min(hurry ? HURRY : CRUISE, Math.sqrt(Math.max(0, 2 * 2.3 * left)) + (left > 0.02 ? 0.12 : 0));
    let a = 2.4;
    if (this.hold > 0) {
      this.hold -= dt;
      want = 0;
    }
    if (this.brakeT >= 0) {
      const was = this.brakeT;
      this.brakeT += dt;
      if (was < 1.25 && this.brakeT >= 1.25) this.slam(game);
      if (this.brakeT > 1.25) {
        want = 1.2;
        a = 10.5;
        if (this.v <= 1.4 && this.brakeT > 2) this.brakeT = -1;
      }
    }
    const v0 = this.v;
    this.v = this.v < want ? Math.min(want, this.v + a * dt) : Math.max(want, this.v - (this.brakeT > 1.25 ? 11 : 6) * dt);
    this.acc = dt > 0 ? (this.v - v0) / dt : 0;
    this.s += this.v * dt;
    this.lay();
    w.run = this.s;
    // whoever still stood at the stop stays behind with it, at the one half way as well
    const past = this.midDone ? this.s - MID : this.s;
    if (past < 90) {
      for (const n of [...game.npcs]) {
        if (n.room === this.rooms.bus || n.room.space !== 'street') continue;
        if (past > 64) game.removeNpc(n);
        else n.aboard = -past;
      }
      if (this.midDone && past > 0.5) for (const m of this.lying.splice(0)) m.removeFromParent();
    }
    const r = this.rooms.bus;
    r.speed = this.v;
    r.accel = this.brakeT > 1.25 && this.v > 1.5 ? this.acc : 0;
    this.swerve(game, dt);
    // ---- what happens on the way
    if (this.hold <= 0 && this.s > this.nextBrake && this.brakeT < 0 && left > 45 && this.v > 9) {
      this.brakeT = 0;
      this.nextBrake = this.s + (game.fight.late ? 74 : 92) + game.rng() * 18;
      this.driver(game, DRIVER.brake[Math.floor(game.rng() * DRIVER.brake.length)], 1.3);
      this.sign('급정거');
      game.audio.horn('bus', 0.7, 0);
      game.hint('brace', '손잡이 밑에서 {hang}', { dur: 3.2, again: true });
    }
    if (!this.midDone && left < 0.05 && this.v < 0.2) this.midStop(game, dt);
    if (this.midDone && this.final < 0) {
      if (this.told < 1 && this.s > MID + 18) {
        this.told = 1;
        game.message('안내 방송', '다음은 지하철역입니다');
        game.banner('벨 누르기', '기둥에 빨간 버튼');
      }
      // nobody has rung: round the block it goes
      if (this.told < 2 && this.s > START.length * BLOCK - 150) {
        this.told = 2;
        this.driver(game, DRIVER.late[0], 2.2);
        game.hint('bell', '빨간 버튼 {hit}', { again: true, dur: 3.5 });
      }
      while (this.course.length * BLOCK < this.s + 240) this.course.push(FILL[this.course.length % FILL.length]);
    }
    if (this.midDone && this.wave === 2 && (this.s > MID + 90 || (this.busy <= 1 && this.s > MID + 14))) {
      this.waveOn(game, 2);
      this.brawl?.start();
    }
    this.stir(game, dt, Math.min(left, 999));
    if (this.final >= 0 && left < 0.05 && this.v < 0.2) this.arrive(game);
  }

  /** Everybody who is not holding on goes to the front. */
  private slam(game: GameApi): void {
    game.audio.brake();
    game.feel.addTrauma(0.65);
    game.feel.punchFov(-4);
    const r = this.rooms.bus;
    let k = 0;
    for (const n of [...game.npcs]) {
      if (n.room !== r || !n.standing) continue;
      if (n.f) {
        if (n.f.state === 'ko') continue;
        const wait = 40 + k * 55;
        k += 1;
        game.later(wait, () => {
          if (!n.standing || !n.f || n.f.state === 'ko') return;
          if (n.who === 'iced') spill(n, game, 0);
          game.strike(n, { kind: 'vehicle', dx: 0.98, dz: (game.rng() - 0.5) * 0.3, dmg: n.f.calm ? 0 : 1.6 }, 0.78);
        });
      }
    }
    const b = game.body;
    if (b.move === 'hang') game.fx.pop('버텼다', game.headPos(null).add(new THREE.Vector3(-1.4, 0.2, 0)), 'good', 1);
    else if (!game.player.seat) {
      game.later(260, () => {
        if (this.phase === 'ride' && game.body.move !== 'hang') game.hurt(game.fight.late ? 7 : 5, 1, 0, 3, null);
      });
    }
    game.later(900, () => this.sign('이번 정류장'));
  }

  /** Into the next lane, and everybody to the other side. */
  private swerve(game: GameApi, dt: number): void {
    const want = this.hold > 0 || (this.midDone && this.final >= 0 && this.final - this.s < 60) || (!this.midDone && MID - this.s < 60) ? 0 : this.s % 170 > 70 && this.s % 170 < 140 ? 3.3 : 0;
    if (this.laneT < 0 && Math.abs(want - this.lane) > 0.1 && this.v > 7) {
      this.laneT = 0;
      this.laneFrom = this.lane;
      this.laneTo = want;
      game.audio.blinker(0.01, true);
    }
    if (this.laneT >= 0) {
      const T = 1.8;
      this.laneT += dt;
      const q = Math.min(1, this.laneT / T);
      const far = this.laneTo - this.laneFrom;
      this.lane = this.laneFrom + far * q * q * q * (10 + q * (6 * q - 15));
      // how hard it goes sideways, from the curve itself: divided by a moment in which time all but stands still (a blow
      // that lands) the difference of two pictures threw the view over by up to thirty degrees, for that one picture
      const la = (far * 60 * q * (1 + q * (2 * q - 3))) / (T * T);
      // the street goes one way, whatever stands on the bus the same way, a little
      if (game.body.move === 'walk') game.player.vel.y += THREE.MathUtils.clamp(la, -8, 8) * dt * 0.55;
      for (const n of game.npcs) if (n.f && n.room === this.rooms.bus && n.standing) n.f.push.y += THREE.MathUtils.clamp(la, -8, 8) * dt * 0.5;
      game.tilt(-la * 0.006);
      if (q >= 1) {
        this.laneT = -1;
        game.tilt(0);
      }
    }
    this.world.street.position.z = this.lane;
  }

  private midStop(game: GameApi, dt: number): void {
    const w = this.world;
    if (this.wave < 2) {
      this.v = 0;
      this.avenue();
      w.frontDoor.want = 1;
      game.audio.busDoor(true);
      this.driver(game, '안으로 들어가 주세요');
      this.waveOn(game, 1);
      this.brawl?.start();
      this.t = 0;
      return;
    }
    void dt;
    const p = game.player;
    const out = p.room !== this.rooms.bus;
    if (this.t > 5.2 && !out && !(p.pos.y > BUS_Z + 0.95)) {
      this.midDone = true;
      w.frontDoor.want = 0;
      game.audio.busDoor(false);
      this.dock(false);
      this.driver(game, DRIVER.go[1]);
      this.nextBrake = this.s + 52;
    } else if (this.t > 6 && out && this.told < 1) {
      this.told = 1;
      this.driver(game, '타실 거예요?', 2.4);
    }
  }

  private arrive(game: GameApi): void {
    this.phase = 'walk';
    this.t = 0;
    this.told = 0;
    this.v = 0;
    this.rooms.bus.speed = 0;
    this.rooms.bus.accel = 0;
    this.lane = 0;
    this.world.street.position.z = 0;
    this.avenue();
    this.world.backDoor.want = 1;
    this.world.frontDoor.want = 1;
    game.audio.busDoor(true);
    this.driver(game, '지하철역입니다');
    this.sign('지하철역');
    this.street(game);
  }

  private walking(game: GameApi, dt: number): void {
    const p = game.player;
    const out = p.room !== this.rooms.bus;
    if (out && this.told === 0) {
      this.told = 1;
      this.t = 0;
      game.checkpoint('walk');
      game.banner('지하철역까지', '120 m');
      for (const b of this.fights) b.giveUp();
    }
    // ---- the bus goes on without anybody noticing
    if (out && this.t > 1.6 && !this.busGone) {
      if (this.docked) {
        this.world.frontDoor.want = 0;
        this.world.backDoor.want = 0;
        game.audio.busDoor(false);
        this.dock(false);
        for (const b of [...this.fights, ...this.sleepers]) this.end(b);
        // whoever is still in there rides on; whoever flies or lies about is not worth a second look
        for (const n of [...game.npcs]) if (n.room === this.rooms.bus && !n.standing && n.state !== 'seated') game.removeNpc(n);
        this.fights = [];
        this.sleepers = [];
        this.brawl = null;
        this.v = 0;
      }
      if (this.t > 2.4) {
        this.v = Math.min(12, this.v + dt * 2.2);
        this.busOff += this.v * dt;
        if (this.busOff > 170) {
          this.busGone = true;
          for (const n of [...game.npcs]) if (n.room === this.rooms.bus) game.removeNpc(n);
        }
      }
    }
    for (const l of this.legs) {
      if (p.pos.x > l.x && p.room !== this.rooms.bus) l.brawl.start();
      l.brawl.update(dt);
    }
    if (p.room === this.rooms.steps) {
      this.phase = 'steps';
      this.t = 0;
      this.told = 0;
      game.checkpoint('station');
      for (const l of this.legs) this.end(l.brawl);
      this.legs = [];
      this.belowGround(game);
    }
  }

  // ---------------------------------------------------------------- below

  private below(game: GameApi, dt: number): void {
    const { steps, hall, plat, car, down } = this.rooms;
    const w = this.world;
    const p = game.player;
    const g = w.station.position.x;
    // ---- a train has just come in: everybody up the stairs, eyes on the phone
    if (this.phase === 'steps') {
      this.streamT -= dt;
      if (this.streamT <= 0 && this.streamN < 5) {
        this.streamT = 1.35;
        this.streamN += 1;
        // always a gap somewhere: nobody has to run into them
        const gap = Math.floor(game.rng() * 3);
        for (const [i, z] of [2.75, 3.6, 4.45].entries()) {
          if (i === gap || game.rng() < 0.18) continue;
          const n = spawnVillain(game, this, 'stair', hall!, hall!.minX + 0.9 + game.rng() * 0.5, z, { yaw: -Math.PI / 2 });
          n.state = 'walk';
          n.target = new THREE.Vector2(g + 6, z);
        }
      }
      if (p.room === hall) {
        this.phase = 'hall';
        this.t = 0;
        game.banner('개찰구', '타는 곳은 저쪽');
        this.brawl?.start();
        for (const n of [...game.npcs]) if (n.room === this.rooms.pave || n.room === this.rooms.road || n.room === this.rooms.far) game.removeNpc(n);
      }
    }
    for (const n of [...game.npcs]) {
      if (n.who !== 'stair' || !n.standing) continue;
      if (n.room === this.rooms.pave && n.pos.x < g + 12) game.removeNpc(n);
      else if (n.state === 'walk' && n.bumpCooldown <= 0 && n.pos.distanceTo(p.pos) < 0.72 && Math.abs(game.body.y - n.room.floorAt(n.pos.x, n.pos.y)) < 0.7) {
        n.bumpCooldown = 0.8;
        if (game.hurt(3, -1, 0, 5, n)) game.fx.pop('툭', game.headPos(n), 'hit', 0.8);
      }
    }
    // ---- the gates
    if (p.room === hall) {
      const h = w.dims.hall;
      const x = g + h.gx + 0.2;
      h.ways.forEach((z, i) => {
        const at = (q: THREE.Vector2): boolean => Math.abs(q.x - x) < 1.25 && Math.abs(q.y - z) < 0.62;
        const open = at(p.pos) || game.npcs.some((n) => n.room === hall && at(n.pos));
        for (const f of w.flaps) if (f.way === i) f.want = open ? 1 : 0;
      });
      if (!this.paid && p.pos.x > x) {
        this.paid = true;
        game.audio.card();
        game.fx.pop('삑', V.set(x, HALL_Y + 1.35, p.pos.y), 'small', 0.9);
      }
    }
    // ---- the train
    if (this.phase === 'hall' && this.trainAt === 0 && (p.pos.x > g + w.dims.hall.gx + 3 || p.room === down)) {
      this.trainAt = 1;
      this.trainOff = 90;
      game.message('안내 방송', '열차가 들어오고 있습니다');
      w.baked.signs.write('psd', '열차가 들어오고 있습니다');
      this.crowdAtDoor(game);
    }
    if (this.trainAt === 1) {
      const v = Math.min(17, Math.sqrt(2 * 3.4 * this.trainOff) + 0.2);
      this.trainOff = Math.max(0, this.trainOff - v * dt);
      w.arrive(this.trainOff);
      game.audio.setTrain(v, false);
      if (this.trainOff <= 0) {
        this.trainAt = 2;
        this.openT = 0;
        w.trainDoors.want = 1;
        w.platDoors.want = 1;
        game.audio.setTrain(0, false);
        game.audio.doorChime();
        game.later(300, () => game.audio.doorSlide());
      }
    }
    if (this.trainAt === 2) {
      const was = this.openT;
      this.openT += dt;
      if (was < DWELL - 5 && this.openT >= DWELL - 5) {
        game.audio.doorChime();
        game.message('안내 방송', '출입문 닫습니다');
      }
      // never on anybody's foot
      if (this.openT > DWELL && (p.room !== plat || p.pos.y > plat!.minZ + 0.55) && p.room !== car) {
        this.trainAt = 3;
        this.openT = 0;
        w.trainDoors.want = 0;
        w.platDoors.want = 0;
        game.audio.doorSlide();
        if (p.room === plat) game.banner('놓쳤다', '다음 열차 바로 옵니다');
      }
    } else if (this.trainAt === 3) {
      this.openT += dt;
      if (this.openT > 1.3) {
        const v = Math.min(17, (this.openT - 1.3) * 4);
        this.trainOff -= v * dt;
        w.arrive(this.trainOff);
        game.audio.setTrain(v, false);
      }
      if (this.openT > 9) {
        this.trainAt = 1;
        this.trainOff = 90;
        if (this.brawl?.done) this.crowdAtDoor(game, true);
      }
    }
    if (p.room === plat && this.phase !== 'plat') {
      this.phase = 'plat';
      this.t = 0;
      this.brawl?.start();
    }
    if (p.room === car && p.pos.y < 1.1) {
      this.phase = 'car';
      this.t = 0;
      this.idle = 0;
      w.trainDoors.want = 0;
      w.platDoors.want = 0;
      game.audio.doorSlide();
      this.end(this.brawl);
      for (const n of [...game.npcs]) if (n.room !== car) game.later(1500, () => game.npcs.includes(n) && game.removeNpc(n));
      this.inside(game);
      this.brawl?.start();
      game.checkpoint('car');
      game.message('안내 방송', '출입문 닫습니다');
    }
    void steps;
  }

  private onTrain(game: GameApi, dt: number): void {
    const w = this.world;
    if (this.depart < 70 && this.t > 1.6) {
      w.railSpeed = Math.min(16, w.railSpeed + dt * 2.6);
      this.depart += w.railSpeed * dt;
      w.depart(this.depart);
    }
    this.rooms.car!.speed = w.railSpeed;
    game.audio.setTrain(w.railSpeed, true);
    if (this.phase === 'car' && this.brawl?.done && this.t > 3) {
      this.idle += dt;
      if (this.idle > 1.1) this.startBoss(game);
    }
    if (this.phase === 'seat') this.race(game, dt);
    if (this.phase === 'end') {
      this.lids = Math.min(1, this.lids + dt * 0.7);
      game.doze(this.lids);
    }
    w.carLight(this.light);
  }

  private startBoss(game: GameApi): void {
    const r = this.rooms.car!;
    const p = game.player.pos;
    this.phase = 'boss';
    this.t = 0;
    game.checkpoint('boss');
    game.fight.tokens = 1;
    this.sitDown();
    // a thank-you before it gets serious
    const fan = this.kind(game);
    if (fan && game.health < 90) {
      game.say(fan, '이거 하나 드세요', 1.8);
      game.later(500, () => {
        game.heal(35);
        game.audio.coin(3);
        game.fx.pop('체력 +35', game.headPos(null).add(new THREE.Vector3(0, -0.3, 0)), 'good', 1);
      });
    }
    startDanso(game, this, r, {
      x: p.x < (r.minX + r.maxX) / 2 ? r.maxX - 2.2 : r.minX + 2.2, z: 0, hp: 45,
      lights: (k) => {
        this.light = k;
      },
      onDone: (seat) => this.offered(game, seat),
    });
  }

  /** Whoever is still standing about finds a seat before it gets serious. */
  private sitDown(): void {
    const free = this.rooms.car!.seats.filter((s) => !s.occupant && !s.reserved && !s.pink);
    for (const n of this.brawl?.people ?? []) {
      if (!n.standing || !n.f || n.f.awake || n.f.state === 'ko' || free.length < 4) continue;
      free.sort((a, b) => Math.abs(a.pos.x - n.pos.x) - Math.abs(b.pos.x - n.pos.x));
      const s = free.shift()!;
      s.reserved = true;
      n.homeSeat = s;
      n.data.homeT = 7;
      n.target = s.aisle.clone();
      n.state = 'walk';
    }
  }

  /** Somebody friendly near by. */
  private kind(game: GameApi): Npc | null {
    const p = game.player.pos;
    return game.npcs.filter((n) => n.kind === 'none' && n.room === this.rooms.car && n.state === 'seated').sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0] ?? null;
  }

  /** The seat is the player's, if they are quick. */
  private offered(game: GameApi, seat: Seat | null): void {
    const r = this.rooms.car!;
    this.phase = 'seat';
    this.t = 0;
    this.light = 1;
    this.offer = seat ?? r.seats.find((s) => !s.occupant && !s.pink) ?? r.seats.find((s) => !s.occupant) ?? null;
    // given up for the player by whoever had it: no bad conscience about this one
    if (this.offer) this.offer.pink = false;
    // any seat will do: the one the other gets up from as well
    for (const s of r.seats) s.bench = false;
    if (game.nowSit()) return;
    game.banner('자리 났다', '');
    const n = this.rival;
    if (!n?.standing && n?.state !== 'seated') this.rival = null;
    else if (n) {
      game.later(700, () => {
        if (this.phase !== 'seat' || !n.f || n.f.state === 'ko') return;
        if (n.state === 'seated') {
          game.getUp(n);
          game.releaseHome(n);
        }
        n.person.lidOpen = 1;
        n.person.headDown = 0;
        n.data.race = 1;
        game.say(n, '자리 자리', 1.6, 'loud');
      });
    }
  }

  /** Whoever slept through all of it wakes up when there is a seat. */
  private race(game: GameApi, dt: number): void {
    const n = this.rival;
    const s = this.offer;
    if (!n?.f || !s) return;
    if (n.f.state === 'ko' || n.state === 'gone') {
      // knocked out of the seat again: it is free
      if (n.data.sat) {
        game.releaseHome(n);
        s.occupant = null;
        s.reserved = false;
        s.bench = false;
      }
      this.rival = null;
      return;
    }
    if (!n.data.race || !n.standing || n.f.state === 'stagger') return;
    const dx = s.aisle.x - n.pos.x;
    const dz = s.aisle.y - n.pos.y;
    const d = Math.hypot(dx, dz);
    if (s.occupant === 'player') {
      n.data.race = 0;
      n.person.walkAmount = 0;
      game.say(n, '아 아깝다', 1.6);
      return;
    }
    if (d < 0.32) {
      n.data.race = 0;
      n.data.sat = 1;
      game.seatNpc(n, s);
      game.say(n, '앉는 사람이 임자죠', 2, 'loud');
      game.hint('seatback', '{hit} 비켜 주세요', { again: true, dur: 3 });
      return;
    }
    n.f.dx = dx / d;
    n.f.dz = dz / d;
    n.yaw = Math.atan2(dx, dz);
    if (!game.fight.dashOn(n, 3, dt)) n.pos.y += (0 - n.pos.y) * Math.min(1, dt * 3);
  }

  onSit(game: GameApi, _seat: Seat): boolean {
    if (this.phase !== 'seat') return true;
    this.phase = 'end';
    this.t = 0;
    game.pinSeat(true);
    game.later(2600, () => game.finish('won', '집 앞 역', ['드디어 앉았다', '내릴 역은 두 정거장 뒤']));
    return true;
  }

  // ---------------------------------------------------------------- the road

  /** Which way a car is going that stands here (0 = none). */
  private carAt(x: number, z: number): number {
    for (const a of this.autos) if (Math.abs(x - a.x) < a.half + 0.4 && Math.abs(z - a.z) < 1.2) return Math.sign(a.v);
    return 0;
  }

  private traffic(game: GameApi, dt: number): void {
    if (this.phase !== 'stop' && this.phase !== 'ride' && this.phase !== 'walk') return;
    const p = game.player;
    const onRoad = p.room === this.rooms.road && game.phase === 'play';
    for (const a of this.autos) {
      a.honk = Math.max(0, a.honk - dt);
      a.hit = Math.max(0, a.hit - dt);
      let want = a.v;
      const dir = Math.sign(a.v);
      if (onRoad && Math.abs(p.pos.y - a.z) < 1.5) {
        const gap = (p.pos.x - a.x) * dir - a.half;
        if (gap > 0 && gap < 24 && a.honk <= 0) {
          a.honk = 2.2;
          game.audio.horn(a.id === 'truck' ? 'bus' : 'car', 0.9, THREE.MathUtils.clamp((a.x - p.pos.x) / 20, -1, 1));
        }
        if (gap > -a.half * 2 && gap < 0.35 && Math.abs(p.pos.y - a.z) < 1.2 && game.body.y < UP + 1.3 && a.hit <= 0) {
          a.hit = 2;
          game.hurt(22, dir * 0.8, 0.5, 6, null);
          game.knockDown(dir * 7, (p.pos.y > a.z ? 1 : -1) * 4);
          game.audio.clang(1.1);
        }
      }
      // whoever has been kicked out there
      for (const n of game.npcs) {
        if (n.room !== this.rooms.road || n.state === 'gone' || n.outside) continue;
        const x = n.state === 'flying' ? n.flyPos.x : n.pos.x;
        const z = n.state === 'flying' ? n.flyPos.z : n.pos.y;
        if (Math.abs(x - a.x) < a.half + 0.3 && Math.abs(z - a.z) < 1.15) {
          game.launch(n, dir * 9, 2);
          game.audio.clang(1);
        }
      }
      // a gap to the one in front
      for (const b of this.autos) {
        if (b === a || b.z !== a.z) continue;
        const gap = (b.x - a.x) * dir;
        if (gap > 0 && gap < 11) want = Math.min(want * dir, Math.max(2, b.now * dir - 1)) * dir;
      }
      a.now += (want - a.now) * (1 - Math.exp(-dt * 2));
      a.x += (a.now - (this.phase === 'ride' ? this.v : 0)) * dt;
      if (a.x > 215) a.x -= 300;
      if (a.x < -85) a.x += 300;
    }
  }

  // ---------------------------------------------------------------- pictures

  private level(game: GameApi): 'street' | 'hall' | 'plat' | 'train' {
    const id = game.player.room.id;
    if (id === 'mon-car') return this.depart > 60 ? 'train' : 'plat';
    if (id === 'mon-plat') return 'plat';
    if (id === 'mon-hall' || id === 'mon-down') return 'hall';
    return 'street';
  }

  private readonly eye = new THREE.Vector2();

  animate(game: GameApi, dt: number): void {
    const w = this.world;
    if (!w.baked || !this.rooms.pave) return;
    this.eye.copy(game.player.pos);
    w.bus.position.x = BUS_X + this.busOff;
    for (const n of game.npcs) if (n.room === this.rooms.bus) n.aboard = this.busOff;
    w.update(dt, game.time, game.camera.position, this.level(game));
    if (this.busGone) w.bus.visible = false;
    const eye = game.player.pos.x;
    for (const a of this.autos) {
      a.mesh.visible = a.x > eye - 60 && a.x < eye + 130;
      a.mesh.position.set(a.x, -DROP, a.z);
    }
    const v = this.phase === 'ride' ? this.v : 0;
    for (const q of this.walkers) {
      q.t += dt * Math.abs(q.v) * 4.4;
      q.x += (q.v - v) * dt;
      if (q.x > 150) q.x -= 210;
      if (q.x < -60) q.x += 210;
      q.mesh.visible = q.x > eye - 45 && q.x < eye + 95;
      q.mesh.position.set(q.x, Math.abs(Math.sin(q.t)) * 0.045, q.z);
      q.mesh.rotation.z = Math.sin(q.t) * 0.05;
    }
    for (const n of game.npcs) {
      if (Math.abs(n.pos.x - eye) > 90) continue;
      w.probe(n.room, n.pos.x, n.pos.y, this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.34);
    }
  }

  shadows(_game: GameApi, put: ShadowPut): void {
    if (!this.world.street.visible) return;
    const z = this.world.street.position.z;
    for (const a of this.autos) if (a.mesh.visible) for (const d of [-1.1, 1.1]) put(a.x + d, UP - DROP, a.z + z, 1.5, 0, 0.6);
    for (const q of this.walkers) if (q.mesh.visible) put(q.x, UP, q.z + z, 0.4, 0, 0.5);
    this.things.shadows(put);
    if (this.world.bus.visible) for (const d of [1.5, 3.6, 5.7, 7.8, 9.9]) put(this.world.bus.position.x + d, UP - DROP, BUS_Z, 1.75, 0, 0.75);
  }

  mood(game: GameApi): ToyMood {
    const id = game.player.room.id;
    return id === 'mon-pave' || id === 'mon-road' || id === 'mon-far' || id === 'mon-steps' ? this.dusk : this.lamps;
  }

  sound(game: GameApi): { scene: AudioScene; music: MusicTrack } {
    switch (game.player.room.id) {
      case 'mon-bus':
        return { scene: 'bus', music: 'bus' };
      case 'mon-steps':
        return { scene: 'entry', music: 'street' };
      case 'mon-hall':
      case 'mon-down':
        return { scene: 'concourse', music: 'subway' };
      case 'mon-plat':
        return { scene: 'platform', music: 'subway' };
      case 'mon-car':
        return { scene: 'car', music: 'subway' };
      default:
        return { scene: 'street', music: 'street' };
    }
  }

  gripAt(): number {
    return 1;
  }

  objective(game: GameApi): string {
    const left = this.brawl?.remaining ?? 0;
    switch (this.phase) {
      case 'stop':
        return this.busOff === 0 ? '앞문으로 타기' : '줄 지키기';
      case 'ride':
        if (game.player.room !== this.rooms.bus) return '버스 타기';
        if (this.midDone && !this.bell) return '벨 누르기';
        if (this.bell) return `내릴 때까지 ${Math.max(0, Math.round((this.final - this.s) / 10) * 10)} m`;
        return this.busy > 0 ? `덤비는 사람 ${this.busy}명` : `다음 정류장까지 ${Math.max(0, Math.round((MID - this.s) / 10) * 10)} m`;
      case 'walk':
        return game.player.room === this.rooms.bus ? '뒷문으로 내리기' : `지하철역까지 ${Math.max(0, Math.round((this.rooms.pave.maxX - game.player.pos.x) / 5) * 5)} m`;
      case 'steps':
        return '계단 내려가기';
      case 'hall':
        return '개찰구 지나기';
      case 'plat':
        return this.trainAt === 2 ? `문 닫힐 때까지 ${Math.max(0, Math.ceil(DWELL - this.openT))}초` : left === 0 ? '열차 기다리기' : `덤비는 사람 ${left}명`;
      case 'car':
        return `덤비는 사람 ${left}명`;
      case 'seat':
        return '빈자리에 앉기';
      default:
        return '';
    }
  }

  lost(): [string, string[]] {
    const where = { stop: '버스 정류장에서', ride: '버스 바닥에서', walk: '지하철역 앞에서', steps: '계단에서', hall: '개찰구에서', plat: '승강장에서', car: '1호선에서', boss: '1호선에서', seat: '1호선에서', end: '1호선에서' }[this.phase];
    return ['쓰러졌다', [`${where} 마지막으로 목격됨`]];
  }

  /** Where to walk next; the third one = right there. */
  private goal(): [number, number, number?] | null {
    const r = this.rooms;
    const g = this.world.station.position.x;
    let goal: [number, number, number?] | null = null;
    if (r?.pave) {
      if (this.phase === 'stop' && this.busOff === 0) goal = this.eye.y < -0.4 && this.eye.x > BUS_X + 11 ? [29, 1.2] : this.eye.y < -0.4 && this.eye.x < BUS_X ? [15, 1.2] : Math.abs(this.eye.x - BUS_X - 10.2) > 0.4 && this.eye.y > -0.3 ? [BUS_X + 10.2, 0.8] : [BUS_X + 10.2, BUS_Z + 0.2];
      else if (this.phase === 'ride' && this.eye.y > BUS_Z + 1.5) goal = Math.abs(this.eye.x - BUS_X - 10.2) > 0.4 ? [BUS_X + 10.2, 0.8] : [BUS_X + 10.2, BUS_Z];
      else if (this.phase === 'ride') goal = [BUS_X + 7.0, BUS_Z + 0.2];
      else if (this.phase === 'walk') goal = r.bus && this.told === 0 ? [BUS_X + 5.3, 0.9] : [r.pave.maxX + 1, 3.6];
      else if (this.phase === 'steps') goal = [r.hall!.minX + 1.5, 3.6];
      else if (this.phase === 'hall') goal = this.turnstile() ?? [r.plat!.minX + 1, 3.3];
      else if (this.phase === 'plat') goal = this.turnstile() ?? [g + this.world.dims.plat.car + 2.6, this.trainAt === 2 ? 0.4 : 2.6];
      else if (this.phase === 'seat') {
        const s = [this.offer, ...r.car!.seats].find((q) => q && !q.occupant && !q.reserved && !q.pink);
        if (s) goal = [s.aisle.x, s.aisle.y, 1];
      }
    }
    return goal;
  }

  /** The nearest gate, as long as the player is on this side of them. */
  private turnstile(): [number, number, number] | null {
    const { hall } = this.world.dims;
    const g = this.world.station.position.x;
    const x = g + hall.gx + 0.2;
    const { eye } = this;
    if (eye.x > x + 0.2) return null;
    // between the two columns; and out of the corner behind the second one, beside the stall, the way one came
    const from = eye.x - g - hall.x0;
    if (from < 6.95 && eye.y > 5.3) return [g + hall.x0 + 5.4, 4.7, 1];
    if (from < 5.9 && eye.y < 1.45) return [g + hall.x0 + 6.6, 1.95, 1];
    const way = hall.ways.reduce((a, b) => (Math.abs(b - eye.y) < Math.abs(a - eye.y) ? b : a));
    // in line with it first: else the box beside it is in the way
    return [Math.abs(way - eye.y) > 0.34 && eye.x > x - 2 ? x - 1.5 : x + 0.3, way, 1];
  }

  guide(game: GameApi, way: Way): number {
    const r = this.rooms;
    const inBus = game.player.room === r.bus;
    if (this.phase === 'ride' && inBus) {
      if (!this.midDone || this.bell) return 0;
      way.at.set(BUS_X + 7.44, UP + 1.72, BUS_Z + 0.8);
      way.look = way.at.y;
      way.near = 0.4;
      return 5;
    }
    if (this.phase === 'plat' && this.trainAt !== 2 && !this.brawl?.done) return 0;
    const to = this.goal();
    if (!to) return 0;
    const floor = { steps: r.hall, hall: this.turnstile() ? r.hall : r.plat, plat: this.turnstile() ? r.hall : r.plat, seat: r.car }[this.phase as string] ?? r.pave;
    way.at.set(to[0], floor.floorAt(to[0], to[1]) + 1.95, to[1]);
    if (to[2]) way.near = 0.6;
    return this.phase === 'plat' ? 4 : 7;
  }

  debug(): Record<string, unknown> {
    const goal = this.goal();
    return {
      phase: this.phase === 'ride' ? 'bus' : this.phase, t: +this.t.toFixed(1), press: this.phase === 'ride' && this.midDone && !this.bell ? [BUS_X + 7.44, UP + 1.35, BUS_Z + 0.8] : null, pins: this.pins, s: +this.s.toFixed(1), v: +this.v.toFixed(1), off: +this.busOff.toFixed(1), bell: this.bell, final: this.final, left: this.phase === 'ride' ? this.busy : this.brawl?.remaining, wave: this.wave, sleepers: this.sleepers.length, things: this.things.count, goal, brake: +this.brakeT.toFixed(2),
      autos: this.autos.map((a) => [a.id, Math.round(a.x), a.z]), blocks: [...this.laid.values()].map((b) => `${b.id}@${Math.round(b.x)}`),
    };
  }
}
