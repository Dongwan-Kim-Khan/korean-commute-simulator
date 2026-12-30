import * as THREE from 'three';
import { Hose } from '../../entities/Hose';
import type { Npc } from '../../entities/Npc';
import { Sink, softBox, toyMaterial } from '../../entities/Toy';
import { sign } from '../../game/cast/kit';
import type { GameApi, ShadowPut } from '../../game/zone';
import { MIRRORED } from '../../world/AlleyWorld';
import { sameSpace, type Box2, type Room } from '../../world/Rooms';
import { at } from './things';

/**
 * 풍선 인형 in front of a shop that has just opened. It leans back, and then it lies down across the lane on top of
 * whoever is there. One slides under it, keeps to the other side, or puts a foot in the blower: then it lies down
 * on the people one looks at.
 */
const LONG = 3.2;
const BASE = 0.6;
const RED = '#dd1f16';
const SKIN = '#ffb52e';
const Y = new THREE.Vector3(0, 1, 0);
const T = new THREE.Vector3();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const SLAP = ['어', '이거 뭐야', '풍선이 때렸어요', '사장님'];

export class Dancer {
  readonly group = new THREE.Group();
  private readonly tube: Hose;
  private readonly arms: Hose[];
  private readonly face: THREE.Mesh;
  private readonly bib: THREE.Mesh;
  /** 0 upright, 1 lying across the lane, below 0 leaning back. */
  private bend = 0;
  private v = 0;
  private want = 0;
  /** The way it bows: (sin, cos). */
  private yaw = 0;
  /** How much air is in it. */
  private air = 1;
  private t = 0;
  private act: 'up' | 'wind' | 'down' | 'limp' = 'up';
  private actT = 0;
  private next = 1.6;
  private mine = false;
  private readonly met = new Set<Npc>();
  private hitMe = false;
  private n = 0;

