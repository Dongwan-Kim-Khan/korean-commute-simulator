import * as THREE from 'three';
import type { ToyMood } from '../entities/Toy';
import { Brawl, type Cast } from '../game/Brawl';
import type { Ask } from '../game/Fight';
import { team } from '../game/cast/alley';
import { called } from '../game/cast/singer';
import { WORLD, type Drive, type GameApi, type ShadowPut, type Way, type Zone } from '../game/zone';
import { AlleyWorld, MIRRORED } from '../world/AlleyWorld';
import type { Room } from '../world/Rooms';
import { Boss } from './alley/Boss';
import { Chain } from './alley/Chain';
import { Claw } from './alley/Claw';
import { Dancer } from './alley/Dancer';
import { Loose } from './alley/Loose';
import { Lorry } from './alley/Lorry';
import { Queue, Z0 } from './alley/Queue';
import { Scooters } from './alley/Scooters';
import { Taxi } from './alley/Taxi';

/**
 * Wednesday: out of the work dinner and home, through an alley where everybody wants a second round.
 *
 *   gogi   in front of the barbecue place: two at once, a chain of arms, two more from behind
 *   tents  tables, kegs, touts, scooters crossing
 *   roofs  over the heads of the queue
 *   neon   claw machines, everybody one meets on such a street, the lights go out
 *   boss   somebody who does not let go of the microphone
 *   taxi   the main road
 *
 * Nothing but arms, a crowd and a boss shuts the way: whoever is brave enough runs past the rest.
 */
type Stage = 'gogi' | 'tents' | 'roofs' | 'neon' | 'boss' | 'taxi' | 'end';
const ORDER: Stage[] = ['gogi', 'tents', 'roofs', 'neon', 'boss', 'taxi', 'end'];
/** The way over the queue: x, z and height of each step. */
const CLIMB: [number, number, number][] = [[74.52, 7.88, 0.6], [74.52, 8.68, 1.2], [74.51, 10.2, 1.96], [74.9, 12.6, 2.35]];
const TITLE: Record<Stage, [string, string]> = {
  gogi: ['고깃집 앞', '집은 골목 반대쪽 끝'],
  tents: ['포장마차 골목', ''],
  roofs: ['줄 서는 집', '줄이 골목을 막았다'],
  neon: ['뽑기방 골목', ''],
  boss: ['별밤 노래방', '여기만 지나면 큰길'],
  taxi: ['큰길', '빈차를 잡자'],
  end: ['', ''],
};
const START: Record<Stage, { room: 'alley-1' | 'alley-2' | 'alley-3' | 'alley-4' | 'alley-5' | 'alley-6'; x: number; z: number; yaw: number }> = {
  gogi: { room: 'alley-1', x: 1.6, z: 0.2, yaw: Math.PI / 2 },
  tents: { room: 'alley-2', x: 37.5, z: 0, yaw: Math.PI / 2 },
  roofs: { room: 'alley-3', x: 78, z: 3.2, yaw: 0 },
  neon: { room: 'alley-4', x: 83, z: 46, yaw: Math.PI / 2 },
  boss: { room: 'alley-5', x: 127.6, z: 45.6, yaw: Math.PI / 2 },
  taxi: { room: 'alley-6', x: 151, z: 52.5, yaw: Math.PI / 2 },
  end: { room: 'alley-6', x: 151, z: 52.5, yaw: Math.PI / 2 },
};

