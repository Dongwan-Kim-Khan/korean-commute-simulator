import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { makeProp } from '../../entities/Props';
import { Sink, softBox, TOY } from '../../entities/Toy';
import { hand, spot } from '../../game/cast/kit';
import type { Drive, GameApi, ShadowPut } from '../../game/zone';
import { spawnVillain, type VillainId } from '../../game/villains';
import type { ThingId, Way } from '../../world/OfficeWorld';
import { clamp, paperBurst, Part, spawnBoss, type Keys, type Tuesday } from './kit';
import { aboard } from './Lift';
import { pick } from './words';

/**
 * The corridor on an office chair: 147 m, four bends, everything offices leave standing in corridors. Simple
 * arithmetic on (s, u): s metres along the way, u to the right of its middle. The boss has a better chair.
 */
type Act = 'hard' | 'light' | 'burst' | 'ramp' | 'wet' | 'none';
const KIND: Partial<Record<ThingId, { hs: number; hu: number; h: number; act: Act; shade: number }>> = {
  wet: { hs: 0.2, hu: 0.2, h: 0.6, act: 'wet', shade: 0.25 },
  cooler: { hs: 0.2, hu: 0.2, h: 1.4, act: 'hard', shade: 0.35 },
  copier: { hs: 0.34, hu: 0.36, h: 1.2, act: 'hard', shade: 0.6 },
  parcels: { hs: 0.62, hu: 0.62, h: 1.2, act: 'burst', shade: 0.8 },
  box: { hs: 0.26, hu: 0.24, h: 0.36, act: 'light', shade: 0.35 },
  box2: { hs: 0.22, hu: 0.2, h: 0.3, act: 'light', shade: 0.3 },
  mopcart: { hs: 0.5, hu: 0.3, h: 1.1, act: 'hard', shade: 0.55 },
  ladder: { hs: 0.45, hu: 0.26, h: 1.6, act: 'hard', shade: 0.45 },
  chair2: { hs: 0.28, hu: 0.28, h: 1.0, act: 'light', shade: 0.4 },
  ramp: { hs: 1.4, hu: 0.72, h: 0.62, act: 'ramp', shade: 0.8 },
};
interface Thing {
  id: ThingId;
  s: number;
  u: number;
  mesh: THREE.Group;
  act: Act;
  hs: number;
  hu: number;
  h: number;
  shade: number;
  done: boolean;
  vel: THREE.Vector3 | null;
  spin: number;
}
type Put = [ThingId, number, number, number?];
/** What stands in the corridor: thing, metres along, to the right, turned. */
const COURSE: Put[] = [
  // by the offices
  ['chair2', 12.5, 1.2, 0.8], ['wet', 17.5, -0.3], ['box', 22.5, 1.1], ['box2', 23.2, 1.3],
  // the glass bridge
  ['copier', 41, -1.2, 0.3], ['ramp', 48, 0.7], ['box', 51.5, -0.9], ['box2', 51.8, 0.6], ['box', 52.1, 1.4], ['cooler', 57, 1.35],
  // half finished
  ['ladder', 76.5, 0.9, 0.4], ['parcels', 81.5, -1.1], ['mopcart', 88, 0.9, 1.3], ['wet', 90.5, -0.8], ['ladder', 95, -0.8, 1.2],
  // where the parcels go
  ['parcels', 108.5, 0.2], ['box', 111.5, -0.6], ['parcels', 114.5, 1.1], ['parcels', 118, -0.9], ['copier', 122.5, 0.9, 2.2],
  // the last few metres
  ['wet', 134.5, 0.1],
];
/** Wet floor: from, to. */
const WET: [number, number][] = [[18, 24], [90.8, 97], [134.8, 141]];

type Walk = 'tray' | 'phone' | 'chat' | 'row' | 'boxes';
/** Who is in the way: doing what, where, going which way (m/s along the corridor, - = toward the player). */
const FOLK: [Walk, number, number, number][] = [
  ['tray', 19.5, 0.8, -0.8],
  ['phone', 30, -0.6, 0.9],
  ['row', 44, -0.2, 1.0], ['row', 44, 0.6, 1.0], ['row', 44, 1.4, 1.0],
  ['tray', 59, -0.6, -0.9],
  ['phone', 72.5, -0.3, -0.7],
  ['chat', 85, 0.9, 0], ['chat', 85.6, 0.2, 0],
  ['tray', 100, 0.6, -0.8],
  ['boxes', 112.5, 0.9, 0.7],
  ['row', 127, -0.8, 1.1], ['row', 127, 0, 1.1], ['row', 127, 0.8, 1.1],
  ['tray', 139, -0.6, -0.6],
];
const WHO: Record<Walk, VillainId> = { tray: 'coffee', phone: 'hallcall', chat: 'smalltalk', row: 'threewide', boxes: 'coffee' };

