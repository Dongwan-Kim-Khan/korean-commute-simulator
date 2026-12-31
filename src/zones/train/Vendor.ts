import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import '../../entities/Goods';
import { defineProp, makeProp, type PropKind } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { ease, hand, sign, turnTo, walkTo } from '../../game/cast/kit';
import type { Button, GameApi, Zone } from '../../game/zone';
import type { Box2 } from '../../world/Rooms';
import type { Car } from '../../world/TrainWorld';
import { aimed, Flights, SLACK_GLASS, touched } from '../wares';

/**
 * 만물상. Stands by the door behind a cart with an amplifier on the belly and sits the fight out; when it is quiet
 * the sales talk begins and three things go up on the cart. On Friday the player may take one of them along; on the
 * endless train they are for sale, something else comes up in the place of what has gone, and a cart that is kicked
 * shows what else is in it.
 */
export interface Ware {
  name: string;
  does: string;
  prop: PropKind;
  /** '' = it costs nothing. */
  price: string;
  poor?: boolean;
  had?: number;
  of?: number;
  more?: string;
}
export interface Shelf {
  /** What stands in place k of the three. */
  at(k: number): Ware | null;
  /** The player wants it. False = that does not go. */
  take(k: number): boolean;
  /** The cart was kicked: other things, please. False = there are none. */
  shake?(): boolean;
}
declare module '../../entities/Props' {
  interface PropNames {
    peddler: 1; stall: 1;
  }
}
defineProp('peddler', (k, at) => {
  const STEEL = '#aeb8c8';
  k.add(softBox(0.56, 0.04, 0.38, 0.3, 8), '#6b7488', at(0, 0.11, 0));
  for (const s of [1, -1]) {
    k.add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 16), '#20242d', at(s * 0.27, 0.095, -0.17, 1, 1, 1, 0, 0, Math.PI / 2));
    k.add(new THREE.CylinderGeometry(0.045, 0.045, 0.056, 10), '#d8dee8', at(s * 0.27, 0.095, -0.17, 1, 1, 1, 0, 0, Math.PI / 2));
    k.add(new THREE.CylinderGeometry(0.014, 0.014, 1.0, 7), STEEL, at(s * 0.21, 0.6, -0.21));
  }
  k.add(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), '#d8433f', at(0, 1.1, -0.21, 1, 1, 1, 0, 0, Math.PI / 2));
  // the checked bag everybody moves house with
  k.add(softBox(0.6, 0.42, 0.4, 0.14, 12), '#eef1f8', at(0, 0.34, 0.01));
  for (let i = 0; i < 5; i += 1) for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.028, 0.4, 0.008), i % 2 ? '#d8433f' : '#3a63c8', at(-0.22 + i * 0.11, 0.34, 0.01 + s * 0.2));
  for (let i = 0; i < 3; i += 1) for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.58, 0.026, 0.008), i % 2 ? '#3a63c8' : '#d8433f', at(0, 0.22 + i * 0.12, 0.01 + s * 0.203));
  // the tray: insoles, umbrellas, gloves with red palms, a torch, discs, sweets
  k.add(softBox(0.7, 0.05, 0.46, 0.2, 8), '#b98a4c', at(0, 0.585, 0.02));
  for (let i = 0; i < 4; i += 1) k.add(new THREE.SphereGeometry(0.06, 10, 6), i % 2 ? '#ffd23f' : '#6fd08a', at(-0.27 + i * 0.055, 0.625 + i * 0.012, 0.12, 0.6, 0.22, 1.5));
  for (let i = 0; i < 3; i += 1) {
    k.add(new THREE.CylinderGeometry(0.024, 0.02, 0.36, 8), ['#2f6fd8', '#c0392b', '#2b2f3a'][i], at(0.02, 0.635 + (i % 2) * 0.03, -0.1 + i * 0.045, 1, 1, 1, 0, 0, Math.PI / 2));
  }
  for (let i = 0; i < 3; i += 1) {
    k.add(softBox(0.09, 0.03, 0.12, 0.45, 8), '#f4f4ee', at(0.0 + i * 0.012, 0.628 + i * 0.026, 0.14));
    k.add(softBox(0.082, 0.012, 0.09, 0.45, 8), '#e2433a', at(0.0 + i * 0.012, 0.645 + i * 0.026, 0.145));
  }
  k.add(new THREE.CylinderGeometry(0.03, 0.022, 0.16, 10), '#ffb02e', at(0.17, 0.64, 0.15, 1, 1, 1, Math.PI / 2, 0, 0.4));
  for (let i = 0; i < 4; i += 1) k.add(softBox(0.12, 0.012, 0.12, 0.1, 6), ['#f7f4ea', '#e98ab8', '#7fc4ff', '#ffe14a'][i], at(0.26, 0.62 + i * 0.014, -0.08, 1, 1, 1, 0, i * 0.2, 0));
  for (let i = 0; i < 6; i += 1) k.add(new THREE.SphereGeometry(0.022, 7, 6), ['#ff5d5d', '#ffd23f', '#7fe08a'][i % 3], at(-0.27 + (i % 3) * 0.045, 0.625, -0.09 + Math.floor(i / 3) * 0.05));
});

