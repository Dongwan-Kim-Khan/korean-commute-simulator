import { light } from '../../game/Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { makeProp } from '../../entities/Props';
import { hand, loud, near, pan, spot } from '../../game/cast/kit';
import type { Blow, BlowResult, Move } from '../../game/Fight';
import { foeLook } from '../../game/foes';
import type { GameApi, ShadowPut, Way } from '../../game/zone';
import { spawnVillain } from '../../game/villains';
import type { Box2, Room } from '../../world/Rooms';
import { Eye, EyeGauge } from './Eye';
import { Grid } from './Grid';
import { carry, clamp, faceTo, lerpAngle, paperBurst, Part, spawnBoss, stand, stroll, type Tuesday } from './kit';
import { pick } from './words';
import type { Synth } from '../../systems/Audio';

/**
 * The open-plan floor at six. The one nobody goes home before walks his round with everything he looks at lit
 * up; whatever is as high as a screen hides the player. The way out is a machine by the door that says aloud
 * who is leaving.
 */
type Mind = 'putt' | 'up' | 'desk' | 'round' | 'pause' | 'odd' | 'check' | 'search' | 'chase' | 'stars' | 'rush' | 'off';

const ISLANDS: [number, number][] = [[0.3, 3.1], [5.2, 9.4], [11.4, 15.6], [17.6, 21.8], [23.8, 28]];
const ROWS = [-2.1, 3.0];
/** Out of sight: where the player is put back after a talk. */
const SAFE: [number, number][] = [
  [1.7, 0.95], [4.15, -2.1], [4.15, 3.0], [10.72, -2.0], [10.6, 3.0], [15.3, -6.4], [17.0, -2.1], [17.0, 3.0], [23.15, -2.1], [23.15, 3.0], [24.4, -6.6], [29.2, -7.2], [31.7, 4.6],
];
const LANES = [-4.15, 0.45, 5.3];
const CROSS = [4.15, 10.73, 16.95, 23.13, 29.2, 34.4];
/** In front of his desk, by the card. */
const CARD = [11.72, -6.7] as const;
/** A head comes up behind a screen: here, over here. */
const told = (s: Synth): void => {
  s.tone(622, 0.11, 'triangle', 0.11);
  s.tone(932, 0.24, 'triangle', 0.105, undefined, 0.1);
};

