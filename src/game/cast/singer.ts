import * as THREE from 'three';
import { Hose } from '../../entities/Hose';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { Ask, Move } from '../Fight';
import { MIRRORED } from '../../world/AlleyWorld';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, ease, hand, lose, loud, mutter, pan, rings, spot, TAU, WARM } from './kit';

/**
 * 마이크 안 놓는 사람. Every attack is something a singer asks of the room:
 *   뛰어   a held note runs along the floor in rings, or the microphone comes round at the ankles: jump
 *   숙여   the microphone comes round at the chest: slide under it
 *   박수   whoever is with them comes running
 *   같이   the microphone in the face: hit back in time
 * and after two of those they are out of breath. Three songs, a score after each.
 */
declare module '../../entities/Props' {
  interface PropNames {
    stageMic: 1;
  }
}
defineProp('stageMic', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.03, 0.021, 0.23, 14), '#f0b93a', at(0, -0.03, 0), 0, 0, null, 0.25);
  k.add(new THREE.CylinderGeometry(0.037, 0.034, 0.03, 14), '#ff5fb8', at(0, 0.09, 0), 0, 0, null, 0.9);
  k.add(new THREE.SphereGeometry(0.057, 16, 12), '#e9edf6', at(0, 0.145, 0), 0, 0, null, 0.3);
  for (const y of [0.12, 0.145, 0.17]) k.add(new THREE.TorusGeometry(0.054 - Math.abs(y - 0.145) * 0.35, 0.006, 5, 18), '#9aa3b6', at(0, y, 0, 1, 1, 1, Math.PI / 2, 0, 0));
});

/** What the place around them knows about: the beat, the stage, who to call. Without it they sing anywhere. */
export interface Show {
  /** Seconds per beat of the song that is on. */
  beat: number;
  /** Where they stay while they sing: x0, x1, z0, z1. */
  stage?: [number, number, number, number];
  /** Where the cable goes. */
  amp?: THREE.Vector3;
  onClap?(n: Npc): void;
  /** A song is over (1, 2); the last one ends with onKo. */
  onScore?(n: Npc, songs: number): void;
  onEnd?(n: Npc): void;
}
const shows = new WeakMap<Npc, Show>();
export function direct(n: Npc, s: Show): void {
  shows.set(n, s);
}

interface Rig {
  group: THREE.Group;
  mic: THREE.Mesh;
  line: Hose;
  swoosh: THREE.Mesh;
  /** Where the microphone is on its way round (rad, own space), how far out, how high. */
  a: number;
  r: number;
  y: number;
  out: boolean;
  /** Height wanted by the round that is on, and by each of them. */
  rounds: ('hi' | 'lo')[];
  k: number;
  met: boolean;
}
const rigs = new WeakMap<Npc, Rig>();
const HI = 1.24;
const LO = 0.2;

