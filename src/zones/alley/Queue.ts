import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import type { Drive, GameApi } from '../../game/zone';
import type { AlleyWorld } from '../../world/AlleyWorld';
import type { Room } from '../../world/Rooms';
import { Crowd, type Soul } from './Crowd';
import { FOLK, UMBRELLA_R } from './things';

/**
 * 줄 서는 집. A queue under umbrellas from wall to wall, and nobody lets anybody through. Over it: up the crates,
 * off the cloth roofs, from umbrella to umbrella. An umbrella holds once and is folded then; whoever falls in
 * between is handed back over everybody's heads to the end of the queue.
 */
export const Z0 = 13.7;
export const Z1 = 35.9;
/** Height of an open umbrella, and of the hands that carry people. */
const TOP = 2.12;
const HANDS = 1.62;
const COLORS = ['#2c3350', '#3d4460', '#e9eef6', '#dfe8f2', '#f0c02e', '#d8433f', '#2f7a5a', '#3f7fd8', '#e98ab8', '#f2ead8'];
const POKED = ['아 뭐예요', '제 우산', '새치기예요?', '저기요 줄 서세요', '위로 가는 사람 있어요', '사장님 여기 사람 떨어져요'];
const PASSED = ['뒤로 뒤로', '맨 뒤로 보내세요', '줄 서세요', '한 명 뒤로요', '새치기 안 돼요'];
const BLOCKED = ['줄 선 거예요', '줄은 저 뒤예요', '저희 한 시간 기다렸어요', '못 지나가요'];

export class Queue {
  readonly crowd: Crowd;
  /** Carried by the crowd right now. */
  carried = false;
  private kicks = 0;
  private backTo = 0;
  private said = 0;
  private quiet = 0;
  /** Where the speed up should be after a bounce (the body cuts short any jump nobody holds the key for). */
  private rise = 0;
  private riseT = 1;
  /** How long they have been leaning against the queue. */
  private held = 0;
  /** Umbrellas in a row. */
  row = 0;
  teams = 87;
  /** The scaffold has been reached: nobody is sent back further than that. */
  half = false;
  over = false;
  private clothT = 0;
  private roll = 0;

  constructor(private readonly game: GameApi, private readonly world: AlleyWorld, private readonly room: Room) {
    this.crowd = new Crowd(game, world, 170);
    this.fill();
    // the scaffold is a floor of its own
    const [x0, x1, z0, z1, y] = this.deck;
    room.floorAt = (x, z) => (x > x0 && x < x1 && z > z0 && z < z1 ? y : 0);
    const i = room.obstacles.findIndex((b) => b.base !== undefined && b.minZ === z0 && b.maxZ === z1);
    if (i >= 0) room.obstacles.splice(i, 1);
  }

  get deck(): [number, number, number, number, number] {
    return this.world.baked.json.data.deck as [number, number, number, number, number];
  }
  private get cloths(): [number, number, number, number, number][] {
    return this.world.baked.json.data.awnings as [number, number, number, number, number][];
  }

  private fill(): void {
    let r = 77;
    const rnd = (): number => {
      r = (r * 16807) % 2147483647;
      return r / 2147483647;
    };
    const looks = Object.keys(FOLK).filter((k) => FOLK[k].up);
    let last = false;
    for (let j = 0; j < 22; j += 1) {
      for (let i = 0; i < 6; i += 1) {
        const x = 74.72 + i * 1.31 + (rnd() - 0.5) * 0.2 + (j % 2) * 0.12;
        const z = Z0 + 0.35 + j * 1.01 + (rnd() - 0.5) * 0.18;
        // a hole here and there, never two together, none at the start
        const hole: boolean = j > 2 && !last && rnd() < 0.17;
        last = hole;
        this.crowd.add(x, z, (rnd() - 0.5) * 0.5, looks[Math.floor(rnd() * looks.length)], hole ? null : COLORS[Math.floor(rnd() * COLORS.length)], { seed: rnd() * 9 });
      }
    }
  }

  reset(): void {
    this.held = 0;
    this.carried = false;
    this.half = false;
    this.over = false;
    this.row = 0;
    this.riseT = 1;
    this.teams = 87;
    this.world.baked.signs.write('queue', `현재 대기 ${this.teams}팀`);
    for (const s of this.crowd.souls) {
      s.shut = 0;
      s.open = 1;
      s.dip = 0;
      s.dv = 0;
      this.crowd.light(s);
    }
  }

