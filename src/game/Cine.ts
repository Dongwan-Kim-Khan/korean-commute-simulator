import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { OwnPose } from '../entities/Person';
import { keyUi, words } from '../ui/keys';
import { inRoom, type Box2, type Room } from '../world/Rooms';
import type { GameApi } from './zone';

/**
 * The moments when the game takes the camera out of the player's eyes: somebody's entrance, two people with their
 * hands on the same stick, the last kick. A script is a generator that yields once a frame, so that it reads from top
 * to bottom like a storyboard:
 *
 *   function* (c) {
 *     yield* c.shot(0.8, { p: feet, l: feet2, fov: 30 });          // one picture, held or moving to a second one
 *     if (yield* c.mash({ need: 14, time: 3 })) …                  // 클릭 연타
 *     if (yield* c.tap({ key: 'jump', time: 0.9 })) …              // one press, when the two rings meet
 *   }
 *
 * While one is running nobody thinks, nobody is hurt, the player's body can be seen and moved about (`me`, `put`), and
 * the world runs at `rate`. What has to be so afterwards belongs into `done`: entrances can be cut short by a press.
 */
export type Act<T = void> = Generator<void, T, void>;
export type Place = THREE.Vector3 | (() => THREE.Vector3);
/** One camera: where it is, what it looks at, how wide (deg), how far tilted (rad). */
export interface Key {
  p: Place;
  l: Place;
  fov?: number;
  roll?: number;
}
export interface Presses {
  hit: boolean;
  jump: boolean;
  dash: boolean;
}
export interface CineHost {
  readonly api: GameApi;
  presses(): Presses;
  /** The player's own eyes. */
  eye(): { p: THREE.Vector3; l: THREE.Vector3; fov: number };
  /** Puts the player's body somewhere: x, z, the way it looks, how high off the floor. */
  put(x: number, z: number, yaw: number, up: number): void;
  /** One starts, one is over. */
  onAir(on: boolean): void;
}

const at = (v: Place): THREE.Vector3 => (typeof v === 'function' ? v() : v);
const smooth = (t: number): number => t * t * (3 - 2 * t);
export const quick = (t: number): number => 1 - (1 - t) ** 3;
export const late = (t: number): number => t ** 3;
export const even = (t: number): number => t;

/** Three pictures of the lines side by side (they jump from one to the next). */
function rays(): string {
  const c = document.createElement('canvas');
  const [w, h] = [480, 270];
  c.width = w * 3;
  c.height = h;
  const g = c.getContext('2d')!;
  let s = 7;
  const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 3; k += 1) {
    g.save();
    g.beginPath();
    g.rect(k * w, 0, w, h);
    g.clip();
    for (let i = 0; i < 92; i += 1) {
      const a = ((i + r() * 0.9) / 92) * Math.PI * 2;
      const wide = 0.006 + r() * r() * 0.03;
      const from = 0.6 + r() * 0.42;
      const x = Math.cos(a);
      const y = Math.sin(a);
      g.fillStyle = r() < 0.72 ? 'rgba(255,255,255,0.86)' : 'rgba(16,14,26,0.8)';
      g.beginPath();
      g.moveTo(k * w + w / 2 + x * from * w * 0.5, h / 2 + y * from * h * 0.5);
      g.lineTo(k * w + w / 2 + Math.cos(a - wide) * w, h / 2 + Math.sin(a - wide) * w);
      g.lineTo(k * w + w / 2 + Math.cos(a + wide) * w, h / 2 + Math.sin(a + wide) * w);
      g.fill();
    }
    g.restore();
  }
  return c.toDataURL();
}

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Missing #${id}`);
  return e;
};

export class Cine {
  on = false;
  /** Real seconds of this frame, and since it began. */
  dt = 0;
  t = 0;
  /** How fast the world goes meanwhile. */
  rate = 1;
  /** The player is seen from outside. */
  me = false;
  readonly pos = new THREE.Vector3();
  readonly look = new THREE.Vector3(0, 1, 1);
  fov = 45;
  roll = 0;
  press: Presses = { hit: false, jump: false, dash: false };
  /** Who it is about: never left out of the picture. */
  star: Npc | null = null;
  /** Who else may be in the picture (null = everybody): the others are not drawn meanwhile. */
  cast: ((n: Npc) => boolean) | null = null;
  /** For tests: what has to be pressed right now. */
  want: 'mash' | 'hit' | 'jump' | null = null;
  private act: Act<unknown> | null = null;
  private skippable = false;
  private done: ((v: unknown) => void) | null = null;
  private readonly qte = $('qte');
  private readonly card = $('namecard');
  private readonly rayBox = $('rays');
  private cardT = 0;
  private readonly v = new THREE.Vector3();