/** A piece of a ring that fades out behind the microphone. */
function swooshShape(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const N = 26;
  for (let i = 0; i <= N; i += 1) {
    const a = -(i / N) * 2.3;
    const k = (1 - i / N) ** 1.6;
    // flat, and a band standing on its edge: it is mostly seen from its own height
    for (const [r, y, v] of [[0.5, 0, 0], [0.9, 0, 0.5], [1, 0.17, 0], [1, 0.03, 1], [1, -0.03, 1], [1, -0.17, 0]] as const) {
      pos.push(Math.sin(a) * r, y * (0.35 + 0.65 * k), Math.cos(a) * r);
      col.push(v * k, v * k, v * k);
    }
    if (i < N) for (const j of [0, 2, 3, 4]) idx.push(i * 6 + j, i * 6 + j + 1, i * 6 + j + 6, i * 6 + j + 1, i * 6 + j + 7, i * 6 + j + 6);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const swooshMat = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: '#ffd34a', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
WARM.push(() => {
  const m = new THREE.Mesh(swooshShape(), swooshMat());
  m.scale.setScalar(0.01);
  // the wet road has a picture of it too
  m.layers.enable(MIRRORED);
  return m;
});

/** A voice: a buzz through the shape of a mouth, always a little beside the note. */
export function sing(game: GameApi, at: number, f: number, dur: number, gain: number, o: { to?: number; delay?: number; vib?: number; mouth?: [number, number, number] } = {}): void {
  if (gain <= 0.002) return;
  game.audio.synth('sing', (s) => {
    const { ctx, out } = s;
    const t = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 0.86, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.09, dur * 0.4));
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.6;
    const deep = ctx.createGain();
    deep.gain.setValueAtTime(0, t);
    deep.gain.linearRampToValueAtTime(f * (o.vib ?? 0.035), t + Math.min(dur * 0.6, 0.5));
    lfo.connect(deep).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.05);
    g.gain.setValueAtTime(gain, t + Math.max(0.06, dur - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const m = o.mouth ?? [760, 1180, 2700];
    for (const [i, k] of [2.6, 1.8, 0.8].entries()) {
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = m[i];
      b.Q.value = 5;
      const v = ctx.createGain();
      v.gain.value = k;
      osc.connect(b).connect(v).connect(g);
    }
    g.connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }, at);
}

/** For tests: which way the microphone comes, the seconds until it is there, and a number for this time round. */
export function called(n: Npc): [string, number, number] | null {
  const g = rigs.get(n);
  const f = n.f;
  if (!g || !f?.mv?.id.startsWith('swing') || (f.state !== 'wind' && f.state !== 'strike')) return null;
  const every = [1.02, 0.94, 0.86][phaseOf(n)];
  const t = f.state === 'wind' ? f.t - f.mv.wind : f.t;
  const k = t < 0 ? 0 : Math.floor(t / every);
  const h = g.rounds[Math.min(k, g.rounds.length - 1)];
  return [h, k * every + every / 2 - t, Math.round((f.t + k) * 0) + k + Math.round((performance.now() / 1000 - f.t) * 0.5) * 10];
}

const phaseOf = (n: Npc): number => n.data.phase ?? 0;
const beatOf = (n: Npc): number => shows.get(n)?.beat ?? 0.6;
const LINES = {
  jump: ['뛰어', '다 같이 뛰어', '점프'],
  duck: ['숙여', '머리 숙여', '낮게 낮게'],
  clap: ['박수', '박수 주세요', '다 같이 박수'],
  face: ['같이 불러', '너도 한 소절', '자 받아'],
  tired: ['간주가 왜 이렇게 짧아', '물 좀', '키 하나만 낮춰 줘', '간주 점프 누르지 마'],
  busy: ['박자가 안 맞네 기계가', '점수 고장 났어', '나 원래 가수 하려고 했어'],
};
const pick = (game: GameApi, l: readonly string[]): string => l[Math.floor(game.rng() * l.length)];

/** After two or three of them the breath is gone. */
function after(n: Npc): string | null {
  n.data.did = (n.data.did ?? 0) + 1;
  if (n.data.did < (phaseOf(n) === 2 ? 3 : 2)) return null;
  n.data.did = 0;
  return 'breath';
}

/** A held note: one ring per beat, over which one jumps. */
function note(n: Npc, game: GameApi, songs: number): Move {
  const count = songs + 1;
  const every = [0.7, 0.62, 0.55][songs];
  return {
    id: `note${songs}`, ask: 'jump', wind: 0.92, strike: 0.45 + count * every, due: (_, t) => rings(n, game, t, 0.05, every, count, 6.4), recover: 0.75, cool: [0.7, 1.3], near: 0, far: 15,
    want: (_, d) => (phaseOf(n) !== songs ? 0 : d > 3.4 ? 2.4 : 0.9),
    start: () => {
      n.data.ring = 0;
      game.say(n, pick(game, LINES.jump), 1.1, 'loud');
      sing(game, pan(game, n), 220, 0.95, 0.24 * loud(game, n, 30), { to: 440, vib: 0.02 });
      game.hint('singJump', '{jump} 점프', { dur: 3.4 });
    },
    act: (_, q, dt) => {
      const t = q * (0.45 + count * every);
      game.fight.aimAt(n, dt, 5);
      n.data.sing = 0.2;
      if (n.data.ring >= count || t < 0.05 + n.data.ring * every) return;
      const i = n.data.ring;
      n.data.ring += 1;
      sing(game, pan(game, n), [523, 587, 659][i] * 0.985, every * 0.95, 0.3 * loud(game, n, 30), { vib: 0.05 });
      game.fx.pop(['아', '아아', '아아아'][i], spot(n, 0, 2.05, 0.3), 'snap', 1 + i * 0.15);
      game.fight.shock(n, 13.5, 6.4, 12, ['#ff74c8', '#ffd34a', '#63ecff'][(i + songs) % 3]);
      game.feel.addTrauma(0.16);
      const at = spot(n, 0, 1.5, 0.4);
      for (let k = 0; k < 5; k += 1) game.fight.motes.icon(k % 2 ? 'note' : 'notes', at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 3.4, vy: 0.8 + game.rng(), vz: (game.rng() - 0.5) * 3.4, life: 1.1, size: 0.26, color: ['#ff8fd6', '#ffe07a', '#8ff2ff'][k % 3], spin: 2 });
    },
    next: () => after(n),
  };
}

