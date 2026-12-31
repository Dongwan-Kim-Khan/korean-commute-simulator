import { TESTING } from '../core/testing';
import { LOOPS, SFX_VARIANTS, type LoopName, type SfxName } from './audioManifest';
import { BGM_LOOPS } from './bgmLoops';
import { keyUi } from '../ui/keys';

/** Track names found in public/audio/bgm at build time (vite define). */
declare const __BGM_TRACKS__: string[] | undefined;

/** What a made-up sound is made of (see Audio.synth): seconds, Hz, gain about 0.05..0.5. */
export interface Synth {
  readonly ctx: AudioContext;
  readonly out: AudioNode;
  /** Pitch factor around 1, so that repeats never sound stamped. */
  pitch(spread?: number): number;
  tone(freq: number, dur: number, type: OscillatorType, gain: number, endFreq?: number, delay?: number): void;
  noise(dur: number, freq: number, q: number, gain: number, type?: BiquadFilterType, delay?: number, endFreq?: number): void;
  sweep(dur: number, f0: number, f1: number, q: number, gain: number, delay?: number, peakAt?: number): void;
  /** Something hard struck once: a click, and a few tones that do not fit together, the high ones gone first. `ring` 0.04 is wood, 0.3 metal, 0.8 a bell. */
  knock(bands: readonly number[], gain: number, ring?: number, delay?: number): void;
  /** One syllable without a word in it: pitch from f0 to f1, the mouth from one vowel to the next. */
  talk(f0: number, f1: number, dur: number, gain: number, from: Vowel, to?: Vowel, delay?: number): void;
  /** A second of white noise, to be looped by whoever builds something of their own. */
  readonly hiss: AudioBuffer;
}
export type Vowel = keyof typeof MOUTH;
/** Where the three loudest bands of a voice lie. */
const MOUTH = { a: [780, 1220, 2600], eo: [600, 1000, 2550], o: [440, 800, 2500], u: [330, 900, 2300], i: [290, 2150, 2900], e: [500, 1800, 2550] } as const;
/** Where the listener is: picks the ambience bed (crossfaded). */
export type AudioScene = 'street' | 'bus' | 'entry' | 'concourse' | 'platform' | 'car' | 'office';
export type MusicTrack = 'street' | 'bus' | 'subway' | 'boss';
export type Surface = 'snow' | 'hard';

interface SampleOpts {
  /** Playback-rate multiplier (pitch). */
  rate?: number;
  /** Random pitch spread around `rate` (default 0.12 = ±6 %). */
  spread?: number;
  delay?: number;
  /** -1..1 */
  pan?: number;
  /** Calls closer together than this are swallowed (default 0.03 s). */
  minGap?: number;
  /** Nothing above this many Hz: the same thing without its hiss. */
  dull?: number;
}

interface MusicSlot {
  buf: AudioBuffer;
  gain: GainNode;
  src: AudioBufferSourceNode | null;
  /** When it last stopped being wanted (ctx time); the buffer is dropped after the fade. */
  offAt: number;
}

/** Bed levels per scene. Vehicle loops (bus engine, train) are driven by speed on top. */
const SCENE_MIX: Record<AudioScene, Partial<Record<LoopName, number>>> = {
  street: { street: 0.42, wind: 0.16 },
  bus: { street: 0.08 },
  entry: { street: 0.2, wind: 0.1, escalator: 0.36, station: 0.22 },
  concourse: { station: 0.34, crowd: 0.34, escalator: 0.12 },
  platform: { station: 0.38, crowd: 0.26 },
  car: { crowd: 0.16, station: 0.08 },
  // the air conditioning of nine empty floors
  office: { escalator: 0.3, street: 0.08 },
};

const STRIDE = 0.75; // m per footstep (matches the walk cycle)

/**
 * Web Audio: recorded ambience loops + recorded one-shots (public/audio, all CC0, see
 * CREDITS.json) with the original synthesized SFX layered on top / used as fallback while
 * buffers load or when a file is missing. Music is a separate, quiet channel (setMusic).
 */
export class Audio {
  private ctx: AudioContext | null = null;
  /** Paused by the player: no gesture brings the sound back before the game does. */
  private onHold = false;
  private master: GainNode | null = null;
  /** Master low-pass: wide open normally, slams shut for a moment after a gunshot. */
  private muffle: BiquadFilterNode | null = null;
  /** Post-filter bus (ear ringing must not be muffled). */
  private out: AudioNode | null = null;
  /** The very last gain, how far it stands open, and whether the player has shut it. */
  private last: GainNode | null = null;
  private wide = 0.93;
  private shut = false;
  private noiseBuf: AudioBuffer | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  /** Synth engine bed level: 1 until the recorded engine loops are in. */
  private engineMix: GainNode | null = null;
  private rand = 0.5;

  // ---- samples / ambience / music
  private sfxBus: GainNode | null = null;
  private ambBus: GainNode | null = null;
  /** The recorded backgrounds, without their rumble. */
  private loopBus: AudioNode | null = null;
  private musicBus: GainNode | null = null;
  /** The music from behind a wall, while there is not much life left. */
  private tight: BiquadFilterNode | null = null;
  private tightNow = 0;
  /** How fast it plays (1). */
  private pace = 1;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loops = new Map<LoopName, { src: AudioBufferSourceNode; gain: GainNode; level: number }>();
  private readonly rr: Record<string, number> = {};
  private readonly lastPlay: Record<string, number> = {};
  private scene: AudioScene | null = null;
  private engineSpeed = 0;
  private busNear = 0;
  private trainSpeed = 0;
  private trainInside = false;
  private trotLevel = 0;
  private ended = false;
  private lastMix = -1;
  private nextCar = 0;
  private stepAcc = 0;
  private blinkAcc = 0;
  private blinkSide = 0;
  private readonly music = new Map<MusicTrack, MusicSlot | 'loading' | 'missing'>();
  private musicWant: MusicTrack | null = null;
  /** Failed music loads already retried (a flaky connection must not silence a track for the session). */
  private readonly musicRetries = new Map<MusicTrack, number>();
  private removeLifecycle: (() => void) | null = null;
  /** Music level under the ambience (linear gain before ducking). */
  musicVolume = 0.4;
  /** Debug: the last sounds triggered (samples as `s:<file>`, calls by method name). */
  readonly log: { t: number; e: string }[] = [];

  unlock(): void {
    if (this.ctx) {
      this.resume();
      return;
    }
    try {
      this.open();
    } catch {
      // no audio device or a locked-down webview: the game just stays silent
      this.discard();
    }
  }

