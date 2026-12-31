import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { makeProp, type PropKind } from '../entities/Props';
import type { ToyMood } from '../entities/Toy';
import { chiefDuel, chiefIn, equip } from '../game/chief';
import { duel } from '../game/duel';
import { STARS } from '../game/names';
import { startStar, TRAIN_STARS, type TrainStar } from '../game/stars';
import type { FightStyle } from '../game/Fight';
import { Brawl, type Cast } from '../game/Brawl';
import { spawnFoe, type FoeOpts } from '../game/foes';
import type { VillainId } from '../game/villains';
import { WORLD, type Button, type GameApi, type Way, type Zone } from '../game/zone';
import { over } from '../game/cuts';
import type { Room, Seat } from '../world/Rooms';
import { TRAIN, TrainWorld, type Car, type CarKind } from '../world/TrainWorld';
import { thousands, won } from '../game/Campaign';
import { RunHud } from '../ui/RunHud';
import { Crush } from './train/Crush';
import { Drill } from './train/Drill';
import { PERKS, rise, Run, starRise, type Perk } from './train/Run';
import { Vendor, type Shelf } from './train/Vendor';

/**
 * Friday's last train, back to front: eight cars, one after the other, the boss in the first one. The same
 * train without an end is the endless mode: every car is drawn by lot and is stronger than the one before; three of
 * them, the third with a cart where the money of the way goes, and then somebody with a name (train/Run.ts).
 */
/** Where somebody of a wave is before their turn: standing at x, asleep in a seat, or not there yet (from the car behind). */
type Spot = number | 'seat' | 'back';
/** A plain fighter by style, or '@' and the name of somebody everybody knows (villains.ts). */
type Foe = [who: FightStyle | `@${VillainId}`, at: Spot, opts?: FoeOpts];
type Trick = 'brake' | 'dark' | 'river' | 'soup';
interface CarPlan {
  kind: CarKind;
  title: string;
  sub?: string;
  /** Lots: the first stands in the way, the others follow. */
  waves: Foe[][];
  tokens: number;
  sit: number;
  /** The door on stays shut this long (s), whoever is left; the waves go round. */
  hold?: number;
  trick?: Trick;
  hint?: [key: string, text: string];
  drink?: boolean;
  boss?: boolean;
  /** The boss of this car is one of the big ones (stars.ts). */
  star?: TrainStar;
  /** Somebody with a cart is in this car, and has something to sell when it is quiet. */
  vendor?: boolean;
  /** Everybody else gets on behind the player and pushes (m/s). */
  crush?: number;
}

const PADDED: FoeOpts = { armor: true };
/** So far in (m) the door behind can shut without catching anybody. */
const IN = 0.85;
const SNACKS: PropKind[] = ['cup', 'drink', 'slipper', 'gimbap'];
/** So many people that one falling over takes the rest along. */
const packed = (n: number): Foe[] => Array.from({ length: n }, (_, k): Foe => ['shove', 4.6 + (k / n) * 9.6, { hp: 1, dmgK: 0.6, speedK: 0.8 }]);

/** A wall of black padding that has just got on. */
const pack = (n: number, at?: 'back'): Foe[] => Array.from({ length: n }, (_, k): Foe => ['@rush', at ?? 5.6 + Math.floor(k / 3) * 0.8]);

/** What a car of the endless train can be about. */
interface Theme {
  sub: string;
  who: VillainId[];
  trick?: Trick;
  kind?: CarKind;
}
const THEMES: Theme[] = [
  { sub: '이어폰 안 가져온 칸', who: ['shorts', 'shorts', 'nail'] },
  { sub: '창문에 김 서린 칸', who: ['dumpling', 'dumpling', 'nail'] },
  { sub: '손잡이 전부 운동 중', who: ['pullup', 'pullup', 'pullup', 'pullup'] },
  { sub: '산악회 단체석', who: ['hiker', 'hiker', 'hiker', 'hiker'], kind: 'open' },
  { sub: '지금 생방송 중', who: ['stream', 'shorts', 'stream'], trick: 'dark' },
  { sub: '빈자리 하나', who: ['claim', 'nail', 'claim'] },
  { sub: '내리기도 전에 타는 사람들', who: ['rush', 'rush', 'rush', 'rush', 'rush', 'rush', 'rush'], trick: 'brake', kind: 'open' },
  { sub: '둘이서 말 거는 칸', who: ['dao', 'dao', 'flyer'] },
  { sub: '설문 조사 중', who: ['sticker', 'flyer', 'sticker'] },
];

const FRIDAY: CarPlan[] = [
  {
    kind: 'std', title: '8호차', sub: '이어폰 안 가져온 칸', tokens: 2, sit: 5, hint: ['combo', '{hit} {hit} {hit} 이어서'],
    waves: [[['@shorts', 6.4], ['shove', 9.6]], [['@shorts', 'seat'], ['@nail', 'seat'], ['shove', 'seat']], [['poke', 'back'], ['shove', 'back']]],
  },
  {
    kind: 'std', title: '7호차', sub: '창문에 김 서린 칸', tokens: 2, sit: 4, hint: ['return', '{hit} 되받아치기'],
    waves: [[['@dumpling', 7.6], ['shove', 5.8]], [['@dumpling', 'seat'], ['@nail', 'seat'], ['shove', 'seat']], [['shove', 'back'], ['swing', 'back'], ['throw', 'back']]],
  },
  {
    kind: 'std', title: '6호차', sub: '손잡이 전부 운동 중', tokens: 2, sit: 3, hint: ['hang', '손잡이 밑에서 {hang}'], drink: true,
    waves: [[['@pullup', 5.4], ['@pullup', 7.6], ['@pullup', 9.8]], [['@pullup', 12], ['shove', 'seat'], ['shove', 'seat']], [['charge', 'back'], ['poke', 'back']]],
  },
  {
    kind: 'open', title: '5호차', sub: '내리기도 전에 타는 사람들', tokens: 2, sit: 2, trick: 'brake', vendor: true, hint: ['bowl', '{run} + {hit} 한꺼번에'],
    waves: [pack(8), pack(6, 'back')],
  },
  {
    kind: 'std', title: '4호차', sub: '빈자리 쟁탈전, 앞 칸 문은 걸렸다', tokens: 3, sit: 3, trick: 'river', drink: true, hold: 34, crush: 0.44,
    waves: [[['@claim', 7.4], ['shove', 10.4]], [['@claim', 'seat'], ['hug', 'seat']], [['shove', 'back'], ['poke', 'back']], [['@claim', 'back'], ['throw', 'seat']], [['swing', 'back'], ['shove', 'back']], [['shove', 'back'], ['throw', 'back']]],
  },
  {
    kind: 'std', title: '3호차', sub: '지금 생방송 중', tokens: 3, sit: 3, trick: 'dark',
    waves: [[['@stream', 6.8], ['shove', 9.0]], [['@stream', 13], ['@shorts', 'seat'], ['shove', 'seat']], [['shove', 'back'], ['@stream', 'back'], ['swing', 'back']]],
  },
  {
    kind: 'open', title: '2호차', sub: '산악회 단체석', tokens: 3, sit: 2, hint: ['padding', '롱패딩은 {run} + {hit}'], drink: true,
    waves: [[['@hiker', 6.4], ['@hiker', 7.6], ['@hiker', 8.8], ['@hiker', 10]], [['shove', 12.8, PADDED], ['@dumpling', 'seat']], [['charge', 'back', PADDED], ['@hiker', 'back']]],
  },
  { kind: 'cab', title: '1호차', waves: [], tokens: 2, sit: 0, boss: true },
];

