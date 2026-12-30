import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { makeProp } from '../../entities/Props';
import { hand, spot } from '../../game/cast/kit';
import type { Drive, GameApi, ShadowPut } from '../../game/zone';
import type { Box2, Room } from '../../world/Rooms';
import { clamp, faceTo, Part, smooth, spawnBoss, stand, type Tuesday } from './kit';

/**
 * The ground floor: a gate that says when it is time to go home, dinner for nine on its way up, and a
 * revolving door with the boss in it. One compartment each; whoever comes by on the street side gets out.
 */
const C = { x: 100, z: 10.5 };
const GX = 113;
const QUARTER = Math.PI / 2;

interface Gate {
  z: number;
  leaves: THREE.Object3D[];
  box: Box2;
  open: number;
  want: number;
}

export class Lobby extends Part {
  private phase: 'walk' | 'door' | 'out' = 'walk';
  private t = 0;
  private readonly boss: Npc;
  /** Thrown out of the lift: still on his way across the lobby. */
  private fly: { from: THREE.Vector3; t: number } | null = null;
  /** His compartment, and the player's. */
  private his = 0;
  private mine = 0;
  private said = 0;
  private wasNear = false;
  private rounds = 0;
  private ease = 0;
  private readonly from = new THREE.Vector2();
  private lastHead = 0;
  private readonly gates: Gate[] = [];
  private told = false;
  private wait = 0;
  private guard: Npc | null = null;
  private rider: Npc | null = null;
  private meal: THREE.Object3D | null = null;
  private outT = 0;
  private turnFrom = 0;
  private done = false;

  constructor(game: GameApi, zone: Tuesday, boss: Npc | null) {
    super(game, zone);
    const w = zone.world;
    w.show('lobby', 'f1');
    w.write('floor', '1');
    w.spin = 0.55;
    if (boss) {
      this.boss = boss;
      this.fly = { from: boss.flyPos.clone(), t: 0 };
    } else {
      this.boss = spawnBoss(game, zone, w.rooms.f1, 100.8, 10.5, { hp: 99 });
      w.door = 0;
      w.doorWant = 0;
      this.stuck();
    }
    this.boss.f = null;
    this.furnish();
    this.people();
  }

  private furnish(): void {
    const w = this.zone.world;
    for (let i = 0; i < 5; i += 1) {
      const z = 7.3 + i * 1.6;
      const leaves = [-1, 1].map((s) => {
        const g = new THREE.Group();
        g.add(w.thing('flap'));
        g.position.set(GX, 0, z + s * 0.66);
        g.scale.z = -s;
        w.group.add(g);
        return g;
      });
      const box: Box2 = { minX: GX - 0.06, maxX: GX + 0.06, minZ: z - 0.66, maxZ: z + 0.66, top: 0.78, stuff: 'gate', stand: false };
      const g: Gate = { z, leaves, box, open: 0, want: 0 };
      box.onKick = () => this.swing(g);
      w.rooms.f1.obstacles.push(box);
      this.gates.push(g);
    }
  }

  private people(): void {
    const { game, zone } = this;
    const f1 = zone.world.rooms.f1;
    const plain = { phone: false, backpack: undefined, scarf: undefined, mask: false, earphones: false, glasses: false };
    const g = game.spawnNpc('none', { ...game.randomLook('stand'), ...plain, outfit: 'uniform', top: '#2f3d5c', hat: '#22304a', hairStyle: 'cap', hair: '#2c2320' }, 110.2, 4.2, 0, f1, zone);
    g.state = 'stand';
    this.guard = g;
    // what the boss ordered at half past five
    const r = game.spawnNpc('none', { ...game.randomLook('stand'), ...plain, outfit: 'padding', top: '#d2694f', hair: '#2c2320', hairStyle: 'short' }, 109.4, 9.2, Math.PI / 2, f1, zone);
    r.state = 'stand';
    const box = makeProp('cartons');
    box.scale.setScalar(0.86);
    box.position.set(0, 0.1, 0.34);
    r.person.chest.add(box);
    r.person.own = (p) => {
      if (box.parent !== r.person.chest) return;
      hand(p, 'L', 1, 0.2, 0.68, 0.3);
      hand(p, 'R', 1, -0.2, 0.68, 0.3);
    };
    this.rider = r;
  }

  begin(): void {
    const { game, zone } = this;
    game.checkpoint('lobby');
    game.boss(zone.words.boss, null);
    if (this.fly) {
      game.slowmo(1.1);
      game.audio.throwWhoosh(1.3);
      game.feel.punchFov(8);
      game.say(this.boss, zone.words.out[2], 1.8, 'loud');
    }
  }