/** The board the three things stand on, a yellow cloth over it. */
defineProp('stall', (k, at) => {
  k.add(softBox(0.9, 0.05, 0.26, 0.2, 8), '#8a5a34', at(0, 0, 0));
  k.add(softBox(0.86, 0.014, 0.28, 0.2, 8), '#ffd23f', at(0, 0.03, 0.004));
  k.add(softBox(0.86, 0.12, 0.012, 0.2, 8), '#ffd23f', at(0, -0.03, 0.14));
  for (const s of [1, -1]) k.add(new THREE.BoxGeometry(0.04, 0.16, 0.2), '#6d4626', at(s * 0.36, -0.09, 0));
});

const OPEN = ['자 잠시만 실례하겠습니다', '자 주무시는 분들 죄송합니다'];
const DEARER = ['물가가 또 올랐어요', '저도 어쩔 수 없어요, 다 올랐어요'];
const GIVE = ['오늘만 그냥 드립니다', '밖에서는 만 원 합니다', '저도 이거 쓰고 있습니다'];
const SELL = ['밖에서는 만 원 합니다', '카드는 안 됩니다', '수레 차지 마세요, 다 섞여요'];
const SOLD = ['네 하나 나갔습니다', '보는 눈이 있으시네', '그거 마지막이었어요', '가족들 것도 하나 하세요'];
const POOR = ['외상은 안 됩니다', '돈이 조금 모자라시네'];
const OTHERS = ['다른 것도 있습니다', '아 이것도 있어요'];
const BYE = ['네 하나 나갔습니다', '집에 가서 가족들 보여 주세요', '다음 칸에서도 팔아야 돼서요'];
const SPILT = ['아이고 내 물건', '이거 다 새 건데'];

export class Vendor {
  private n: Npc | null = null;
  private car: Car | null = null;
  private cart: THREE.Mesh | null = null;
  private box: Box2 | null = null;
  private act: 'hide' | 'talk' | 'done' = 'hide';
  private t = 0;
  private said = 0;
  private spilt = 0;
  private wobble = 0;
  private shelf: Shelf | null = null;
  /** One for everybody, and then the cart shuts. */
  private gift = false;
  /** What stands on the board, each with its tag; up = 0 (under the cart) .. 1. */
  private stall: THREE.Mesh | null = null;
  private goods: { g: THREE.Group; mesh: THREE.Mesh | null; tags: THREE.Mesh[]; ware: Ware | null; k: number; wait: number }[] = [];
  private hot = [0, 0, 0];
  private saidAt = 0;
  private dearer = false;
  private up = 0;
  private look = -1;
  private stage: THREE.Object3D | null = null;
  private readonly flights = new Flights(() => this.stage!);
  private readonly p = new THREE.Vector3();

  constructor(private readonly owner: Zone) {}

  /** Which car, if any. */
  get at(): number {
    return this.car?.index ?? -1;
  }