const BOSS = {
  name: '부장님', hi: '어 김대리, 여기 있었네', say: ['월요일 보고 건 말이야', '주말에 뭐 하나', '등산 갈래?', '벌써 집에 가나'], call: '거기 좀 막아 봐', bye: '오늘은 여기까지 하지',
  helpers: ['네 부장님', '죄송해요 저도 시켜서요'],
  look: { skin: '#eec7a2', top: '#2b3550', bottom: '#20283c', hair: '#4a4644', hairStyle: 'short' as const, outfit: 'suit' as const, height: 1.24, width: 1.3, tie: '#c4373a', glasses: true, shoes: '#1d1b1a', mask: false, scarf: undefined, earphones: false },
};

export class TrainZone implements Zone {
  readonly id = 'train';
  private readonly world = new TrainWorld();
  private readonly light: ToyMood = { sky: '#eef2ff', ground: '#77727f', key: '#fff4e4', rim: '#e2eaff', amb: 0.4, keyK: 0.34, rimK: 0.34, dir: [0.12, 0.95, 0.28] };
  private readonly tint = new THREE.Color();
  private endless = false;
  private readonly plans = new Map<number, CarPlan>();
  /** The car the player is in, and what is going on there. */
  private at = 0;
  private phase: 'fight' | 'clear' | 'boss' | 'after' | 'seat' | 'end' = 'fight';
  private t = 0;
  private entered = 0;
  private boss: Npc | null = null;
  private calls = 0;
  private talkT = 0;
  private trickT = 0;
  private brakeT = 0;
  private readonly queue: (() => void)[] = [];
  private queueT = 0;
  /** The fight of each car that is there, and the crowd behind it. */
  private readonly brawls = new Map<number, Brawl>();
  private readonly crushes = new Map<number, Crush>();
  private crushed = false;
  private round = 0;
  /** Themes of the endless train still in the hat, and whether the one with the flutes has gone down. */
  private hat: Theme[] = [];
  private stars: TrainStar[] = [];
  private lastStar: TrainStar | undefined;
  private duelOver = false;
  private readonly vendor = new Vendor(this);
  /** Friday's cart, nothing taken yet: the door waits for it. */
  private selling = false;
  /** The three things on the board; how many have gone at this stop, and how often it was kicked over. */
  private readonly stand: (Perk | null)[] = [null, null, null];
  private sold = 0;
  private shakes = 0;
  /** What was taken on Friday: still there after a fall. */
  private bought: Perk[] = [];
  /** The player of this run and what they carry (the endless train). */
  private run!: Run;
  private hud: RunHud | null = null;
  private purse = 0;
  private counters = 0;
  private steamT = 0;
  private readonly drinks: { mesh: THREE.Mesh; car: number; x: number; z: number; got: boolean }[] = [];
  private readonly soup: { mesh: THREE.Mesh; car: number; x: number; z: number; r: number }[] = [];
  private clackS = 0;
  private lids = 0;
  private readonly soupMat = new THREE.MeshBasicMaterial({ color: '#b5481f', transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  build(game: GameApi): void {
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.world.group.visible = false;
  }

  async load(): Promise<void> {
    await this.world.load();
  }

  hide(game: GameApi): void {
    this.world.group.visible = false;
    this.drill?.stop();
    this.vendor.clear(game);
    this.clearProps();
    this.clearCrowds();
  }
  private clearCrowds(): void {
    for (const k of this.crushes.values()) k.dispose();
    this.crushes.clear();
  }

  // ---------------------------------------------------------------- a run

  /** The practice car, while that is what this train is. */
  private drill: Drill | null = null;
  private drilling = false;

  reset(game: GameApi, from: string | null = null): void {
    this.hush = false;
    this.endless = game.day === 'inf';
    this.world.clear();
    this.world.group.visible = true;
    this.plans.clear();
    for (const b of this.brawls.values()) b.dispose();
    this.brawls.clear();
    this.clearCrowds();
    this.crushed = false;
    this.queue.length = 0;
    this.clearProps();
    this.vendor.clear(game);
    this.selling = false;
    if (from === null || this.endless) this.bought = [];
    this.run = new Run(game);
    this.phase = 'fight';
    this.t = 0;
    this.boss = null;
    this.duelOver = false;
    this.hat = [];
    this.stars = [];
    this.lids = 0;
    this.world.river = 0;
    this.world.speed = 19;
    this.brakeT = 0;
    this.clackS = 0;
    this.drill?.stop();
    this.drilling = game.day === 'drill';
    if (this.drilling) {
      this.at = 0;
      game.setEnvironment({ fog: '#0d1018', fogNear: 40, fogFar: 120 });
      this.drill ??= new Drill(game, this, this.world);
      this.drill.start();
      return;
    }
    const start = from?.startsWith('car-') ? Number(from.slice(4)) : 0;
    this.at = start;
    game.setEnvironment({ fog: '#0d1018', fogNear: 40, fogFar: 120 });
    // where a crowd is to come from behind there has to be a behind
    if (start > 0 && this.plan(game, start).crush) this.addCar(game, start - 1);
    this.addCar(game, start);
    this.addCar(game, start + 1);
    this.people(game, start, true);
    this.openCar(game);
  }

  enter(): void {}

  begin(game: GameApi): void {
    if (this.drilling) return;
    this.run = new Run(game);
    for (const p of this.bought) if (p.id !== 'corn') this.run.take(game, p);
    this.dress(game);
    this.purse = 0;
    this.counters = 0;
    if (this.endless) {
      this.hud ??= new RunHud();
      this.hud.show(true);
      this.hud.things([], []);
    }
    this.arrive(game);
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    const c = this.car(this.at)!;
    return { room: c.room, x: c.x + 1.5, z: 0, yaw: Math.PI / 2 };
  }

  private car(i: number): Car | undefined {
    return this.world.cars.find((c) => c.index === i);
  }

  private last(): number {
    return this.endless ? Infinity : FRIDAY.length - 1;
  }

  private plan(game: GameApi, i: number): CarPlan {
    let p = this.plans.get(i);
    if (!p) {
      p = this.endless ? this.draw(game, i) : FRIDAY[i];
      this.plans.set(i, p);
    }
    return p;
  }

  /** A car of the endless train. */
  private draw(game: GameApi, i: number): CarPlan {
    const r = (): number => game.rng();
    const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    const chief = i % 4 === 3;
    const shop = i % 4 === 2;
    const known: FightStyle[] = ['shove', 'shove', 'throw'];
    if (i >= 1) known.push('poke');
    if (i >= 2) known.push('swing');
    if (i >= 3) known.push('hug');
    if (i >= 5) known.push('charge', 'poke');
    if (i >= 7) known.push('noise', 'charge');
    const tough = Math.min(0.5, Math.max(0, (i - 4) * 0.07));
    const one = (at: Spot): Foe => {
      const style = pick(known);
      return [style, at, r() < tough && style !== 'throw' && style !== 'noise' ? PADDED : undefined];
    };
    const plan: CarPlan = {
      vendor: shop,
      kind: shop ? 'open' : 'std', title: `${i + 1}번째 칸`, waves: [], tokens: rise(i).tokens, sit: Math.max(1, 4 - Math.floor(i / 4)), drink: r() < 0.4,
    };
    if (chief) {
      plan.boss = true;
      plan.kind = 'open';
      // all of them once before anybody comes again, and never the same one twice running
      if (this.stars.length === 0) {
        // whoever the player knows least comes first
        const lot = new Map(TRAIN_STARS.map((s) => [s, Math.min(3, game.known(s)) + r() * 0.9]));
        this.stars = [...TRAIN_STARS].sort((a, b) => lot.get(a)! - lot.get(b)!);
        if (this.stars[0] === (this.lastStar ?? 'danso')) this.stars.push(this.stars.shift()!);
      }
      const star = this.wish ?? this.stars.shift()!;
      this.lastStar = star;
      plan.star = star;
      plan.sub = STARS[star].over;
      plan.sit = star === 'bed' ? 1 : 4;
      return plan;
    }
    const roll = r();
    if (i > 2 && roll < 0.16) {
      plan.sub = '사람이 너무 많다';
      plan.kind = 'open';
      plan.tokens = Math.max(3, plan.tokens - 1);
      plan.waves = [packed(Math.min(16, 9 + Math.floor(i / 2)))];
      if (r() < 0.6) plan.trick = 'brake';
      return plan;
    }
    // ---- a car about somebody
    const lots = Math.min(3, 1 + Math.floor((i + 1) / 4));
    const size = Math.min(4, 2 + Math.floor(i / 5));
    if (this.hat.length === 0) this.hat = [...THEMES];
    const th = this.hat.splice(Math.floor(r() * this.hat.length), 1)[0];
    plan.sub = th.sub;
    if (th.kind) plan.kind = th.kind;
    plan.trick = th.trick;
    const troop = th.who.length > 4 || th.who.every((w) => w === th.who[0]);
    plan.waves.push(th.who.slice(0, troop ? 7 : 2 + Math.floor(i / 5)).map((w, q): Foe => [`@${w}`, th.who.length > 4 ? 5.6 + Math.floor(q / 3) * 0.8 : 6 + q * 1.5]));
    for (let k = 1; k < lots; k += 1) plan.waves.push(Array.from({ length: size }, (_, q) => one(k === 0 ? 6.5 + q * (6 / size) : r() < 0.55 || i === 0 ? 'seat' : 'back')));
    if (i > 3 && roll > 0.84) {
      plan.hold = 26;
      plan.sub = `${th.sub}, 앞 칸 문은 걸렸다`;
      plan.waves.push(...plan.waves.map((w) => w.map((f): Foe => [f[0], 'back', f[2]])));
    }
    if (i > 3 && (plan.hold ? r() < 0.6 : r() < 0.22)) {
      plan.crush = Math.min(0.62, 0.36 + 0.006 * i);
      if (!plan.hold) plan.sub = `${th.sub}, 뒤에서 밀린다`;
    }
    if (i > 1 && !plan.trick) {
      const t = r();
      plan.trick = t < 0.2 ? 'brake' : t < 0.36 ? 'dark' : t < 0.5 ? 'soup' : t < 0.64 ? 'river' : undefined;
    }
    return plan;
  }

  private addCar(game: GameApi, i: number): void {
    if (i > this.last() || this.car(i)) return;
    const p = this.plan(game, i);
    this.world.add(i, p.kind);
    if (p.drink) {
      const c = this.car(i)!;
      const mesh = makeProp('drink');
      mesh.scale.setScalar(2.2);
      const x = c.x + 13;
      mesh.position.set(x, 0.6, -0.7);
      game.scene.add(mesh);
      this.drinks.push({ mesh, car: i, x, z: -0.7, got: false });
    }
    if (p.trick === 'soup') {
      const c = this.car(i)!;
      for (let k = 0; k < 4; k += 1) {
        const r = 0.45 + game.rng() * 0.4;
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2), this.soupMat);
        const x = c.x + 4.5 + k * 2.6 + game.rng();
        const z = game.rng() * 1.4 - 0.7;
        mesh.scale.z = 0.7;
        mesh.position.set(x, 0.008, z);
        game.scene.add(mesh);
        this.soup.push({ mesh, car: i, x, z, r });
      }
    }
  }