/** The microphone on its cable: chest high (under it) or at the ankles (over it). */
function round(n: Npc, game: GameApi, songs: number): Move {
  const count = [1, 2, 3][songs];
  const every = [1.02, 0.94, 0.86][songs];
  return {
    id: `swing${songs}`, ask: () => (rigs.get(n)?.rounds[0] === 'hi' ? 'duck' : 'jump'), area: { shape: 'round', r: 3.4, along: true }, now: () => micNow(n, game, every), due: (_, t) => {
      const k = Math.max(0, Math.ceil(t / every - 0.5));
      const h = rigs.get(n)?.rounds[k];
      return h && game.fight.dist(n) < 3.7 ? { ask: h === 'hi' ? 'duck' : 'jump', left: (k + 0.5) * every - t } : null;
    }, wind: 0.86, strike: count * every + 0.12, recover: 0.95, cool: [0.8, 1.4], near: 0, far: 3.7,
    want: (_, d) => (phaseOf(n) !== songs ? 0 : d < 4.2 ? 2.6 : 0.4),
    start: () => {
      const g = rigs.get(n);
      if (!g) return;
      const first = game.rng() < 0.5;
      g.rounds = Array.from({ length: count }, (_, i) => ((i % 2 === 0) === first ? 'hi' : 'lo'));
      // the last song ends with the same one twice, now and then
      if (count === 3 && game.rng() < 0.5) g.rounds[2] = g.rounds[1];
      g.k = -1;
      call(n, game, g.rounds[0]);
      game.hint(g.rounds[0] === 'hi' ? 'singDuck' : 'singLow', g.rounds[0] === 'hi' ? '{run} + {hit} 숙이기' : '{jump} 점프', { dur: 3.4 });
    },
    ready: (_, q, dt) => {
      const g = rigs.get(n);
      if (!g) return;
      g.out = true;
      // small and fast over the head, then out
      g.a += dt * 11;
      g.r = 0.75 + q * 0.7;
      g.y = 2.0 + q * 0.12;
      if (Math.floor(q * 4) !== n.data.whir) {
        n.data.whir = Math.floor(q * 4);
        whoosh(n, game, 0.6);
      }
      // comes round from behind them
      if (q > 0.96) g.a = angleTo(n, game) + Math.PI * 1.02;
    },
    act: (_, q, dt, first) => {
      const g = rigs.get(n);
      if (!g) return;
      const t = q * (count * every + 0.12);
      if (first) {
        g.a = angleTo(n, game) + Math.PI;
        n.data.a0 = g.a;
      }
      const k = Math.min(count - 1, Math.floor(t / every));
      if (k !== g.k) {
        g.k = k;
        g.met = false;
        whoosh(n, game, 1);
        if (k > 0) call(n, game, g.rounds[k]);
      }
      const before = g.a;
      g.a = n.data.a0 + (t / every) * TAU;
      g.r += (3.25 - g.r) * (1 - Math.exp(-dt * 9));
      g.y += ((g.rounds[k] === 'hi' ? HI : LO) - g.y) * (1 - Math.exp(-dt * 13));
      n.data.sing = 0.15;
      // passing the player
      if (g.met || !game.player.room) return;
      const p = angleTo(n, game);
      let da = p - before;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (da < 0 || da > g.a - before + 0.12 || t < every * 0.25) return;
      g.met = true;
      const d = game.fight.dist(n);
      const { body } = game;
      const up = body.y - game.player.room.floorAt(body.pos.x, body.pos.y);
      if (d > g.r + 0.35) return;
      const under = g.rounds[k] === 'hi' ? body.move === 'slide' || up > 1.5 : up > 0.24 || body.move === 'hang';
      if (under) {
        game.fx.pop('휙', game.headPos(null).add(new THREE.Vector3(0, 0.2, 0)), 'small', 0.9);
        return;
      }
      game.fight.tryHit(n, g.r + 0.5, 12, 6, { round: true, high: 3, again: true });
      game.audio.clang(0.8);
      game.fx.pop('마이크', game.headPos(null), 'hit', 1);
    },
    end: () => {
      const g = rigs.get(n);
      if (g) g.out = false;
    },
    next: () => after(n),
  };
}

