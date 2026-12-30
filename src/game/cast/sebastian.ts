import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, hand, lose, loud, pan, spot, WARM } from './kit';
import { part } from './robin';

/**
 * 국물의 세바스찬. Has poured the water before getting on: three minutes, and the whole car smells of it.
 *  whip   a mouthful of noodles, as long as the aisle is wide: beside it
 *  spill  a ladle of soup where the player stands; it stays there, hot and slippery
 *  blow   후우, a cloud of steam
 *  eat    when it goes badly he has some of it, and feels better: the one moment to run at him
 */
declare module '../../entities/Props' {
  interface PropNames {
    ramyun: 1;
    noodles: 1;
    soupBlob: 1;
    oneStick: 1;
  }
}
defineProp('ramyun', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.2, 0.15, 0.24, 26, 1, false), '#f4412f', at(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.2025, 0.186, 0.07, 26, 1, true), '#fff6e4', at(0, 0.035, 0));
  k.add(new THREE.TorusGeometry(0.2, 0.014, 8, 28), '#fffdf5', at(0, 0.12, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.185, 0.185, 0.01, 24), '#d8501c', at(0, 0.118, 0), 0, 0, null, 0.15);
  for (let i = 0; i < 5; i += 1) k.add(new THREE.TorusGeometry(0.05 + i * 0.024, 0.012, 6, 22), '#ffd978', at(0.02 * Math.sin(i * 2), 0.127, 0.02 * Math.cos(i * 2), 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.05, 12, 8), '#fff8ea', at(-0.07, 0.132, 0.06, 1, 0.5, 1));
  k.add(new THREE.SphereGeometry(0.026, 10, 6), '#ffb42e', at(-0.07, 0.152, 0.06, 1, 0.6, 1));
  for (let i = 0; i < 7; i += 1) k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 7), '#58b04a', at(Math.sin(i * 2.4) * 0.11, 0.137, Math.cos(i * 2.4) * 0.11, 1, 1, 1, 0.3, i, 0));
});
// a metre of them, along +z
defineProp('noodles', (k, at) => {
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const pts = Array.from({ length: 9 }, (_, j) => new THREE.Vector3(Math.cos(a + j * 0.5) * 0.045, Math.sin(a + j * 0.5) * 0.045 + Math.sin(j * 1.2) * 0.03, j / 8));
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.013, 5), i % 2 ? '#ffd978' : '#ffe79e', at(0, 0, 0));
  }
});
defineProp('soupBlob', (k, at) => {
  k.add(new THREE.SphereGeometry(0.15, 14, 10), '#e0561f', at(0, 0, 0, 1, 0.8, 1.2), 0, 0, null, 0.12);
  for (let i = 0; i < 5; i += 1) k.add(new THREE.SphereGeometry(0.05, 8, 6), '#ff8a3a', at(Math.sin(i * 1.9) * 0.15, Math.cos(i * 2.3) * 0.08, -0.12 - i * 0.05));
});
defineProp('oneStick', (k, at) => k.add(new THREE.CylinderGeometry(0.012, 0.008, 0.38, 7), '#e9ba72', at(0, 0, 0.1, 1, 1, 1, Math.PI / 2, 0, 0)));