export class AlleyZone implements Zone {
  readonly id = 'alley';
  readonly world = new AlleyWorld();
  private readonly light: ToyMood = { sky: '#8e9ad8', ground: '#5b4a66', key: '#ffc08a', rim: '#9fd4ff', amb: 0.36, keyK: 0.42, rimK: 0.8, dir: [-0.35, 0.8, -0.45] };
  private readonly tint = new THREE.Color();
  private stage: Stage = 'gogi';
  private t = 0;
  private readonly brawls = new Map<Stage, Brawl>();
  private readonly queue: (() => void)[] = [];
  private queueT = 0;
  private boss: Boss | null = null;
  private taxi: Taxi | null = null;
  private loose!: Loose;
  private chain!: Chain;
  private scooters: Scooters | null = null;
  private lorry!: Lorry;
  private line: Queue | null = null;
  private claw: Claw | null = null;
  private dancer: Dancer | null = null;
  /** The lamps of the neon lane go out once: seconds left, and who comes meanwhile. */
  private cut = 0;
  private cutDone = false;
  private dark: Brawl | null = null;
  /** Only for the test hooks: everything else gets the game handed in. */
  private game!: GameApi;

  build(game: GameApi): void {
    this.game = game;
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.loose = new Loose(game, this.world);
    this.world.group.add(this.loose.group);
    this.chain = new Chain(game, this);
    this.lorry = new Lorry(game, this, this.world, this.loose);
    this.world.group.add(this.lorry.group);
    this.world.group.visible = false;
  }

  async load(): Promise<void> {
    if (this.world.baked) return;
    await this.world.load();
    this.lorry.place();
    this.scooters = new Scooters(this.game, this.loose, { n: this.r('alley-2n'), mid: this.r('alley-2'), s: this.r('alley-2s') });
    this.world.group.add(this.scooters.group);
    this.line = new Queue(this.game, this.world, this.r('alley-3'));
    this.world.group.add(this.line.crowd.group);
    this.claw = new Claw(this.game, this.loose, this.r('alley-4'));
    this.dancer = new Dancer(this.game, this.r('alley-4'), 108.2, 42.75);
    this.world.group.add(this.dancer.group);
    this.boss = new Boss(this.game, this, this.world, this.r('alley-5'), this.loose);
    this.world.group.add(this.boss.group);
    this.taxi = new Taxi(this.game, this, this.world, this.r('alley-6'));
    this.taxi.onHome = () => {
      this.stage = 'end';
      this.game.finish('won', '집', ['택시비 18,400원', '1차까지가 업무입니다']);
    };
    this.world.group.add(this.taxi.group);
  }

  hide(): void {
    this.game.audio.drone('rain', 0, 4200);
    this.world.group.visible = false;
  }

  // ---------------------------------------------------------------- a run

  reset(game: GameApi, from: string | null = null): void {
    this.world.group.visible = true;
    for (const b of this.brawls.values()) b.dispose();
    this.brawls.clear();
    this.dark?.dispose();
    this.dark = null;
    this.cut = 0;
    this.cutDone = false;
    this.queue.length = 0;
    this.loose.clear();
    this.chain.clear();
    this.scooters?.clear();
    this.lorry.reset(this.r('alley-2'));
    this.line?.reset();
    this.claw?.reset();
    this.dancer?.reset();
    this.stage = ORDER.includes(from as Stage) ? (from as Stage) : 'gogi';
    this.furnish(this.stage);
    this.boss?.reset(this.stage === 'boss');
    this.taxi?.reset();
    this.t = 0;
    this.world.exitOpen = this.stage === 'taxi';
    this.world.power = 1;
    this.world.flash = 0;
    game.setEnvironment({ fog: '#1b1a36', fogNear: 26, fogFar: 150 });
    this.fill(game, this.stage, true);
  }