  private say(s: Soul, l: readonly string[], loud = true): void {
    if (this.quiet > 0) return;
    this.quiet = 0.9;
    this.said += 1;
    const at = new THREE.Vector3(s.x, 1.75, s.z);
    this.game.sayAt(() => at, l[this.said % l.length], 1.3, loud ? 'loud' : 'say');
  }

  private nearest(x: number, z: number, open: boolean): { s: Soul; d: number } | null {
    let best: Soul | null = null;
    let d = 9;
    for (const s of this.crowd.souls) {
      if (open && (s.umb === null || s.shut > 0)) continue;
      const q = Math.hypot(s.x - x, s.z - z);
      if (q < d) {
        d = q;
        best = s;
      }
    }
    return best ? { s: best, d } : null;
  }

  private up(v: number): void {
    const { body } = this.game;
    body.launch(v);
    body.airKick = true;
    this.rise = v;
    this.riseT = 0;
  }

  update(dt: number): void {
    const { game, room } = this;
    const { body } = game;
    this.quiet = Math.max(0, this.quiet - dt);
    this.clothT = Math.max(0, this.clothT - dt);
    this.crowd.update(dt);
    this.villains();
    if (body.room !== room || dt <= 0) {
      this.carried = false;
      return;
    }
    if (this.riseT < 0.32) {
      this.riseT += dt;
      this.rise -= 15 * dt;
      if (body.move === 'air') body.vy = Math.max(body.vy, this.rise);
    }
    if (body.move === 'ride') return;
    this.carried = false;
    const { x, y: z } = body.pos;
    const [dx0, dx1, dz0, dz1, dy] = this.deck;
    const onDeck = x > dx0 && x < dx1 && z > dz0 && z < dz1 && body.y >= dy - 0.05;
    if (onDeck && body.grounded) {
      this.row = 0;
      this.half = true;
    }
    if (!this.over && z > Z1 + 0.6 && body.grounded && body.y < 1.2) {
      this.over = true;
      this.row = 0;
    }
    // ---- cloth roofs throw everybody off again, further than any umbrella
    if (body.grounded && this.clothT <= 0) {
      for (const [x0, x1, z0, z1, y] of this.cloths) {
        if (x < x0 - 0.15 || x > x1 + 0.15 || z < z0 - 0.15 || z > z1 + 0.15 || Math.abs(body.y - y) > 0.12) continue;
        this.clothT = 0.25;
        this.up(7.1);
        this.push(5.2);
        this.thump(1.2);
        game.fx.pop('텅', new THREE.Vector3(x, y + 0.3, z), 'snap', 1.2);
        this.splash(x, y + 0.1, z, 14);
        game.feel.addTrauma(0.14);
        return;
      }
    }
    if (z < Z0 - 0.45 || z > Z1 + 0.4) return;
    // ---- against the backs of the last ones
    if (body.y < 1.45) {
      const front = z < Z0 + 0.6;
      const end = z > Z1 - 0.6;
      if (front || end) {
        body.pos.y = front ? Z0 - 0.45 : Z1 + 0.4;
        if (body.vel.y * (front ? 1 : -1) > 0) body.vel.y *= -0.25;
        const n = this.nearest(x, z, false);
        if (n && front) {
          if (n.s.dip === 0) n.s.dv = 2;
          this.say(n.s, BLOCKED, false);
          // the first time at once, after that only to somebody who keeps trying
          this.held += dt;
          const again = this.held > 5;
          if (again) this.held = -4;
          game.hint('queueUp', '상자 밟고 {jump} 위로', { dur: 3.4, again });
        }
        return;
      }
    }
    if (body.move !== 'air' && body.move !== 'fly') {
      if (body.y < 1.45) this.fall();
      return;
    }
    if (body.vy > 0) return;
    if (body.y > TOP + 0.1) return;
    // ---- on an umbrella, or in between
    const n = this.nearest(x, z, true);
    if (n && n.d < UMBRELLA_R + 0.12) {
      this.bounce(n.s);
      return;
    }
    if (body.y < HANDS + 0.2) this.fall();
  }

