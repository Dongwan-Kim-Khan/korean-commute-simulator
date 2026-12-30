import { sing } from '../../game/cast/singer';
import type { GameApi } from '../../game/zone';

/**
 * The machine: three songs of its own, made of beeps, a drum box and a bass, and whoever holds the microphone
 * singing a little beside them. Notes are handed to the sound card a moment ahead, so a slow frame is not heard.
 */
export interface Song {
  title: string;
  bpm: number;
  /** Per bar: the root of the bass and the chord over it (midi). */
  chords: [number, number[]][];
  /** 16 steps each: x = on. */
  kick: string;
  snare: string;
  hat: string;
  /** Bass: 1 = root, 5 = fifth, 8 = octave. */
  bass: string;
  /** Steps on which the chord is struck. */
  comp: string;
  /** Tune: [step from the start, midi, steps long]. */
  lead: [number, number, number][];
  words: string[];
}

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n: string): number => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n)!;
  return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
};
/** 'E5:4 D5:2 -:2' = note : sixteenths. */
function tune(s: string): [number, number, number][] {
  const out: [number, number, number][] = [];
  let at = 0;
  for (const w of s.split(/\s+/)) {
    const [n, l] = w.split(':');
    if (n !== '-') out.push([at, midi(n), Number(l)]);
    at += Number(l);
  }
  return out;
}
const minor = (r: number): number[] => [r, r + 3, r + 7];
const major = (r: number): number[] => [r, r + 4, r + 7];

export const SONGS: string[][] = [
  ['한 곡만 더 부르고 갈게', '방금도 한 곡만이었지', '마이크가 손에 붙었네', '아무도 안 시켰는데'],
  ['막차는 방금 떠났네', '택시는 할증이 붙었네', '집에 가면 뭐 하나', '내일 연차도 아니면서'],
  ['가지 마 가지 마 집에 가지 마', '신발 신지 마 가방 들지 마', '시계 보지 마 하품하지 마', '서비스 시간 남았잖아'],
];