  constructor(private readonly host: CineHost) {
    this.rayBox.style.setProperty('--lines', `url(${rays()})`);
  }

  /** Lines toward the middle, as in a comic: something is about to happen, or just did. */
  set lines(on: boolean) {
    if (this.rayBox.hidden === on) this.rayBox.hidden = !on;
  }

  /** `skip`: a press ends it early ('hush' = without saying so: it is over in two seconds). `done` is called in any case, with what the script returned (undefined if cut short). */
  play<T>(act: Act<T>, o: { skip?: boolean | 'hush'; done?: (v: T | undefined) => void } = {}): void {
    // what was on is over, as if somebody had skipped it: there may be a boss who only wakes up at the end of it
    for (let i = 0; this.on && i < 4; i += 1) {
      const { done } = this;
      this.stop();
      done?.(undefined);
    }
    this.stop();
    this.on = true;
    this.t = 0;
    this.rate = 1;
    this.me = false;
    this.fov = 45;
    this.roll = 0;
    this.act = act as Act<unknown>;
    this.skippable = !!o.skip;
    this.done = (o.done as ((v: unknown) => void) | undefined) ?? null;
    this.host.onAir(true);
    const e = this.host.eye();
    this.pos.copy(e.p);
    this.look.copy(e.l);
    this.fov = e.fov;
    words($('skip'), keyUi.touch ? '터치해서 넘기기' : '{hit} 넘기기');
    $('skip').hidden = o.skip !== true;
  }

  /** Away with it, and nothing comes of it (a new run). */
  stop(): void {
    if (!this.on) return;
    const { act } = this;
    this.act = null;
    this.done = null;
    this.leave();
    act?.return(undefined);
  }

  private leave(): void {
    this.on = false;
    this.me = false;
    this.want = null;
    this.rate = 1;
    this.star = null;
    this.cast = null;
    this.lines = false;
    this.qte.hidden = true;
    $('skip').hidden = true;
    this.host.onAir(false);
  }

  /** Once a frame, before the world moves. */
  step(real: number): void {
    if (this.cardT > 0) {
      this.cardT -= real;
      if (this.cardT <= 0) this.card.hidden = true;
    }
    const { act } = this;
    if (!act) return;
    this.dt = real;
    this.t += real;
    this.press = this.host.presses();
    // white for a moment, not for as long as the picture is slow
    if (this.star) this.star.person.flash = Math.max(0, this.star.person.flash - real * 6);
    const cut = this.skippable && this.t > 0.8 && (this.press.hit || this.press.jump);
    const r = cut ? act.return(undefined) : act.next();
    if (!r.done || this.act !== act) return;
    const { done } = this;
    this.act = null;
    this.done = null;
    if (cut) this.hideCard();
    this.leave();
    done?.(r.value);
  }

  // ---------------------------------------------------------------- pictures

  /** The camera, q of the way from one key to another. */
  frame(a: Key, b: Key = a, q = 0): void {
    this.pos.copy(at(a.p));
    this.look.copy(at(a.l));
    if (b !== a) {
      this.pos.lerp(this.v.copy(at(b.p)), q);
      this.look.lerp(this.v.copy(at(b.l)), q);
    }
    this.fov = THREE.MathUtils.lerp(a.fov ?? 45, b.fov ?? a.fov ?? 45, q);
    this.roll = THREE.MathUtils.lerp(a.roll ?? 0, b.roll ?? a.roll ?? 0, q);
  }

  /** One picture for `dur` seconds, moving from a to b. `each` runs every frame with 0..1. */
  *shot(dur: number, a: Key, b: Key = a, each?: (q: number, dt: number) => void, ease: (t: number) => number = smooth): Act {
    let t = 0;
    while (t < dur) {
      const q = Math.min(1, t / dur);
      each?.(q, this.dt);
      this.frame(a, b, ease(q));
      yield;
      t += this.dt;
    }
    each?.(1, 0);
    this.frame(a, b, 1);
  }

