import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { TOY } from '../../entities/Toy';
import { hand } from '../../game/cast/kit';
import { spawnFoe } from '../../game/foes';
import type { GameApi, ShadowPut, Zone } from '../../game/zone';
import { MIRRORED, type AlleyWorld } from '../../world/AlleyWorld';
import type { Box2, Room } from '../../world/Rooms';
import type { Loose } from './Loose';
import { keg, KEG_R } from './things';

/**
 * 맥주 배달. A lorry at the end of the tents, its tail board down, and somebody on it who should have tied the
 * kegs. They come down the alley one after the other: over them, or back where they came from.
 */
const AT = { x: 70.3, z: -2.5 };
const SAY = ['어어 굴러간다', '조심하세요', '거기 비켜요', '저거 좀 잡아 줘요'];
const Y = new THREE.Vector3(0, 1, 0);
const AXIS = new THREE.Vector3();
const Q = new THREE.Quaternion();

export class Lorry {
  readonly group = new THREE.Group();
  private readonly solids: Box2[] = [
    { minX: AT.x - 2.5, maxX: AT.x + 1.15, minZ: AT.z - 1, maxZ: AT.z + 1, top: 1.42, stand: 1.42, stuff: 'metal' },
    { minX: AT.x + 1.15, maxX: AT.x + 2.75, minZ: AT.z - 1, maxZ: AT.z + 1, top: 2.1, stand: false, stuff: 'metal' },
  ];
  man: Npc | null = null;
  private readonly kegGeo = keg();

  constructor(private readonly game: GameApi, private readonly zone: Zone, private readonly world: AlleyWorld, private readonly loose: Loose) {}

  /** The lorry itself, once the world is there. */
  place(): void {
    const l = this.world.thing('lorry');
    l.position.set(AT.x, 0, AT.z);
    this.group.add(l);
  }

  reset(room: Room): void {
    this.man = null;
    for (const b of this.solids) if (!room.obstacles.includes(b)) room.obstacles.push(b);
  }

  /** Somebody who is having a bad evening himself. */
  job(room: Room): () => void {
    return () => {
      const { game } = this;
      const n = spawnFoe(game, this.zone, 'throw', room, AT.x - 3.1, AT.z, {
        sight: 0, hp: 3, bare: true, ring: 9, lines: ['어어 굴러간다'],
        look: { outfit: 'casual', top: '#e8b23a', sleeves: '#f6f1e2', bottom: '#33456f', hairStyle: 'cap', hat: '#2f8a5a', apron: '#2f8a5a', backpack: undefined, phone: false },
      });
      n.label = '맥주 배달';
      n.lift = 0.32;
      this.man = n;
      const f = n.f!;
      f.brain = (_, dt) => {
        // stays on his ramp
        n.pos.set(AT.x - 3.1, AT.z);
        const { player } = game;
        let a = Math.atan2(player.pos.x - n.pos.x, player.pos.y - n.pos.y) - n.yaw;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        n.yaw += a * (1 - Math.exp(-dt * 6));
        n.person.walkAmount *= 0.8;
        const d = game.fight.dist(n);
        if (f.cool <= 0 && d > 2.4 && d < 17) game.fight.go(n, 'roll', true);
        return true;
      };
      f.moves = [{
        id: 'roll', wind: 0.72, strike: 0.3, recover: 0.4, cool: [0.75, 1.5], near: 2.4, far: 17,
        start: () => {
          n.data.i = (n.data.i ?? -1) + 1;
          game.say(n, SAY[n.data.i % SAY.length], 1.1, 'loud');
          game.hint('kegs', '{jump} 넘기  {hit} 되차기', { dur: 3.6 });
        },
        act: (_, __, ___, first) => {
          if (first) this.send(n);
        },
      }];
      n.person.own = (p, _t, u, s) => {
        if (f.state === 'ko') return;
        const k = Math.max(u, s);
        // both hands on the next one
        p.add('chest', 0.45 * k, 0, 0);
        hand(p, 'L', k, 0.17, 0.72 - s * 0.1, 0.34 + s * 0.1);
        hand(p, 'R', k, -0.17, 0.72 - s * 0.1, 0.34 + s * 0.1);
      };
      f.onKo = () => {
        n.lift = 0;
        game.say(n, '오늘 배달 끝', 1.6, 'loud');
      };
    };
  }