const PUDDLE = new THREE.MeshBasicMaterial({ color: '#c8491a', transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
let disc: THREE.BufferGeometry | null = null;
/** Soup on the floor: hot, and nobody stands in it for long. */
function puddle(n: Npc, game: GameApi, x: number, z: number, r: number, sec: number): void {
  if (!disc) {
    const c = new THREE.Shape();
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      const q = 1 + 0.1 * Math.sin(a * 5) + 0.07 * Math.sin(a * 9 + 1);
      if (i === 0) c.moveTo(Math.cos(a) * q, Math.sin(a) * q);
      else c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    disc = new THREE.ShapeGeometry(c).rotateX(-Math.PI / 2);
  }
  const m = new THREE.Mesh(disc, PUDDLE);
  m.position.set(x, n.room.floorAt(x, z) + 0.012, z);
  m.scale.set(r, 1, r);
  game.scene.add(m);
  game.fight.bits.leave(m, n.room, sec);
  game.fight.cloud({ room: n.room, x, z, r: r * 0.95, dps: 5, life: sec, y: 0.25, color: '#fff1e2', haze: '255,214,180', from: n, rate: 5 });
}
let mist: THREE.Texture | null = null;
/** A wisp of steam; four of them go round and round over the cup. */
function wisp(): THREE.Sprite {
  if (!mist) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(255,255,255,.75)');
    r.addColorStop(0.5, 'rgba(255,250,244,.32)');
    r.addColorStop(1, 'rgba(255,250,244,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    mist = new THREE.CanvasTexture(c);
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, transparent: true, depthWrite: false, fog: false }));
}
WARM.push(() => {
  const g = new THREE.Group();
  const w = wisp();
  w.scale.setScalar(0.01);
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), PUDDLE), w);
  return g;
});

interface Kit {
  cup: THREE.Object3D;
  sticks: THREE.Object3D;
  whip: THREE.Object3D;
  steam: THREE.Sprite[];
}
const kits = new WeakMap<Npc, Kit>();
export const soupKit = (n: Npc): Kit | undefined => kits.get(n);

export function slurp(game: GameApi, n: Npc, sec = 0.5): void {
  const v = loud(game, n, 20);
  game.audio.synth('slurp', (s) => {
    s.sweep(sec, 380, 2600, 5, 0.34 * v, 0, 0.8);
    s.sweep(sec, 900, 3400, 8, 0.12 * v, 0.02, 0.85);
    for (let i = 0; i < sec * 22; i += 1) s.noise(0.018, 900 + i * 60, 4, 0.22 * v, 'bandpass', i / 22);
  }, pan(game, n));
}

const SEAT = new THREE.Vector3();

