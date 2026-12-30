import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp, type PropKind } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import type { VillainDef } from './def';
import { clamp01, ease, hand, lose, loud, pan, spot, TAU } from './kit';
import { part } from './robin';

/**
 * 28인치의 안젤라. On the way to the airport, with a suitcase nobody can get past.
 *  roll   드르르륵 down the aisle, let go of: a shoe sends it back to her
 *  swing  round at arm's length: away from her, or under it
 *  drop   up over the head, and down where the player stood
 *  burst  from the second third on it does not stay shut
 */
declare module '../../entities/Props' {
  interface PropNames {
    trunk: 1;
    trunkMid: 1;
    neckPillow: 1;
  }
}
type K = Parameters<Parameters<typeof defineProp>[1]>[0];
type At = Parameters<Parameters<typeof defineProp>[1]>[1];
const SHELL = '#ff5d8f';
const trunk = (k: K, at: At, oy: number): void => {
  k.add(softBox(0.52, 0.74, 0.32, 0.28, 18), SHELL, at(0, 0.47 + oy, 0));
  for (let i = -2; i <= 2; i += 1) k.add(softBox(0.035, 0.7, 0.34, 0.3, 8), '#ff86ac', at(i * 0.095, 0.47 + oy, 0));
  k.add(new THREE.BoxGeometry(0.535, 0.022, 0.335), '#f3e7ee', at(0, 0.5 + oy, 0, 1, 1, 1, 0, 0, Math.PI / 2).multiply(new THREE.Matrix4().makeScale(1.38, 1, 1)));
  for (const x of [-0.2, 0.2]) for (const z of [-0.11, 0.11]) k.add(new THREE.SphereGeometry(0.052, 10, 8), '#20222c', at(x, 0.055 + oy, z));
  for (const x of [-0.13, 0.13]) k.add(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 8), '#d6dbe4', at(x, 0.95 + oy, -0.08));
  k.add(softBox(0.32, 0.045, 0.05, 0.5, 10), '#20222c', at(0, 1.1 + oy, -0.08));
  // where it has been
  k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 18), '#ffe14a', at(-0.12, 0.62 + oy, 0.172, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.BoxGeometry(0.17, 0.1, 0.012), '#3fa7ff', at(0.1, 0.42 + oy, 0.176, 1, 1, 1, 0, 0, 0.2));
  k.add(new THREE.BoxGeometry(0.13, 0.13, 0.012), '#fffdf5', at(-0.08, 0.28 + oy, 0.172, 1, 1, 1, 0, 0, -0.3));
};
defineProp('trunk', (k, at) => trunk(k, at, 0));
defineProp('trunkMid', (k, at) => trunk(k, at, -0.47));
defineProp('neckPillow', (k, at) => k.add(new THREE.TorusGeometry(0.17, 0.068, 12, 24, Math.PI * 1.5), '#8fd3ff', at(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, -Math.PI * 0.25)));

interface Kit {
  bag: THREE.Object3D;
  /** Where it is in her space, eased. */
  at: THREE.Vector3;
  tilt: number;
  back: number;
}
const kits = new WeakMap<Npc, Kit>();
export const angelaKit = (n: Npc): Kit | undefined => kits.get(n);
export const PACKED: PropKind[] = ['socks', 'slipper', 'gTights', 'gPatch', 'headset', 'umbrella'];

