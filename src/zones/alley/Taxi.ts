import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { Sink, softBox, TOY } from '../../entities/Toy';
import { ink } from '../../game/cast/alley';
import { turnTo, walkTo } from '../../game/cast/kit';
import { thousands } from '../../game/Campaign';
import type { GameApi, ShadowPut, Zone } from '../../game/zone';
import { spawnVillain } from '../../game/villains';
import type { AlleyWorld } from '../../world/AlleyWorld';
import { paintSign } from '../../world/Baked';
import type { Box2, Room } from '../../world/Rooms';
import { Crowd } from './Crowd';
import { at, folk } from './things';

/**
 * The main road, half past nine on a rainy evening. Every taxi that comes is booked already and has a puddle
 * ready. Then one is free, and somebody with an umbrella has been standing twenty steps further up all along.
 * Whoever touches the door first goes home: seat at the back, the horse on the meter starts to run.
 */
const STOP = { x: 156.4, z: 77.4 };
const DOOR = { x: STOP.x - 1.42, z: STOP.z - 0.75 };
const FAR = 96;
const SEAT = { x: -0.42, z: -0.86, eye: 1.13 };
const X = new THREE.Vector3();

interface Cab {
  mesh: THREE.Group;
  z: number;
  x: number;
  v: number;
  /** +1 = this side of the road, -1 = the other one. */
  dir: 1 | -1;
  wet: boolean;
  met: boolean;
  horn: boolean;
}

type Act = 'wait' | 'come' | 'stand' | 'gone' | 'ride';

export class Taxi {
  readonly group = new THREE.Group();
  readonly crowd: Crowd;
  act: Act = 'wait';
  private t = 0;
  private readonly cabs: Cab[] = [];
  private next = 0.3;
  private sent = 0;
  private readonly free: THREE.Group;
  private readonly taken: THREE.Group;
  private z = 0;
  private v = 0;
  private readonly box: Box2 = { minX: STOP.x - 0.9, maxX: STOP.x + 0.9, minZ: STOP.z - 2.15, maxZ: STOP.z + 2.15, top: 1.46, stand: 1.46, stuff: 'car' };
  rival: Npc | null = null;
  private readonly spare: Npc[] = [];
  private hail = 0;
  private lost = 0;
  private said = 0;
  // ---- inside
  private cabin: THREE.Group | null = null;
  private readonly wipers: THREE.Mesh[] = [];
  private chick: THREE.Mesh | null = null;
  private meter!: { g: CanvasRenderingContext2D; tex: THREE.CanvasTexture };
  private fare = 4800;
  private shown = '';
  private step = 0;
  private swish = 0;
  onHome: (() => void) | null = null;

  constructor(private readonly game: GameApi, private readonly zone: Zone, private readonly world: AlleyWorld, private readonly room: Room) {
    this.free = world.thing('taxiFree');
    this.taken = world.thing('taxiBusy');
    this.free.visible = false;
    this.taken.visible = false;
    this.group.add(this.free, this.taken);
    for (const [i, id] of (['taxiBusy', 'taxiBusy', 'carA', 'taxiBusy', 'carA'] as const).entries()) {
      const mesh = world.thing(id);
      mesh.visible = false;
      this.group.add(mesh);
      this.cabs.push({ mesh, x: 0, z: 999, v: 0, dir: i === 2 || i === 4 ? -1 : 1, wet: false, met: false, horn: false });
    }
    this.crowd = new Crowd(game, world, 6, true);
    this.group.add(this.crowd.group);
  }

