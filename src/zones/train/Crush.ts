import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import type { OwnPose } from '../../entities/Person';
import { hand } from '../../game/cast/kit';
import type { Act } from '../../game/Cine';
import { light, type Blow, type BlowResult } from '../../game/Fight';
import { spawnFoe, type FoeOpts } from '../../game/foes';
import { CROWD } from '../../game/names';
import type { GameApi, Zone } from '../../game/zone';
import type { Room } from '../../world/Rooms';
import { TRAIN, type Car } from '../../world/TrainWorld';

/** Metres from one row to the next and from one of a row to their neighbour. */
const ROW = 0.62;
const LANE = 0.52;
/** Who stands where: those of the second row look through between those of the first. */
const ROWS = [[0, -1, 1], [-0.5, 0.5, -1.5, 1.5], [0, -1, 1]];
/** Metres between the front row and the player when they touch. */
const TOUCH = 1.02;
const LINES = ['좀 들어갈게요', '안쪽 자리 많잖아요', '밀지 마세요 저도 밀려요', '저 여기서 내려요', '같이 좀 갑시다', '한 명만 더 탈게요', '발 밟혔어요'];
const SHOUT = ['뒤로 좀!', '들어가세요!', '좀 들어가라고요!'];

/** Both hands against whoever is in front. */
const PUSH: OwnPose = (p, t) => {
  const w = Math.sin(t * 5) * 0.03;
  p.add('chest', 0.16, 0, Math.sin(t * 2.6) * 0.05);
  hand(p, 'L', 1, 0.17, 1.12 + w, 0.5, [1, -0.8, 0]);
  hand(p, 'R', 1, -0.17, 1.12 - w, 0.5, [-1, -0.8, 0]);
};
/** No room for the elbows. */
const TIGHT: OwnPose = (p, t) => {
  p.add('chest', 0.07, 0, Math.sin(t * 2.2) * 0.06);
  hand(p, 'L', 1, 0.13, 1.02, 0.27, [1, -0.9, 0]);
  hand(p, 'R', 1, -0.11, 1.1, 0.27, [-1, -0.9, 0]);
};

