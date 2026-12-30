import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox, toyMaterial } from '../../entities/Toy';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, loud, mutter, near, pan, spot } from './kit';

/**
 * 이어폰 없이 쇼츠. Green tracksuit, a phone as big as a door, and the same four seconds of music for ever.
 * Every time it starts again a ring of noise goes out. The first kick knocks the phone out of the hands and
 * it is quiet; they go and fetch it.
 */
declare module '../../entities/Props' {
  interface PropNames {
    bigPhone: 1;
  }
}
defineProp('bigPhone', (k, at) => {
  // the picture is on +z
  k.add(softBox(0.46, 0.8, 0.06, 0.16, 18), '#1b1d28');
  k.add(softBox(0.12, 0.12, 0.03, 0.5, 10), '#3a3d4e', at(0.13, 0.27, -0.03));
  for (const y of [0.3, 0.24]) k.add(new THREE.SphereGeometry(0.025, 10, 8), '#0c0d14', at(0.13, y, -0.05, 1, 1, 0.5));
});

/** What is on: colours that jump, a play bar, thumbs. One little texture for everybody, redrawn a few times a second. */
let screen: { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D; t: number } | null = null;
const CLIPS = ['#ff5a7a', '#ffd34a', '#4ad0ff', '#7dff9a', '#c58bff'];
function show(time: number): THREE.CanvasTexture {
  if (!screen) {
    const c = document.createElement('canvas');
    c.width = 72;
    c.height = 128;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    screen = { tex, g: c.getContext('2d')!, t: -1 };
  }
  const { g, tex } = screen;
  if (Math.abs(time - screen.t) < 0.09) return tex;
  screen.t = time;
  const loop = time % 2.4;
  const clip = Math.floor(time / 2.4) % CLIPS.length;
  g.fillStyle = CLIPS[clip];
  g.fillRect(0, 0, 72, 128);
  // somebody dancing
  const w = Math.sin(time * 13) * 9;
  g.fillStyle = '#2a2030';
  g.beginPath();
  g.arc(36 + w * 0.5, 40, 12, 0, 7);
  g.fill();
  g.fillRect(27 + w * 0.3, 52, 18, 30);
  g.lineWidth = 7;
  g.strokeStyle = '#2a2030';
  g.beginPath();
  g.moveTo(30, 58);
  g.lineTo(12, 48 + w * 1.6);
  g.moveTo(42, 58);
  g.lineTo(60, 48 - w * 1.6);
  g.moveTo(31, 80);
  g.lineTo(24 + w, 104);
  g.moveTo(41, 80);
  g.lineTo(48 + w, 104);
  g.stroke();
  g.fillStyle = '#fffdf6';
  g.font = '900 13px Pretendard, "Malgun Gothic", sans-serif';
  g.textAlign = 'center';
  g.fillText(['이거 실화', '끝까지 봐', '반전 주의', '1초 집중', '알고 봤더니'][clip], 36, 18);
  g.fillRect(0, 122, (72 * loop) / 2.4, 6);
  tex.needsUpdate = true;
  return tex;
}
let mat: THREE.MeshBasicMaterial | null = null;
const lit = (): THREE.MeshBasicMaterial => (mat ??= new THREE.MeshBasicMaterial({ map: show(0) }));
const plain = toyMaterial();

interface Kit {
  phone: THREE.Group;
  /** Metres and velocity while it lies about. */
  out: boolean;
  back: number;
}
const kits = new WeakMap<Npc, Kit>();

/** Four seconds of nothing, again and again. Louder the nearer. */
function jingle(game: GameApi, n: Npc, clip: number): void {
  const v = loud(game, n, 15);
  if (v <= 0.02) return;
  const base = [523, 587, 659, 494, 698][clip % 5];
  game.audio.synth('shorts', (s) => {
    [0, 4, 7, 12, 7, 12, 16, 12].forEach((q, i) => s.tone(base * 2 ** (q / 12), 0.11, 'square', 0.05 * v, undefined, i * 0.13));
    [0, 0.26, 0.52, 0.78].forEach((d) => s.noise(0.04, 5200, 2, 0.12 * v, 'highpass', d));
    [0, 0.52].forEach((d) => s.tone(120, 0.12, 'sine', 0.24 * v, 60, d));
    s.tone(1500, 0.16, 'sine', 0.08 * v, 500, 1.12);
  }, pan(game, n));
}

