import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, lose, loud, pan, rings, spot, TAU } from './kit';
import { part } from './robin';

/**
 * 7인석의 엘리자베스. Seven seats, one person and a pillow. Does not like to be woken.
 *  pillow  down on the head: can be answered
 *  snore   waves along the floor, one after the other
 *  roll    a whole sleeping body down the aisle, from bench to bench: only over it, or up on a strap
 *  toss    pillows, and feathers everywhere
 */
declare module '../../entities/Props' {
  interface PropNames {
    bigPillow: 1;
  }
}
defineProp('bigPillow', (k, at) => {
  k.add(softBox(0.62, 0.42, 0.2, 0.62, 20), '#fff6ea', at(0, 0, 0));
  for (let i = -2; i <= 2; i += 1) k.add(softBox(0.05, 0.39 - Math.abs(i) * 0.02, 0.216 - Math.abs(i) * 0.012, 0.3, 10), '#a48dff', at(i * 0.115, 0, 0));
});

interface Kit {
  pillow: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
export const bedKit = (n: Npc): Kit | undefined => kits.get(n);

/** 드르렁. */
export function snore(game: GameApi, n: Npc, v = 1): void {
  const k = loud(game, n, 26) * v;
  game.audio.synth('snore', (s) => {
    for (let i = 0; i < 13; i += 1) s.noise(0.05, 170 + i * 9, 2.4, 0.5 * k, 'bandpass', i * 0.052);
    s.tone(74, 0.7, 'sawtooth', 0.13 * k, 96);
    s.sweep(0.6, 500, 900, 3, 0.1 * k, 0.75, 0.4);
  }, pan(game, n));
}
export function feathers(game: GameApi, at: THREE.Vector3, c = 14): void {
  for (let i = 0; i < c; i += 1) {
    const a = game.rng() * TAU;
    const v = 0.6 + game.rng() * 2;
    game.fight.motes.icon('feather', at.x, at.y, at.z, { vx: Math.cos(a) * v, vy: 1 + game.rng() * 1.8, vz: Math.sin(a) * v, g: 1.6, drag: 2.2, life: 1.1 + game.rng() * 0.7, size: 0.09 + game.rng() * 0.05, color: '#fffaf0', spin: 3 });
  }
}

export const elizabeth: VillainDef = {
  name: STARS.bed.name,
  page: '일곱 자리를 혼자 쓴다. 깨우면 화낸다. 베개는 반격하고, 코 고는 소리는 뛰어넘는다. 통로를 통째로 굴러오면 뛰거나 매달리는 수밖에 없다',
  style: 'swing',
  busy: true,
  lines: ['5분만', '여기 제 자리예요'],
  arm: { hp: 44, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#f6d6ba', outfit: 'casual', top: '#c9b8ff', bottom: '#c9b8ff', hairStyle: 'long', hair: '#4a3020', slippers: '#ff9ac0', socks: '#fffaf0', height: 1.05, width: 1.1, eyes: 0.5, darkCircles: true,
    wear: (t) => {
      // the mask for sleeping, pushed up, and a cap with a bobble
      const m = shape('sleepMask', () => softBox(0.34, 0.12, 0.06, 0.6, 14));
      t.put('head', m, '#3b2f6b', 0, 1.385 + 0.17, 0.2, { r: [-0.6, 0, 0] });
      for (const s of [1, -1]) t.put('head', shape('maskLash', () => new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI)), '#ffe27a', s * 0.08, 1.385 + 0.18, 0.232, { r: [-0.6, 0, Math.PI] });
      t.put('head', shape('nightCap', () => new THREE.ConeGeometry(0.27, 0.42, 20)), '#8f7bff', 0, 1.78, -0.06, { r: [-0.5, 0, 0.2] });
      t.put('head', shape('capEdge', () => new THREE.TorusGeometry(0.25, 0.04, 10, 24)), '#fffdf5', 0, 1.585, 0.0, { r: [Math.PI / 2 - 0.35, 0, 0.1] });
      t.put('head', shape('bobble', () => new THREE.SphereGeometry(0.07, 12, 9)), '#fffdf5', -0.05, 1.96, -0.17);
      const dot = shape('pjDot', () => new THREE.SphereGeometry(0.026, 7, 5));
      for (const [x, y] of [[0.08, 0.98], [-0.09, 0.92], [0.02, 0.84], [0.12, 0.8], [-0.12, 0.78]] as const) t.put('chest', dot, '#ffe27a', x, y, t.front(0.215) - Math.abs(x) * 0.25, { s: [1, 1, 0.4], fine: true });
    },
  },
  dress: (n) => {
    const pillow = makeProp('bigPillow');
    pillow.scale.setScalar(1.2);
    n.person.chest.add(pillow);
    pillow.position.set(0, 0.15, 0.4);
    kits.set(n, { pillow });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const id = f.mv?.id;
      const act = f.state === 'wind' || f.state === 'strike';
      const wind = f.state === 'wind';
      const calm = clamp01(1 - n.person.flinch);
      if (act && id?.startsWith('pillow')) {
        const q = wind ? ease(clamp01(u * 1.2)) : 0;
        hand(p, 'L', 1, 0.24, 1.0 + q * 0.46 - s * 0.16, 0.4 - q * 0.42 + s * 0.05);
        hand(p, 'R', 1, -0.24, 1.0 + q * 0.46 - s * 0.16, 0.4 - q * 0.42 + s * 0.05);
        p.to('chest', 1, -0.4 * q + 0.6 * s, 0, 0);
        return;
      }
      if (act && id === 'snore') {
        // asleep on their feet, over backwards and forwards again
        const w = Math.sin(t * 4.2);
        p.to('chest', 1, -0.18 + w * 0.12, 0, Math.sin(t * 2.1) * 0.12);
        p.to('head', 1, -0.5 + w * 0.2, 0, 0.2);
        hand(p, 'L', 1, 0.2, 0.92, 0.36);
        hand(p, 'R', 1, -0.2, 0.92, 0.36);
        return;
      }
      if (act && id === 'roll') {
        const q = wind ? u : 1;
        hand(p, 'L', q, 0.2, 0.95, 0.34);
        hand(p, 'R', q, -0.2, 0.95, 0.34);
        foot(p, 'L', q, 0.09, 0.1, 0.02);
        foot(p, 'R', q, -0.09, 0.1, 0.02);
        return;
      }
      if (act && id === 'toss') {
        if (wind) hand(p, 'R', clamp01(u * 1.3), -0.3, 1.4, -0.14, [-1, 0.4, -0.3]);
        else hand(p, 'R', 1, -0.04, 1.02, 0.46);
        hand(p, 'L', 1, 0.19, 0.92, 0.42);
        p.to('chest', 1, wind ? -0.2 * u : 0.35, 0, 0);
        return;
      }
      if (n.data.bed) {
        // both hands under the cheek
        hand(p, 'L', 1, 0.05, 1.12, 0.3);
        hand(p, 'R', 1, -0.12, 1.12, 0.26);
        p.to('chest', 1, 0.08 + Math.sin(t * 2.2) * 0.03, 0, 0);
        return;
      }
      // hugs it, sways
      hand(p, 'L', calm, 0.17, 0.9, 0.52);
      hand(p, 'R', calm, -0.17, 0.9, 0.52);
      p.add('chest', 0.04, 0, Math.sin(t * 1.5) * 0.07);
      p.add('head', 0.1 + Math.sin(t * 0.9) * 0.08, 0, 0.14 + Math.sin(t * 1.5) * 0.08);
    };
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    if (f.awake) game.boss(STARS.bed.name, Math.max(0.012, f.hp / f.max));
    const id = f.mv?.id;
    const act = f.state === 'wind' || f.state === 'strike';
    const u = n.person.windup;
    const s = n.person.strike;
    let [y, z, r] = [0.16, 0.4, 0];
    if (act && id?.startsWith('pillow')) [y, z, r] = f.state === 'wind' ? [0.2 + ease(clamp01(u * 1.2)) * 0.62, 0.4 - u * 0.5, -0.9 * u] : [0.3 - s * 0.05, 0.62, 1.1];
    const e = 1 - Math.exp(-dt * 16);
    k.pillow.position.y += (y - k.pillow.position.y) * e;
    k.pillow.position.z += (z - k.pillow.position.z) * e;
    k.pillow.rotation.x += (r - k.pillow.rotation.x) * e;
    k.pillow.position.x = 0;
    k.pillow.rotation.y = 0;
    if (n.data.bed) {
      // where a pillow belongs
      k.pillow.position.set(-0.3, 0.74, 0);
      k.pillow.rotation.set(0, Math.PI / 2, 0);
    }
    // over on the side for the roll
    const lie = n.data.bed ? 1 : act && id === 'roll' ? (f.state === 'wind' ? ease(clamp01(u)) : 1) : 0;
    n.data.lie = (n.data.lie ?? 0) + (lie - (n.data.lie ?? 0)) * (1 - Math.exp(-dt * 12));
    const l = n.data.lie;
    if (l > 0.01) {
      n.person.turn.set((n.data.spin ?? 0) * l, 0, (Math.PI / 2) * l);
      n.person.raise = (n.data.bed ? n.data.bed - 0.4 : -0.42) * l;
    } else if (n.data.was) {
      n.person.turn.set(0, 0, 0);
      n.person.raise = 0;
    }
    n.data.was = l > 0.01 ? 1 : 0;
    n.person.lidOpen = n.data.bed || (act && (id === 'snore' || id === 'roll')) ? 0 : 1;
  },
  moves: (n, game) => {
    const slam = (reach: number, dash: number) => (_: Npc, q: number, dt: number, first: boolean): void => {
      if (first) game.audio.throwWhoosh(1);
      game.fight.dashOn(n, dash, dt);
      if (q <= 0.3 || !game.fight.tryHit(n, reach, 12, 8)) return;
      game.audio.puff();
      game.fx.pop('퍼억', game.headPos(null), 'hit', 1.2);
      feathers(game, spot(n, 0, 1.0, 1.1), 18);
    };
    return [
      {
        id: 'pillow', wind: 0.72, strike: 0.26, recover: 1.0, cool: [0.8, 1.6], near: 0, far: 2.1, answer: 2.6, area: { shape: 'fan', r: 2.4, w: 0.7 },
        want: () => 2,
        act: slam(2.3, 2.4),
        end: () => feathers(game, spot(n, 0, 0.7, 0.8), 6),
        next: () => (part(n) === 3 && game.rng() < 0.5 ? 'pillow2' : null),
      },
      {
        id: 'pillow2', wind: 0.5, strike: 0.26, recover: 1.1, cool: [0.8, 1.6], near: 0, far: 2.4, answer: 2.7, area: { shape: 'fan', r: 2.6, w: 0.7 },
        want: () => 0,
        act: slam(2.4, 3.4),
        end: () => feathers(game, spot(n, 0, 0.7, 0.8), 6),
      },
      {
        id: 'snore', ask: 'jump', wind: 0.9, strike: 2.5, recover: 1.0, cool: [1.2, 2.2], near: 1.6, far: 8,
        due: (_, t) => rings(n, game, t, 0, part(n) === 1 ? 1.25 : 0.834, part(n) === 1 ? 2 : 3, 5.2),
        want: () => 1.3,
        start: () => {
          game.say(n, '드르렁', 1.6, 'loud');
          snore(game, n, 0.7);
        },
        act: (_, q) => {
          const f = n.f!;
          const c = part(n) === 1 ? 2 : 3;
          const i = Math.floor(q * c);
          if (i < f.shots - 1 || f.shots > c) return;
          f.shots += 1;
          snore(game, n);
          game.fight.shock(n, 10, 5.2, 8 * f.dmgK * game.fight.dmgK, ['#b9a6ff', '#ffe27a', '#ff9ac0'][i % 3]);
          const at = game.headPos(n);
          for (let j = 0; j < 3; j += 1) game.later(j * 130, () => game.fx.pop('Z', at.clone().add(new THREE.Vector3(j * 0.12, j * 0.16, 0)), 'small', 1 + j * 0.25));
          game.feel.addTrauma(0.15);
        },
      },
      {
        id: 'roll', ask: () => (game.player.room.rails?.length ? 'hang' : 'jump'), area: { shape: 'lane', r: 12, w: 1.4 }, wind: 1.15, strike: 2.0, recover: 1.5, cool: [1.4, 2.4], near: 2.4, far: 11,
        want: () => (part(n) > 1 ? 1.8 : 0.9),
        start: () => {
          n.data.spin = 0;
          game.say(n, '자리 좀 넓게 쓸게요', 1.5, 'loud');
        },
        act: (_, q, dt, first) => {
          const f = n.f!;
          if (first) n.data.rum = 0;
          const v = 5.6 * Math.min(1, 0.3 + q * 5);
          n.data.spin += (dt * v) / 0.3;
          n.data.rum -= dt;
          if (n.data.rum <= 0) {
            n.data.rum = 0.24;
            game.audio.synth('bodyRoll', (s) => s.noise(0.2, 130, 1, 0.55 * loud(game, n, 18), 'lowpass'));
            game.fx.landDust(spot(n, 0, 0.05, 0.2), 5, 2);
            feathers(game, spot(n, 0, 0.4, 0), 2);
          }
          game.fight.bowl(n, 1.1, 3);
          if (game.fight.tryHit(n, 0.75, 15, 8, { round: true, high: 0.34, under: true })) game.fx.pop('데구르르', game.headPos(null), 'hit', 1.1);
          const go = game.fight.dashOn(n, v, dt);
          n.person.walkAmount = 0;
          if (go) return undefined;
          game.audio.wallThud(1.1);
          game.feel.addTrauma(0.3);
          game.fight.stun(n, 2.4);
          game.say(n, '벽이 왜 여기', 1.4, 'loud');
          f.push.set(-f.dx * 2, -f.dz * 2);
          return true;
        },
      },
      {
        id: 'toss', ask: 'back', wind: 0.7, strike: 0.9, recover: 0.8, cool: [1, 1.8], near: 2.6, far: 9,
        want: () => (part(n) > 1 ? 1 : 0.5),
        act: (_, q, dt) => {
          const f = n.f!;
          game.fight.aimAt(n, dt, 9);
          const i = Math.floor(q * 2);
          if (i < f.shots - 1 || f.shots > 2) return;
          f.shots += 1;
          game.fight.fire(n, {
            prop: 'bigPillow', dmg: 9, scale: 1.1, speed: 9, spin: [3, 5, 8], r: 0.55, spread: i ? 0.05 : -0.05,
            onHit: (s) => {
              feathers(game, s.pos, 20);
              game.audio.puff();
            },
            onLand: (s) => feathers(game, s.pos, 10),
          });
        },
      },
    ];
  },
  onKo: (n, game) => {
    game.boss('', null);
    const k = kits.get(n);
    n.person.turn.set(0, 0, 0);
    n.person.raise = 0;
    if (!k?.pillow.parent) return;
    feathers(game, spot(n, 0, 1, 0.4), 30);
    lose(n, game, k.pillow, { up: 5, away: 1.2, rest: 0.1, flat: [Math.PI / 2, 0], stay: 20, sound: () => game.audio.puff() });
  },
};