export const angela: VillainDef = {
  name: STARS.trunk.name,
  page: '공항 가는 길이라 바쁘다. 굴러오는 캐리어는 차면 주인한테 돌아간다. 휘두르면 물러나고, 머리 위로 들면 그 자리에서 나온다',
  style: 'swing',
  busy: true,
  lines: ['비행기 놓쳐요', '이거 꽤 무거워요'],
  arm: { hp: 42, guard: true, ring: 3.4, sight: 14, soft: 0.5 },
  look: {
    skin: '#f3d0b2', outfit: 'coat', top: '#f2dcc0', bottom: '#4a4642', hairStyle: 'long', hair: '#7a3b2a', shoes: '#c4373a', height: 1.04, width: 1.0, shades: '#1a1c26', scarf: '#ff5d8f',
    wear: (t) => {
      // a hat for a beach that is still nine hours away
      const brim = shape('sunBrim', () => softBox(0.86, 0.035, 0.86, 0.8, 26));
      const crown = shape('sunCrown', () => new THREE.CylinderGeometry(0.19, 0.24, 0.17, 20));
      t.put('head', brim, '#fff3d6', 0, 1.58, 0, { r: [-0.1, 0, 0.06] });
      t.put('head', crown, '#fff3d6', 0, 1.67, -0.01, { r: [-0.1, 0, 0.06] });
      t.put('head', shape('sunBand', () => new THREE.CylinderGeometry(0.236, 0.246, 0.05, 20)), '#ff5d8f', 0, 1.615, 0, { r: [-0.1, 0, 0.06] });
    },
  },
  dress: (n) => {
    const bag = makeProp('trunk');
    n.person.root.add(bag);
    kits.set(n, { bag, at: new THREE.Vector3(-0.46, 0, 0.12), tilt: 0, back: 0 });
    const pillow = makeProp('neckPillow');
    pillow.position.set(0, 1.12 * n.person.look.height - 0.68 * n.person.look.height, 0.0);
    n.person.chest.add(pillow);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      const k = kits.get(n);
      if (!k || !f || f.state === 'ko') return;
      const id = f.mv?.id;
      const act = f.state === 'wind' || f.state === 'strike';
      const wind = f.state === 'wind';
      if (!k.bag.visible) {
        if (f.state === 'recover') {
          p.to('chest', 1, 0.1, Math.sin(t * 3) * 0.3, 0);
          hand(p, 'L', 1, 0.36, 0.9, 0.2, [1, -0.6, -0.2]);
          hand(p, 'R', 1, -0.36, 0.9, 0.2, [-1, -0.6, -0.2]);
        }
        return;
      }
      if (act && id === 'drop') {
        const q = wind ? ease(clamp01(u * 1.2)) : 1 - s;
        hand(p, 'L', 1, 0.2, 0.95 + q * 0.42, 0.42 - q * 0.3);
        hand(p, 'R', 1, -0.2, 0.95 + q * 0.42, 0.42 - q * 0.3);
        p.add('chest', -0.3 * q + 0.4 * s);
        return;
      }
      if (act && (id === 'roll' || id === 'burst')) {
        p.to('chest', 1, 0.2 + 0.3 * s, 0, 0);
        hand(p, 'L', 1, 0.12, 1.02, 0.4);
        hand(p, 'R', 1, -0.12, 1.02, 0.4);
        return;
      }
      if (act && id === 'swing') {
        p.to('chest', 1, 0.1, wind ? 0.5 * u : 0, 0);
        hand(p, 'L', 1, 0.08, 0.92, 0.45);
        hand(p, 'R', 1, -0.08, 0.92, 0.45);
        return;
      }
      // one hand on the handle, the other on the hat
      hand(p, 'R', 1, -0.42, 0.96, 0.08, [-1, -0.4, -0.3]);
      hand(p, 'L', 1, 0.32, 0.86 + Math.sin(t * 2.2) * 0.02, 0.05, [1, -0.3, -0.5]);
      p.add('chest', 0, 0.12, -0.05);
    };
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f || f.state === 'ko') return;
    if (f.awake) game.boss(STARS.trunk.name, Math.max(0.012, f.hp / f.max));
    const id = f.mv?.id;
    const wind = f.state === 'wind';
    const strike = f.state === 'strike';
    const u = n.person.windup;
    let [x, y, z, tilt] = [-0.46, 0, 0.12, 0];
    if (wind || strike) {
      if (id === 'roll' || id === 'burst') [x, y, z, tilt] = [0, 0, 0.62 - (wind ? u * 0.2 : 0), wind ? -0.16 * u : 0.1];
      else if (id === 'swing') [x, y, z, tilt] = [0, 0.32, 0.95, -0.75];
      else if (id === 'drop') [x, y, z, tilt] = [0, 1.05 * ease(clamp01(u * 1.2)), 0.42 - 0.28 * u, -0.25];
    }
    else if (n.data.front) [y, z] = [n.data.drop ? 0.5 : 0, 0.5];
    k.at.lerp(new THREE.Vector3(x, y, z), 1 - Math.exp(-dt * 14));
    k.tilt += (tilt - k.tilt) * (1 - Math.exp(-dt * 14));
    k.bag.position.copy(k.at);
    k.bag.rotation.set(k.tilt, 0, 0);
    // there is always another one up on the rack
    if (!k.bag.visible && f.state === 'near') {
      k.bag.visible = true;
      k.at.set(-0.46, 0.5, 0.12);
      game.audio.wallThud(0.7);
      game.fx.pop('하나 더', spot(n, -0.4, 1.4, 0.2), 'snap', 1);
      game.fx.landDust(spot(n, -0.46, 0.05, 0.12), 8, 2);
    }
  },
  moves: (n, game) => [
    {
      id: 'roll', ask: 'side', area: { shape: 'lane', r: 10, w: 0.42 }, wind: 0.8, strike: 0.25, recover: 1.7, cool: [0.6, 1.3], near: 2, far: 10,
      want: () => 1.6,
      start: () => {
        game.audio.synth('trunkUp', (s) => s.sweep(0.7, 180, 420, 2, 0.2 * loud(game, n, 20), 0, 0.9), pan(game, n));
      },
      act: (_, __, ___, first) => {
        if (!first) return;
        const k = kits.get(n)!;
        const f = n.f!;
        k.bag.visible = false;
        const from = spot(n, 0, 0.49, 0.8);
        let roll = 0;
        game.fight.fire(n, {
          mesh: makeProp('trunkMid'), scale: 1, dmg: 13, speed: 9, fall: 0, r: 0.6, life: 2.2, spin: [0, 0, 0], from, to: from.clone().addScaledVector(new THREE.Vector3(f.dx, 0, f.dz), 10),
          fly: (s, dt) => {
            roll -= dt;
            s.mesh.rotation.set(0, Math.atan2(s.vel.x, s.vel.z), s.back ? s.mesh.rotation.z + dt * 14 : Math.sin(s.life * 40) * 0.03);
            if (roll > 0 || s.back) return;
            roll = 0.09;
            game.audio.synth('trunkRoll', (q) => q.noise(0.1, 210, 1.2, 0.42 * loud(game, n, 24), 'bandpass'));
            game.fx.landDust(new THREE.Vector3(s.pos.x, n.room.floorAt(s.pos.x, s.pos.z) + 0.05, s.pos.z), 2, 1.2);
          },
          onLand: (s, wall) => {
            game.audio.wallThud(1);
            s.mesh.rotation.set(0, s.mesh.rotation.y, 0);
            s.mesh.position.y = n.room.floorAt(s.pos.x, s.pos.z) + 0.47;
            if (wall) game.fx.burst(s.pos, 0.8, 0.04);
            game.fight.bits.leave(s.mesh, n.room, 2.4);
            return true;
          },
        });
      },
    },
    {
      id: 'swing', ask: 'side', area: { shape: 'round', r: 2.0 }, wind: 0.85, strike: 0.62, recover: 1.0, cool: [0.9, 1.7], near: 0, far: 2.3,
      want: () => 1.5,
      act: (_, q, dt, first) => {
        if (first) game.audio.throwWhoosh(1.3);
        n.yaw += (TAU / 0.62) * dt;
        if (q > 0.08 && game.fight.tryHit(n, 2.05, 14, 9, { round: true, high: 1.25 })) game.audio.bagHit(1.1);
        const at = spot(n, 0, 0.6, 1.1);
        game.fight.motes.puff(at.x, at.y, at.z, { life: 0.25, size: 0.2, grow: 1.4, color: '#ffc2d6' });
      },
    },
    {
      id: 'drop', ask: 'side', area: { shape: 'round', r: 1.15, there: true }, wind: 1.0, strike: 0.42, recover: 1.3, cool: [0.8, 1.6], near: 1.2, far: 5.5,
      act: (_, q, __, first) => {
        const k = kits.get(n)!;
        const s = n.f!.spot;
        if (!s) return true;
        if (first) {
          k.bag.visible = false;
          const m = makeProp('trunkMid');
          m.position.copy(spot(n, 0, 1.75, 0.3));
          m.rotation.y = n.yaw;
          game.scene.add(m);
          drops.set(n, m);
          game.audio.throwWhoosh(1);
        }
        const m = drops.get(n);
        if (!m) return undefined;
        const e = clamp01(q * 1.1);
        const a = spot(n, 0, 1.75, 0.3);
        const f = n.room.floorAt(s.x, s.z);
        m.position.set(a.x + (s.x - a.x) * e, a.y + (f + 0.42 - a.y) * e * e + Math.sin(e * Math.PI) * 0.12, a.z + (s.z - a.z) * e);
        m.rotation.x = e * 1.4;
        if (e < 1) return undefined;
        drops.delete(n);
        m.rotation.x = Math.PI / 2;
        m.position.y = f + 0.17;
        if (game.fight.tryHit(n, 9, 15, 6, { round: true })) game.audio.bagHit(1.2);
        game.audio.wallThud(1.3);
        game.feel.addTrauma(0.35);
        game.fx.landDust(m.position, 16, 3.4);
        game.fight.shock(n, 0.5, 6, 0, '#ff9ac0');
        game.fight.bits.leave(m, n.room, 1.6);
        return true;
      },
      end: () => {
        const m = drops.get(n);
        m?.removeFromParent();
        drops.delete(n);
      },
    },
    {
      id: 'burst', ask: 'back', wind: 0.9, strike: 1.25, recover: 1.1, cool: [1, 1.8], near: 2.4, far: 9,
      want: () => (part(n) > 1 ? 1.4 : 0),
      start: () => {
        game.say(n, '아 지퍼', 1.1, 'loud');
        game.audio.zip();
      },
      act: (_, q, dt) => {
        const f = n.f!;
        game.fight.aimAt(n, dt, 9);
        const i = Math.floor(q * 6);
        if (i < f.shots - 1 || f.shots > 6) return;
        f.shots += 1;
        game.fight.fire(n, { prop: PACKED[i % PACKED.length], dmg: 6, scale: 1.7, speed: 9.5, spread: [0, 0.12, -0.12, 0.04, -0.06, 0][i % 6], from: spot(n, 0, 0.75, 0.7) });
        game.audio.papers(0.8, pan(game, n));
      },
    },
  ],
  onKo: (n, game) => {
    game.boss('', null);
    const k = kits.get(n);
    if (!k?.bag.visible) return;
    k.bag.visible = false;
    const m = makeProp('trunkMid');
    m.position.copy(spot(n, -0.4, 0.6, 0.2));
    game.scene.add(m);
    lose(n, game, m, { up: 4.5, away: 1.4, rest: 0.17, flat: [Math.PI / 2, 0], stay: 20, sound: () => game.audio.wallThud(1) });
    for (const p of PACKED) {
      const o = makeProp(p);
      o.scale.setScalar(1.5);
      o.position.copy(spot(n, 0, 0.8, 0.2));
      game.scene.add(o);
      lose(n, game, o, { up: 4 + game.rng() * 3, away: 1 + game.rng() * 2, rest: 0.05, stay: 14 });
    }
  },
};
const drops = new WeakMap<Npc, THREE.Object3D>();
/** The lock. */
export function trunkClack(game: GameApi, v = 1): void {
  game.audio.synth('trunkClack', (s) => {
    s.knock([420, 980, 2200], 0.3 * v, 0.07);
    s.noise(0.08, 260, 1.2, 0.4 * v, 'lowpass');
  });
}
