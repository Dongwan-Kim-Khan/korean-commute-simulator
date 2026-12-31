import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import type { PersonLook } from '../../entities/Person';
import { makeProp } from '../../entities/Props';
import { team } from '../../game/cast/alley';
import { hand, spot } from '../../game/cast/kit';
import { chiefDuel, chiefIn } from '../../game/chief';
import { struggle } from '../../game/duel';
import type { Blow, BlowResult, Move } from '../../game/Fight';
import { STARS } from '../../game/names';
import type { GameApi, ShadowPut, Way } from '../../game/zone';
import { foeLook } from '../../game/foes';
import { spawnVillain, type VillainId } from '../../game/villains';
import type { FloorId } from '../../world/OfficeWorld';
import type { Room } from '../../world/Rooms';
import { carry, clamp, faceTo, lerpAngle, paperBurst, Part, spawnBoss, stand, stroll, type Tuesday } from './kit';
import { pick } from './words';

/**
 * Nine floors down in a lift for eight. At every stop more people push in; over the limit it does not move,
 * so somebody has to leave, through the doors and quickly. From the floor that does not exist on, the boss
 * is in it as well: he cannot be beaten in there, only thrown out, and he takes the stairs.
 */
const LIMIT = 8;
/** Where the doors are, and the middle of the way out. */
const DOOR = { x: 122.2, z: 10.5 };
const IN = { x0: 122.75, x1: 126.7, z0: 8.65, z1: 12.35 };

type Role = 'quiet' | 'panel' | 'tired' | 'party' | 'close' | 'trolley' | 'bag' | 'mine' | 'cup' | 'bow';
interface Rider {
  n: Npc;
  role: Role;
  /** Places they take. */
  size: number;
  state: 'wait' | 'enter' | 'stay' | 'leave' | 'gone';
  slot: THREE.Vector2;
  way: THREE.Vector2[];
  t: number;
  /** Has been in. */
  been: boolean;
  thing: THREE.Object3D | null;
}
interface Stop {
  id: FloorId;
  show: string;
  who: [Role, number][];
  title?: string;
}
const STOPS: Stop[] = [
  { id: 'f8', show: '8', who: [['panel', 0], ['tired', 1], ['tired', 2], ['tired', 3], ['tired', 4]] },
  { id: 'f7', show: '7', who: [['party', 0], ['party', 1], ['party', 2]] },
  { id: 'f6', show: '6', who: [['close', 0], ['trolley', 1]] },
  { id: 'f5', show: '5', who: [['bag', 0], ['cup', 1], ['cup', 2]] },
];
const WHO: Partial<Record<Role, VillainId>> = { panel: 'allfloors', party: 'round2', close: 'doorbtn', trolley: 'cart', bag: 'turtle', mine: 'getoff' };
type Phase = 'shut' | 'go' | 'open' | 'full' | 'dark' | 'boss' | 'dizzy' | 'out';
/** Three who are in it already, right at the back. */
const ABOARD: readonly [Role, number, number][] = [['quiet', 126.45, 9.1], ['quiet', 126.5, 11.9], ['mine', 126.5, 10.3]];

/** What people have on who are nobody in particular. */
function look(g: GameApi, role: Role): Partial<PersonLook> {
  const base = { ...foeLook(g), phone: false, backpack: undefined, scarf: undefined, mask: false, earphones: false, glasses: false, gloves: undefined, headband: undefined };
  switch (role) {
    case 'tired':
      return { ...base, outfit: 'hoodie', top: pick(() => g.rng(), ['#8d96a6', '#6f7f92', '#9a8f86']), glasses: g.rng() < 0.6, darkCircles: true, eyes: 0.55 };
    case 'cup':
      return { ...base, outfit: 'casual', lanyard: '#3c6fc0' };
    case 'bow':
      return { ...base, outfit: 'suit', top: '#262b3a', tie: '#3c6fc0', lanyard: '#e0a52e' };
    default:
      return { ...base, outfit: pick(() => g.rng(), ['casual', 'suit', 'coat'] as const) };
  }
}

/** Somebody for the lift, on their feet and out for nobody. */
function make(game: GameApi, zone: Tuesday, role: Role, room: Room, x: number, z: number, i: number): Npc {
  const id = WHO[role];
  const yaw = room === zone.world.rooms.lift ? -Math.PI / 2 : Math.PI / 2;
  const plain = { sight: 0, lines: [], yaw };
  const n = id ? spawnVillain(game, zone, id, room, x, z, role === 'party' ? team(game, i, plain) : { ...plain, bare: true }) : game.spawnNpc('none', { ...game.randomLook('stand'), ...look(game, role) }, x, z, yaw, room, zone);
  n.f = null;
  n.state = 'stand';
  return n;
}

/** The three who are in it already: made before the doors open, so that they see who is coming. */
export function aboard(game: GameApi, zone: Tuesday): Npc[] {
  return ABOARD.map(([role, x, z], i) => make(game, zone, role, zone.world.rooms.lift, x, z, i));
}

export class Lift extends Part {
  private phase: Phase = 'shut';
  private t = 0;
  private all = 0;
  private stop = -1;
  private readonly riders: Rider[] = [];
  private readonly crew: (() => void)[] = [];
  private crewT = 0;
  private alarm = 0;
  /** When somebody gives in and gets off by themselves. */
  private gives = 0;
  private calm = 0;
  private counted = 0;
  private said = false;
  // ---- him
  private boss: Npc | null = null;
  private pile: THREE.Object3D | null = null;
  private round = 0;
  private hp = 0;
  private talkT = 3;
  private readonly rounds = [19, 23, 27];
  private chaser: { n: Npc; ride: THREE.Group; x: number; hit: boolean } | null = null;
  private readonly cabin: Room;

  /** `there` = who is in it already, if the player has just come down the corridor. */
  constructor(game: GameApi, zone: Tuesday, private readonly from: string | null, there: Npc[] = []) {
    super(game, zone);
    const w = zone.world;
    this.cabin = w.rooms.lift;
    w.show('lift', 'f9');
    w.write('floor', '9');
    if (from === 'boss') {
      w.door = 0;
      w.doorWant = 0;
      this.stop = STOPS.length - 1;
      this.phase = 'go';
      w.show('lift', 'fF');
      w.write('floor', 'F');
    } else {
      for (const [i, [role, x, z]] of ABOARD.entries()) this.add(role, this.cabin, x, z, 'stay', i, there[i]);
      w.door = 1;
      w.doorWant = 1;
    }
    this.count();
  }

  // ---------------------------------------------------------------- people