  private clearProps(): void {
    for (const d of this.drinks) d.mesh.removeFromParent();
    this.drinks.length = 0;
    for (const s of this.soup) s.mesh.removeFromParent();
    this.soup.length = 0;
  }

  /** The people of car i: at once, or one at a time in the background. */
  private people(game: GameApi, i: number, now: boolean): void {
    if (i > this.last() || this.brawls.has(i)) return;
    const c = this.car(i);
    if (!c) return;
    const p = this.plan(game, i);
    const jobs: (() => void)[] = [];
    // ordinary passengers, asleep or on their phones
    const seats = c.room.seats.filter((s) => s.pos.x > c.x + 2.2);
    const seat = (): Seat | null => (seats.length > 0 ? seats.splice(Math.floor(game.rng() * seats.length), 1)[0] : null);
    const waves = p.waves.map((w, k) => w.map((f): Cast => this.cast(game, c, f, i, k, seat)));
    const brawl = new Brawl(game, this, waves, this.common(i), p.hold ? 2 : 1);
    // as long as others keep coming nobody is the last one
    brawl.last = !p.hold;
    this.brawls.set(i, brawl);
    jobs.push(...brawl.jobs(() => !!this.car(i)));
    if (p.crush) {
      const k = new Crush(game, this, c, () => this.car(i - 1), p.crush * (game.late ? 1.18 : 1), this.endless ? 1 + i * 0.016 : 1);
      this.crushes.set(i, k);
      jobs.push(...k.jobs());
    }
    for (let k = 0; k < p.sit; k += 1) {
      const s = seat();
      if (!s) break;
      jobs.push(() => {
        if (!this.car(i)) return;
        const n = game.spawnNpc('none', game.randomLook('seat'), s.pos.x, s.pos.z, s.yaw, c.room, this);
        game.seatNpc(n, s);
        if (game.rng() < 0.5) n.person.gaze.set(0, -0.9);
      });
    }
    if (p.vendor) {
      jobs.push(() => {
        if (this.car(i)) this.vendor.place(game, c, this.shelf(game), !this.endless);
      });
      // what may come up on the cart is made before it does
      if (!this.goodsMade) for (const w of PERKS) jobs.push(() => void makeProp(w.prop));
      this.goodsMade = true;
    }
    if (p.boss && !p.star) jobs.push(() => {
      if (this.car(i)) this.spawnBoss(game, c);
    });
    if (now) for (const j of jobs) j();
    else this.queue.push(...jobs);
  }