  *wait(dur: number, each?: (q: number, dt: number) => void): Act {
    let t = 0;
    while (t < dur) {
      each?.(Math.min(1, t / dur), this.dt);
      yield;
      t += this.dt;
    }
  }

  /** What the player's own eyes see, to start from or to go back to. */
  eyes(): Key {
    const e = this.host.eye();
    return { p: e.p.clone(), l: e.l.clone(), fov: e.fov };
  }

  put(x: number, z: number, yaw: number, up = 0): void {
    this.host.put(x, z, yaw, up);
  }

  // ---------------------------------------------------------------- presses

  /** Of the time there is for it (1..0). */
  left = 1;
  private show(what: 'mash' | 'hit' | 'jump', note: string): void {
    const e = this.qte;
    this.want = what;
    e.className = what === 'mash' ? 'mash' : 'tap';
    // (on a touch screen any place will do)
    words(e.querySelector('p')!, keyUi.touch ? '터치' : what === 'mash' ? '{hit}' : `{${what}}`);
    this.note(note);
    e.style.setProperty('--q', '1');
    e.style.setProperty('--s', '2.7');
    e.hidden = false;
  }
  private paint(q: number, left: number): void {
    this.left = left;
    this.qte.style.setProperty('--q', q.toFixed(3));
    this.qte.style.setProperty('--left', left.toFixed(3));
  }
  private note(text: string): void {
    this.qte.querySelector<HTMLElement>(':scope > span')!.textContent = text;
  }
  private bump(cls: 'hit' | 'early' | 'good' | 'neat' | 'bad'): void {
    const e = this.qte;
    e.classList.remove('hit', 'early', 'good', 'neat', 'bad');
    void e.offsetWidth;
    e.classList.add(cls);
  }

  /**
   * Pressed again and again against somebody who pushes back: `need` presses if nothing got lost, `time` seconds at
   * most. `each` gets how far along it is (0..1); `on` runs with every press.
   */
  *mash(o: { need?: number; time?: number; from?: number; push?: number; each?: (q: number, dt: number) => void; on?: (q: number) => void }): Act<boolean> {
    const { need = 13, time = 3.6, push = 0.16 } = o;
    let q = o.from ?? 0.22;
    let t = 0;
    this.show('mash', '연타');
    while (t < time) {
      // the first moment is for reading it
      if (t > 0.35) q -= push * this.dt;
      if (this.press.hit || this.press.jump) {
        q += 1 / need;
        this.bump('hit');
        o.on?.(q);
      }
      q = Math.max(0, q);
      this.paint(Math.min(1, q), 1 - t / time);
      o.each?.(Math.min(1, q), this.dt);
      if (q >= 1) break;
      yield;
      t += this.dt;
    }
    const ok = q >= 1;
    this.want = null;
    this.bump(ok ? 'good' : 'bad');
    this.fade();
    return ok;
  }

  /** 0..1: how much less time there is for it (the far end of the endless train, overtime). */
  edge = 0;
  /** For tests: seconds until the two rings meet (< 0 = that long ago). */
  due = 9;
  private told = 0;