export class Sneak extends Part {
  private readonly room: Room;
  readonly boss: Npc;
  private readonly eye = new Eye(8.6, 0.52, 1.5);
  private readonly gauge = new EyeGauge();
  private readonly grid: Grid;
  private readonly pile: THREE.Object3D;
  private readonly club = new THREE.Group();
  private mind: Mind = 'putt';
  private t = 0;
  private all = 0;
  private started = false;
  private way: THREE.Vector2[] = [];
  private plan = 0;
  private unseen = 0;
  private heard = 0;
  private talk = 3;
  private head = 0;
  /** His round goes up and down the floor: 1 = toward the door. */
  private leg = 1;
  private readonly at = new THREE.Vector2();
  private anger = 0;
  private stepT = 0;
  private lid = 0;
  private lidWant = 0;
  private kioskT = 0;
  private farthest = 0;
  private hits = 0;
  open = false;
  // ---- the others
  private mate: Npc | null = null;
  private carrier: { n: Npc; load: THREE.Object3D | null; way: THREE.Vector2[]; leg: number } | null = null;
  private readonly cover: Box2 = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, top: 1.9 };
  private readonly seeing: Box2[] = [];
  private sleeper: Npc | null = null;
  private woken = 0;
  private snitch: { n: Npc; eye: Eye; t: number; cool: number; yaw: number } | null = null;
  private typist: { n: Npc; t: number } | null = null;
  private readonly crew: Npc[] = [];
  /** Heads that come up over the screens to see who is leaving. */
  private readonly peeps: { n: Npc; eye: Eye; t: number; yaw: number; told: boolean }[] = [];
  private readonly spare: Eye[] = [];
  private peepT = 1.5;
  private meet: { n: Npc; way: THREE.Vector2[]; leg: number; on: THREE.Object3D[]; who: Npc[]; t: number; said: boolean } | null = null;
  private ball: { o: THREE.Object3D; t: number } | null = null;
  private chat = 2;
  private snack: THREE.Object3D | null = null;
  /** The machine by the door wants it, and it lies on his desk. */
  private card: THREE.Object3D | null = null;
  private trophy: THREE.Object3D | null = null;
  private readonly kicked: Box2[] = [];
  private readonly props: THREE.Object3D[] = [];

  constructor(game: GameApi, zone: Tuesday) {
    super(game, zone);
    const w = zone.world;
    this.room = w.rooms.office;
    w.show('office');
    w.gateWant = 0;
    w.gate = 0;
    const chairs = ISLANDS.flatMap(([a, b]) => ROWS.map((z): Box2 => ({ minX: a - 0.05, maxX: b + 0.05, minZ: z - 1.2, maxZ: z + 1.2 })));
    this.grid = new Grid(this.room, [...this.room.obstacles, ...chairs]);
    w.group.add(this.eye.group);
    // ---- him
    this.boss = spawnBoss(game, zone, this.room, 10.5, 0.62, { hp: 999, guard: true, moves: [this.handOver()], react: (b, n) => this.react(b, n) }, 0);
    this.pile = carry(this.boss, 'pile', 1.15);
    this.pile.visible = false;
    this.dressClub();
    this.boss.person.own = this.putting;
    this.people();
    this.things();
  }

  // ---------------------------------------------------------------- who is there

  private people(): void {
    const { game, zone, room } = this;
    // whoever still has something for the player to do
    const m = spawnVillain(game, zone, 'errand', room, 3.75, 0.8, { yaw: -Math.PI / 2, sight: 0, hp: 1, lines: [], bare: true });
    m.f = null;
    m.label = zone.words.mate;
    carry(m, 'pile', 0.82);
    this.mate = m;
    // ---- people who are staying: at the desks somebody was meant to sit at
    const free = room.seats.filter((s) => s.pos.z > -4.5);
    const want: [number, number][] = [[2.4, -1.12], [5.9, -3.08], [9.0, -3.08], [8.7, 3.98], [12.1, 2.0], [14.9, 3.98], [18.3, -3.08], [21.1, -1.1], [19.7, 3.98], [27.3, -3.08], [24.5, 2.0], [25.9, 3.98]];
    for (const [x, z] of want) {
      const s = free.filter((q) => q.occupant === null).sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z))[0];
      if (!s || Math.hypot(s.pos.x - x, s.pos.z - z) > 1) continue;
      const kb = z === -1.1;
      const zz = x === 19.7;
      const look = { ...foeLook(game), outfit: pick(() => game.rng(), ['casual', 'suit', 'hoodie'] as const), backpack: undefined, scarf: undefined, mask: false };
      const n = kb ? spawnVillain(game, zone, 'keyboard', room, x, z, { sight: 0, bare: true, lines: [] }) : game.spawnNpc('none', look, x, z, s.yaw, room, zone);
      n.f = null;
      game.seatNpc(n, s);
      if (kb) this.typist = { n, t: 2 };
      else if (zz) {
        this.sleeper = n;
        n.person.lidOpen = 0;
        n.person.headDown = 0.95;
      } else this.crew.push(n);
    }
    // everybody else's chairs stay theirs
    for (const s of room.seats) if (s.occupant === null) s.reserved = true;
    // ---- a stack of boxes on two legs: something to walk behind
    const c = game.spawnNpc('none', { ...foeLook(game), outfit: 'casual', backpack: undefined }, 16.9, 5.3, Math.PI / 2, room, zone);
    this.carrier = { n: c, load: carry(c, 'cartons', 1.15), way: [], leg: 0 };
    c.state = 'stand';
    // ---- who tells on people
    const s = spawnVillain(game, zone, 'snitch', room, 31.6, 0.9, { yaw: -Math.PI / 2, sight: 0, lines: [], bare: true });
    s.f = null;
    const e = new Eye(6.2, 0.42, 1.45);
    zone.world.group.add(e.group);
    this.snitch = { n: s, eye: e, t: 0, cool: 0, yaw: -Math.PI / 2 };
    // ---- who has five minutes, and only five
    const q = spawnVillain(game, zone, 'meeting', room, 16.95, 0.45, { sight: 4.4, hp: 3, yaw: -Math.PI / 2, bare: true });
    this.meet = { n: q, way: [], leg: 0, on: [], who: [], t: 0, said: false };
    for (let i = 0; i < 2; i += 1) {
      const y = new Eye(5.6, 0.46, 1.9);
      y.over = 1.6;
      y.on = false;
      zone.world.group.add(y.group);
      this.spare.push(y);
    }
  }

  /** What makes a noise when it is kicked, and what heals. */
  private things(): void {
    const { game, room } = this;
    const mine = (b: Box2 | undefined, fn: (dx: number, dz: number) => void): void => {
      if (!b) return;
      b.onKick = (dx, dz) => fn(dx, dz);
      this.kicked.push(b);
    };
    const find = (x: number, z: number): Box2 | undefined => room.obstacles.find((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
    mine(find(15.35, -8.3), () => this.machine(15.35, 1.1, -8.1));
    mine(find(33.6, -8.3), () => this.machine(33.6, 1.2, -8.0));
    mine(find(35.45, 2.45), () => this.punchOut());
    // desks: something always falls off
    for (const b of room.obstacles) {
      if (b.base === undefined || b.top !== 0.76) continue;
      mine(b, (dx, dz) => this.desk(b, dx, dz));
    }
    const cup = makeProp('cup');
    cup.scale.setScalar(2);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(5.6, 0.09, 0.36);
    game.scene.add(cup);
    this.props.push(cup);
    const m = makeProp('gimbap');
    m.scale.setScalar(2.4);
    m.position.set(28.4, 1.16, -6.35);
    game.scene.add(m);
    this.snack = m;
    const c = makeProp('lanyard');
    c.scale.setScalar(2.6);
    c.position.set(CARD[0], 1.16, -7.12);
    game.scene.add(c);
    this.card = c;
    const t = makeProp('trophy');
    t.position.set(10.62, 0.77, -7.2);
    game.scene.add(t);
    this.trophy = t;
  }

  private dressClub(): void {
    const g = this.club;
    const a = makeProp('putter');
    a.position.set(0, -0.44, 0);
    g.add(a);
    this.boss.person.handR.add(g);
  }

  private readonly putting: NonNullable<Npc['person']['own']> = (p, t) => {
    if (this.mind !== 'putt') return;
    const s = Math.sin(t * 1.6) * 0.09;
    hand(p, 'L', 1, 0.02 + s, 0.62, 0.3);
    hand(p, 'R', 1, -0.02 + s, 0.56, 0.3);
    p.add('chest', 0.32, 0, s * 0.6);
    p.add('head', 0.4);
  };

  // ---------------------------------------------------------------- the machine by the door, and other noises

  private machine(x: number, y: number, z: number): void {
    const { game } = this;
    const at = new THREE.Vector3(x, y, z);
    game.audio.clang(0.7);
    game.audio.synth('printer', (s) => {
      for (let i = 0; i < 9; i += 1) {
        s.noise(0.09, 1500 + (i % 2) * 500, 3, 0.2, 'bandpass', 0.15 + i * 0.16);
        s.tone(180 + (i % 3) * 30, 0.1, 'sawtooth', 0.05, undefined, 0.15 + i * 0.16);
      }
      for (const d of [0, 0.22, 0.44]) s.tone(1480, 0.1, 'square', 0.05, undefined, 1.7 + d);
    }, clamp((x - game.player.pos.x) / 6, -1, 1));
    game.fx.pop('덜커덩', at.clone().setY(y + 0.6), 'hit', 1);
    for (let k = 0; k < 4; k += 1) game.later(250 + k * 330, () => paperBurst(game, at, this.room, 3, 0, 0.5));
    this.noise(x, z + 1.1, 40);
  }

  private desk(b: Box2, dx: number, dz: number): void {
    const { game } = this;
    const p = game.player.pos;
    const x = clamp(p.x + dx * 0.7, b.minX + 0.1, b.maxX - 0.1);
    const z = clamp(p.y + dz * 0.7, b.minZ + 0.1, b.maxZ - 0.1);
    const at = new THREE.Vector3(x, 0.95, z);
    game.audio.wallThud(0.7);
    game.fx.pop('쿵', at.clone().setY(1.25), 'small', 1);
    const kind = pick(() => game.rng(), ['mug', 'handset', 'mug'] as const);
    const m = makeProp(kind);
    m.scale.setScalar(1.5);
    m.position.copy(at);
    game.fight.bits.drop(m, this.room, {
      v: [-dx * 1.6 + (game.rng() - 0.5), 2.6, -dz * 1.6 + (game.rng() - 0.5)], stay: 6, bounce: 0.2, rest: 0.06,
      onLand: () => (kind === 'mug' ? game.audio.glass() : this.ring(x)),
    });
    this.noise(p.x, p.y, 13);
  }

  private ring(x: number): void {
    const { game } = this;
    game.audio.synth('deskphone', (s) => {
      for (let k = 0; k < 3; k += 1) for (let i = 0; i < 8; i += 1) s.tone(i % 2 ? 1320 : 1100, 0.045, 'square', 0.05, undefined, k * 0.75 + i * 0.05);
    }, clamp((x - game.player.pos.x) / 6, -1, 1));
  }

  /** Got it, and of course something falls over. */
  private takeCard(): void {
    const { game, zone, card, trophy } = this;
    if (!card) return;
    card.removeFromParent();
    this.card = null;
    game.audio.coin(2);
    game.fx.pop(`${zone.words.card} 챙김`, card.position.clone().setY(1.5), 'good', 1.1);
    if (!trophy) return;
    this.trophy = null;
    game.later(420, () => {
      const at = trophy.position.clone();
      let down = false;
      game.fight.bits.drop(trophy, this.room, {
        v: [0.4, 1.3, 1.9], spin: [6, 1, 2], stay: 12, bounce: 0.38, rest: 0.08,
        onLand: () => {
          game.audio.clang(down ? 0.35 : 0.9);
          if (down) return;
          down = true;
          game.fx.pop('땡그랑', at.clone().add(new THREE.Vector3(0.3, 0.2, 1)), 'hit', 1);
          this.noise(13.4, -4.15, 60, zone.words.mine);
        },
      });
    });
  }

  /** Somebody may come and look. */
  private noise(x: number, z: number, far: number, line?: string): void {
    const b = this.boss;
    if (this.mind === 'putt' || this.mind === 'up' || this.mind === 'chase' || this.mind === 'stars' || this.mind === 'rush' || this.mind === 'off') return;
    if (Math.hypot(b.pos.x - x, b.pos.y - z) > far) return;
    this.at.set(x, z);
    this.set('check');
    this.go(x, z);
    this.game.fx.pop('?', this.game.headPos(b), 'small', 1.4);
    this.game.later(350, () => this.game.say(b, line ?? pick(() => this.game.rng(), this.zone.words.noise), 1.6, 'loud'));
  }

  private punchOut(): void {
    const { game, zone } = this;
    if (this.open) return;
    const no = (): void => game.audio.synth('kioskno', (s) => {
      s.tone(260, 0.16, 'square', 0.1);
      s.tone(220, 0.26, 'square', 0.1, undefined, 0.2);
    });
    if (this.card) {
      no();
      game.hint('kioskcard', `${zone.words.card}은 ${zone.words.room} 책상 위`, { again: true, dur: 3.4 });
      return;
    }
    if (this.mind === 'chase' || this.eye.gauge > 0.55) {
      // nobody can do that while he is looking
      no();
      game.hint('kioskno', '먼저 숨기', { again: true, dur: 3 });
      return;
    }
    this.open = true;
    zone.world.write('kiosk', '완료');
    game.audio.synth('kiosk', (s) => {
      s.tone(880, 0.16, 'square', 0.09);
      s.tone(1318, 0.34, 'square', 0.09, undefined, 0.15);
    });
    game.fx.ring(new THREE.Vector3(35.4, 1.3, 2.45), 1.4);
    // loud enough for the whole floor
    game.sayAt(() => new THREE.Vector3(35.3, 2.0, 2.45), zone.words.kiosk, 2.6, 'loud');
    game.later(2300, () => {
      zone.world.gateWant = 1;
      game.audio.doorSlide();
      game.audio.doorChime();
    });
    game.later(900, () => {
      const far = [...this.crew].sort((a, b) => b.pos.x - a.pos.x);
      for (const [i, n] of far.entries()) {
        game.later(i * 90, () => {
          if (n.state !== 'seated') return;
          n.person.sitting = false;
          n.yaw = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
          if (i < 4) game.say(n, i % 2 ? pick(() => game.rng(), zone.words.heads2) : zone.words.heads, 1.8, 'loud');
        });
      }
      if (this.mind !== 'stars') {
        this.set('rush');
        game.say(this.boss, zone.words.chase[0], 2, 'loud');
        game.audio.alert(pan(game, this.boss));
      }
    });
  }

  // ---------------------------------------------------------------- the boss

  private set(m: Mind): void {
    this.mind = m;
    this.t = 0;
    this.boss.data.there = 0;
  }

  private go(x: number, z: number): void {
    this.way = this.grid.path(this.boss.pos.x, this.boss.pos.y, x, z);
  }

  /** Something for tomorrow morning, right into the player's arms. */
  private handOver(): Move {
    return {
      id: 'hand', wind: 0.55, strike: 0.24, recover: 1.0, cool: [0.2, 0.3], near: 0, far: 1.7, pose: 'shove', answer: 2.3,
      start: (n) => this.game.say(n, pick(() => this.game.rng(), this.zone.words.hand), 1.3, 'loud'),
      act: (n, _q, dt) => {
        this.game.fight.dashOn(n, 2.4, dt);
        if (!this.game.fight.tryHit(n, 1.35, 14, 0.4)) return false;
        this.caught();
        return true;
      },
    };
  }

  /** From behind, or with a run-up: off his feet. Straight into the papers: nothing. */
  private react(b: Blow, n: Npc): BlowResult | null {
    const f = n.f!;
    const back = b.dx * Math.sin(n.yaw) + b.dz * Math.cos(n.yaw) > 0.3;
    const open = f.state === 'recover' || f.state === 'stagger';
    if (light(b.kind) && !back && !open) {
      this.see(1);
      return 'block';
    }
    this.hits += 1;
    this.anger = Math.min(3, this.anger + 1);
    this.eye.gauge = 0;
    this.set('stars');
    paperBurst(this.game, spot(n, 0, 1.1, 0.4), n.room, 12, b.dx, b.dz);
    this.pile.visible = false;
    return 'trip';
  }

  private see(g: number): void {
    this.eye.gauge = Math.max(this.eye.gauge, g);
  }

  begin(): void {
    this.started = true;
    const { game, zone } = this;
    game.later(250, () => {
      if (this.mate?.canInteract) game.say(this.mate, zone.words.mateLines[0], 2.2, 'loud');
    });
  }

  update(dt: number): void {
    const { game, boss } = this;
    this.all += dt;
    this.t += dt;
    const p = game.player.pos;
    this.farthest = Math.max(this.farthest, p.x);
    this.others(dt);
    this.look(dt);
    this.think(dt);
    // ---- eyelids: a talk takes twenty minutes
    this.lid += clamp(this.lidWant - this.lid, -dt * 3.2, dt * 6);
    game.doze(this.lid);
    // ---- his steps can be heard before he can be seen
    if (boss.state === 'stand' && boss.person.walkAmount > 0.3) {
      this.stepT -= dt * (boss.person.run ? 2.7 : 1.75);
      if (this.stepT <= 0) {
        this.stepT = 1;
        const k = loud(game, boss, 13);
        if (k > 0) {
          game.audio.synth('slippers', (s) => {
            s.noise(0.05, 700 * s.pitch(0.15), 1.2, 0.4 * k);
            s.tone(120 * s.pitch(0.1), 0.05, 'sine', 0.35 * k, 70);
            s.noise(0.04, 2400, 1, 0.12 * k, 'bandpass', 0.07);
          }, pan(game, boss));
        }
      }
    }
    if (this.card) {
      this.card.rotation.y += dt * 2.4;
      this.card.position.y = 1.16 + Math.sin(game.time * 3) * 0.04;
      if (Math.hypot(p.x - CARD[0], p.y - CARD[1]) < 0.95) this.takeCard();
    }
    if (this.snack) {
      this.snack.rotation.y += dt * 2;
      if (Math.hypot(p.x - 28.4, p.y + 6.35) < 1.05 && game.health < 99.5) {
        game.heal(30);
        game.audio.coin(3);
        game.fx.pop('체력 +30', this.snack.position.clone().setY(1.6), 'good', 1);
        this.snack.removeFromParent();
        this.snack = null;
      }
    }
    if (!this.open && !this.card && p.x > 32.6 && Math.abs(p.y - 0.5) < 3) {
      // the first time from afar, then to somebody who stands in front of it and waits
      if (Math.hypot(p.x - 35.45, p.y - 2.45) < 1.6) this.kioskT += dt;
      const again = this.kioskT > 2.6;
      if (again) this.kioskT = -3.5;
      game.hint('kiosk', '{hit} 출퇴근 기록기 차기', { dur: 4, again });
    }
  }

  /** How sure he is that somebody is going home. */
  private look(dt: number): void {
    const { game, boss, eye } = this;
    const { body } = game;
    const y = body.y - this.room.floorAt(body.pos.x, body.pos.y);
    const low = body.move === 'slide';
    eye.x = boss.pos.x + Math.sin(boss.yaw) * 0.1;
    eye.z = boss.pos.y + Math.cos(boss.yaw) * 0.1;
    boss.person.headTurn = this.head;
    eye.yaw = boss.yaw + this.head;
    const up = boss.state === 'stand' && this.mind !== 'putt' && this.mind !== 'up' && this.mind !== 'off' && this.mind !== 'stars';
    eye.on = up && boss.pos.y > -4.8;
    const boxes = this.boxes();
    const d = near(game, boss);
    const sure = this.mind === 'chase' || this.mind === 'rush';
    const busy = !!this.meet?.on.length;
    let seen = up && this.lidWant === 0 && !busy && eye.sees(boxes, body.pos.x, body.pos.y, y, low);
    if (sure && !seen && up && d < 13 && this.lidWant === 0) {
      // once he is after somebody he does not need them in the light
      const { half, range } = eye;
      eye.half = Math.PI;
      eye.range = 13;
      seen = eye.sees(boxes, body.pos.x, body.pos.y, y, low);
      eye.half = half;
      eye.range = range;
    }
    const g = eye.gauge;
    if (sure) {
      this.unseen = seen ? 0 : this.unseen + dt;
      eye.gauge = Math.max(0.6, eye.gauge - dt * 0.1);
    } else if (seen) {
      this.unseen = 0;
      const k = (1 / (0.42 + 0.1 * d)) * (y > 0.5 ? 1.5 : 1) * (this.all < 14 ? 0.7 : 1) * (game.late ? 1.4 : 1);
      eye.gauge = Math.min(1, g + dt * k);
      this.at.copy(body.pos);
    } else {
      this.unseen += dt;
      eye.gauge = Math.max(0, g - dt * 0.42);
    }
    // ---- heels on the floor carry a long way
    if (up && !sure && body.move === 'walk' && body.vel.length() > 4.2 && d < 8) {
      this.heard += dt;
      if (this.heard > 0.4 && this.mind !== 'odd' && this.mind !== 'check') {
        this.heard = 0;
        this.at.copy(body.pos);
        this.odd();
        game.hint('heels', '뛰면 들린다', { dur: 3 });
      }
    } else this.heard = Math.max(0, this.heard - dt);
    if (eye.gauge >= 1 && !sure && this.mind !== 'stars') this.chase();
    else if (g < 0.33 && eye.gauge >= 0.33 && !sure && (this.mind === 'round' || this.mind === 'pause' || this.mind === 'desk')) this.odd();
    let most = Math.max(eye.gauge, this.snitch?.eye.gauge ?? 0);
    for (const q of this.peeps) most = Math.max(most, q.eye.gauge);
    const after = this.mind === 'chase';
    this.gauge.set(after ? 1 - Math.min(1, this.unseen / 2.4) : most, this.started && this.all > 2.4 && this.mind !== 'off' && this.mind !== 'rush' && game.phase === 'play', !seen && !this.peeps.some((q) => q.eye.gauge > 0.02) && (this.snitch?.eye.gauge ?? 0) < 0.02, after);
    game.audio.drone('watched', most > 0.03 && !sure ? 0.05 + most * 0.12 : 0, 260 + most * 520, { type: 'bandpass', rate: 0.7, q: 7 });
  }

  private boxes(): Box2[] {
    const c = this.carrier;
    if (!c?.load || c.n.state !== 'stand') return this.room.obstacles;
    const { x, y } = c.n.pos;
    Object.assign(this.cover, { minX: x - 0.36, maxX: x + 0.36, minZ: y - 0.36, maxZ: y + 0.36 });
    this.seeing.length = 0;
    this.seeing.push(...this.room.obstacles, this.cover);
    return this.seeing;
  }

  private odd(): void {
    this.set('odd');
    this.game.fx.pop('?', this.game.headPos(this.boss), 'small', 1.5);
    this.game.audio.synth('huh', (s) => s.tone(420, 0.16, 'triangle', 0.2, 640), pan(this.game, this.boss));
    this.game.say(this.boss, pick(() => this.game.rng(), this.zone.words.odd), 1.1);
  }

  private chase(): void {
    const { game, boss, zone } = this;
    this.set('chase');
    this.plan = 0;
    this.unseen = 0;
    game.fx.alert(boss.person.head, 0.8);
    game.audio.alert(pan(game, boss));
    game.say(boss, pick(() => game.rng(), zone.words.chase), 1.8, 'loud');
    game.feel.addTrauma(0.2);
    game.hint('run', '{run} 숨기', { dur: 4 });
  }

  /** One frame of him, while nothing else moves him. */
  private think(dt: number): void {
    const { game, boss, zone } = this;
    const f = boss.f!;
    const rng = (): number => game.rng();
    const p = game.player.pos;
    const w = zone.words;
    const turnHead = (a: number, rate = 5): void => void (this.head += (a - this.head) * (1 - Math.exp(-dt * rate)));
    if (boss.state === 'flying') return;
    if (boss.state === 'down') {
      if (!boss.data.long) {
        boss.data.long = 1;
        boss.downTimer = 3.8 - this.anger * 0.4;
      }
      return;
    }
    if (boss.state !== 'stand') return;
    if (this.mind === 'stars') {
      if (boss.data.long) {
        // on his feet again, none the wiser
        boss.data.long = 0;
        f.awake = false;
        game.fight.set(boss, 'idle');
        game.say(boss, pick(rng, w.ouch), 1.8, 'loud');
        this.pile.visible = true;
        this.at.copy(boss.pos);
        this.set(this.open ? 'rush' : 'search');
        this.way = [];
      }
      return;
    }
    // a hand-over is a move like everybody else's: the fight runs it
    if (f.state === 'wind' || f.state === 'strike' || f.state === 'recover' || f.state === 'stagger') {
      turnHead(0, 12);
      return;
    }
    f.awake = false;
    if (f.state !== 'idle') game.fight.set(boss, 'idle');
    boss.person.browAngry = this.mind === 'chase' || this.mind === 'rush' ? 1 : this.mind === 'odd' ? 0.4 : 0;
    this.talk -= dt;
    switch (this.mind) {
      case 'putt':
        // side on to the aisle, the ball goes toward the player's desk
        boss.yaw = 0;
        stand(boss, dt);
        if (!this.started) this.t = 0;
        else if (this.t > 0.5 && !this.ball) this.putt();
        else if (this.t > 2.0) this.set('up');
        break;
      case 'up':
        faceTo(boss, p.x, p.y, dt, 9);
        this.club.visible = false;
        if (this.t > 0.2 && this.talk > 1) {
          this.talk = 0.9;
          game.say(boss, w.hello, 2, 'loud');
        }
        if (near(game, boss) < 5.2 && this.t > 0.6) {
          // right under his nose
          this.pile.visible = true;
          boss.person.own = this.holding;
          this.at.copy(p);
          this.chase();
        } else if (this.t > 1.5) {
          this.pile.visible = true;
          boss.person.own = this.holding;
          this.set('desk');
          this.go(2.9, 0.5);
          game.hint('cone', '칸막이 뒤로 숨기', { dur: 5 });
        }
        break;
      case 'desk':
        turnHead(Math.sin(this.t * 1.1) * 0.25);
        if (stroll(boss, this.way, 1.95, dt)) {
          faceTo(boss, 1.7, 1.8, dt, 5);
          if (!boss.data.there) {
            boss.data.there = this.t;
            this.talk = 5;
            game.say(boss, w.gone, 2.2, 'loud');
          } else if (this.t - boss.data.there > 2.1) {
            // then he must be at the door
            this.leg = 1;
            this.wander();
          }
        }
        break;
      case 'round':
        turnHead(Math.sin(this.t * 0.9 + 1) * 0.42);
        if (stroll(boss, this.way, (this.brisk ? 2.7 : 1.75) + this.anger * 0.1 + (game.late ? 0.5 : 0), dt)) {
          this.brisk = false;
          this.set('pause');
        }
        if (this.talk <= 0 && near(game, boss) < 13) {
          this.talk = 7 + rng() * 4;
          game.say(boss, pick(rng, w.round), 2.2);
        }
        break;
      case 'pause':
        stand(boss, dt);
        turnHead(Math.sin(this.t * 2.1) * 0.95, 4);
        if (this.t > 1.7) this.wander();
        break;
      case 'odd':
        stand(boss, dt);
        turnHead(0, 9);
        faceTo(boss, this.at.x, this.at.y, dt, 5);
        if (this.t > 1.5) {
          this.set('check');
          this.go(this.at.x, this.at.y);
        }
        break;
      case 'check':
      case 'search':
        if (stroll(boss, this.way, this.mind === 'search' ? 2.5 : 2.1, dt)) {
          if (!boss.data.there) boss.data.there = this.t;
          const q = this.t - boss.data.there;
          turnHead(Math.sin(q * 2.3) * 1.15, 5);
          if (q > 2.9) this.wander();
        } else turnHead(0);
        break;
      case 'chase':
      case 'rush': {
        turnHead(0, 12);
        this.plan -= dt;
        if (this.unseen < 0.6) this.at.copy(p);
        else if (this.mind === 'rush' && this.unseen > 1.5) this.at.set(34.9, 0.5);
        if (this.plan <= 0) {
          this.plan = 0.22;
          this.go(this.at.x, this.at.y);
        }
        const v = (this.mind === 'rush' ? 4.7 : 4.3) + this.anger * 0.15 + (game.late ? 0.35 : 0);
        const there = stroll(boss, this.way, v, dt, 12);
        if (near(game, boss) < 1.55 && this.unseen < 0.3 && !game.body.safe && this.lidWant === 0) {
          faceTo(boss, p.x, p.y, 1, 60);
          game.fight.go(boss, 'hand', true);
          break;
        }
        if (this.mind === 'chase' && (this.unseen > 2.4 || (there && this.unseen > 0.8))) {
          this.eye.gauge = 0.3;
          this.set('search');
          this.go(this.at.x, this.at.y);
          game.say(boss, pick(rng, w.lost), 1.8);
        }
        break;
      }
      default:
        stand(boss, dt);
        break;
    }
  }

  private readonly holding: NonNullable<Npc['person']['own']> = (p) => {
    const s = this.boss.f?.state;
    if (!this.pile.visible || s === 'wind' || s === 'strike') return;
    hand(p, 'L', 1, 0.14, 0.86, 0.28);
    hand(p, 'R', 1, -0.14, 0.86, 0.28);
  };

  /** After the empty chair he is in a hurry. */
  private brisk = false;
  /** The next stretch of his round: to the door, and back to about where there is somebody to miss. */
  private wander(): void {
    const { game, boss } = this;
    const p = game.player.pos;
    const b = boss.pos;
    this.brisk = !boss.data.went;
    boss.data.went = 1;
    const back = clamp(p.x - 1.5, CROSS[1], CROSS[4]);
    if (this.leg > 0 && b.x > CROSS[4] + 3) this.leg = -1;
    else if (this.leg < 0 && b.x < back + 2) this.leg = 1;
    // one crossing or two at a time, in any lane but seldom straight at the player
    const ahead = CROSS.filter((x) => (x - b.x) * this.leg > 3 && (x - b.x) * this.leg < (this.brisk ? 30 : 14.5));
    const x = ahead.length > 0 ? ahead[this.brisk ? ahead.length - 1 : Math.floor(game.rng() * ahead.length)] : CROSS[4];
    let z = LANES[1];
    let top = -1;
    for (const q of LANES) {
      const k = (0.4 + game.rng()) * (Math.abs(q - p.y) < 1.5 && Math.abs(x - p.x) < 5 ? 0.4 : 1) * (Math.abs(q - b.y) < 1 ? 0.7 : 1);
      if (k > top) {
        top = k;
        z = q;
      }
    }
    this.set('round');
    this.go(x, z);
  }

  // ---------------------------------------------------------------- a talk

  private caught(): void {
    const { game, zone, boss } = this;
    game.stat('seen');
    this.set('off');
    this.lidWant = 1;
    paperBurst(game, spot(boss, 0, 1.2, 0.6), this.room, 9);
    game.audio.bagDrop(1);
    game.fight.screen.sheet('#fbf8ee', zone.words.pile, '내일 아침까지', 1.1);
    game.later(420, () => {
      game.banner('잡혔다', `${zone.words.pile} 하나 추가, 20분 지남`);
      game.addMinutes(20);
    });
    game.later(1250, () => {
      // back to where nobody was looking
      const from = Math.max(1.7, this.farthest - 1.2);
      const s = SAFE.filter(([x]) => x <= from).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0] ?? SAFE[0];
      game.placePlayer(this.room, s[0], s[1], Math.PI / 2);
      this.farthest = s[0];
      const far: [number, number] = s[0] < 15 ? [CROSS[3], LANES[1]] : this.open ? [CROSS[3], LANES[2]] : [CROSS[1], LANES[1]];
      boss.pos.set(far[0], far[1]);
      game.fight.set(boss, 'idle');
      this.eye.gauge = 0;
      this.unseen = 9;
      this.lidWant = 0;
      this.pile.visible = true;
      if (this.open) this.set('rush');
      else this.wander();
      if (this.snitch) this.snitch.eye.gauge = 0;
    });
  }

  // ---------------------------------------------------------------- everybody else

  private others(dt: number): void {
    const { game, zone } = this;
    const p = game.player.pos;
    const w = zone.words;
    // ---- in the way with a stack of paper
    const m = this.mate;
    if (m && m.state === 'stand' && !m.resolved) {
      const d = near(game, m);
      faceTo(m, p.x, p.y, dt, 6);
      if (d < 3.4 && d > 1.4 && this.started) {
        m.pos.x += Math.sin(m.yaw) * dt * 0.9;
        m.pos.y += Math.cos(m.yaw) * dt * 0.9;
        m.person.walkAmount = 0.5;
        m.person.walkPhase += dt * 5;
      } else stand(m, dt);
      m.data.say = (m.data.say ?? 2.6) - dt;
      if (m.data.say <= 0 && d < 4) {
        m.data.say = 2.6;
        m.data.k = ((m.data.k ?? 0) + 1) % w.mateLines.length;
        game.say(m, w.mateLines[m.data.k], 1.8, 'loud');
      }
    } else if (m && m.state === 'flying' && !m.data.burst) {
      m.data.burst = 1;
      for (const o of [...m.person.chest.children]) if (o instanceof THREE.Mesh) o.removeFromParent();
      m.person.own = null;
      paperBurst(game, spot(m, 0, 1.2, 0), this.room, 26, Math.sin(game.camYaw), Math.cos(game.camYaw));
    }
    // ---- the boxes
    const c = this.carrier;
    if (c) {
      if (c.n.state === 'stand' && c.load) {
        if (c.way.length === 0) {
          const round: [number, number][] = [[29.2, 5.3], [29.2, 0.45], [10.73, 0.45], [10.73, 5.3]];
          const [x, z] = round[c.leg % 4];
          c.leg += 1;
          c.way = this.grid.path(c.n.pos.x, c.n.pos.y, x, z);
        }
        stroll(c.n, c.way, 1.15, dt);
      } else if (c.load && c.n.state === 'flying') {
        const o = c.load;
        c.load = null;
        c.n.person.own = null;
        game.fight.bits.drop(o, this.room, { v: [0, 3, 0], spin: [3, 1, 2], stay: 8, rest: 0.25, flat: [0, 0], bounce: 0.2, onLand: () => game.audio.bagDrop(1.3) });
        this.noise(c.n.pos.x, c.n.pos.y, 16);
      }
    }
    // ---- asleep, until somebody runs past
    const z = this.sleeper;
    if (z && z.state === 'seated') {
      const d = near(game, z);
      if (this.woken <= 0) {
        z.data.zz = (z.data.zz ?? 1) - dt;
        if (z.data.zz <= 0 && d < 9) {
          z.data.zz = 3;
          game.say(z, 'zz', 1.6, 'think');
        }
        if (d < 2.6 && game.body.vel.length() > 4.2) {
          this.woken = 6;
          z.person.headDown = 0;
          z.person.lidOpen = 1;
          game.say(z, '저 안 잤습니다', 2, 'loud');
          game.audio.gasp();
          this.noise(z.pos.x, 5.3, 30);
        }
      } else {
        this.woken -= dt;
        if (this.woken <= 0) {
          z.person.headDown = 0.95;
          z.person.lidOpen = 0;
        }
      }
    }
    this.keyboard(dt);
    this.tell(dt);
    this.heads(dt);
    this.meeting(dt);
    // ---- the rest know very well what is going on
    this.chat -= dt;
    for (const n of this.crew) {
      if (n.state !== 'seated' || !n.person.sitting) continue;
      const d = near(game, n);
      if (d < 4.5) {
        game.lookAt(n, p, 0.9);
        n.person.worry = 0.6;
        if (this.chat <= 0 && d < 3.2) {
          this.chat = 7;
          game.say(n, pick(() => game.rng(), ['가?', '좋겠다', '나도 데려가', '고개 숙여', '부럽다']), 1.5);
        }
      } else n.person.gaze.set(0, -0.5);
    }
  }

  /** Up over the screens to see who is leaving, one or two at a time, and down again. */
  private heads(dt: number): void {
    const { game, zone } = this;
    const { body } = game;
    const p = body.pos;
    for (const q of [...this.peeps]) {
      const { n, eye } = q;
      q.t += dt;
      const gone = n.state !== 'seated';
      const over = q.told ? q.t > 1.9 : q.t > 2.5;
      if (gone || over || this.open) {
        this.peeps.splice(this.peeps.indexOf(q), 1);
        eye.on = false;
        eye.gauge = 0;
        this.spare.push(eye);
        n.data.rest = 5;
        n.person.gunUp = 0;
        if (!gone && !this.open) {
          n.person.sitting = true;
          if (n.seat) n.yaw = n.seat.yaw;
        }
        continue;
      }
      eye.x = n.pos.x;
      eye.z = n.pos.y;
      if (!q.told) {
        n.yaw = lerpAngle(n.yaw, q.yaw + Math.sin(q.t * 2.2) * 0.4, 1 - Math.exp(-dt * 9));
        eye.yaw = n.yaw;
        const seen = q.t > 0.45 && this.lidWant === 0 && !this.meet?.on.length && eye.sees(this.boxes(), p.x, p.y, body.y, body.move === 'slide');
        eye.gauge = clamp(eye.gauge + (seen ? dt / (0.5 + near(game, n) * 0.09) : -dt), 0, 1);
        if (eye.gauge >= 1) {
          q.told = true;
          q.t = 0;
          n.yaw = Math.atan2(p.x - n.pos.x, p.y - n.pos.y);
          eye.yaw = n.yaw;
          n.person.gunUp = 1;
          game.say(n, pick(() => game.rng(), zone.words.heads2), 1.9, 'loud');
          game.audio.synth('tell', told, pan(game, n));
          this.alarm(p.x, p.y);
        }
      }
    }
    for (const n of this.crew) if (n.data.rest > 0) n.data.rest -= dt;
    // ---- who is next: somebody ahead, sooner when heels are heard
    if (this.open || this.mind === 'putt' || this.mind === 'up' || this.all < 8) return;
    const loudly = body.move === 'walk' && body.vel.length() > 4.2;
    this.peepT -= dt * (loudly ? 2.4 : 1);
    if (this.peepT > 0 || this.spare.length === 0) return;
    let best: Npc | null = null;
    let top = 0;
    for (const n of this.crew) {
      if (n.state !== 'seated' || !n.person.sitting || n.data.rest > 0) continue;
      const d = near(game, n);
      if (d < 2.4 || d > 9) continue;
      const k = (0.4 + game.rng()) * (n.pos.x > p.x - 0.5 ? 1.6 : 0.6) * (1.2 - d / 12);
      if (k > top) {
        top = k;
        best = n;
      }
    }
    if (!best) {
      this.peepT = 0.5;
      return;
    }
    this.peepT = 2.3 + game.rng() * 1.6;
    const eye = this.spare.pop()!;
    const yaw = Math.atan2(p.x - best.pos.x, p.y - best.pos.y) + (game.rng() - 0.5) * 0.9;
    eye.on = true;
    eye.gauge = 0;
    best.person.sitting = false;
    best.yaw = yaw;
    this.peeps.push({ n: best, eye, t: 0, yaw, told: false });
    game.audio.synth('chairup', (s) => {
      s.tone(620 * s.pitch(0.15), 0.12, 'triangle', 0.12, 980);
      s.noise(0.05, 1800, 2, 0.1, 'bandpass', 0.05);
    }, pan(game, best));
    game.hint('heads', '불빛 피하기', { dur: 4 });
  }

  /** Somebody has called out where the player is. */
  private alarm(x: number, z: number): void {
    if (this.mind === 'putt' || this.mind === 'up' || this.mind === 'chase' || this.mind === 'stars' || this.mind === 'rush' || this.mind === 'off') return;
    this.at.set(x, z);
    this.set('check');
    this.go(x, z);
    this.game.fx.pop('!', this.game.headPos(this.boss), 'small', 1.4);
  }

  /** Five minutes. The table comes out of nowhere, the others with it, and the clock runs. */
  private meeting(dt: number): void {
    const { game, zone } = this;
    const q = this.meet;
    if (!q) return;
    const { n } = q;
    const held = game.fight.holder === n;
    if (n.state === 'stand' && !n.f?.awake && !held) {
      if (q.way.length === 0) {
        const at = [[16.95, -4.15], [16.95, 5.3]][q.leg % 2];
        q.leg += 1;
        q.way = this.grid.path(n.pos.x, n.pos.y, at[0], at[1]);
      }
      stroll(n, q.way, 1.0, dt);
    }
    if (held && q.on.length === 0) {
      q.t = 0;
      const p = game.player.pos;
      const fx = Math.sin(game.camYaw);
      const fz = Math.cos(game.camYaw);
      const put = (id: 'table' | 'board', a: number, d: number): void => {
        const o = zone.world.thing(id);
        o.position.set(p.x + Math.sin(game.camYaw + a) * d, 0, p.y + Math.cos(game.camYaw + a) * d);
        o.rotation.y = Math.atan2(p.x - o.position.x, p.y - o.position.z);
        zone.world.group.add(o);
        game.fx.puff(o.position.clone().setY(0.6), 8);
        q.on.push(o);
      };
      put('table', 0, 1.15);
      put('board', -0.52, 2.5);
      for (const [i, a] of [0.62, 0.05].entries()) {
        const x = p.x + Math.sin(game.camYaw + a) * 2.0;
        const z = p.y + Math.cos(game.camYaw + a) * 2.0;
        const m = game.spawnNpc('none', { ...game.randomLook('stand'), outfit: 'suit', phone: false, backpack: undefined, scarf: undefined, mask: false }, x, z, Math.atan2(p.x - x, p.y - z), this.room, zone);
        m.state = 'stand';
        q.who.push(m);
        game.later(300 + i * 1300, () => {
          if (q.on.length) game.say(m, ['근황부터 할까요', '다음 회의 언제 할까요'][i], 1.8);
        });
      }
      void fx;
      void fz;
      game.audio.debris();
      game.banner('회의 시작', '5분만');
    } else if (held) {
      const k = Math.floor(q.t / 0.8);
      q.t += dt;
      if (Math.floor(q.t / 0.8) !== k) {
        game.addMinutes(5);
        game.fx.pop('+5분', game.headPos(n), 'hit', 1);
        game.audio.tick();
      }
      // a meeting is work: nothing wrong with that
      if (!q.said && near(game, this.boss) < 8) {
        q.said = true;
        game.say(this.boss, '회의하나 좋지', 2);
      }
    } else if (q.on.length > 0) {
      // over, all of it
      const p = game.player.pos;
      for (const o of q.on) {
        const dx = o.position.x - p.x;
        const dz = o.position.z - p.y;
        const l = Math.hypot(dx, dz) || 1;
        game.fight.bits.drop(o, this.room, { v: [(dx / l) * 4, 4.6, (dz / l) * 4], spin: [5, 2, 3], stay: 3, rest: 0.1, bounce: 0.2 });
      }
      for (const m of q.who) {
        const dx = m.pos.x - p.x;
        const dz = m.pos.y - p.y;
        const l = Math.hypot(dx, dz) || 1;
        if (m.state === 'stand') game.strike(m, { kind: 'thrown', dx: dx / l, dz: dz / l, dmg: 9 }, 0.8);
        game.later(2600, () => game.removeNpc(m));
      }
      q.on.length = 0;
      q.who.length = 0;
      game.audio.clang(1);
      paperBurst(game, new THREE.Vector3(p.x, 1.2, p.y), this.room, 14);
    }
  }

  private putt(): void {
    const { game } = this;
    const o = makeProp('golfball');
    o.scale.setScalar(1.7);
    game.scene.add(o);
    this.ball = { o, t: 0 };
    this.props.push(o);
    game.audio.synth('putt', (s) => {
      s.tone(1500, 0.05, 'triangle', 0.3, 900);
      s.noise(1.6, 420, 1.4, 0.05, 'bandpass', 0.04);
    });
  }

  /** The enter key with a fist: every time a ring runs over the floor. */
  private keyboard(dt: number): void {
    const { game } = this;
    const k = this.typist;
    if (!k || k.n.state !== 'seated') return;
    const n = k.n;
    const d = near(game, n);
    k.t -= dt;
    n.person.own ??= (p, t) => {
      const u = Math.max(0, Math.sin(t * 22)) * 0.05;
      const slam = clamp(1 - k.t * 2.2, 0, 1);
      hand(p, 'L', 1, 0.12, 0.72 + u, 0.36);
      hand(p, 'R', 1, -0.12, 0.77 - u + slam * 0.55, 0.36 - slam * 0.12);
    };
    if (d > 9) return;
    if (Math.floor(k.t * 11) !== Math.floor((k.t + dt) * 11) && k.t > 0.5) game.audio.synth('keys', (s) => s.noise(0.02, 2600 * s.pitch(0.3), 2.5, 0.22 * loud(game, n, 9)), pan(game, n));
    if (k.t > 0) return;
    k.t = 2.7;
    const v = loud(game, n, 9);
    game.audio.synth('enter', (s) => {
      s.noise(0.07, 1200, 1, 0.8 * v);
      s.tone(140, 0.14, 'square', 0.3 * v, 60);
    }, pan(game, n));
    game.fx.pop('엔터', game.headPos(n), 'hit', 0.9);
    game.feel.addTrauma(0.12 * v);
    for (let i = 0; i < 3; i += 1) {
      const o = makeProp('keycap');
      o.position.copy(spot(n, 0.1 * (i - 1), 0.85, 0.55));
      game.fight.bits.drop(o, this.room, { v: [game.rng() * 3 - 1.5, 3 + game.rng() * 2, game.rng() * 3 - 1.5], stay: 4, rest: 0.03 });
    }
    game.fight.shock(n, 5.2, 4.6, 7, '#9fd0ff');
  }

  /** Looks for somebody to tell on. */
  private tell(dt: number): void {
    const { game, zone } = this;
    const q = this.snitch;
    if (!q) return;
    const n = q.n;
    const e = q.eye;
    q.t += dt;
    q.cool -= dt;
    const on = n.state === 'stand' && !n.resolved && !this.open;
    e.on = on && q.cool < 4;
    e.x = n.pos.x;
    e.z = n.pos.y;
    if (!on) {
      e.gauge = 0;
      return;
    }
    q.yaw = -Math.PI / 2 + Math.sin(q.t * 0.62) * 1.25;
    if (e.gauge > 0.2) q.yaw = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
    n.yaw = lerpAngle(n.yaw, q.yaw, 1 - Math.exp(-dt * 5));
    e.yaw = n.yaw;
    const { body } = game;
    const seen = this.lidWant === 0 && e.sees(this.boxes(), body.pos.x, body.pos.y, body.y, body.move === 'slide');
    e.gauge = clamp(e.gauge + (seen && q.cool < 3 ? dt * 1.5 : -dt * 0.8), 0, 1);
    if (e.gauge < 1) return;
    e.gauge = 0;
    q.cool = 7;
    n.person.gunUp = 1;
    game.later(1400, () => void (n.person.gunUp = 0));
    game.say(n, pick(() => game.rng(), zone.words.snitch), 2.2, 'loud');
    game.audio.synth('tell', told);
    this.at.copy(body.pos);
    if (this.mind !== 'stars' && this.mind !== 'chase' && this.mind !== 'putt' && this.mind !== 'up' && this.mind !== 'off') this.chase();
  }

  npc(n: Npc): void {
    if (n === this.sleeper && n.state === 'flying') this.sleeper = null;
  }

  comply(n: Npc): void {
    const { game } = this;
    if (n === this.mate) {
      game.say(n, '내일 할게요', 1.6);
      n.target = new THREE.Vector2(4.15, -4.2);
      n.state = 'walk';
    } else if (n === this.snitch?.n) game.say(n, '아무 말도 안 했어요', 1.8);
    else if (n === this.typist?.n) game.say(n, '살살 칠게요', 1.6);
  }

  animate(dt: number): void {
    const boxes = this.boxes();
    this.eye.draw(boxes, dt);
    this.snitch?.eye.draw(boxes, dt);
    for (const q of this.peeps) q.eye.draw(boxes, dt);
    for (const e of this.spare) e.draw(boxes, dt);
    const b = this.ball;
    if (b && b.t < 2.4) {
      // past the paper cup, as always, and on to the player's feet
      b.t += dt;
      const k = 1 - (1 - Math.min(1, b.t / 2.4)) ** 2.2;
      b.o.position.set(10.1 - k * 7.3, 0.075, 0.3 + k * 0.35);
      b.o.rotation.z = k * 60;
    }
  }

  shadows(put: ShadowPut): void {
    if (this.ball) put(this.ball.o.position.x, 0, this.ball.o.position.z, 0.1, 0, 0.5);
    if (this.snack) put(28.4, 1.0, -6.35, 0.2, 0.1, 0.5);
    if (this.trophy) put(10.62, 0.77, -7.2, 0.14, 0, 0.5);
  }

  entered(_from: Room, to: Room): void {
    if (to !== this.zone.world.rooms.hA) return;
    this.zone.next(this.game, 'chair');
  }

  lost(): [string, string[]] {
    const n = this.game.stats.seen;
    return ['오늘도 야근', n > 0 ? [`${this.zone.words.pile} ${n}개 추가`, '저녁은 김밥'] : ['저녁은 김밥']];
  }

  objective(): string {
    if (this.mind === 'chase') return `${this.zone.words.boss} 따돌리기`;
    if (this.card) return `${this.zone.words.room} 책상에서 ${this.zone.words.card} 가져오기`;
    return this.open ? '문으로' : '들키지 않고 출퇴근 기록기까지';
  }

  private trail: THREE.Vector2[] = [];
  private trailT = 0;
  /** Not through the walls: from corner to corner, as he would walk. */
  lead(way: Way): number {
    const { game } = this;
    const p = game.player.pos;
    const [x, z] = this.goal()!;
    if (game.time > this.trailT) {
      this.trailT = game.time + 0.35;
      this.trail = this.grid.path(p.x, p.y, x, z);
    }
    let left = 0;
    let [ax, az] = [p.x, p.y];
    let to: THREE.Vector2 | null = null;
    for (const q of this.trail) {
      left += Math.hypot(q.x - ax, q.y - az);
      [ax, az] = [q.x, q.y];
      // the first one is as far as can be seen from here; the one after it only once they stand there
      if (!to && Math.hypot(q.x - p.x, q.y - p.y) > 0.6) to = q;
    }
    if (to && left - Math.hypot(to.x - p.x, to.y - p.y) > 1) way.at.set(to.x, 1.7, to.y);
    else if (this.card) way.at.set(CARD[0], 1.65, -7.1);
    else if (this.open) way.at.set(x, 1.9, z);
    else {
      way.at.set(35.45, 2.05, 2.45);
      way.look = 1.25;
    }
    way.id = this.card ? 1 : this.open ? 3 : 2;
    way.left = left;
    way.near = 0.9;
    way.keep = 99;
    return this.open ? 5 : game.touch ? 7 : 11;
  }
  goal(): [number, number, number?] | null {
    if (this.card) return [CARD[0], CARD[1]];
    return this.open ? [36.8, 0.5] : [34.6, 2.0];
  }

  ask(what: string, x: number, z: number): unknown {
    if (what === 'way') return this.grid.path(this.game.player.pos.x, this.game.player.pos.y, x, z).map((v) => [v.x, v.y]);
    if (what === 'free') return this.grid.free(x, z);
    // is that place in his light, and could he see it at all if he turned round
    const { eye } = this;
    const { half, range } = eye;
    const lit = eye.on && eye.sees(this.boxes(), x, z, 0, false);
    eye.half = Math.PI;
    eye.range = 14;
    const line = eye.sees(this.boxes(), x, z, 0, false);
    eye.half = half;
    eye.range = range;
    const others = [...this.peeps.map((q) => q.eye), ...(this.snitch ? [this.snitch.eye] : [])].some((e) => e.sees(this.boxes(), x, z, 0, false));
    return [lit || others, line];
  }

  debug(): Record<string, unknown> {
    const b = this.boss;
    const m = this.mate;
    return {
      mate: m && m.state === 'stand' && !m.resolved ? [m.pos.x, m.pos.y] : null, snitch: this.snitch?.n.state === 'stand' ? [this.snitch.n.pos.x, this.snitch.n.pos.y, this.snitch.n.yaw] : null,
      mind: this.mind, gauge: +this.eye.gauge.toFixed(2), boss: [+b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +(b.yaw + this.head).toFixed(2)], open: this.open, caught: this.game.stats.seen, hits: this.hits,
      tell: +(this.snitch?.eye.gauge ?? 0).toFixed(2), on: this.eye.on, bst: b.state,
    };
  }

  dispose(): void {
    this.eye.group.removeFromParent();
    this.snitch?.eye.group.removeFromParent();
    for (const e of [...this.spare, ...this.peeps.map((q) => q.eye)]) e.group.removeFromParent();
    for (const o of [...this.props, ...(this.meet?.on ?? [])]) o.removeFromParent();
    this.gauge.drop();
    this.snack?.removeFromParent();
    this.card?.removeFromParent();
    this.trophy?.removeFromParent();
    this.game.audio.drone('watched', 0, 300);
    this.game.doze(0);
    for (const b of this.kicked) b.onKick = undefined;
    for (const s of this.room.seats) s.reserved = false;
    for (const n of [...this.game.npcs]) if (n.room === this.room) this.game.removeNpc(n);
  }
}