interface Walker {
  n: Npc;
  kind: Walk;
  s: number;
  u: number;
  v: number;
  t: number;
  load: THREE.Object3D | null;
  out: boolean;
}
interface Rival {
  n: Npc;
  ride: THREE.Group;
  s: number;
  u: number;
  v: number;
  w: number;
  t: number;
  side: 1 | -1;
  state: 'come' | 'side' | 'wind' | 'bump' | 'back' | 'spin';
  hit: boolean;
  turn: number;
}

const G = 14;
const HOP = 4.3;
const LIM = 1.52;
const BASE = 5.6;
const KEYS: Keys = [['A D', '방향'], ['W', '더 빨리'], ['S', '천천히'], ['Space', '뛰어넘기'], ['클릭', '발로 밀기']];

export class Chair extends Part {
  private readonly here: Way = { x: 0, z: 0, yaw: 0, bend: 0, leg: 0 };
  private readonly there: Way = { x: 0, z: 0, yaw: 0, bend: 0, leg: 0 };
  private readonly seat = new THREE.Group();
  private readonly things: Thing[] = [];
  private readonly folk: Walker[] = [];
  private boss: Rival | null = null;
  private riding = false;
  private over = false;
  private s = 0;
  private u = 0;
  private v = 0;
  private w = 0;
  private y = 0;
  private vy = 0;
  private off = false;
  private air = 0;
  private safe = 0;
  private slip = 0;
  private push = 0;
  private t = 0;
  private heading = Math.PI / 2;
  private spin = 0;
  private lookYaw = 0;
  private lookPitch = 0;
  private idle = 9;
  private lastYaw = 0;
  private lastPitch = 0;
  private glance = 0;
  private glanceNow = 0;
  private sinceHit = 9;
  private rowHits = 0;
  private rowT = 0;
  private squeak = 0;

  constructor(game: GameApi, zone: Tuesday) {
    super(game, zone);
    const w = zone.world;
    w.show('hall', 'f9');
    w.gateWant = 1;
    w.gate = Math.max(w.gate, 0.9);
    w.doorWant = 1;
    w.door = 1;
    // the player's chair: a little larger than life, the arms of it at the edge of the view
    const c = w.thing('chair');
    c.scale.setScalar(1.22);
    c.position.set(-0.1, 0, 0);
    this.seat.add(c, knees());
    w.group.add(this.seat);
    this.place(this.seat, 2.4, 0, 0);
    this.furnish();
    this.people();
  }

  keys(): Keys | null {
    return this.riding ? KEYS : null;
  }

  lost(): [string, string[]] {
    return ['복도에서 멈춤', ['의자 바퀴가 하나 빠졌다', `엘리베이터까지 ${this.left} m`]];
  }

  // ---------------------------------------------------------------- what is there

  /** Puts a thing at (s, u), its +x along the way. */
  private place(o: THREE.Object3D, s: number, u: number, turn: number, y = 0): void {
    const q = this.zone.world.way(s, u, this.there);
    o.position.set(q.x, y, q.z);
    o.rotation.y = q.yaw - Math.PI / 2 + turn;
  }

  private furnish(): void {
    const w = this.zone.world;
    for (const [id, s, u, turn] of COURSE) {
      const k = KIND[id]!;
      const mesh = w.thing(id);
      w.group.add(mesh);
      this.place(mesh, s, u, turn ?? 0);
      this.things.push({ id, s, u, mesh, act: k.act, hs: k.hs, hu: k.hu, h: k.h, shade: k.shade, done: false, vel: null, spin: 0 });
    }
  }

  private people(): void {
    const { game, zone } = this;
    for (const [kind, s, u, v] of FOLK) {
      const q = zone.world.way(s, u, this.there);
      const n = spawnVillain(game, zone, WHO[kind], zone.world.hallAt(q.x, q.z), q.x, q.z, { sight: 0, bare: true, lines: [], yaw: q.yaw + (v < 0 ? Math.PI : 0) });
      n.f = null;
      n.state = 'stand';
      const r: Walker = { n, kind, s, u, v, t: game.rng() * 3, load: null, out: false };
      if (kind === 'tray') r.load = this.tray(n);
      else if (kind === 'phone') n.person.phoneUp = true;
      else if (kind === 'boxes') {
        const m = makeProp('cartons');
        m.position.set(0, 0.2, 0.36);
        n.person.chest.add(m);
        n.person.own = (p) => {
          if (m.parent !== n.person.chest) return;
          hand(p, 'L', 1, 0.2, 0.74, 0.3);
          hand(p, 'R', 1, -0.2, 0.74, 0.3);
        };
        r.load = m;
      }
      this.folk.push(r);
    }
  }

  /** Six coffees for the meeting. */
  private tray(n: Npc): THREE.Object3D {
    const g = new THREE.Group();
    const m = makeProp('tray');
    g.add(m);
    for (let i = 0; i < 6; i += 1) {
      const c = makeProp('cup');
      c.scale.setScalar(1.7);
      c.position.set(((i % 3) - 1) * 0.17, 0.11, (Math.floor(i / 3) - 0.5) * 0.18);
      g.add(c);
    }
    g.position.set(0, 0.28, 0.42);
    n.person.chest.add(g);
    n.person.own = (p) => {
      if (g.parent !== n.person.chest) return;
      hand(p, 'L', 1, 0.24, 0.84, 0.36);
      hand(p, 'R', 1, -0.24, 0.84, 0.36);
    };
    return g;
  }

