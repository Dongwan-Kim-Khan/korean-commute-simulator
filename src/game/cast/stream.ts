import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, shell } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import type { VillainDef } from './def';
import { aimGrip, clamp01, grip, hand, loseGrip, mutter, pan, spot, type Grip } from './kit';

/**
 * 셀카봉 방송. A phone in a glowing ring at the end of a long stick; hearts and chat go up without end.
 * The flash blinds whoever looks into it: look away, or hit first. Being kicked is good for the broadcast.
 */
declare module '../../entities/Props' {
  interface PropNames {
    selfie: 1;
    ringLight: 1;
  }
}
// stick along +z, the phone at its end looks back along -z
defineProp('selfie', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), '#2b2d38', at(0, 0, 0.04, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.014, 0.018, 0.95, 10), '#d7dbe6', at(0, 0, 0.55, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.03, 10, 8), '#ff5a8c', at(0, 0, 0.14));
});
defineProp('ringLight', (k, at) => {
  k.add(new THREE.TorusGeometry(0.215, 0.042, 10, 32), '#fffaf0', at(0, 0, 0), 0, 0, null, 1);
  // a thin pink frame outside
  k.add(new THREE.TorusGeometry(0.262, 0.016, 8, 32), '#ff6fa8', at(0, 0, 0));
  k.add(softBox(0.15, 0.27, 0.03, 0.2, 14), '#20222e', at(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.13, 0.24, 0.004), '#9fd8ff', at(0, 0, -0.017), 0, 0, null, 0.95);
  k.add(new THREE.SphereGeometry(0.02, 10, 8), '#0c0d14', at(0.045, 0.1, 0.02));
});

interface Kit {
  stick: Grip;
  head: THREE.Object3D;
  group: THREE.Group;
}
const kits = new WeakMap<Npc, Kit>();
const THANKS = ['만 원 감사합니다', '어 후원 터졌다', '방금 거 클립 따 주세요', '시청자 올랐다'];