  /** Drop a half-built graph. */
  private discard(): void {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private resume(): void {
    // iOS reports 'interrupted' after a call or an app switch, so test against 'running'
    if (this.ctx && !this.onHold && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  /** Sound off, sound on: the player's own choice. */
  silence(on: boolean): void {
    this.shut = on;
    if (this.last) this.last.gain.value = on ? 0 : this.wide;
  }

  /** The run is paused / goes on. */
  hold(on: boolean): void {
    this.onHold = on;
    if (!on) this.resume();
    else if (this.ctx) void this.ctx.suspend().catch(() => {});
  }

  /** Silence a hidden page; bring the sound back when it is shown again or on the next touch / key (iOS needs one). */
  private installLifecycle(): void {
    const onVisibility = () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend().catch(() => {});
      else this.resume();
    };
    const onGesture = () => {
      if (!document.hidden) this.resume();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const gestures = ['pointerdown', 'touchend', 'keydown'];
    for (const type of gestures) window.addEventListener(type, onGesture, { capture: true, passive: true });
    this.removeLifecycle = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      for (const type of gestures) window.removeEventListener(type, onGesture, { capture: true });
    };
  }

  private open(): void {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    // headphones pulled out, the machine out of breath: the browser stops the sound and says so once
    this.ctx.addEventListener('error', () => window.setTimeout(() => !document.hidden && this.resume(), 700));
    this.master = this.ctx.createGain();
    // the speaker of a phone plays next to nothing below 200 Hz, yet the compressor hears all of it and holds the rest down
    const small = keyUi.touch;
    this.master.gain.value = small ? 1.2 : 1.05;
    const floor = this.ctx.createBiquadFilter();
    floor.type = 'highpass';
    floor.frequency.value = small ? 150 : 38;
    floor.Q.value = 0.7;
    this.muffle = this.ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.muffle.Q.value = 0.5;
    // Glue compressor, then a fast limiter so stacked hits never clip
    const comp = this.ctx.createDynamicsCompressor();
    // (it makes up for what it takes by itself: the harder it presses, the louder all that is quiet)
    comp.threshold.value = -12;
    comp.knee.value = 10;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.2;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -2.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;
    // the limiter lets the first millisecond of a hit through: that much room
    const top = this.ctx.createGain();
    this.last = top;
    this.wide = small ? 0.88 : 0.93;
    top.gain.value = this.shut ? 0 : this.wide;
    this.master.connect(floor).connect(this.muffle).connect(comp).connect(limiter).connect(top).connect(this.ctx.destination);
    this.out = limiter;
    // the recordings are mostly bass (a wall slam is 98 % under 110 Hz, a road 63 %): on headphones that is one long rumble,
    // and the compressor holds everything else down for it
    const from = (hz: number): BiquadFilterNode => {
      const f = this.ctx!.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = hz;
      f.Q.value = 0.7;
      return f;
    };
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(from(70)).connect(this.master);
    this.ambBus = this.ctx.createGain();
    this.ambBus.connect(this.master);
    const loops = from(130);
    loops.connect(this.ambBus);
    this.loopBus = loops;
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicVolume;
    const bass = this.ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 130;
    bass.gain.value = -5;
    this.tight = this.ctx.createBiquadFilter();
    this.tight.type = 'lowpass';
    this.tight.frequency.value = 20000;
    this.tight.Q.value = 0.4;
    this.musicBus.connect(bass).connect(this.tight).connect(this.master);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < len; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    // Synth engine/road rumble bed (fallback until the recorded loops are decoded)
    this.engineMix = this.ctx.createGain();
    this.engineMix.connect(this.ambBus);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    noise.loop = true;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 180;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.05;
    noise.connect(this.engineFilter).connect(this.engineGain).connect(this.engineMix);
    noise.start();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 42;
    const og = this.ctx.createGain();
    og.gain.value = 0.018;
    const of = this.ctx.createBiquadFilter();
    of.type = 'lowpass';
    of.frequency.value = 220;
    this.engineOsc.connect(of).connect(og).connect(this.engineMix);
    this.engineOsc.start();
    if (TESTING) window.__TOEGEUN_AUDIO__ = { log: this.log, state: () => this.debugState() };
    this.installLifecycle();
    void this.loadAll();
    if (this.musicWant) this.syncMusic();
  }

  get ready(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  /** The bus: how present its engine is (1 = riding in it, less from outside, 0 = none about), and how fast it goes (m/s). */
  setBus(near: number, speed: number): void {
    this.busNear = Math.min(1, Math.max(0, near));
    this.engineSpeed = speed;
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter) return;
    if (!this.loops.has('bus_idle')) {
      const t = this.ctx.currentTime;
      this.engineOsc.frequency.setTargetAtTime(38 + speed * 4.5, t, 0.3);
      this.engineGain.gain.setTargetAtTime((0.035 + speed * 0.006) * this.busNear, t, 0.3);
      this.engineFilter.frequency.setTargetAtTime(150 + speed * 30, t, 0.3);
    }
    this.mix();
  }

  private vary(): number {
    this.rand = (this.rand * 9301 + 49297) % 233280;
    return this.rand / 233280;
  }

  /** Pitch multiplier around 1 (±spread/2) so repeats never sound stamped. */
  private pitch(spread = 0.16): number {
    return 1 + (this.vary() - 0.5) * spread;
  }

  private noise(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', delay = 0, endFreq?: number, dest?: AudioNode | null): void {
    // too far away to be heard: a fade to nothing at all is an error to the browser
    if (!this.ctx || !this.master || !this.noiseBuf || !(gain > 0.0004)) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + this.vary() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest ?? this.master);
    src.start(t, this.vary() * 0.5);
    src.stop(t + dur + 0.05);
  }

  /** Noise swept through a band with a soft attack: whooshes and swishes. */
  private sweep(dur: number, f0: number, f1: number, q: number, gain: number, delay = 0, peakAt = 0.35, dest?: AudioNode | null): void {
    if (!this.ctx || !this.master || !this.noiseBuf || !(gain > 0.0004)) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.85 + this.vary() * 0.3;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * peakAt);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest ?? this.master);
    src.start(t, this.vary() * 0.5);
    src.stop(t + dur + 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, endFreq?: number, delay = 0, dest?: AudioNode | null): void {
    if (!this.ctx || !this.master || !(gain > 0.0004)) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Cartoon "boing": pitch jumps up then sags, with a wobble. */
  private boing(base: number, dur: number, gain: number, delay = 0): void {
    if (!this.ctx || !this.master || !(gain > 0.0004)) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 2.1, t + dur * 0.18);
    o.frequency.exponentialRampToValueAtTime(base * 0.8, t + dur);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 26;
    const lg = this.ctx.createGain();
    lg.gain.value = base * 0.12;
    lfo.connect(lg).connect(o.frequency);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  /** Something hard struck once (see Synth.knock). */
  private knock(bands: readonly number[], gain: number, ring = 0.05, delay = 0, dest?: AudioNode | null): void {
    if (!this.ctx || !this.master || !(gain > 0.0004)) return;
    const p = this.pitch(0.1);
    this.noise(0.012, Math.min(9000, bands[0] * 2.4), 0.8, gain * 1.1, 'bandpass', delay, undefined, dest);
    const t = this.ctx.currentTime + delay;
    bands.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      o.frequency.value = f * p;
      const g = this.ctx!.createGain();
      const long = ring / (1 + i * 0.75);
      g.gain.setValueAtTime(gain / (1 + i * 0.7), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(dest ?? this.master!);
      o.start(t);
      o.stop(t + long + 0.02);
    });
  }