  /** Tables, stools, crates and kegs, as they stand before anybody comes through. */
  private furnish(from: Stage): void {
    const l = this.loose;
    const [a, b] = [this.r('alley-1'), this.r('alley-2')];
    const [red, blue, yellow, green] = ['#e2433a', '#3f7fd8', '#ffc62e', '#46a067'];
    if (from !== 'taxi') this.boss?.furnish();
    if (from === 'gogi') {
      l.add('keg', a, 10.6, 2.4);
      l.add('keg', a, 11.3, 2.85);
      l.add('keg', a, 25.2, 1.9);
      l.add('keg', a, 24.6, 2.6);
      for (const [x, z, y, c] of [[19.0, -2.9, 0, red], [19.0, -2.9, 0.33, yellow], [19.55, -2.95, 0, green], [31.2, -2.9, 0, blue], [31.2, -2.9, 0.33, red]] as const) l.add('crate', a, x, z, 0.1 * y, c, y);
      for (const [x, z] of [[8.6, -2.5], [9.1, -1.9], [28.2, 1.6], [28.8, 2.3]]) l.add('stool', a, x, z);
    }
    if (from === 'gogi' || from === 'tents') {
      const set = (x: number, z: number, seats: [number, number][]): void => {
        l.add('table', b, x, z, (x * 7) % 0.5);
        for (const [dx, dz] of seats) l.add('stool', b, x + dx, z + dz);
      };
      set(40.4, 2.0, [[0.75, 0.1], [-0.72, 0.2], [0.1, -0.78]]);
      set(43.8, -1.3, [[0.1, 0.8], [0.76, -0.2]]);
      set(46.6, 1.5, [[-0.75, 0], [0.1, -0.76], [0.2, 0.8]]);
      set(49.6, -1.0, [[0.74, 0.15], [-0.2, 0.78]]);
      set(52.2, 1.7, [[-0.74, 0.1], [0.05, -0.8]]);
      set(62.6, 1.4, [[0.75, 0], [-0.1, -0.76]]);
      set(65.4, -0.9, [[0.2, 0.76], [-0.74, -0.1], [0.76, -0.3]]);
      l.add('keg', b, 38.6, -1.9);
      l.add('keg', b, 39.2, -2.3);
      l.add('keg', b, 48.2, 2.9);
      l.add('keg', b, 53.6, -3.2);
      l.add('keg', b, 61.4, -0.9);
      for (const [x, z, y, c] of [[50.2, -4.6, 0, yellow], [50.2, -4.6, 0.33, red], [50.75, -4.6, 0, green], [68.9, -3.6, 0, blue], [68.9, -3.6, 0.33, yellow]] as const) l.add('crate', b, x, z, 0.1 * y, c, y);
    }
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    const s = START[this.stage];
    return { room: this.world.rooms[s.room], x: s.x, z: s.z, yaw: s.yaw };
  }

  enter(): void {}

  begin(game: GameApi): void {
    this.arrive(game);
  }

  private r(id: keyof AlleyWorld['rooms']): Room {
    return this.world.rooms[id];
  }

  /** The people of a stage: at once, or one at a time in the background. */
  private fill(game: GameApi, s: Stage, now: boolean): void {
    if (this.brawls.has(s)) return;
    const [a, b, c, d] = [this.r('alley-1'), this.r('alley-2'), this.r('alley-3'), this.r('alley-4')];
    const waves: Partial<Record<Stage, Cast[][]>> = {
      gogi: [
        [{ who: 'round2', room: a, x: 5.0, z: -0.6, opts: team(game, 1) }, { who: 'round2', room: a, x: 6.0, z: 0.9, opts: team(game, 3) }],
        [{ who: 'round2', room: a, x: 0.7, z: -0.9, come: true, opts: team(game, 0) }, { who: 'round2', room: a, x: 0.7, z: 1.1, come: true, opts: team(game, 2) }],
      ],
      tents: [
        [{ who: 'tout', room: b, x: 42, z: 0.4 }, { who: 'round2', room: b, x: 45, z: -1.2 }],
        [{ style: 'throw', room: b, x: 52, z: 1.6 }, { who: 'round2', room: b, x: 53, z: -1.4 }, { who: 'tout', room: b, x: 65, z: 1 }],
      ],
      roofs: [
        [{ who: 'flyer', room: c, x: 77.6, z: 7.4 }, { who: 'round2', room: c, x: 79.4, z: 9.6, opts: team(game, 4) }],
      ],
      neon: [
        [{ who: 'dao', room: d, x: 90, z: 45 }, { who: 'dao', room: d, x: 91, z: 46.6 }, { who: 'flyer', room: d, x: 95, z: 44 }],
        [{ who: 'smoke', room: d, x: 104, z: 45 }, { who: 'sticker', room: d, x: 106, z: 47 }, { who: 'kick', room: d, x: 114, z: 46 }],
      ],
    };
    const jobs: (() => void)[] = [];
    const w = waves[s];
    if (w) {
      const brawl = new Brawl(game, this, w);
      this.brawls.set(s, brawl);
      jobs.push(...brawl.jobs());
    }
    if (s === 'boss' && this.boss) jobs.push(...this.boss.jobs());
    if (s === 'taxi' && this.taxi) jobs.push(...this.taxi.jobs());
    if (s === 'gogi') jobs.push(...this.chain.jobs(a, 17.2, 5));
    if (s === 'tents') jobs.push(this.lorry.job(b));
    if (s === 'neon') {
      const more = new Brawl(game, this, [[{ who: 'dao', room: d, x: 125, z: 45, come: true }, { who: 'round2', room: d, x: 125.2, z: 47, come: true, opts: team(game, 2) }, { who: 'round2', room: d, x: 83, z: 45.6, come: true, opts: team(game, 1) }]]);
      this.dark = more;
      jobs.push(...more.jobs());
    }
    if (now) for (const j of jobs) j();
    else this.queue.push(...jobs);
  }