  /** Behind the cart by the last side door of the car. */
  place(game: GameApi, car: Car, shelf: Shelf, gift: boolean): void {
    this.clear(game);
    this.car = car;
    this.stage = game.scene;
    this.shelf = shelf;
    this.gift = gift;
    const x = car.x + 13.05;
    const n = game.spawnNpc('none', {
      skin: '#e2b48c', top: '#3f7a5c', bottom: '#3a3f4c', hair: '#2a211d', hairStyle: 'short', outfit: 'padding', height: 1.02, width: 1.14, hat: '#c0392b', glasses: true, shoes: '#2b2a2e', gloves: '#f4f4ee',
      wear: (t) => {
        // the amplifier, its strap, and the microphone in front of the mouth
        t.put('chest', shape('ampBox', () => softBox(0.22, 0.15, 0.08, 0.25, 10)), '#22262f', 0, 0.68, t.front(0.24));
        t.put('chest', shape('ampFace', () => new THREE.CylinderGeometry(0.05, 0.05, 0.012, 14)), '#8f9bb0', 0.035, 0.68, t.front(0.24) + 0.044, { r: [Math.PI / 2, 0, 0] });
        t.put('chest', shape('ampKnob', () => new THREE.SphereGeometry(0.013, 7, 5)), '#ff4d3d', -0.065, 0.715, t.front(0.24) + 0.044, { glow: 0.8 });
        t.put('head', shape('micArm', () => new THREE.CylinderGeometry(0.007, 0.007, 0.19, 5)), '#1d2027', 0.17, 1.315, 0.19, { r: [1.15, 0, 0.5] });
        t.put('head', shape('micTip', () => new THREE.SphereGeometry(0.027, 9, 7)), '#1d2027', 0.09, 1.285, 0.272);
      },
    }, x, 1.02, Math.PI, car.room, this.owner);
    this.n = n;
    n.person.own = (p, t) => {
      if (!n.standing || n.person.flinch > 0.4) return;
      if (this.act === 'hide') {
        // both hands on the goods, head in
        hand(p, 'L', 1, 0.2, 0.72, 0.3);
        hand(p, 'R', 1, -0.2, 0.72, 0.3);
        p.add('head', 0.22, 0, 0);
      } else {
        const k = ease(Math.min(1, this.t * 3));
        hand(p, 'R', k, -0.18, 1.16 + Math.sin(t * 7) * 0.05, 0.36);
        hand(p, 'L', k, 0.26, 0.86 + Math.sin(t * 3.1) * 0.06, 0.34);
        p.add('head', Math.sin(t * 7) * 0.05, Math.sin(t * 2.2) * 0.16, 0);
      }
    };
    this.cart = makeProp('peddler');
    this.cart.position.set(x - 0.86, 0, 1.12);
    this.cart.rotation.y = Math.PI;
    const price = sign('골라\n골라', 0.36, 0.26, { bg: '#ffe14a', ink: '#c0211a' });
    price.position.set(0, 0.36, 0.222);
    this.cart.add(price);
    // three things on a board, still under the cart
    this.stall = makeProp('stall');
    this.stall.visible = false;
    for (let i = 0; i < 3; i += 1) {
      const g = new THREE.Group();
      g.position.set((1 - i) * 0.29, 0.038, 0);
      this.stall.add(g);
      this.goods.push({ g, mesh: null, tags: [], ware: null, k: 0, wait: 0 });
    }
    this.cart.add(this.stall);
    game.scene.add(this.cart);
    const { x: cx, z: cz } = this.cart.position;
    this.box = { minX: cx - 0.36, maxX: cx + 0.36, minZ: cz - 0.26, maxZ: cz + 0.26, top: 0.66, stuff: 'wood', onKick: () => this.kicked(game) };
    car.room.obstacles.push(this.box);
  }

  clear(game: GameApi): void {
    if (this.n && game.npcs.includes(this.n)) game.removeNpc(this.n);
    this.n = null;
    this.flights.clear();
    this.cart?.removeFromParent();
    this.cart = null;
    this.stall = null;
    this.goods = [];
    this.shelf = null;
    this.hot = [0, 0, 0];
    this.up = 0;
    this.look = -1;
    if (this.box && this.car) {
      const i = this.car.room.obstacles.indexOf(this.box);
      if (i >= 0) this.car.room.obstacles.splice(i, 1);
    }
    this.box = null;
    this.car = null;
    this.act = 'hide';
    this.t = 0;
    this.spilt = 0;
    this.wobble = 0;
  }

  /** What the shelf has for place i, and what is written under it. */
  private fill(i: number): void {
    const o = this.goods[i];
    for (const t of o.tags) t.removeFromParent();
    o.mesh?.removeFromParent();
    o.tags = [];
    o.mesh = null;
    o.ware = this.shelf?.at(i) ?? null;
    if (!o.ware) return;
    o.mesh = makeProp(o.ware.prop);
    o.g.add(o.mesh);
    const name = sign(o.ware.name, 0.27, 0.07, { bg: '#fffdf5', ink: '#26222c' });
    name.position.set(0, -0.066, 0.149);
    o.tags.push(name);
    if (o.ware.price) {
      const price = sign(o.ware.price, 0.2, 0.062, { bg: '#c0211a', ink: '#fffdf5' });
      price.position.set(0, -0.128, 0.151);
      o.tags.push(price);
    }
    o.g.add(...o.tags);
  }