function call(n: Npc, game: GameApi, h: 'hi' | 'lo'): void {
  const word = h === 'hi' ? '숙여' : '뛰어';
  game.fx.pop(word, game.headPos(n).add(new THREE.Vector3(0, 0.5, 0)), 'strike', 1.15);
  const v = 0.26 * loud(game, n, 30);
  // two syllables: down for one, up for the other
  sing(game, pan(game, n), h === 'hi' ? 392 : 330, 0.15, v, { vib: 0 });
  sing(game, pan(game, n), h === 'hi' ? 262 : 494, 0.24, v, { delay: 0.16, vib: 0.01 });
}
function whoosh(n: Npc, game: GameApi, k: number): void {
  if (loud(game, n, 20) < 0.03) return;
  game.audio.synth('micWhoosh', (s) => s.sweep(0.42, 320, 1100, 1.4, 0.34 * k * loud(game, n, 20), 0, 0.55), pan(game, n));
}
/** The microphone is nearly round to the player: under it or over it. */
function micNow(n: Npc, game: GameApi, every: number): Ask | null {
  const g = rigs.get(n);
  if (!g || g.met || game.fight.dist(n) > g.r + 0.6) return null;
  let da = angleTo(n, game) - g.a;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  if (da < 0) da += TAU;
  return (da / TAU) * every < 0.3 ? (g.rounds[Math.max(0, g.k)] === 'hi' ? 'duck' : 'jump') : null;
}
/** The way to the player as an angle in their own space (0 = ahead). */
function angleTo(n: Npc, game: GameApi): number {
  return Math.atan2(game.player.pos.x - n.pos.x, game.player.pos.y - n.pos.y) - n.yaw;
}