  private arrive(game: GameApi): void {
    const [title, sub] = TITLE[this.stage];
    // the square introduces itself
    if (this.stage === 'boss') this.boss?.enter();
    else if (title) game.banner(title, sub);
    this.t = 0;
    this.brawls.get(this.stage)?.start();
    const next = ORDER[ORDER.indexOf(this.stage) + 1];
    if (next) this.fill(game, next, false);
  }

  private go(game: GameApi, s: Stage): void {
    if (ORDER.indexOf(s) <= ORDER.indexOf(this.stage)) return;
    this.stage = s;
    if (s !== 'end') game.checkpoint(s);
    // out of breath after the singer
    if (s === 'taxi') game.heal(35);
    while (this.queue.length > 0 && !this.brawls.get(s)?.people.length) this.queue.shift()!();
    this.arrive(game);
  }

  onRoom(game: GameApi, _from: Room, to: Room): void {
    if (to.id === 'alley-2') this.go(game, 'tents');
    else if (to.id === 'alley-3') this.go(game, 'roofs');
    else if (to.id === 'alley-4') this.go(game, 'neon');
    else if (to.id === 'alley-5') this.go(game, 'boss');
    else if (to.id === 'alley-6') this.go(game, 'taxi');
  }

  update(game: GameApi, dt: number): void {
    this.t += dt;
    this.queueT -= dt;
    if (this.queue.length > 0 && this.queueT <= 0) {
      this.queueT = 0.09;
      this.queue.shift()!();
    }
    for (const b of this.brawls.values()) b.update(dt);
    if (this.stage === 'gogi' && !this.chain.on && (game.player.pos.x > 9 || (this.brawls.get('gogi')?.standing ?? 0) === 0)) this.chain.start();
    this.chain.update(dt);
    if (this.stage === 'tents') {
      const { x } = game.player.pos;
      if (this.scooters) this.scooters.active = x > 46 && x < 68;
      const m = this.lorry.man;
      if (m?.f && !m.f.awake && x > 57) {
        m.f.sight = 30;
        game.fight.wake(m);
      }
    } else if (this.scooters) this.scooters.active = false;
    this.scooters?.update(dt);
    this.loose.update(dt);
    this.line?.update(dt);
    if (this.stage === 'neon') this.claw?.update();
    if (this.stage === 'neon' || this.stage === 'roofs') this.dancer?.update(dt);
    this.blackout(game, dt);
    this.boss?.update(dt, this.stage === 'boss' || this.stage === 'taxi' || (this.stage === 'neon' && game.player.pos.x > 98));
    if (this.stage === 'taxi') this.taxi?.update(dt);
  }