  constructor(private readonly game: GameApi, private readonly room: Room, private readonly x: number, private readonly z: number) {
    this.tube = new Hose(20, 11, (u) => (u > 0.76 ? SKIN : RED), 0.1);
    this.arms = [0, 1].map(() => new Hose(9, 7, (u) => (u > 0.72 ? SKIN : RED), 0.1));
    const box = new Sink();
    box.add(softBox(0.62, 0.5, 0.62, 0.14, 12), '#2f3a55', at(0, 0.26, 0));
    box.add(new THREE.CylinderGeometry(0.2, 0.23, 0.12, 16), '#20283c', at(0, 0.55, 0));
    box.add(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16), '#11151f', at(0, 0.27, 0.315, 1, 1, 1, Math.PI / 2));
    for (let i = 0; i < 4; i += 1) box.add(softBox(0.34, 0.018, 0.02, 0.4, 6), '#8f9bb8', at(0, 0.27, 0.328, 1, 1, 1, 0, 0, (i * Math.PI) / 4));
    const f = new Sink();
    for (const s of [1, -1]) {
      f.add(new THREE.SphereGeometry(0.062, 12, 9), '#fffdf6', at(s * 0.085, 0.07, 0.165, 1, 1.25, 0.5));
      f.add(new THREE.SphereGeometry(0.03, 9, 7), '#201a22', at(s * 0.085, 0.06, 0.197, 1, 1.3, 0.5));
    }
    f.add(new THREE.TorusGeometry(0.105, 0.017, 6, 14, Math.PI), '#201a22', at(0, -0.06, 0.18, 1, 0.9, 0.6, 0, 0, Math.PI));
    // hair in the wind
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      f.add(new THREE.ConeGeometry(0.035, 0.42, 6), i % 2 ? '#ffd84a' : '#3aa0ff', at(Math.cos(a) * 0.13, 0.52, Math.sin(a) * 0.13, 1, 1, 0.5, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5));
    }
    this.face = new THREE.Mesh(f.build(false), toyMaterial());
    this.bib = sign('신장\n개업', 0.27, 0.36, { bg: '#fff3c4', ink: '#c0211a' });
    const blower = new THREE.Mesh(box.build(false), toyMaterial());
    this.group.add(blower, this.tube.mesh, this.face, this.bib, ...this.arms.map((a) => a.mesh));
    this.group.position.set(x, 0, z);
    this.group.traverse((o) => o.layers.enable(MIRRORED));
    const solid: Box2 = { minX: x - 0.31, maxX: x + 0.31, minZ: z - 0.31, maxZ: z + 0.31, top: 1.6, stuff: 'metal', onKick: (dx, dz) => this.kicked(dx, dz) };
    room.obstacles.push(solid);
    this.shape(0);
  }

  reset(): void {
    this.bend = 0;
    this.v = 0;
    this.want = 0;
    this.air = 1;
    this.act = 'up';
    this.actT = 0;
    this.next = 1.6;
    this.mine = false;
  }

  /** The nearest one it could reach. */
  private near(): Npc | null {
    let best = LONG;
    let out: Npc | null = null;
    for (const n of this.game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.standing || !sameSpace(n.room, this.room)) continue;
      const d = Math.hypot(n.pos.x - this.x, n.pos.y - this.z);
      if (d < best) {
        best = d;
        out = n;
      }
    }
    return out;
  }

  private kicked(dx: number, dz: number): void {
    if (this.act === 'limp' || (this.act === 'down' && this.mine)) return;
    const n = this.near();
    this.yaw = n ? Math.atan2(n.pos.x - this.x, n.pos.y - this.z) : Math.atan2(dx, dz);
    this.game.fx.pop('푸슈', P.set(this.x, 1.3, this.z), 'hit', 1);
    this.bow(true);
  }

  private bow(mine: boolean): void {
    this.mine = mine;
    this.met.clear();
    this.hitMe = mine;
    this.act = 'down';
    this.actT = 0;
    this.want = 1;
    this.v = Math.max(this.v, 5);
    this.game.audio.synth('whip', (s) => {
      s.noise(0.28, 700, 0.8, 0.3 * this.loud(), 'bandpass');
      s.tone(240, 0.24, 'sine', 0.14 * this.loud(), 90);
    });
  }

  private loud(): number {
    return Math.max(0, 1 - Math.hypot(this.x - this.game.player.pos.x, this.z - this.game.player.pos.y) / 16);
  }

  update(dt: number): void {
    const { game } = this;
    if (dt <= 0) return;
    const { x, y } = game.player.pos;
    const here = sameSpace(game.player.room, this.room);
    const far = Math.hypot(x - this.x, y - this.z);
    this.actT += dt;
    if (here && far < 4.6) game.hint('dancer', '{hit} 풍선 인형', { dur: 3.2 });
    switch (this.act) {
      case 'up': {
        this.want = 0;
        const somebody = here && far < LONG + 0.3 && game.body.y < 1.2;
        this.next -= somebody ? dt : dt * 0.25;
        if (this.next > 0) break;
        const n = somebody ? null : this.near();
        if (!somebody && !n) {
          this.next = 0.6;
          break;
        }
        this.yaw = somebody ? Math.atan2(x - this.x, y - this.z) : Math.atan2(n!.pos.x - this.x, n!.pos.y - this.z);
        this.act = 'wind';
        this.actT = 0;
        this.want = -0.42;
        if (here) {
          game.audio.synth('lean', (s) => {
            s.tone(190, 0.6, 'sawtooth', 0.05 * this.loud(), 420);
            s.noise(0.6, 900, 1.2, 0.12 * this.loud(), 'bandpass');
          });
        }
        break;
      }
      case 'wind':
        if (this.actT > 0.62) this.bow(false);
        break;
      case 'down':
        this.touch();
        if (this.actT > (this.mine ? 0.75 : 0.6)) {
          this.act = this.mine ? 'limp' : 'up';
          this.actT = 0;
          this.next = 2.2 + game.rng() * 1.6;
        }
        break;
      default:
        // the air is out for a moment
        this.want = this.actT < 0.9 ? 1 : 0;
        if (this.actT > 1.5) {
          this.act = 'up';
          this.next = 3;
        }
    }
    this.air += ((this.act === 'limp' && this.actT < 0.9 ? 0.55 : 1) - this.air) * (1 - Math.exp(-dt * 7));
    const k = this.act === 'down' ? 150 : this.act === 'wind' ? 60 : 42;
    this.v += (this.want - this.bend) * k * dt;
    this.v *= Math.exp(-dt * (this.act === 'down' ? 9 : 5));
    this.bend = THREE.MathUtils.clamp(this.bend + this.v * dt, -0.6, 1.12);
    game.audio.drone('blower', here ? this.loud() * 0.05 : 0, 260 + this.bend * 60, { type: 'lowpass', rate: 1, q: 0.4 });
  }

  /** Whoever is under it while it comes down. */
  private touch(): void {
    if (this.bend < 0.62) return;
    const { game } = this;
    const sx = Math.sin(this.yaw);
    const sz = Math.cos(this.yaw);
    const under = (x: number, z: number): boolean => {
      const along = (x - this.x) * sx + (z - this.z) * sz;
      return along > 0.1 && along < LONG * 0.9 && Math.abs((x - this.x) * sz - (z - this.z) * sx) < 0.58;
    };
    for (const n of game.npcs) {
      if (!n.f || n.f.state === 'ko' || !n.canInteract || this.met.has(n) || !sameSpace(n.room, this.room) || !under(n.pos.x, n.pos.y)) continue;
      this.met.add(n);
      game.strike(n, { kind: this.mine ? 'thrown' : 'item', dx: sx, dz: sz, dmg: this.mine ? 3 : 1 }, 1);
      this.slap(n.pos.x, n.pos.y);
      if (n.standing) game.say(n, SLAP[(this.n += 1) % SLAP.length], 1.1);
    }
    if (this.hitMe || !sameSpace(game.player.room, this.room) || !under(game.player.pos.x, game.player.pos.y)) return;
    this.hitMe = true;
    if (game.body.move === 'slide' || game.body.y > 1.1) {
      game.fx.pop('쏙', game.headPos(null), 'good', 1);
      return;
    }
    if (game.hurt(6, sx, sz, 4.5)) this.slap(game.player.pos.x, game.player.pos.y);
  }

  private slap(x: number, z: number): void {
    const { game } = this;
    game.fx.pop('찰싹', P.set(x, 1.6, z), 'hit', 1.2);
    game.feel.addTrauma(0.18);
    game.audio.synth('slap', (s) => {
      const p = s.pitch(0.12);
      s.noise(0.05, 2600 * p, 0.8, 0.5 * this.loud());
      s.noise(0.18, 520 * p, 0.7, 0.3 * this.loud(), 'lowpass', 0.01);
    });
  }

  // ---------------------------------------------------------------- how it stands

  draw(dt: number): void {
    const cx = this.game.camera.position.x - this.x;
    const cz = this.game.camera.position.z - this.z;
    this.group.visible = cx * cx + cz * cz < 42 * 42;
    if (this.group.visible) this.shape(dt);
  }

  private shape(dt: number): void {
    this.t += dt;
    const { t, bend, air } = this;
    const sx = Math.sin(this.yaw);
    const sz = Math.cos(this.yaw);
    const lively = 1 - Math.min(1, Math.abs(bend)) * 0.75;
    // each piece leans a little more than the one below it
    let px = 0;
    let py = BASE;
    let pz = 0;
    let was = 0;
    this.tube.set((u, out) => {
      const d = (u - was) * LONG * (0.72 + 0.28 * air);
      was = u;
      const lean = bend * (0.45 + 2.25 * u);
      const wave = (Math.sin(t * 5.1 - u * 4.2) * 0.42 + Math.sin(t * 8.3 - u * 7) * 0.2) * u * lively;
      const sway = Math.sin(t * 3.7 - u * 3.4 + 1.3) * 0.38 * u * lively;
      px += d * (Math.sin(lean) * sx + Math.sin(wave));
      pz += d * (Math.sin(lean) * sz + Math.sin(sway) * 0.8);
      py += d * Math.cos(lean) * Math.cos(wave * 0.8);
      out.set(px, Math.max(0.22, py), pz);
      const top = u > 0.9 ? Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2)) : 1;
      return (0.2 + 0.018 * Math.sin(t * 9 - u * 11)) * (0.55 + 0.45 * air) * Math.max(0.05, top);
    });
    const put = (m: THREE.Object3D, u: number, push: number): void => {
      this.tube.point(u + 0.03, T);
      this.tube.point(u, P);
      T.sub(P).normalize();
      Q.setFromUnitVectors(Y, T);
      m.quaternion.copy(Q);
      m.position.set(0, 0, push).applyQuaternion(Q).add(P);
    };
    put(this.face, 0.84, 0);
    put(this.bib, 0.42, 0.225);
    this.face.scale.setScalar(0.9 + 0.1 * air);
    for (const [i, arm] of this.arms.entries()) {
      const s = i ? -1 : 1;
      this.tube.point(0.63, P);
      const [ax, ay, az] = [P.x + s * 0.16, P.y, P.z];
      let qx = ax;
      let qy = ay;
      let qz = az;
      let w = 0;
      arm.set((u, out) => {
        const d = (u - w) * 1.05;
        w = u;
        const up = 0.5 + Math.sin(t * 6.3 + i * 2.1 - u * 2.6) * (0.9 + u) * (0.35 + 0.65 * lively) - (1 - air) * 2.4 - Math.max(0, bend) * 1.1;
        qx += d * Math.cos(up) * s;
        qy += d * Math.sin(up);
        qz += d * Math.sin(t * 4.6 + i - u * 3) * 0.35;
        out.set(qx, Math.max(0.12, qy), qz);
        return (u > 0.94 ? 0.03 : 0.085) * (0.55 + 0.45 * air);
      });
    }
  }

  shadows(put: ShadowPut): void {
    if (!this.group.visible) return;
    put(this.x, 0, this.z, 0.5, 0, 0.5);
    const b = Math.max(0, this.bend);
    if (b > 0.2) put(this.x + Math.sin(this.yaw) * 1.6 * b, 0, this.z + Math.cos(this.yaw) * 1.6 * b, 0.7, 0.8, 0.4 * b);
  }
}
