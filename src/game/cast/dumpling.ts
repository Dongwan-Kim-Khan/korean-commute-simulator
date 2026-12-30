import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { VillainDef } from './def';
import { clamp01, hand, lose, loud, mutter, pan, spot } from './kit';

/**
 * 지하철에서 만두. Three storeys of bamboo steamer in the arm and the whole carriage smells of it.
 * The steam costs health. A hot one that comes back lands in the mouth it was meant for.
 */
declare module '../../entities/Props' {
  interface PropNames {
    mandu: 1;
    steamer: 1;
    steamerLid: 1;
    chopsticks: 1;
  }
}
defineProp('mandu', (k, at) => {
  k.add(new THREE.SphereGeometry(0.075, 16, 12), '#fff2da', at(0, 0, 0, 1.12, 0.8, 1.12));
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    k.add(new THREE.CapsuleGeometry(0.009, 0.05, 2, 6), '#ecd8b4', at(Math.cos(a) * 0.03, 0.05, Math.sin(a) * 0.03, 1, 1, 1, Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95));
  }
  k.add(new THREE.SphereGeometry(0.02, 8, 6), '#ecd8b4', at(0, 0.068, 0));
});
defineProp('steamer', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.25, 0.25, 0.13, 26, 1, true), '#d9a55a', at(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 24), '#f3dfae', at(0, 0.01, 0));
  for (const y of [-0.055, 0.055]) k.add(new THREE.TorusGeometry(0.25, 0.013, 6, 26), '#a8702f', at(0, y, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.245, 0.245, 0.01, 24), '#a8702f', at(0, -0.06, 0));
});
defineProp('steamerLid', (k, at) => {
  k.add(new THREE.SphereGeometry(0.26, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e6b76c', at(0, 0, 0, 1, 0.34, 1));
  for (const r of [0.255, 0.16]) k.add(new THREE.TorusGeometry(r, 0.012, 6, 26), '#a8702f', at(0, r > 0.2 ? 0 : 0.07, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.TorusGeometry(0.035, 0.012, 6, 12), '#a8702f', at(0, 0.1, 0));
});
defineProp('chopsticks', (k, at) => {
  for (const s of [1, -1]) k.add(new THREE.CylinderGeometry(0.008, 0.005, 0.36, 6), '#7d2f1f', at(s * 0.014, 0, 0.13, 1, 1, 1, Math.PI / 2, 0, s * 0.03));
});

interface Kit {
  stack: THREE.Group;
  lid: THREE.Object3D;
  tiers: THREE.Object3D[];
  bite: THREE.Object3D;
}
const kits = new WeakMap<Npc, Kit>();
const HOT = ['앗 뜨거', '아 뜨거 뜨거', '혀 데었다'];

export const dumpling: VillainDef = {
  name: '지하철에서 만두',
  page: '한 칸이 전부 만두 가게가 된다. 김 속에 서 있으면 숨이 막힌다. 던진 만두를 차 주면 주인 입으로 들어간다',
  style: 'throw',
  busy: true,
  lines: ['저녁을 못 먹어서요', '하나 드실래요', '식으면 맛없어요'],
  arm: { hp: 5, ring: 4.4, speedK: 0.85 },
  look: {
    outfit: 'padding', top: '#f0a02c', bottom: '#3f3a4c', hairStyle: 'short', hair: '#2a2221', shoes: '#fbf6ea', height: 0.98, width: 1.2, eyes: 0.8,
    wear: (t) => {
      // a napkin tucked into the collar, and both cheeks full
      t.put('chest', shape('bib', () => softBox(0.27, 0.32, 0.03, 0.45, 14)), '#fffdf5', 0, 0.94, t.front(0.285), { r: [-0.16, 0, 0] });
      t.put('chest', shape('bibSpot', () => new THREE.SphereGeometry(0.026, 9, 6)), '#d8542f', 0.06, 0.9, t.front(0.285) + 0.022, { s: [1.3, 0.9, 0.3] });
      t.put('chest', shape('bibSpot', () => new THREE.SphereGeometry(0.026, 9, 6)), '#d8542f', -0.05, 0.99, t.front(0.285) + 0.012, { s: [0.8, 0.8, 0.3] });
      const cheek = shape('cheek', () => new THREE.SphereGeometry(0.075, 12, 9));
      for (const s of [1, -1]) t.put('head', cheek, '#f3a58c', s * 0.168, 1.385 - 0.115, 0.165, { s: [1, 0.86, 0.8] });
    },
  },
  dress: (n, game) => {
    const stack = new THREE.Group();
    const tiers = [0, 0.135].map((y) => {
      const m = makeProp('steamer');
      m.position.y = y;
      stack.add(m);
      return m as THREE.Object3D;
    });
    for (let i = 0; i < 6; i += 1) {
      const m = makeProp('mandu');
      const a = i * 1.05;
      m.position.set(i ? Math.cos(a) * 0.14 : 0, 0.18, i ? Math.sin(a) * 0.14 : 0);
      m.scale.setScalar(0.95);
      tiers[1].add(m);
    }
    const lid = makeProp('steamerLid');
    lid.position.set(-0.2, 0.32, 0);
    stack.add(lid);
    stack.position.set(0.05, -0.1, 0.44);
    n.person.chest.add(stack);
    const sticks = makeProp('chopsticks');
    sticks.scale.setScalar(1.35);
    sticks.position.set(0, -0.02, 0.05);
    sticks.rotation.x = 0.7;
    n.person.handR.add(sticks);
    const bite = makeProp('mandu');
    bite.scale.setScalar(1.35);
    bite.position.set(0, -0.28, 0.36);
    n.person.handR.add(bite);
    kits.set(n, { stack, lid, tiers, bite });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko' || !stack.parent) return;
      const k = clamp01(1 - n.person.flinch);
      if ((n.data.burn ?? 0) > 0) {
        // a hot one down the wrong way
        p.add('head', -0.35, Math.sin(t * 22) * 0.25, 0);
        hand(p, 'R', 1, -0.08, 1.2, 0.3 + Math.sin(t * 30) * 0.03);
        hand(p, 'L', 1, 0.14, 1.18 + Math.sin(t * 28) * 0.03, 0.3);
        return;
      }
      hand(p, 'L', k, 0.2, 0.72, 0.4, [1, -0.8, 0]);
      const id = f.mv?.id;
      if (f.state === 'wind' && id === 'toss') {
        // blow on it, then over the shoulder
        if (u < 0.7) hand(p, 'R', k, -0.1, 1.12, 0.36);
        else hand(p, 'R', k, -0.34, 1.34, -0.08, [-1, 0.2, 0]);
        p.add('chest', -0.12 * u, -0.3 * u, 0);
      } else if (f.state === 'strike' && id === 'toss') {
        hand(p, 'R', 1, -0.14, 1.12, 0.45);
        p.add('chest', 0.2, 0.25, 0);
      } else if (id === 'steam' && (f.state === 'wind' || f.state === 'strike')) {
        hand(p, 'R', 1, -0.18, 1.0 + (f.state === 'strike' ? 0.32 : u * 0.1), 0.42);
        p.add('chest', f.state === 'strike' ? 0.15 : -0.2 * u, 0, 0);
      } else {
        // one more, and one more
        const q = (t * 0.45 + n.data.off) % 1;
        const up = q < 0.35 ? 0 : q < 0.5 ? (q - 0.35) / 0.15 : q < 0.8 ? 1 : (1 - q) / 0.2;
        hand(p, 'R', k, -0.18 + up * 0.09, 0.9 + up * 0.22, 0.4 - up * 0.08);
        n.person.mouthOpen = q > 0.48 && q < 0.62 ? 0.9 : q >= 0.62 ? 0.2 + 0.25 * Math.abs(Math.sin(t * 12)) : 0;
      }
      void s;
    };
    n.data.off = game.rng();
  },
  tick: (n, game, dt) => {
    const c = kits.get(n);
    const f = n.f;
    if (!c?.stack.parent || !f || f.state === 'ko') return;
    const busy = f.state === 'wind' || f.state === 'strike';
    const steam = busy && f.mv?.id === 'steam';
    c.lid.position.set(-0.2 - (steam ? 0.06 : 0), 0.3 + (steam ? 0.2 : 0), 0);
    c.lid.rotation.z = steam ? 1.0 : 0.5;
    c.bite.visible = !(f.state === 'strike' && f.mv?.id === 'toss') && !(n.data.burn > 0);
    if (n.data.burn > 0) {
      n.data.burn -= dt;
      n.person.mouthOpen = 1;
      const at = spot(n, 0, 1.25, 0.32);
      if (game.rng() < dt * 26) game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.sin(n.yaw) * 1.4, vy: 0.8, vz: Math.cos(n.yaw) * 1.4, life: 0.55, size: 0.16, grow: 1 });
    }
    // it steams all by itself
    n.data.st = (n.data.st ?? 0) - dt;
    if (n.data.st <= 0) {
      n.data.st = 0.1;
      // up past both ears, not across the face
      const side = game.rng() < 0.5 ? 1 : -1;
      const at = spot(n, 0.05 + side * (0.1 + game.rng() * 0.12), 0.92, 0.46);
      const out = spot(n, side, 0, 0);
      game.fight.motes.puff(at.x, at.y, at.z, { vx: (out.x - n.pos.x) * 0.3, vy: 0.8, vz: (out.z - n.pos.y) * 0.3, life: 1.0, size: 0.09, grow: 1.6, color: '#fffaf2' });
    }
    // and nobody can stand next to it for long
    n.data.cl = (n.data.cl ?? 0.4) - dt;
    if (n.data.cl <= 0 && f.awake) {
      n.data.cl = 3.6;
      game.fight.cloud({ room: n.room, x: n.pos.x, z: n.pos.y, r: 1.15, dps: 3.5, life: 4, y: 0.8, color: '#fffaf2', haze: '255,250,240', from: n, follow: true, rate: 6 });
    }
    mutter(n, game, dt, ['후 후', '김치가 없네', '한 판 더 살걸', '창문 좀 열까요'], 4);
  },
  moves: (n, game) => [
    {
      id: 'toss', ask: 'back', wind: 0.72, strike: 0.24, recover: 0.8, cool: [1.2, 2.2], near: 1.8, far: 8,
      want: () => 1.4,
      start: () => game.audio.synth('manduBlow', (s) => {
        for (const d of [0.05, 0.3]) s.sweep(0.18, 900, 1900, 1, 0.1 * loud(game, n), d, 0.4);
      }, pan(game, n)),
      act: (_, __, ___, first) => {
        if (!first) return;
        game.fight.aimAt(n);
        game.fight.fire(n, {
          prop: 'mandu', dmg: 8, scale: 2.2, speed: 7.8, fall: 8, spin: [5, 2, 0], from: spot(n, -0.2, 1.45, 0.45),
          fly: (s) => {
            if (game.rng() < 0.4) game.fight.motes.puff(s.pos.x, s.pos.y, s.pos.z, { vy: 0.3, life: 0.5, size: 0.14, grow: 0.8 });
          },
          onHit: () => {
            game.fx.pop('앗 뜨거', game.headPos(null), 'hit', 0.9);
          },
          onBack: (m) => {
            if (m !== n || !n.f || n.f.state === 'ko') return false;
            // straight in
            game.fx.pop('쏙', game.headPos(n), 'strike', 1.2);
            game.audio.synth('manduIn', (s) => {
              s.tone(300, 0.12, 'sine', 0.4, 900);
              s.noise(0.05, 900, 1, 0.3);
            }, pan(game, n));
            n.f.hp -= 2.4;
            if (n.f.hp <= 0.3) return false;
            game.fight.stun(n, 2.4, false);
            n.data.burn = 2.2;
            game.say(n, HOT[Math.floor(game.rng() * HOT.length)], 1.5, 'loud');
            return true;
          },
        });
      },
    },
    {
      id: 'steam', wind: 0.8, strike: 0.4, recover: 0.9, cool: [2.2, 3.4], near: 0, far: 4.2, answer: 2.2,
      want: () => 0.8,
      start: () => game.say(n, '김 좀 뺄게요', 1.1, 'loud'),
      act: (_, __, ___, first) => {
        if (!first) return;
        const f = n.f!;
        game.audio.synth('steam', (s) => s.noise(0.9, 3800, 0.8, 0.5 * loud(game, n), 'highpass', 0, 2200), pan(game, n));
        game.fight.aimAt(n);
        for (const d of [1.2, 2.7]) game.fight.cloud({ room: n.room, x: n.pos.x + f.dx * d, z: n.pos.y + f.dz * d, r: 1.15, dps: 7, life: 3.6, y: 1.0, color: '#fffaf2', haze: '255,250,240', from: n, rate: 34 });
        for (let i = 0; i < 26; i += 1) {
          const at = spot(n, (game.rng() - 0.5) * 0.4, 1.0, 0.5);
          game.fight.motes.puff(at.x, at.y, at.z, { vx: f.dx * (2 + game.rng() * 3) + (game.rng() - 0.5), vy: 0.6 + game.rng(), vz: f.dz * (2 + game.rng() * 3) + (game.rng() - 0.5), drag: 2.4, life: 1.1, size: 0.2, grow: 1.6 });
        }
        game.hint('steam', '김 피하기', { dur: 3 });
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n);
    if (!c?.stack.parent) return;
    for (const [i, m] of [c.lid, ...c.tiers].entries()) lose(n, game, m, { up: 4 + i, away: 2.4, rest: 0.07, flat: [0, 0], stay: 9, sound: () => game.audio.synth('bamboo', (s) => {
      s.tone(300, 0.07, 'triangle', 0.25, 220);
      s.noise(0.03, 1400, 1.5, 0.2);
    }) });
    c.bite.removeFromParent();
    const at = spot(n, 0, 1.1, 0.4);
    for (let i = 0; i < 7; i += 1) {
      const m = makeProp('mandu');
      m.scale.setScalar(1.3);
      m.position.copy(at);
      game.scene.add(m);
      game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 5, 3 + game.rng() * 2.5, (game.rng() - 0.5) * 5], bounce: 0.5, rest: 0.07, stay: 7 });
    }
    for (let i = 0; i < 14; i += 1) game.fight.motes.puff(at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 3, vy: game.rng() * 2, vz: (game.rng() - 0.5) * 3, drag: 2, life: 1.2, size: 0.42, grow: 1 });
  },
};
