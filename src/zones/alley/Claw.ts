import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import type { GameApi } from '../../game/zone';
import { sameSpace, type Room } from '../../world/Rooms';
import type { Loose, LooseKind } from './Loose';

/**
 * 뽑기방. Coins never got anything out of these machines, a foot does: a toy flies out at whoever is in the way.
 * Two in every machine, and one of them gives up everything it has. A toy that lies about can be taken home.
 */
const X0 = 92.0; // middle of the first of the seven
const STEP = 1.2;
const N = 7;
const FRONT = 48.975;
const TOYS: LooseKind[] = ['toy0', 'toy1', 'toy2'];
const V = new THREE.Vector3();

export class Claw {
  private readonly left: number[] = [];
  private lucky = 0;
  private room: Room;
  private out = 0;
  taken = 0;

  constructor(private readonly game: GameApi, private readonly loose: Loose, room: Room) {
    this.room = room;
    const b = room.obstacles.find((q) => q.stuff === 'glass' && q.minX < X0 && q.maxX > X0 + (N - 1) * STEP);
    if (b) b.onKick = (_dx, _dz, power) => this.kicked(power);
    this.reset();
  }

  reset(): void {
    this.left.length = 0;
    this.lucky = 1 + Math.floor(this.game.rng() * (N - 2));
    for (let i = 0; i < N; i += 1) this.left.push(i === this.lucky ? 7 : 2);
    this.taken = 0;
    this.out = 0;
  }

  private kicked(power: number): void {
    const { game } = this;
    const i = THREE.MathUtils.clamp(Math.round((game.player.pos.x - X0) / STEP), 0, N - 1);
    const x = X0 + i * STEP;
    const at = new THREE.Vector3(x, 1.32, FRONT - 0.3);
    const n = i === this.lucky ? this.left[i] : Math.min(1, this.left[i]);
    game.feel.addTrauma(0.16 + power * 0.06);
    game.audio.synth('claw', (s) => {
      const p = s.pitch(0.06);
      s.tone(92 * p, 0.22, 'triangle', 0.5, 60);
      s.noise(0.06, 900, 0.9, 0.42);
      // the glass and everything behind it
      s.noise(0.16, 5200, 2.4, 0.13, 'bandpass', 0.02);
      for (let k = 0; k < 4; k += 1) s.tone(1500 + k * 370 * p, 0.05, 'square', 0.03, undefined, 0.05 + k * 0.03);
      if (n > 0) for (const [k, f] of [523, 659, 784, 1047].entries()) s.tone(f, 0.11, 'square', 0.05, undefined, 0.14 + k * 0.07);
    });
    if (n === 0) {
      game.fx.pop('다 뽑음', at, 'hit', 0.9);
      return;
    }
    this.left[i] -= n;
    game.fx.pop(n > 1 ? '대박' : '하나 뽑음', at, n > 1 ? 'strike' : 'good', n > 1 ? 1.6 : 1.05);
    if (n > 1) {
      game.audio.strike();
      game.slowmo(0.35);
    }
    const met = new Set<Npc>();
    for (let k = 0; k < n; k += 1) game.later(130 + k * 85, () => this.toss(x, met, n > 1));
  }

  /** One of them out of the hatch, at somebody who has not had one yet. */
  private toss(x: number, met: Set<Npc>, many: boolean): void {
    const { game } = this;
    const from = V.set(x + (game.rng() - 0.5) * 0.3, 0.75, FRONT - 0.3);
    let to: Npc | null = null;
    let best = 13;
    for (const n of game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.canInteract || met.has(n) || !sameSpace(n.room, this.room)) continue;
      const d = Math.hypot(n.pos.x - from.x, n.pos.y - from.z);
      if (d < best) {
        best = d;
        to = n;
      }
    }
    const a = (game.rng() - 0.5) * 2.2;
    let dx = Math.sin(a);
    let dz = -Math.cos(a);
    if (to) {
      met.add(to);
      dx = (to.pos.x - from.x) / best;
      dz = (to.pos.y - from.z) / best;
    }
    const it = this.loose.add(TOYS[this.out % TOYS.length], this.room, from.x, from.z, game.rng() * 6, null, from.y);
    this.out += 1;
    this.loose.launch(it, dx, dz, to ? THREE.MathUtils.clamp(best / 5, 1, 1.5) : many ? 0.6 + game.rng() * 0.5 : 0.7, true, true);
  }

  update(): void {
    const { game } = this;
    const { x, y: z } = game.player.pos;
    if (!sameSpace(game.player.room, this.room)) return;
    if (z > FRONT - 2.6 && x > X0 - 1.5 && x < X0 + N * STEP + 0.6) game.hint('claw', '{hit} 인형뽑기', { dur: 3 });
    for (let i = this.loose.items.length - 1; i >= 0; i -= 1) {
      const it = this.loose.items[i];
      if (it.moving || !it.kind.startsWith('toy') || game.body.y > 0.6 || Math.hypot(it.p.x - x, it.p.z - z) > 0.62) continue;
      this.loose.remove(it);
      this.taken += 1;
      game.heal(5);
      game.audio.coin(2 + (this.taken % 4));
      game.fx.pop(this.taken === 1 ? '인형 챙김' : `인형 ${this.taken}개`, V.set(it.p.x, 0.9, it.p.z), 'good', 0.95);
    }
  }
}