export const sebastian: VillainDef = {
  name: STARS.soup.name,
  page: '타기 전에 이미 물을 부었다. 국물이 떨어질 자리에서 비키고, 면발은 옆으로 피한다. 먹기 시작하면 체력이 차니까 바로 달려간다',
  style: 'poke',
  busy: true,
  lines: ['3분만 기다려요', '국물이 끝내줘요'],
  arm: { hp: 42, guard: true, ring: 3.6, sight: 14, soft: 0.5 },
  look: {
    skin: '#f3cfae', outfit: 'hoodie', top: '#ffc928', bottom: '#2a2d3a', hairStyle: 'twoblock', hair: '#1e1b1c', slippers: '#2d63cf', socks: '#fffaf0', height: 1.06, width: 1.16, flushed: true, headband: '#fffdf5',
    wear: (t) => {
      // a bib, for somebody who has thought about it
      t.put('chest', shape('bib', () => new THREE.CylinderGeometry(0.15, 0.17, 0.02, 22)), '#fffdf5', 0, 0.93, t.front(0.215), { r: [Math.PI / 2 - 0.1, 0, 0], s: [1, 1, 1.1] });
      const drop = shape('bibSpot', () => new THREE.SphereGeometry(0.03, 8, 6));
      t.put('chest', drop, '#e8432a', 0.05, 0.9, t.front(0.215) + 0.02, { s: [1, 1, 0.3] });
      t.put('chest', drop, '#e8432a', -0.04, 0.98, t.front(0.215) + 0.016, { s: [0.6, 0.7, 0.3] });
    },
  },
  dress: (n) => {
    const cup = makeProp('ramyun');
    cup.position.set(0.12, 0.2, 0.42);
    n.person.chest.add(cup);
    const steam = [0, 1, 2, 3].map(() => wisp());
    cup.add(...steam);
    const sticks = new THREE.Group();
    for (const s of [1, -1]) {
      const m = makeProp('oneStick');
      m.position.x = s * 0.018;
      sticks.add(m);
    }
    n.person.handR.add(sticks);
    sticks.position.set(0, -0.04, 0.06);
    const whip = makeProp('noodles');
    whip.visible = false;
    n.person.root.add(whip);
    kits.set(n, { cup, sticks, whip, steam });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      const k = kits.get(n);
      if (!k || !f || f.state === 'ko' || !k.cup.visible) return;
      const id = f.mv?.id;
      const act = f.state === 'wind' || f.state === 'strike';
      const wind = f.state === 'wind';
      const calm = clamp01(1 - n.person.flinch);
      if (act && id === 'eat') {
        const w = Math.sin(t * 15) * 0.05;
        hand(p, 'L', 1, 0.1, 1.08, 0.36);
        hand(p, 'R', 1, -0.06, 1.2 + w, 0.4);
        p.to('head', 1, 0.45 + w, 0, 0);
        return;
      }
      if (act && id === 'spill') {
        const q = wind ? clamp01(u * 1.2) : 0;
        hand(p, 'L', 1, 0.18, 1.02 + q * 0.3 - s * 0.05, 0.36 - q * 0.36 + s * 0.12);
        hand(p, 'R', 1, -0.05, 1.0 + q * 0.3 - s * 0.05, 0.36 - q * 0.36 + s * 0.12);
        p.to('chest', 1, -0.35 * q + 0.42 * s, 0.3 * q - 0.2 * s, 0);
        return;
      }
      if (act && id === 'blow') {
        hand(p, 'L', 1, 0.1, 1.02, 0.4);
        hand(p, 'R', 1, -0.12, 1.02, 0.4);
        p.to('chest', 1, wind ? -0.3 * u : 0.35, 0, 0);
        p.to('head', 1, wind ? -0.2 * u : 0.1, 0, 0);
        return;
      }
      if (act && (id === 'whip' || id === 'whip2')) {
        hand(p, 'L', 1, 0.16, 0.9, 0.38);
        if (wind) hand(p, 'R', clamp01(u * 1.3), -0.34, 1.36, -0.12, [-1, 0.4, -0.3]);
        else hand(p, 'R', 1, -0.04, 1.06, 0.46);
        p.to('chest', 1, wind ? -0.15 : 0.3, wind ? -0.6 * u : 0.4, 0);
        return;
      }
      hand(p, 'L', calm, 0.12, 0.84, 0.38);
      hand(p, 'R', calm, -0.2, 0.98 + Math.sin(t * 2.4) * 0.02, 0.36);
      p.add('head', 0.1);
    };
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    if (f.awake) game.boss(STARS.soup.name, Math.max(0.012, f.hp / f.max));
    const act = f.state === 'wind' || f.state === 'strike';
    const id = f.mv?.id;
    // the cup goes where the left hand is
    const q = n.person.windup;
    const s = n.person.strike;
    let tilt = 0;
    if (act && id === 'spill') {
      const w = f.state === 'wind' ? q : 0;
      SEAT.set(0.07, 0.36 + 0.3 * w, f.state === 'wind' ? 0.34 - q * 0.3 : 0.5);
      tilt = f.state === 'strike' ? 1.2 * s : -0.2 * q;
    } else if (act && id === 'eat') {
      SEAT.set(0.03, 0.42, 0.36);
      tilt = -0.5;
    } else if (n.data.front) SEAT.set(0, 0.28, 0.46);
    else SEAT.set(0.08, 0.15, 0.42);
    const e = 1 - Math.exp(-dt * 14);
    k.cup.position.lerp(SEAT, e);
    k.cup.rotation.x += (tilt - k.cup.rotation.x) * e;
    if (n.data.show) {
      // from the cup to the mouth
      k.whip.visible = true;
      k.whip.position.set(0.02, 1.27, 0.34);
      k.whip.rotation.set(Math.PI / 2, 0, game.time * 6);
      k.whip.scale.set(1.1, 1.1, 0.3);
    } else if (f.state !== 'strike' || !id?.startsWith('whip')) k.whip.visible = false;
    if (f.state !== 'strike' || id !== 'eat') f.guard = true;
    // steam, everywhere he goes
    k.steam.forEach((w, i) => {
      const a = (game.time * 0.42 + i / 4) % 1;
      w.position.set(Math.sin(game.time * 1.1 + i * 2.3) * 0.09, 0.14 + a * 0.5, Math.cos(game.time * 0.9 + i * 1.7) * 0.07);
      w.scale.setScalar(0.16 + a * 0.3);
      w.material.opacity = Math.sin(a * Math.PI) * 0.85;
    });
  },
  moves: (n, game) => {
    const lash = (q: number): void => {
      const { whip } = kits.get(n)!;
      whip.visible = true;
      whip.position.set(-0.05, 1.02 - n.lift, 0.45);
      whip.scale.set(2.1, 2.1, Math.max(0.05, Math.sin(clamp01(q) * Math.PI) * 4.3));
      whip.rotation.set(0.03, Math.sin(q * 20) * 0.04, q * 5);
      if (q > 0.25 && q < 0.8 && game.fight.tryHit(n, 4.4, 12, 6)) game.fx.pop('찰싹', game.headPos(null), 'hit', 1.1);
    };
    const crack = (): void => game.audio.synth('whip', (s) => s.sweep(0.22, 700, 3800, 2, 0.35 * loud(game, n, 16), 0, 0.7), pan(game, n));
    const roll = (): void => {
      kits.get(n)!.whip.visible = false;
    };
    return [
      {
        id: 'whip', ask: 'side', area: { shape: 'lane', r: 4.4, w: 0.4 }, wind: 0.75, strike: 0.36, recover: 0.8, cool: [0.8, 1.5], near: 0, far: 4.2,
        want: () => 1.5,
        start: () => slurp(game, n, 0.55),
        act: (_, q, __, first) => {
          if (first) crack();
          lash(q);
        },
        end: roll,
        next: () => (part(n) === 3 ? 'whip2' : null),
      },
      {
        id: 'whip2', ask: 'side', area: { shape: 'lane', r: 4.4, w: 0.4 }, wind: 0.6, strike: 0.36, recover: 1.0, cool: [0.8, 1.5], near: 0, far: 4.2,
        want: () => 0,
        act: (_, q, __, first) => {
          if (first) crack();
          lash(q);
        },
        end: roll,
      },
      {
        id: 'spill', ask: 'side', area: { shape: 'round', r: 1.1, there: true }, wind: 0.95, strike: 0.4, recover: 0.9, cool: [1, 1.8], near: 1.6, far: 8,
        want: () => 1.5,
        act: (_, __, ___, first) => {
          const s = n.f!.spot;
          if (!first || !s) return;
          const shots = part(n) === 1 ? 1 : 3;
          for (let i = 0; i < shots; i += 1) {
            const a = game.rng() * 6.3;
            const x = THREE.MathUtils.clamp(s.x + (i ? Math.cos(a) * 1.9 : 0), n.room.minX + 0.6, n.room.maxX - 0.6);
            const z = THREE.MathUtils.clamp(s.z + (i ? Math.sin(a) * 0.9 : 0), n.room.minZ + 0.6, n.room.maxZ - 0.6);
            const y = n.room.floorAt(x, z);
            const r = i ? 0.65 : 1.1;
            game.fight.fire(n, {
              mesh: makeProp('soupBlob'), scale: i ? 0.8 : 1.3, dmg: 0, speed: 8.5, fall: 13, solid: true, r: 0, spin: [4, 0, 2], from: spot(n, 0, 1.5, 0.4), to: new THREE.Vector3(x, y + 0.1, z),
              onLand: (q) => {
                game.audio.synth('splash', (e) => {
                  e.noise(0.28, 900, 0.8, 0.5, 'lowpass');
                  e.sweep(0.3, 1400, 300, 1.2, 0.3);
                });
                game.fx.landDust(q.pos, 10, 2.6);
                const f = n.f;
                if (f && Math.hypot(game.player.pos.x - q.pos.x, game.player.pos.y - q.pos.z) < r + 0.06 && game.body.y - y < 0.5) {
                  game.hurt(12 * f.dmgK * game.fight.dmgK, 0.01, 0.01, 1, n);
                  game.fx.pop('앗 뜨거', game.headPos(null), 'hit', 1.1);
                }
                puddle(n, game, q.pos.x, q.pos.z, r, i ? 4 : 6.5);
              },
            });
          }
        },
      },
      {
        id: 'blow', ask: 'side', area: { shape: 'fan', r: 3.2, w: 0.62 }, wind: 0.85, strike: 0.7, recover: 0.8, cool: [1.2, 2], near: 0, far: 3,
        want: () => (part(n) > 1 ? 1 : 0.5),
        act: (_, q, dt, first) => {
          if (first) game.audio.synth('blow', (s) => s.sweep(0.7, 900, 500, 0.8, 0.4 * loud(game, n, 14), 0, 0.2), pan(game, n));
          n.data.puffs = (n.data.puffs ?? 0) + dt * 60;
          while (n.data.puffs > 1) {
            n.data.puffs -= 1;
            const a = (game.rng() - 0.5) * 1.1 + n.yaw;
            const at = spot(n, 0, 1.15, 0.5);
            const v = 3.5 + game.rng() * 3;
            game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.sin(a) * v, vy: 0.2, vz: Math.cos(a) * v, life: 0.5, size: 0.12, grow: 1.3, color: '#fff6ec' });
          }
          if (q > 0.2 && game.fight.tryHit(n, 3.2, 11, 7)) game.fight.screen.fog(0.9, '255,246,236');
        },
      },
      {
        // the one thing he cannot do with a guard up
        id: 'eat', wind: 0.35, strike: 2.6, recover: 0.5, cool: [2.5, 4], near: 3.2, far: 14, silent: true, area: null, still: true,
        want: () => (n.f!.hp < n.f!.max * 0.62 && game.time - (n.data.ate ?? -99) > 13 ? 2.6 : 0),
        start: () => {
          n.data.ate = game.time;
          game.say(n, '잠깐 한 입만', 1.4, 'loud');
        },
        act: (_, __, dt, first) => {
          const f = n.f!;
          f.guard = false;
          if (first) n.data.sip = 0;
          n.data.sip -= dt;
          f.hp = Math.min(f.max * 0.95, f.hp + f.max * 0.045 * dt);
          if (n.data.sip > 0) return;
          n.data.sip = 0.62;
          slurp(game, n, 0.45);
          game.fx.pop('회복', game.headPos(n), 'good', 1);
        },
        end: () => {
          n.f!.guard = true;
        },
      },
    ];
  },
  react: (_, n, game) => {
    const f = n.f!;
    if (f.mv?.id !== 'eat' || f.state !== 'strike') return null;
    // with his mouth full
    game.fight.stun(n, 2.2);
    game.fx.pop('푸웁', game.headPos(n), 'strike', 1.3);
    const at = spot(n, 0, 1.25, 0.4);
    for (let i = 0; i < 16; i += 1) {
      const a = n.yaw + (game.rng() - 0.5) * 1.6;
      game.fight.motes.puff(at.x, at.y, at.z, { vx: Math.sin(a) * 3, vy: 1 + game.rng() * 2, vz: Math.cos(a) * 3, g: 8, life: 0.7, size: 0.07, color: '#ff9a4a' });
    }
    return null;
  },
  onKo: (n, game) => {
    game.boss('', null);
    const k = kits.get(n);
    if (!k?.cup.visible) return;
    k.whip.visible = false;
    lose(n, game, k.cup, { up: 5.5, away: 1, rest: 0.13, flat: [Math.PI, 0], stay: 20, sound: () => game.audio.bounce(0.8) });
    lose(n, game, k.sticks, { up: 4, away: 2, rest: 0.02, flat: [0, 0], stay: 16 });
    puddle(n, game, n.pos.x, n.pos.y, 0.9, 5);
  },
};