  private goodsMade = false;
  /** What everybody in car i has in common: how strong they are, and how it shows. */
  private common(i: number): FoeOpts {
    if (!this.endless) return { dmgK: 1.3 + i * 0.07, speedK: 1.04 + i * 0.025 };
    const r = rise(i);
    return { hpK: r.hp, dmgK: r.dmg, speedK: r.speed, lv: i + 1, ...(r.band ? { look: { headband: r.band } } : null) };
  }

  private cast(game: GameApi, c: Car, f: Foe, i: number, wave: number, seat: () => Seat | null): Cast {
    const [what, at, o = {}] = f;
    const who = what.startsWith('@') ? (what.slice(1) as VillainId) : undefined;
    const style = who ? undefined : (what as FightStyle);
    const opts: FoeOpts = { prop: SNACKS[Math.floor(game.rng() * SNACKS.length)], ...o };
    // the ones on the straps hang on either side in turn
    const z = (): number => (who === 'pullup' ? (Math.floor((typeof at === 'number' ? at : 0) / 2.1) % 2 ? 0.74 : -0.74) : game.rng() * 1.2 - 0.6);
    if (at === 'seat') {
      const s = seat();
      if (s) return { style, who, room: c.room, x: s.pos.x, z: s.pos.z, seat: s, opts };
    }
    const back = this.car(i - 1);
    if (typeof at !== 'number' && back) return { style, who, room: back.room, x: back.x + TRAIN.L - 0.7 - wave * 0.1, z: z() * 0.6, come: true, opts };
    // nowhere to come from: from the far end
    const x = typeof at === 'number' ? at : 13.8;
    return { style, who, room: c.room, x: c.x + x, z: z(), come: typeof at !== 'number', opts };
  }

  private helper(game: GameApi, c: Car, style: FightStyle, x: number, z: number, opts: FoeOpts): Npc {
    return spawnFoe(game, this, style, c.room, c.x + x, z, { sight: 20, awake: true, ...opts });
  }

  private spawnBoss(game: GameApi, c: Car): void {
    const n = spawnFoe(game, this, 'boss', c.room, c.x + 11.4, 0, { hp: 78, prop: 'folder', sight: 0, lines: [], look: BOSS.look, dmgK: 1.35 });
    equip(n);
    // between the two times he calls for help
    duel(game, n, 'chief', chiefDuel(game, { marks: [0.52, 0.2] }));
    this.boss = n;
  }

  // ---------------------------------------------------------------- car by car

  /** Everything the car the player has just come into asks for. */
  private openCar(game: GameApi): void {
    const p = this.plan(game, this.at);
    this.t = 0;
    this.trickT = 0;
    this.phase = p.boss ? 'boss' : 'fight';
    this.calls = 0;
    this.talkT = 3;
    game.fight.tokens = p.tokens;
    game.fight.speedK = this.run.lazy;
    game.fight.windK = (this.endless ? rise(this.at).wind : 1) / this.run.lazy;
    // the further in front, the less time there is for the one press that counts
    if (this.endless) game.cine.edge = Math.min(1, this.at / 24);
    this.world.screen(this.endless ? `${this.at + 1}번째 칸` : p.boss ? '이번 역은 종점입니다' : `${p.title}  ·  다음 역은 아직 멀었습니다`);
  }

  private arrive(game: GameApi): void {
    const p = this.plan(game, this.at);
    // so many of them that it has to be seen from above (the endless train is full of such cars: only now and then)
    const ahead = this.car(this.at);
    const sea = !p.boss && (p.waves[0]?.length ?? 0) >= 7 && !!ahead && (this.endless ? game.mayShow() : game.mayCut(-1));
    if (sea) game.later(60, () => {
      const deep = Math.max(...p.waves[0].map(([, at]) => (typeof at === 'number' ? at : 0))) + 3.4;
      if (game.mayCut(-1)) over(game, ahead.room, new THREE.Vector3(ahead.x + Math.min(TRAIN.L - 1, deep), 1.5, 0));
    });
    if (this.endless && sea) game.later(1950, () => this.meet(game, p));
    else if (this.endless) this.meet(game, p);
    else game.banner(p.title, p.sub ?? '');
    if (p.hint) game.later(1700, () => game.hint(p.hint![0], p.hint![1], { dur: 5 }));
    this.brawls.get(this.at)?.start();
    if (this.run.reloads > 0 && this.entered > 0) game.reload(this.run.reloads);
    if (this.run.whistle > 0 && !p.boss) this.blow(game);
    this.entered += 1;
    const here = this.car(this.at);
    if (p.star && here) {
      this.duelOver = false;
      const i = this.at;
      game.later(1900, () => {
        this.lock(game, here);
        startStar(game, this, p.star!, here.room, {
          x: here.x + 11, z: 0, ...starRise(i),
          onDown: () => {
            this.duelOver = true;
          },
        });
      });
    } else if (this.boss && p.boss) {
      const b = this.boss;
      b.yaw = -Math.PI / 2;
      game.later(900, () => {
        if (this.boss !== b || !b.f) return;
        if (here) this.lock(game, here);
        chiefIn(game, b, {
          hi: BOSS.hi,
          after: () => {
            if (!b.f) return;
            game.fight.wake(b);
            b.f.cool = 0.9;
          },
        });
      });
    }
    // the next car fills up meanwhile
    this.addCar(game, this.at + 1);
    this.people(game, this.at + 1, false);
  }