  // ---------------------------------------------------------------- him, round and round

  private stuck(): void {
    const { zone } = this;
    const b = this.boss;
    const w = zone.world;
    // the compartment that is open to the lobby just now
    this.his = this.facing(0);
    b.state = 'seated';
    b.lift = 0;
    b.person.sitting = false;
    b.person.pose.rotation.set(0, 0, 0);
    b.person.turn.set(0, 0, 0);
    b.person.own = (p, t) => {
      // both palms on the wing in front
      hand(p, 'L', 1, 0.17, 1.1 + Math.sin(t * 5) * 0.02, 0.36);
      hand(p, 'R', 1, -0.17, 1.1 - Math.sin(t * 5) * 0.02, 0.36);
      p.add('chest', 0.14);
    };
    w.spin = Math.max(w.spin, 1.5);
  }

  /** Middle of a compartment, as an angle round the post (0 = the lobby side, pi = the street). */
  private angle(k: number): number {
    const a = this.zone.world.turn + (k + 0.5) * QUARTER;
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  private facing(at: number): number {
    let best = 0;
    let top = 9;
    for (let k = 0; k < 4; k += 1) {
      const d = Math.abs(Math.atan2(Math.sin(this.angle(k) - at), Math.cos(this.angle(k) - at)));
      if (d < top) {
        top = d;
        best = k;
      }
    }
    return best;
  }

  private carryHim(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    const b = this.boss;
    const a = this.angle(this.his);
    b.pos.set(C.x + Math.cos(a) * 0.86, C.z - Math.sin(a) * 0.86);
    b.room = b.pos.x > C.x ? w.rooms.f1 : w.rooms.out;
    b.yaw = a + Math.PI;
    const p = b.person;
    p.walkAmount = clamp(w.spin * 0.7, 0.3, 1);
    p.walkPhase += dt * w.spin * 3.4;
    game.lookAt(b, game.player.pos, 1);
    // what he still had to say, one bit every time he comes by
    const side = this.phase === 'out' ? Math.PI : 0;
    const near = Math.abs(Math.atan2(Math.sin(a - side), Math.cos(a - side))) < 0.8;
    if (near && !this.wasNear && !this.done) {
      const { door } = zone.words;
      game.say(b, door[this.said % door.length], 0.9, 'loud');
      this.said += 1;
    }
    this.wasNear = near;
  }

  // ---------------------------------------------------------------- the gates

  private swing(g: Gate): void {
    const { game, zone } = this;
    if (g.want > 0) return;
    g.want = 1;
    const list = zone.world.rooms.f1.obstacles;
    const i = list.indexOf(g.box);
    if (i >= 0) list.splice(i, 1);
    game.audio.clang(0.9);
    game.audio.synth('gateopen', (s) => {
      for (let k = 0; k < 4; k += 1) s.tone(k % 2 ? 1040 : 830, 0.12, 'square', 0.07, undefined, 0.1 + k * 0.13);
    });
    game.feel.addTrauma(0.25);
    game.fx.pop('철컥', new THREE.Vector3(GX, 1.3, g.z), 'hit', 1);
    game.later(700, () => game.sayAt(() => new THREE.Vector3(GX, 1.35, g.z), '안녕히 가세요', 1.8, 'driver'));
    game.later(1500, () => {
      if (this.guard) game.say(this.guard, '그거 원래 카드 대는 거예요', 2.2);
    });
  }

  // ---------------------------------------------------------------- in the door

  private stepIn(): void {
    const { game, zone } = this;
    const p = game.player.pos;
    const k = this.facing(0);
    if (k === this.his) return;
    this.phase = 'door';
    this.mine = k;
    this.ease = 0;
    this.rounds = 0;
    this.from.copy(p);
    this.lastHead = this.head();
    game.body.rideEye = 1.6;
    game.body.set('ride');
    game.audio.slide();
    game.hint('revolve', '{fwd} 들어가기  {hit} 문 밀기', { dur: 4 });
    void zone;
  }

  private head(): number {
    // where the feet are going, and a little toward the street
    const a = this.angle(this.mine);
    return Math.atan2(-Math.sin(a) * 0.5 - 0.75, -Math.cos(a) * 0.5);
  }

  drive(dt: number, d: Drive): void {
    const { game, zone } = this;
    if (this.phase !== 'door' || dt <= 0) return;
    const w = zone.world;
    this.ease = Math.min(1, this.ease + dt * 3.6);
    const a = this.angle(this.mine);
    const k = smooth(this.ease, 0, 1);
    const x = C.x + Math.cos(a) * 0.8;
    const z = C.z - Math.sin(a) * 0.8;
    const b = game.body;
    b.pos.set(this.from.x + (x - this.from.x) * k, this.from.y + (z - this.from.y) * k);
    b.vel.set(0, 0);
    b.y = 0;
    b.room = b.pos.x > C.x ? w.rooms.f1 : w.rooms.out;
    const h = this.head();
    const dh = Math.atan2(Math.sin(h - this.lastHead), Math.cos(h - this.lastHead));
    this.lastHead = h;
    game.aim(game.camYaw + dh, game.camPitch);
    const off = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)));
    if (this.ease >= 1 && off < 0.5 && d.y > 0.25) this.stepOut();
    else if (off < 0.1 && this.rounds >= 0) {
      this.rounds += 1;
      if (this.rounds > 90) this.stepOut();
    }
  }

  hit(): boolean {
    const { game, zone } = this;
    if (this.phase !== 'door') return false;
    const w = zone.world;
    w.spin = Math.min(6.5, w.spin + 1.7);
    game.swing('front');
    game.audio.kickHit(0.8);
    game.audio.clang(0.4);
    game.feel.addTrauma(0.25);
    if (w.spin > 3.4) game.say(this.boss, zone.words.out[0], 0.9, 'loud');
    return true;
  }

  private stepOut(): void {
    const { game, zone } = this;
    const w = zone.world;
    this.phase = 'out';
    this.outT = 0;
    const p = game.body.pos;
    game.placePlayer(w.rooms.out, Math.min(98.2, p.x), clamp(p.y, 9.9, 11.1), game.camYaw);
    game.body.set('walk');
    game.body.vel.set(-3, 0);
    game.audio.setWind(3);
    game.audio.resolve();
    w.spin = Math.max(1.7, w.spin);
    this.turnFrom = game.camYaw;
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    const { game, zone } = this;
    const w = zone.world;
    const p = game.player.pos;
    const b = this.boss;
    this.t += dt;
    // whatever pushes the door, it runs down to a walk again
    if (!this.fly) w.spin += (1.35 - w.spin) * (1 - Math.exp(-dt * 0.5));
    if (!this.fly) this.carryHim(dt);
    if (game.player.room !== w.rooms.lift && p.x < 120.5) w.doorWant = 0;
    // ---- the flaps
    for (const g of this.gates) {
      g.open += (g.want - g.open) * (1 - Math.exp(-dt * 11));
      for (const [i, l] of g.leaves.entries()) l.rotation.y = (i === 0 ? -1 : 1) * g.open * 1.5;
    }
    if (!this.told && p.x < 116.4 && p.x > GX) {
      this.told = true;
      const z = this.gates.reduce((a, g) => (Math.abs(g.z - p.y) < Math.abs(a - p.y) ? g.z : a), 99);
      game.sayAt(() => new THREE.Vector3(GX, 1.35, z), '퇴근 시간이 아닙니다', 2, 'driver');
      game.audio.synth('gateno', (s) => {
        s.tone(300, 0.18, 'square', 0.1);
        s.tone(300, 0.26, 'square', 0.1, undefined, 0.24);
      });
      game.hint('gate', '{hit} 차기  {jump} 넘기', { dur: 3 });
    }
    // still standing in front of the flaps
    this.wait = p.x > GX && p.x < GX + 0.9 && this.gates.some((g) => g.want === 0 && Math.abs(g.z - p.y) < 0.7) ? this.wait + dt : 0;
    if (this.wait > 1.6) {
      this.wait = -2.5;
      game.hint('gate', '{hit} 차기  {jump} 넘기', { again: true, dur: 2.4 });
    }
    this.dinner(dt);
    if (this.guard) faceTo(this.guard, p.x, p.y, dt, 3);
    // ---- the door
    if (this.phase === 'walk' && !this.fly && p.x < C.x + 1.75 && Math.abs(p.y - C.z) < 1.15 && this.t > 0.3) this.stepIn();
    if (this.phase === 'out') this.outside(dt);
    void b;
  }

  /** Twelve rolls of gimbap for nine people who are staying. */
  private dinner(dt: number): void {
    const { game } = this;
    const r = this.rider;
    if (!r || r.state !== 'stand') return;
    const p = game.player.pos;
    faceTo(r, p.x, p.y, dt, 5);
    stand(r, dt);
    const d = Math.hypot(p.x - r.pos.x, p.y - r.pos.y);
    if (d < 6.5 && !r.data.asked) {
      r.data.asked = 1;
      game.say(r, '9층 김밥 열두 줄이요', 2.2, 'loud');
    }
    if (d < 1.7 && r.data.asked && !r.data.gave) {
      r.data.gave = 1;
      game.say(r, '한 줄 드세요', 1.8);
      const m = makeProp('gimbap');
      m.scale.setScalar(2.2);
      m.position.copy(spot(r, 0, 1.2, 0.5));
      game.scene.add(m);
      this.meal = m;
      game.later(420, () => {
        if (!this.meal) return;
        this.meal.removeFromParent();
        this.meal = null;
        game.heal(30);
        game.audio.coin(3);
        game.fx.pop('체력 +30', game.headPos(r), 'good', 1);
      });
    }
    if (this.meal) this.meal.position.y += dt * 0.6;
  }

  /** The street. One look back. */
  private outside(dt: number): void {
    const { game, zone } = this;
    const at = (s: number): boolean => this.outT >= s && this.outT - dt < s;
    this.outT += dt;
    if (this.outT > 0.7 && this.outT < 1.7) {
      const p = game.player.pos;
      const want = Math.atan2(C.x - p.x, C.z - p.y);
      const k = smooth(this.outT, 0.7, 1.7);
      const d = Math.atan2(Math.sin(want - this.turnFrom), Math.cos(want - this.turnFrom));
      game.aim(this.turnFrom + d * k, game.camPitch * (1 - k) + 0.02 * k);
    }
    if (at(0.1)) game.banner('퇴근', '');
    if (at(2.2)) {
      this.done = true;
      game.say(this.boss, zone.words.last, 3, 'loud');
    }
    if (at(4.4)) game.finish('won', '퇴근', [`${zone.words.boss}은 아직 회전문 안`, '저녁 김밥은 열한 줄 남았다']);
  }

  npc(n: Npc, dt: number): void {
    const f = this.fly;
    if (n !== this.boss || !f || dt <= 0) return;
    // over the gates and into the door: no luck involved
    const { game } = this;
    f.t += dt;
    const T = 1.5;
    const q = Math.min(1, f.t / T);
    const x = f.from.x + (101.1 - f.from.x) * q;
    const z = f.from.z + (C.z - f.from.z) * q;
    const y = f.from.y + (0.9 - f.from.y) * q + Math.sin(q * Math.PI) * 1.9;
    n.flyPos.set(x, y, z);
    n.flyVel.set(0, 0, 0);
    if (q < 1) return;
    this.fly = null;
    game.audio.glass();
    game.audio.wallThud(0.8);
    game.feel.addTrauma(0.6);
    game.fx.pop('퍽', new THREE.Vector3(101.2, 1.7, C.z), 'hit', 1.4);
    game.fx.burst(new THREE.Vector3(101.2, 1.2, C.z), 1.3, 0.05);
    this.zone.world.spin = 7;
    this.stuck();
  }

  comply(n: Npc): void {
    if (n === this.guard) this.game.say(n, '저 경비예요', 1.6);
    else if (n === this.rider) this.game.say(n, '김밥은 괜찮아요', 1.6);
  }

  entered(_from: Room, to: Room): void {
    if (to === this.zone.world.rooms.f1) this.game.audio.setWind(0);
  }

  shadows(put: ShadowPut): void {
    for (const g of this.gates) put(GX, 0, g.z, 0.4, 0, 0.18);
  }

  lost(): [string, string[]] {
    return ['1층에서 쓰러짐', ['여기까지 와서', '회전문은 아직 돌고 있다']];
  }

  /** The same as in the fight before it, all the way to the doors. */
  music(): 'subway' {
    return 'subway';
  }

  objective(): string {
    return this.phase === 'out' ? '집' : '회전문으로';
  }

  goal(): [number, number, number?] | null {
    const p = this.game.player.pos;
    if (this.phase !== 'walk') return null;
    if (p.x > GX + 1.6) return [GX + 1.4, 10.5];
    if (p.x > GX - 1.2) return [GX - 2, 10.5];
    return [C.x + 1.2, C.z];
  }

  debug(): Record<string, unknown> {
    return { lobby: this.phase, turn: +this.zone.world.turn.toFixed(2), spin: +this.zone.world.spin.toFixed(2), his: +this.angle(this.his).toFixed(2), my: +this.angle(this.mine).toFixed(2), flying: !!this.fly, gates: this.gates.map((g) => g.want) };
  }

  dispose(): void {
    const { game, zone } = this;
    const list = zone.world.rooms.f1.obstacles;
    for (const g of this.gates) {
      const i = list.indexOf(g.box);
      if (i >= 0) list.splice(i, 1);
      for (const l of g.leaves) l.removeFromParent();
    }
    this.meal?.removeFromParent();
    zone.world.spin = 0.5;
    game.audio.setWind(0);
    for (const n of [this.boss, this.guard, this.rider]) if (n) game.removeNpc(n);
  }
}
