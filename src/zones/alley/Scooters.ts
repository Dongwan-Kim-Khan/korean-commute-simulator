import * as THREE from 'three';
import { toyMaterial } from '../../entities/Toy';
import { ink, placard } from '../../game/cast/alley';
import type { GameApi, ShadowPut } from '../../game/zone';
import { MIRRORED } from '../../world/AlleyWorld';
import { halo, paintSign } from '../../world/Baked';
import type { Room } from '../../world/Rooms';
import type { Loose } from './Loose';
import { rider, scooter } from './things';

/**
 * 총알배달. Somebody's chicken comes out of the side street with a horn, at eleven metres a second, and takes
 * along whoever stands on the crossing, whichever side they are on.
 */
const V = 11.5;
const X = new THREE.Vector3();

export class Scooters {
  readonly group = new THREE.Group();
  private readonly bike = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly bare: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly lamp: THREE.Sprite;
  /** Seconds to the next one; it is announced a second before it is there. */
  private wait = 3;
  private on = false;
  private warned = 0;
  private x = 57;
  private z = 0;
  private dir = 1;
  private met = new Set<object>();
  private wob = 0;
  /** The rider has got off, one way or the other. */
  private alone = false;
  private speed = V;
  active = false;
  count = 0;

  constructor(private readonly game: GameApi, private readonly loose: Loose, private readonly rooms: { n: Room; mid: Room; s: Room }) {
    const mat = toyMaterial();
    this.body = new THREE.Mesh(scooter(true), mat);
    this.bare = new THREE.Mesh(scooter(false), mat);
    const name = placard('delivery', 0.5, 0.3, (g, w, h) => paintSign(g, 0, 0, w, h, '총알배달', ink('#ffc62e', '#b3201c', { pad: 0.06 })), 1);
    for (const s of [1, -1]) {
      const m = name.clone();
      m.position.set(s * 0.316, 1.14, -0.72);
      m.rotation.y = (s * Math.PI) / 2;
      this.bike.add(m);
    }
    const back = name.clone();
    back.position.set(0, 1.14, -1.005);
    back.rotation.y = Math.PI;
    this.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: '#fff0c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lamp.position.set(0, 0.92, 0.78);
    this.lamp.scale.setScalar(2.6);
    // the light on the road in front of it: seen before the thing itself
    const g = new THREE.PlaneGeometry(4.6, 11).rotateX(-Math.PI / 2).translate(0, 0.02, 6.2);
    this.beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: halo(), color: '#ffe9b0', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.beam.renderOrder = -5;
    this.bike.add(this.body, this.bare, back, this.lamp, this.beam);
    this.bike.traverse((o) => o.layers.enable(MIRRORED));
    this.beam.layers.disable(MIRRORED);
    this.bike.visible = false;
    this.group.add(this.bike);
  }

  clear(): void {
    this.on = false;
    this.active = false;
    this.wait = 3;
    this.count = 0;
    this.bike.visible = false;
    this.game.audio.drone('scooter', 0, 200);
  }

  private pan(): number {
    const { game } = this;
    const dx = this.x - game.player.pos.x;
    const dz = this.z - game.player.pos.y;
    return THREE.MathUtils.clamp((-Math.cos(game.camYaw) * dx + Math.sin(game.camYaw) * dz) / (Math.hypot(dx, dz) || 1), -1, 1);
  }

  private start(): void {
    const { game } = this;
    this.on = true;
    this.alone = false;
    this.speed = V;
    this.warned = 0;
    this.met.clear();
    this.count += 1;
    this.dir = this.count % 2 ? 1 : -1;
    this.z = this.dir > 0 ? -19.5 : 18.5;
    // the second lane, now and then the one the player stands on
    const px = game.player.pos.x;
    this.x = px > 55.6 && px < 59.4 && game.rng() < 0.55 ? THREE.MathUtils.clamp(px, 55.9, 59.1) : 56 + game.rng() * 3;
    this.wob = game.rng() * 6;
    this.body.visible = true;
    this.bare.visible = false;
    this.bike.visible = true;
    // a horn from the dark, a good second before it is here
    this.horn();
  }

  private horn(): void {
    const v = Math.max(0.15, 1 - Math.hypot(this.x - this.game.player.pos.x, this.game.player.pos.y) / 34);
    this.game.audio.synth('scooterHorn', (s) => {
      for (const [t, d] of [[0, 0.13], [0.2, 0.34]]) {
        s.tone(620, d, 'square', 0.13 * v, 612, t);
        s.tone(782, d, 'square', 0.1 * v, 774, t);
      }
    }, this.pan());
  }