  // ---------------------------------------------------------------- on it

  begin(): void {
    this.game.checkpoint('corridor');
    this.game.hint('chair', '의자에 올라타기', { dur: 4 });
  }

  private mount(): void {
    const { game, zone } = this;
    this.riding = true;
    this.s = 2.4;
    this.u = 0;
    this.v = 5;
    this.t = 0;
    this.heading = Math.PI / 2;
    this.lastYaw = game.camYaw;
    this.lastPitch = game.camPitch;
    this.lookYaw = 0;
    this.lookPitch = 0;
    const q = zone.world.way(this.s, this.u, this.here);
    game.placePlayer(zone.world.hallAt(q.x, q.z), q.x, q.z, Math.PI / 2);
    game.body.rideEye = 1.16;
    game.body.set('ride');
    game.audio.slide();
    game.audio.bounce(0.6);
    game.feel.addTrauma(0.3);
    game.feel.punchFov(5);
    game.banner('의자', '엘리베이터까지');
    game.hint('roll', '{steer} 방향  {hit} 발로 밀기  {jump} 뛰어넘기', { dur: 4.5 });
    game.later(2600, () => this.join());
  }

  drive(dt: number, d: Drive): void {
    const { game, zone } = this;
    if (dt <= 0 || !this.riding) return;
    const w = zone.world;
    this.t += dt;
    this.sinceHit += dt;
    this.push = Math.max(0, this.push - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.rowT = Math.max(0, this.rowT - dt);
    if (this.rowT <= 0) this.rowHits = 0;
    const q = w.way(this.s, 0, this.here);
    // ---- along: feet on the floor, then it rolls out
    const want = this.over ? 9 : BASE + d.y * (d.y > 0 ? 1.7 : 2.6);
    if (this.v < want) this.v = Math.min(want, this.v + dt * (this.v < 4 ? 7 : 3.4));
    else this.v += (want - this.v) * (1 - Math.exp(-dt * 0.75));
    // ---- to the side; a bend throws it outward
    const wet = !this.off && WET.some(([a, b]) => this.s > a && this.s < b);
    this.slip = Math.max(wet ? 0.35 : 0, this.slip - dt);
    const k = this.slip > 0 ? 1.1 : this.off ? 1.2 : 5.5;
    const out = -q.bend * this.v * this.v * 0.2;
    const steer = this.over ? clamp(-this.u, -1, 1) : d.x;
    this.w += (steer * (3.7 + this.v * 0.14) + out - this.w) * (1 - Math.exp(-dt * k));
    this.u += this.w * dt;
    if (Math.abs(this.u) > LIM) {
      const side = Math.sign(this.u);
      if (Math.abs(this.w) > 1.9) {
        game.audio.wallThud(0.6);
        game.feel.addTrauma(0.22);
        game.fx.pop('쿵', this.spotAt(this.s + 1, this.u + side * 0.3, 1.0), 'small', 0.8);
        game.fx.puff(this.spotAt(this.s + 0.4, this.u + side * 0.4, 0.7), 5);
      }
      this.u = side * LIM;
      this.w *= -0.4;
      this.v *= 1 - dt * 1.6;
    }
    this.s += this.v * dt;
    // ---- up and down
    if (!this.off && d.jump) {
      this.off = true;
      this.vy = HOP;
      this.air = 0;
      game.audio.jump();
    }
    if (this.off) {
      this.air += dt;
      this.vy -= G * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.off = false;
        this.y = 0;
        game.audio.land(Math.min(1.2, 0.5 - this.vy * 0.06));
        game.audio.bounce(0.4);
        game.feel.addTrauma(0.24);
        game.feel.kickPitch(0.05);
        game.fx.landDust(this.spotAt(this.s + 0.3, this.u, 0.05), 9, 2);
        this.vy = 0;
      }
    }
    if (!this.over) {
      this.meet();
      this.bowl();
      if (this.s > w.length - 12) this.arrive();
    } else if (this.s > w.length + 2.2) {
      this.land();
      return;
    }
    // ---- the body goes with it
    const g = w.way(this.s, this.u, this.here);
    const b = game.body;
    b.room = w.hallAt(g.x, g.z);
    b.pos.set(g.x, g.z);
    b.vel.set(Math.sin(g.yaw) * this.v, Math.cos(g.yaw) * this.v);
    b.y = this.y;
    b.vy = this.off ? this.vy : 0;
    this.view(dt, g);
    // small wheels on a hard floor
    game.audio.drone('casters', this.off ? 0 : 0.03 + this.v * 0.008, 240 + this.v * 50, { type: 'bandpass', rate: 0.6 + this.v * 0.05, q: 1.1 });
    game.audio.setWind(this.v * 1.1);
    this.squeak -= dt * this.v;
    if (this.squeak <= 0 && !this.off) {
      this.squeak = 7 + game.rng() * 8;
      game.audio.synth('squeak', (s) => s.tone(1900 * s.pitch(0.2), 0.07, 'sine', 0.05, 2600));
    }
  }