  /**
   * One press at the moment the closing ring lies on the other one. 0 = missed it, 1 = in time, 2 = right on it.
   * Too soon does not count and costs a moment: hammering the key gets nobody anywhere.
   */
  *tap(o: { key: 'hit' | 'jump'; time?: number; each?: (q: number, dt: number) => void }): Act<0 | 1 | 2> {
    const { key } = o;
    const { edge, qte } = this;
    const { audio } = this.host.api;
    const time = (o.time ?? 1.05) * (1 - 0.2 * edge);
    const early = 0.21 - 0.07 * edge;
    const late = 0.18 - 0.05 * edge;
    let t = 0;
    let shut = 0;
    let got: 0 | 1 | 2 = 0;
    // what it is about is said twice
    this.show(key, this.told < 2 ? '겹칠 때' : '');
    this.told += 1;
    audio.ting();
    audio.synth('ringIn', (s) => {
      s.sweep(time, 260, 1500, 2.2, 0.16, 0, 0.94);
      s.tone(196, time, 'triangle', 0.05, 392);
    });
    while (t < time + late) {
      const off = t - time;
      const open = off >= -early && shut <= 0;
      this.due = -off;
      this.left = Math.max(0, -off / time);
      qte.style.setProperty('--s', (off < 0 ? 1 + (1.7 * -off) / time : 1 - off * 0.8).toFixed(3));
      qte.classList.toggle('now', open);
      o.each?.(Math.min(1, t / time), this.dt);
      shut = Math.max(0, shut - this.dt);
      // presses left over from before do not count
      if (t > 0.09 && this.press[key]) {
        if (open) {
          got = Math.abs(off) <= 0.08 ? 2 : 1;
          break;
        }
        shut = 0.34;
        this.bump('early');
        this.note('빠름');
        audio.bump();
      }
      yield;
      t += this.dt;
    }
    this.want = null;
    this.due = 9;
    qte.classList.remove('now', 'early');
    if (got === 0) this.note('늦음');
    else if (got === 2) this.note('딱');
    this.bump(got === 2 ? 'neat' : got ? 'good' : 'bad');
    this.fade(got === 2 ? 420 : 240);
    if (got) audio.counter();
    else audio.bump();
    if (got === 2) audio.synth('neat', (s) => {
      for (const [i, f] of [1318, 1760, 2637].entries()) s.tone(f, 0.5 - i * 0.08, 'triangle', 0.12, undefined, i * 0.045);
    });
    return got;
  }
  private fades = 0;
  private fade(ms = 220): void {
    const n = (this.fades += 1);
    window.setTimeout(() => {
      if (this.fades === n && this.want === null) this.qte.hidden = true;
    }, ms);
  }

  // ---------------------------------------------------------------- the name

  /** 단소의 제임스, as large as it goes. `kind`: an entrance, or what is written when it is over (`mid`: across the middle). */
  title(over: string, name: string, dur = 3.2, kind: 'name' | 'end' | 'end mid' = 'name'): void {
    const e = this.card;
    e.className = kind;
    const [a, b] = e.children as unknown as HTMLElement[];
    a.textContent = over;
    b.textContent = name;
    b.dataset.text = name;
    b.style.setProperty('--fit', String(Math.min(1, 12 / name.length).toFixed(3)));
    e.hidden = true;
    void e.offsetWidth;
    e.hidden = false;
    e.style.setProperty('--dur', `${dur}s`);
    this.cardT = dur;
    const { audio } = this.host.api;
    if (kind === 'name') {
      // a big drum and something low that stays
      audio.synth('nameDrum', (s) => {
        s.tone(58, 1.6, 'sine', 0.55, 34);
        s.noise(0.22, 150, 0.9, 0.7, 'lowpass');
        s.knock([196, 311, 466], 0.1, 0.9);
        s.tone(87, 1.9, 'triangle', 0.1, 82, 0.05);
      });
    } else {
      audio.synth('nameEnd', (s) => {
        for (const [i, f] of [196, 294, 392, 494].entries()) s.tone(f, 2.1 - i * 0.2, 'triangle', 0.1, undefined, i * 0.09);
        s.noise(0.7, 3800, 0.6, 0.05, 'highpass', 0.05);
      });
    }
  }
  hideCard(): void {
    this.cardT = 0;
    this.card.hidden = true;
  }
}

const P = new THREE.Vector3();
const Q = new THREE.Vector3();
const benches = (r: Room): boolean => r.id === 'mon-car' || (r.id.startsWith('train-') && !r.id.endsWith('-gate'));

/**
 * Two people and the space round them, in terms a storyboard uses: `a` metres from the middle toward them (- = toward the
 * player), `s` to the side the camera has more room on, `h` above the floor. Points stay inside the room.
 */
export class Floor {
  readonly c = new THREE.Vector2();
  /** From the player to them, and to the camera side. */
  readonly d = new THREE.Vector2();
  readonly e = new THREE.Vector2();
  readonly room: Room;
  readonly y: number;
  /** A car with benches along both sides. */
  readonly car: boolean;
  /** This room, the player's, and what is behind their open doors. */
  private readonly rooms: Room[];