export const TUNES: Omit<Song, 'words'>[] = [
  {
    // two in a bar, one can walk to it
    title: '한 곡만 더', bpm: 122,
    chords: [[45, minor(57)], [45, minor(57)], [50, minor(50)], [45, minor(57)], [41, major(53)], [43, major(55)], [40, major(52)], [45, minor(57)]],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1.......5.......', comp: '....x.......x...',
    lead: tune('A4:4 C5:4 E5:6 D5:2 C5:4 A4:4 E5:8 F5:4 E5:4 D5:6 C5:2 E5:12 -:4 F5:4 F5:4 E5:4 D5:4 G5:6 F5:2 D5:4 B4:4 E5:6 D5:2 C5:4 B4:4 A4:12 -:4'),
  },
  {
    title: '막차는 떠났네', bpm: 134,
    chords: [[38, minor(62)], [34, major(58)], [36, major(60)], [33, minor(57)], [38, minor(62)], [34, major(58)], [36, major(60)], [38, minor(62)]],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '1.818.181.818.18', comp: '..x..x....x..x..',
    lead: tune('D5:3 F5:3 A5:2 G5:4 F5:4 D5:3 F5:3 G5:2 F5:4 D5:4 E5:3 G5:3 C6:2 B5:4 G5:4 A5:12 -:4 D5:3 F5:3 A5:2 G5:4 F5:4 Bb5:3 A5:3 G5:2 F5:4 D5:4 E5:3 G5:3 E5:2 C5:4 E5:4 D5:12 -:4'),
  },
  {
    title: '집에 가지 마', bpm: 156,
    chords: [[40, minor(64)], [40, minor(64)], [36, major(60)], [38, major(62)], [40, minor(64)], [43, major(67)], [38, major(62)], [40, minor(64)]],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', bass: '1.1.1.1.1.1.5.8.', comp: 'x..x..x...x...x.',
    lead: tune('E5:2 E5:2 G5:4 E5:2 E5:2 G5:4 B5:4 A5:2 G5:2 E5:8 E5:2 E5:2 G5:4 A5:4 G5:4 F#5:6 E5:2 D5:8 E5:2 E5:2 G5:4 E5:2 E5:2 G5:4 D6:4 B5:4 A5:4 G5:4 A5:4 A5:2 G5:2 F#5:4 D5:4 E5:12 -:4'),
  },
];
const hz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export class Karaoke {
  /** Which song is on (-1 = none), beats since it began. */
  on = -1;
  beat = 0;
  /** Loudness 0..1 and where from, asked again for every note. */
  volume: () => number = () => 1;
  pan: () => number = () => 0;
  /** Whether somebody sings along; told about every note they sing (seconds). */
  voice: (() => boolean) | null = null;
  onNote: ((len: number) => void) | null = null;
  private clock = 0;
  private next = 0;
  private last = 0;
  private speed = 1;

  constructor(private readonly game: GameApi) {}

  play(i: number): void {
    this.on = i;
    this.clock = 0;
    this.next = 0;
    this.beat = 0;
    this.last = performance.now() / 1000;
  }

  stop(): void {
    this.on = -1;
  }

  get tune(): Omit<Song, 'words'> | null {
    return this.on < 0 ? null : TUNES[this.on];
  }
  get secondsPerBeat(): number {
    return this.on < 0 ? 0.5 : 60 / TUNES[this.on].bpm;
  }

  update(dt: number): void {
    const t = this.tune;
    if (!t) return;
    // the machine does not stop for a frozen frame, but runs along when the whole game runs faster
    const now = performance.now() / 1000;
    const real = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    if (real > 0.001 && dt / real > 0.7) this.speed += (Math.min(8, dt / real) - this.speed) * 0.15;
    this.clock += real * this.speed;
    const step = 60 / t.bpm / 4;
    this.beat = this.clock / (step * 4);
    while (this.next * step < this.clock + 0.13 * this.speed) {
      this.step(t, this.next, Math.max(0, (this.next * step - this.clock) / this.speed), step / this.speed);
      this.next += 1;
    }
  }

  private step(t: Omit<Song, 'words'>, i: number, at: number, len: number): void {
    const v = this.volume();
    if (v < 0.02) return;
    const s16 = i % 16;
    const bar = Math.floor(i / 16) % t.chords.length;
    const [root, chord] = t.chords[bar];
    const all = i % (16 * t.chords.length);
    const pan = this.pan();
    const note = t.lead.find((n) => n[0] === all);
    const b = t.bass[s16];
    this.game.audio.synth('kara', (s) => {
      if (t.kick[s16] === 'x') s.tone(128, 0.15, 'sine', 0.36 * v, 44, at);
      if (t.snare[s16] === 'x') {
        s.noise(0.11, 1900, 0.8, 0.2 * v, 'bandpass', at);
        s.tone(200, 0.06, 'triangle', 0.1 * v, 140, at);
      }
      if (t.hat[s16] === 'x') s.noise(0.03, 7800, 1, 0.055 * v, 'highpass', at);
      if (b !== '.') s.tone(hz(root + (b === '5' ? 7 : b === '8' ? 12 : 0)), len * 1.8, 'triangle', 0.2 * v, undefined, at);
      if (t.comp[s16] === 'x') for (const c of chord) s.tone(hz(c), len * 1.5, 'square', 0.018 * v, undefined, at);
      if (note) {
        s.tone(hz(note[1]), note[2] * len * 0.9, 'square', 0.03 * v, undefined, at);
        s.tone(hz(note[1] + 12), note[2] * len * 0.5, 'sine', 0.018 * v, undefined, at);
      }
    }, pan);
    if (note && this.voice?.()) {
      const d = note[2] * len;
      // never quite the note, never quite in time
      const off = 1 + (this.game.rng() - 0.58) * 0.055;
      sing(this.game, pan, hz(note[1] - 12) * off, d * 0.96, 0.15 * v, { delay: at + this.game.rng() * 0.05, vib: d > 0.5 ? 0.045 : 0.012, mouth: [[760, 1180, 2700], [480, 900, 2500], [560, 1700, 2600]][i % 3] as [number, number, number] });
      this.onNote?.(d);
    }
  }
}
