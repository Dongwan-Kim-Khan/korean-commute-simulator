import { light } from '../../game/Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { team } from '../../game/cast/alley';
import { clamp01, hand } from '../../game/cast/kit';
import { spawnVillain } from '../../game/villains';
import type { Blow, BlowResult } from '../../game/Fight';
import type { GameApi, Zone } from '../../game/zone';
import type { Room } from '../../world/Rooms';

/**
 * 어깨동무: the whole team across the alley, arms round each other's necks, on their way to the second round
 * and right at the player. A plain kick only makes them laugh. Under it, over it or a keg into it, and they
 * all go down one after the other.
 */
const GAP = 1.24;
const LINES = ['어깨동무', '2차 가자', '김 대리도 들어와', '한 명 비었다'];
const BOUNCE = ['어디 가', '안 돼 안 돼', '들어와 들어와'];

export class Chain {
  readonly people: Npc[] = [];
  private room: Room | null = null;
  /** Where the row of arms is. */
  x = 0;
  private home = 0;
  private t = 0;
  private beat = 0;
  /** Seconds into a lunge (announced for 0.75 s), -1 = none. */
  private lunge = -1;
  private cool = 1.6;
  private met = false;
  private said = 0;
  on = false;
  broken = false;
  onBreak: (() => void) | null = null;

  constructor(private readonly game: GameApi, private readonly zone: Zone) {}

  /** One job per person, in a row across the room at x. */
  jobs(room: Room, x: number, count: number): (() => void)[] {
    this.room = room;
    this.x = x;
    this.home = x;
    const mid = (room.minZ + room.maxZ) / 2;
    return Array.from({ length: count }, (_, i) => () => {
      if (this.broken) return;
      const z = mid + (i - (count - 1) / 2) * GAP;
      const n = spawnVillain(this.game, this.zone, 'round2', room, x, z, team(this.game, i + 1, { sight: 0, hp: i === 1 || i === count - 2 ? 4 : 2, yaw: -Math.PI / 2 }));
      const f = n.f!;
      n.data.kind = 2;
      // they say what the row says
      n.data.mutter = 1e6;
      const thing = n.person.handR.children.find((c) => c instanceof THREE.Group);
      thing?.removeFromParent();
      const react = f.react;
      f.react = (b, m) => (this.broken ? (react?.(b, m) ?? null) : this.blow(b, m));
      const brain = f.brain;
      f.brain = (m, dt, d) => (this.broken ? (brain?.(m, dt, d) ?? false) : true);
      const own = n.person.own;
      n.data.at = i;
      n.person.own = (p, t, u, s) => {
        if (this.broken) {
          own?.(p, t, u, s);
          return;
        }
        // arms over the shoulders on both sides
        const k = 1 - clamp01(n.person.flinch);
        hand(p, 'L', k, 0.6, 1.13, -0.1, [0.2, 0.4, -1]);
        hand(p, 'R', k, -0.6, 1.13, -0.1, [-0.2, 0.4, -1]);
        const back = this.lunge >= 0 && this.lunge < 0.75 ? Math.min(1, this.lunge * 2.4) : 0;
        p.add('chest', -0.25 * back + (this.lunge > 0.75 ? 0.4 : 0), 0, 0);
      };
      this.people.push(n);
    });
  }

  start(): void {
    if (this.on || this.broken) return;
    this.on = true;
    const n = this.people[Math.floor(this.people.length / 2)];
    if (n) this.game.say(n, LINES[0], 1.4, 'loud');
  }

  clear(): void {
    this.people.length = 0;
    this.on = false;
    this.broken = false;
    this.lunge = -1;
    this.t = 0;
    this.cool = 1.6;
    this.x = this.home;
  }

  /** Right before the player, and they look at it. */
  near(): boolean {
    if (!this.on || this.broken) return false;
    const { player, camYaw } = this.game;
    const dx = this.x - player.pos.x;
    return player.room === this.room && Math.abs(dx) < 3.2 && Math.sin(camYaw) * Math.sign(dx) > 0.5;
  }

  private nearest(): Npc | null {
    const { pos } = this.game.player;
    let best: Npc | null = null;
    let d = 9;
    for (const n of this.people) {
      const q = Math.abs(n.pos.y - pos.y);
      if (q < d && n.f && n.f.state !== 'ko') {
        d = q;
        best = n;
      }
    }
    return best;
  }

  private bounce(n: Npc, dx: number, dz: number): void {
    const { game } = this;
    n.person.flinch = 0.3;
    n.data.dent = 0.35;
    game.audio.puff();
    game.fx.pop('퉁', game.headPos(n), 'small', 1);
    game.player.vel.set(-dx * 3.4, -dz * 3.4);
    game.say(n, BOUNCE[this.said % BOUNCE.length], 1, 'loud');
    this.said += 1;
    game.hint('chain', '{run} + {hit} 밑으로', { dur: 3.4, again: this.said < 3 });
  }

  /** What a blow does while they hang together. */
  private blow(b: Blow, n: Npc): BlowResult | null {
    if (light(b.kind) || b.kind === 'spin') {
      this.bounce(n, b.dx, b.dz);
      return 'block';
    }
    this.snap(n, b.dx, b.dz);
    return null;
  }