  /** Eyes: along the corridor, round the bends a little ahead of the wheels. */
  private view(dt: number, g: Way): void {
    const { game, zone } = this;
    const ahead = zone.world.way(Math.min(this.s + 1.6 + this.v * 0.16, zone.world.length), 0, this.there).yaw;
    const da = Math.atan2(Math.sin(ahead - g.yaw), Math.cos(ahead - g.yaw));
    const h = g.yaw + da * 0.75 - (this.w / Math.max(5, this.v)) * 0.4;
    this.heading += Math.atan2(Math.sin(h - this.heading), Math.cos(h - this.heading)) * (1 - Math.exp(-dt * 7));
    const dy = game.camYaw - this.lastYaw;
    const dp = game.camPitch - this.lastPitch;
    if (Math.abs(dy) > 1e-4 || Math.abs(dp) > 1e-4) {
      this.lookYaw += Math.atan2(Math.sin(dy), Math.cos(dy));
      this.lookPitch += dp;
      this.idle = 0;
    } else this.idle += dt;
    this.lookYaw = clamp(this.lookYaw, -3.1, 3.1);
    this.lookPitch = clamp(this.lookPitch, -0.6, 0.7);
    if (this.idle > 0.55) {
      this.lookYaw *= Math.exp(-dt * 3.2);
      this.lookPitch *= Math.exp(-dt * 3.2);
    }
    this.glanceNow += (this.glance - this.glanceNow) * (1 - Math.exp(-dt * (Math.abs(this.glance) > 0.5 ? 26 : 9)));
    this.glance *= Math.exp(-dt * 7);
    this.spin *= Math.exp(-dt * 4);
    const pitch = 0.1 + this.lookPitch - (this.off ? 0.05 : 0);
    game.aim(this.heading + this.lookYaw + this.spin + this.glanceNow, pitch);
    this.lastYaw = game.camYaw;
    this.lastPitch = game.camPitch;
    game.tilt(clamp(this.w * 0.028 + this.here.bend * this.v * 0.05, -0.14, 0.14) + this.spin * 0.2);
  }

  private spotAt(s: number, u: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
    const q = this.zone.world.way(s, u, this.there);
    return out.set(q.x, y, q.z);
  }

  // ---------------------------------------------------------------- what is in the way

  private meet(): void {
    const { game } = this;
    for (const t of this.things) {
      if (t.done || t.vel) continue;
      const ds = this.s - t.s;
      if (Math.abs(ds) > 3) continue;
      const du = this.u - t.u;
      const at = this.spotAt(t.s, t.u, 0.6);
      if (t.act === 'ramp') {
        if (Math.abs(du) > 1.0 || this.y > 0.9) continue;
        if (ds > -1.4 && ds <= 0.75) this.y = Math.max(this.y, ((ds + 1.4) / 2.2) * 0.62);
        else if (ds > 0.75 && ds < 1.6) {
          t.done = true;
          this.off = true;
          this.air = 0;
          this.vy = 5.4;
          this.v += 1.2;
          game.audio.throwWhoosh(1.1);
          game.feel.punchFov(6);
        }
        continue;
      }
      if (Math.abs(ds) > t.hs + 0.34 || Math.abs(du) > t.hu + 0.3 || this.y > t.h * 0.86) continue;
      switch (t.act) {
        case 'wet':
          this.knock(t, 1);
          this.slip = 0.9;
          this.w += (Math.sign(this.w) || (game.rng() < 0.5 ? -1 : 1)) * 1.6;
          this.spin = Math.sign(this.w) * -0.4;
          game.audio.clack();
          game.audio.slide();
          game.fx.pop('미끄덩', this.spotAt(this.s + 2, this.u, 1.2), 'small', 0.9);
          break;
        case 'light':
          this.knock(t, 1);
          this.v *= 0.88;
          game.audio.bagDrop(0.9);
          game.feel.addTrauma(0.2);
          game.fx.pop('퍽', at.setY(1), 'small', 0.9);
          break;
        case 'burst':
          this.knock(t, 0.6);
          this.v *= 0.7;
          game.audio.bagDrop(1.4);
          game.audio.wallThud(0.7);
          game.feel.addTrauma(0.45);
          game.hitstop(0.05);
          game.fx.debris(at, 22);
          game.fx.pop('와르르', at.setY(1.4), 'hit', 1);
          this.boxes(t);
          if (this.safe <= 0) game.hurt(4, 0, 0.01, 0, null);
          this.safe = Math.max(this.safe, 0.5);
          break;
        default:
          this.crash(t);
      }
    }
  }