  /** One syllable (see Synth.talk): a throat, some breath, and three bands for the mouth. */
  private talk(f0: number, f1: number, dur: number, gain: number, from: Vowel, to: Vowel = from, delay = 0, dest?: AudioNode | null): void {
    if (!this.ctx || !this.master || !this.noiseBuf || !(gain > 0.0004)) return;
    const { ctx } = this;
    const t = ctx.currentTime + delay;
    const throat = ctx.createOscillator();
    throat.type = 'sawtooth';
    throat.frequency.setValueAtTime(f0 * this.pitch(0.05), t);
    throat.frequency.exponentialRampToValueAtTime(f1 * this.pitch(0.05), t + dur);
    const shake = ctx.createOscillator();
    shake.frequency.value = 5 + this.vary() * 1.5;
    const deep = ctx.createGain();
    deep.gain.value = f0 * 0.014;
    shake.connect(deep).connect(throat.frequency);
    const breath = ctx.createBufferSource();
    breath.buffer = this.noiseBuf;
    breath.loop = true;
    const some = ctx.createGain();
    some.gain.value = 0.16;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.04, dur * 0.3));
    g.gain.setValueAtTime(gain, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (let i = 0; i < 3; i += 1) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.Q.value = [5, 7, 9][i];
      b.frequency.setValueAtTime(MOUTH[from][i], t);
      if (to !== from) b.frequency.exponentialRampToValueAtTime(MOUTH[to][i], t + Math.min(0.12, dur * 0.6));
      const v = ctx.createGain();
      v.gain.value = [2.6, 1.7, 0.6][i];
      throat.connect(b);
      breath.connect(some).connect(b);
      b.connect(v).connect(g);
    }
    g.connect(dest ?? this.master);
    for (const s of [throat, shake, breath]) {
      s.start(t);
      s.stop(t + dur + 0.03);
    }
  }

  /**
   * Sounds made up elsewhere (villains, zones) out of the same tools as everything here.
   * pan -1 = left .. 1 = right.
   */
  synth(name: string, make: (s: Synth) => void, pan = 0): void {
    if (!this.ctx || !this.master || !this.noiseBuf || this.ended) return;
    this.ev(name);
    const dest = pan !== 0 ? this.panned(pan) : null;
    make({
      ctx: this.ctx,
      out: dest ?? this.master,
      pitch: (spread) => this.pitch(spread),
      tone: (freq, dur, type, gain, endFreq, delay) => this.tone(freq, dur, type, gain, endFreq, delay, dest),
      noise: (dur, freq, q, gain, type, delay, endFreq) => this.noise(dur, freq, q, gain, type, delay, endFreq, dest),
      sweep: (dur, f0, f1, q, gain, delay, peakAt) => this.sweep(dur, f0, f1, q, gain, delay, peakAt, dest),
      knock: (bands, gain, ring, delay) => this.knock(bands, gain, ring, delay, dest),
      talk: (f0, f1, dur, gain, from, to, delay) => this.talk(f0, f1, dur, gain, from, to, delay, dest),
      hiss: this.noiseBuf,
    });
  }

  /** An endless noise of a zone's own (rain, a fan, wheels). Call it with gain 0 to stop; the end of the run stops it too. */
  drone(name: string, gain: number, freq: number, o: { type?: BiquadFilterType; rate?: number; q?: number } = {}): void {
    const k = this.ended ? 0 : gain;
    if (k === 0 && !this.beds.has(name)) return;
    const b = this.bed(name, o.type ?? 'bandpass', o.rate ?? 1, o.q ?? 0.7);
    if (!this.ctx || !b) return;
    b.gain.gain.setTargetAtTime(k, this.ctx.currentTime, 0.12);
    b.filter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.12);
  }

  // ------------------------------------------------------------ hits

  hit(power = 1): void {
    this.ev('hit');
    const real = this.sample('thud', 0.55 * power);
    const k = real ? 0.7 : 1;
    this.tone(140 * (0.9 + this.vary() * 0.2), 0.16, 'sine', 0.36 * power * k, 50);
    this.noise(0.12, 900, 0.8, 0.35 * power * k);
  }

  /** Short leg swish during the kick wind-up. */
  swish(): void {
    this.ev('swish');
    if (this.sample('whoosh', 0.35, { rate: 1.25 })) return;
    this.sweep(0.11, 600 * this.pitch(), 2600, 1.4, 0.16, 0, 0.6);
  }

  /** Layered kick impact: sub thump + body + slap + click, each pitch-varied. */
  /** How many blows there were just now. The first is as loud as ever; in a brawl each of them is softer, or it is one long noise. */
  private heat = 0;
  private heatAt = 0;
  private among(): number {
    const now = this.ctx?.currentTime ?? 0;
    this.heat = this.heat * Math.exp((this.heatAt - now) / 0.9) + 1;
    this.heatAt = now;
    return 1 / (1 + Math.max(0, this.heat - 1.4) * 0.2);
  }

  kickHit(power = 1): void {
    this.ev('kickHit');
    power *= this.among();
    this.sample('thud', 0.6 * power, { rate: 0.95 }); // real body thud under the cartoon hit
    const p = this.pitch(0.18);
    this.tone(150 * p, 0.17, 'sine', 0.42 * power, 48); // sub thump
    this.tone(310 * p, 0.07, 'triangle', 0.22 * power, 120); // body knock
    this.noise(0.1, 1100 * p, 0.9, 0.42 * power); // slap
    this.noise(0.03, 4200, 1.2, 0.28 * power, 'highpass'); // contact click
    this.boing(210 * p, 0.22, 0.09 * power, 0.03); // cartoon tail
  }

  /** Knuckles: shorter and higher than a shoe. */
  punch(): void {
    this.ev('punch');
    const power = this.among();
    const p = this.pitch(0.22);
    this.sample('thud', 0.42 * power, { rate: 1.35 });
    this.tone(230 * p, 0.09, 'sine', 0.34 * power, 90);
    this.noise(0.07, 1700 * p, 0.9, 0.42 * power);
    this.noise(0.02, 4800, 1.2, 0.22 * power, 'highpass');
  }

  /** A full bag against somebody: leather, papers, a buckle. */
  bagHit(power = 1): void {
    this.ev('bagHit');
    power *= this.among();
    this.sample('thud', 0.8 * power, { rate: 0.72 });
    this.tone(118, 0.24, 'sine', 0.42 * power, 44);
    this.noise(0.16, 640, 0.8, 0.5 * power);
    this.noise(0.22, 2600, 0.7, 0.16 * power);
    this.tone(1900, 0.05, 'triangle', 0.05 * power, undefined, 0.02);
    this.tone(2500, 0.05, 'triangle', 0.035 * power, undefined, 0.06);
  }

  /** The bag comes up. */
  zip(): void {
    this.ev('zip');
    this.noise(0.13, 900, 1.1, 0.16);
    this.tone(1700, 0.04, 'triangle', 0.03, undefined, 0.09);
  }

  private panned(pan: number): AudioNode | null {
    if (!this.ctx || !this.master || typeof this.ctx.createStereoPanner !== 'function') return null;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    p.connect(this.master);
    return p;
  }

  /** '!': somebody is about to strike. Two quick notes, from their side. */
  alert(pan = 0): void {
    this.ev('alert');
    const d = this.panned(pan);
    this.tone(988, 0.07, 'square', 0.055, undefined, 0, d);
    this.tone(1480, 0.13, 'square', 0.06, undefined, 0.065, d);
  }

  /** The last moment before a blow: light on something hard. From here on an answer counts. */
  ting(): void {
    this.ev('ting');
    this.tone(2637, 0.3, 'sine', 0.075);
    this.tone(3951, 0.22, 'sine', 0.04, undefined, 0.012);
    this.tone(5274, 0.12, 'sine', 0.018, undefined, 0.02);
  }

  /** The player is hit: a dull body blow and the breath going out. */
  hurt(power = 1): void {
    this.ev('hurt');
    this.sample('thud', 0.7 * power, { rate: 0.8 });
    this.tone(190, 0.22, 'sine', 0.4 * power, 58);
    this.noise(0.16, 520, 0.9, 0.3 * power);
    this.tone(330 * this.pitch(0.1), 0.14, 'sawtooth', 0.05 * power, 190, 0.03);
  }

  /** A kick swallowed by a long padded coat. */
  puff(): void {
    this.ev('puff');
    this.sample('bag', 0.7, { rate: 0.8 });
    this.tone(120, 0.16, 'sine', 0.3, 84);
    this.noise(0.18, 420, 0.7, 0.3);
    this.boing(140, 0.2, 0.05, 0.02);
  }

  /** 반격: the crack of perfect timing. */
  counter(): void {
    this.ev('counter');
    this.sample('metal', 0.22, { rate: 1.5, dull: 5000 });
    this.noise(0.05, 5200, 1.2, 0.22, 'highpass');
    this.tone(1760, 0.32, 'triangle', 0.12, 1720);
    this.tone(2637, 0.4, 'sine', 0.08, undefined, 0.02);
    this.tone(130, 0.24, 'sine', 0.36, 45);
  }

  jump(): void {
    this.ev('jump');
    this.sweep(0.16, 380, 1300, 1.1, 0.11, 0, 0.4);
    this.tone(210, 0.12, 'sine', 0.07, 340);
  }

  land(power = 1): void {
    this.ev('land');
    this.sample('thud', 0.32 * power, { rate: 1.2 });
    this.tone(120, 0.1, 'sine', 0.2 * power, 62);
    this.noise(0.07, 700, 0.8, 0.1 * power);
  }

  /** Grabbing (or letting go of) a strap overhead. */
  strap(on = true): void {
    this.ev('strap');
    // a plastic ring in the hand, not a hinge
    this.knock(on ? [980, 1720] : [820, 1500], 0.07, 0.03);
    this.noise(0.05, 1500, 1.5, 0.07);
    this.tone(on ? 520 : 440, 0.07, 'triangle', 0.05, on ? 640 : 330);
  }

  /** Hits in a row: a note higher each time (pentatonic, tops out). */
  combo(n: number): void {
    this.ev('combo');
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const f = 523.25 * 2 ** (scale[Math.min(scale.length - 1, Math.max(0, n - 2))] / 12);
    this.tone(f, 0.12, 'triangle', 0.052);
    this.tone(f * 2, 0.09, 'sine', 0.018, undefined, 0.02);
  }

  /** Something good: money, a star, a drink. */
  coin(n = 0): void {
    this.ev('coin');
    const f = 1046.5 * 2 ** ((n * 2) / 12);
    this.tone(f, 0.07, 'square', 0.035);
    this.tone(f * 1.5, 0.22, 'square', 0.035, undefined, 0.06);
  }

  /** A light tap: a row picked, a key on the phone. */
  tick(): void {
    this.ev('tick');
    this.tone(620, 0.04, 'triangle', 0.09);
  }

  /** A message arriving on the phone. */
  ping(): void {
    this.ev('ping');
    this.tone(880, 0.08, 'sine', 0.09);
    this.tone(1174.7, 0.16, 'sine', 0.09, undefined, 0.08);
  }

  /** Rubber stamp / card punch. */
  stamp(): void {
    this.ev('stamp');
    this.sample('thud', 0.6, { rate: 1.4 });
    this.tone(170, 0.09, 'sine', 0.4, 70);
    this.noise(0.04, 2400, 1, 0.22);
  }

  /** A kick at something iron: a car door, a post, a railing. */
  clang(power = 1): void {
    this.ev('clang');
    const real = this.sample('metal', 0.4 * power, { rate: 0.9, minGap: 0.1, dull: 5000 });
    this.sample('thud', 0.3 * power, { rate: 1.1 });
    const k = real ? 0.5 : 1;
    const p = this.pitch(0.12);
    this.tone(410 * p, 0.32, 'square', 0.035 * power * k, 380 * p);
    this.tone(1130 * p, 0.22, 'triangle', 0.05 * power * k, 1090 * p);
    this.noise(0.05, 2600, 1.4, 0.16 * power * k);
  }

  /** 빵: two reeds a third apart, short for a car, lower and longer for the bus. */
  horn(kind: 'car' | 'bus', gain = 1, pan = 0): void {
    if (!this.ctx || !this.master || gain <= 0.02) return;
    const t = this.ctx.currentTime;
    if (t - (this.lastPlay[`horn:${kind}`] ?? -9) < 0.12) return;
    this.lastPlay[`horn:${kind}`] = t;
    this.ev(`horn:${kind}`);
    const bus = kind === 'bus';
    const p = this.pitch(bus ? 0.02 : 0.14);
    // a car honks once or twice, a tap or a lean on the wheel
    const taps = bus ? [[0, 0.62]] : this.vary() < 0.45 ? [[0, 0.13], [0.2, 0.34]] : [[0, 0.3 + this.vary() * 0.3]];
    const out = this.ctx.createGain();
    out.gain.value = Math.min(1.1, gain) * (bus ? 0.12 : 0.1);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = (bus ? 1900 : 2000) + gain * 700;
    let tail: AudioNode = lp.connect(out);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const pn = this.ctx.createStereoPanner();
      pn.pan.value = pan;
      tail = tail.connect(pn);
    }
    tail.connect(this.master);
    for (const [at, dur] of taps) {
      for (const f of bus ? [329, 413] : [415, 523]) {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f * p;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(0.5, t + at + 0.02);
        g.gain.setValueAtTime(0.5, t + at + dur - 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        o.connect(g).connect(lp);
        o.start(t + at);
        o.stop(t + at + dur + 0.03);
      }
    }
  }

  /** Body bouncing off the floor. */
  bounce(power = 1): void {
    this.ev('bounce');
    power *= this.among();
    this.sample('thud', 0.4 * power, { rate: 0.85, minGap: 0.08 });
    const p = this.pitch(0.25);
    this.boing(150 * p, 0.26, 0.2 * power);
    this.tone(95 * p, 0.12, 'sine', 0.22 * power, 45);
    this.noise(0.07, 500, 0.7, 0.16 * power, 'lowpass');
  }

  /** Body slamming into a wall / seat. */
  wallThud(power = 1): void {
    this.ev('wallThud');
    power *= this.among();
    const real = this.sample('slam', 0.6 * power, { minGap: 0.08 });
    if (power > 0.75) this.sample('metal', 0.11 * power, { minGap: 0.6, dull: 4200 }); // pole / panel ring on hard slams
    const k = real ? 0.6 : 1;
    const p = this.pitch(0.2);
    this.tone(120 * p, 0.14, 'sine', 0.3 * power * k, 48);
    this.noise(0.09, 650 * p, 0.8, 0.28 * power * k);
    this.tone(880 * p, 0.05, 'square', 0.03 * power, 500);
  }

  /** Bowling pin knocked by a flying body; `n` = hits so far in the chain (pitch climbs). */
  chainHit(n: number): void {
    this.ev('chainHit');
    const k = this.among();
    this.sample('thud', 0.35 * k, { rate: 1.1, minGap: 0.06 });
    const step = Math.pow(2, (Math.min(n, 8) * 2) / 12);
    this.tone(150 * step, 0.14, 'sine', 0.3 * k, 55 * step);
    this.noise(0.08, 1000 * step, 1, 0.3 * k);
    this.tone(660 * step, 0.11, 'triangle', 0.11, 620 * step, 0.01); // pin "tock"
    this.tone(1320 * step, 0.07, 'sine', 0.05, undefined, 0.015);
  }

  /** Scrape of a body sliding on the bus floor. */
  slide(): void {
    this.ev('slide');
    this.sweep(0.34, 2200 * this.pitch(), 700, 0.9, 0.09, 0, 0.15);
  }

  /** Small object clattering on the floor. */
  clack(): void {
    this.ev('clack');
    const p = this.pitch(0.3);
    this.tone(1500 * p, 0.04, 'square', 0.05, 900 * p);
    this.noise(0.04, 2600, 2, 0.12);
  }

  whoosh(): void {
    this.ev('whoosh');
    const real = this.sample('whoosh', 0.5, { rate: 0.9 });
    this.noise(0.35, 700, 0.6, real ? 0.08 : 0.18, 'bandpass');
  }

  /** Heave of a throw release. */
  throwWhoosh(power = 1): void {
    this.ev('throwWhoosh');
    const real = this.sample('whoosh', 0.6 * power, { rate: 0.8 });
    this.sweep(0.34, 320 * this.pitch(), 1700, 0.8, (real ? 0.16 : 0.3) * power, 0, 0.3);
    this.sweep(0.2, 1800, 600, 1.2, 0.1 * power, 0.12, 0.2);
    this.tone(170, 0.1, 'sine', 0.14 * power, 80);
  }

  /** Yank someone off the floor: rising "쑥" + grip thump. */
  grab(): void {
    this.ev('grab');
    this.sample('whoosh', 0.4, { rate: 1.1 });
    this.sweep(0.2, 260 * this.pitch(), 1500, 1.1, 0.2, 0, 0.7);
    this.tone(180, 0.16, 'triangle', 0.16, 520);
    this.tone(110, 0.08, 'sine', 0.2, 60, 0.02);
  }

  /** Snatch a small thing out of a hand. */
  snatch(): void {
    this.ev('snatch');
    this.sample('whoosh', 0.3, { rate: 1.4 });
    this.sweep(0.1, 900 * this.pitch(), 3600, 1.6, 0.18, 0, 0.5);
    this.tone(520 * this.pitch(), 0.06, 'triangle', 0.14, 980, 0.03);
  }

  glass(): void {
    this.ev('glass');
    if (this.sample('glass', 0.32, { minGap: 0.15, dull: 5200 })) {
      // recorded shatter; keep a few cartoon tinkles on top
      for (let i = 0; i < 4; i += 1) this.tone(2300 + this.vary() * 3400, 0.16 + this.vary() * 0.2, 'triangle', 0.014, undefined, 0.05 + i * 0.07 + this.vary() * 0.03);
      return;
    }
    // crack first, then a long spray of tinkles
    this.noise(0.035, 5200, 0.7, 0.5, 'highpass');
    this.tone(2100 * this.pitch(), 0.05, 'square', 0.06, 900);
    for (let i = 0; i < 11; i += 1) {
      this.tone(2300 + this.vary() * 3400, 0.16 + this.vary() * 0.24, 'triangle', 0.05, undefined, 0.02 + i * 0.035 + this.vary() * 0.03);
    }
    this.noise(0.5, 5200, 0.5, 0.26, 'highpass', 0.015);
    this.noise(0.3, 1400, 0.8, 0.14, 'bandpass', 0.01);
  }

  /** Warning shot: crack + body + sub, then muffled ears and a fading ring. */
  gun(): void {
    if (!this.ctx || !this.master) return;
    this.ev('gun');
    const t = this.ctx.currentTime;
    this.noise(0.045, 3800, 0.6, 1.0, 'highpass'); // crack
    this.noise(0.5, 1800, 0.3, 0.9, 'lowpass'); // body
    this.tone(95, 0.34, 'sine', 0.7, 32); // sub
    this.noise(0.9, 650, 0.5, 0.2, 'bandpass', 0.05); // cabin slap-back
    this.noise(0.5, 420, 0.6, 0.12, 'bandpass', 0.16);
    // ears: everything else goes dull for a moment, then opens back up
    if (this.muffle) {
      const f = this.muffle.frequency;
      f.cancelScheduledValues(t);
      f.setValueAtTime(20000, t);
      f.setValueAtTime(20000, t + 0.07);
      f.exponentialRampToValueAtTime(650, t + 0.12);
      f.setValueAtTime(650, t + 0.45);
      f.exponentialRampToValueAtTime(20000, t + 1.7);
    }
    // tinnitus, routed past the muffle so it stays clear
    this.ring(4100, 1.9, 0.03, 0.08);
    this.ring(4380, 1.5, 0.014, 0.08);
  }

  private ring(freq: number, dur: number, gain: number, delay: number): void {
    if (!this.ctx || !this.out) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Ceiling chips ticking onto the floor a moment after the shot. */
  debris(): void {
    this.ev('debris');
    for (let i = 0; i < 6; i += 1) {
      const d = 0.55 + i * 0.13 + this.vary() * 0.1;
      this.noise(0.03, 2400 + this.vary() * 2200, 3, 0.07, 'bandpass', d);
    }
  }

  /** Collective gasp as everyone flinches. */
  gasp(): void {
    this.ev('gasp');
    if (this.sample('gasp', 0.4, { delay: 0.05, spread: 0.2 })) return;
    this.sweep(0.22, 900, 2400, 0.7, 0.1, 0.05, 0.25);
    for (let i = 0; i < 3; i += 1) this.tone(300 + this.vary() * 160, 0.12, 'triangle', 0.03, 520 + this.vary() * 120, 0.05 + i * 0.03);
  }

  snap(i: number): void {
    this.noise(0.05, 2600 + i * 120, 4, 0.4, 'bandpass');
    this.tone(900 + i * 40, 0.04, 'square', 0.05);
    this.tone(150 + i * 6, 0.05, 'sine', 0.16, 70); // heel thump
  }

  card(): void {
    this.ev('card');
    this.tone(1320, 0.09, 'sine', 0.12);
    this.tone(1760, 0.12, 'sine', 0.1, undefined, 0.1);
  }

  /** The bell on the handlebar, a thumb on it twice. */
  handlebar(gain = 1, pan = 0): void {
    this.ev('handlebar');
    for (const delay of [0, 0.24]) this.sample('bell', 0.28 * gain, { rate: 1.12, spread: 0.01, delay, pan });
  }

  /** A handful of paper goes up: a folder slapped, and the sheets turning over in the air. */
  papers(gain = 1, pan = 0): void {
    this.ev('papers');
    this.sample('bag', 0.34 * gain, { rate: 1.7, dull: 3600, pan });
    for (const [d, k] of [[0.06, 1], [0.11, 0.6], [0.19, 0.9], [0.23, 0.5], [0.33, 0.7], [0.42, 0.45]]) this.sweep(0.075, 650, 1500, 0.8, 0.16 * k * gain, d, 0.4);
  }

  bell(): void {
    this.ev('bell');
    if (this.sample('bell', 0.5, { spread: 0.02 })) return;
    this.tone(1046, 0.5, 'triangle', 0.12);
    this.tone(784, 0.6, 'triangle', 0.1, undefined, 0.22);
  }

  chirp(): void {
    this.ev('chirp');
    // phone caller gibberish
    const n = 3 + Math.floor(this.vary() * 4);
    for (let i = 0; i < n; i += 1) {
      const f = 260 + this.vary() * 340;
      this.tone(f, 0.07, 'square', 0.05, f * (0.8 + this.vary() * 0.5), i * 0.08);
    }
  }

  bump(): void {
    this.ev('bump');
    const real = this.sample('bag', 0.5, { minGap: 0.15 });
    this.tone(220, 0.08, 'sine', real ? 0.1 : 0.25, 120);
  }

  stars(): void {
    this.ev('stars');
    this.tone(1568, 0.12, 'sine', 0.06);
    this.tone(2093, 0.18, 'sine', 0.05, undefined, 0.08);
  }

  twinkle(): void {
    this.ev('twinkle');
    this.tone(2637, 0.25, 'sine', 0.08);
    this.tone(3136, 0.35, 'sine', 0.07, undefined, 0.09);
  }

  /** Villain gives in: tension releases into a bright two-note sting with sparkle. */
  resolve(): void {
    this.ev('resolve');
    this.tone(70, 0.22, 'sine', 0.28, 38); // release thump
    this.sweep(0.25, 500, 3000, 0.8, 0.07, 0, 0.5); // exhale
    this.tone(659, 0.14, 'triangle', 0.13);
    this.tone(988, 0.3, 'triangle', 0.14, undefined, 0.09);
    this.tone(1976, 0.36, 'sine', 0.05, undefined, 0.09);
    this.tone(2637, 0.3, 'sine', 0.035, undefined, 0.17);
  }

  /** Two at once. */
  strike(): void {
    this.ev('strike');
    // ten pins going over
    this.noise(0.42, 900, 0.4, 0.5, 'lowpass');
    for (let i = 0; i < 10; i += 1) this.knock([690 + this.vary() * 260, 1540, 2620], 0.2 - i * 0.011, 0.05, i < 3 ? i * 0.012 : 0.02 + i * 0.042 + this.vary() * 0.03);
  }

  /** The people around: "oh". Far off and dull: loud and close, those who only heard it took it for a groan or a squeak. */
  crowdOoh(): void {
    this.ev('crowdOoh');
    this.sample('ooh', 0.1, { delay: 0.1, spread: 0.04, minGap: 40, dull: 1500 });
  }

  brake(): void {
    this.ev('brake');
    const road = this.scene === 'bus' || this.scene === 'street' || this.scene === null;
    const real = this.sample('bus_brake', 0.15, { rate: road ? 1 : 0.8, minGap: 1, dull: 3800 });
    if (real) this.sample('air_pst', 0.1, { delay: 0.9, dull: 3000 });
    const k = real ? 0.2 : 1;
    this.noise(0.9, 3000, 6, 0.12 * k, 'bandpass');
    this.tone(1400, 0.8, 'sawtooth', 0.02 * k, 900);
  }

  win(): void {
    this.ev('win');
    // a little glockenspiel, and the chord stays
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.knock([f, f * 2.76, f * 5.4], 0.075, 0.75, i * 0.1));
    [262, 392, 523].forEach((f) => this.tone(f, 1.1, 'triangle', 0.03, undefined, 0.5));
  }

  lose(): void {
    this.ev('lose');
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.12, undefined, i * 0.18));
  }

  awaken(): void {
    this.ev('awaken');
    this.tone(110, 0.8, 'sawtooth', 0.12, 440);
    this.noise(0.6, 400, 0.5, 0.3, 'lowpass');
  }

  dispose(): void {
    this.removeLifecycle?.();
    this.removeLifecycle = null;
    for (const m of this.music.values()) if (typeof m === 'object') m.src?.stop();
    this.music.clear();
    this.loops.clear();
    this.beds.clear();
    void this.ctx?.close();
    this.ctx = null;
    window.__TOEGEUN_AUDIO__ = undefined;
  }

  // ---- subway (all original: no real chimes, jingles, announcements or songs)

  private trainGain: GainNode | null = null;
  private trainFilter: BiquadFilterNode | null = null;
  private trotBus: GainNode | null = null;
  private trotNext = 0;
  private trotStep = 0;

  /** Train bed. speed in m/s (0 = silent), inside = riding in the car (fuller, lower). */
  setTrain(speed: number, inside: boolean): void {
    if (!this.ctx || !this.master || !this.noiseBuf || !this.ambBus) return;
    if (this.ended) speed = 0;
    const abs = Math.abs(speed);
    // Seen from the platform: a train rolling in fast, or pulling out slowly
    if (!inside && this.trainSpeed < 0.5 && abs >= 0.5) {
      if (abs > 6) this.sample('train_arrive', 0.24, { spread: 0.04, minGap: 6 });
      else this.sample('train_depart', 0.24, { spread: 0.04, minGap: 6 });
    }
    this.trainSpeed = abs;
    this.trainInside = inside;
    const recorded = this.loops.has('train_in') && this.loops.has('train_ext');
    if (!this.trainGain) {
      if (recorded) {
        this.mix();
        return;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      src.playbackRate.value = 0.6;
      this.trainFilter = this.ctx.createBiquadFilter();
      this.trainFilter.type = 'lowpass';
      this.trainFilter.frequency.value = 120;
      this.trainGain = this.ctx.createGain();
      this.trainGain.gain.value = 0;
      src.connect(this.trainFilter).connect(this.trainGain).connect(this.ambBus);
      src.start();
    }
    const t = this.ctx.currentTime;
    const k = recorded ? 0 : Math.min(1, abs / 16); // synth rumble only until the loops are in
    this.trainGain.gain.setTargetAtTime(k * (inside ? 0.16 : 0.22), t, 0.25);
    this.trainFilter?.frequency.setTargetAtTime(90 + k * (inside ? 260 : 520), t, 0.25);
    this.mix();
  }

  // ---- things that slide and roll

  private readonly beds = new Map<string, { gain: GainNode; filter: BiquadFilterNode }>();

  /** An endless noise through a filter, made the first time it is needed. */
  private bed(name: string, type: BiquadFilterType, rate: number, q = 0.7): { gain: GainNode; filter: BiquadFilterNode } | null {
    if (!this.ctx || !this.ambBus || !this.noiseBuf) return null;
    let b = this.beds.get(name);
    if (!b) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      src.playbackRate.value = rate;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.ambBus);
      src.start();
      b = { gain, filter };
      this.beds.set(name, b);
    }
    return b;
  }

  /** A tub on snow: speed in m/s (0 = still or in the air), side = how hard it skids. */
  setSled(speed: number, side = 0): void {
    const k = this.ended ? 0 : Math.min(1, Math.max(0, speed) / 20);
    if (k === 0 && !this.beds.has('hiss')) return;
    const hiss = this.bed('hiss', 'bandpass', 1, 0.5);
    const low = this.bed('scrape', 'lowpass', 0.7);
    if (!this.ctx || !hiss || !low) return;
    const t = this.ctx.currentTime;
    const s = Math.min(1, side / 8);
    hiss.gain.gain.setTargetAtTime(k * (0.17 + s * 0.2), t, 0.07);
    hiss.filter.frequency.setTargetAtTime(900 + k * 1500 + s * 1500, t, 0.09);
    low.gain.gain.setTargetAtTime(k * 0.3, t, 0.07);
    low.filter.frequency.setTargetAtTime(120 + k * 240, t, 0.1);
  }

  /** Air past the ears, in m/s. */
  setWind(speed: number): void {
    const k = this.ended ? 0 : Math.min(1, Math.max(0, speed - 6) / 16);
    if (k === 0 && !this.beds.has('wind')) return;
    const w = this.bed('wind', 'bandpass', 0.8, 0.8);
    if (!this.ctx || !w) return;
    w.gain.gain.setTargetAtTime(k * k * 0.16, this.ctx.currentTime, 0.15);
    w.filter.frequency.setTargetAtTime(420 + k * 520, this.ctx.currentTime, 0.2);
  }

  /** Something very big coming down behind: 0 far .. 1 here. */
  setRumble(near: number): void {
    const k = this.ended ? 0 : Math.max(0, Math.min(1, near));
    if (k === 0 && !this.beds.has('rumble')) return;
    const b = this.bed('rumble', 'lowpass', 0.45, 1.1);
    if (!this.ctx || !b) return;
    b.gain.gain.setTargetAtTime(k * 0.95, this.ctx.currentTime, 0.12);
    b.filter.frequency.setTargetAtTime(70 + k * 130, this.ctx.currentTime, 0.2);
  }

  /** Wheels over a rail joint: two quick knocks. */
  railClack(power = 1): void {
    if (this.loops.has('train_in')) power *= 0.6; // the recording already carries rail joints
    this.noise(0.05, 260, 1.2, 0.1 * power, 'lowpass');
    this.noise(0.05, 220, 1.2, 0.08 * power, 'lowpass', 0.11);
    this.tone(70, 0.07, 'sine', 0.06 * power, 50);
  }

  /** Doors about to move: a short three-note rise. */
  doorChime(): void {
    this.ev('doorChime');
    const notes = [740, 932, 1109];
    notes.forEach((f, i) => {
      this.tone(f, 0.32, 'sine', 0.085, undefined, i * 0.17);
      this.tone(f * 2, 0.2, 'sine', 0.02, undefined, i * 0.17);
    });
  }

  /** Doors rolling open or shut. */
  doorSlide(): void {
    this.ev('doorSlide');
    this.sweep(0.7, 280, 420, 0.9, 0.055);
    if (!this.sample('train_door', 0.28, { rate: 1.1, dull: 2600, minGap: 0.25 })) this.noise(0.12, 260, 0.9, 0.16, 'lowpass', 0.55);
  }

  /** Doors shut. */
  doorSlam(): void {
    this.ev('doorSlam');
    const k = this.sample('train_door', 0.6) ? 0.5 : 1;
    this.noise(0.1, 300, 0.9, 0.28 * k, 'lowpass');
    this.tone(95, 0.16, 'sine', 0.2 * k, 52);
    this.noise(0.05, 2400, 3, 0.05, 'bandpass', 0.01);
  }

  /** Door bounces back off something stuck in it. */
  doorBlocked(): void {
    this.ev('doorBlocked');
    this.sample('door_clunk', 0.5);
    this.noise(0.07, 500, 1, 0.2, 'lowpass');
    this.tone(420, 0.09, 'square', 0.05, 300);
    this.tone(420, 0.09, 'square', 0.05, 300, 0.14);
  }

  /**
   * Portable-speaker music: a made-up trot-feel loop (two-beat bass, off-beat chop, a wobbly
   * lead on a minor pentatonic line). Call every frame with level 0..1; 0 fades it out.
   */
  setTrot(level: number): void {
    if (!this.ctx || !this.master) return;
    if (this.ended) level = 0;
    const was = this.trotLevel > 0.05;
    this.trotLevel = level;
    if (was !== level > 0.05) {
      this.ev(level > 0.05 ? 'trot:on' : 'trot:off');
      this.duck();
    }
    if (!this.trotBus) {
      if (level <= 0) return;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1500; // tiny speaker
      band.Q.value = 0.55;
      this.trotBus = this.ctx.createGain();
      this.trotBus.gain.value = 0;
      this.trotBus.connect(band).connect(this.master);
    }
    const now = this.ctx.currentTime;
    this.trotBus.gain.setTargetAtTime(Math.min(1, Math.max(0, level)) * 0.5, now, 0.12);
    if (level <= 0) {
      this.trotNext = 0;
      return;
    }
    const beat = 60 / 132 / 2; // eighth notes
    if (this.trotNext < now) {
      this.trotNext = now + 0.05;
      this.trotStep = 0;
    }
    // A minor pentatonic phrase, 16 eighths (0 = rest)
    const lead = [440, 0, 523, 587, 659, 0, 587, 523, 440, 0, 392, 440, 523, 587, 523, 0];
    const bass = [110, 165, 110, 165, 98, 147, 98, 147];
    while (this.trotNext < now + 0.2) {
      const i = this.trotStep % 16;
      const d = this.trotNext - now;
      if (i % 2 === 0) this.tone(bass[(i / 2) % 8], beat * 0.9, 'triangle', 0.5, undefined, d, this.trotBus);
      else this.tone(i % 4 === 1 ? 330 : 392, beat * 0.35, 'square', 0.1, undefined, d, this.trotBus); // 짝
      const f = lead[i];
      if (f) {
        this.tone(f, beat * 0.95, 'sawtooth', 0.16, f * 1.03, d, this.trotBus);
        this.tone(f * 2, beat * 0.5, 'sine', 0.05, undefined, d, this.trotBus);
      }
      this.trotNext += beat;
      this.trotStep += 1;
    }
  }

  // ------------------------------------------------------------ recordings

  private ev(e: string): void {
    this.log.push({ t: this.ctx ? Math.round(this.ctx.currentTime * 100) / 100 : 0, e });
    if (this.log.length > 400) this.log.splice(0, this.log.length - 400);
  }

  /** Fetch + decode every recording once (after unlock). Failures just leave the synth fallback. */
  private async loadAll(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    const base = `${import.meta.env.BASE_URL}audio/`;
    const jobs: string[] = [];
    for (const name of Object.keys(LOOPS)) jobs.push(`amb/${name}`); // beds first
    for (const files of Object.values(SFX_VARIANTS)) for (const f of files) jobs.push(`sfx/${f}`);
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < jobs.length && this.ctx === ctx) {
        const key = jobs[next];
        next += 1;
        try {
          const r = await fetch(`${base}${key}.mp3`);
          if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) continue;
          const buf = await ctx.decodeAudioData(await r.arrayBuffer());
          if (this.ctx !== ctx) return;
          this.buffers.set(key, buf);
          if (key.startsWith('amb/')) this.startLoop(key.slice(4) as LoopName, buf);
        } catch {
          // keep the synthesized fallback for this sound
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  private startLoop(name: LoopName, buf: AudioBuffer): void {
    if (!this.ctx || !this.loopBus || this.loops.has(name)) return;
    const L = LOOPS[name];
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = L.start;
    src.loopEnd = L.start + L.period;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(this.loopBus);
    src.start(0, L.start + this.vary() * L.period * 0.9);
    this.loops.set(name, { src, gain, level: 0 });
    // recorded engine in: retire the synth bed
    if (this.loops.has('bus_idle') && this.loops.has('bus_drive')) this.engineMix?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    this.mix(true);
  }

  /** Recompute every loop's level from scene + vehicle speeds (throttled; ramps ≈ 1.5 s). */
  private mix(force = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!force && now - this.lastMix < 0.08) return;
    this.lastMix = now;
    const bed = this.ended ? 0.3 : 1; // result screen: the world steps back
    const beds: Partial<Record<LoopName, number>> = this.scene ? SCENE_MIX[this.scene] : {};
    const ek = Math.min(1, Math.abs(this.engineSpeed) / 9);
    const tk = this.ended ? 0 : Math.min(1, this.trainSpeed / 16);
    const near = this.scene ? this.busNear : 0;
    for (const [name, l] of this.loops) {
      let level = (beds[name] ?? 0) * bed;
      let rate = 1;
      if (name === 'bus_idle') {
        level = near * (0.42 - 0.28 * ek) * bed;
        rate = 1 + 0.22 * ek;
      } else if (name === 'bus_drive') {
        level = near * ek * 0.42 * bed;
        rate = 0.82 + 0.3 * ek;
      } else if (name === 'train_in') {
        level = this.trainInside ? tk * 0.3 : 0; // at 0.62 a phone played the train and nothing else
        rate = 0.85 + 0.25 * tk;
      } else if (name === 'train_ext') {
        level = this.trainInside ? 0 : tk * 0.42;
        rate = 0.7 + 0.45 * tk;
      }
      if (Math.abs(level - l.level) > 0.004) {
        l.level = level;
        l.gain.gain.setTargetAtTime(level, now, name.startsWith('train') || name.startsWith('bus') ? 0.25 : 0.5);
      }
      if (rate !== 1) l.src.playbackRate.setTargetAtTime(rate, now, 0.3);
    }
  }

  /**
   * Where the listener is. Call every frame (cheap): crossfades the ambience beds on change and
   * sprinkles passing cars on the street.
   */
  setScene(scene: AudioScene | null): void {
    if (!this.ctx) {
      this.scene = scene;
      return;
    }
    const now = this.ctx.currentTime;
    if (scene !== this.scene) {
      this.scene = scene;
      this.ev(`scene:${scene ?? 'none'}`);
      this.nextCar = now + 2 + this.vary() * 5;
      this.mix(true);
    }
    if (scene === 'street' && !this.ended && now >= this.nextCar) {
      this.nextCar = now + 8 + this.vary() * 10;
      this.sample('car_pass', 0.17 + this.vary() * 0.12, { pan: this.vary() * 1.4 - 0.7, spread: 0.2, minGap: 4 });
    }
  }

  /** Play one recorded variant (round-robin, random pitch/level). False = not loaded → use synth. */
  private sample(name: SfxName, gain = 1, opts: SampleOpts = {}): boolean {
    if (!this.ctx || !this.sfxBus) return false;
    const files: readonly string[] = SFX_VARIANTS[name];
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    let i = this.rr[name] ?? Math.floor(this.vary() * files.length);
    let buf: AudioBuffer | undefined;
    for (let k = 0; k < files.length && !buf; k += 1) {
      buf = this.buffers.get(`sfx/${files[(i + k) % files.length]}`);
      if (buf) i = (i + k) % files.length;
    }
    if (!buf) return false;
    if (t - (this.lastPlay[name] ?? -9) < (opts.minGap ?? 0.03)) return true; // swallowed: already sounding
    this.lastPlay[name] = t;
    this.rr[name] = (i + 1) % files.length;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (opts.rate ?? 1) * this.pitch(opts.spread ?? 0.12);
    const g = this.ctx.createGain();
    g.gain.value = gain * (0.88 + this.vary() * 0.24);
    let tail: AudioNode = src.connect(g);
    if (opts.dull) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.dull;
      tail = tail.connect(f);
    }
    if (opts.pan !== undefined && typeof this.ctx.createStereoPanner === 'function') {
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = opts.pan;
      tail = tail.connect(pan);
    }
    tail.connect(this.sfxBus);
    src.start(t);
    this.ev(`s:${files[i]}`);
    return true;
  }

  // ------------------------------------------------------------ footsteps & small world sounds

  /** One footstep. Recorded (snow crunch / hard floor) with a soft synth tick as fallback. */
  footstep(surface: Surface, gain = 1, pan?: number): void {
    if (this.sample(surface === 'snow' ? 'step_snow' : 'step_hard', (surface === 'snow' ? 0.44 : 0.3) * gain, { spread: 0.14, minGap: 0.11, pan })) return;
    if (surface === 'snow') this.noise(0.09, 1700, 0.7, 0.05 * gain, 'bandpass');
    else this.noise(0.03, 800, 1, 0.06 * gain, 'lowpass');
  }

  /** Player walking: call every frame with ground speed (m/s). One step per stride. */
  walk(dt: number, speed: number, surface: Surface): void {
    if (speed < 0.5) {
      this.stepAcc = Math.min(this.stepAcc, STRIDE * 0.5);
      return;
    }
    this.stepAcc += speed * dt;
    if (this.stepAcc < STRIDE) return;
    this.stepAcc %= STRIDE;
    this.footstep(surface, 0.75 + Math.min(0.35, speed * 0.08));
  }

  /** Bus doors: a breath of air, the leaves folding, and the knock at the end. */
  busDoor(open: boolean): void {
    this.ev(open ? 'busDoor:open' : 'busDoor:close');
    const near = Math.max(0.25, this.busNear);
    this.sweep(0.5, 1500, 700, 0.7, 0.1 * near, 0, 0.15);
    if (!this.sample('train_door', 0.34 * near, { delay: 0.35, rate: open ? 1.2 : 1.1, dull: 2400, minGap: 0.4 })) this.noise(0.12, 300, 0.9, 0.2 * near, 'lowpass', 0.6);
  }

  /** Turn-signal relay while the bus pulls in to a stop: call every frame with on = signalling. */
  blinker(dt: number, on: boolean): void {
    if (!on) {
      this.blinkAcc = 0.3;
      return;
    }
    this.blinkAcc += dt;
    if (this.blinkAcc < 0.38) return;
    this.blinkAcc = 0;
    this.blinkSide ^= 1;
    this.sample('blinker', 0.16, { rate: this.blinkSide ? 1 : 0.92, spread: 0.02, minGap: 0.2 });
  }

  /** Ticket gate flaps (the card beep itself is `card`). */
  gate(gain = 1): void {
    this.ev('gate');
    if (!this.sample('gate', 0.45 * gain, { delay: 0.12, minGap: 0.25 })) this.noise(0.06, 500, 1, 0.12 * gain, 'lowpass', 0.12);
  }

  /** Something soft and heavy dropped (bag, coat). */
  bagDrop(gain = 1): void {
    this.ev('bagDrop');
    if (!this.sample('bag', 0.6 * gain)) this.tone(160, 0.08, 'sine', 0.2 * gain, 80);
  }

  // ------------------------------------------------------------ run state

  /** Result screen: trot + train stop, the world and the music step back. */
  endRun(): void {
    if (this.ended) return;
    this.ended = true;
    this.ev('endRun');
    this.setTrot(0);
    this.setTrain(0, this.trainInside);
    if (this.ctx) for (const b of this.beds.values()) b.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    this.mix(true);
    this.duck();
  }

  /** New run: bring the world back up. */
  beginRun(): void {
    if (!this.ended) return;
    this.ended = false;
    this.ev('beginRun');
    this.mix(true);
    this.duck();
  }

  // ------------------------------------------------------------ music

  /**
   * Background music channel: looping track per leg, ~1.5 s crossfade, quiet under the ambience,
   * ducked while the trot speaker plays and on the result screen. Files are optional:
   * public/audio/bgm/{street,bus,subway}.mp3 — a missing one is simply silence.
   */
  setMusic(track: MusicTrack | null): void {
    if (track === this.musicWant) return;
    this.musicWant = track;
    this.ev(`music:${track ?? 'none'}`);
    this.syncMusic();
  }

  /** A little faster (the last third of somebody big), or as it was made. */
  setPace(rate: number): void {
    if (rate === this.pace) return;
    this.pace = rate;
    if (!this.ctx) return;
    for (const slot of this.music.values()) if (typeof slot === 'object') slot.src?.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.25);
  }
  /** 0..1: how far away everything but the player's own heart is. */
  setTight(k: number): void {
    if (Math.abs(k - this.tightNow) < 0.04 && !(k === 0 && this.tightNow !== 0)) return;
    this.tightNow = k;
    if (this.ctx && this.tight) this.tight.frequency.setTargetAtTime(20000 * 0.04 ** k, this.ctx.currentTime, 0.3);
  }
  /** Lub-dub. Something for small speakers in it as well: nobody hears 60 Hz on a laptop. */
  heart(k = 1): void {
    this.ev('heart');
    for (const [d, g, f] of [[0, 1, 118], [0.19, 0.72, 98]]) {
      this.tone(f, 0.15, 'sine', 0.5 * g * k, 46, d);
      this.tone(f * 1.9, 0.07, 'triangle', 0.13 * g * k, 84, d);
      this.noise(0.06, 240, 0.8, 0.34 * g * k, 'lowpass', d);
    }
  }

  private duck(): void {
    if (!this.ctx || !this.musicBus) return;
    const k = (this.ended ? 0.35 : 1) * (this.trotLevel > 0.05 ? 0.2 : 1);
    this.musicBus.gain.setTargetAtTime(this.musicVolume * k, this.ctx.currentTime, 0.3);
  }

  private syncMusic(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const want = this.musicWant;
    for (const [track, slot] of this.music) {
      if (typeof slot !== 'object') continue;
      const on = track === want;
      slot.gain.gain.setTargetAtTime(on ? (track === 'subway' ? 0.78 : 1) : 0, now, 0.5); // ≈ 1.5 s crossfade; the brass is the busiest of the three
      if (on && !slot.src) {
        // Sample-exact loop inside real music (1 s pre-roll plays once, then [loopStart, loopEnd] repeats)
        const src = ctx.createBufferSource();
        src.buffer = slot.buf;
        const lp = BGM_LOOPS[track];
        if (lp) {
          src.loop = true;
          src.loopStart = lp.loopStart;
          src.loopEnd = Math.min(lp.loopEnd, slot.buf.duration);
        } else {
          src.loop = true;
        }
        src.playbackRate.value = this.pace;
        src.connect(slot.gain);
        src.start();
        slot.src = src;
      } else if (!on && slot.src) {
        slot.offAt = now;
        window.setTimeout(() => {
          const cur = this.music.get(track);
          if (this.musicWant === track || typeof cur !== 'object' || cur !== slot) return;
          slot.src?.stop();
          slot.src = null;
          // free the decoded buffer (tens of MB) — it is fetched again if the leg comes back
          this.music.delete(track);
        }, 2500);
      }
    }
    if (want && !this.music.has(want)) void this.loadMusic(want);
  }

  private async loadMusic(track: MusicTrack): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    this.music.set(track, 'loading');
    const url = `${import.meta.env.BASE_URL}audio/bgm/${track}.mp3`;
    if (!import.meta.env.DEV && !(typeof __BGM_TRACKS__ !== 'undefined' && __BGM_TRACKS__.includes(track))) {
      this.music.set(track, 'missing');
      return;
    }
    let buf: AudioBuffer | null = null;
    let again = false;
    try {
      const r = await fetch(url);
      // Dev server answers a missing file with the HTML shell (200): check the type. A host that
      // serves mp3 as octet-stream is fine, so only the shell is refused.
      if (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')) buf = await ctx.decodeAudioData(await r.arrayBuffer());
      else again = r.status >= 500;
    } catch {
      again = true; // network drop or a failed decode
    }
    if (this.ctx !== ctx || !this.musicBus) return;
    if (!buf) {
      this.music.set(track, 'missing');
      const tries = this.musicRetries.get(track) ?? 0;
      if (again && tries < 2) {
        this.musicRetries.set(track, tries + 1);
        window.setTimeout(() => {
          if (this.ctx !== ctx || this.music.get(track) !== 'missing') return;
          this.music.delete(track);
          this.syncMusic();
        }, 8000);
      }
      return;
    }
    if (this.musicWant !== track) {
      // the leg changed while it was downloading: nothing would ever free it
      this.music.delete(track);
      return;
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.musicBus);
    this.music.set(track, { buf, gain, src: null, offAt: 0 });
    this.syncMusic();
  }

  /** Test hook: what is sounding right now. */
  private debugState(): Record<string, unknown> {
    const loops: Record<string, number> = {};
    for (const [name, l] of this.loops) loops[name] = Math.round(l.level * 100) / 100;
    const music: Record<string, string> = {};
    for (const [track, slot] of this.music) music[track] = typeof slot === 'object' ? (slot.src ? `playing x${slot.src.playbackRate.value.toFixed(2)}` : 'stopped') : slot;
    return {
      ctx: this.ctx?.state ?? 'none',
      scene: this.scene,
      ended: this.ended,
      buffers: this.buffers.size,
      loops,
      musicWant: this.musicWant,
      music,
      tight: Math.round(this.tight?.frequency.value ?? 0),
      busNear: Math.round(this.busNear * 100) / 100,
      train: Math.round(this.trainSpeed * 10) / 10,
      trot: Math.round(this.trotLevel * 100) / 100,
    };
  }
}
