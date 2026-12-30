import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { Room, Seat } from '../world/Rooms';
import type { FightStyle } from './Fight';
import { spawnFoe, type FoeOpts } from './foes';
import type { VillainDef } from './cast/def';
import { spawnVillain, VILLAINS, type VillainId } from './villains';
import type { GameApi, Zone } from './zone';

/** One person of a fight and where they are before their turn. */
export interface Cast {
  /** A plain fighter by style, or somebody everybody knows (villains.ts). */
  style?: FightStyle;
  who?: VillainId;
  room: Room;
  x: number;
  z: number;
  /** Asleep in this seat until called. */
  seat?: Seat;
  /** Not there at all until called: walks in from (x, z). */
  come?: boolean;
  /** In the way, but not after the player: does their own thing until somebody kicks them. In overtime nobody is like that. */
  calm?: boolean;
  /** Where somebody like that goes to stand. */
  to?: readonly [number, number];
  opts?: FoeOpts;
}
interface Member {
  n: Npc;
  wave: number;
  come: boolean;
  called: boolean;
  /** Made, but not in the world yet. */
  held: boolean;
  to: THREE.Vector2 | null;
}

/**
 * A fight in waves. The first lot stands in the way, the next ones get out of their seats or come in once
 * the lot before is nearly gone. People are made one by one (jobs), so that the next place can fill up in
 * the background while the player is still busy with this one.
 */
export class Brawl {
  /** Those who are after the player, and how many of them have been made already. */
  private readonly foes: number;
  private made = 0;
  private readonly cast: Member[] = [];
  private pending: { at: number; m: Member }[] = [];
  private next = 0;
  private t = 0;
  private on = false;
  /** Whoever goes down last here is seen going down; false = there will be more of them. */
  last = true;
  private many = 0;

  constructor(
    private readonly game: GameApi,
    private readonly zone: Zone,
    private readonly waves: Cast[][],
    private readonly common: FoeOpts = {},
    /** The next wave comes when no more than this many are left on their feet. */
    private readonly left = 1,
  ) {
    this.foes = waves.reduce((s, w) => s + w.filter((c) => !this.meek(c)).length, 0);
  }

  private meek(c: Cast): boolean {
    return !!c.calm && !this.game.fight.late;
  }

  /** One job per person. */
  jobs(alive: () => boolean = () => true): (() => void)[] {
    return this.waves.flatMap((w, k) => w.map((c) => () => {
      if (alive()) this.make(c, k);
    }));
  }

  private make(c: Cast, k: number): void {
    const calm = this.meek(c);
    if (!calm) this.made += 1;
    const opts: FoeOpts = { ...this.common, ...c.opts, sight: 0, calm };
    const n = c.who ? spawnVillain(this.game, this.zone, c.who, c.room, c.x, c.z, opts) : spawnFoe(this.game, this.zone, c.style ?? 'shove', c.room, c.x, c.z, opts);
    if (c.seat) {
      this.game.seatNpc(n, c.seat);
      if (!c.who || !(VILLAINS[c.who] as VillainDef).busy) {
        n.person.lidOpen = 0.08;
        n.person.headDown = 0.35;
      }
    }
    if (c.come) this.game.holdNpc(n);
    const m: Member = { n, wave: k, come: !!c.come, called: false, held: !!c.come, to: c.to ? new THREE.Vector2(c.to[0], c.to[1]) : null };
    this.cast.push(m);
    // made late, after their wave was called
    if (this.on && k < this.next) this.call(m, 0.1);
  }

  /** The player is there. */
  start(): void {
    if (this.on) return;
    this.on = true;
    this.callWave();
  }

  private call(m: Member, after: number): void {
    if (m.called) return;
    m.called = true;
    this.pending.push({ at: this.t + after, m });
  }

  private callWave(): void {
    const k = this.next;
    this.next += 1;
    let i = 0;
    for (const m of this.cast) {
      if (m.wave !== k) continue;
      this.call(m, k === 0 ? 0.1 + i * 0.12 : 0.25 + i * 0.42);
      i += 1;
    }
  }

  private wake(m: Member): void {
    const { n } = m;
    if (!n.f) return;
    this.letIn(m);
    if (n.state === 'seated') this.game.getUp(n);
    n.person.lidOpen = 1;
    n.person.headDown = 0;
    if (n.f.calm) {
      if (m.to && n.standing) {
        n.state = 'walk';
        n.target = m.to.clone();
      }
      return;
    }
    n.f.sight = 30;
    this.game.fight.wake(n);
  }

  private letIn(m: Member): void {
    if (!m.held) return;
    m.held = false;
    this.game.releaseNpc(m.n);
  }

  /** Whoever never got their turn is taken away again. */
  dispose(): void {
    for (const m of this.cast) {
      if (!m.held) continue;
      this.letIn(m);
      this.game.removeNpc(m.n);
    }
    this.pending = [];
    this.next = this.waves.length;
  }

  update(dt: number): void {
    if (!this.on) return;
    this.t += dt;
    if (this.pending.length > 0) {
      const due = this.pending.filter((p) => p.at <= this.t);
      if (due.length > 0) {
        this.pending = this.pending.filter((p) => p.at > this.t);
        for (const p of due) this.wake(p.m);
      }
    }
    // kicked before their turn: they are in it now
    for (const m of this.cast) {
      if (m.called || !m.n.f?.awake) continue;
      m.called = true;
      this.wake(m);
    }
    if (this.next < this.waves.length && this.pending.length === 0 && this.standing <= this.left && this.cast.length >= this.due()) this.callWave();
    const many = this.remaining;
    if (many === 0 && this.many > 0 && this.last && this.done) {
      const down = this.cast.find((m) => m.n.state === 'flying' && m.n.flyTime < 0.3);
      if (down) this.game.lastDown(down.n);
    }
    this.many = many;
  }

  /** How many there should be by now for the next wave to be complete. */
  private due(): number {
    let c = 0;
    for (let k = 0; k <= this.next && k < this.waves.length; k += 1) c += this.waves[k].length;
    return c;
  }

  private gone(m: Member): boolean {
    return !m.n.f || m.n.f.state === 'ko' || m.n.state === 'gone';
  }

  /** Called and still in it. */
  get standing(): number {
    let c = 0;
    for (const m of this.cast) if (m.called && !this.gone(m) && !m.n.f!.calm) c += 1;
    return c;
  }

  /** Still to be dealt with, the ones who have not got up yet included. Whoever has nothing against the player does not count. */
  get remaining(): number {
    let c = this.foes - this.made;
    for (const m of this.cast) if (!this.gone(m) && !m.n.f!.calm) c += 1;
    return c;
  }

  get done(): boolean {
    return this.on && this.next >= this.waves.length && this.pending.length === 0 && this.remaining === 0;
  }

  /** Nobody feels like it any more. */
  giveUp(): void {
    this.pending = [];
    this.next = this.waves.length;
    for (const m of this.cast) {
      if (this.gone(m) || !m.n.f) continue;
      m.n.f.awake = false;
      m.n.f.calm = true;
      m.n.f.sight = 0;
      m.called = true;
      this.game.fight.set(m.n, 'idle');
      m.n.person.worry = 1;
    }
  }

  /** The people of this fight (for the zone's own business). */
  get people(): Npc[] {
    return this.cast.map((m) => m.n);
  }
}