  /** One goes, and pulls everybody else down. */
  private snap(first: Npc, dx: number, dz: number): void {
    if (this.broken) return;
    const { game } = this;
    this.broken = true;
    game.slowmo(0.9);
    game.audio.crowdOoh();
    game.stats.bowl = Math.max(game.stats.bowl, this.people.length);
    const k0 = first.data.at;
    game.fx.pop('와르르', game.headPos(first).add(new THREE.Vector3(0, 0.6, 0)), 'strike', 1.5);
    for (const n of this.people) {
      const far = Math.abs(n.data.at - k0);
      n.f!.sight = 30;
      n.f!.cool = 1.4 + far * 0.4;
      if (n === first || far === 0) continue;
      const s = Math.sign(n.data.at - k0);
      game.later(70 + far * 95, () => {
        if (!n.f || n.f.state === 'ko' || !n.standing) return;
        game.strike(n, { kind: 'thrown', dx: dx * 0.7 + 0.1, dz: dz * 0.7 + s * 0.45, dmg: 2 }, 0.9);
      });
    }
    this.onBreak?.();
  }

  update(dt: number): void {
    if (this.broken || this.people.length === 0) return;
    const { game } = this;
    this.t += dt;
    this.beat += dt;
    const { player, body } = game;
    const gap = Math.abs(player.pos.x - this.x);
    // on they come, singing nothing in particular
    if (this.on) {
      this.cool -= dt;
      if (this.lunge < 0) {
        const want = player.pos.x < this.x ? -1 : 1;
        if (gap > 1.5) this.x += want * dt * (gap > 5 ? 1.25 : 0.62);
        // never so far back that there is no room left for a run-up
        this.x = Math.max(this.x, (this.room?.minX ?? 0) + 7.5);
        if (gap < 3.1 && this.cool <= 0 && !player.down) {
          this.lunge = 0;
          this.met = false;
          for (const n of this.people) game.fx.alert(n.person.head, 0.75);
          game.audio.alert(0);
          const n = this.nearest();
          if (n) game.say(n, '하나 둘', 0.8, 'loud');
          game.hint('chain', '{run} + {hit} 밑으로', { dur: 3.4 });
        }
      } else {
        this.lunge += dt;
        const dir = player.pos.x < this.x ? -1 : 1;
        if (this.lunge < 0.75) this.x -= dir * dt * 0.32;
        else if (this.lunge < 1.0) {
          this.x += dir * dt * 6.2;
          if (!this.met && Math.abs(player.pos.x - this.x) < 0.95 && body.move !== 'slide' && body.y < 1.3) {
            this.met = true;
            if (game.hurt(8, dir, 0, 8.5)) game.fx.pop('떠밀', game.headPos(null), 'hit', 1);
          }
        } else {
          this.lunge = -1;
          this.cool = 1.7;
        }
      }
      if (this.t > 3.2) {
        this.t = 0;
        const n = this.people[Math.floor(game.rng() * this.people.length)];
        if (n.f?.state !== 'ko') game.say(n, LINES[1 + Math.floor(game.rng() * 3)], 1.2, 'loud');
      }
    }
    // left, right, left: never quite together
    const r = this.room!;
    const mid = (r.minZ + r.maxZ) / 2;
    const sway = Math.sin(this.beat * 2.6);
    for (const n of this.people) {
      if (n.f?.state === 'ko' || !n.standing) continue;
      const i = n.data.at;
      n.data.dent = Math.max(0, (n.data.dent ?? 0) - dt);
      const bow = Math.sin(this.beat * 1.7 + i * 0.7) * 0.16 + n.data.dent * 0.9;
      n.pos.x = this.x + bow;
      n.pos.y = mid + (i - (this.people.length - 1) / 2) * GAP + sway * 0.16;
      n.yaw = player.pos.x < this.x ? -Math.PI / 2 : Math.PI / 2;
      n.person.turn.z = sway * 0.11 + Math.sin(this.beat * 5.2 + i) * 0.02;
      n.person.raise = Math.abs(Math.sin(this.beat * 2.6 + 0.4)) * 0.05;
      n.person.walkAmount = this.on ? 0.55 : 0.1;
      n.person.walkPhase += dt * 5;
      n.person.mouthOpen = 0.4 + 0.5 * Math.max(0, Math.sin(this.beat * 5.2 + i * 0.5));
      if (n.f) n.f.state = 'near';
    }
    // nobody walks through; on the back or with both feet first it is another matter
    const off = player.pos.x - this.x;
    if (body.move === 'slide' || body.move === 'fly') {
      if (Math.abs(off) < 0.55) {
        const n = this.nearest();
        if (n) game.strike(n, { kind: body.move, dx: body.dir.x, dz: body.dir.y, dmg: body.move === 'fly' ? 3 : 2 }, 1);
      }
    } else if (Math.abs(off) < 0.74 && body.y < 1.6) {
      player.pos.x = this.x + (off < 0 ? -0.74 : 0.74);
      if (player.vel.x * off < 0) player.vel.x = 0;
    }
    if (Math.sin(this.beat * 2.6) > 0 !== Math.sin((this.beat - dt) * 2.6) > 0) {
      const v = Math.max(0, 1 - gap / 18);
      if (v > 0.03) game.audio.synth('chainStep', (s) => {
        s.tone(120, 0.1, 'sine', 0.3 * v, 70);
        s.noise(0.08, 900, 1, 0.16 * v);
      }, 0);
    }
  }
}
