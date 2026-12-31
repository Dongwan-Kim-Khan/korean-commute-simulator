import * as THREE from 'three';
import '../entities/Goods';
import type { Npc } from '../entities/Npc';
import { makeProp, type PropKind } from '../entities/Props';
import { softBox, type ToyMood } from '../entities/Toy';
import { shape } from '../entities/Person';
import { UPGRADES, won, type Upgrade, type UpgradeId } from '../game/Campaign';
import { ease, hand, sign, turnTo } from '../game/cast/kit';
import { WORLD, type Button, type GameApi, type Way, type Zone } from '../game/zone';
import type { AudioScene, MusicTrack } from '../systems/Audio';
import { Purse } from '../ui/Purse';
import { StoreWorld, type Spot } from '../world/StoreWorld';
import type { Room } from '../world/Rooms';
import { aimed, Flights, SLACK_GLASS, touched } from './wares';

/**
 * The convenience store, between two days: in through the door, things off the shelves into a basket, to the till,
 * and home. Nobody fights here; the button takes what one looks at.
 */
const LOOK: Record<UpgradeId, PropKind> = {
  drink: 'gCan', gimbap: 'gRice', patch: 'gPatch', shoes: 'gInsole', wrap: 'gBrace', socks: 'gSocks', warmer: 'gHeat', refill: 'gBalls', herb: 'gPill',
};
/** From the middle of a thing to the edge of its shelf (m): there hangs the price. */
const EDGE: Record<UpgradeId, number> = { drink: 0.118, gimbap: 0.118, patch: 0.148, shoes: 0.148, wrap: 0.148, socks: 0.148, warmer: 0.172, refill: 0.168, herb: 0.172 };
const TILL = new THREE.Vector3(3.36, 1.05, 5.02);
const SACK = new THREE.Vector3(2.72, 0.985, 5.0);
const REACH = 2.1;

interface Slot {
  u: Upgrade;
  spot: Spot;
  prop: PropKind;
  things: THREE.Mesh[];
  tag: THREE.Mesh | null;
  tagText: string;
  /** Looked at: 0..1. */
  hot: number;
  /** 'No': how long it still shakes. */
  no: number;
  /** Clicks put these back until none is left in the basket (once there was nothing more to take). */
  back: boolean;
}

export class StoreZone implements Zone {
  readonly id = 'store';
  private readonly world = new StoreWorld();
  private readonly light: ToyMood = { sky: '#f2f6ff', ground: '#8f8c90', key: '#fff8ee', rim: '#dfeaff', amb: 0.62, keyK: 0.44, rimK: 0.3, dir: [-0.25, 0.92, 0.3] };
  private readonly tint = new THREE.Color();
  private readonly slots: Slot[] = [];
  private readonly basket: Slot[] = [];
  private readonly flights = new Flights(() => this.world.group);
  private clerk: Npc | null = null;
  private sack: THREE.Mesh | null = null;
  private beam: THREE.Mesh | null = null;
  private readonly purse = new Purse();
  private phase: 'street' | 'shop' | 'pay' | 'paid' | 'left' = 'street';
  /** While paying: seconds, how many have gone over the glass, and what it comes to so far. */
  private t = 0;
  private over = 0;
  private sum = 0;
  private paying: Slot[] = [];
  /** The wallet as it is shown: it is only lighter once the clerk has taken the money. */
  private wallet = 0;
  private greeted = false;
  private scold = 0;
  private target: Slot | 'till' | null = null;
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();

  build(game: GameApi): void {
    this.world.group.name = WORLD;
    game.scene.add(this.world.group);
    this.world.group.visible = false;
  }