  constructor(readonly game: GameApi, readonly n: Npc, readonly cine: Cine, o: { along?: boolean } = {}) {
    const { pos } = game.player;
    this.room = n.room;
    this.car = benches(n.room);
    const near = new Set([n.room, game.player.room]);
    for (const r of [...near]) for (const o of r.openings) if (o.next && o.isOpen()) near.add(o.next);
    this.rooms = [...near];
    this.d.set(n.pos.x - pos.x, n.pos.y - pos.y);
    // down the aisle, where there is one
    const w = this.room.maxX - this.room.minX;
    const dp = this.room.maxZ - this.room.minZ;
    if (o.along ?? (w > dp * 3 && dp < 4)) this.d.set(Math.sign(this.d.x) || 1, 0);
    if (this.d.lengthSq() < 1e-4) this.d.set(Math.sin(game.camYaw), Math.cos(game.camYaw));
    this.d.normalize();
    this.c.set((n.pos.x + pos.x) / 2, (n.pos.y + pos.y) / 2);
    // off the walls; down their line there is somebody two metres from the middle on either side
    const bx = 0.95 + 1.15 * Math.abs(this.d.x);
    const was = this.c.clone();
    this.off(bx, 0.95 + 1.15 * Math.abs(this.d.y));
    // (rather close to the wall than in the middle of a desk)
    if (!this.car && !this.c.equals(was) && !this.free(this.c.x, this.c.y)) {
      this.c.copy(was);
      this.off(0.95, 0.95);
    }
    if (!this.car) this.level();
    if (Math.abs(this.d.y) < 1e-3 && dp < 4) this.c.y = (this.room.minZ + this.room.maxZ) / 2;
    this.c.x += this.aside(bx);
    this.y = this.room.floorAt(this.c.x, this.c.y);
    this.e.set(-this.d.y, this.d.x);
    if (this.space(-1) > this.space(1)) this.e.multiplyScalar(-1);
  }

  /** The middle, so far from the walls (where the room is wide enough for that). */
  private off(x: number, z: number): void {
    const { room: r, c } = this;
    const mx = (r.minX + r.maxX) / 2;
    const mz = (r.minZ + r.maxZ) / 2;
    c.x = THREE.MathUtils.clamp(c.x, Math.min(r.minX + x, mx), Math.max(r.maxX - x, mx));
    c.y = THREE.MathUtils.clamp(c.y, Math.min(r.minZ + z, mz), Math.max(r.maxZ - z, mz));
  }

  /** Away from the edge of a stage: the two of them and the camera on one floor. (On a slope there is no such place: they stay.) */
  private level(): void {
    const { c, d, room: r } = this;
    const flat = (x: number, z: number): boolean => {
      const y = r.floorAt(x, z);
      return [[-2.4, 0], [2.4, 0], [-1.3, 1.4], [1.3, 1.4], [-1.3, -1.4], [1.3, -1.4]].every(([a, s]) => Math.abs(r.floorAt(x + d.x * a - d.y * s, z + d.y * a + d.x * s) - y) < 0.05);
    };
    if (flat(c.x, c.y)) return;
    for (let k = 1; k <= 9; k += 1) for (let i = 0; i < 12; i += 1) {
      const x = c.x + Math.cos((i / 6) * Math.PI) * k * 0.4;
      const z = c.y + Math.sin((i / 6) * Math.PI) * k * 0.4;
      if (!inRoom(r, x, z, -1.2) || !this.free(x, z, 0.3) || !flat(x, z)) continue;
      c.set(x, z);
      return;
    }
  }

