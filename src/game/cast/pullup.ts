import { light } from '../Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import type { Rail } from '../../world/Rooms';
import type { VillainDef } from './def';
import { clamp01, ease, hand, loud, near, pan, sign, spot, turnTo, walkTo } from './kit';

/**
 * 손잡이 턱걸이. Two straps, one training plan, everybody else stands. Up there a kick does not reach them:
 * jump, hang and use both feet, send something up, or wait until the arms give up.
 */
const ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
const count = (k: number): string => (TENS[Math.floor(k / 10) % 10] + ONES[k % 10]) || '백';

/** The bar over their side of the room, if there is one. */
function bar(n: Npc): Rail | null {
  let best: Rail | null = null;
  let d = 1.7;
  for (const r of n.room.rails ?? []) {
    const e = Math.abs(r.z0 - n.pos.y);
    if (Math.abs(r.z0 - r.z1) > 0.1 || n.pos.x < r.x0 - 0.6 || n.pos.x > r.x1 + 0.6 || e >= d) continue;
    d = e;
    best = r;
  }
  return best;
}
/** Up on the straps right now. */
const hangs = (n: Npc): boolean => (n.data.up ?? 0) > 0.5;

export const pullup: VillainDef = {
  name: '손잡이 턱걸이',
  page: '손잡이 두 개에 한 명이라 나머지는 서서 간다. 매달려 있으면 발이 안 닿으니까 뛰어서 차거나, 팔에 힘 빠질 때까지 기다린다',
  style: 'swing',
  busy: true,
  lines: ['지금 몇 갠지 까먹었잖아요', '여기 봉이 좋더라고요', '헬스장보다 싸요'],
  arm: { hp: 4, ring: 2.2 },
  look: {
    outfit: 'casual', top: '#b4f02c', bottom: '#23262f', hairStyle: 'short', hair: '#1d1a1f', shoes: '#ff5a2a', height: 1.02, width: 1.2, skin: '#dba277', bare: 'arms', shorts: true, headband: '#e6322c', gloves: '#23262f', socks: '#fbfaf4',
    wear: (t) => {
      // arms from the gym, and a towel to show for it
      const ball = shape('muscle', () => new THREE.SphereGeometry(0.1, 14, 10));
      for (const s of ['L', 'R'] as const) {
        const q = s === 'L' ? 1 : -1;
        t.put(`ua${s}`, ball, '#dba277', q * 0.012, 0.965, 0, { s: [1.05, 1.0, 1.1] });
        t.put(`ua${s}`, ball, '#dba277', 0, 0.87, 0.012, { s: [0.92, 1.05, 1.0] });
        t.put(`fa${s}`, ball, '#dba277', 0, 0.72, 0, { s: [0.78, 0.9, 0.82] });
        // shoulders out to here
        t.put('chest', ball, '#dba277', q * 0.17, 1.03, 0, { s: [1.0, 0.75, 0.95] });
      }
      t.put('chest', shape('gymTowel', () => new THREE.TorusGeometry(0.155, 0.045, 10, 24, Math.PI * 1.25).rotateX(Math.PI / 2 + 0.25).rotateY(-Math.PI * 0.625 - Math.PI / 2)), '#fbfaf4', 0, 1.1, 0);
      for (const q of [1, -1]) t.put('chest', shape('gymTowelEnd', () => new THREE.CapsuleGeometry(0.045, 0.16, 4, 10)), '#fbfaf4', q * 0.14, 1.0, t.front(0.19), { r: [-0.2, 0, q * 0.1], s: [1, 0.8, 0.55] });
    },
  },
  dress: (n, game) => {
    // what every such shirt says
    const print = sign('3대 500', 0.3, 0.13, { bg: '#23262f', ink: '#ffe14a' });
    const h = n.person.look.height;
    print.position.set(0, (0.86 - 0.68) * h, 0.222 * n.person.look.width * 0.86);
    print.rotation.x = -0.05;
    n.person.chest.add(print);
    n.data.k = 14 + Math.floor(game.rng() * 60);
    n.data.q = game.rng();
    n.data.left = 9;
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const up = n.data.up ?? 0;
      const tired = (n.data.tired ?? 0) > 0;
      const id = f.mv?.id;
      n.person.turn.x = 0;
      if (tired) {
        // hands on the knees
        p.to('chest', 1, 0.75 + Math.sin(t * 7) * 0.08, 0, 0);
        p.add('head', -0.35, 0, 0);
        hand(p, 'L', 1, 0.17, 0.72, 0.24);
        hand(p, 'R', 1, -0.17, 0.72, 0.24);
        n.person.mouthOpen = 0.5 + Math.sin(t * 7) * 0.3;
        return;
      }
      n.person.mouthOpen = up > 0.5 ? 0.15 + 0.3 * n.data.pull : 0;
      const r = up > 0.05 ? bar(n) : null;
      if (r) {
        const h = n.person.look.height;
        const c = Math.cos(n.yaw);
        const q = Math.sin(n.yaw);
        const dz = r.z0 - n.pos.y;
        const y = (r.y + 0.02 - n.room.floorAt(n.pos.x, n.pos.y) - n.lift) / h;
        // the strap that is further to their left goes to the left hand
        const e = c >= 0 ? 1 : -1;
        for (const side of ['L', 'R'] as const) {
          const dx = (side === 'L' ? 1 : -1) * e * 0.26;
          hand(p, side, up, (dx * c - dz * q) / h, y, (dx * q + dz * c) / h, [side === 'L' ? 1 : -1, -0.2, 0.25]);
        }
      } else {
        const w = Math.sin(t * 9) * 0.03;
        hand(p, 'L', 0.8, 0.2, 1.02 + w, 0.3);
        hand(p, 'R', 0.8, -0.2, 1.02 - w, 0.3);
      }
      const kick = id === 'kick' && (f.state === 'wind' || f.state === 'strike');
      if (kick) {
        const out = f.state === 'strike' ? 1 : 0;
        n.person.turn.x = out ? -0.55 : 0.3 * u;
        for (const side of ['L', 'R'] as const) {
          const q = side === 'L' ? 1 : -1;
          p.to(`th${side}`, 1, out ? -1.35 : 0.5 * u, 0, q * 0.04);
          p.to(`sh${side}`, 1, out ? 0.02 : 1.6 * u, 0, 0);
          p.to(`ft${side}`, 1, out ? -0.5 : 0.3, 0, 0);
        }
      } else if (up > 0.05) {
        for (const side of ['L', 'R'] as const) {
          const q = side === 'L' ? 1 : -1;
          p.to(`th${side}`, up, -0.12 - 0.25 * n.data.pull, 0, q * -0.03);
          p.to(`sh${side}`, up, 1.35, 0, q * -0.12);
        }
        p.add('head', -0.25 * n.data.pull, 0, 0);
      }
      void s;
    };
  },
  react: (b, n, game) => {
    if (!hangs(n) || n.state !== 'stand') return null;
    if (light(b.kind) || b.kind === 'spin' || b.kind === 'slide' || b.kind === 'thrown') {
      game.hint('pullup', '{jump} + {hit}', { dur: 4 });
      n.person.flinch = 0.1;
      return 'block';
    }
    // off the bar, whatever is left of them
    n.f!.hp -= b.dmg;
    n.data.up = 0;
    n.data.fell = 1;
    return n.f!.hp <= 0.3 ? 'ko' : 'trip';
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f || f.state === 'ko') return;
    const d = n.data;
    d.tired = Math.max(0, (d.tired ?? 0) - dt);
    d.pull ??= 0;
    const r = bar(n);
    const z = r ? Math.sign(r.z0) * (Math.abs(r.z0) - 0.24) : 0;
    const on = r !== null && n.state === 'stand' && d.tired <= 0 && f.state !== 'stagger' && f.mv?.id !== 'burpee' && Math.abs(n.pos.y - z) < 0.3 && (!f.awake || f.state !== 'idle');
    d.up = on ? Math.min(1, (d.up ?? 0) + dt * 3.4) : Math.max(0, (d.up ?? 0) - dt * 7);
    if (n.state !== 'stand') {
      d.up = 0;
      return;
    }
    if (f.state === 'strike' && !on) return; // a move of its own has the feet
    const h = r ? r.y - n.room.floorAt(n.pos.x, n.pos.y) - 1.43 * n.person.look.height : 0;
    n.lift = ease(d.up) * (h + 0.24 * d.pull);
    if (!on) {
      if (d.fell && f.state === 'near') {
        d.fell = 0;
        d.k = 0;
        d.left = 9;
        game.say(n, '다시 하나부터', 1.4, 'loud');
      }
      return;
    }
    if (!f.awake) turnTo(n, r!.z0 > 0 ? Math.PI : 0, dt, 6);
    if (f.state !== 'near' && f.state !== 'idle') return;
    // up … and down
    const was = d.q;
    d.q = (d.q + dt * (f.awake ? 0.75 : 0.5)) % 1;
    d.pull = d.q < 0.35 ? ease(d.q / 0.35) : d.q < 0.45 ? 1 : 1 - ease((d.q - 0.45) / 0.55);
    if (was < 0.35 && d.q >= 0.35) {
      d.k += 1;
      const v = loud(game, n, 9);
      if (v > 0.1) {
        game.fx.pop(count(d.k), game.headPos(n).add(new THREE.Vector3(0, 0.12, 0)), 'small', 0.8);
        game.audio.synth('strapCreak', (s) => {
          s.sweep(0.16, 260, 420, 6, 0.16 * v);
          s.noise(0.1, 700, 1, 0.12 * v, 'bandpass', 0.05);
        }, pan(game, n));
      }
      const at = spot(n, (game.rng() - 0.5) * 0.3, 1.5, 0.24);
      game.fight.motes.icon('drop', at.x, at.y, at.z, { vy: 0.5, vx: (game.rng() - 0.5) * 0.8, g: 5, life: 0.6, size: 0.09, color: '#9fe4ff' });
      if (f.awake) {
        d.left -= 1;
        if (d.left <= 0) {
          // that was it
          d.left = 9;
          d.tired = 3;
          d.up = 0;
          game.say(n, '아 팔에 힘이', 1.6, 'loud');
          game.fight.stun(n, 3, false);
          game.audio.wallThud(0.5);
        }
      }
    }
  },
  brain: (n, game, dt, d) => {
    const f = n.f!;
    const r = bar(n);
    if (!r || n.data.tired > 0) return false;
    const z = Math.sign(r.z0) * (Math.abs(r.z0) - 0.24);
    if (!hangs(n) && Math.abs(n.pos.y - z) > 0.12) {
      // back to the straps
      walkTo(n, THREE.MathUtils.clamp(n.pos.x, r.x0 + 0.4, r.x1 - 0.4), z, 2.6, dt);
      return true;
    }
    n.person.walkAmount *= 0.7;
    n.pos.y += (z - n.pos.y) * (1 - Math.exp(-dt * 10));
    // strap by strap toward the player, only while pulling through
    const p = game.player.pos;
    const gap = p.x - n.pos.x;
    if (Math.abs(gap) > 1.1 && n.data.q < 0.5) n.pos.x = THREE.MathUtils.clamp(n.pos.x + Math.sign(gap) * dt * 2.6, r.x0 + 0.3, r.x1 - 0.3);
    if (d < 4.5) turnTo(n, Math.atan2(p.x - n.pos.x, p.y - n.pos.y), dt, 8);
    if (d < 2.35 && f.cool <= 0 && hangs(n)) game.fight.go(n, 'kick');
    return true;
  },
  moves: (n, game) => [
    {
      id: 'kick', wind: 0.62, strike: 0.42, recover: 0.7, cool: [1.4, 2.4], near: 0, far: 2.3, answer: 2.5,
      act: (_, q, dt, first) => {
        const up = hangs(n);
        if (first) game.audio.throwWhoosh(0.8);
        // out on the straps and back again
        const v = q < 0.45 ? 3.4 : up ? -2.8 : 0;
        const f = n.f!;
        n.pos.x += f.dx * v * dt;
        n.pos.y += f.dz * v * dt;
        if (!up) n.lift = Math.sin(clamp01(q) * Math.PI) * 0.45;
        if (q < 0.6 && game.fight.tryHit(n, 1.5, 13, 9, { high: 1.9 })) game.fx.pop('뻥', game.headPos(null), 'hit', 1.05);
      },
      end: () => {
        if (!hangs(n)) n.lift = 0;
      },
    },
    {
      id: 'burpee', ask: 'jump', wind: 0.7, strike: 0.5, recover: 1.0, cool: [2.2, 3.2], near: 0, far: 5,
      want: () => (hangs(n) ? 0 : 0.8),
      start: () => game.say(n, '버피 하나', 1, 'loud'),
      ready: (_, q) => {
        n.person.raise = -0.2 * q;
      },
      act: (_, q) => {
        n.person.raise = 0;
        n.lift = Math.sin(clamp01(q * 1.25) * Math.PI) * 0.6;
        if (q > 0.8 && !n.data.boom) {
          n.data.boom = 1;
          n.lift = 0;
          game.fight.shock(n, 6, 5, 10 * n.f!.dmgK * game.fight.dmgK, '#b4f02c');
          game.audio.wallThud(0.9);
          if (near(game, n) < 6) game.feel.addTrauma(0.25);
        }
      },
      end: () => {
        n.data.boom = 0;
        n.lift = 0;
      },
    },
  ],
  onKo: (n) => {
    n.data.up = 0;
    n.lift = 0;
    n.person.raise = 0;
    n.person.turn.x = 0;
    n.person.mouthOpen = 0;
  },
};