  /** Lightning, and the whole lane is dark for a few seconds. When the lamps are back there are more people. */
  private blackout(game: GameApi, dt: number): void {
    this.dark?.update(dt);
    if (this.stage !== 'neon') {
      this.cut = 0;
      return;
    }
    if (!this.cutDone && game.player.pos.x > 99) {
      this.cutDone = true;
      this.cut = 4.2;
      this.world.flash = 1.3;
      game.audio.synth('thunder', (s) => {
        s.noise(0.12, 2400, 0.6, 0.6);
        s.noise(1.6, 210, 0.6, 0.8, 'lowpass', 0.05);
        s.tone(62, 1.3, 'sine', 0.5, 34, 0.05);
        s.tone(120, 0.4, 'sawtooth', 0.1, 40, 0.1);
      });
      game.feel.addTrauma(0.35);
      game.fx.pop('정전', new THREE.Vector3(game.player.pos.x + 3, 2.6, game.player.pos.y), 'strike', 1.3);
    }
    if (this.cut <= 0) return;
    const was = this.cut;
    this.cut -= dt;
    if (was > 2.6 && this.cut <= 2.6) this.world.flash = 0.9;
    if (was > 1.2 && this.cut <= 1.2) this.dark?.start();
    if (this.cut <= 0) {
      this.world.flash = 0.3;
      game.audio.synth('lampsOn', (s) => {
        s.noise(0.05, 1500, 1, 0.4);
        s.tone(120, 0.5, 'sawtooth', 0.07, 122);
      });
    }
  }

  drive(_game: GameApi, dt: number, d: Drive): void {
    if (this.taxi?.act === 'ride') this.taxi.drive(dt);
    else if (this.line?.carried) this.line.drive(dt, d);
  }

  beside(): boolean {
    return true;
  }

  /** Under the row of linked arms, off the last crate onto the umbrellas. */
  asks(): Ask | null {
    if (this.stage === 'roofs') return this.line?.leap() ? 'jump' : null;
    return this.chain.near() ? 'duck' : null;
  }

  onHit(): boolean {
    if (this.taxi?.act === 'ride') return true;
    return this.line?.carried ? this.line.kick() : false;
  }

  // ---------------------------------------------------------------- how it looks and sounds

  animate(game: GameApi, dt: number): void {
    if (!this.world.baked) return;
    const cam = game.camera.position;
    const w = this.world;
    // lamps go out faster than they come back
    const want = this.cut > 0 ? 0.07 : (this.boss?.power ?? 1);
    // rain on tarpaulins and umbrellas
    game.audio.drone('rain', game.phase === 'play' && this.taxi?.act !== 'ride' ? 0.045 : game.phase === 'play' ? 0.02 : 0, 4200, { type: 'highpass', rate: 1, q: 0.3 });
    w.power += (want - w.power) * (1 - Math.exp(-dt * (want < w.power ? 26 : 14)));
    w.flash *= Math.exp(-dt * 7);
    this.light.amb = 0.36 * (0.4 + 0.6 * w.power);
    this.light.keyK = 0.42 * (0.15 + 0.85 * w.power);
    w.update(cam.x, cam.z, game.time, dt);
    this.loose.draw();
    this.line?.draw();
    this.dancer?.draw(dt);
    this.boss?.draw(dt, cam.x > 104 && cam.z > 26);
    this.taxi?.draw(cam.x > 126 && cam.z > 26);
    for (const n of game.npcs) {
      // the ground shows them too, if they are near enough to be seen in it
      const near = Math.hypot(n.pos.x - cam.x, n.pos.y - cam.z) < 12 ? 1 : 0;
      if (n.data.wet !== near) {
        n.data.wet = near;
        n.person.root.traverse((o) => (near ? o.layers.enable(MIRRORED) : o.layers.disable(MIRRORED)));
      }
      this.world.probe(n.pos.x, n.pos.y, this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.34);
      this.boss?.lamp(n.pos.x, n.pos.y, n.person.local);
    }
  }