  update(dt: number): void {
    const { game } = this;
    const { player, body } = game;
    if (!this.on) {
      if (!this.active) return;
      this.wait -= dt;
      if (this.wait <= 0) this.start();
      return;
    }
    this.z += this.dir * this.speed * dt;
    const swerve = Math.sin(this.z * 0.7 + this.wob) * (this.alone ? 0.5 : 0.07);
    const x = this.x + swerve;
    this.bike.position.set(x, 0, this.z);
    this.bike.rotation.set(0, this.dir > 0 ? 0 : Math.PI, 0);
    this.bike.rotation.z = Math.cos(this.z * 0.7 + this.wob) * (this.alone ? 0.35 : 0.08) * this.dir;
    const dist = Math.hypot(x - player.pos.x, this.z - player.pos.y);
    game.audio.drone('scooter', Math.max(0, 1 - dist / 24) ** 1.5 * 0.55, 130 + this.speed * 9, { type: 'lowpass', rate: 1.5, q: 2.4 });
    if (this.warned === 0 && Math.abs(this.z) < 8 && !this.alone) {
      this.warned = 1;
      this.horn();
      game.sayAt(() => X.set(this.bike.position.x, 2.3, this.bike.position.z), ['비켜요 비켜', '배달이요', '치킨 식어요'][this.count % 3], 1, 'loud');
    }
    const room = this.z < this.rooms.mid.minZ ? this.rooms.n : this.z > this.rooms.mid.maxZ ? this.rooms.s : this.rooms.mid;
    // ---- whoever is on the crossing
    const front = this.z + this.dir * 0.5;
    if (!this.met.has(player) && Math.abs(player.pos.x - x) < 0.72 && Math.abs(player.pos.y - front) < 0.95 && player.room.space === room.space) {
      if (body.move === 'fly' && !this.alone) {
        // both feet first: the rider stays, the chicken goes on
        this.met.add(player);
        this.unseat();
      } else if (body.y < 1.25 && !body.safe) {
        this.met.add(player);
        if (game.hurt(14, 0, this.dir, 8)) {
          game.fx.pop('끼익', game.headPos(null), 'hit', 1.1);
          game.audio.brake();
          game.knockDown((player.pos.x < x ? -1 : 1) * 2.2, this.dir * 5.5);
        }
      } else if (body.y >= 1.25) {
        this.met.add(player);
        game.fx.pop('휙', game.headPos(null), 'small', 1);
      }
    }
    for (const n of game.npcs) {
      if (this.met.has(n) || !n.canInteract || n.f?.state === 'ko' || Math.abs(n.pos.x - x) > 0.75 || Math.abs(n.pos.y - front) > 1) continue;
      this.met.add(n);
      game.strike(n, { kind: 'vehicle', dx: (n.pos.x < x ? -1 : 1) * 0.35, dz: this.dir * 0.94, dmg: 5 }, 0.95);
      game.fx.pop('배달 사고', game.headPos(n), 'strike', 1.1);
    }
    for (const it of this.loose.items) {
      if (it.moving || Math.abs(it.p.x - x) > 0.8 || Math.abs(it.p.z - front) > 0.9) continue;
      this.loose.launch(it, (it.p.x < x ? -1 : 1) * 0.5, this.dir * 0.86, 1.1, true);
    }
    if (this.alone) this.speed = Math.max(3, this.speed - dt * 3.4);
    // spray from the wheels
    if (dist < 22 && Math.floor(this.z * 1.6) !== Math.floor((this.z - this.dir * this.speed * dt) * 1.6)) {
      for (const s of [1, -1]) game.fight.motes.puff(x + s * 0.2, 0.12, this.z - this.dir * 0.8, { vx: s * 1.3, vy: 1.1, vz: -this.dir * 1.5, g: 5, life: 0.42, size: 0.16, grow: 1.4, color: '#aab4cc' });
    }
    if (this.z < -20 || this.z > 19) {
      this.on = false;
      this.bike.visible = false;
      this.wait = 6.5 + game.rng() * 4;
      game.audio.drone('scooter', 0, 200);
      if (this.alone) game.later(200, () => {
        game.audio.debris();
        game.audio.glass();
      });
    }
  }

  private unseat(): void {
    const { game } = this;
    this.alone = true;
    this.body.visible = false;
    this.bare.visible = true;
    game.audio.kickHit(1.25);
    game.hitstop(0.09);
    game.slowmo(0.5);
    game.feel.addTrauma(0.5);
    game.fx.burst(X.set(this.bike.position.x, 1.2, this.z), 1.2, 0.06);
    game.fx.pop('하차', X.set(this.bike.position.x, 2.1, this.z), 'strike', 1.3);
    game.heal(8);
    game.stat('flies');
    game.body.rebound();
    // the rider sits down on the road and thinks about it
    const r = new THREE.Mesh(rider(), this.body.material);
    r.layers.enable(MIRRORED);
    r.position.set(this.bike.position.x, 0.5, this.z);
    r.rotation.y = this.bike.rotation.y;
    game.scene.add(r);
    game.fight.bits.drop(r, this.rooms.mid, { v: [(game.rng() - 0.5) * 2, 4.6, this.dir * 3.4], spin: [0, 5, 0], stay: 7, rest: 0.02, flat: [0, 0], bounce: 0.3, onLand: () => game.audio.bounce(0.9) });
    game.sayAt(() => X.set(this.x, 1.2, 0), '제 치킨', 1.6, 'loud');
  }

  shadows(put: ShadowPut): void {
    if (this.on) put(this.bike.position.x, 0, this.z, 0.7, 0, 0.5, 1.9, 0);
  }

}