  /** The parcels one by one, each its own way. */
  private boxes(t: Thing): void {
    const { game, zone } = this;
    for (let i = 0; i < 5; i += 1) {
      const m = zone.world.thing(i % 2 ? 'box' : 'box2');
      m.position.copy(this.spotAt(t.s, t.u + (game.rng() - 0.5), 0.4 + i * 0.2));
      const q = zone.world.way(t.s, 0, this.there);
      const v = 2 + game.rng() * 5;
      game.fight.bits.drop(m, zone.world.hallAt(m.position.x, m.position.z), { v: [Math.sin(q.yaw) * v + game.rng() * 3 - 1.5, 3 + game.rng() * 3, Math.cos(q.yaw) * v + game.rng() * 3 - 1.5], spin: [game.rng() * 7, game.rng() * 4, game.rng() * 7], stay: 5, rest: 0.02, flat: [0, 0], bounce: 0.25 });
    }
  }

  private crash(t: Thing): void {
    const { game } = this;
    const side = Math.sign(this.u - t.u) || (this.u > 0 ? -1 : 1);
    if (this.safe > 0) {
      this.u += side * 0.05;
      return;
    }
    this.safe = 1.1;
    game.hurt(10, 0, side * 0.01, 0, null);
    game.stat('tumbles');
    game.audio.clang(1);
    game.audio.wallThud(1.1);
    game.feel.addTrauma(0.7);
    game.hitstop(0.08);
    const at = this.spotAt(t.s, t.u, 0.9);
    game.fx.burst(at, 1.1, 0.05);
    game.fx.pop('쾅', at.setY(1.5), 'hit', 1.1);
    if (t.id === 'copier') paperBurst(game, this.spotAt(t.s, t.u, 1.1), this.zone.world.hallAt(at.x, at.z), 12);
    if (t.id === 'cooler') {
      game.fx.landDust(at, 20, 4);
      game.audio.puff();
    }
    this.v *= 0.34;
    this.spin = side * -0.9;
    const lim = LIM - 0.05;
    const want = t.u + side * (t.hu + 0.42);
    const ok = Math.abs(want) < lim;
    this.u = ok ? want : t.u - side * (t.hu + 0.42);
    this.w = (ok ? side : -side) * 1.2;
  }

  private knock(t: Thing, k: number): void {
    const { game, zone } = this;
    const q = zone.world.way(t.s, 0, this.there);
    const side = clamp((t.u - this.u) * 4, -3, 3);
    const f = this.v * 1.1 + 2;
    t.vel = new THREE.Vector3(Math.sin(q.yaw) * f - Math.cos(q.yaw) * side, 3.2 * k + 1, Math.cos(q.yaw) * f + Math.sin(q.yaw) * side);
    t.spin = 5 + game.rng() * 6;
  }

  /** People: over they go. */
  private bowl(): void {
    const { game, zone } = this;
    for (const r of this.folk) {
      if (r.out || r.n.state !== 'stand') continue;
      const ds = r.s - this.s;
      if (ds < -0.7 || ds > 0.75 || Math.abs(r.u - this.u) > 0.66 || this.y > 1.1) continue;
      r.out = true;
      const q = zone.world.way(r.s, 0, this.there);
      const side = clamp((r.u - this.u) * 1.2, -0.6, 0.6);
      const fx = Math.sin(q.yaw) - Math.cos(q.yaw) * side;
      const fz = Math.cos(q.yaw) + Math.sin(q.yaw) * side;
      const l = Math.hypot(fx, fz);
      this.spill(r, fx / l, fz / l);
      game.strike(r.n, { kind: 'vehicle', dx: fx / l, dz: fz / l, dmg: 9 }, 0.95);
      this.v = Math.max(4.4, this.v * 0.93);
      this.rowHits += 1;
      this.rowT = 0.7;
      if (this.rowHits === 3) {
        game.fx.pop('스트라이크', this.spotAt(this.s + 3, 0, 1.6), 'strike', 1.5);
        game.audio.strike();
        game.slowmo(0.5);
      }
    }
  }

  private spill(r: Walker, dx: number, dz: number): void {
    const { game } = this;
    const n = r.n;
    n.person.own = null;
    n.person.phoneUp = false;
    if (!r.load) return;
    const at = spot(n, 0, 1.1, 0.4);
    if (r.kind === 'tray') {
      for (const c of [...r.load.children]) {
        c.getWorldPosition(at);
        game.fight.bits.drop(c, n.room, { v: [dx * (3 + game.rng() * 4) + game.rng() - 0.5, 3 + game.rng() * 3, dz * (3 + game.rng() * 4) + game.rng() - 0.5], spin: [9, 3, 8], stay: 5, rest: 0.05, bounce: 0.3 });
      }
      game.fx.pop('내 커피', at.setY(1.9), 'small', 0.9);
      game.audio.puff();
    } else game.fight.bits.drop(r.load, n.room, { v: [dx * 4, 3.4, dz * 4], spin: [4, 1, 3], stay: 6, rest: 0.2, flat: [0, 0], bounce: 0.2 });
    r.load.removeFromParent();
    r.load = null;
  }

  // ---------------------------------------------------------------- the better chair