  private add(role: Role, room: Room, x: number, z: number, state: Rider['state'], i = 0, there?: Npc): Rider {
    const { game, zone } = this;
    const n = there ?? make(game, zone, role, room, x, z, i);
    const r: Rider = { n, role, size: role === 'trolley' ? 3 : 1, state, slot: new THREE.Vector2(x, z), way: [], t: -i * 0.35, been: state === 'stay', thing: null };
    if (role === 'trolley') {
      const t = zone.world.thing('trolley');
      zone.world.group.add(t);
      r.thing = t;
    } else if (role === 'cup') {
      const c = makeProp('cup');
      c.scale.setScalar(1.7);
      c.position.set(0, -0.02, 0.05);
      n.person.handR.add(c);
      n.person.own = (p) => hand(p, 'R', 1, -0.12, 0.92, 0.3);
    } else if (role === 'tired' || role === 'panel') {
      // arms down, chin on the chest
      n.person.headDown = 0.42;
      n.person.own = (p, t) => {
        p.add('chest', 0.22, Math.sin(t * 1.1 + i) * 0.1, Math.sin(t * 0.9 + i) * 0.08);
        p.to('uaL', 0.8, 0.28, 0, 0.06);
        p.to('uaR', 0.8, 0.28, 0, -0.06);
      };
    } else if (role === 'mine') {
      n.data.mine = 1;
    }
    this.riders.push(r);
    return r;
  }

  /** The people who wait on a floor, made one at a time while the lift is on its way there. */
  private crowd(s: Stop): void {
    const room = this.zone.world.rooms[s.id];
    for (const [i, [role]] of s.who.entries()) {
      this.crew.push(() => {
        const row = Math.floor(i / 3);
        this.add(role, room, 120.7 - row * 0.8 - (role === 'trolley' ? 0.5 : 0), DOOR.z + ((i % 3) - 1) * 0.85 + row * 0.3, 'wait', i);
      });
    }
  }

