import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { defineProp, makeProp } from '../../entities/Props';
import type { VillainDef } from './def';
import { aimGrip, clamp01, grip, hand, loseGrip, loud, mutter, pan, spot, type Grip } from './kit';

/** 길빵. Always walks right in front, and the wind always comes from there. */
declare module '../../entities/Props' {
  interface PropNames {
    cigarette: 1;
    butt: 1;
  }
}
defineProp('cigarette', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 14), '#e0964a', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.033, 0.033, 0.32, 14), '#fbfaf4', at(0, 0, 0.24, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.031, 0.034, 0.05, 14), '#ff5a1f', at(0, 0, 0.425, 1, 1, 1, Math.PI / 2, 0, 0), 0, 0, null, 1);
  k.add(new THREE.SphereGeometry(0.03, 12, 8), '#6b6470', at(0, 0, 0.455, 1, 1, 0.8));
});
defineProp('butt', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.034, 0.034, 0.12, 12), '#e0964a', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.033, 0.033, 0.07, 12), '#fbfaf4', at(0, 0, 0.09, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.038, 12, 8), '#ff5a1f', at(0, 0, 0.13), 0, 0, null, 1);
});
const HAZE = '196,196,206';
const GREY = '#cfcdd6';
const grips = new WeakMap<Npc, Grip>();

export const smoke: VillainDef = {
  name: '길빵',
  page: '꼭 바로 앞에서 걷는다. 연기 속에 서 있으면 숨이 차니까 옆으로 돌아서 간다. 튕긴 꽁초는 차면 돌아간다',
  style: 'throw',
  busy: true,
  lines: ['아 네네', '밖인데요', '금방 끄려고 했어요'],
  arm: { hp: 4, ring: 3.4, speedK: 0.85 },
  look: { outfit: 'hoodie', top: '#7a4bb8', bottom: '#2a2830', hairStyle: 'cap', hat: '#2a2830', hair: '#2c2320', height: 1.04, width: 1.04, slippers: '#24262f', socks: '#fbfaf4', eyes: 0.62 },
  dress: (n) => {
    const g = grip(n, 'R', makeProp('cigarette'));
    g.obj.scale.setScalar(1.25);
    grips.set(n, g);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      hand(p, 'L', k, 0.17, 0.72, 0.18);
      if (id === 'puff' && f.state === 'wind') {
        // a long one
        hand(p, 'R', k, -0.05, 1.2, 0.36);
        aimGrip(g, 0.016, -0.1, 0.1, 1);
        p.add('chest', -0.3 * u, 0, 0);
      } else if (id === 'puff' && f.state === 'strike') {
        hand(p, 'R', k, -0.3, 1.05, 0.3);
        aimGrip(g, 0.016, -0.5, 0.4, 0.6);
        p.add('chest', 0.3, 0, 0);
        n.person.mouthOpen = 0.9;
      } else if (id === 'flick' && (f.state === 'wind' || f.state === 'strike')) {
        hand(p, 'R', k, -0.18, f.state === 'strike' ? 1.08 : 1.14, f.state === 'strike' ? 0.46 : 0.24);
        aimGrip(g, 0.016, 0, 0.3, 1);
        p.add('chest', 0, f.state === 'strike' ? 0.3 * s : -0.3 * u, 0);
      } else {
        const q = (t * 0.4) % 1;
        const up = q < 0.4 ? 1 : 0;
        hand(p, 'R', k, up ? -0.06 : -0.28, up ? 1.2 : 0.92, 0.36);
        aimGrip(g, 0.016, -0.12, up ? 0.12 : 0.3, 1, 8);
        n.person.mouthOpen = 0;
      }
    };
  },
  tick: (n, game, dt) => {
    const f = n.f;
    const g = grips.get(n);
    if (!f || !g || f.state === 'ko' || (n.state !== 'stand' && n.state !== 'walk')) return;
    n.data.p = (n.data.p ?? 0) - dt;
    if (n.data.p <= 0) {
      n.data.p = 0.13;
      const at = spot(n, -0.2 + g.dir.x * 0.5, 1.05 + g.dir.y * 0.5, 0.35 + g.dir.z * 0.5);
      game.fight.motes.puff(at.x, at.y, at.z, { vy: 0.6, vx: (game.rng() - 0.5) * 0.2, vz: (game.rng() - 0.5) * 0.2, life: 1.2, size: 0.08, grow: 2, color: GREY });
    }
    // what they leave behind
    n.data.c = (n.data.c ?? 1) - dt;
    if (n.data.c <= 0) {
      n.data.c = 2.6;
      const at = spot(n, 0, 0, -0.5);
      game.fight.cloud({ room: n.room, x: at.x, z: at.z, r: 1.0, dps: 5, life: 3.2, y: 1.25, color: GREY, haze: HAZE, from: n, rate: 12 });
    }
    mutter(n, game, dt, ['후', '아 살 것 같다', '바람이 그쪽으로 가네'], 4, 10);
  },
  moves: (n, game) => [
    {
      id: 'puff', wind: 0.75, strike: 0.4, recover: 0.9, cool: [2.2, 3.2], near: 0, far: 3.8, answer: 2.2,
      start: () => game.hint('smoke', '옆으로 비키기', { dur: 3 }),
      act: (_, __, ___, first) => {
        if (!first) return;
        const f = n.f!;
        game.fight.aimAt(n);
        game.audio.synth('blow', (s) => s.noise(0.7, 900, 0.7, 0.4 * loud(game, n), 'lowpass', 0, 500), pan(game, n));
        for (const d of [1.2, 2.5]) game.fight.cloud({ room: n.room, x: n.pos.x + f.dx * d, z: n.pos.y + f.dz * d, r: 1.1, dps: 8, life: 3.2, y: 1.2, color: GREY, haze: HAZE, from: n, rate: 30 });
      },
    },
    {
      id: 'flick', ask: 'back', wind: 0.6, strike: 0.22, recover: 0.8, cool: [1.6, 2.6], near: 1.6, far: 8,
      act: (_, __, ___, first) => {
        if (!first) return;
        game.fight.aimAt(n);
        game.fight.fire(n, {
          prop: 'butt', scale: 2, dmg: 9, speed: 9, fall: 7, spin: [16, 3, 0], from: spot(n, -0.18, 1.2, 0.5),
          fly: (s) => {
            if (game.rng() < 0.5) game.fight.motes.puff(s.pos.x, s.pos.y, s.pos.z, { life: 0.4, size: 0.07, grow: 1, color: GREY });
          },
          onHit: () => {
            game.fx.pop('앗 뜨거', game.headPos(null), 'hit', 0.9);
          },
        });
      },
    },
  ],
  onKo: (n, game) => {
    n.person.mouthOpen = 0;
    const g = grips.get(n);
    if (g) loseGrip(n, game, g, { up: 4, rest: 0.04, flat: [0, 0] });
  },
};