  private send(n: Npc): void {
    const { game } = this;
    const { player } = game;
    const m = new THREE.Mesh(this.kegGeo, TOY);
    m.layers.enable(MIRRORED);
    // the middle of it is what flies
    const mesh = new THREE.Group();
    m.position.y = -0.285;
    mesh.add(m);
    const from = new THREE.Vector3(AT.x - 3.9, KEG_R, AT.z + (game.rng() - 0.5) * 0.9);
    const lead = 0.35;
    const to = new THREE.Vector3(player.pos.x + player.vel.x * lead, KEG_R, player.pos.y + player.vel.y * lead);
    let roll = 0;
    game.audio.synth('kegDrop', (s) => {
      s.tone(170, 0.4, 'triangle', 0.4, 120);
      s.tone(388, 0.3, 'sine', 0.16);
      s.noise(0.08, 900, 1.4, 0.3);
    });
    const done = (x: number, z: number, vx: number, vz: number, room: Room, mine: boolean): void => {
      this.loose.roll(room, x, z, vx, vz, mine);
    };
    game.fight.fire(n, {
      mesh, scale: 1, dmg: 9, speed: 7.4, fall: 0, from, to, r: 0.62, life: 2.9, spin: [0, 0, 0],
      fly: (s, dt) => {
        const v = Math.hypot(s.vel.x, s.vel.z) || 1;
        if (!s.back) {
          s.pos.y = KEG_R;
          s.vel.y = 0;
        }
        roll += (v / KEG_R) * dt;
        AXIS.set(s.vel.z / v, 0, -s.vel.x / v);
        mesh.quaternion.setFromUnitVectors(Y, AXIS).multiply(Q.setFromAxisAngle(Y, roll));
        for (const it of this.loose.items) {
          if (it.moving || Math.hypot(it.p.x - s.pos.x, it.p.z - s.pos.z) > 0.7) continue;
          this.loose.launch(it, s.vel.x / v, s.vel.z / v, 0.9, s.back);
        }
        if (s.life < 0.06 && mesh.visible) {
          mesh.visible = false;
          done(s.pos.x, s.pos.z, s.vel.x * 0.7, s.vel.z * 0.7, s.room, true);
        }
      },
      onHit: (s) => {
        const v = Math.hypot(s.vel.x, s.vel.z) || 1;
        if (!game.hurt(s.dmg, s.vel.x / v, s.vel.z / v, 5, n)) return false;
        game.fx.pop('쿵', game.headPos(null), 'hit', 1);
        done(s.pos.x, s.pos.z, s.vel.x * 0.5, s.vel.z * 0.5 + 1, s.room, true);
        return true;
      },
      onBack: (o, s) => {
        const v = Math.hypot(s.vel.x, s.vel.z) || 1;
        game.strike(o, { kind: 'thrown', dx: s.vel.x / v, dz: s.vel.z / v, dmg: 3 }, 1.15);
        done(s.pos.x, s.pos.z, s.vel.x * 0.5, s.vel.z * 0.5, s.room, true);
        return true;
      },
      onLand: (s, wall) => {
        if (!wall || !mesh.visible) return;
        const x = wall === 'minX' || wall === 'maxX' ? -0.5 : 0.6;
        const z = wall === 'minZ' || wall === 'maxZ' ? -0.5 : 0.6;
        done(THREE.MathUtils.clamp(s.pos.x, s.room.minX + 0.3, s.room.maxX - 0.3), THREE.MathUtils.clamp(s.pos.z, s.room.minZ + 0.3, s.room.maxZ - 0.3), s.vel.x * x, s.vel.z * z, s.room, s.back);
      },
    });
  }

  shadows(put: ShadowPut): void {
    if (Math.abs(this.game.camera.position.x - AT.x) < 26) {
      put(AT.x + 0.7, 0, AT.z, 1.5, 0, 0.6, 1.8, Math.PI / 2);
      put(AT.x - 1.6, 0, AT.z, 1.3, 0, 0.55, 1.6, Math.PI / 2);
    }
    for (const s of this.game.fight.shots) if (s.pos.y < 0.4) put(s.pos.x, 0, s.pos.z, 0.34, 0, 0.5);
  }
}