export const singer: VillainDef = {
  name: STARS.singer.name,
  page: '한 곡만 더가 열 곡째다. 뛰어 하면 뛰고 숙여 하면 숙인다. 간주 때는 숨이 차서 아무것도 못 막는다. 100점이 나와도 안 끝난다',
  style: 'noise',
  busy: true,
  lines: ['한 곡만 더'],
  arm: { hp: 45, guard: true, ring: 3.4, sight: 12, speedK: 2.2 },
  look: {
    outfit: 'suit', top: '#d93a92', bottom: '#2a2438', hairStyle: 'twoblock', hair: '#231d22', headband: '#ffd23f', shoes: '#f4f0e6', height: 1.12, width: 1.1, flushed: true, eyes: 0.72,
    wear: (t) => {
      // a jacket nobody would wear anywhere else
      const dot = shape('sequin', () => new THREE.OctahedronGeometry(0.016, 0));
      for (let i = 0; i < 46; i += 1) {
        const a = i * 2.4;
        const y = 0.56 + ((i * 0.618) % 1) * 0.44;
        const r = 0.212 - Math.max(0, y - 0.9) * 0.32;
        t.put(y < 0.7 ? 'hip' : 'chest', dot, ['#ffe08a', '#ffffff', '#ff9ede'][i % 3], Math.sin(a) * (r + 0.008) * t.w, y, Math.cos(a) * (r + 0.008) * 0.8 * t.w, { glow: 0.85, fine: i % 3 === 0 });
      }
      for (const s of ['L', 'R'] as const) for (let i = 0; i < 5; i += 1) t.put(`fa${s}`, dot, ['#ffe08a', '#ffffff'][i % 2], Math.sin(i * 1.3) * 0.075, 0.76 - i * 0.032, Math.cos(i * 1.3) * 0.075, { glow: 0.85, fine: true });
      const bow = shape('singerBow', () => softBox(0.12, 0.085, 0.04, 0.5, 10));
      for (const s of [1, -1]) t.put('chest', bow, '#ffd23f', s * 0.06, 1.055, t.front(0.13) + 0.014, { r: [0, 0, s * 0.35] });
    },
  },
  dress: (n) => {
    const group = new THREE.Group();
    const mic = makeProp('stageMic');
    mic.scale.setScalar(1.9);
    const line = new Hose(18, 5, () => '#20222c', 0.1);
    const swoosh = new THREE.Mesh(swooshShape(), swooshMat());
    swoosh.visible = false;
    group.add(mic, line.mesh, swoosh);
    n.person.root.add(group);
    const g: Rig = { group, mic, line, swoosh, a: 0, r: 0.6, y: 1.3, out: false, rounds: [], k: -1, met: false };
    rigs.set(n, g);
    n.data.phase = 0;
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const k = 1 - clamp01(n.person.flinch);
      const id = f.mv?.id ?? '';
      const on = f.state === 'wind' || f.state === 'strike';
      const beat = t * (Math.PI / beatOf(n));
      if (n.data.ears > 0) {
        // the loudspeaker howls
        const q = Math.sin(t * 40) * 0.012;
        p.to('chest', k, 0.42 + q, 0, 0);
        hand(p, 'L', k, 0.27, 1.4, 0.06, [1, 0.2, 0]);
        hand(p, 'R', k, -0.27, 1.4, 0.06, [-1, 0.2, 0]);
        return;
      }
      if (n.data.tired > 0) {
        // hands on the knees
        const w = Math.sin(t * 9) * 0.02;
        p.to('chest', k, 0.75 + w, 0, 0);
        hand(p, 'L', k, 0.16, 0.52, 0.34);
        hand(p, 'R', k, -0.16, 0.52, 0.34);
        p.add('head', -0.4 + w * 2);
        return;
      }
      if (on && id.startsWith('swing')) {
        const low = g.y < 0.8;
        p.to('chest', k, low ? 0.5 : -0.12, 0, 0);
        // the arm goes round with it
        hand(p, 'R', k, -0.16 + Math.sin(g.a) * 0.16, low ? 0.72 : 1.5, 0.12 + Math.cos(g.a) * 0.16, [-1, 0, 0]);
        hand(p, 'L', k, 0.44, 1.02, 0.1, [1, -0.6, 0]);
        return;
      }
      // the microphone at the mouth, a little finger away from it
      const face = id === 'face' ? s : 0;
      hand(p, 'R', k, -0.07, 1.14, 0.29 + face * 0.2, [-1, -0.25, 0.1]);
      if (id.startsWith('note') && on) {
        const q = Math.max(u, s);
        p.add('chest', -0.32 * q);
        p.add('head', -0.3 * q);
        hand(p, 'L', k * q, 0.5, 1.2 + Math.sin(t * 30) * 0.01, 0.05, [0.4, -1, 0]);
        return;
      }
      if (id === 'clap' && on) {
        const c = Math.abs(Math.sin(beat));
        hand(p, 'L', k, 0.05 + c * 0.24, 1.5, 0.2, [1, 0, 0]);
        hand(p, 'R', k, -0.05 - c * 0.24, 1.5, 0.2, [-1, 0, 0]);
        return;
      }
      // the other hand tells everybody how it feels
      const w = Math.sin(beat);
      hand(p, 'L', k, 0.36 + w * 0.06, 0.98 + Math.max(0, w) * 0.2, 0.24, [0.7, -1, -0.2]);
      p.add('chest', 0, w * 0.16, -w * 0.06);
      p.add('head', 0, 0, w * 0.1);
    };
  },
  tick: (n, game, dt) => {
    const g = rigs.get(n);
    const f = n.f;
    if (!g || !f) return;
    const show = shows.get(n);
    const gone = f.state === 'ko' || n.state === 'flying' || n.state === 'down';
    g.group.visible = !gone;
    n.data.tired = f.state === 'stagger' ? Math.max(0, (n.data.tired ?? 0) - dt) : 0;
    n.data.ears = f.state === 'stagger' ? Math.max(0, (n.data.ears ?? 0) - dt) : 0;
    n.data.score = Math.max(0, (n.data.score ?? 0) - dt);
    if (gone) return;
    if (f.state !== 'wind' && f.state !== 'strike') g.out = false;
    // ---- where the microphone is
    const p = n.person;
    if (g.out) {
      g.mic.position.set(Math.sin(g.a) * g.r, g.y, Math.cos(g.a) * g.r);
      g.mic.rotation.set(Math.PI / 2, 0, 0);
      g.mic.quaternion.setFromUnitVectors(UP, V.set(Math.sin(g.a), 0, Math.cos(g.a)));
      g.mic.scale.setScalar(2.9);
    } else {
      p.handR.updateWorldMatrix(true, false);
      V.setFromMatrixPosition(p.handR.matrixWorld);
      p.root.worldToLocal(V);
      g.mic.position.copy(V);
      g.mic.quaternion.setFromUnitVectors(UP, W.set(0.12, 0.62, -0.72).normalize());
      g.mic.position.addScaledVector(W, 0.06);
      g.mic.scale.setScalar(1.9);
      g.r = 0.6;
    }
    // ---- the cable: out to the microphone, or down to the floor and back to the box
    if (g.out) {
      p.handR.updateWorldMatrix(true, false);
      A.setFromMatrixPosition(p.handR.matrixWorld);
      p.root.worldToLocal(A);
      const lag = 0.5;
      g.line.set((u, out) => {
        const a = g.a - lag * Math.sin(u * Math.PI);
        out.set(THREE.MathUtils.lerp(A.x, Math.sin(a) * g.r, ease(u)), THREE.MathUtils.lerp(A.y, g.y, Math.sqrt(u)), THREE.MathUtils.lerp(A.z, Math.cos(a) * g.r, ease(u)));
        return 0.016;
      });
    } else {
      B.copy(show?.amp ?? spot(n, 0.8, 0.06, -1.6));
      p.root.worldToLocal(B);
      g.line.set((u, out) => {
        const q = ease(u);
        out.set(THREE.MathUtils.lerp(g.mic.position.x, B.x, q), Math.max(0.03, THREE.MathUtils.lerp(g.mic.position.y - 0.15, B.y, Math.min(1, u * 3.2)) - Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.12), THREE.MathUtils.lerp(g.mic.position.z, B.z, q) + Math.sin(u * 9) * 0.07 * u);
        return 0.015;
      });
    }
    const flying = g.out && f.state === 'strike';
    g.swoosh.visible = flying;
    if (flying) {
      g.swoosh.position.y = g.y;
      g.swoosh.rotation.y = g.a;
      g.swoosh.scale.set(g.r, 1, g.r);
      (g.swoosh.material as THREE.MeshBasicMaterial).color.set(g.rounds[Math.max(0, g.k)] === 'hi' ? '#ffb02e' : '#3fd8ff');
    }
    // ---- singing along
    n.data.sing = Math.max(0, (n.data.sing ?? 0) - dt);
    p.mouthOpen += ((n.data.sing > 0 ? 1 : 0.12) - p.mouthOpen) * (1 - Math.exp(-dt * 22));
    if (n.data.tired > 0) {
      p.sweatAmount = 1;
      n.data.puff = (n.data.puff ?? 0) - dt;
      if (n.data.puff <= 0) {
        n.data.puff = 0.5;
        const at = spot(n, 0, 1.15, 0.5);
        game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.sin(n.yaw) * 0.5, vz: Math.cos(n.yaw) * 0.5, vy: 0.1, life: 0.6, size: 0.14, grow: 1.2, color: '#e8ecf6' });
      }
    }
    if (!f.awake) mutter(n, game, dt, LINES.busy, 3.6, 18);
  },
  brain: (n, game, dt, d) => {
    const f = n.f!;
    const show = shows.get(n);
    if (!show?.stage) return false;
    const { player } = game;
    const turn = (rate: number): void => {
      let a = Math.atan2(player.pos.x - n.pos.x, player.pos.y - n.pos.y) - n.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      n.yaw += a * (1 - Math.exp(-dt * rate));
    };
    turn(5);
    n.person.walkAmount *= 0.85;
    if (n.data.score > 0) return true;
    // along the edge of the stage with whoever listens
    const [x0, x1, z0, z1] = show.stage;
    const tx = THREE.MathUtils.clamp(player.pos.x, x0, x1);
    const tz = THREE.MathUtils.clamp(player.pos.y, z0, z1);
    const dx = tx - n.pos.x;
    const dz = tz - n.pos.y;
    const l = Math.hypot(dx, dz);
    if (l > 0.35) {
      const v = Math.min(1.9, l * 2);
      n.pos.x += (dx / l) * v * dt;
      n.pos.y += (dz / l) * v * dt;
      n.person.walkAmount += (0.7 - n.person.walkAmount) * (1 - Math.exp(-dt * 8));
      n.person.walkPhase += dt * v * 3.4;
    }
    if (f.cool <= 0 && !player.down) {
      const ms = f.moves!;
      const w = ms.map((m) => (d > m.far + 0.4 ? 0 : (m.want?.(n, d) ?? 1) * (m.id === n.data.lastId?.toString() ? 0.2 : 1)));
      let q = game.rng() * w.reduce((s, v) => s + v, 0);
      const i = w.findIndex((v) => (q -= v) <= 0);
      if (i >= 0) game.fight.go(n, ms[i].id);
    }
    return true;
  },
  react: (b, n, game) => {
    const f = n.f!;
    if (n.data.score > 0) return 'block';
    const phase = phaseOf(n);
    if (phase >= 2) return null;
    const open = f.state === 'recover' || f.state === 'stagger';
    if (game.fight.blocks(n, b)) return null;
    const floor = f.max * (1 - (phase + 1) / 3);
    if (f.hp - b.dmg * (open ? 1.5 : 1) > floor) return null;
    // the song is over: the machine has the word
    f.hp = floor;
    n.data.phase = phase + 1;
    n.data.score = 3.1;
    n.data.did = 0;
    n.person.flash = 0.9;
    n.person.flinch = 1;
    f.push.set(b.dx * 4, b.dz * 4);
    game.fight.set(n, 'near');
    f.cool = 1.2;
    game.slowmo(0.4);
    shows.get(n)?.onScore?.(n, phase + 1);
    return 'hurt';
  },
  moves: (n, game) => [
    note(n, game, 0), note(n, game, 1), note(n, game, 2),
    round(n, game, 0), round(n, game, 1), round(n, game, 2),
    {
      id: 'face', wind: 0.56, strike: 0.28, recover: 1, cool: [0.8, 1.6], near: 0, far: 1.8, answer: 2.3,
      want: (_, d) => (d < 2.1 ? 2 : 0),
      start: () => game.say(n, pick(game, LINES.face), 1, 'loud'),
      act: (_, q, dt) => {
        n.data.sing = 0.1;
        if (game.fight.dist(n) > 1.2) game.fight.dashOn(n, 3, dt);
        if (q > 0.2 && game.fight.tryHit(n, 1.75, 10, 6)) {
          game.audio.clang(0.7);
          sing(game, pan(game, n), 700, 0.2, 0.2, { vib: 0.1 });
        }
      },
      next: () => after(n),
    },
    {
      id: 'clap', ask: 'side', area: null, wind: 0.7, strike: 2.1, recover: 0.4, cool: [0.6, 1.1], near: 0, far: 16,
      want: () => (shows.get(n)?.onClap && (n.data.clapped ?? -1) < phaseOf(n) ? 6 : 0),
      start: () => {
        n.data.clapped = phaseOf(n);
        game.say(n, pick(game, LINES.clap), 1.3, 'loud');
      },
      act: (_, q, __, first) => {
        if (first) shows.get(n)?.onClap?.(n);
        n.person.raise = Math.abs(Math.sin((q * 2.1 * Math.PI) / beatOf(n))) * 0.16;
      },
      end: () => {
        n.person.raise = 0;
      },
    },
    {
      id: 'breath', wind: 0.1, strike: 0.2, recover: 0.3, cool: [0.6, 1.1], near: 0, far: 20, silent: true, still: true,
      want: () => 0,
      act: () => {
        game.say(n, pick(game, LINES.tired), 1.8, 'loud');
        game.hint('singBreath', '지금 {hit}', { dur: 2.6 });
        game.fight.stun(n, 3, false);
        n.data.tired = 3;
      },
    },
  ],
  onKo: (n, game) => {
    const g = rigs.get(n);
    n.person.raise = 0;
    if (g) {
      // it goes further than they do
      const at = new THREE.Vector3();
      g.mic.getWorldPosition(at);
      game.scene.add(g.mic);
      g.mic.position.copy(at);
      lose(n, game, g.mic, { up: 7, away: 3, rest: 0.08, flat: [Math.PI / 2, 0], stay: 16, sound: () => {
        game.audio.clang(0.9);
        game.audio.synth('feedback', (s) => {
          s.tone(1900, 0.7, 'sine', 0.12, 2300);
          s.tone(2850, 0.5, 'sine', 0.05, 3300);
        });
      } });
      g.group.visible = false;
    }
    shows.get(n)?.onEnd?.(n);
  },
};

const UP = new THREE.Vector3(0, 1, 0);
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