  reset(): void {
    for (const n of this.spare) {
      this.game.releaseNpc(n);
      this.game.removeNpc(n);
    }
    this.spare.length = 0;
    this.rival = null;
    this.act = 'wait';
    this.t = 0;
    this.next = 0.2;
    this.sent = 0;
    this.lost = 0;
    this.v = 0;
    this.free.visible = false;
    this.taken.visible = false;
    this.solid(false);
    for (const c of this.cabs) {
      c.z = 999;
      c.mesh.visible = false;
    }
    if (this.cabin) this.cabin.visible = false;
    this.world.rain.near = 0.25;
    this.crowd.souls.length = 0;
    for (const [x, z, y, look, umb] of [[152.8, 69.3, 0.3, 'navy', '#3f7fd8'], [152.7, 67.6, 0.1, 'sand', '#e8b23a'], [152.9, 65.9, -0.2, 'plum', '#d8433f']] as const) this.crowd.add(x, z, y, look, umb);
    this.game.audio.drone('taxi', 0, 90);
  }

  jobs(): (() => void)[] {
    return [0, 1].map((i) => () => {
      const n = spawnVillain(this.game, this.zone, 'cabber', this.room, 151.0, 66, { sight: 0, look: i ? { outfit: 'coat', top: '#7a8fb0', scarf: '#ffc62e', bag: undefined, hairStyle: 'bob' } : undefined });
      this.game.holdNpc(n);
      this.spare.push(n);
    });
  }

  private solid(on: boolean): void {
    const i = this.room.obstacles.indexOf(this.box);
    if (on && i < 0) this.room.obstacles.push(this.box);
    else if (!on && i >= 0) this.room.obstacles.splice(i, 1);
  }