  /** Nothing stands on that spot of the floor. */
  free(x: number, z: number, r = 0.2): boolean {
    return !this.room.obstacles.some((b) => (b.top ?? 0.95) > 0.3 && (b.base ?? 0) < 1.4 && x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r);
  }
  /** In here, or behind an open door. */
  inside(x: number, z: number, y = -99): boolean {
    return this.rooms.some((r) => inRoom(r, x, z, 0.03) && y < (r.ceil ?? 99) + 0.02);
  }
  /** Whoever stands between the camera (at any of these places) and what is to be seen from there is left out of the picture. */
  open(from: readonly THREE.Vector3[], to: readonly THREE.Vector3[]): void {
    const out = new Set<Npc>();
    for (const o of this.game.npcs) {
      if (o === this.n || o === this.cine.star || o.state === 'gone') continue;
      const air = o.state === 'flying';
      const ox = air ? o.flyPos.x : o.pos.x;
      const oz = air ? o.flyPos.z : o.pos.y;
      const up = air ? o.flyPos.y + 0.7 : o.room.floorAt(ox, oz) + (o.state === 'seated' ? 1.2 : 1.6) * (o.person.look.height ?? 1);
      // right before it somebody takes half of the picture, wherever they stand
      if (from.some((p) => p.y < up && Math.hypot(p.x - ox, p.z - oz) < (air ? 0.9 : 1.3)) || (!air && to.some((q) => Math.hypot(q.x - ox, q.z - oz) < 0.42))) out.add(o);
      else for (const p of from) for (const q of to) {
        const x = q.x - p.x;
        const z = q.z - p.z;
        const t = THREE.MathUtils.clamp(((ox - p.x) * x + (oz - p.z) * z) / (x * x + z * z || 1), 0, 1);
        if (t < 0.95 && Math.hypot(p.x + x * t - ox, p.z + z * t - oz) < 0.36 && p.y + (q.y - p.y) * t < up) out.add(o);
      }
    }
    this.cine.cast = out.size ? (o) => !out.has(o) : null;
  }
  /** A camera could be at p, and look at q from there: no wall and nothing in between that is as high as the line, and p is not inside of something. */
  sees(p: THREE.Vector3, q: THREE.Vector3): boolean {
    if (this.room.ceil !== null) {
      const n = Math.ceil(p.distanceTo(q) / 0.12);
      for (let i = 0; i <= n; i += 1) {
        P.lerpVectors(p, q, i / n);
        if (!this.inside(P.x, P.z, P.y)) return false;
      }
    }
    return this.rooms.every((r) => this.past(r, p, q));
  }
  /** ... with some room to the left and right of it: not through a slit. */
  sees2(p: THREE.Vector3, q: THREE.Vector3, w = 0.28): boolean {
    const x = q.x - p.x;
    const z = q.z - p.z;
    const l = Math.hypot(x, z) || 1;
    return [w, -w].every((k) => this.sees(p, Q.set(q.x - (z / l) * k, q.y, q.z + (x / l) * k)));
  }
  private past(room: Room, p: THREE.Vector3, q: THREE.Vector3): boolean {
    const car = benches(room);
    for (const b of room.obstacles) {
      if (car && b.stuff === 'seat') {
        if (this.board(b, p, q)) return false;
        continue;
      }
      let t0 = 0;
      let t1 = 1;
      for (const [a, w, lo, hi] of [[p.x, q.x - p.x, b.minX - 0.07, b.maxX + 0.07], [p.z, q.z - p.z, b.minZ - 0.07, b.maxZ + 0.07]] as const) {
        if (Math.abs(w) < 1e-6) {
          if (a < lo || a > hi) t0 = 2;
          continue;
        }
        t0 = Math.max(t0, Math.min((lo - a) / w, (hi - a) / w));
        t1 = Math.min(t1, Math.max((lo - a) / w, (hi - a) / w));
      }
      if (t0 > t1) continue;
      const h0 = p.y + (q.y - p.y) * t0 - this.y;
      const h1 = p.y + (q.y - p.y) * t1 - this.y;
      if (Math.min(h0, h1) < (b.top ?? 0.95) + 0.05 && Math.max(h0, h1) > (b.base ?? 0)) return false;
    }
    return true;
  }

  /** One of the boards at the ends of this bench is in the way, and not so near to the camera that it is sawn off (Game.cutaway). */
  private board(b: Box2, p: THREE.Vector3, q: THREE.Vector3): boolean {
    for (const x of [b.minX - 0.03, b.maxX + 0.03]) {
      const t = (x - p.x) / (q.x - p.x || 1e-6);
      if (t <= 0 || t >= 1) continue;
      const z = p.z + (q.z - p.z) * t;
      if (z > b.minZ && z < b.maxZ && p.y + (q.y - p.y) * t - this.y < 1.34 && Math.hypot(x - p.x, z - p.z) > 0.7) return true;
    }
    return false;
  }