/** Sleeves, a shoulder, half a head: what of them is at the edge of one's eyes. */
const SIDE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 340 1000' preserveAspectRatio='none'><defs><filter id='b' x='-30%' y='-10%' width='160%' height='120%'><feGaussianBlur stdDeviation='7'/></filter></defs><g filter='url(#b)'><ellipse cx='-8' cy='150' rx='112' ry='142' fill='#2b2024'/><path d='M-60 250C70 235 150 300 176 430C200 560 176 760 120 1060L-60 1060Z' fill='#6b5f55'/><path d='M-60 470C60 440 190 520 232 690C252 780 236 930 196 1060L-60 1060Z' fill='#28324a'/><g fill='none' stroke='#18203a' stroke-width='11'><path d='M-20 560C70 548 160 590 212 640'/><path d='M-20 670C80 655 180 690 240 740'/><path d='M-20 785C80 770 180 800 246 840'/><path d='M-20 900C80 888 170 910 236 940'/></g><path d='M176 612C214 600 262 616 272 652C280 690 250 716 214 712C184 706 164 640 176 612Z' fill='#e3b48e'/><path d='M206 636L270 630M206 662L276 660M208 688L262 692' stroke='#c38d68' stroke-width='6' fill='none'/></g></svg>`;

interface One {
  n: Npc;
  lane: number;
  row: number;
  seed: number;
  held: boolean;
  /** Seconds until the shove has come through to them. */
  due: number;
}

/**
 * Everybody who still wants to get on: a wall of people that comes in at the back door and does not stop. None of them
 * means any harm and none of them goes over; a kick moves the whole lot back a step, and that is all there is to be had.
 * Whoever stands between them and the front is squeezed, a little health a second, and comes out in front of it.
 */
export class Crush {
  /** Has been started once; is coming now. */
  begun = false;
  on = false;
  /** Where the first row is (x). */
  front: number;
  private readonly crowd: One[] = [];
  private v = 0;
  private wait = 0;
  private pour = 0;
  private t = 0;
  private hitAt = -9;
  private shouts = 0;
  private shoutAt = -9;
  private squeeze = 0;
  private squeezeT = 0;
  private talkT = 1.5;
  private stepT = 0;
  private sides: HTMLElement | null = null;
  private k = -1;
  private gone = false;
  private readonly p = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private readonly game: GameApi,
    private readonly zone: Zone,
    private readonly car: Car,
    private readonly behind: () => Car | undefined,
    /** m/s with nobody in the way. */
    private readonly speed: number,
    /** How little a kick does to them (1 = the first time one meets them). */
    private readonly heavy = 1,
  ) {
    this.front = car.x - 1.2;
  }

  /** One job per person: made in the background while the player is still in the car before. */
  jobs(): (() => void)[] {
    const out: (() => void)[] = [];
    ROWS.forEach((lanes, row) => lanes.forEach((lane) => out.push(() => {
      if (!this.gone) this.make(row, lane);
    })));
    return out;
  }

  private make(row: number, lane: number): void {
    const { game, car } = this;
    const i = this.crowd.length;
    const opts: FoeOpts = i % 3 === 1 ? { armor: true } : lane === 0 && row === 0 ? { look: { phone: true, earphones: true } } : i % 4 === 3 ? { look: { phone: true } } : {};
    const n = spawnFoe(game, this.zone, 'shove', car.room, car.x + 0.6, lane * LANE, { ...opts, bare: true, calm: true, sight: 0, hp: 99, lines: [], yaw: Math.PI / 2, react: (b, m) => this.met(b, m) });
    n.data.wall = 1;
    n.label = CROWD.name;
    const { person } = n;
    if (!n.hasPhone) person.own = row === 0 ? PUSH : TIGHT;
    else person.gaze.set(0, -0.9);
    game.holdNpc(n);
    this.crowd.push({ n, lane, row, seed: game.rng() * 9, held: true, due: -1 });
    if (this.on) this.letIn(this.crowd[i]);
  }

  private letIn(o: One): void {
    if (!o.held) return;
    o.held = false;
    this.game.releaseNpc(o.n);
  }

  /** The door behind opens. `show`: seen from outside, the first time for longer. */
  start(show: 'long' | 'short' | null): void {
    const { game, car } = this;
    this.begun = true;
    this.on = true;
    this.front = car.x - 0.7;
    for (const o of this.crowd) this.letIn(o);
    this.place(0);
    game.audio.doorSlide();
    game.audio.crowdOoh();
    this.pour = 1.6;
    if (!show) {
      game.later(900, () => (this.pour = 0));
      game.banner('뒤에서 밀린다', '');
      return;
    }
    const over = (): void => {
      this.pour = 0;
    };
    game.shown();
    const long = show === 'long';
    const { x } = car;
    const mine = new Set(this.crowd.map((o) => o.n));
    const act = function* (): Act {
      const { cine, audio } = game;
      cine.rate = 0.85;
      cine.cast = (n) => mine.has(n) || n.state === 'seated';
      if (long) cine.title(CROWD.over, CROWD.name, 2.4);
      audio.synth('pourIn', (s) => {
        s.noise(1.8, 240, 0.8, 0.5, 'lowpass', 0, 520);
        s.tone(52, 1.6, 'sine', 0.3, 66);
        for (let i = 0; i < 12; i += 1) s.knock([140, 260], 0.12, 0.05, 0.12 + i * 0.12);
      });
      const at = (dx: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x + dx, y, z);
      yield* cine.shot(long ? 1.95 : 1.15, { p: at(4.7, 0.4, 0.34), l: at(0.1, 1.15, -0.04), fov: 34, roll: 0.07 }, { p: at(4.5, 2.02, 0.1), l: at(0.9, 1.05, 0), fov: 46, roll: -0.03 }, (q) => {
        if (q > 0.35) game.feel.addTrauma(0.012);
      });
    };
    game.cine.play(act(), { skip: 'hush', done: over });
  }

  // ---------------------------------------------------------------- a kick

  private met(b: Blow, n: Npc): BlowResult {
    // whoever hits them: they are not after anybody
    n.f!.awake = false;
    n.f!.calm = true;
    const through = b.kind === 'slide' || b.kind === 'fly' || b.kind === 'thrown' || b.kind === 'vehicle';
    if (this.on && this.t - this.hitAt > 0.22) {
      this.hitAt = this.t;
      const k = ((b.kind === 'special' ? 2.6 : b.kind === 'thrown' || b.kind === 'item' ? 0.6 : light(b.kind) ? 0.46 : 1.05) * THREE.MathUtils.clamp(0.8 + b.dmg * 0.09, 0.85, 1.35)) / this.heavy;
      this.v = -k * 7;
      this.wait = 0.22 + k * 0.45;
      this.squeeze = 0;
      for (const o of this.crowd) o.due = o.row * 0.075 + Math.abs(o.lane - this.laneOf(n)) * 0.03;
      this.word(k);
    }
    return through ? 'block' : 'hurt';
  }
  private laneOf(n: Npc): number {
    return this.crowd.find((o) => o.n === n)?.lane ?? 0;
  }

  /** What everybody has wanted to say to them for years. */
  private word(k: number): void {
    const { game } = this;
    if (k < 0.4 || this.t - this.shoutAt < (this.shouts === 1 ? 2.2 : 1.1)) return;
    this.shoutAt = this.t;
    const first = this.shouts === 0;
    const at = this.ahead(1.5, 0, first ? 0.24 : 0.3);
    game.fx.pop(first ? '뒤로 좀 들어가세요!' : SHOUT[(this.shouts - 1) % SHOUT.length], at, 'strike', first ? 1.25 : 0.95);
    this.shouts += 1;
    if (!first) return;
    game.slowmo(0.5);
    game.feel.addTrauma(0.35);
    game.audio.crowdOoh();
    game.audio.synth('shoveAll', (s) => {
      s.tone(70, 0.7, 'sine', 0.5, 34);
      s.noise(0.35, 420, 0.8, 0.5, 'lowpass', 0, 140);
      s.sweep(0.5, 900, 240, 1.2, 0.2, 0.05);
    });
  }

  /** A point before the player's eyes: so far ahead, to the right, up. */
  private ahead(f: number, right: number, up: number): THREE.Vector3 {
    const { camera } = this.game;
    camera.getWorldDirection(this.d);
    const l = Math.hypot(this.d.x, this.d.z) || 1;
    return new THREE.Vector3(camera.position.x + (this.d.x / l) * f - (this.d.z / l) * right, camera.position.y + up, camera.position.z + (this.d.z / l) * f + (this.d.x / l) * right);
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    if (!this.on || this.gone) return;
    const { game, car } = this;
    const b = game.body;
    const playing = game.phase === 'play' && !game.cine.on;
    if (game.cine.on && this.pour === 0) {
      // somebody else's moment
      this.place(0);
      this.edges(0);
      return;
    }
    this.t += dt;
    const back = this.behind();
    const here = b.room === car.room || b.room === back?.gate || b.room === back?.room;
    let gap = here ? b.pos.x - this.front : 9;
    // ---- on they come: whoever gets away from them has them at a trot behind
    let v = this.pour > 0 ? this.pour : this.speed * (1 + 1.1 * THREE.MathUtils.clamp((gap - 2.6) / 5, 0, 1));
    if (this.pour > 0 && gap < 1.25) v = 0;
    if (this.wait > 0) {
      this.wait -= dt;
      v = 0;
    }
    this.front = THREE.MathUtils.clamp(this.front + (v + this.v) * dt, car.x - 1.4, car.x + TRAIN.L - 0.9);
    this.v *= Math.exp(-7 * dt);
    this.place(dt, v > 0);
    this.sweep(dt, back);
    gap = here ? b.pos.x - this.front : 9;
    if (!playing) {
      this.edges(0);
      return;
    }
    // ---- the player
    if (gap < 0.5) {
      // sitting it out does not work, hanging over it neither
      const who = this.crowd.find((o) => o.row === 0 && o.lane === 0)?.n ?? null;
      if (game.player.seat) game.hurt(3, 1, 0, 4, who);
      else if (b.move === 'hang') b.release();
      b.pos.x = Math.min(this.front + 0.5, b.pos.x + dt * 6);
      if (b.vel.x < 0) b.vel.x = 0;
    }
    const tight = gap < TOUCH && !game.player.seat && b.move !== 'hang' && this.wait <= 0;
    this.squeeze = THREE.MathUtils.clamp(this.squeeze + (tight ? dt * 2.6 : -dt * 3.4), 0, 1);
    this.squeezeT -= dt;
    if (tight && this.squeeze > 0.55) {
      game.hurt(dt * 5.2 * Math.min(1.4, this.heavy), 0, 0, 0, this.crowd[0]?.n ?? null);
      if (this.squeezeT <= 0) {
        this.squeezeT = 1.05;
        game.fx.pop('꾸욱', this.ahead(1.1, game.rng() < 0.5 ? -0.42 : 0.42, -0.18), 'bad', 1.1);
        game.feel.addTrauma(0.24);
        game.feel.kickPitch(-0.03);
        game.audio.bump();
        game.hint('crush', '뒤돌아서 {hit}', { dur: 4 });
      }
    }
    // ---- heard long before they are seen
    const near = THREE.MathUtils.clamp(1 - (gap - 0.9) / 6, 0, 1);
    this.stepT -= dt;
    if (this.stepT <= 0) {
      this.stepT = 0.085 + game.rng() * 0.09 + (v > 0 ? 0 : 0.25);
      game.audio.footstep('hard', 0.16 + near * 0.5, game.rng() * 1.2 - 0.6);
    }
    game.audio.drone('crush', 0.02 + near * near * 0.13, 260 + near * 260, { q: 0.6 });
    this.talkT -= dt;
    if (this.talkT <= 0 && gap < 4.8) {
      this.talkT = 2.3 + game.rng() * 2.2;
      this.speak();
    }
    // the ones beside one, seen from the corner of the eye
    const away = THREE.MathUtils.smoothstep(Math.sin(game.camYaw), -0.45, 0.35);
    this.edges(THREE.MathUtils.clamp(1 - (gap - 0.95) / 2.1, 0, 1) * away);
  }

  /** One of the first row says something: from where they are, or from over the shoulder if they are behind. */
  private speak(): void {
    const { game } = this;
    const row = this.crowd.filter((o) => o.row === 0);
    if (row.length === 0) return;
    const { n, lane } = row[Math.floor(game.rng() * row.length)];
    const right = lane === 0 ? (game.rng() < 0.5 ? -1 : 1) : lane;
    game.sayAt(() => {
      const h = game.headPos(n);
      game.camera.getWorldDirection(this.d);
      this.p.copy(h).sub(game.camera.position);
      return this.p.dot(this.d) > 0.45 ? h : this.ahead(1, right * 0.82, 0.02);
    }, LINES[Math.floor(game.rng() * LINES.length)], 1.9);
  }

  /** Everybody to their place. */
  private place(dt: number, going = false): void {
    const { car, front } = this;
    const back = this.behind();
    for (const o of this.crowd) {
      const { n, lane, row, seed } = o;
      if (o.held || n.state !== 'stand') continue;
      const x = front - row * ROW - Math.abs(lane) * 0.16 + Math.sin(this.t * 1.7 + seed) * 0.035;
      // two and a bit fit through the door
      const wide = 0.52 + 0.48 * THREE.MathUtils.smoothstep(x, car.x - 0.1, car.x + 1.3);
      n.pos.set(x, lane * LANE * wide + Math.sin(this.t * 1.25 + seed * 2) * 0.035);
      n.yaw = Math.PI / 2 + lane * 0.05 + Math.sin(this.t * 0.9 + seed * 3) * 0.09;
      n.room = this.roomAt(x, back);
      const { person } = n;
      person.run = 0;
      const pace = going ? (n.hasPhone ? 0.5 : 0.62) : 0.12;
      person.walkAmount += (pace - person.walkAmount) * (1 - Math.exp(-dt * 9));
      if (going) person.walkPhase += dt * (4.6 + (this.pour > 0 ? 3 : 0) + Math.sin(seed) * 0.5);
      // ---- the shove goes through them from front to back
      if (o.due >= 0) {
        o.due -= dt;
        if (o.due < 0) {
          person.flinch = row === 0 ? 1 : 0.7;
          person.armsUp = Math.min(1, 0.55 + 0.15 * (2 - row));
        }
      } else if (person.armsUp > 0) person.armsUp = Math.max(0, person.armsUp - dt * 2.4);
    }
  }
  private roomAt(x: number, back: Car | undefined): Room {
    if (x >= this.car.x || !back) return this.car.room;
    return x >= back.x + TRAIN.L && back.gate ? back.gate : back.room;
  }

  /** Whoever was still behind them comes out in front. */
  private sweep(dt: number, back: Car | undefined): void {
    const { game, car } = this;
    for (const n of game.npcs) {
      if (!n.f || n.data.wall === 1 || n.f.state === 'ko' || !n.f.awake || !n.standing) continue;
      if (n.room !== car.room && n.room !== back?.gate && n.room !== back?.room) continue;
      const by = this.front + 0.66 - n.pos.x;
      if (by <= 0) continue;
      n.pos.x += Math.min(by, dt * 5);
      n.room = this.roomAt(n.pos.x, back);
      if (n.pos.x < car.x + 0.4) n.pos.y *= Math.exp(-dt * 8);
    }
  }

  private edges(k: number): void {
    const q = Math.round(k * 40) / 40;
    if (q === this.k) return;
    this.k = q;
    if (!this.sides) {
      if (q === 0) return;
      this.sides = document.createElement('div');
      this.sides.className = 'crowd';
      this.sides.innerHTML = '<i></i><i></i>';
      for (const e of this.sides.children as unknown as HTMLElement[]) e.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(SIDE)}")`;
      document.getElementById('fx-layer')?.prepend(this.sides);
    }
    this.sides.style.setProperty('--k', String(q));
    this.sides.hidden = q === 0;
  }

  // ---------------------------------------------------------------- over

  /** The door ahead is open: that was all they wanted. */
  rest(): void {
    if (!this.on) return;
    this.on = false;
    this.quiet();
    for (const o of this.crowd) {
      const { person } = o.n;
      person.walkAmount = 0;
      person.armsUp = 0;
      if (person.own === PUSH) person.own = null;
    }
    const n = this.crowd[1]?.n;
    if (n && n.state === 'stand') this.game.say(n, '아 자리 있네', 1.6);
  }

  private quiet(): void {
    this.game.audio.drone('crush', 0, 260);
    this.sides?.remove();
    this.sides = null;
    this.k = -1;
  }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    this.on = false;
    this.quiet();
    for (const o of this.crowd) {
      if (o.held) this.letIn(o);
      if (this.game.npcs.includes(o.n)) this.game.removeNpc(o.n);
    }
    this.crowd.length = 0;
  }

  /** For tests. */
  debug(): Record<string, number | boolean> {
    return { on: this.on, front: +(this.front - this.car.x).toFixed(2), people: this.crowd.length, squeeze: +this.squeeze.toFixed(2) };
  }
}