  /** Up on something, and the next umbrella is a jump away. */
  leap(): boolean {
    const { body } = this.game;
    if (body.room !== this.room || this.carried || this.over || !body.grounded) return false;
    const z = body.pos.y;
    const [dx0, dx1, , dz1, dy] = this.deck;
    const deck = body.pos.x > dx0 && body.pos.x < dx1 && body.y >= dy - 0.05;
    return deck ? z > dz1 - 1.3 : body.y > 1.5 && z > Z0 - 2.4 && z < Z0;
  }

  private push(v: number): void {
    const { body } = this.game;
    const l = body.vel.length();
    // carries on the way they were going, a little faster than they came
    if (l > 0.8) body.vel.multiplyScalar(Math.min(v, l * 1.08 + 0.5) / l);
  }

  private bounce(s: Soul): void {
    const { game } = this;
    s.dv = 9;
    s.shut = 4.5;
    this.row += 1;
    this.up(5.75);
    this.push(5.2);
    this.thump(0.8, this.row);
    game.feel.addTrauma(0.07);
    game.feel.kickPitch(0.03);
    this.splash(s.x, TOP, s.z, 9);
    game.fx.pop(this.row > 2 ? `우산 ${this.row}개` : '퐁', new THREE.Vector3(s.x, TOP + 0.35, s.z), 'snap', 0.85 + Math.min(0.5, this.row * 0.05));
    if (game.rng() < 0.55) this.say(s, POKED);
    if (this.row === 6) game.heal(6);
    game.hint('umbrella', '우산에서 우산으로', { dur: 2.6 });
  }