  /** Whoever still stands in the door behind is in now: it is shut. */
  private lock(game: GameApi, c: Car): void {
    const { body } = game;
    if (body.room !== c.room || body.pos.x < c.x + IN) game.placePlayer(c.room, c.x + IN, THREE.MathUtils.clamp(body.pos.y, -0.4, 0.4), game.camYaw);
    this.world.seal(c, true);
  }

  onRoom(game: GameApi, _from: Room, to: Room): void {
    if (this.drilling) return;
    const m = /^train-(\d+)$/.exec(to.id);
    if (!m) return;
    const i = Number(m[1]);
    if (i <= this.at) return;
    if (this.endless && this.plans.get(this.at)?.vendor) this.run.stops += 1;
    this.at = i;
    const old = this.car(i - 1);
    if (old) old.want = 0;
    this.crushes.get(i - 1)?.rest();
    this.vendor.shut();
    game.audio.doorSlam();
    this.openCar(game);
    this.arrive(game);
    if (!this.endless && i % 2 === 0) game.checkpoint(`car-${i}`);
    // what lies two cars behind is gone for good
    for (const c of [...this.world.cars]) {
      if (c.index >= i - 1) continue;
      if (this.vendor.at === c.index) this.vendor.clear(game);
      for (const n of [...game.npcs]) if (n.room === c.room || n.room === c.gate) game.removeNpc(n);
      this.brawls.get(c.index)?.dispose();
      this.brawls.delete(c.index);
      this.crushes.get(c.index)?.dispose();
      this.crushes.delete(c.index);
      this.world.drop(c);
    }
  }

  private cleared(game: GameApi): void {
    this.phase = 'clear';
    this.crushes.get(this.at)?.rest();
    game.stat('cars');
    const c = this.car(this.at);
    if (this.endless && c) game.tip(400 + this.at * 5, new THREE.Vector3(c.x + TRAIN.L - 0.6, 1.5, 0));
    if (this.vendor.at === this.at) {
      this.selling = !this.endless;
      this.vendor.pitch(game, this.run.stops > 0 && game.rng() < 0.6);
      if (this.selling) return;
    }
    if (c) this.openWay(game, c);
  }

  // ---------------------------------------------------------------- stronger and stronger

  /** The two numbers meet: the player's and that of the car they are in now. */
  private meet(game: GameApi, p: CarPlan): void {
    const first = p.waves[0]?.find(([who]) => who.startsWith('@'))?.[0];
    const face = p.star ? `v:${p.star}` : first ? `v:${first.slice(1)}` : 'shover';
    this.hud?.versus({ title: p.title, sub: p.sub ?? '', mine: this.run.might, theirs: rise(this.at, p.boss).might, face });
    game.audio.synth('versus', (s) => {
      s.noise(0.2, 700, 0.8, 0.3, 'bandpass', 0, 2600);
      s.knock([180, 420, 900], 0.5, 0.12, 0.24);
      s.tone(74, 0.4, 'sine', 0.4, 46, 0.24);
      s.knock([620, 1240], 0.22, 0.09, 0.62);
    });
  }

  /** Everybody holds their ears for a moment. */
  private blow(game: GameApi): void {
    game.later(900, () => {
      game.audio.synth('whistle', (s) => {
        for (let i = 0; i < 11; i += 1) s.tone(2300 + (i % 2) * 260, 0.05, 'square', 0.05, 2380, i * 0.045);
        s.noise(0.5, 3000, 2, 0.1);
      });
      game.fx.pop('삑', game.headPos(null), 'strike', 1.1);
      for (const n of game.npcs) if (n.f?.awake && n.f.state !== 'ko' && n.room === game.player.room) game.fight.stun(n, 0.9 + this.run.whistle * 0.5);
    });
  }

  /** The number has gone up: it is said, and heard. */
  private grown(game: GameApi, before: number, fresh?: string): void {
    const by = this.run.might - before;
    this.hud?.grew(by);
    this.hud?.things([...this.run.had].map(([p, n]) => ({ icon: PERKS.indexOf(p), n, of: p.most, id: p.id })).filter((h) => h.id !== 'corn'), this.run.trophies.map((s) => `v:${s}`), fresh);
    if (by > 0) game.audio.synth('might', (s) => [0, 4, 7, 12].forEach((k, i) => s.tone(440 * 2 ** (k / 12), 0.16, 'triangle', 0.11, undefined, i * 0.06)));
  }
  /** What of it can be seen on one's own hands and feet. */
  private dress(game: GameApi): void {
    const has = (id: string): boolean => [...this.run.had.keys()].some((p) => p.id === id);
    game.wear({ gloves: has('gloves'), iron: has('iron'), red: has('under') });
  }

  /** The three places on the cart: on the endless train they cost something, and never stay empty. */
  private shelf(game: GameApi): Shelf {
    const { stand } = this;
    const other = (k: number): void => {
      stand[k] = this.run.draw(game, stand, !this.endless);
    };
    const all = (): void => {
      for (let k = 0; k < 3; k += 1) other(k);
      if (!this.endless) return;
      // one of them at least is not too dear
      const cheap = PERKS.filter((p) => !stand.includes(p) && p.most > 0 && this.run.level(p) < p.most).sort((a, b) => this.run.price(a) - this.run.price(b));
      if (stand.every((p) => p && this.run.price(p) > game.purse.left()) && cheap.length > 0) stand[Math.floor(game.rng() * 3)] = cheap[Math.floor(game.rng() * Math.min(3, cheap.length))];
    };
    stand.fill(null);
    this.sold = 0;
    this.shakes = 0;
    return {
      at: (k) => {
        if (stand.every((p) => p === null) && this.sold === 0) all();
        const p = stand[k];
        if (!p) return null;
        if (!this.endless) return { name: p.name, does: p.text, prop: p.prop, price: '' };
        const price = this.run.price(p);
        const more = this.run.more(p);
        return { name: p.name, does: p.text, prop: p.prop, price: won(price), poor: game.purse.left() < price, had: this.run.level(p), of: p.most, more: more > 0 ? `전투력 +${thousands(more)}` : '' };
      },
      take: (k) => {
        const p = stand[k];
        if (!p || (this.endless && !game.purse.pay(this.run.price(p)))) return false;
        const before = this.run.might;
        this.run.take(game, p);
        this.sold += 1;
        this.dress(game);
        if (this.endless) {
          this.grown(game, before, p.id);
          other(k);
          return true;
        }
        this.bought.push(p);
        this.selling = false;
        const c = this.car(this.at);
        if (c) this.openWay(game, c);
        return true;
      },
      shake: () => {
        if (!this.endless || this.shakes >= 2) return false;
        this.shakes += 1;
        all();
        return true;
      },
    };
  }
  /** Something on the cart that can be paid: where it stands. */
  private wanted(game: GameApi): THREE.Vector3 | null {
    if (this.phase !== 'clear' || this.vendor.at !== this.at) return null;
    for (let k = 0; k < 3; k += 1) {
      const p = this.stand[k];
      if (!p || (this.endless && game.purse.left() < this.run.price(p))) continue;
      const at = this.vendor.spot(k);
      if (at) return at;
    }
    return null;
  }