  shadows(_game: GameApi, put: ShadowPut): void {
    this.loose.shadows(put);
    this.scooters?.shadows(put);
    this.lorry.shadows(put);
    this.taxi?.shadows(put);
    this.dancer?.shadows(put);
  }

  mood(): ToyMood {
    return this.light;
  }

  sound(): { scene: 'street'; music: 'street' | null } {
    return { scene: 'street', music: (this.stage === 'neon' || this.stage === 'boss' || this.stage === 'taxi') && this.boss?.music ? null : 'street' };
  }

  snowy(): boolean {
    return false;
  }

  objective(): string {
    if (this.stage === 'taxi') return this.taxi?.act === 'ride' ? '집으로' : '빈차 잡기';
    if (this.stage === 'boss') return this.world.exitOpen ? '큰길로 나가기' : '마이크 뺏기';
    return '골목 끝까지';
  }

  lost(): [string, string[]] | null {
    switch (this.stage) {
      case 'tents': return ['자리에 앉음', ['안주는 이미 시켜 놨다']];
      case 'roofs': return ['줄에 섬', ['앞에 87팀 있다']];
      case 'neon': return ['골목에서 뻗음', ['전단지 덮고 잤다']];
      case 'boss': return ['코러스 넣는 중', ['방금 서비스 60분 들어왔다']];
      case 'taxi': return ['택시 놓침', ['첫차는 05시 12분']];
      default: return ['2차에 끌려감', ['노래방 예약은 1시간 반이었다']];
    }
  }

  /** For tests: stand somewhere else. */
  put(room: keyof AlleyWorld['rooms'], x: number, z: number, yaw: number): void {
    this.game.placePlayer(this.r(room), x, z, yaw);
  }

  guide(game: GameApi, way: Way): number {
    const { y: z } = game.player.pos;
    if (this.stage === 'boss' && !this.world.exitOpen) return 0;
    if (this.stage === 'taxi' && this.taxi?.act === 'ride') return 0;
    if (this.stage === 'roofs' && this.line && !this.line.half && z < Z0) {
      // nobody gets through the queue: up the crates by the wall, one after the other, and onto the cloth
      const up = CLIMB.find((c) => c[2] > game.body.y + 0.12);
      if (up) {
        way.at.set(up[0], up[2] + 0.45, up[1]);
        way.near = 0.3;
        return z > 11.8 ? 3 : 7;
      }
    }
    const [gx, gz] = this.way();
    way.at.set(gx, 1.95, gz);
    return 7;
  }

  /** Where to walk next: round the corners, also from further back than one has already been. */
  private way(): [number, number] {
    const { x, y: z } = this.game.player.pos;
    const s = ORDER.indexOf(this.stage);
    if (s < 1) return [40, 0];
    if (s === 1 || x < 73.5) return [77.5, 0];
    if (x < 84 && z < 42) return [78, 45.8];
    if (s === 2) return [86, 46];
    if (s === 3 || x < 126) return [130, 46];
    if (s === 4 || (x < 150 && z < 56)) return x < 146 && z < 50 ? [146.5, 52.5] : [153, 52.5];
    return this.taxi?.goal() ?? [155, 80];
  }

  lightOf(): unknown {
    return this.game.npcs.slice(0, 3).map((n) => [n.pos.x, n.pos.y, n.person.local.toArray().map((v) => +v.toFixed(2)), n.person.flash, this.world.power, this.world.flash]);
  }

  /** For tests. */
  debug(): Record<string, unknown> {
    return { phase: this.stage, t: +this.t.toFixed(1), goal: this.way(), left: this.brawls.get(this.stage)?.remaining, queue: this.queue.length, act: this.stage === 'taxi' ? this.taxi?.act : this.boss?.act, alley: true, ride: this.taxi?.act === 'ride', carried: !!this.line?.carried, chain: { on: this.chain.on && !this.chain.broken, x: +this.chain.x.toFixed(2) }, call: this.boss?.n ? called(this.boss.n) : null };
  }
}