  private line(game: GameApi, from: readonly string[], dur = 1.7): void {
    if (!this.n?.standing || game.time < this.saidAt + 1.5) return;
    this.saidAt = game.time;
    game.say(this.n, from[Math.floor(game.rng() * from.length)], dur, 'loud');
  }

  private kicked(game: GameApi): void {
    if (!this.cart) return;
    this.wobble = 1;
    this.spilt += 1;
    const p = this.cart.position;
    game.fx.pop('우르르', new THREE.Vector3(p.x, 1.1, p.z - 0.2), 'hit', 1);
    game.audio.synth('goods', (s) => {
      for (let i = 0; i < 7; i += 1) s.tone((500 + i * 137) * s.pitch(0.2), 0.06, 'triangle', 0.09, 220, i * 0.035);
      s.noise(0.2, 1800, 0.9, 0.2);
    });
    if (this.spilt < 5) {
      for (let i = 0; i < 3; i += 1) {
        const it = makeProp((['slipper', 'drink', 'umbrella', 'socks'] as const)[(this.spilt + i) % 4]);
        it.position.set(p.x + (game.rng() - 0.5) * 0.4, 0.75, p.z - 0.1);
        game.scene.add(it);
        game.fight.bits.drop(it, this.car!.room, { v: [(game.rng() - 0.5) * 3, 2.2 + game.rng() * 1.6, -1.2 - game.rng() * 1.8], spin: [6, 4, 5], stay: 6, rest: 0.05, bounce: 0.3 });
      }
    }
    if (this.act === 'talk' && this.shelf?.shake?.()) {
      // all of it down, and what was underneath comes up
      this.goods.forEach((o, i) => {
        o.wait = 0.25 + i * 0.09;
        o.k = 0;
        if (o.mesh) o.mesh.visible = false;
        for (const t of o.tags) t.visible = false;
      });
      this.line(game, OTHERS);
      return;
    }
    this.line(game, SPILT, 1.5);
  }

  /** It is quiet: the talk begins and the goods go up, one after the other. */
  pitch(game: GameApi, dearer = false): void {
    this.dearer = dearer;
    this.act = 'talk';
    this.goods.forEach((o, i) => {
      o.wait = 0.2 + i * 0.12;
    });
    this.t = 0;
    this.said = 0;
    this.line(game, OPEN);
    game.audio.synth('amp', (s) => {
      // the amplifier is switched on
      s.tone(1320, 0.5, 'sine', 0.05, 1480);
      s.noise(0.09, 1500, 1, 0.16);
    });
  }

  /** Where the first of them stands, for the arrow (and for the tests). */
  get at3(): THREE.Vector3 | null {
    return this.act === 'talk' && this.goods[1] ? this.goods[1].g.getWorldPosition(this.p) : null;
  }
  /** Where thing k stands, for the tests. */
  spot(k: number): THREE.Vector3 | null {
    const o = this.goods[k];
    return this.act === 'talk' && this.up > 0.9 && o?.ware && o.k > 0.9 ? o.g.getWorldPosition(new THREE.Vector3()) : null;
  }

