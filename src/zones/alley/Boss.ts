import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { team } from '../../game/cast/alley';
import { direct, sing, type Show } from '../../game/cast/singer';
import { hand, spot } from '../../game/cast/kit';
import { duel, entrance, holdOn } from '../../game/duel';
import type { GameApi, Zone } from '../../game/zone';
import { spawnVillain } from '../../game/villains';
import type { AlleyWorld } from '../../world/AlleyWorld';
import type { Box2, Room } from '../../world/Rooms';
import { Crowd, type Soul } from './Crowd';
import { Karaoke, SONGS, TUNES } from './Karaoke';
import type { Loose } from './Loose';
import { Stage } from './Stage';

/**
 * The square in front of the singing place. Somebody on the stage has not let go of the microphone for ten
 * songs; the ones who listen stand in the only way out. The machine is on nobody's side: it plays, it gives the
 * marks, and at the end it adds an hour.
 *
 *   far    heard down the lane long before anybody is seen
 *   dark   the lamps go out, one spot: 아 아
 *   play   three songs, each with its own beat (moves in cast/singer.ts)
 *   score  the machine has the word
 *   end    100점
 *   free   everybody runs for the microphone, nobody stands in the way out any more
 */
type Act = 'far' | 'dark' | 'play' | 'score' | 'end' | 'free';
const SONG_NO = ['첫 곡', '두 번째 곡', '세 번째 곡'];
const MARKS: [number, string][] = [[72, '조금 더 분발하세요'], [88, '가수가 될 뻔했네요'], [100, '가수가 다 됐네요']];
const EXIT = { x0: 148.35, x1: 149.9, z0: 50.55, z1: 54.55 };
const P = new THREE.Vector3();
const C = new THREE.Color();

export class Boss {
  readonly group = new THREE.Group();
  readonly karaoke: Karaoke;
  readonly crowd: Crowd;
  private readonly stage: Stage;
  n: Npc | null = null;
  act: Act = 'far';
  private t = 0;
  private song = 0;
  /** Which of the timed things of an act have happened. */
  private step = 0;
  /** Has been seen before in this run: no long entrance. */
  private brief = false;
  private readonly show: Show;
  private helpers: { n: Npc; song: number; in: boolean }[] = [];
  private readonly listeners: { s: Soul; box: Box2 | null; to: [number, number, number] | null; after: number }[] = [];
  private gate: Box2 | null = null;
  private readonly howls = [0, 0];
  private dance = 0;
  /** Wanted light in the whole alley while the entrance is on. */
  power = 1;

  constructor(private readonly game: GameApi, private readonly zone: Zone, private readonly world: AlleyWorld, private readonly room: Room, private readonly loose: Loose) {
    this.karaoke = new Karaoke(game);
    this.karaoke.voice = () => this.singing;
    this.karaoke.onNote = (len) => {
      if (this.n) this.n.data.sing = Math.max(this.n.data.sing ?? 0, len * 0.92);
    };
    this.karaoke.volume = () => this.loudness();
    this.karaoke.pan = () => this.side(144, 43.2);
    this.stage = new Stage({ x: 144.8, z: 43.2, y: 3.9 });
    this.crowd = new Crowd(game, world, 30, true);
    this.group.add(this.stage.group, this.crowd.group);
    this.show = {
      beat: 0.5, stage: [144.95, 147.3, 39.9, 46.6], amp: new THREE.Vector3(145.2, 0.46, 47.0),
      onClap: () => this.clap(), onScore: (_, songs) => this.scored(songs), onEnd: () => this.over(),
    };
    for (const [k, z] of [38.9, 47.5].entries()) {
      const b = room.obstacles.find((o) => o.minX < 144.85 && o.maxX > 144.85 && o.minZ < z && o.maxZ > z);
      if (b) b.onKick = () => this.howl(k, z);
    }
  }

  // ---------------------------------------------------------------- a run