export const stream: VillainDef = {
  name: '셀카봉 방송',
  page: '허락도 없이 온 칸을 찍는다. 불이 번쩍하면 눈을 돌리거나 먼저 찬다. 맞으면 시청자가 늘어서 더 좋아한다',
  style: 'poke',
  busy: true,
  lines: ['여러분 저분 화나셨어요', '지금 생방이에요', '한마디만 해 주세요'],
  arm: { hp: 5, ring: 3.4 },
  look: {
    outfit: 'coat', top: '#f7a8cf', bottom: '#fdfaf2', hairStyle: 'bob', hair: '#6c4bb0', shoes: '#fbfaf4', height: 1.0, width: 1.0, skin: '#f7d3b2',
    wear: (t) => {
      // headphones with cat ears
      t.onHead(shell('catBand', (az) => (Math.abs(Math.abs(az) - 90) < 18 ? 88 : 3), () => 0.075), '#5a3fa8');
      const cup = shape('catCup', () => softBox(0.07, 0.17, 0.16, 0.6, 12));
      const ear = shape('catEar', () => new THREE.ConeGeometry(0.075, 0.13, 4).rotateY(Math.PI / 4));
      for (const s of [1, -1]) {
        t.put('head', cup, '#5a3fa8', s * 0.315, 1.385 - 0.01, 0);
        t.put('head', shape('catGlow', () => new THREE.SphereGeometry(0.05, 12, 8)), '#7df0ff', s * 0.345, 1.385 - 0.01, 0, { s: [0.4, 1, 1], glow: 0.9 });
        t.put('head', ear, '#5a3fa8', s * 0.15, 1.385 + 0.35, 0, { r: [0, 0, s * -0.3], s: [1, 1, 0.6] });
        t.put('head', ear, '#ff9fd0', s * 0.15, 1.385 + 0.345, 0.03, { r: [0, 0, s * -0.3], s: [0.6, 0.72, 0.5], glow: 0.4 });
      }
      // the little microphone clipped to the coat
      t.put('chest', shape('clipMic', () => new THREE.SphereGeometry(0.036, 10, 8)), '#2b2d38', 0.02, 1.0, t.front(0.25));
    },
  },
  dress: (n) => {
    const group = new THREE.Group();
    group.add(makeProp('selfie'));
    const head = makeProp('ringLight');
    head.position.z = 1.05;
    group.add(head);
    group.scale.setScalar(1.12);
    const stick = grip(n, 'R', group);
    kits.set(n, { stick, head, group });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      const c = kits.get(n);
      if (!f || !c?.group.parent || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      const id = f.mv?.id;
      const wind = f.state === 'wind';
      const strike = f.state === 'strike';
      const dt = 0.016;
      if ((wind || strike) && id === 'flash') {
        // turned round: now everybody is on
        hand(p, 'R', k, -0.18, 1.12, 0.42);
        hand(p, 'L', k, 0.26, 1.2, 0.34);
        aimGrip(c.stick, dt, 0.12, 0.42, 0.9, 16);
        p.add('head', -0.1, 0, 0.18);
      } else if ((wind || strike) && id === 'jab') {
        hand(p, 'R', k, strike ? -0.08 : -0.3, strike ? 1.02 : 1.0, strike ? 0.45 : -0.06);
        p.add('chest', 0.12 * s, strike ? 0.4 : -0.5 * u, 0);
        aimGrip(c.stick, dt, 0.04, 0.08, 1, 26);
        hand(p, 'L', k, 0.32, 1.0, 0.2);
      } else {
        // into the camera: chin down, V with the other hand
        hand(p, 'R', k, -0.3, 1.16 + Math.sin(t * 1.7) * 0.02, 0.3);
        aimGrip(c.stick, dt, 0.28, 0.72, 0.64, 7);
        const w = Math.sin(t * 3.1);
        hand(p, 'L', k, 0.24 + (w > 0.2 ? 0.02 : 0.1), w > 0.2 ? 1.32 : 1.0, w > 0.2 ? 0.2 : 0.34);
        if (!f.awake) p.add('head', -0.22, -0.25, 0.14 * Math.sin(t * 2));
      }
    };
  },
  react: (b, n, game) => {
    const f = n.f!;
    if (f.hp - b.dmg <= 0.3) return null;
    // it pays
    const at = spot(n, 0, 1.7, 0.1);
    for (let i = 0; i < 6; i += 1) game.fight.motes.icon('won', at.x, at.y, at.z, { vx: (game.rng() - 0.5) * 2.4, vy: 1.6 + game.rng() * 1.4, vz: (game.rng() - 0.5) * 2.4, g: 2.5, life: 1, size: 0.24, color: '#ffe14a', spin: (game.rng() - 0.5) * 6 });
    game.audio.coin(3);
    if ((n.data.paid ?? 0) < game.time) {
      n.data.paid = game.time + 2.4;
      n.data.th = ((n.data.th ?? Math.floor(game.rng() * 4)) + 1) % THANKS.length;
      game.say(n, THANKS[n.data.th], 1.4, 'loud');
    }
    return null;
  },
  tick: (n, game, dt) => {
    const c = kits.get(n);
    const f = n.f;
    if (!c?.group.parent || !f || f.state === 'ko') return;
    // the likes never stop
    if (game.rng() < dt * (f.awake ? 6 : 9) && fightNear(n, game)) {
      const a = spot(n, -0.3 + c.stick.dir.x * 1.2, 1.2 + c.stick.dir.y * 1.2, 0.3 + c.stick.dir.z * 1.2);
      const kind = (['heart', 'heart', 'like', 'haha', 'dots'] as const)[Math.floor(game.rng() * 5)];
      game.fight.motes.icon(kind, a.x + (game.rng() - 0.5) * 0.3, a.y + 0.15, a.z + (game.rng() - 0.5) * 0.3, { vy: 0.9, vx: (game.rng() - 0.5) * 0.5, vz: (game.rng() - 0.5) * 0.5, life: 1.2, size: 0.2 + game.rng() * 0.1, color: kind === 'heart' ? ['#ff4f7d', '#ff8a3d', '#ff6fd0'][Math.floor(game.rng() * 3)] : '#ffffff', rot: (game.rng() - 0.5) * 0.6 });
    }
    mutter(n, game, dt, ['여러분 하이', '지금 지하철이고요', '구독 좋아요 눌러 주시고요', '여기 분위기 미쳤어요', '채팅 다 읽고 있어요'], 3.2, 11);
  },
  moves: (n, game) => [
    {
      id: 'flash', wind: 0.74, strike: 0.22, recover: 0.95, cool: [1.8, 2.8], near: 0, far: 6.5, answer: 2.2,
      want: () => 1.2,
      start: () => {
        game.say(n, '이분 좀 보세요', 1, 'loud');
        // the timer of a camera: tick, tick, and faster and faster
        game.audio.synth('flashUp', (s) => {
          for (const d of [0, 0.24, 0.42, 0.54, 0.62, 0.68]) s.knock([820, 1510], 0.14, 0.03, d);
        }, pan(game, n));
        game.hint('flash', '눈 돌리기', { dur: 3 });
      },
      ready: (_, q) => {
        const c = kits.get(n);
        if (c) c.head.scale.setScalar(1 + q * 0.14 + Math.sin(q * 50) * 0.02);
      },
      act: (_, __, ___, first) => {
        const c = kits.get(n);
        if (!first || !c) return;
        c.head.scale.setScalar(1);
        const at = spot(n, 0, 1.6, 1.1);
        game.audio.synth('shutter', (s) => {
          s.noise(0.03, 4200, 2, 0.5);
          s.noise(0.04, 2400, 2, 0.4, 'bandpass', 0.07);
        }, pan(game, n));
        game.fight.motes.icon('shine', at.x, at.y, at.z, { life: 0.35, size: 3.4, color: '#fffbe8' });
        // only for whoever looks at it
        const dx = n.pos.x - game.player.pos.x;
        const dz = n.pos.y - game.player.pos.y;
        const d = Math.hypot(dx, dz) || 1;
        const facing = (dx * Math.sin(game.camYaw) + dz * Math.cos(game.camYaw)) / d;
        if (facing > 0.62 && d < 9 && game.body.room === n.room) {
          game.fight.screen.blind(0.96, 1.7);
          game.fx.pop('번쩍', at, 'gun', 1.1);
          game.hurt(3 * n.f!.dmgK * game.fight.dmgK, 0, 0, 0, n);
          n.f!.landed = true;
        }
      },
    },
    {
      id: 'jab', wind: 0.55, strike: 0.2, recover: 0.8, cool: [1.2, 2.1], near: 0, far: 2.5, answer: 2.7,
      act: (_, q, dt) => {
        if (game.fight.dist(n) > 1.3) game.fight.dashOn(n, 1.8, dt);
        if (q > 0.2 && game.fight.tryHit(n, 2.2, 9, 4.5)) game.fx.pop('찰칵', game.headPos(null), 'snap', 1);
      },
    },
  ],
  onKo: (n, game) => {
    const c = kits.get(n);
    if (!c?.group.parent) return;
    loseGrip(n, game, c.stick, { up: 5, away: 2.2, rest: 0.05, flat: [0, 0], sound: () => game.audio.clang(0.7) });
    game.later(500, () => game.say(n, '방송 꺼졌다', 1.4, 'loud'));
  },
};

const fightNear = (n: Npc, game: { player: { pos: THREE.Vector2 } }): boolean => Math.hypot(n.pos.x - game.player.pos.x, n.pos.y - game.player.pos.y) < 13;