  async load(): Promise<void> {
    if (this.world.baked) return;
    await this.world.load();
    const { group, spots } = this.world;
    for (const u of UPGRADES) {
      const spot = spots.get(u.id);
      if (spot) this.slots.push({ u, spot, prop: 'gCan', things: [], tag: null, tagText: '', hot: 0, no: 0, back: false });
    }
    // a white bag, and the red line of the scanner
    this.sack = makeProp('gSack');
    this.sack.position.copy(SACK);
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.02).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b2a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.position.set(TILL.x, 1.034, TILL.z);
    group.add(this.sack, this.beam);
  }

  hide(game: GameApi): void {
    this.world.group.visible = false;
    this.purse.show(false);
    game.carry(null);
    this.clear();
  }

  private clear(): void {
    this.flights.clear();
    this.basket.length = 0;
    this.paying = [];
    this.clerk = null;
  }

  // ---------------------------------------------------------------- a visit

  reset(game: GameApi): void {
    this.clear();
    this.world.group.visible = true;
    this.world.door = 0;
    this.world.want = 0;
    this.phase = 'street';
    this.t = 0;
    this.greeted = false;
    this.wallet = game.shop.money();
    this.target = null;
    this.sack!.visible = false;
    this.beam!.visible = false;
    this.world.baked.signs.write('till', '0원');
    game.setEnvironment({ fog: '#10131f', fogNear: 12, fogFar: 46 });
    for (const s of this.slots) {
      s.prop = LOOK[s.u.id];
      s.hot = 0;
      s.no = 0;
      s.back = false;
      this.fill(game, s);
    }
    const { store } = this.world.rooms;
    const at = this.world.baked.marks('clerk')[0];
    const c = game.spawnNpc('none', {
      skin: '#f0c9a4', top: '#f4f1e8', bottom: '#2c3242', hair: '#2a211d', hairStyle: 'twoblock', outfit: 'casual', height: 1.02, width: 1, glasses: true, shoes: '#22242a', earphones: false, mask: false,
      wear: (t) => {
        // the vest of the shop and a name on it
        t.put('chest', shape('storeVest', () => softBox(0.43, 0.36, 0.33, 0.5, 16)), '#1f8a56', 0, 0.83, 0);
        t.put('chest', shape('storeName', () => new THREE.BoxGeometry(0.085, 0.04, 0.012)), '#fffaf0', 0.09, 0.9, t.front(0.212) + 0.018);
        t.put('chest', shape('storeBand', () => new THREE.BoxGeometry(0.02, 0.3, 0.014)), '#ffd23f', 0, 0.83, t.front(0.212) + 0.014);
      },
    }, at.x, at.z, at.yaw, store, this);
    this.clerk = c;
    c.person.own = (p, t) => {
      const busy = this.phase === 'pay';
      if (busy) {
        // one after the other over the glass
        const q = (this.t % 0.5) / 0.5;
        hand(p, 'L', 1, 0.3 - ease(Math.min(1, q * 1.6)) * 0.4, 1.0, 0.44);
        hand(p, 'R', 1, -0.22, 0.98, 0.42);
        p.add('head', 0.28, 0, 0);
      } else if (this.greeted && this.near(c) < 4) {
        hand(p, 'L', 1, 0.2, 0.9, 0.3);
        hand(p, 'R', 1, -0.2, 0.9, 0.3);
      } else {
        // nobody there: the phone under the counter
        hand(p, 'L', 1, 0.09, 0.98, 0.3);
        hand(p, 'R', 1, -0.09, 0.98, 0.3);
        p.add('head', 0.42 + Math.sin(t * 0.7) * 0.03, 0, 0);
      }
    };
    // somebody who has been reading the back of a cup of noodles for a while
    const g = game.spawnNpc('none', { ...game.randomLook('stand'), phone: false, backpack: undefined, mask: false }, 6.35, 0.92, Math.PI, store, this);
    g.person.own = (p, t) => {
      hand(p, 'L', 1, 0.1, 1.02, 0.3);
      hand(p, 'R', 1, -0.1, 1.02, 0.3);
      p.add('head', 0.24 + Math.sin(t * 0.5) * 0.04, Math.sin(t * 0.31) * 0.12, 0);
    };
  }

  private near(n: Npc): number {
    return this.v.set(n.pos.x, 0, n.pos.y).distanceTo(this.w.set(this.px, 0, this.pz));
  }
  private px = 0;
  private pz = 0;

  /** How many of it are still on the shelf. */
  private left(game: GameApi, s: Slot): number {
    return Math.max(0, s.u.cost.length - game.shop.level(s.u.id) - this.basket.filter((b) => b === s).length);
  }

  private priceOf(game: GameApi, s: Slot): number | null {
    return s.u.cost[game.shop.level(s.u.id) + this.basket.filter((b) => b === s).length] ?? null;
  }

  private due(game: GameApi): number {
    let sum = 0;
    const seen = new Map<Slot, number>();
    for (const s of this.basket) {
      const k = seen.get(s) ?? 0;
      sum += s.u.cost[game.shop.level(s.u.id) + k] ?? 0;
      seen.set(s, k + 1);
    }
    return sum;
  }

  /** What stands on the board, and its price. */
  private fill(game: GameApi, s: Slot): void {
    for (const m of s.things) m.removeFromParent();
    s.things = [];
    const n = Math.min(3, this.left(game, s));
    const { at, yaw } = s.spot;
    const [c, q] = [Math.cos(yaw), Math.sin(yaw)];
    const step = n === 3 ? 0.13 : 0.21;
    for (let i = 0; i < n; i += 1) {
      const m = makeProp(s.prop);
      const x = (i - (n - 1) / 2) * step;
      m.position.set(at.x + c * x, at.y, at.z - q * x);
      m.rotation.y = yaw;
      m.userData.y = at.y;
      m.scale.setScalar(n === 3 ? 0.95 : 1.08);
      this.world.group.add(m);
      s.things.push(m);
    }
    const price = this.priceOf(game, s);
    const text = `${s.u.name}\n${price === null ? '품절' : won(price)}`;
    if (text === s.tagText) return;
    s.tagText = text;
    s.tag?.removeFromParent();
    s.tag = sign(text, 0.36, 0.135, price === null ? { bg: '#c9c7c0', ink: '#6d6a64' } : { bg: '#fffdf5', ink: '#c0211a' });
    const e = EDGE[s.u.id];
    s.tag.position.set(at.x + q * e, at.y - 0.058, at.z + c * e);
    s.tag.rotation.y = yaw;
    this.world.group.add(s.tag);
  }

  enter(): void {}

  begin(game: GameApi): void {
    this.wallet = game.shop.money();
    this.purse.show(true);
  }

  testStart(): { room: Room; x: number; z: number; yaw: number } {
    return { room: this.world.rooms.street, x: -2.5, z: 3.4, yaw: Math.PI / 2 };
  }

  onRoom(game: GameApi, _from: Room, to: Room): void {
    if (to === this.world.rooms.store && this.phase === 'street') {
      this.phase = 'shop';
      game.carry([]);
      if (this.clerk) game.say(this.clerk, '어서 오세요', 1.8);
      this.greeted = true;
    }
  }

  // ---------------------------------------------------------------- the button

  /** What is in the middle of the view. */
  private find(game: GameApi): Slot | 'till' | null {
    if (this.phase !== 'shop') return null;
    let best: Slot | 'till' | null = null;
    let least = Infinity;
    const off = (x: number, y: number, z: number, wide: number, reach: number): number => aimed(game.camera, x, y, z, wide, reach, game.touch ? SLACK_GLASS : undefined);
    for (const s of this.slots) {
      if (this.left(game, s) === 0 && !this.basket.includes(s)) continue;
      const a = off(s.spot.at.x, s.spot.at.y + 0.1, s.spot.at.z, 0.19, REACH);
      if (a < least) {
        least = a;
        best = s;
      }
    }
    if (best || this.basket.length === 0 || !this.clerk) return best;
    for (const [x, y, z, r] of [[TILL.x, TILL.y, TILL.z, 0.42], [2.92, 1.25, 5.15, 0.4], [this.clerk.pos.x, 1.3, this.clerk.pos.y, 0.5]]) if (off(x, y, z, r, 3.1) < Infinity) return 'till';
    return null;
  }

  /** Something on a shelf, or the till, touched in the picture. */
  pick(_game: GameApi, ray: THREE.Ray): THREE.Vector3 | null {
    if (this.phase !== 'shop') return null;
    return touched(ray, [TILL, ...this.slots.map((s) => s.spot.at)].map((p) => p.clone().add(this.v.set(0, 0.1, 0))), REACH + 0.6);
  }

  button(game: GameApi): Button | null {
    const f = (this.target = this.find(game));
    for (const s of this.slots) if (s !== f || !this.basket.includes(s)) s.back = false;
    if (!f) return null;
    if (f === 'till') return { at: TILL, word: '{hit} 계산' };
    const price = this.priceOf(game, f);
    const at = this.w.copy(f.spot.at).setY(f.spot.at.y + 0.3).clone();
    const n = game.shop.level(f.u.id) + this.basket.filter((b) => b === f).length;
    const { name, text } = f.u;
    const poor = price !== null && this.due(game) + price > game.shop.money();
    if (this.basket.includes(f) && (price === null || poor)) f.back = true;
    if (f.back || price === null) return { at, word: '{hit} 다시 놓기', ware: { name, does: text, price: '담았음', had: n, of: f.u.cost.length } };
    return { at, word: poor ? '돈 모자람' : '{hit} 담기', ware: { name, does: text, price: won(price), poor, had: n, of: f.u.cost.length } };
  }

  press(game: GameApi): void {
    const f = this.target;
    if (!f) return;
    if (f === 'till') {
      this.pay(game);
      return;
    }
    if (f.back) {
      // back it goes
      const i = this.basket.lastIndexOf(f);
      if (i < 0) return;
      this.basket.splice(i, 1);
      game.audio.tick();
      this.fill(game, f);
      this.show(game);
      return;
    }
    const price = this.priceOf(game, f) ?? 0;
    if (this.due(game) + price > game.shop.money()) {
      f.no = 0.4;
      game.audio.bump();
      return;
    }
    const m = f.things.pop();
    const from = m ? m.position.clone() : f.spot.at.clone();
    this.basket.push(f);
    this.fill(game, f);
    game.audio.snatch();
    this.fly(f.prop, from, (o) => this.hands(game, o), 0.24, [1, 0.55], 0.12, () => {
      game.audio.synth('inbasket', (s) => {
        s.knock([420, 730, 1180], 0.16, 0.05);
        s.noise(0.05, 2400, 1, 0.08);
      });
      this.show(game);
    });
  }

  private show(game: GameApi): void {
    if (this.phase === 'shop') game.carry(this.basket.map((s) => s.prop));
  }

  /** Where the basket hangs, in front of the player. */
  private hands(game: GameApi, o: THREE.Vector3): THREE.Vector3 {
    return o.set(-0.26, -0.3, -0.62).applyMatrix4(game.camera.matrixWorld);
  }

  private fly(prop: PropKind, from: THREE.Vector3, to: (out: THREE.Vector3) => THREE.Vector3, dur: number, size: [number, number], high: number, done: () => void): void {
    this.flights.add(makeProp(prop), from, to, dur, size, high, done);
  }

  // ---------------------------------------------------------------- the till

  private pay(game: GameApi): void {
    if (this.basket.length === 0) return;
    this.paying = [...this.basket];
    this.basket.length = 0;
    this.phase = 'pay';
    this.t = -0.25;
    this.over = 0;
    this.sum = 0;
    game.carry([]);
    this.sack!.visible = true;
    this.sack!.scale.setScalar(1);
    this.sack!.position.copy(SACK);
    if (this.clerk) game.say(this.clerk, '봉투 필요하세요?', 1.5);
  }

  private till(game: GameApi, dt: number): void {
    this.t += dt;
    const n = this.paying.length;
    const next = this.over;
    if (next < n && this.t > next * 0.5) {
      const s = this.paying[next];
      this.over += 1;
      const price = game.shop.buy(s.u.id);
      this.fly(s.prop, this.hands(game, new THREE.Vector3()), (o) => o.copy(TILL), 0.2, [0.6, 1], 0.16, () => {
        this.sum += price;
        this.world.baked.signs.write('till', won(this.sum));
        game.audio.synth('scan', (q) => q.tone(1980, 0.09, 'sine', 0.13));
        this.beam!.visible = true;
        (this.beam!.material as THREE.MeshBasicMaterial).opacity = 1;
        game.fx.pop(s.u.text, new THREE.Vector3(TILL.x, 1.42, TILL.z), 'good', 1.1);
        this.fly(s.prop, TILL.clone(), (o) => o.set(SACK.x, 1.12, SACK.z), 0.22, [1, 0.4], 0.12, () => undefined);
      });
    }
    const after = this.t - n * 0.5;
    const at = (x: number): boolean => after >= x && after - dt < x;
    if (at(0.3) && this.clerk) game.say(this.clerk, `${won(this.sum)}입니다`, 1.5);
    if (at(0.95)) {
      // the wallet runs down
      this.wallet = game.shop.money();
      for (let i = 0; i < 4; i += 1) game.later(i * 70, () => game.audio.coin(i));
    }
    if (at(1.7)) {
      const from = this.sack!.position.clone();
      this.sack!.visible = false;
      this.fly('gSack', from, (o) => this.hands(game, o), 0.28, [1, 0.5], 0.14, () => game.audio.snatch());
      game.carry(null);
      if (this.clerk) game.say(this.clerk, '감사합니다', 1.8);
      game.shop.done();
      this.phase = 'paid';
      this.world.baked.signs.write('till', '0원');
      for (const s of this.slots) this.fill(game, s);
      // there may be more to buy
      game.later(900, () => {
        if (this.phase === 'paid') {
          this.phase = 'shop';
          game.carry([]);
        }
      });
    }
  }

  // ---------------------------------------------------------------- every frame

  update(game: GameApi, dt: number): void {
    const { pos, room } = game.player;
    const inside = room === this.world.rooms.store;
    if (this.phase === 'pay') this.till(game, dt);
    this.scold = Math.max(0, this.scold - dt);
    // the door: open for whoever comes near, unless there is something in the basket
    const d = Math.hypot(pos.x, pos.y - 3.4);
    const owes = this.basket.length > 0 || this.phase === 'pay';
    const want = d < 2.1 && !(inside && owes) ? 1 : this.world.door > 0.5 && d < 2.5 && !(inside && owes) ? 1 : 0;
    if (want && !this.world.want) {
      game.audio.doorSlide();
      if (!inside) this.bell(game);
    }
    this.world.want = want;
    if (inside && owes && d < 1.05 && this.scold <= 0 && this.clerk) {
      this.scold = 3.5;
      // from behind: heard at the edge of the view, on the clerk's side
      const at = new THREE.Vector3();
      game.sayAt(() => {
        const p = game.headPos(this.clerk).applyMatrix4(game.camera.matrixWorldInverse);
        return p.z < -0.5 ? game.headPos(this.clerk) : at.set(p.x < 0 ? -0.55 : 0.55, 0.3, -1.2).applyMatrix4(game.camera.matrixWorld);
      }, '손님, 계산이요', 1.8, 'loud');
    }
    if (room === this.world.rooms.street && this.phase !== 'street' && this.phase !== 'left' && pos.x < -1) {
      this.phase = 'left';
      game.carry(null);
      game.leave();
    }
  }

  private bell(game: GameApi): void {
    game.audio.synth('storebell', (s) => [988, 784, 880, 587].forEach((f, i) => s.tone(f, 0.42, 'sine', 0.07, undefined, i * 0.19)));
  }

  updateNpc(game: GameApi, n: Npc, dt: number): void {
    if (n !== this.clerk) return;
    const { pos } = game.player;
    const to = this.phase === 'pay' ? Math.PI : this.greeted && this.near(n) < 4.5 ? Math.atan2(pos.x - n.pos.x, pos.y - n.pos.y) : Math.PI;
    turnTo(n, to, dt, 5);
  }

  animate(game: GameApi, dt: number): void {
    const w = this.world;
    if (!w.baked) return;
    this.px = game.player.pos.x;
    this.pz = game.player.pos.y;
    w.update(dt, game.time);
    for (const n of game.npcs) {
      w.baked.probe('store', n.pos.x, n.pos.y, this.tint);
      n.person.local.copy(this.tint).multiplyScalar(0.3);
    }
    const t = game.time;
    for (const s of this.slots) {
      const on = this.target === s;
      s.hot += ((on ? 1 : 0) - s.hot) * (1 - Math.exp(-dt * 14));
      s.no = Math.max(0, s.no - dt);
      s.things.forEach((m, i) => {
        const mine = i === s.things.length - 1 ? s.hot : 0;
        m.position.y = Number(m.userData.y) + mine * (0.035 + Math.sin(t * 5) * 0.008);
        m.rotation.y = s.spot.yaw + mine * Math.sin(t * 2.6) * 0.35 + Math.sin(s.no * 60) * s.no * 0.7;
      });
    }
    this.flights.update(dt);
    if (this.beam?.visible) {
      const m = this.beam.material as THREE.MeshBasicMaterial;
      m.opacity -= dt * 4;
      if (m.opacity <= 0) this.beam.visible = false;
    }
    if (this.phase !== 'pay') this.wallet = game.shop.money();
    this.purse.update(this.wallet, this.phase === 'pay' ? 0 : this.due(game), dt);
  }

  // ---------------------------------------------------------------- the rest

  keys(): readonly (readonly [string, string])[] {
    return KEYS;
  }

  mood(): ToyMood {
    return this.light;
  }

  sound(game: GameApi): { scene: AudioScene; music: MusicTrack | null } {
    return { scene: game.player.room === this.world.rooms?.store ? 'office' : 'street', music: null };
  }

  objective(): string {
    return this.phase === 'street' ? '편의점' : this.basket.length > 0 ? '계산대' : '';
  }

  guide(_game: GameApi, way: Way): number {
    if (this.phase === 'street') {
      way.at.set(0, 2.3, 3.4);
      way.id = 1;
      return 5;
    }
    if (this.basket.length === 0) return 0;
    way.at.set(3.1, 1.75, 5.1);
    way.near = 2.4;
    way.id = 2;
    return 9;
  }

  debug(): Record<string, unknown> {
    const s = this.slots.find((q) => q.things.length > 0 && !this.basket.includes(q));
    return {
      phase: this.phase, basket: this.basket.map((b) => b.u.id), wallet: this.wallet, door: +this.world.door.toFixed(2), looks: this.target === 'till' ? 'till' : (this.target?.u.id ?? null), next: s?.u.id ?? null,
      spots: Object.fromEntries(this.slots.map((q) => [q.u.id, [...q.spot.at.toArray(), q.spot.yaw, q.things.length]])),
    };
  }
}
const KEYS = [['WASD', '이동'], ['클릭', '담기'], ['ESC', '멈춤']] as const;