export const shorts: VillainDef = {
  name: '이어폰 없이 쇼츠',
  page: '똑같은 4초를 온 칸이 외운다. 소리가 바닥으로 퍼지면 뛰어넘는다. 한 번 차면 폰부터 날아가고, 그때부터 조용하다',
  style: 'noise',
  busy: true,
  lines: ['저 작게 틀었는데요', '이어폰 놓고 와서요', '이거만 보고요'],
  arm: { hp: 4, ring: 3.6 },
  look: {
    outfit: 'hoodie', top: '#1f9d55', bottom: '#1f9d55', hairStyle: 'twoblock', hair: '#1d1a1f', shoes: '#fbfaf4', height: 0.98, width: 1.08, eyes: 0.6, hood: '#1a8a4a',
    wear: (t) => {
      // white stripes down the sleeves and the legs
      const arm = shape('stripeArm', () => softBox(0.03, 0.36, 0.05, 0.4, 8));
      const leg = shape('stripeLeg', () => softBox(0.03, 0.2, 0.05, 0.4, 8));
      for (const s of ['L', 'R'] as const) {
        const q = s === 'L' ? 1 : -1;
        t.put(`ua${s}`, arm, '#fbfaf4', q * 0.082, 0.9, 0, { s: [1, 0.55, 1] });
        t.put(`fa${s}`, arm, '#fbfaf4', q * 0.072, 0.69, 0, { s: [1, 0.5, 1] });
        t.put(`th${s}`, leg, '#fbfaf4', q * 0.1, 0.4, 0);
        t.put(`sh${s}`, leg, '#fbfaf4', q * 0.085, 0.18, 0, { s: [1, 0.8, 1] });
      }
    },
  },
  dress: (n, game) => {
    const phone = new THREE.Group();
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.73), lit());
    pic.position.z = 0.034;
    phone.add(makeProp('bigPhone', plain), pic);
    // the picture looks at everybody else: that is the point
    phone.position.set(0, 0.42, 0.42);
    phone.scale.setScalar(0.95);
    n.person.chest.add(phone);
    kits.set(n, { phone, out: false, back: 0 });
    n.data.clip = Math.floor(game.rng() * 5);
    n.data.loop = game.rng() * 2;
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      const c = kits.get(n);
      if (!f || !c || f.state === 'ko') return;
      const k = clamp01(1 - n.person.flinch);
      if (c.out) {
        // where is it
        hand(p, 'L', k, 0.3, 0.95 + Math.sin(t * 9) * 0.05, 0.3);
        hand(p, 'R', k, -0.3, 0.95 - Math.sin(t * 9) * 0.05, 0.3);
        p.add('head', 0.35, Math.sin(t * 5) * 0.6, 0);
        return;
      }
      const up = f.state === 'wind' ? u * 0.12 : f.state === 'strike' ? 0.16 : 0;
      hand(p, 'L', k, 0.25, 1.0 + up, 0.4);
      hand(p, 'R', k, -0.25, 1.0 + up, 0.4);
      // head from side to side with the beat
      p.add('head', 0.1, 0, Math.sin(t * 7.5) * 0.12);
      p.add('chest', 0, 0, Math.sin(t * 7.5) * 0.05);
      void s;
    };
  },
  react: (b, n, game) => {
    const c = kits.get(n);
    if (!c || c.out || n.state === 'seated') return null;
    // the phone goes first, whatever it was
    c.out = true;
    c.back = 0;
    const dx = b.dx;
    const dz = b.dz;
    const room = n.room;
    game.audio.synth('scratch', (s) => {
      s.sweep(0.18, 2600, 300, 4, 0.5, 0, 0.1);
      s.sweep(0.14, 400, 1800, 4, 0.34, 0.14, 0.3);
    });
    game.fx.pop('뚝', game.headPos(n), 'snap', 1);
    game.fight.bits.drop(c.phone, room, {
      v: [dx * 4.4 + (game.rng() - 0.5) * 2, 3.4, dz * 4.4 + (game.rng() - 0.5) * 2], spin: [5, 7, 3], stay: 60, rest: 0.05, flat: [Math.PI / 2, 0], bounce: 0.3, onLand: () => game.audio.clang(0.5),
    });
    game.say(n, '내 폰', 1.2, 'loud');
    n.f!.hp -= b.dmg * 0.5;
    if (n.f!.hp <= 0.3) return 'ko';
    n.person.flinch = 1;
    n.person.flash = 0.8;
    n.f!.push.set(dx * 4.5, dz * 4.5);
    game.fight.stun(n, 0.9, false);
    return 'hurt';
  },
  brain: (n, game, dt, d) => {
    const c = kits.get(n);
    if (!c?.out) return false;
    // after it, hands empty
    const p = c.phone.position;
    const dx = p.x - n.pos.x;
    const dz = p.z - n.pos.y;
    const l = Math.hypot(dx, dz) || 1;
    n.f!.cool = 1;
    if (l > 0.45) {
      const v = 2.7;
      n.pos.x += (dx / l) * v * dt;
      n.pos.y += (dz / l) * v * dt;
      n.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - n.yaw), Math.cos(Math.atan2(dx, dz) - n.yaw)) * (1 - Math.exp(-dt * 9));
      n.person.walkAmount = 1;
      n.person.run = 1;
      n.person.walkPhase += dt * 11;
      c.back = 0;
    } else {
      // picks it up, blows on it, and off it goes again
      n.person.walkAmount *= 0.8;
      n.person.headDown = 0.5;
      c.back += dt;
      if (c.back > 1.1) {
        n.person.headDown = 0;
        c.out = false;
        const fresh = c.phone.clone();
        c.phone.visible = false;
        fresh.position.set(0, 0.42, 0.42);
        fresh.rotation.set(0, 0, 0);
        fresh.scale.setScalar(0.95);
        fresh.visible = true;
        n.person.chest.add(fresh);
        c.phone = fresh;
        n.data.loop = 0;
        game.say(n, '액정 나갔네', 1.2, 'loud');
      }
    }
    void d;
    return true;
  },
  tick: (n, game, dt) => {
    const c = kits.get(n);
    const f = n.f;
    if (!c || c.out || !f || f.state === 'ko' || n.state === 'flying' || n.state === 'down') return;
    show(game.time);
    n.data.loop -= dt;
    if (n.data.loop <= 0) {
      n.data.loop = 1.55;
      jingle(game, n, n.data.clip);
    }
    if (near(game, n) < 11 && game.rng() < dt * 7) {
      const at = spot(n, (game.rng() - 0.5) * 0.7, 1.35, 0.4);
      game.fight.motes.icon(game.rng() < 0.6 ? 'note' : 'haha', at.x, at.y, at.z, { vy: 0.7, vx: (game.rng() - 0.5) * 0.7, life: 0.9, size: 0.24, color: ['#ffe14a', '#ff8fb0', '#8fe0ff'][Math.floor(game.rng() * 3)], rot: (game.rng() - 0.5) * 0.7 });
    }
    // swaying
    c.phone.rotation.z = Math.sin(game.time * 7.5) * 0.06;
    c.phone.position.y = 0.42 + (f.state === 'strike' ? 0.14 : 0);
    mutter(n, game, dt, ['ㅋㅋㅋ', '아 이거 봤던 건데', '다음 거 다음 거'], 4.5);
  },
  moves: (n, game) => [
    {
      id: 'loop', ask: 'jump', wind: 0.66, strike: 0.3, recover: 0.9, cool: [1.6, 2.6], near: 0, far: 6,
      start: () => {
        n.data.clip = (n.data.clip + 1) % 5;
        n.data.loop = 0.62;
      },
      act: (_, __, ___, first) => {
        if (!first || kits.get(n)?.out) return;
        game.fight.shock(n, 6.4, 4.8, 9 * n.f!.dmgK * game.fight.dmgK, CLIPS[n.data.clip]);
        game.feel.addTrauma(0.08);
      },
    },
  ],
};