  reset(brief: boolean): void {
    this.clear();
    this.brief = brief;
    this.act = 'far';
    this.t = 0;
    this.step = 0;
    this.song = 0;
    this.power = 1;
    this.howls.fill(0);
    this.stage.mode = 'idle';
    this.stage.want = 0.35;
    this.stage.light = 0.35;
    this.stage.solo = 0;
    this.audience();
  }

  private clear(): void {
    this.karaoke.stop();
    this.n = null;
    // whoever never got their turn
    for (const h of this.helpers) if (!h.in) {
      this.game.releaseNpc(h.n);
      this.game.removeNpc(h.n);
    }
    this.helpers = [];
    for (const l of this.listeners) this.unbox(l.box);
    this.unbox(this.gate);
    this.gate = null;
    this.listeners.length = 0;
    this.crowd.souls.length = 0;
  }

  private unbox(b: Box2 | null): void {
    if (!b) return;
    const i = this.room.obstacles.indexOf(b);
    if (i >= 0) this.room.obstacles.splice(i, 1);
  }

  /** The people of the fight, one job each. */
  jobs(): (() => void)[] {
    const make = (i: number, song: number, x: number, z: number) => () => {
      const n = spawnVillain(this.game, this.zone, 'tambour', this.room, x, z, { ...team(this.game, i, { look: { headband: i % 2 ? '#d8433f' : undefined } }), sight: 0 });
      this.game.holdNpc(n);
      this.helpers.push({ n, song, in: false });
    };
    return [
      () => {
        const n = spawnVillain(this.game, this.zone, 'singer', this.room, 146.6, 43.2, {
          sight: 0, yaw: Math.PI / 2,
        });
        direct(n, this.show);
        // in the middle of the second song somebody wants that microphone
        duel(this.game, n, 'singer', {
          marks: [0.5], last: '한 곡만 더',
          hold: (_, q) => ({
            you: holdOn(q, 1.04, 0.05),
            him: (p, t) => {
              const v = q();
              const w = Math.sin(t * 33) * 0.012;
              p.to('chest', 1, 0.3 - (1 - v) * 0.6, 0, 0);
              p.to('head', 1, -0.2, 0, w * 4);
              hand(p, 'R', 1, -0.05, 1.05 + w, 0.44, [-0.8, -0.8, 0]);
              hand(p, 'L', 1, 0.06, 0.97 - w, 0.44, [0.8, -0.8, 0]);
              n.data.sing = 0.2;
            },
          }),
          tug: (v) => sing(this.game, 0, 392 + v * 260, 0.12, 0.2, { vib: 0.1 }),
        });
        this.n = n;
      },
      make(1, 0, 139.6, 37.3), make(4, 0, 140.2, 53.2),
      make(2, 1, 139.0, 37.2), make(3, 1, 139.6, 53.4),
      make(0, 2, 138.8, 37.4), make(5, 2, 139.2, 53.2), make(6, 2, 128.2, 52.6),
    ];
  }

  get name(): string {
    return this.n?.label ?? '';
  }