  private splash(x: number, y: number, z: number, n: number): void {
    const { game } = this;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + game.rng();
      game.fight.motes.puff(x + Math.cos(a) * 0.5, y, z + Math.sin(a) * 0.5, { vx: Math.cos(a) * 2.4, vy: 1.2 + game.rng() * 1.2, vz: Math.sin(a) * 2.4, g: 9, life: 0.5, size: 0.07, color: '#cfe0f6' });
    }
  }

  private thump(v: number, step = 0): void {
    this.game.audio.synth('umbrella', (s) => {
      const p = 1 + Math.min(step, 10) * 0.075;
      s.tone(130 * p, 0.2, 'sine', 0.5 * v, 250 * p);
      s.tone(260 * p, 0.14, 'triangle', 0.16 * v, 430 * p, 0.03);
      s.noise(0.11, 1500, 0.8, 0.4 * v);
      s.noise(0.24, 4200, 0.7, 0.12 * v, 'highpass', 0.04);
    });
  }

  /** In between: up on everybody's hands, and back. */
  private fall(): void {
    const { game } = this;
    const { body } = game;
    if (this.carried) return;
    this.carried = true;
    this.kicks = 0;
    this.row = 0;
    this.roll = 0;
    this.backTo = this.half && body.pos.y > this.deck[3] - 0.2 ? this.deck[3] + 0.9 : Z0 - 1.1;
    body.set('ride');
    body.rideEye = 0.5;
    body.vy = 0;
    game.hurt(4, 0, 0, 0);
    game.audio.crowdOoh();
    game.feel.addTrauma(0.35);
    game.fx.pop('풍덩', game.headPos(null), 'hit', 1);
    game.hint('surf', '{jumps} 빠져나오기', { dur: 3, again: true });
    this.teams += 1;
    this.world.baked.signs.write('queue', `현재 대기 ${this.teams}팀`);
    const n = this.nearest(body.pos.x, body.pos.y, false);
    if (n) {
      this.quiet = 0;
      this.say(n.s, PASSED);
    }
  }

  /** While the hands have them. */
  drive(dt: number, d: Drive): void {
    const { game } = this;
    const { body } = game;
    body.y += (HANDS + Math.sin(game.time * 11) * 0.05 - body.y) * (1 - Math.exp(-dt * 9));
    const way = Math.sign(this.backTo - body.pos.y) || -1;
    const v = 6.4 * (this.kicks > 0 ? 0.45 : 1);
    body.vel.set((78 - body.pos.x) * 0.5 + d.x * 0.4, way * v);
    body.pos.addScaledVector(body.vel, dt);
    this.roll += dt;
    game.tilt(Math.sin(this.roll * 5.2) * 0.13);
    if (Math.floor(this.roll * 5) !== Math.floor((this.roll - dt) * 5)) {
      const n = this.nearest(body.pos.x, body.pos.y, false);
      if (n) {
        n.s.dv = 4;
        n.s.shut = Math.max(n.s.shut, 1.4);
        if (this.quiet <= 0 && game.rng() < 0.7) this.say(n.s, PASSED);
      }
      game.audio.bump();
    }
    if (d.jump) this.kick();
    if (!this.carried) return;
    if ((this.backTo - body.pos.y) * way < 0.15) {
      // and off
      this.carried = false;
      game.tilt(0);
      const deck = this.backTo > this.deck[3];
      body.vel.set(0, deck ? -2.8 : -3.4);
      this.up(deck ? 6.1 : 2.6);
      game.audio.throwWhoosh(0.8);
    }
  }

  /** Kicking about while being carried: three times, and they let go upward. */
  kick(): boolean {
    if (!this.carried) return false;
    const { game } = this;
    this.kicks += 1;
    game.feel.addTrauma(0.2);
    game.audio.bump();
    game.swing('front', 0.3);
    if (this.kicks < 3) return true;
    this.carried = false;
    game.tilt(0);
    const f = game.camYaw;
    const [sx, sz] = [Math.sin(f), Math.cos(f)];
    game.body.vel.set(sx * 3.6, sz * 3.6);
    this.up(6.4);
    this.thump(1);
    game.fx.pop('탈출', game.headPos(null), 'snap', 1);
    // the ones around hold their umbrellas up again
    for (const s of this.crowd.souls) if (Math.hypot(s.x - game.body.pos.x, s.z - game.body.pos.y) < 5) s.shut = Math.min(s.shut, 0.2);
    return true;
  }

  /** Whoever walks after the player stops at the backs; whoever is thrown bounces over the heads. */
  private villains(): void {
    const { game, room } = this;
    const [x0, x1, z0, z1, y] = this.deck;
    for (const n of game.npcs) {
      if (n.room !== room || n.state === 'gone') continue;
      if (n.state === 'flying') {
        const p = n.flyPos;
        if (p.z < Z0 || p.z > Z1 || p.y > TOP + 0.25 || n.flyVel.y > 0 || n.flyTime < 0.08) continue;
        if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y > y) continue;
        const s = this.nearest(p.x, p.z, false);
        if (s) {
          s.s.dv = 9;
          s.s.shut = 2;
          this.splash(s.s.x, TOP, s.s.z, 7);
          this.say(s.s, POKED);
        }
        this.thump(0.7, 3);
        n.flyVel.y = 4.6;
        // to the end of the queue with them
        n.flyVel.z = Math.min(n.flyVel.z, -4.2);
        n.flyVel.x *= 0.4;
        n.flyTime = 0.1;
        this.queued(n);
        continue;
      }
      if (!n.standing) continue;
      if (n.data.deck) {
        // those on the scaffold stay on it
        n.pos.x = THREE.MathUtils.clamp(n.pos.x, x0 + 0.35, x1 - 0.35);
        n.pos.y = THREE.MathUtils.clamp(n.pos.y, z0 + 0.35, z1 - 0.35);
      } else if (n.pos.y > Z0 - 0.5 && n.pos.y < Z1) n.pos.y = n.pos.y < (Z0 + Z1) / 2 ? Z0 - 0.5 : Z1 + 0.4;
    }
  }

  private queued(n: Npc): void {
    if (!n.f || n.f.state === 'ko' || n.data.queued) return;
    n.data.queued = 1;
    n.data.deck = 0;
    // stands in line like everybody else from now on
    n.f.awake = false;
    n.f.sight = 0;
    n.f.hp = Math.min(n.f.hp, 1);
    this.game.later(2600, () => {
      if (n.standing) this.game.say(n, '저도 줄 섰어요', 1.6);
    });
  }

  draw(): void {
    const z = this.game.camera.position.z;
    const x = this.game.camera.position.x;
    this.crowd.group.visible = x > 62 && x < 100 && z > -8;
    if (!this.crowd.group.visible) return;
    this.crowd.draw();
  }
}