  /** Somewhere to stand that nobody has yet, as far in as possible. */
  private free(size: number): THREE.Vector2 {
    let best = new THREE.Vector2(124.4, 10.5);
    let top = -Infinity;
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        const x = IN.x0 + 0.35 + (i / 5) * (IN.x1 - IN.x0 - 0.35);
        const z = IN.z0 + (j / 4) * (IN.z1 - IN.z0);
        let near = 9;
        for (const r of this.riders) if (r.state === 'enter' || r.state === 'stay') near = Math.min(near, Math.hypot(r.slot.x - x, r.slot.y - z));
        near = Math.min(near, Math.hypot(this.game.player.pos.x - x, this.game.player.pos.y - z) * 0.8);
        // rather between the player and the doors, where they are in the way
        const k = Math.min(near, size > 1 ? 1.7 : 1.1) * 3 + (x - IN.x0) * 0.25 + (x < this.game.player.pos.x - 0.6 && x > 123.2 ? 0.9 : 0);
        if (k > top) {
          top = k;
          best = new THREE.Vector2(x, z);
        }
      }
    }
    return best;
  }

  /** How many are in it now, the player included. */
  private count(): number {
    let c = 1;
    for (const r of this.riders) if (r.n.room === this.cabin && r.n.state !== 'gone') c += r.size;
    if (this.boss && this.boss.room === this.cabin) c += 1;
    if (c !== this.counted) {
      this.counted = c;
      this.zone.world.write('load', `${c}명 / 정원 ${LIMIT}명`);
    }
    return c;
  }

  // ---------------------------------------------------------------- on its way

  begin(): void {
    const { game, zone } = this;
    if (this.from === 'boss') {
      this.dark();
      return;
    }
    game.checkpoint('lift');
    // whoever came after on the better chair meets the doors
    if (this.from === null) {
      const f9 = zone.world.rooms.f9;
      const n = spawnBoss(game, zone, f9, 116.6, 10.5, { hp: 99 }, Math.PI / 2);
      n.f = null;
      n.state = 'seated';
      n.person.sitting = true;
      n.lift = 0.13;
      const ride = zone.world.thing('throne');
      ride.scale.setScalar(1.12);
      zone.world.group.add(ride);
      this.chaser = { n, ride, x: 116.6, hit: false };
      game.say(n, zone.words.ride[2], 1.6, 'loud');
    }
    zone.world.doorWant = 0;
    this.set('shut');
  }

  private set(p: Phase): void {
    this.phase = p;
    this.t = 0;
  }

  /** On to the next floor. */
  private leave(): void {
    const { game, zone } = this;
    this.set('go');
    this.stop += 1;
    game.audio.synth('liftgo', (s) => {
      s.tone(92, 1.1, 'triangle', 0.13, 118);
      s.noise(0.9, 380, 0.8, 0.07, 'lowpass');
    });
    game.feel.kickPitch(0.03);
    void zone;
  }

  private ding(): void {
    this.game.audio.synth('ding', (s) => {
      s.tone(1318, 0.5, 'sine', 0.075);
      s.tone(1046, 0.7, 'sine', 0.065, undefined, 0.22);
    });
  }

  update(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    this.t += dt;
    this.all += dt;
    this.crewT -= dt;
    if (this.crew.length > 0 && this.crewT <= 0) {
      this.crewT = 0.12;
      this.crew.shift()?.();
    }
    this.chase(dt);
    for (const r of [...this.riders]) this.ride(r, dt);
    const c = this.count();
    // ---- nobody gets off by accident, and nobody goes out after him: the doors shut, and they would stand there for good
    const { body } = game;
    if (body.room !== this.cabin) game.placePlayer(this.cabin, IN.x0, clamp(body.pos.y, IN.z0, IN.z1), game.camYaw);
    else if (body.pos.x < IN.x0) {
      body.pos.x = IN.x0;
      if (body.vel.x < 0) body.vel.x = 0;
      if (w.door > 0.6) game.hint('stayin', '다음 엘리베이터는 15분 뒤', { dur: 3 });
    }
    switch (this.phase) {
      case 'shut':
        if (w.door < 0.02 && this.t > 1.1) this.leave();
        break;
      case 'go':
        this.going(dt);
        break;
      case 'open': {
        const coming = this.riders.some((r) => r.state === 'enter' || (r.state === 'wait' && !r.been) || r.state === 'leave');
        if (c > LIMIT && (!coming || this.t > 4)) {
          this.set('full');
          this.alarm = 0;
          this.gives = game.touch ? 6.5 : 13;
          if (!this.said) {
            this.said = true;
            game.hint('full', '문 밖으로 {hit}', { dur: 5 });
          }
          // everybody looks at the one who got in last. Everybody but the one who got in last
          game.later(700, () => {
            const last = this.riders.filter((r) => r.n.room === this.cabin && r.n.state === 'stand');
            if (last.length > 1) game.say(last[Math.floor(game.rng() * last.length)].n, pick(() => game.rng(), ['저는 원래 있었어요', '누가 내려야 되는데', '저 아니에요', '제일 늦게 탄 사람 누구예요']), 1.9);
          });
        } else if (!coming && this.t > 1.2) this.close();
        break;
      }
      case 'full':
        this.full(dt, c);
        break;
      default:
        this.bossTurn(dt);
    }
    // ---- a quiet tune, as in every lift: a little further off while the doors are open, and it stops dead when the alarm goes
    if (this.round === 0 && (this.phase === 'go' || this.phase === 'shut' || this.phase === 'open')) this.tune(this.phase === 'go' ? 1 : 0.65);
  }

  /** The fight has music, the while he runs down the stairs has the lift's. */
  music(): 'subway' | null {
    return this.phase === 'boss' || this.phase === 'dizzy' ? 'subway' : null;
  }

  private close(): void {
    this.zone.world.doorWant = 0;
    this.game.audio.doorSlide();
    this.set('shut');
  }

  private going(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    const next = STOPS[this.stop];
    if (this.t < 0.6) return;
    if (this.t - dt < 0.6) {
      // while nothing can be seen of it: the next floor is put behind the doors
      for (const r of [...this.riders]) if (r.n.room !== this.cabin) this.drop(r);
      if (this.chaser) {
        game.removeNpc(this.chaser.n);
        this.chaser.ride.removeFromParent();
        this.chaser = null;
      }
      if (next) {
        w.show('lift', next.id);
        this.crowd(next);
      } else {
        w.show('lift', 'fF');
      }
    }
    if (!next) {
      if (this.t > 1.6) this.dark();
      return;
    }
    if (this.t > 2.7) {
      w.write('floor', next.show);
      this.ding();
      w.doorWant = 1;
      game.audio.doorSlide();
      this.set('open');
      this.arrive(next);
    } else if (this.t > 1.5) w.write('floor', `${next.show}`);
  }

  private arrive(s: Stop): void {
    const { game } = this;
    const own = (role: Role): Rider | undefined => this.riders.find((r) => r.role === role && r.state !== 'gone');
    if (s.id === 'f8') {
      game.later(500, () => {
        const r = own('tired');
        if (r) game.say(r.n, '사흘 만에 집에 가요', 2);
      });
    } else if (s.id === 'f7') {
      game.later(400, () => {
        const r = this.riders.find((q) => q.role === 'party' && !q.been);
        if (r) game.say(r.n, '2차 가자', 2, 'loud');
      });
    } else if (s.id === 'f6') {
      game.later(400, () => {
        const r = own('trolley');
        if (r) game.say(r.n, '조금만 들어갈게요', 2);
      });
    } else if (s.id === 'f5') {
      // from the very back, once everybody has moved up
      game.later(1500, () => {
        const r = own('mine');
        if (!r || r.n.room !== this.cabin || r.n.state !== 'stand') return;
        game.say(r.n, '저 여기서 내려요', 1.8, 'loud');
        game.fx.alert(r.n.person.head, 0.8);
        game.audio.alert(0);
        r.state = 'leave';
        r.t = -0.8;
        r.way = [new THREE.Vector2(DOOR.x + 0.4, DOOR.z), new THREE.Vector2(118.6, DOOR.z + 0.6)];
      });
    }
  }

  /** The alarm: everybody stares and nobody moves. */
  private full(dt: number, c: number): void {
    const { game, zone } = this;
    this.alarm += dt;
    if (c <= LIMIT) {
      this.calm += dt;
      if (this.calm < 0.35) return;
      this.calm = 0;
      game.audio.resolve();
      zone.world.write('load', `${c}명 / 정원 ${LIMIT}명`);
      this.close();
      return;
    }
    this.calm = 0;
    const beep = Math.floor(this.alarm / 0.62);
    if (beep !== Math.floor((this.alarm - dt) / 0.62) || this.alarm === dt) {
      game.audio.synth('overload', (s) => {
        s.tone(760, 0.3, 'triangle', 0.085);
        s.tone(608, 0.3, 'triangle', 0.06);
      });
      zone.world.write('load', beep % 2 ? `${c}명 / 정원 ${LIMIT}명` : '정원 초과');
    }
    // it gets on everybody's nerves
    if (this.alarm > 5) {
      if (this.alarm - dt <= 5) game.hint('full2', '문 쪽으로 {hit}', { again: true, dur: 5 });
      game.hurt(1.3 * dt, 0, 0, 0, null);
    }
    // and in the end somebody cannot stand it any more
    if (this.alarm > this.gives) {
      this.gives = this.alarm + (game.touch ? 3.5 : 6);
      let who: Rider | null = null;
      for (const r of this.riders) {
        if (r.state !== 'stay' || r.n.state !== 'stand' || r.n.room !== this.cabin || r.role === 'mine') continue;
        if (!who || r.n.pos.x + r.size < who.n.pos.x + who.size) who = r;
      }
      if (!who) return;
      const n = who.n;
      who.state = 'leave';
      who.t = 0;
      n.person.own = null;
      n.person.dance = 0;
      n.person.headDown = 0;
      who.way = [new THREE.Vector2(DOOR.x + 0.4, DOOR.z), new THREE.Vector2(118.6, DOOR.z + (game.rng() < 0.5 ? 0.9 : -0.9))];
      game.say(n, pick(() => game.rng(), ['제가 내릴게요', '걸어갈게요', '아 제가 내려요']), 1.8);
    }
  }

  /** Too many in it: the arrow stands over the way out. */
  lead(way: Way): number {
    if (this.phase !== 'full' || this.counted <= LIMIT) return 0;
    way.at.set(DOOR.x, 1.95, DOOR.z);
    way.id = 40;
    way.near = 0.1;
    way.keep = 99;
    return 4;
  }

  // ---------------------------------------------------------------- everybody in it

  private drop(r: Rider): void {
    const i = this.riders.indexOf(r);
    if (i < 0) return;
    this.riders.splice(i, 1);
    r.thing?.removeFromParent();
    this.game.removeNpc(r.n);
  }

  private ride(r: Rider, dt: number): void {
    const { game, zone } = this;
    const n = r.n;
    const w = zone.world;
    r.t += dt;
    const inside = n.room === this.cabin;
    if (n.state === 'flying' || n.state === 'down') {
      // the trolley goes its own way
      if (r.thing && r.state !== 'gone') {
        r.size = 1;
      }
      if (n.state === 'down' && inside && n.downTimer > 1.6) n.downTimer = 1.6;
      if (!inside && r.state !== 'gone') {
        r.state = 'gone';
        game.fx.pop(this.counted <= LIMIT + 1 ? '하차' : '하차', game.headPos(n), 'glass', 1);
      }
      return;
    }
    if (n.state !== 'stand' && n.state !== 'walk') return;
    n.state = 'stand';
    switch (r.state) {
      case 'wait':
        faceTo(n, DOOR.x, DOOR.z, dt);
        stand(n, dt);
        if (w.at !== 'f9' && w.door > 0.75 && this.phase === 'open' && r.t > 0.2) {
          r.state = 'enter';
          r.slot = this.free(r.size);
          r.way = [new THREE.Vector2(DOOR.x - 0.6, DOOR.z + clamp(n.pos.y - DOOR.z, -0.6, 0.6)), new THREE.Vector2(DOOR.x + 0.7, DOOR.z + clamp(r.slot.y - DOOR.z, -0.6, 0.6)), r.slot.clone()];
          r.t = 0;
        }
        break;
      case 'enter':
        if (inside) r.been = true;
        if (stroll(n, r.way, r.role === 'tired' ? 1.7 : 2.3, dt, 10) || r.t > 3.4) {
          if (inside) {
            r.state = 'stay';
            r.t = 0;
          } else r.t = 0;
        }
        break;
      case 'leave':
        if (r.t < 0) {
          faceTo(n, DOOR.x, DOOR.z, dt, 9);
          n.person.windup = clamp(1 + r.t / 0.8, 0, 1);
          n.person.attack = 'charge';
          break;
        }
        n.person.strike = 1;
        if (stroll(n, r.way, r.role === 'mine' ? 6.2 : 3.2, dt, 14)) {
          r.state = 'gone';
          n.person.attack = null;
          n.person.strike = 0;
          n.person.windup = 0;
        } else if (r.role === 'mine' && inside) {
          // through whoever is standing there
          const p = game.player.pos;
          if (!n.data.hit && Math.hypot(p.x - n.pos.x, p.y - n.pos.y) < 0.75 && game.body.y < 0.6) {
            n.data.hit = 1;
            game.hurt(9, Math.sin(n.yaw), Math.cos(n.yaw), 4, n);
          }
          for (const o of this.riders) {
            if (o === r || o.n.state !== 'stand' || o.n.room !== this.cabin || Math.hypot(o.n.pos.x - n.pos.x, o.n.pos.y - n.pos.y) > 0.6) continue;
            o.n.pos.y += (Math.sign(o.n.pos.y - n.pos.y) || 1) * dt * 5;
            o.n.person.flinch = 1;
          }
        }
        break;
      case 'stay': {
        if (!inside) break;
        this.habit(r, dt);
        const dx = r.slot.x - n.pos.x;
        const dz = r.slot.y - n.pos.y;
        const d = Math.hypot(dx, dz);
        if (d > 0.35 && r.role !== 'party') {
          n.pos.x += (dx / d) * Math.min(1.2, d) * dt;
          n.pos.y += (dz / d) * Math.min(1.2, d) * dt;
          n.person.walkAmount = 0.4;
          n.person.walkPhase += dt * 4;
        } else stand(n, dt);
        break;
      }
      default:
        stand(n, dt);
        if (!inside) faceTo(n, DOOR.x, DOOR.z, dt, 4);
    }
    if (r.thing) {
      const q = Math.sin(n.yaw);
      const c = Math.cos(n.yaw);
      r.thing.position.set(n.pos.x + q * 0.95, 0, n.pos.y + c * 0.95);
      r.thing.rotation.y = n.yaw - Math.PI / 2;
      n.person.reach = 0.9;
    }
  }

  /** What people do in lifts. */
  private habit(r: Rider, dt: number): void {
    const { game, zone } = this;
    const n = r.n;
    const p = game.player.pos;
    const over = this.phase === 'full';
    const back = -Math.PI / 2;
    switch (r.role) {
      case 'panel':
        // three days awake: leans on the buttons, all of them
        if (!n.data.lent) {
          r.slot.set(122.85, 12.0);
          if (Math.hypot(n.pos.x - r.slot.x, n.pos.y - r.slot.y) < 0.5) {
            n.data.lent = 1;
            game.fx.pop('삑 삑 삑 삑', game.headPos(n), 'small', 1);
            game.audio.synth('allbuttons', (s) => {
              for (let i = 0; i < 7; i += 1) s.tone(620 + i * 70, 0.09, 'square', 0.06, undefined, i * 0.11);
            });
            game.say(n, '다 눌렀나 봐요', 2);
          }
        }
        n.yaw = lerpAngle(n.yaw, -Math.PI / 2 + 0.3, 1 - Math.exp(-dt * 6));
        n.person.lidOpen = 0.12;
        break;
      case 'party': {
        faceTo(n, p.x, p.y, dt, 5);
        n.person.dance = 0.6;
        const d = Math.hypot(p.x - n.pos.x, p.y - n.pos.y);
        if (d > 1.0) {
          n.pos.x += Math.sin(n.yaw) * dt * 0.9;
          n.pos.y += Math.cos(n.yaw) * dt * 0.9;
        }
        n.data.say = (n.data.say ?? game.rng() * 3) - dt;
        if (n.data.say <= 0) {
          n.data.say = 3.4 + game.rng() * 2;
          game.say(n, pick(() => game.rng(), ['한 잔만 더', '막차까지 두 시간 남았다', '노래방 가자', '어디 가 집에?']), 1.6, 'loud');
        }
        break;
      }
      case 'close': {
        // the button that shuts the doors, again and again
        r.slot.set(122.95, 12.05);
        n.yaw = lerpAngle(n.yaw, -Math.PI / 2, 1 - Math.exp(-dt * 8));
        const k = Math.max(0, Math.sin(game.time * 17));
        n.person.own = (q) => hand(q, 'R', 1, -0.05, 1.1, 0.34 + k * 0.1);
        n.data.tick = (n.data.tick ?? 0) - dt;
        if (n.data.tick <= 0 && (over || this.phase === 'open')) {
          n.data.tick = 0.37;
          game.audio.synth('closebtn', (s) => s.knock([1150, 2050], 0.09, 0.025));
          if (game.rng() < 0.16) game.say(n, '닫힘 닫힘 닫힘', 1);
        }
        break;
      }
      case 'bag': {
        // turns round every now and then, and the bag with them
        n.data.turn = (n.data.turn ?? 1.5) - dt;
        if (n.data.turn < 0.55 && !n.data.warn) {
          n.data.warn = 1;
          game.fx.alert(n.person.head, 0.55);
        }
        if (n.data.turn <= 0) {
          n.data.turn = 2.9;
          n.data.warn = 0;
          n.data.spin = 1;
          n.data.hit = 0;
          game.audio.swish();
        }
        if (n.data.spin > 0) {
          n.data.spin -= dt * 2.2;
          n.yaw += dt * 9.5;
          const d = Math.hypot(p.x - n.pos.x, p.y - n.pos.y);
          if (!n.data.hit && d < 1.05 && game.body.y < 0.7) {
            n.data.hit = 1;
            game.hurt(8, (p.x - n.pos.x) / (d || 1), (p.y - n.pos.y) / (d || 1), 4, n);
            game.say(n, '뒤에 누구 있었어요?', 1.4);
          }
        }
        break;
      }
      default:
        n.yaw = lerpAngle(n.yaw, back + (over ? Math.sin(r.slot.y * 9) * 0.5 : 0), 1 - Math.exp(-dt * 5));
        if (over) game.lookAt(n, p, 1);
        else n.person.gaze.set(0, 0.9);
    }
    void zone;
  }

  /** The doors shut in his face. */
  private chase(dt: number): void {
    const { game, zone } = this;
    const c = this.chaser;
    if (!c) return;
    if (!c.hit) {
      c.x += dt * 5.6;
      if (c.x > 121.35) {
        c.x = 121.35;
        c.hit = true;
        game.audio.wallThud(1.3);
        game.audio.clang(0.8);
        game.feel.addTrauma(0.35);
        game.fx.pop('쿵', new THREE.Vector3(122.4, 1.5, 10.5), 'hit', 1.2);
        c.n.person.armsUp = 1;
      }
    }
    c.n.pos.set(c.x, 10.5);
    c.n.lift = 0.13;
    c.n.yaw = Math.PI / 2;
    c.ride.position.set(c.x, 0, 10.5);
    c.ride.rotation.y = 0;
    void zone;
  }

  npc(n: Npc, dt: number): void {
    if (n.state !== 'flying' || n.room !== this.cabin) return;
    if (this.zone.world.door < 0.6) return;
    // roughly toward the doors is good enough
    const v = n.flyVel;
    const sp = Math.hypot(v.x, v.z);
    if (sp < 1.5) return;
    const tx = DOOR.x - 1.4 - n.flyPos.x;
    const tz = DOOR.z - n.flyPos.z;
    const l = Math.hypot(tx, tz);
    const k = (v.x * tx + v.z * tz) / (sp * l);
    // the boss has had enough: nearly any kick will do
    if (k < (n === this.boss ? -0.4 : 0.45)) return;
    const want = Math.max(sp, 6);
    const e = 1 - Math.exp(-dt * 14);
    v.x += ((tx / l) * want - v.x) * e;
    v.z += ((tz / l) * want - v.z) * e;
    // under the lintel
    if (n.flyPos.x < 123.2 && n.flyPos.y > 1.5) n.flyPos.y += (1.4 - n.flyPos.y) * e;
  }

  comply(n: Npc): void {
    const r = this.riders.find((q) => q.n === n);
    const { game } = this;
    n.state = 'stand';
    if (n.room !== this.cabin) {
      game.say(n, pick(() => game.rng(), ['계단으로 갈게요', '다음 거 탈게요', '저 여기서 일해요']), 1.6);
      if (r) r.state = 'gone';
    } else if (r) {
      r.state = 'stay';
      r.slot = this.free(r.size);
      game.say(n, pick(() => game.rng(), ['저도 집에 가야 돼요', '밀지 마세요', '아 왜요']), 1.4);
    }
  }

  private beat = -1;
  private tune(k: number): void {
    const { game } = this;
    const step = Math.floor(this.all / 0.21);
    if (step === this.beat) return;
    this.beat = step;
    const i = step % 32;
    const chord = [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]][Math.floor(i / 8)];
    const f = (n: number): number => 261.6 * 2 ** (n / 12);
    game.audio.synth('liftmusic', (s) => {
      if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) for (const n of chord.slice(1)) s.tone(f(n), 0.2, 'triangle', 0.062 * k);
      if (i % 4 === 0) s.tone(f(chord[0] - 12), 0.3, 'triangle', 0.12 * k);
      const m = [11, -1, 14, 12, -1, 11, 7, -1, 9, -1, 12, 16, -1, 14, 12, -1, 5, -1, 9, 12, -1, 11, 9, -1, 7, -1, 11, 14, 17, -1, 14, -1][i];
      if (m >= 0) s.tone(f(m + 12), 0.24, 'sine', 0.125 * k);
    });
  }

  // ---------------------------------------------------------------- the floor that is not there

  private dark(): void {
    const { game, zone } = this;
    const w = zone.world;
    game.checkpoint('boss');
    this.set('dark');
    w.show('lift', 'fF');
    w.write('floor', 'F');
    game.audio.synth('jolt', (s) => {
      s.noise(0.5, 180, 0.7, 0.6, 'lowpass');
      s.tone(70, 0.5, 'sawtooth', 0.2, 34);
    });
    game.feel.addTrauma(0.5);
  }

  private bossTurn(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    const b = this.boss;
    const say = zone.words;
    switch (this.phase) {
      case 'dark': {
        const t = this.t;
        const flick = t < 2.6 ? (Math.sin(t * 47) * Math.sin(t * 31) > -0.2 ? 1 : 0.15) : 0.5;
        w.gain.cab = t > 5.2 ? Math.min(1.35, w.gain.cab + dt * 2) : flick;
        const at = (s: number): boolean => t >= s && t - dt < s;
        if (at(1.4)) {
          this.ding();
          w.doorWant = 1;
          game.audio.doorSlide();
        }
        if (at(2.8)) game.say(this.riders.find((r) => r.n.room === this.cabin && r.n.state === 'stand')?.n ?? null, '누가 눌렀어요?', 1.5);
        if (at(3.7)) {
          w.doorWant = 0;
          game.audio.doorSlide();
        }
        if (at(4.15)) {
          // a hand in the gap
          w.doorWant = 1;
          game.audio.doorBlocked();
          game.feel.addTrauma(0.3);
          const n = spawnBoss(game, zone, w.rooms.fF, 121.1, DOOR.z, { hp: 999, guard: true, moves: this.moves(0), react: (q, m) => this.react(q, m), ring: 2.2 }, Math.PI / 2);
          this.boss = n;
          this.pile = carry(n, 'pile', 1.1);
          // once there is something to see through the gap
          game.later(430, () => {
            if (this.boss !== n) return;
            chiefIn(game, n, {
              hi: say.enter[0], far: 0, pile: true,
              // in he comes, and nobody else can stand anywhere
              hero: () => {
                n.data.come = 1;
                const y = this.cabin.floorAt(125, DOOR.z);
                return [{ p: new THREE.Vector3(125.7, y + 0.7, DOOR.z + 0.95), l: new THREE.Vector3(122.4, y + 1.35, DOOR.z), fov: 58, roll: -0.06 }, { p: new THREE.Vector3(126.0, y + 0.55, DOOR.z + 0.8), l: new THREE.Vector3(123.3, y + 1.35, DOOR.z), fov: 54 }];
              },
              after: () => void (n.data.come = 1),
            });
          });
        }
        if (at(5.0)) {
          // nobody else wants to ride with him
          let i = 0;
          for (const r of this.riders) {
            if (r.n.room !== this.cabin || r.n.state !== 'stand') continue;
            const q = r.n;
            r.state = 'leave';
            r.role = 'quiet';
            r.t = 0;
            q.person.own = null;
            q.person.dance = 0;
            q.person.worry = 1;
            q.person.headDown = 0;
            r.way = [new THREE.Vector2(DOOR.x + 0.3, DOOR.z + (i % 2 ? 0.6 : -0.6)), new THREE.Vector2(117.4, DOOR.z + (i % 2 ? 1.7 : -1.7) + i * 0.1)];
            if (i < 3) game.later(150 + i * 350, () => game.say(q, ['저 여기서 내릴게요', '저도요', '걸어갈게요'][i % 3], 1.4));
            i += 1;
          }
        }
        if (b?.data.come) {
          b.person.gunUp = Math.max(0, b.person.gunUp - dt);
          if (b.room !== this.cabin || b.pos.x < 123.3) stroll(b, [new THREE.Vector2(123.6, DOOR.z)], game.cine.on ? 1.1 : 1.6, dt);
        }
        if (t > 7.4 && !game.cine.on && b && b.pos.x > 123.2) {
          this.startRound();
        }
        break;
      }
      case 'boss':
        this.fightHim(dt);
        break;
      case 'dizzy':
        this.dizzy(dt);
        break;
      case 'out':
        this.outside(dt);
        break;
      default:
        break;
    }
  }

  private startRound(): void {
    const { game, zone } = this;
    const b = this.boss!;
    zone.world.doorWant = 0;
    game.audio.doorSlide();
    this.set('boss');
    this.hp = this.rounds[this.round];
    if (b.data.wide) (b as { radius: number }).radius = b.data.wide;
    const f = b.f!;
    f.moves = this.moves(this.round);
    f.mv = null;
    f.speedK = 1 + this.round * 0.1;
    f.windK = 1 - this.round * 0.07;
    f.dmgK = 0.9 + this.round * 0.08;
    f.awake = true;
    f.cool = 0.9;
    if (b.person.own && !this.pile?.visible) b.person.own = null;
    this.pulled = false;
  }

  /** All of him that is left, over the three rounds. */
  private left(): number {
    let c = Math.max(0, this.hp);
    let all = 0;
    for (const [i, r] of this.rounds.entries()) {
      all += r;
      if (i > this.round) c += r;
    }
    return c / all;
  }

  private react(b: Blow, n: Npc): BlowResult | null {
    if (this.phase === 'dizzy') return 'trip';
    if (this.phase !== 'boss') return 'block';
    const { game } = this;
    const f = n.f!;
    const open = f.state === 'recover' || f.state === 'stagger';
    if (game.fight.blocks(n, b)) return null;
    this.hp -= b.dmg * (open ? 1.5 : 1);
    if (!this.pulled && this.round !== 1 && this.hp < this.rounds[this.round] * 0.5) {
      // enough of paper: who lets go first
      this.pulled = true;
      this.hp = Math.max(this.hp, this.rounds[this.round] * 0.3);
      n.person.flash = 0.9;
      game.later(240, () => {
        if (this.phase !== 'boss' || this.boss !== n || !n.standing) return;
        const o = chiefDuel(game);
        const { pile } = this;
        if (pile?.visible) {
          // one sheet at a time
          const { hold, won, lost } = o;
          o.hold = (s, q) => {
            pile.visible = false;
            return hold!(s, q);
          };
          o.won = (s, k) => {
            pile.visible = true;
            won?.(s, k);
          };
          o.lost = (s, k) => {
            pile.visible = true;
            lost?.(s, k);
          };
        }
        struggle(game, n, o, this.round);
      });
      return 'hurt';
    }
    if (this.hp <= 0) {
      this.swoon();
      n.person.flash = 0.9;
      return 'hurt';
    }
    return null;
  }

  /** Had enough of this floor: swaying, and the doors open behind him. */
  private swoon(): void {
    const { game, zone } = this;
    const b = this.boss!;
    this.hp = 0;
    this.set('dizzy');
    // nobody can hold him in a corner while he reels to the doors
    b.data.wide = b.radius;
    (b as { radius: number }).radius = 0.03;
    game.fight.stun(b, 9);
    b.f!.t = -9;
    const w = zone.world;
    const next: FloorId = (['f3', 'fB', 'f1'] as const)[this.round];
    for (const r of [...this.riders]) if (r.n.room !== this.cabin) this.drop(r);
    w.show('lift', next);
    if (next === 'f3') {
      // the new ones, all in a row
      for (let i = 0; i < 5; i += 1) this.crew.push(() => this.add('bow', w.rooms.f3, 119.4, DOOR.z + (i - 2) * 0.8, 'gone', i));
    }
    game.slowmo(0.6);
    game.audio.strike();
    game.later(650, () => {
      w.write('floor', next === 'f3' ? '3' : next === 'fB' ? 'B1' : '1');
      this.ding();
      w.doorWant = 1;
      game.audio.doorSlide();
      game.hint('throwout', '문 밖으로 {hit}', { again: true, dur: 3 });
    });
  }

  private fightHim(dt: number): void {
    const { game, zone } = this;
    const b = this.boss!;
    game.boss(STARS.chief.name, this.left());
    const w = zone.world;
    // up and down meanwhile
    const show = [['F', '3'], ['2', '1', 'B1'], ['1', '2', '3', '2', '1']][this.round];
    w.write('floor', show[Math.min(show.length - (this.hp > 0 ? 2 : 1), Math.floor(this.t / 5))] ?? show[0]);
    this.talkT -= dt;
    if (this.talkT <= 0 && b.state === 'stand' && b.f!.state === 'near') {
      this.talkT = 5 + game.rng() * 3;
      game.say(b, pick(() => game.rng(), zone.words.liftSay), 2, 'loud');
    }
    this.steam(dt);
  }

  private steam(dt: number): void {
    const { game } = this;
    const b = this.boss;
    if (!b || this.round === 0) return;
    b.data.steam = (b.data.steam ?? 0) - dt;
    if (b.data.steam > 0 || b.state !== 'stand') return;
    b.data.steam = this.round === 1 ? 0.5 : 0.22;
    for (const s of [-1, 1]) {
      const p = spot(b, s * 0.26, 1.62, 0);
      game.fight.motes.puff(p.x, p.y, p.z, { vx: Math.cos(b.yaw) * s * 0.6, vy: 0.7, vz: -Math.sin(b.yaw) * s * 0.6, life: 0.6, size: 0.16, grow: 0.5, color: '#ffffff' });
    }
  }

  private dizzy(dt: number): void {
    const { game, zone } = this;
    const b = this.boss!;
    const w = zone.world;
    game.boss(STARS.chief.name, this.left());
    if (b.room !== this.cabin) {
      // that is him gone, for one floor
      this.set('out');
      if (this.round >= this.rounds.length - 1) {
        this.keep = true;
        zone.next(game, 'lobby');
        return;
      }
      game.slowmo(0.9);
      game.audio.throwWhoosh(1);
      game.say(b, zone.words.out[this.round] ?? zone.words.out[0], 1.6, 'loud');
      return;
    }
    if (b.state === 'down' && b.downTimer > 0.6) b.downTimer = 0.6;
    if (b.state === 'stand') {
      if (b.f!.state !== 'stagger') game.fight.stun(b, 8, true);
      b.f!.t = -5;
      b.person.turn.z = Math.sin(this.all * 3.1) * 0.12;
      b.person.turn.x = Math.cos(this.all * 2.3) * 0.06;
      // out of any corner and in front of the doors, whoever stands there
      const dx = 123.7 - b.pos.x;
      const dz = DOOR.z - b.pos.y;
      const l = Math.hypot(dx, dz);
      if (l > 0.05) {
        const v = Math.min(3.2, l * 5) * dt;
        b.pos.x += (dx / l) * v;
        b.pos.y += (dz / l) * v;
      }
    }
    if (this.t > 11 && b.state === 'stand') {
      // nobody took the chance
      this.hp = this.rounds[this.round] * 0.3;
      if (b.data.wide) (b as { radius: number }).radius = b.data.wide;
      b.person.turn.set(0, 0, 0);
      game.fight.set(b, 'near');
      w.doorWant = 0;
      this.set('boss');
    }
  }

  /** He is out. The doors shut, and there is a while of music. */
  private outside(dt: number): void {
    const { game, zone } = this;
    const b = this.boss!;
    const w = zone.world;
    game.boss(STARS.chief.name, this.left());
    const at = (s: number): boolean => this.t >= s && this.t - dt < s;
    if (at(1.5)) {
      w.doorWant = 0;
      game.audio.doorSlide();
    }
    if (at(2.6)) {
      game.audio.synth('liftgo', (s) => s.tone(92, 1.1, 'triangle', 0.13, 118));
      game.removeNpc(b);
      this.boss = null;
      for (const r of [...this.riders]) if (r.n.room !== this.cabin) this.drop(r);
      this.round += 1;
      this.hp = this.rounds[this.round];
      const next: FloorId = this.round === 1 ? 'f2' : 'f1';
      w.show('lift', next);
      w.write('floor', this.round === 1 ? '3' : 'B1');
      game.heal(12);
    }
    if (this.t > 2.8 && this.t < 5.2) {
      this.tune(1);
      // somebody is running down the stairs
      if (Math.floor(this.t * 7) !== Math.floor((this.t - dt) * 7)) game.audio.synth('stairs', (s) => s.tone(95 * s.pitch(0.15), 0.06, 'sine', 0.16, 50));
    }
    if (at(5.3)) {
      w.write('floor', this.round === 1 ? '2' : '1');
      this.ding();
      w.doorWant = 1;
      game.audio.doorSlide();
      const n = spawnBoss(game, zone, w.rooms[w.at], 120.6, DOOR.z, { hp: 999, guard: true, moves: this.moves(this.round), react: (q, m) => this.react(q, m), ring: 2.2 }, Math.PI / 2);
      this.boss = n;
      n.person.sweatAmount = 1;
      // out of breath
      n.person.own = (p, t) => {
        if (n.data.fit) return;
        p.add('chest', 0.5 + Math.sin(t * 7) * 0.08);
        hand(p, 'L', 1, 0.14, 0.5, 0.2);
        hand(p, 'R', 1, -0.14, 0.5, 0.2);
      };
      game.later(500, () => game.say(n, zone.words.enter[this.round], 2, 'loud'));
    }
    if (this.t > 6.9 && b) {
      b.data.fit = 1;
      const n = this.boss!;
      n.data.fit = 1;
      if (n.room !== this.cabin || n.pos.x < 123.3) stroll(n, [new THREE.Vector2(123.7, DOOR.z)], 2.2, dt);
      else this.startRound();
    }
  }

  // ---------------------------------------------------------------- what he does

  private moves(round: number): Move[] {
    const { game, zone } = this;
    const fight = game.fight;
    const list: Move[] = [
      {
        // three folders, one after the other
        id: 'papers', wind: 0.62, strike: 0.95, recover: 0.9, cool: [1.0, 1.7], near: 1.6, far: 5, pose: 'throw',
        act: (n, _q, dt) => {
          const f = n.f!;
          fight.aimAt(n, dt, 8);
          const k = Math.floor(f.t / 0.3);
          n.person.strike = (f.t % 0.3) / 0.3;
          n.person.windup = 1 - n.person.strike;
          if (k + 1 > (n.data.thrown ?? 0) && (n.data.thrown ?? 0) < 3) {
            n.data.thrown = k + 1;
            fight.fire(n, { prop: 'folder', dmg: 7, spread: [0, 0.16, -0.16][k] ?? 0, scale: 1.7, speed: 8.5 });
          }
        },
        start: (n) => void (n.data.thrown = 0),
      },
      {
        // the whole pile, from above
        id: 'pile', area: { shape: 'fan', r: 2.1, w: 0.6 }, wind: 0.66, strike: 0.26, recover: 1.05, cool: [0.9, 1.5], near: 0, far: 1.75, pose: 'slam', answer: 2.4,
        act: (n, q, dt, first) => {
          fight.dashOn(n, 2.2, dt);
          if (q > 0.35) fight.tryHit(n, 1.7, 15, 7);
          if (first) {
            game.audio.wallThud(1);
            game.feel.addTrauma(0.3);
            paperBurst(game, spot(n, 0, 0.8, 0.8), n.room, 7);
          }
        },
      },
    ];
    if (round >= 1) {
      list.push({
        // when he was young: three rings, one for each sentence
        id: 'talk', ask: 'jump', wind: 0.7, strike: 2.3, recover: 1.1, cool: [1.6, 2.4], near: 0, far: 4.5, pose: 'hug',
        want: () => 1.2,
        start: (n) => {
          n.data.rings = 0;
          game.say(n, zone.words.talk, 2.6, 'loud');
        },
        act: (n, _q, dt) => {
          fight.aimAt(n, dt, 4);
          const k = Math.floor(n.f!.t / 0.78);
          if (k < 3 && k + 1 > n.data.rings) {
            n.data.rings = k + 1;
            fight.shock(n, 5.5, 4.4, 10, '#ffb24a');
            game.audio.synth('lecture', (s) => {
              // the weight of every sentence, on the floor
              s.noise(0.16, 420, 0.8, 0.3, 'lowpass');
              s.tone(118, 0.26, 'triangle', 0.24, 62);
              s.noise(0.05, 1500, 1.2, 0.09);
            });
            n.person.flinch = 0.2;
          }
          n.person.mouthOpen = 0.6 + Math.sin(n.f!.t * 24) * 0.4;
        },
        end: (n) => void (n.person.mouthOpen = 0),
      });
      list.push({
        // the tie comes off
        id: 'tie', area: { shape: 'lane', r: 3.6, w: 0.42 }, wind: 0.6, strike: 0.34, recover: 1.0, cool: [1.0, 1.6], near: 1.2, far: 3.4, pose: 'throw', answer: 1.9,
        act: (n, q, _dt, first) => {
          const f = n.f!;
          if (first) {
            game.audio.snap(5);
            this.whip(n);
          }
          // long and thin: a step to the side is enough
          if (q > 0.25 && !f.landed) {
            const p = game.body.pos;
            const dx = p.x - n.pos.x;
            const dz = p.y - n.pos.y;
            const along = dx * f.dx + dz * f.dz;
            const off = Math.abs(dx * f.dz - dz * f.dx);
            if (along > 0 && along < 3.5 && off < 0.42 && game.body.move !== 'slide' && game.body.y < 1.1) {
              f.landed = true;
              game.hurt(13 * f.dmgK, f.dx, f.dz, 6, n);
              game.audio.snap(2);
            }
          }
        },
      });
    }
    if (round >= 2) {
      list.push({
        // right across the cabin, and into the mirror
        id: 'rush', area: { shape: 'lane', r: 4.4, w: 0.62 }, wind: 0.75, strike: 0.8, recover: 0.7, cool: [1.1, 1.8], near: 1.5, far: 5, pose: 'charge', answer: 2.3, running: true,
        want: () => 1.7,
        act: (n, _q, dt) => {
          const f = n.f!;
          const ok = fight.dashOn(n, 8.6, dt);
          fight.tryHit(n, 0.95, 18, 9);
          if (ok && n.pos.x > 122.6 && n.pos.x < 126.75 && n.pos.y > 8.5 && n.pos.y < 12.5) return false;
          n.pos.set(clamp(n.pos.x, 122.65, 126.7), clamp(n.pos.y, 8.55, 12.45));
          this.smash(n);
          fight.stun(n, 2.1);
          f.push.set(-f.dx * 3, -f.dz * 3);
          return true;
        },
      });
    }
    return list;
  }

  private readonly lash = new THREE.Group();
  private lashT = 0;
  private whip(n: Npc): void {
    if (this.lash.children.length === 0) {
      const m = makeProp('necktie');
      this.lash.add(m);
      this.zone.world.group.add(this.lash);
    }
    const f = n.f!;
    this.lash.position.set(n.pos.x + f.dx * 0.4, 1.15, n.pos.y + f.dz * 0.4);
    this.lash.rotation.y = Math.atan2(f.dx, f.dz);
    this.lashT = 0.34;
    this.lash.visible = true;
  }

  private smash(n: Npc): void {
    const { game } = this;
    const at = spot(n, 0, 1.4, 0.3);
    const mirror = n.pos.x > 126.2;
    game.audio.wallThud(1.4);
    if (mirror) {
      game.audio.glass();
      game.fx.shards(at, new THREE.Vector3(-1, 0.2, 0), 34);
    }
    game.fx.pop(mirror ? '쨍' : '쿵', at, 'hit', 1.3);
    game.feel.addTrauma(0.6);
  }

  // ---------------------------------------------------------------- every frame

  animate(dt: number): void {
    if (this.lashT > 0) {
      this.lashT -= dt;
      const q = 1 - this.lashT / 0.34;
      this.lash.scale.set(1, 1, 0.2 + Math.sin(Math.min(1, q * 1.3) * Math.PI) * 0.95);
      if (this.lashT <= 0) this.lash.visible = false;
    }
  }

  /** Red in the face: more every time. */
  get heat(): { n: Npc; k: number } | null {
    return this.boss ? { n: this.boss, k: this.round } : null;
  }

  shadows(put: ShadowPut): void {
    for (const r of this.riders) if (r.thing) put(r.thing.position.x, 0, r.thing.position.z, 0.6, 0, 0.5);
    if (this.chaser) put(this.chaser.x, 0, 10.5, 0.6, 0, 0.5);
  }

  lost(): [string, string[]] {
    if (this.boss) return [`${this.zone.words.boss}과 단둘이`, ['1층까지 얼마 안 남았었다', '주말에 등산 약속이 잡혔다']];
    return ['정원 초과', ['여덟 명 타는 엘리베이터였다', '다음 엘리베이터는 15분 뒤']];
  }

  objective(): string {
    if (this.phase === 'full' && this.counted > LIMIT) return `정원 초과. ${this.counted - LIMIT}명 내보내기`;
    if (this.phase === 'dizzy') return `${this.zone.words.boss} 문 밖으로 차기`;
    if (this.phase === 'boss') return `${this.zone.words.boss} 버티기`;
    return '1층까지';
  }

  goal(): [number, number, number?] | null {
    return null;
  }

  debug(): Record<string, unknown> {
    const b = this.boss;
    return {
      lift: this.phase, floor: this.zone.world.at, n: this.counted, limit: LIMIT, round: this.round, hp: +this.hp.toFixed(1), door: +this.zone.world.door.toFixed(2), lt: +this.t.toFixed(1),
      riders: this.riders.filter((r) => r.n.room === this.cabin && r.n.state === 'stand').map((r) => [r.role, +r.n.pos.x.toFixed(2), +r.n.pos.y.toFixed(2)]),
      him: b ? [+b.pos.x.toFixed(2), +b.pos.y.toFixed(2), b.state, b.f?.state, b.f?.mv?.id ?? null, b.room.id] : null,
    };
  }

  dispose(): void {
    const { game } = this;
    game.boss('', null);
    this.zone.world.gain.cab = 1.35;
    this.lash.removeFromParent();
    if (this.chaser) {
      this.chaser.ride.removeFromParent();
      game.removeNpc(this.chaser.n);
    }
    for (const r of [...this.riders]) this.drop(r);
    if (this.boss && !this.keep) game.removeNpc(this.boss);
  }
  /** They have had their hands on the same sheet in this round already. */
  private pulled = false;
  /** He goes on into the lobby. */
  private keep = false;
  get flying(): Npc | null {
    return this.keep ? this.boss : null;
  }
}