  /** One of the goods, touched in the picture. */
  pick(ray: THREE.Ray): THREE.Vector3 | null {
    if (this.act !== 'talk' || this.up < 0.6) return null;
    return touched(ray, this.goods.filter((o) => o.ware && o.k > 0.6).map((o) => o.g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.1, 0))), 3.4);
  }

  button(game: GameApi): Button | null {
    this.look = -1;
    if (this.act !== 'talk' || this.up < 0.6) return null;
    let least = Infinity;
    this.goods.forEach((o, i) => {
      if (!o.ware || o.k < 0.6) return;
      const p = o.g.getWorldPosition(this.p);
      let a = aimed(game.camera, p.x, p.y + 0.1, p.z, 0.12, 2.3, game.touch ? SLACK_GLASS : undefined);
      // (a thumb gets whatever is nearest to the middle: rather one there is money for)
      if (game.touch && this.shelf?.at(i)?.poor) a += 0.3;
      if (a >= least) return;
      least = a;
      this.look = i;
    });
    if (this.look < 0) return null;
    // the price may have become too much meanwhile
    const now = this.shelf?.at(this.look);
    if (!now) return null;
    const { name, does, price, poor, had, of, more } = now;
    const at = this.goods[this.look].g.getWorldPosition(new THREE.Vector3());
    at.y += 0.34;
    return { at, word: poor ? '돈 모자람' : price ? '{hit} 사기' : '{hit} 집기', ware: { name, does, price, poor, had, of, more } };
  }

  press(game: GameApi): void {
    const k = this.look;
    const o = this.goods[k];
    if (this.act !== 'talk' || !o?.ware || !o.mesh || o.k < 0.6 || !this.shelf) return;
    const { prop, does } = o.ware;
    if (!this.shelf.take(k)) {
      game.audio.bump();
      this.line(game, POOR);
      return;
    }
    const from = o.g.getWorldPosition(new THREE.Vector3());
    game.audio.snatch();
    this.flights.add(makeProp(prop), from, (v) => v.set(0.12, -0.24, -0.5).applyMatrix4(game.camera.matrixWorld), 0.3, [1, 0.6], 0.14, () => {
      game.audio.coin(4);
      game.fx.pop(does, game.headPos(null), 'good', 1.3);
    });
    o.mesh.visible = false;
    for (const t of o.tags) t.visible = false;
    o.k = 0;
    if (this.gift) {
      this.act = 'done';
      this.t = 0;
      this.line(game, BYE, 1.8);
      return;
    }
    // and another one in its place
    o.wait = 0.45;
    this.line(game, SOLD, 1.5);
  }

  /** The player has gone on: the lid goes down. */
  shut(): void {
    if (this.act !== 'talk') return;
    this.act = 'done';
    this.t = 0;
  }

  /** `loud` = people are being thrown about here. */
  update(game: GameApi, dt: number, loud: boolean): void {
    const { n, cart } = this;
    if (!n || !cart || !this.car) return;
    this.t += dt;
    this.wobble *= Math.exp(-dt * 4);
    cart.rotation.z = Math.sin(this.t * 26) * 0.09 * this.wobble;
    this.flights.update(dt);
    this.up = Math.max(0, Math.min(1, this.up + (this.act === 'talk' ? dt * 3 : this.t > 0.5 ? -dt * 3 : 0)));
    if (this.stall) {
      const e = ease(this.up);
      this.stall.visible = this.up > 0;
      this.stall.position.set(0, 0.48 + e * 0.32, 0.1);
      this.goods.forEach((o, i) => {
        if (o.wait > 0) {
          o.wait -= dt;
          if (o.wait > 0) return;
          this.fill(i);
          o.k = 0;
          if (o.ware) game.audio.synth('up', (s) => s.tone(420 + i * 90, 0.12, 'triangle', 0.09, 900 + i * 150));
        }
        o.k = Math.min(1, o.k + dt * 3.6);
        this.hot[i] += ((this.look === i ? 1 : 0) - this.hot[i]) * (1 - Math.exp(-dt * 14));
        const h = this.hot[i];
        const m = o.mesh;
        if (!m) return;
        // up out of the cart, a little too far, and back
        const back = 1 + 2.7 * (o.k - 1) ** 3 + 1.7 * (o.k - 1) ** 2;
        m.position.y = h * (0.04 + Math.sin(this.t * 5) * 0.008) - (1 - back) * 0.12;
        m.rotation.y = h * Math.sin(this.t * 2.6) * 0.4;
        m.scale.setScalar(Math.max(0.01, back) * (1 + h * 0.12));
      });
    }
    const { player } = game;
    if (n.standing && n.state === 'stand') {
      // back behind the cart if somebody was thrown into them
      const [hx, hz] = [this.car.x + 13.05, 1.02];
      if (Math.hypot(n.pos.x - hx, n.pos.y - hz) > 0.12) walkTo(n, hx, hz, 1.8, dt);
      else {
        n.person.walkAmount *= Math.exp(-dt * 10);
        turnTo(n, this.act === 'hide' ? Math.PI : Math.atan2(player.pos.x - n.pos.x, player.pos.y - n.pos.y), dt, 6);
      }
      n.person.worry = this.act === 'hide' && loud ? 0.7 : 0;
    }
    if (this.act !== 'talk') return;
    if (this.said === 0 && this.t > 1.6) {
      this.said = 1;
      this.line(game, this.gift ? GIVE : this.dearer ? DEARER : SELL, 2);
    }
  }
}