  /** Somebody is down: something falls out of their pockets, and a boss leaves more than money. */
  down(game: GameApi, n: Npc): void {
    if (!this.endless || !n.f) return;
    const at = new THREE.Vector3(n.pos.x, 1.1, n.pos.y);
    const p = this.plan(game, this.at);
    if (!n.f.guard || !p.star) {
      game.tip(140 + n.f.lv * 4, at);
      return;
    }
    game.tip(2000 + this.at * 60, at);
    const before = this.run.might;
    this.run.won(game, p.star);
    game.later(1700, () => this.grown(game, before));
  }

  /** Every frame of the run: what the numbers at the edge of the picture say. */
  private count(game: GameApi, dt: number): void {
    const left = game.purse.left();
    if (left !== this.purse) {
      this.hud?.paid(left - this.purse);
      this.purse = left;
    }
    const { counters } = game.stats;
    if (counters > this.counters) game.tip(60 * (counters - this.counters), game.headPos(null));
    this.counters = counters;
    // the further in front, the hotter their heads
    if (this.at < 12) return;
    this.steamT -= dt;
    if (this.steamT > 0) return;
    this.steamT = 0.09;
    for (const n of game.npcs) {
      if (!n.f?.awake || n.f.state === 'ko' || n.f.lv === 0 || game.rng() > 0.35 || n.pos.distanceTo(game.player.pos) > 9) continue;
      const h = n.person.head.getWorldPosition(new THREE.Vector3());
      game.fight.motes.puff(h.x + (game.rng() - 0.5) * 0.16, h.y + 0.26, h.z + (game.rng() - 0.5) * 0.16, { vx: (game.rng() - 0.5) * 0.2, vy: 0.7 + game.rng() * 0.4, vz: 0, life: 0.6, size: 0.09, color: this.at >= 20 ? '#ff9a6a' : '#ffffff' });
    }
  }

  private openWay(game: GameApi, c: Car): void {
    c.want = 1;
    c.lightWant = 1;
    game.audio.doorChime();
    game.later(420, () => game.audio.doorSlide());
  }

  pick(_game: GameApi, ray: THREE.Ray): THREE.Vector3 | null {
    return this.phase === 'clear' ? this.vendor.pick(ray) : null;
  }

  button(game: GameApi): Button | null {
    return this.phase === 'clear' ? this.vendor.button(game) : null;
  }

  press(game: GameApi): void {
    this.vendor.press(game);
  }

  /** For tests: only the passengers, doors shut, nothing goes on by itself. */
  quiet(): void {
    this.hush = true;
    for (const c of this.world.cars) c.want = 0;
  }
  private hush = false;

  update(game: GameApi, dt: number): void {
    if (this.hush) return;
    if (this.drilling) {
      this.drill!.update(dt);
      this.wheels(game, dt);
      return;
    }
    this.t += dt;
    const c = this.car(this.at);
    if (!c) return;
    // ---- people for the next car, one now and then
    this.queueT -= dt;
    if (this.queue.length > 0 && this.queueT <= 0) {
      this.queueT = 0.09;
      this.queue.shift()?.();
    }
    const p = this.plan(game, this.at);
    const brawl = this.brawls.get(this.at);
    brawl?.update(dt);
    const crush = this.crushes.get(this.at);
    if (crush) {
      const { body } = game;
      const far = body.pos.x - c.x;
      if (!crush.begun && this.phase === 'fight' && !game.cine.on && body.room === c.room && ((this.t > 4.5 && far > 3.4) || (this.t > 9 && far > 1.6)) && (game.mayCut(-1) || this.t > 11)) {
        crush.start(!this.crushed && game.mayCut(-1) ? 'long' : this.crushed && game.mayShow() ? 'short' : null);
        this.crushed = true;
      }
      crush.update(dt);
    }
    // whoever comes from behind needs that door open
    const back = this.car(this.at - 1);
    if (back) back.want = crush?.on || (game.body.room === back.room || game.body.room === back.gate) || game.npcs.some((n) => n.f && n.f.state !== 'ko' && (n.room === back.room || n.room === back.gate) && n.f.awake) ? 1 : 0;
    if (this.phase === 'fight') {
      if (p.hold) {
        const left = p.hold - this.t;
        if (left <= 0) {
          game.banner('문 열렸다', '');
          this.cleared(game);
        } else if (brawl?.done && left > 3) {
          // round again, from behind
          this.round += 1;
          brawl.dispose();
          const again = p.waves.flat().slice(this.round % 3, (this.round % 3) + 3).map(([style]): Cast => this.cast(game, c, [style, 'back'], this.at, 0, () => null));
          const next = new Brawl(game, this, [again], this.endless ? this.common(this.at) : {});
          next.last = false;
          this.brawls.set(this.at, next);
          for (const j of next.jobs()) j();
          next.start();
        }
      } else if (this.t > 0.8 && (!brawl || brawl.done)) this.cleared(game);
    } else if (this.phase === 'boss' && p.star) {
      this.shutIn(game, c);
      if (this.duelOver) this.cleared(game);
    } else if (this.phase === 'boss') this.bossTurn(game, dt, c);
    else if (this.phase === 'after') this.afterBoss(game, dt, c);
    else if (this.phase === 'end') {
      this.lids = Math.min(1, this.lids + dt * 0.75);
      game.doze(this.lids);
    }
    if (this.endless) this.count(game, dt);
    this.tricks(game, dt, c, p);
    this.vendor.update(game, dt, this.phase === 'fight' || this.phase === 'boss');
    this.pickUps(game, dt);
    this.wheels(game, dt);
  }