  private audience(): void {
    const looks = ['fanA', 'fanB', 'fanC'];
    const at = (x: number, z: number): number => Math.atan2(146.4 - x, 43.2 - z);
    let i = 0;
    const put = (x: number, z: number, solid: boolean, to: [number, number, number] | null): void => {
      const s = this.crowd.add(x, z, at(x, z), looks[i % 3], null, { hop: 0.05 });
      let box: Box2 | null = null;
      if (solid) {
        box = { minX: x - 0.27, maxX: x + 0.27, minZ: z - 0.27, maxZ: z + 0.27, top: 1.6, stand: false, stuff: 'soft', onKick: () => this.poke(s) };
        this.room.obstacles.push(box);
      }
      this.listeners.push({ s, box, to, after: this.game.rng() * 0.5 });
      i += 1;
    };
    // whoever only listens
    for (const [x, z] of [[136.6, 37.1], [135.6, 37.5], [134.7, 37.0], [131.2, 37.3], [130.3, 36.9], [133.4, 53.9], [134.4, 53.5], [136.9, 53.9], [130.2, 53.6]]) put(x, z, true, null);
    // the ones in the way out: three rows
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 5; k += 1) put(148.62 + r * 0.54 + (k % 2) * 0.1, 50.86 + k * 0.82 + (r % 2) * 0.12, false, [145.0 + r * 0.8 + (k % 3) * 0.5, 41.0 + k * 1.1, 0.42]);
    this.gate = { minX: EXIT.x0, maxX: EXIT.x1, minZ: EXIT.z0, maxZ: EXIT.z1, top: 3, stand: false, stuff: 'soft', onKick: () => this.poke(this.near()) };
    this.room.obstacles.push(this.gate);
  }

  private near(): Soul {
    const { x, y } = this.game.player.pos;
    let best = this.listeners[0].s;
    let d = 1e9;
    for (const l of this.listeners) {
      const q = Math.hypot(l.s.x - x, l.s.z - y);
      if (q < d) {
        d = q;
        best = l.s;
      }
    }
    return best;
  }

  private said = 0;
  private poke(s: Soul): void {
    const { game } = this;
    s.dv = 7;
    game.audio.bump();
    if (game.time - this.said < 1.4) return;
    this.said = game.time;
    const l = ['노래 끝나면 비켜 드릴게요', '앞에 안 보여요', '저희도 갇혔어요', '예약 저예요'];
    game.sayAt(() => P.set(s.x, s.y + 1.75, s.z).clone(), l[Math.floor(game.rng() * l.length)], 1.7, 'say');
  }

  // ---------------------------------------------------------------- what is heard

  /** Sings along between the attacks, as long as there is breath. */
  private get singing(): boolean {
    const f = this.n?.f;
    if (this.act === 'far') return true;
    if (this.act !== 'play' || !f) return false;
    return f.state === 'near' || f.state === 'recover' || f.state === 'idle';
  }

  private loudness(): number {
    const { x, y } = this.game.player.pos;
    const d = Math.hypot(146 - x, 43 - y);
    if (this.act === 'far') return THREE.MathUtils.clamp(1 - (d - 16) / 40, 0, 1) * 0.42;
    return THREE.MathUtils.clamp(1.15 - d / 40, 0.35, 1);
  }

  private side(x: number, z: number): number {
    const { game } = this;
    const dx = x - game.player.pos.x;
    const dz = z - game.player.pos.y;
    return THREE.MathUtils.clamp((-Math.cos(game.camYaw) * dx + Math.sin(game.camYaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1) * 0.6;
  }

  /** The machine is loud enough that nothing else should play. */
  get music(): boolean {
    const { x, y } = this.game.player.pos;
    // from where it can first be heard, faint as it is there: two tunes at once are none
    return this.act !== 'far' || (x > 99 && y > 40);
  }

  private cheer(v = 1): void {
    this.game.audio.synth('cheer', (s) => {
      for (let i = 0; i < 7; i += 1) {
        const f = 420 + i * 130;
        s.sweep(0.9, f, f * 1.35, 5, 0.09 * v, i * 0.035, 0.2);
      }
      for (let i = 0; i < 16; i += 1) s.noise(0.02, 1500 + (i % 5) * 320, 2.5, 0.13 * v, 'bandpass', 0.15 + i * 0.062 + (i % 3) * 0.013);
    }, this.side(144, 43));
  }

  /** Marks are given out: the better, the longer. */
  private fanfare(k: number): void {
    const runs = [[523, 494, 466], [523, 659, 784], [523, 659, 784, 1047, 1319]][k];
    this.game.audio.synth('marks', (s) => {
      runs.forEach((f, i) => {
        const last = i === runs.length - 1;
        for (const q of [1, 1.26, 1.5]) s.tone(f * q, last ? 0.7 : 0.15, 'square', 0.034, k === 0 && last ? f * q * 0.94 : undefined, i * 0.13);
        s.tone(f / 2, last ? 0.7 : 0.15, 'triangle', 0.16, undefined, i * 0.13);
      });
    }, this.side(144, 43));
  }

  private roll(sec: number): void {
    this.game.audio.synth('roll', (s) => {
      for (let i = 0; i * 0.045 < sec; i += 1) s.noise(0.05, 900 + i * 14, 0.9, 0.1 + (0.12 * i * 0.045) / sec, 'bandpass', i * 0.045);
      s.noise(0.5, 5200, 0.7, 0.2, 'highpass', sec);
    }, this.side(144, 43));
  }

  /** A foot in the loudspeaker: the microphone hears itself. */
  private howl(k: number, z: number): void {
    const { game } = this;
    const at = new THREE.Vector3(144.3, 1.7, z);
    game.audio.synth('speaker', (s) => {
      s.tone(72, 0.3, 'sine', 0.5, 45);
      s.noise(0.1, 420, 1, 0.35);
    }, this.side(144, z));
    if (this.act !== 'play' || !this.n?.f || this.howls[k] > 0) return;
    this.howls[k] = 14;
    game.audio.synth('howl', (s) => {
      s.tone(1480, 1.2, 'sine', 0.13, 2350);
      s.tone(2210, 1.1, 'sawtooth', 0.02, 3500);
      s.tone(2960, 0.9, 'sine', 0.045, 4600);
    }, this.side(144, z));
    game.fx.pop('삐이익', at, 'strike', 1.5);
    game.fx.ring(at, 1.6);
    game.feel.addTrauma(0.35);
    game.fight.stun(this.n, 2.4, false);
    this.n.data.ears = 2.4;
    game.say(this.n, '마이크 누가 스피커에 갖다 댔어', 1.8, 'loud');
    for (const l of this.listeners) l.s.dv = 5;
  }

  // ---------------------------------------------------------------- the show

  private confetti(n = 60, x = 144.6): void {
    const { game } = this;
    const col = ['#ff5fb8', '#ffd34a', '#5fe0ff', '#b08aff', '#ffffff'];
    for (let i = 0; i < n; i += 1) {
      const s = i % 2 ? 1 : -1;
      game.fight.motes.icon(i % 5 === 0 ? 'star' : 'paper', x, 2.3 + game.rng() * 0.6, 43.2 + s * 4.1, {
        vx: -1.2 - game.rng() * 5.4, vy: 3 + game.rng() * 4, vz: -s * (0.6 + game.rng() * 4.2), g: 5.2, drag: 1.1, life: 2.6 + game.rng() * 1.6, size: 0.12 + game.rng() * 0.12, color: col[i % 5], spin: 4 + game.rng() * 8,
      });
    }
  }

  private clap(): void {
    const { game } = this;
    this.cheer(0.8);
    let k = 0;
    for (const h of this.helpers) {
      if (h.in || h.song > this.song) continue;
      h.in = true;
      const wait = k * 380;
      k += 1;
      game.later(wait, () => {
        if (!h.n.f) return;
        game.releaseNpc(h.n);
        h.n.f.sight = 40;
        game.fight.wake(h.n);
      });
    }
    this.dance = 3;
  }

  private play(song: number): void {
    this.song = song;
    this.karaoke.play(song);
    this.show.beat = 60 / TUNES[song].bpm;
    this.stage.words = SONGS[song];
    this.stage.title = TUNES[song].title;
  }

  private go(a: Act): void {
    this.act = a;
    this.t = 0;
    this.step = 0;
  }

  /** The player comes into the square. */
  enter(): void {
    const { game, n } = this;
    if (this.act !== 'far' || !n) return;
    this.go('dark');
    this.karaoke.stop();
    this.stage.mode = 'dark';
    this.stage.want = 0;
    this.stage.light = 0;
    this.power = 0.1;
    this.game.audio.synth('lampsOut', (s) => {
      s.tone(110, 0.5, 'sawtooth', 0.12, 38);
      s.noise(0.06, 1800, 1, 0.4);
    });
    n.yaw = Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y);
    const loc = (x: number, y: number, z: number) => (): THREE.Vector3 => spot(n, x, y, z);
    entrance(game, n, 'singer', function* (s) {
      const { cine } = game;
      // one lamp, one finger, one microphone (timeline() has the sounds)
      yield* cine.shot(1.0, { p: loc(-0.62, 1.42, 1.2), l: loc(-0.05, 1.36, 0.25), fov: 40, roll: 0.06 }, { p: loc(-0.5, 1.4, 1.1), l: loc(-0.05, 1.38, 0.25), fov: 35, roll: 0.02 });
      yield* cine.shot(1.1, { p: loc(0.35, 1.2, 1.55), l: loc(0, 1.4, 0), fov: 40, roll: -0.05 }, { p: loc(0.25, 1.26, 1.4), l: loc(0, 1.42, 0), fov: 34, roll: -0.01 });
      // everybody he has kept here
      yield* cine.shot(1.5, { p: loc(1.0, 2.6, -2.0), l: loc(0, 1.0, 2.5), fov: 58, roll: 0.03 }, { p: loc(0.6, 2.5, -1.8), l: loc(0, 1.0, 2.5), fov: 54 });
      void s;
    }, (s) => {
      this.bang();
      return [{ p: s.near(2.0, 0.8, 0.55), l: s.near(0, -0.1, 1.25), fov: 58, roll: -0.06 }, { p: s.near(2.9, 0.5, 0.6), l: s.near(0, -0.05, 1.2), fov: 52 }];
    }, () => {
      if (this.act === 'dark') this.bang();
      if (n.f) n.f.cool = 1.1;
    });
  }

  /** Lamps, music, everybody. */
  private bang(): void {
    const { game, n } = this;
    this.go('play');
    this.power = 1;
    this.world.flash = 0.5;
    this.stage.want = 1;
    this.stage.light = 1;
    this.play(0);
    this.stage.mode = 'title';
    this.stage.note = '지금 열 번째 곡';
    this.cheer();
    this.confetti(this.brief ? 26 : 60);
    game.feel.addTrauma(0.4);
    game.feel.punchFov(5);
    if (!n?.f) return;
    n.f.sight = 60;
    game.fight.wake(n);
    n.f.cool = 1.1;
  }

  /** A third of them is gone: the song is over. */
  private scored(songs: number): void {
    this.go('score');
    this.karaoke.stop();
    this.song = songs;
    this.stage.mode = 'roll';
    this.stage.want = 0.35;
    this.roll(1.05);
  }

  private over(): void {
    this.go('end');
    this.karaoke.stop();
    this.stage.mode = 'roll';
    this.stage.want = 0.5;
    this.roll(1.0);
    this.game.slowmo(0.7);
    this.game.boss('', null);
    // without somebody to clap for nobody claps
    for (const h of this.helpers) {
      if (!h.in || !h.n.f || h.n.f.state === 'ko') continue;
      h.n.f.awake = false;
      h.n.f.sight = 0;
      this.game.fight.set(h.n, 'idle');
      h.n.person.worry = 1;
    }
  }

  private timeline(dt: number): void {
    const { game, n, stage } = this;
    this.t += dt;
    const { t } = this;
    const at = (k: number, sec: number): boolean => {
      if (this.step !== k || t < sec) return false;
      this.step += 1;
      return true;
    };
    if (this.act === 'dark') {
      if (!n) return;
      stage.solo += (0.45 - stage.solo) * (1 - Math.exp(-dt * 9));
      stage.on.set(n.pos.x, 0.42, n.pos.y);
      if (this.brief) return;
      const thump = (): void => {
        game.audio.synth('micTap', (s) => {
          s.tone(95, 0.1, 'sine', 0.55, 60);
          s.noise(0.05, 700, 1, 0.3);
        }, this.side(146, 43));
        game.fx.pop('툭', game.headPos(n).add(P.set(0, 0.45, 0)), 'small', 1);
      };
      if (at(0, 0.45)) thump();
      if (at(1, 0.68)) thump();
      if (at(2, 1.05)) {
        game.say(n, '아 아', 0.8, 'loud');
        sing(game, this.side(146, 43), 262, 0.2, 0.26, { vib: 0 });
        sing(game, this.side(146, 43), 294, 0.42, 0.26, { delay: 0.3, vib: 0.02 });
        n.data.sing = 0.7;
      }
      if (at(3, 1.85)) game.say(n, '저기 혼자 집에 가시는 분께 바칩니다', 2, 'loud');
      if (t > 1.6 && t < 3.2) n.data.sing = 0.15 + 0.1 * Math.sin(t * 21);
      return;
    }
    stage.solo *= Math.exp(-dt * 5);
    if (this.act === 'play') {
      if (at(0, 2.6)) stage.mode = 'sing';
      if (n?.f && this.step > 0) stage.mode = n.data.tired > 0 ? 'gap' : 'sing';
      stage.want = n && n.data.tired > 0 ? 0.55 : 1;
      if (this.step === 1 && t > 9 && this.howls[0] <= 0 && this.howls[1] <= 0) {
        const { x, y } = game.player.pos;
        if (x > 140.5 && Math.min(Math.hypot(x - 144.4, y - 38.9), Math.hypot(x - 144.4, y - 47.5)) < 3.4) {
          this.step = 2;
          game.hint('howl', '스피커를 {hit}', { dur: 3 });
        }
      }
      return;
    }
    if (this.act === 'score') {
      const [mark, word] = MARKS[this.song - 1];
      if (at(0, 1.05)) {
        stage.mode = 'score';
        stage.score = mark;
        stage.note = word;
        stage.want = 0.9;
        this.fanfare(this.song - 1);
        for (const l of this.listeners) l.s.dv = -3 - game.rng() * 3;
        if (n) game.say(n, this.song === 1 ? '기계가 이상하네' : '거의 다 왔다', 1.5, 'loud');
      }
      if (at(1, 2.35)) {
        stage.mode = 'title';
        stage.title = TUNES[this.song].title;
        stage.note = '다음 곡';
      }
      if (at(2, 3.05)) {
        this.play(this.song);
        this.go('play');
        stage.mode = 'title';
        stage.want = 1;
        this.world.flash = 0.25;
        this.confetti(20);
        game.banner(SONG_NO[this.song], TUNES[this.song].title);
      }
      return;
    }
    if (this.act === 'end') {
      if (at(0, 0.95)) {
        stage.mode = 'score';
        [stage.score, stage.note] = MARKS[2];
        stage.want = 1;
        this.fanfare(2);
        this.cheer(1.2);
        this.confetti(80);
        game.fx.pop('100점', P.set(143.6, 2.4, 43.2).clone(), 'strike', 1.8);
      }
      if (at(1, 2.5)) {
        stage.mode = 'extra';
        game.audio.coin(3);
        game.sayAt(() => new THREE.Vector3(144.6, 3.3, 39.9), '서비스 60분 넣어 드렸습니다', 2.4, 'driver');
      }
      if (at(2, 3.2)) {
        this.go('free');
        this.unbox(this.gate);
        this.gate = null;
        this.world.exitOpen = true;
        this.cheer();
        const lead = this.listeners.find((l) => l.to);
        if (lead) game.sayAt(() => new THREE.Vector3(lead.s.x, lead.s.y + 1.8, lead.s.z), '다음 저요 저요', 1.8, 'loud');
        if (n) game.say(n, '한 곡만 더', 2, 'say');
      }
      return;
    }
    if (this.act === 'free') {
      if (at(0, 1.3)) this.karaoke.play(0);
      if (t > 1.3) stage.mode = 'sing';
      // everybody wants the microphone
      for (const l of this.listeners) {
        if (!l.to || t < l.after) continue;
        const dx = l.to[0] - l.s.x;
        const dz = l.to[1] - l.s.z;
        const d = Math.hypot(dx, dz);
        l.s.hop = d > 0.15 ? 0.16 : 0.1;
        if (d < 0.1) {
          l.s.yaw += (-Math.PI / 2 - l.s.yaw) * (1 - Math.exp(-dt * 5));
          continue;
        }
        const v = Math.min(d, 3.6 * dt);
        l.s.x += (dx / d) * v;
        l.s.z += (dz / d) * v;
        l.s.yaw = Math.atan2(dx, dz);
        l.s.y += ((l.s.x > 144.2 && l.s.z < 48 ? 0.42 : 0) - l.s.y) * (1 - Math.exp(-dt * 12));
        this.crowd.light(l.s);
      }
    }
  }

  /** `near` = the player is close enough for any of it to matter. */
  update(dt: number, near: boolean): void {
    if (!near) return;
    for (const k of [0, 1]) this.howls[k] = Math.max(0, this.howls[k] - dt);
    if (this.act === 'far') {
      // what one hears from round the corner
      if (this.karaoke.on < 0) {
        this.karaoke.play(1);
        this.stage.words = SONGS[1];
        this.stage.title = TUNES[1].title;
        this.stage.mode = 'sing';
      }
    } else this.timeline(dt);
    this.karaoke.update(dt);
    this.crowd.beat = this.karaoke.beat;
    this.dance = Math.max(0, this.dance - dt);
    const f = this.n?.f;
    if (f && (this.act === 'play' || this.act === 'score')) this.game.boss(this.name, f.state === 'ko' ? null : Math.max(0, f.hp / f.max));
    if (this.act !== 'free') for (const l of this.listeners) l.s.hop = this.act === 'play' ? 0.07 + (this.dance > 0 ? 0.12 : 0) : this.act === 'end' ? 0.16 : 0.015;
    this.crowd.update(dt);
  }

  /** Every frame, also while nothing goes on. */
  draw(dt: number, see: boolean): void {
    this.group.visible = see;
    this.stage.update(dt, this.karaoke.beat, see, this.game.camera.position);
    if (see) this.crowd.draw();
  }

  /** What the lamps of the stage add to somebody who stands on it. */
  lamp(x: number, z: number, out: THREE.Color): void {
    if (x < 138 || this.act === 'far' || z > 50) return;
    const k = x > 144.2 ? 1 : (x - 138) / 12;
    const { beat } = this.karaoke;
    const pulse = 0.55 + 0.45 * Math.max(0, 1 - (beat % 1) * 2.2);
    C.set(['#ff5fb8', '#ffd34a', '#5fe0ff', '#b08aff'][Math.floor(beat) % 4]);
    out.r += C.r * 0.3 * k * pulse * this.stage.light + this.stage.solo * 0.4 * k;
    out.g += C.g * 0.3 * k * pulse * this.stage.light + this.stage.solo * 0.38 * k;
    out.b += C.b * 0.3 * k * pulse * this.stage.light + this.stage.solo * 0.3 * k;
  }

  /** What there is to kick at, before anybody comes. */
  furnish(): void {
    const { loose, room } = this;
    for (const [x, z] of [[131.0, 38.6], [132.4, 52.4], [138.3, 38.2], [138.6, 52.6]]) loose.add('keg', room, x, z);
    for (const [x, z, y, c] of [[129.1, 37.2, 0, '#3f7fd8'], [129.1, 37.2, 0.33, '#e2433a'], [131.6, 53.9, 0, '#ffc62e'], [131.6, 53.9, 0.33, '#46a067']] as const) loose.add('crate', room, x, z, y, c, y);
    for (const [x, z] of [[134.2, 39.2], [135.0, 38.7], [135.4, 52.0], [134.6, 52.5]]) loose.add('stool', room, x, z);
  }

  get free(): boolean {
    return this.act === 'free';
  }
}