  private pan(x: number, z: number): number {
    const { game } = this;
    const dx = x - game.player.pos.x;
    const dz = z - game.player.pos.y;
    return THREE.MathUtils.clamp((-Math.cos(game.camYaw) * dx + Math.sin(game.camYaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1);
  }

  // ---------------------------------------------------------------- the road

  private traffic(dt: number): void {
    const { game } = this;
    const { player, body } = game;
    this.next -= dt;
    if (this.next <= 0) {
      const c = this.cabs.find((q) => !q.mesh.visible && (this.sent % 3 === 2 ? q.dir < 0 : q.dir > 0));
      this.next = c ? 1.5 + game.rng() * 1.3 : 0.4;
      if (c) {
        this.sent += 1;
        const busy = this.act === 'stand' || this.act === 'come' || this.act === 'gone';
        c.x = c.dir > 0 ? (busy ? STOP.x + 3.2 : STOP.x) : 166.4;
        c.z = c.dir > 0 ? Math.max(24, player.pos.y - 26) : FAR;
        c.v = 11.5 + game.rng() * 2.5;
        c.wet = false;
        c.met = false;
        c.horn = false;
        c.mesh.visible = true;
        c.mesh.rotation.y = -Math.PI / 2 * c.dir;
      }
    }
    for (const c of this.cabs) {
      if (!c.mesh.visible) continue;
      const before = c.z;
      c.z += c.dir * c.v * dt;
      c.mesh.position.set(c.x, 0, c.z);
      const dx = player.pos.x - c.x;
      const dz = player.pos.y - c.z;
      if (!c.horn && c.dir * dz > 0 && c.dir * dz < 13 && Math.abs(dx) < 1.5) {
        c.horn = true;
        game.audio.horn('car', 0.9, this.pan(c.x, c.z));
      }
      if (!c.wet && c.dir * dz < 3.4) {
        c.wet = true;
        const near = Math.max(0, 1 - Math.hypot(dx, dz) / 16);
        if (near > 0.05) {
          game.audio.synth('passBy', (s) => {
            s.sweep(0.75, 1500, 380, 0.8, 0.5 * near, 0, 0.25);
            s.noise(0.45, 2600, 0.7, 0.34 * near, 'bandpass', 0.08);
          }, this.pan(c.x, c.z + c.dir * 2));
          if (c.dir > 0 && c.x < 157) this.splash(c);
        }
      }
      if (!c.met && Math.abs(dx) < 1.1 && Math.abs(player.pos.y - (c.z + c.dir * 1.4)) < 1.2 + c.v * dt && body.y < 1.3 && !body.safe) {
        c.met = true;
        if (game.hurt(16, dx < 0 ? -0.6 : 0.6, c.dir * 0.8, 8)) {
          game.fx.pop('빵', game.headPos(null), 'hit', 1.2);
          game.audio.brake();
          game.knockDown((dx < 0 ? -1 : 1) * 5, c.dir * 4.5);
        }
      }
      for (const n of game.npcs) {
        if (!n.canInteract || n.f?.state === 'ko' || Math.abs(n.pos.x - c.x) > 1.05 || Math.abs(n.pos.y - (c.z + c.dir * 1.4)) > 1.3) continue;
        game.launch(n, (n.pos.x < c.x ? -1 : 1) * 3.5, c.dir * c.v * 0.7);
        game.audio.brake();
      }
      if (c.z > FAR || c.z < 22 || (before < 22 && c.z < before)) c.mesh.visible = false;
    }
  }

  /** The puddle at the kerb, all of it. */
  private splash(c: Cab): void {
    const { game } = this;
    const { player, body } = game;
    for (let i = 0; i < 26; i += 1) {
      const z = c.z + game.rng() * 4;
      game.fight.motes.puff(154.9, 0.15 + game.rng() * 0.3, z, { vx: -2.2 - game.rng() * 3.6, vy: 1.8 + game.rng() * 2.6, vz: 1.5 + game.rng() * 3, g: 8, life: 0.7, size: 0.16 + game.rng() * 0.2, grow: 1.5, color: '#aebbdc' });
    }
    if (player.pos.x < 151.9 || player.pos.x > 155 || Math.abs(player.pos.y - c.z - 2.6) > 3 || body.y > 0.6 || body.safe) return;
    if (!game.hurt(5, -1, 0, 3.5)) return;
    game.fx.pop('촤악', game.headPos(null), 'hit', 1.2);
    game.audio.synth('soaked', (s) => {
      s.noise(0.5, 1500, 0.6, 0.5);
      s.sweep(0.35, 900, 260, 1, 0.3, 0.04);
    });
    for (let i = 0; i < 9; i += 1) {
      const p = game.camera.position;
      game.fight.motes.icon('drop', p.x + (game.rng() - 0.5) * 0.9, p.y + 0.35 + game.rng() * 0.2, p.z + (game.rng() - 0.5) * 0.9, { vy: -0.4 - game.rng(), life: 0.9, size: 0.07, color: '#cfe0ff' });
    }
    game.hint('splash', '물 튄다', { dur: 2.6 });
  }

  // ---------------------------------------------------------------- the free one

  private come(): void {
    const { game } = this;
    this.act = 'come';
    this.t = 0;
    this.z = Math.min(40, game.player.pos.y - 16);
    this.v = 12.5;
    this.free.visible = true;
    this.taken.visible = false;
    this.free.rotation.y = -Math.PI / 2;
    game.audio.horn('car', 0.35, this.pan(STOP.x, this.z));
  }

  /** Out of the dark comes somebody who was here first. */
  private challenge(): void {
    const { game } = this;
    const n = this.spare.shift();
    if (!n?.f) return;
    game.releaseNpc(n);
    this.rival = n;
    // far enough that it is close: they reach the door a moment after whoever runs all the way
    const mine = Math.hypot(DOOR.x - game.player.pos.x, DOOR.z - game.player.pos.y) / 4.9 + 0.7;
    const back = THREE.MathUtils.clamp((mine - 1.15) * 3.5, 5, 13);
    n.pos.set(151.2, Math.max(game.player.pos.y + 3.2, DOOR.z - back));
    n.yaw = 0;
    this.hail = 1.15;
    n.f.sight = 60;
    game.fight.wake(n);
    n.f.cool = 0.4;
    game.say(n, this.lost ? '여기 있었어요 저' : '제가 먼저 잡았어요', 1.8, 'loud');
    n.f.brain = (m, dt) => {
      const f = m.f!;
      this.hail -= dt;
      if (this.hail > 0) {
        turnTo(m, Math.atan2(STOP.x - m.pos.x, this.z - m.pos.y), dt, 6);
        m.person.walkAmount *= 0.8;
        return true;
      }
      const d = game.fight.dist(m);
      if (d < 1.45 && f.cool <= 0 && game.fight.go(m, 'elbow')) return true;
      if (this.act !== 'stand' && this.act !== 'come') return false;
      const l = walkTo(m, DOOR.x, DOOR.z, 3.5, dt);
      m.person.run = l > 0.3 ? 1 : 0;
      if (l < 0.3 && this.act === 'stand') this.snatched(m);
      return true;
    };
  }

  /** Too late: the light on the roof changes, and off it goes. */
  private snatched(n: Npc): void {
    const { game } = this;
    this.act = 'gone';
    this.t = 0;
    this.lost += 1;
    this.rival = null;
    this.solid(false);
    n.person.root.visible = false;
    game.later(20, () => game.removeNpc(n));
    this.door(false);
    this.free.visible = false;
    this.taken.visible = true;
    this.taken.rotation.y = -Math.PI / 2;
    this.taken.position.copy(this.free.position);
    game.fx.pop('탁', X.set(DOOR.x, 1.6, DOOR.z), 'hit', 1.1);
    game.sayAt(() => new THREE.Vector3(this.taken.position.x - 0.4, 2.1, this.taken.position.z), '먼저 갑니다', 1.7, 'loud');
    this.v = 0;
  }

  private door(open: boolean): void {
    this.game.audio.synth(open ? 'cabOpen' : 'cabShut', (s) => {
      s.tone(open ? 180 : 92, 0.14, 'triangle', 0.4, open ? 120 : 52);
      s.noise(0.07, open ? 1600 : 420, 1, 0.4);
      if (open) s.noise(0.05, 2600, 2, 0.2, 'bandpass', 0.09);
    }, this.pan(DOOR.x, DOOR.z));
  }

  update(dt: number): void {
    const { game } = this;
    const { player } = game;
    this.t += dt;
    if (this.act === 'ride') return;
    this.traffic(dt);
    this.crowd.update(dt);
    // whoever has been waiting for an hour knows how it works
    const s = this.crowd.souls[1];
    this.said -= dt;
    if (s && this.said <= 0 && Math.hypot(player.pos.x - s.x, player.pos.y - s.z) < 9) {
      const l = ['다 예약이에요', '앱으로 불러야 와요', '저희 한 시간째예요'];
      const k = Math.floor(game.rng() * 3);
      const who = this.crowd.souls[k];
      this.said = 4.5;
      game.sayAt(() => new THREE.Vector3(who.x, 2.35, who.z), l[k], 1.8, 'say');
    }
    if (this.act === 'wait' && (this.t > 5.2 || player.pos.y > 60)) this.come();
    if (this.act === 'come') {
      const left = STOP.z - this.z;
      this.v = Math.max(0.6, Math.min(this.v + 6 * dt, 12.5, Math.sqrt(Math.max(0.05, 2 * 5.6 * left))));
      this.z += this.v * dt;
      if (this.step === 0 && this.z > player.pos.y - 3) {
        this.step = 1;
        game.fx.pop('빈차', X.set(STOP.x, 2.6, this.z), 'strike', 1.4);
        game.audio.chirp();
        this.challenge();
      }
      if (left < 0.12) {
        this.act = 'stand';
        this.t = 0;
        this.step = 0;
        this.solid(true);
        game.audio.brake();
      }
      this.free.position.set(STOP.x, 0, this.z);
    } else if (this.act === 'stand') {
      this.free.position.set(STOP.x, 0, this.z);
      const d = Math.hypot(player.pos.x - DOOR.x, player.pos.y - DOOR.z);
      const taken = this.rival && this.rival.f?.state !== 'ko' && this.rival.standing && Math.hypot(this.rival.pos.x - DOOR.x, this.rival.pos.y - DOOR.z) < 0.7;
      if (d < 1.25 && !taken && !player.down && game.body.move !== 'fly') this.board();
      else if (this.t > 1.2) game.hint('taxi', '빈차 뒷문으로', { dur: 2.4 });
    } else if (this.act === 'gone') {
      this.v = Math.min(13, this.v + dt * 5.5);
      this.taken.position.z += this.v * dt;
      if (this.t > 3.6) {
        this.taken.visible = false;
        this.step = 0;
        this.come();
      }
    }
  }

  // ---------------------------------------------------------------- home

  private board(): void {
    const { game } = this;
    this.act = 'ride';
    this.t = 0;
    this.step = 0;
    this.v = 0;
    this.solid(false);
    this.fare = 4800;
    this.shown = '';
    game.audio.synth('cabOpen', (s) => {
      s.tone(180, 0.1, 'triangle', 0.35, 120);
      s.noise(0.05, 1700, 1, 0.35);
      s.tone(88, 0.16, 'triangle', 0.6, 46, 0.36);
      s.noise(0.08, 420, 1, 0.5, 'bandpass', 0.36);
    });
    this.inside();
    this.world.rain.near = 1.75;
    game.fight.reset();
    game.body.set('ride');
    game.body.rideEye = SEAT.eye;
    this.place();
    game.aim(0.16, 0.03);
    for (const c of this.cabs) c.mesh.visible = false;
    // nobody runs after a taxi
    const f = this.rival?.f;
    if (!f || f.state === 'ko') return;
    game.say(this.rival, '아 제 택시', 1.6, 'loud');
    f.awake = false;
    f.sight = 0;
    f.brain = null;
    game.fight.set(this.rival!, 'idle');
  }

  /** The body goes where the back seat is. */
  private place(): void {
    const { body } = this.game;
    body.pos.set(STOP.x + SEAT.x, this.z + SEAT.z);
    body.y = 0;
    body.vel.set(0, this.v);
    this.free.position.set(STOP.x, 0, this.z);
    this.cabin?.position.set(STOP.x, 0, this.z);
  }

  drive(dt: number): void {
    if (this.act !== 'ride') return;
    const { game } = this;
    const { t } = this;
    const on = (k: number, sec: number): boolean => {
      if (this.step !== k || t < sec) return false;
      this.step += 1;
      return true;
    };
    const driver = (): THREE.Vector3 => new THREE.Vector3(STOP.x + 0.36, 1.5, this.z + 0.3);
    if (game.phase === 'play') {
      if (on(0, 0.35)) game.sayAt(driver, '어디로 모실까요', 1.5, 'driver');
      if (on(1, 1.5)) game.say(null, '집이요', 1.2, 'say');
      if (on(2, 3.0)) game.sayAt(driver, '할증 붙습니다', 1.6, 'driver');
      if (on(3, 6.6)) {
        game.sayAt(driver, '다 왔습니다', 1.6, 'driver');
        game.audio.card();
      }
      if (on(4, 7.5)) this.onHome?.();
    }
    // the eyes shut for a moment, and it is another street
    const lid = t < 0.3 ? 1 - t / 0.3 : t > 3.9 && t < 4.75 ? Math.min(1, (t - 3.9) / 0.4, (4.75 - t) / 0.3) : 0;
    game.doze(lid);
    if (t > 4.4 && this.z > 84) this.z = 44;
    if (t - dt < 4.42 && t >= 4.42) {
      this.z = 46;
      this.fare = 14600;
    }
    // off, along, and to a stop
    const want = t < 1.7 ? 0 : t < 5.4 ? 10.5 : 0;
    this.v += (want - this.v) * (1 - Math.exp(-dt * (want > this.v ? 0.9 : 2.4)));
    if (want === 0 && this.v < 0.15) this.v = 0;
    this.z += this.v * dt;
    this.place();
    game.tilt(0);
    game.audio.drone('taxi', game.phase === 'play' ? 0.2 + this.v * 0.016 : 0, 80 + this.v * 9, { type: 'lowpass', rate: 0.7, q: 1.2 });
    // ---- the meter, the wipers, whatever hangs from the mirror
    if (t > 1.7 && game.phase === 'play') {
      const goal = t < 4.4 ? 9800 : 18400;
      const rate = t < 4.4 ? 2300 : 2100;
      const was = Math.floor(this.fare / 200);
      this.fare = Math.min(goal, this.fare + rate * dt);
      if (Math.floor(this.fare / 200) !== was) game.audio.tick();
    }
    this.paint(t);
    const w = Math.sin(t * 4.4);
    for (const [i, m] of this.wipers.entries()) m.rotation.z = 0.75 + (i ? 0.12 : 0) - (w * 0.5 + 0.5) * 1.75;
    const side = w > 0 ? 1 : -1;
    if (side !== this.swish) {
      this.swish = side;
      if (game.phase === 'play') game.audio.synth('wiper', (s) => s.sweep(0.2, 620, 380, 3, 0.07));
    }
    if (this.chick) this.chick.rotation.set(Math.sin(t * 3.1) * 0.12 - this.v * 0.008, t * 0.4, Math.sin(t * 2.3) * 0.16);
  }

  private inside(): void {
    if (this.cabin) {
      this.cabin.visible = true;
      return;
    }
    const g = new THREE.Group();
    const k = new Sink();
    const [dark, seat, trim] = ['#1b1e27', '#4a5266', '#2c313d'];
    const cyl = (r: number, h: number, n = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, n);
    k.add(new THREE.BoxGeometry(1.72, 0.03, 2.5), dark, at(0, 0.845, -0.2));
    // the two in front: only the driver's has a headrest, so that one sees where it goes
    for (const s of [1, -1]) {
      k.add(softBox(0.6, 0.42, 0.18, 0.5, 14), seat, at(s * 0.4, s > 0 ? 0.93 : 0.76, -0.16, 1, 1, 1, -0.12, 0, 0));
      if (s > 0) k.add(softBox(0.3, 0.19, 0.12, 0.6, 12), seat, at(s * 0.4, 1.21, -0.2));
    }
    k.add(softBox(1.62, 0.24, 0.42, 0.4, 14), trim, at(0, 0.9, 0.78));
    k.add(softBox(0.54, 0.06, 0.05, 0.5, 8), '#e8edf6', at(0, 1.35, 0.42));
    k.add(softBox(0.5, 0.05, 0.02, 0.5, 8), '#6f86b8', at(0, 1.35, 0.395));
    for (const s of [1, -1]) {
      // pillars and the frames of the doors
      k.add(cyl(0.035, 0.78), trim, at(s * 0.73, 1.13, 0.72, 1, 1, 1, -0.72, 0, s * 0.12));
      k.add(softBox(0.06, 0.62, 0.12, 0.3, 8), trim, at(s * 0.77, 1.13, -0.12, 1, 1, 1, 0, 0, s * 0.2));
      k.add(softBox(0.1, 0.14, 1.9, 0.5, 10), trim, at(s * 0.8, 0.9, -0.3));
      k.add(softBox(0.05, 0.05, 2, 0.5, 8), trim, at(s * 0.68, 1.4, -0.4));
    }
    k.add(softBox(1.4, 0.05, 0.1, 0.5, 8), trim, at(0, 1.4, 0.45));
    // the wheel, and hands that have done this for a while
    k.add(new THREE.TorusGeometry(0.19, 0.02, 8, 22), '#23262f', at(0.4, 1.0, 0.52, 1, 1, 1, -0.5, 0, 0));
    for (const s of [1, -1]) k.add(new THREE.SphereGeometry(0.055, 9, 7), '#efc39d', at(0.4 + s * 0.17, 1.06, 0.5));
    // the box of the meter
    k.add(softBox(0.6, 0.33, 0.1, 0.25, 10), '#12141b', at(-0.08, 1.15, 0.6, 1, 1, 1, -0.12, 0, 0));
    g.add(new THREE.Mesh(k.build(false), TOY));
    const d = new THREE.Mesh(folk('driver', { coat: '#3f5f9a', trousers: '#2a2e3a', hair: '#2a2221', cap: '#2b3f73' }), TOY);
    d.position.set(0.4, -0.33, 0.08);
    g.add(d);
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.meter = { g: c.getContext('2d')!, tex };
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.27), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
    face.position.set(-0.08, 1.155, 0.54);
    face.rotation.set(0.12, Math.PI, 0, 'YXZ');
    g.add(face);
    const wiper = softBox(0.02, 0.5, 0.012, 0.4, 6).translate(0, 0.25, 0);
    for (const x of [0.5, -0.12]) {
      const m = new THREE.Mesh(wiper, new THREE.MeshBasicMaterial({ color: '#0c0d12' }));
      m.position.set(x, 0.92, 1.0);
      m.rotation.order = 'XZY';
      m.rotation.x = -0.72;
      this.wipers.push(m);
      g.add(m);
    }
    this.cabin = g;
    this.group.add(g);
  }

  /** The horse runs as fast as the money. */
  private paint(t: number): void {
    const { g, tex } = this.meter;
    const run = this.v > 0.4;
    const fr = run ? Math.floor(t * (3 + this.v * 0.7)) % 2 : 0;
    const f = Math.floor(this.fare / 100) * 100;
    const key = `${f}${fr}`;
    if (key === this.shown) return;
    this.shown = key;
    g.fillStyle = '#0b0c12';
    g.fillRect(0, 0, 256, 128);
    const p = 3.4;
    HORSE[fr].forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '#') return;
      g.fillStyle = '#ffb02e';
      g.fillRect(12 + x * p, 8 + y * p + (run && fr ? -2 : 0), p - 0.5, p - 0.5);
    }));
    paintSign(g, 92, 8, 70, 32, '할증', ink('#5a1a10', '#ff7a4a', { pad: 0.12 }));
    paintSign(g, 172, 8, 72, 32, '주행', ink('#0e2a1a', '#5af09a', { pad: 0.12 }));
    paintSign(g, 8, 46, 196, 76, thousands(f), ink('#0b0c12', '#ff4a3a', { pad: 0.03, glow: true }));
    paintSign(g, 206, 74, 42, 42, '원', ink('#0b0c12', '#ff4a3a', { pad: 0.05 }));
    tex.needsUpdate = true;
  }

  draw(see: boolean): void {
    this.group.visible = see;
    if (see) this.crowd.draw();
  }

  shadows(put: ShadowPut): void {
    if (!this.group.visible) return;
    const car = (x: number, z: number): void => put(x, 0, z, 1.15, 0, 0.62, 1.9, 0);
    if (this.free.visible) car(STOP.x, this.z);
    if (this.taken.visible) car(this.taken.position.x, this.taken.position.z);
    for (const c of this.cabs) if (c.mesh.visible) car(c.x, c.z);
  }

  /** Where the bot should go. */
  goal(): [number, number] {
    const { x, y } = this.game.player.pos;
    if (y < 56) return [152.4, 58];
    // round the car if one is on the wrong side of it
    if (x > STOP.x - 1) return [154.2, DOOR.z - 4];
    return [DOOR.x, DOOR.z];
  }
}

const HORSE = [
  ['..............##.', '.............####', '............####.', '.#.#########.##..', '###############..', '#.############...', '...##########....', '..##........##...', '.##..........##..', '.#............##.'],
  ['..............##.', '.............####', '............####.', '..##########.##..', '.##############..', '#.############...', '#..##########....', '.....##..##......', '......####.......', '.....##..##......'],
];