  private wheels(game: GameApi, dt: number): void {
    this.clackS += this.world.speed * dt;
    if (this.clackS > 25) {
      this.clackS -= 25;
      game.audio.railClack(0.55);
      game.feel.addTrauma(0.02);
    }
  }

  // ---------------------------------------------------------------- the boss

  /** The door in the player's back, as soon as they are well inside: this is going to be settled in here. */
  private shutIn(game: GameApi, c: Car): void {
    const { body } = game;
    if (body.room !== c.room || body.pos.x < c.x + IN || !this.world.seal(c)) return;
    game.audio.synth('lockIn', (s) => {
      s.noise(0.32, 900, 0.8, 0.2, 'bandpass', 0, 420);
      s.knock([92, 210, 470], 0.3, 0.3, 0.24);
      s.knock([1250, 2100], 0.05, 0.12, 0.34);
    });
  }

  private bossTurn(game: GameApi, dt: number, c: Car): void {
    this.shutIn(game, c);
    const b = this.boss;
    if (!b?.f) return;
    const f = b.f;
    const w = BOSS;
    const { name } = STARS.chief;
    if (f.awake) game.boss(name, Math.max(0, f.hp) / f.max);
    if (f.state === 'ko') {
      game.boss(name, null);
      game.slowmo(1.1);
      game.audio.strike();
      // whoever was helping has had enough
      for (const n of game.npcs) {
        if (n.f && n !== b && n.f.state !== 'ko') {
          n.f.awake = false;
          n.f.sight = 0;
          game.fight.set(n, 'idle');
          n.person.worry = 1;
        }
      }
      this.phase = 'after';
      this.t = 0;
      return;
    }
    if (f.awake) {
      this.talkT -= dt;
      if (this.talkT <= 0 && b.standing) {
        this.talkT = 5.5 + game.rng() * 3;
        game.say(b, w.say[Math.floor(game.rng() * w.say.length)], 2, 'loud');
      }
      const left = f.hp / f.max;
      if ((this.calls === 0 && left < 0.68) || (this.calls === 1 && left < 0.36)) {
        this.calls += 1;
        game.say(b, w.call, 1.8, 'loud');
        this.talkT = 4;
        for (let k = 0; k < 2; k += 1) {
          game.later(500 + k * 600, () => {
            if (this.phase !== 'boss') return;
            const n = this.helper(game, c, this.calls === 1 ? 'shove' : k ? 'hug' : 'throw', 0.8 + k * 0.5, k ? 0.3 : -0.3, { prop: 'folder', lines: w.helpers });
            game.say(n, w.helpers[k % 2], 1.5);
          });
        }
      }
      if (f.hp < f.max * 0.5) {
        f.speedK = 1.18;
        f.windK = 0.88;
      }
    }
  }

  /** He sits down and is asleep before the next stop; so is the player. */
  private afterBoss(game: GameApi, _dt: number, c: Car): void {
    const b = this.boss;
    const w = BOSS;
    if (b && this.t > 3.1 && !b.data.sat) {
      b.data.sat = 1;
      const s = c.room.seats.find((q) => q.occupant === null && q.pos.x > c.x + 5.4 && q.pos.z > 0) ?? c.room.seats.find((q) => q.occupant === null)!;
      b.person.pose.rotation.set(0, 0, 0);
      b.person.armsUp = 0;
      b.person.splay = 0;
      b.f = null;
      game.seatNpc(b, s);
      b.person.lidOpen = 0.25;
      b.person.headDown = 0.5;
      game.say(b, w.bye, 2.4);
      game.later(2600, () => game.say(b, 'zz', 5, 'think'));
      game.stat('cars');
      this.phase = 'seat';
      // tired enough not to wait for him: they sit already
      game.nowSit();
    }
  }

  onSit(game: GameApi, _seat: Seat): boolean {
    if (this.endless || this.phase !== 'seat') return true;
    this.phase = 'end';
    this.t = 0;
    game.pinSeat(true);
    game.later(1700, () => game.message('안내 방송', '종점입니다. 다 내리세요.'));
    game.later(3600, () => game.finish('won', '종점', ['집은 아까 지나갔다', '첫차까지 5시간 12분']));
    return true;
  }

  // ---------------------------------------------------------------- what the cars do

  private tricks(game: GameApi, dt: number, c: Car, p: CarPlan): void {
    this.trickT += dt;
    this.world.river += ((p.trick === 'river' ? 1 : 0) - this.world.river) * (1 - Math.exp(-dt * 0.9));
    // ---- lamps
    if (p.trick === 'dark' && this.phase === 'fight') {
      const q = this.trickT % 15;
      c.lightWant = this.trickT < 2.2 ? 1 : q > 2.2 && q < 3 ? (Math.sin(q * 60) > 0 ? 1 : 0) : q >= 3 && q < 11.5 ? 0 : 1;
      if (this.trickT > 2.2 && this.trickT - dt <= 2.2) game.audio.clack();
    } else c.lightWant = 1;
    // ---- the driver stands on the brake
    const on = p.trick === 'brake' && (this.phase === 'fight' || this.brakeT > 0);
    let accel = 0;
    if (on) {
      const q = (this.trickT - 4) % 13;
      if (this.brakeT <= 0 && this.trickT > 4 && q < dt * 1.5) {
        this.brakeT = 3.1;
        game.message('안내 방송', '급정거합니다. 손잡이를 잡아 주세요');
      }
    }
    if (this.brakeT > 0) {
      const before = this.brakeT;
      this.brakeT -= dt;
      if (before > 1.35 && this.brakeT <= 1.35) {
        game.audio.brake();
        game.feel.addTrauma(0.55);
        for (const n of game.npcs) {
          if (n.room !== c.room || !n.standing || !n.f) continue;
          // nobody was holding on
          n.f.push.set(6.5, 0);
          if (n.f.state !== 'ko') game.fight.set(n, 'stagger');
          n.f.t = -0.6;
          n.person.flinch = 1;
        }
      }
      if (this.brakeT < 1.35 && this.brakeT > 0.35 && !this.run.grippy) accel = -7;
      this.world.speed += ((this.brakeT < 1.35 ? 4 : 19) - this.world.speed) * (1 - Math.exp(-dt * 3));
    } else this.world.speed += (19 - this.world.speed) * (1 - Math.exp(-dt * 0.6));
    c.room.accel = accel;
    game.audio.setTrain(this.world.speed * 0.8, true);
  }