  private join(): void {
    const { game, zone } = this;
    if (this.over || !this.riding || game.phase !== 'play') return;
    const s = Math.max(0.5, this.s - 9);
    const q = zone.world.way(s, 0, this.there);
    const n = spawnBoss(game, zone, zone.world.hallAt(q.x, q.z), q.x, q.z, { hp: 99 }, q.yaw);
    n.f = null;
    n.state = 'seated';
    n.person.sitting = true;
    const ride = zone.world.thing('throne');
    ride.scale.setScalar(1.12);
    zone.world.group.add(ride);
    this.boss = { n, ride, s, u: 0, v: this.v + 4, w: 0, t: 0, side: 1, state: 'come', hit: false, turn: 0 };
    game.say(n, zone.words.ride[0], 2, 'loud');
    game.audio.alert(0);
    game.hint('chairboss', '느낌표에 {hit}', { dur: 3.5 });
  }

  private rival(dt: number): void {
    const { game, zone } = this;
    const r = this.boss;
    if (!r) return;
    const n = r.n;
    r.t += dt;
    // a little ahead, where his face can be seen; back level for the bump
    const dsv = this.s + (r.state === 'bump' ? 0.8 : 1.45) - r.s;
    let want = this.v + clamp(dsv * 1.5, -4, 6);
    let wu = this.u + r.side * 1.15;
    if (Math.abs(wu) > LIM) {
      if (r.state === 'come' || r.state === 'side') r.side = -r.side as 1 | -1;
      wu = clamp(wu, -LIM, LIM);
    }
    const beside = Math.abs(dsv) < 0.8;
    switch (r.state) {
      case 'come':
        if (beside) {
          r.state = 'side';
          r.t = 0;
          game.say(n, pick(() => game.rng(), zone.words.ride), 1.6, 'loud');
        }
        break;
      case 'side':
        if (r.t > 0.8 && beside && this.safe <= 0) {
          r.state = 'wind';
          r.t = 0;
          n.person.attack = 'shove';
          game.fx.alert(n.person.head, 0.62);
          game.audio.alert(r.side);
        }
        break;
      case 'wind':
        n.person.windup = Math.min(1, r.t / 0.4);
        wu = this.u + r.side * 1.3;
        this.glance = -r.side * 0.3;
        if (r.t > 0.62) {
          r.state = 'bump';
          r.t = 0;
          r.hit = false;
          n.person.strike = 1;
          game.audio.swish();
        }
        break;
      case 'bump':
        r.u += -r.side * 6.5 * (1 - r.t / 0.32) * dt;
        if (!r.hit && Math.abs(r.u - this.u) < 0.8 && Math.abs(r.s - this.s) < 1.9) {
          r.hit = true;
          if (this.y < 0.7 && game.hurt(10, 0, -r.side * 0.01, 0, n)) {
            this.w = -r.side * 5.5;
            this.v *= 0.82;
            game.audio.kickHit(0.9);
            game.audio.clang(0.5);
            game.feel.addTrauma(0.45);
          }
        }
        if (r.t > 0.32) {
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
        want -= 2.5;
        if (r.t > 1.6) {
          r.state = 'come';
          r.t = 0;
        }
        break;
      default:
        // round and round, and out of it for a while
        want = 1.2;
        r.turn += dt * 13 * Math.max(0, 1 - r.t / 2.6);
        n.person.armsUp = r.t < 2 ? 1 : 0;
        if (r.t > 3.2) {
          r.state = 'come';
          r.t = 0;
          r.turn = 0;
          r.s = Math.max(r.s, this.s - 12);
          game.say(n, zone.words.ride[1], 1.6, 'loud');
        }
    }
    // round what stands in the way
    for (const t of this.things) {
      if (t.done || t.vel || t.act === 'wet' || t.act === 'light' || t.act === 'ramp') continue;
      const ahead = t.s - r.s;
      if (ahead > -1 && ahead < 5 && Math.abs(wu - t.u) < t.hu + 0.5) wu = t.u + (Math.sign(r.u - t.u) || 1) * (t.hu + 0.6);
    }
    r.v += (want - r.v) * (1 - Math.exp(-dt * 3));
    if (r.state !== 'bump') {
      r.w += (clamp((wu - r.u) * 3.4, -5, 5) - r.w) * (1 - Math.exp(-dt * 7));
      r.u += r.w * dt;
    }
    r.u = clamp(r.u, -LIM, LIM);
    if (this.over) r.v = Math.min(r.v, 6.5);
    r.s += r.v * dt;
    const L = zone.world.length;
    if (r.s > L - 0.9) {
      r.s = L - 0.9;
      r.v = 0;
    }
    // his own people go down as well
    for (const q of this.folk) {
      if (q.out || q.n.state !== 'stand' || Math.abs(q.s - r.s) > 0.6 || Math.abs(q.u - r.u) > 0.55) continue;
      q.out = true;
      const y = zone.world.way(q.s, 0, this.there).yaw;
      this.spill(q, Math.sin(y), Math.cos(y));
      n.room = zone.world.hallAt(n.pos.x, n.pos.y);
      q.n.startFlying(new THREE.Vector3(Math.sin(y) * 5, 3.6, Math.cos(y) * 5), new THREE.Vector3(3, 0, 8));
      q.n.flyPos.y += 0.8;
      q.n.flyTime = 0;
    }
    const g = zone.world.way(Math.min(r.s, L), r.u, this.there);
    r.ride.position.set(g.x, 0, g.z);
    r.ride.rotation.set(0, g.yaw - Math.PI / 2 + r.turn, 0);
    n.pos.set(g.x, g.z);
    n.room = zone.world.hallAt(g.x, g.z);
    n.yaw = g.yaw + r.turn;
    n.lift = 0.13;
    n.person.legSpread = 0.4;
    game.lookAt(n, game.player.pos, 0.8);
    n.person.browAngry = r.state === 'wind' || r.state === 'bump' ? 1 : 0.5;
  }

  /** 공격 on the chair: the boss beside, or the floor. */
  beside(): boolean {
    const r = this.boss;
    return !!r && r.state !== 'spin' && Math.abs(r.s - this.s - 0.8) < 1.7 && Math.abs(r.u - this.u) < 1.9;
  }

  hit(): boolean {
    const { game } = this;
    if (!this.riding || this.over) return this.riding;
    const clean = this.sinceHit > 0.3;
    this.sinceHit = 0;
    const r = this.boss;
    if (r && r.state !== 'spin' && Math.abs(r.s - this.s - 0.8) < 1.7 && Math.abs(r.u - this.u) < 1.9) {
      const side = Math.sign(r.u - this.u) || r.side;
      game.swing(side > 0 ? 'front' : 'left');
      this.glance = -Math.atan2(r.u - this.u, Math.max(0.4, r.s - this.s)) * 0.95;
      const answer = clean && ((r.state === 'wind' && r.t > 0.18) || (r.state === 'bump' && !r.hit));
      const n = r.n;
      n.person.attack = null;
      n.person.windup = 0;
      n.person.strike = 0;
      n.person.flinch = 1;
      n.person.flash = 0.8;
      r.t = 0;
      r.w = side * 5;
      game.fx.burst(this.spotAt(r.s, r.u, 0.9), 0.9, 0.04);
      if (answer) {
        r.state = 'spin';
        game.stat('counters');
        game.audio.counter();
        game.fx.flash(0.24, 90, '#fff2c8');
        game.fx.pop('반격', game.headPos(n).add(new THREE.Vector3(0, 0.3, 0)), 'strike', 1.2);
        game.slowmo(0.45);
        game.say(n, this.zone.words.out[0], 1.4, 'loud');
        this.v += 1.5;
      } else {
        r.state = 'back';
        game.audio.kickHit(0.9);
        game.fx.pop('퍽', game.headPos(n), 'hit', 0.9);
        game.feel.addTrauma(0.3);
        game.hitstop(0.05);
      }
      return true;
    }
    game.swing('left');
    if (this.push > 0 || this.off) {
      game.audio.whoosh();
      return true;
    }
    // off the floor with one foot
    this.push = 0.55;
    this.v = Math.min(11, this.v + 2.2);
    game.audio.kickHit(0.55);
    game.audio.slide();
    game.feel.punchFov(3);
    game.fx.landDust(this.spotAt(this.s - 0.2, this.u, 0.05), 6, 2);
    return true;
  }

  // ---------------------------------------------------------------- the lift

  /** Who is in the lift when its doors open; they stay on for what comes next. */
  aboard: Npc[] = [];
  private arrive(): void {
    const { game, zone } = this;
    this.over = true;
    zone.world.doorWant = 1;
    this.aboard = aboard(game, zone);
    game.sayAt(() => new THREE.Vector3(121.8, 2.2, 10.5), '문이 닫힙니다', 2, 'driver');
    game.audio.doorChime();
  }

  /** Over the sill, off the chair, and the doors shut behind. */
  private land(): void {
    const { game, zone } = this;
    const w = zone.world;
    this.riding = false;
    game.audio.drone('casters', 0, 300);
    game.audio.setWind(0);
    game.audio.wallThud(1.1);
    game.audio.bounce(0.9);
    game.feel.addTrauma(0.7);
    game.placePlayer(w.rooms.lift, 125.2, 10.5, -Math.PI / 2);
    game.body.set('walk');
    game.tilt(0);
    game.aim(-Math.PI / 2, 0.02);
    zone.next(game, 'lift');
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    const p = game.player.pos;
    if (!this.riding && !this.over) {
      const s = this.seat.position;
      if (Math.hypot(p.x - s.x, p.y - s.z) < 1.0) this.mount();
    }
    this.rival(dt);
    // ---- people on their way
    for (const r of this.folk) {
      const n = r.n;
      if (r.out || n.state !== 'stand') continue;
      r.t += dt;
      const near = Math.abs(r.s - this.s) < 26;
      if (near && r.v !== 0) {
        r.s += r.v * dt;
        if (r.kind === 'phone') r.u = clamp(r.u + Math.sin(r.t * 1.3) * dt * 0.9, -1.3, 1.3);
        n.person.walkAmount = 0.8;
        n.person.walkPhase += dt * 5.4 * Math.abs(r.v);
      } else n.person.walkAmount *= 0.9;
      const q = w.way(r.s, r.u, this.there);
      n.pos.set(q.x, q.z);
      n.room = w.hallAt(q.x, q.z);
      if (r.kind === 'chat') n.yaw = q.yaw + (r.u > 0.5 ? -1 : 1) * 1.3 + 0.2;
      else n.yaw = q.yaw + (r.v < 0 ? Math.PI : 0) + (r.kind === 'phone' ? Math.cos(r.t * 1.3) * 0.5 : 0);
      if (r.kind === 'chat') n.person.mouthOpen = Math.max(0, Math.sin(r.t * 9 + r.u * 6)) * 0.5;
      const ds = r.s - this.s;
      if (this.riding && ds > 0 && ds < 7 && !n.data.saw) {
        n.data.saw = 1;
        n.person.worry = 1;
        if (r.kind !== 'row' || r.u > 1) game.say(n, pick(() => game.rng(), ['어 어', '잠깐만요', '의자?', '뜨거워요', '비켜요?']), 1, 'loud');
      }
    }
    for (const t of this.things) {
      if (!t.vel) continue;
      t.vel.y -= G * dt;
      t.mesh.position.addScaledVector(t.vel, dt);
      t.mesh.rotation.x += t.spin * dt;
      t.mesh.rotation.z += t.spin * 0.6 * dt;
      if (t.mesh.position.y < -2) {
        t.vel = null;
        t.done = true;
        t.mesh.visible = false;
      }
    }
  }

  animate(dt: number): void {
    void dt;
    const { zone, game } = this;
    if (this.riding) {
      const g = zone.world.way(this.s, this.u, this.there);
      this.seat.position.set(g.x, this.y, g.z);
      this.seat.rotation.set(0, this.heading - Math.PI / 2 + this.spin * 1.4, 0);
    } else if (!this.over) this.seat.rotation.y = Math.sin(game.time * 0.7) * 0.4;
    for (const t of this.things) if (!t.done && !t.vel) t.mesh.visible = Math.abs(t.s - this.s) < 40;
  }

  shadows(put: ShadowPut): void {
    const q = this.seat.position;
    put(q.x, 0, q.z, 0.55, this.y, 0.55);
    for (const t of this.things) if (!t.done && !t.vel && t.mesh.visible && t.shade > 0) put(t.mesh.position.x, 0, t.mesh.position.z, t.shade, 0, 0.5);
    if (this.boss) put(this.boss.ride.position.x, 0, this.boss.ride.position.z, 0.6, 0, 0.55);
  }

  objective(): string {
    if (!this.riding && !this.over) return '의자 타기';
    return `엘리베이터까지 ${Math.max(0, Math.round((this.zone.world.length - this.s) / 5) * 5)} m`;
  }

  goal(): [number, number, number?] | null {
    return this.riding || this.over ? null : [this.seat.position.x, this.seat.position.z];
  }

  private get left(): number {
    return Math.max(0, Math.round(this.zone.world.length - this.s));
  }

  debug(): Record<string, unknown> {
    const next: [string, number, number, number, number][] = [];
    for (const t of this.things) if (!t.done && !t.vel && t.s > this.s - 1 && t.s < this.s + 16) next.push([t.act, +(t.s - this.s).toFixed(1), +t.u.toFixed(2), t.hu, t.h]);
    for (const r of this.folk) if (!r.out && r.s > this.s && r.s < this.s + 16) next.push(['man', +(r.s - this.s).toFixed(1), +r.u.toFixed(2), 0.3, 1.5]);
    const b = this.boss;
    return {
      chair: this.riding ? 'on' : this.over ? 'over' : 'off', s: +this.s.toFixed(1), u: +this.u.toFixed(2), v: +this.v.toFixed(1), y: +this.y.toFixed(2), bend: +this.here.bend.toFixed(2), next,
      rival: b ? [b.state, +(b.s - this.s).toFixed(1), +(b.u - this.u).toFixed(2), +b.t.toFixed(2)] : null,
    };
  }

  dispose(): void {
    this.seat.removeFromParent();
    for (const t of this.things) t.mesh.removeFromParent();
    this.boss?.ride.removeFromParent();
    this.game.audio.drone('casters', 0, 300);
    this.game.audio.setWind(0);
    for (const r of this.folk) this.game.removeNpc(r.n);
    if (this.boss) this.game.removeNpc(this.boss.n);
  }
}

/** Two knees and a pair of shoes, sitting. */
function knees(): THREE.Mesh {
  const k = new Sink();
  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 => m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  for (const s of [-1, 1]) {
    k.add(softBox(0.52, 0.17, 0.18, 0.7, 16), '#2a3350', at(0.34, 0.66, s * 0.13, 0, 0, 0.05));
    k.add(softBox(0.16, 0.5, 0.16, 0.7, 14), '#2a3350', at(0.6, 0.42, s * 0.14, 0, 0, -0.14));
    k.add(softBox(0.28, 0.11, 0.12, 0.6, 12), '#23211f', at(0.7, 0.14, s * 0.14));
  }
  return new THREE.Mesh(k.build(false), TOY);
}