  /** In the train: so far along that none of the panels at the ends of the benches stands before the camera. */
  private aside(b: number): number {
    const { room, c } = this;
    if (!this.car) return 0;
    const at = room.obstacles.filter((b) => b.stuff === 'seat').flatMap((b) => [b.minX, b.maxX]);
    for (let k = 0; k <= 8; k += 1) {
      for (const m of [k * 0.12, -k * 0.12]) {
        const x = c.x + m;
        if (x >= room.minX + b && x <= room.maxX - b && at.every((p) => Math.abs(p - x) >= 0.78)) return m;
      }
    }
    return 0;
  }

  /** How far one gets from the middle to that side before something is in the way. */
  private space(k: number): number {
    let r = 0;
    while (r < 4 && this.clear(this.c.x + this.e.x * k * (r + 0.2), this.c.y + this.e.y * k * (r + 0.2))) r += 0.2;
    return r;
  }
  private clear(x: number, z: number): boolean {
    if (!inRoom(this.room, x, z, 0.12)) return false;
    return !this.room.obstacles.some((b) => (b.top ?? 0.95) > 1.3 && (b.base ?? 0) < 1.2 && x > b.minX - 0.1 && x < b.maxX + 0.1 && z > b.minZ - 0.1 && z < b.maxZ + 0.1);
  }

  /** A point of the storyboard in the world. */
  at(a: number, s: number, h: number): THREE.Vector3 {
    let x = this.c.x + this.d.x * a + this.e.x * s;
    let z = this.c.y + this.d.y * a + this.e.y * s;
    const r = this.room;
    const m = 0.16;
    if (!r.openings.some((o) => o.kind === 'portal' && o.isOpen())) {
      x = THREE.MathUtils.clamp(x, r.minX + m, r.maxX - m);
      z = THREE.MathUtils.clamp(z, r.minZ + m, r.maxZ - m);
    }
    // low down there is a bench: before it, not in it
    if (h < 0.62) for (const b of r.obstacles) {
      if (b.stuff !== 'seat' || x < b.minX - 0.05 || x > b.maxX + 0.05 || z < b.minZ || z > b.maxZ) continue;
      z = this.c.y < b.minZ ? b.minZ - 0.08 : b.maxZ + 0.08;
    }
    return new THREE.Vector3(x, this.y + Math.min(h, (r.ceil ?? this.y + 9) - this.y - 0.14), z);
  }

  /** From them: `f` metres in front, `s` to the camera side, `h` above the floor. Follows them about. */
  near(f: number, s: number, h: number): () => THREE.Vector3 {
    return () => {
      const a = (this.n.pos.x - this.c.x) * this.d.x + (this.n.pos.y - this.c.y) * this.d.y;
      const o = (this.n.pos.x - this.c.x) * this.e.x + (this.n.pos.y - this.c.y) * this.e.y;
      const p = this.at(a - f, o + s, h);
      p.y += this.room.floorAt(this.n.pos.x, this.n.pos.y) - this.y;
      return p;
    };
  }

  get yawToThem(): number {
    return Math.atan2(this.d.x, this.d.y);
  }

  /** The two of them face to face, `gap` metres apart, the middle `m` metres further their way. */
  face(gap: number, m = 0, up = 0): void {
    const yaw = this.yawToThem;
    this.cine.put(this.c.x + this.d.x * (m - gap / 2), this.c.y + this.d.y * (m - gap / 2), yaw, up);
    this.n.pos.set(this.c.x + this.d.x * (m + gap / 2), this.c.y + this.d.y * (m + gap / 2));
    this.n.yaw = yaw + Math.PI;
  }

  /** Only the player: `a` metres along, `up` off the floor, `turn` = looking elsewhere than at them. */
  me(a: number, up = 0, s = 0, turn = 0): void {
    this.cine.put(this.c.x + this.d.x * a + this.e.x * s, this.c.y + this.d.y * a + this.e.y * s, this.yawToThem + turn, up);
  }

  /** A pose of the player's own while they are seen from outside (null = the usual). */
  pose(p: OwnPose | null): void {
    this.game.player.person.own = p;
  }
}