  private pickUps(game: GameApi, dt: number): void {
    for (const d of this.drinks) {
      if (d.got) continue;
      d.mesh.rotation.y += dt * 2.2;
      d.mesh.position.y = 0.62 + Math.sin(game.time * 3 + d.x) * 0.05;
      if (game.health < 99.5 && Math.hypot(game.player.pos.x - d.x, game.player.pos.y - d.z) < 0.75) {
        d.got = true;
        d.mesh.visible = false;
        game.heal(30);
        game.audio.coin(3);
        game.fx.pop('체력 +30', d.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 'good', 1);
      }
    }
  }

  gripAt(_room: Room, x: number, z: number): number {
    if (this.run?.grippy) return 1;
    for (const s of this.soup) if (Math.hypot(x - s.x, (z - s.z) / 0.7) < s.r) return 0.12;
    return 1;
  }

  animate(game: GameApi, dt: number): void {
    this.world.hold = game.cine.on;
    this.world.update(dt, game.time);
    if (this.hud) {
      this.hud.show(this.endless && game.phase === 'play');
      this.hud.update(dt, this.run.might, rise(this.at, this.plans.get(this.at)?.boss).might, game.purse.left(), game.lid);
    }
    const base = this.world.baked;
    if (!base) return;
    for (const n of game.npcs) {
      const c = this.world.cars.find((q) => n.pos.x >= q.x - 0.5 && n.pos.x < q.x + TRAIN.PITCH - 0.5);
      if (!c) continue;
      base.probe(`car-${c.kind}`, n.pos.x - c.x, n.pos.y + { std: 0, open: 30, cab: 60 }[c.kind], this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.42 * (0.12 + 0.88 * c.light));
    }
    const lit = this.car(this.at)?.light ?? 1;
    this.light.amb = 0.13 + 0.3 * lit;
    this.light.keyK = 0.06 + 0.32 * lit;
    this.light.rimK = 0.5 - 0.14 * lit;
    this.light.rim = lit < 0.4 ? '#ff9a7a' : '#e2eaff';
  }

  mood(): ToyMood {
    return this.light;
  }

  sound(): { scene: 'car'; music: 'subway' } {
    return { scene: 'car', music: 'subway' };
  }

  snowy(): boolean {
    return false;
  }

  private free(): Seat | undefined {
    const c = this.car(this.at);
    return c?.room.seats.find((q) => q.occupant === null && q.pos.x > c.x + 5);
  }

  guide(game: GameApi, way: Way): number {
    if (this.drilling) return 0;
    const c = this.car(this.at);
    if (!c) return 0;
    // to the cart first, once: nobody who can pay for something should run past it
    const cart = this.selling || (this.endless && this.sold === 0 && this.wanted(game)) ? this.vendor.at3 : null;
    if (cart) {
      way.at.set(cart.x, 1.55, cart.z);
      way.look = cart.y + 0.1;
      way.near = 1.5;
      way.id = 7;
      way.keep = 0;
      return 1;
    }
    if (this.phase === 'clear' && !this.selling) {
      way.at.set(c.x + TRAIN.L - 0.1, 1.75, 0);
      return 5;
    }
    const s = this.phase === 'seat' ? this.free() : undefined;
    if (!s) return 0;
    way.at.set(s.pos.x, 1.5, s.pos.z);
    way.near = 0.5;
    return 4;
  }

  objective(game: GameApi): string {
    if (this.drilling) return this.drill!.objective();
    if (this.phase === 'clear') return this.selling ? '하나 고르기' : this.endless && this.sold === 0 && this.wanted(game) ? '만물상' : '다음 칸으로';
    if (this.phase === 'seat') return '빈자리에 앉기';
    if (this.phase === 'after' || this.phase === 'end') return this.endless ? '' : '집에 가는 중';
    const p = this.plan(game, this.at);
    if (p.hold && this.phase === 'fight') return `문 열릴 때까지 ${Math.max(0, Math.ceil(p.hold - this.t))}초`;
    if (this.phase === 'boss' && !this.endless) return `${BOSS.name}한테서 퇴근하기`;
    const n = (this.brawls.get(this.at)?.remaining ?? 0) + (this.phase === 'boss' ? 1 : 0);
    return n > 0 ? `길 막는 사람 ${n}` : '';
  }

  lost(game: GameApi): [string, string[]] | null {
    if (this.endless) return [`${game.stats.cars}칸 지나옴`, [`${this.at + 1}번째 칸에서 쓰러짐`, `전투력 ${thousands(this.run.start)} → ${thousands(this.run.might)}`]];
    return ['쓰러졌다', [`${this.plan(game, this.at).title}에서 멈춤`]];
  }

  private wish: TrainStar | null = null;
  /** For tests: on to car i at once, with everything one has; `wish` = who is there if somebody is. */
  leap(game: GameApi, i: number, wish: TrainStar | null = null): void {
    this.wish = wish;
    const { run } = this;
    for (const n of [...game.npcs]) game.removeNpc(n);
    this.reset(game, `car-${i}`);
    this.run = run;
    this.dress(game);
    const s = this.testStart();
    game.placePlayer(s.room, s.x, s.z, s.yaw);
    this.arrive(game);
  }
  perk(game: GameApi, id: string, n: number): void {
    const before = this.run.might;
    const p = PERKS.find((q) => q.id === id)!;
    for (let k = 0; k < n; k += 1) this.run.take(game, p);
    this.dress(game);
    this.grown(game, before, id);
  }

  /** For tests. */
  debug(game?: GameApi): Record<string, unknown> {
    const s = this.free();
    const buy = this.selling ? this.vendor.at3 : game && this.endless && this.sold < 6 ? this.wanted(game) : null;
    return { at: this.at, sub: this.plans.get(this.at)?.sub, phase: this.phase, t: +this.t.toFixed(1), crush: this.crushes.get(this.at)?.debug() ?? null, left: this.brawls.get(this.at)?.remaining, goal: this.phase === 'seat' && s ? [s.aisle.x, s.aisle.y, 1] : null, press: buy ? [buy.x, buy.y + 0.1, buy.z] : null, might: this.run.might, theirs: rise(this.at, this.plans.get(this.at)?.boss).might, money: game?.purse.left(), had: [...this.run.had].map(([p, k]) => p.id + k).join(' '), queue: this.queue.length, cars: this.world.cars.map((c) => `${c.index}${c.kind}:${c.open.toFixed(1)}`), boss: this.boss?.f ? { hp: this.boss.f.hp, st: this.boss.f.state, move: this.boss.f.move } : null };
  }
}
