import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape, type PersonLook } from '../../entities/Person';
import { TRICKS, TRICK_ORDER, type Trick } from '../../game/Attacks';
import { hand, sign } from '../../game/cast/kit';
import type { ArmOpts, FightStyle, Move } from '../../game/Fight';
import { spawnFoe } from '../../game/foes';
import type { GameApi, Zone } from '../../game/zone';
import { TRAIN, type Car, type TrainWorld } from '../../world/TrainWorld';

/**
 * 회송 열차: out of service, and nobody in it minds. Dummies to try things on, and along the windows a board for every
 * move there is. Those not found yet are a question mark; whoever looks at one sees which keys, and nothing else. Once it
 * has worked the board shows it for good.
 */
interface Board {
  id: Trick;
  mesh: THREE.Mesh;
  got: boolean;
  /** Turns round when it changes: seconds left. */
  flip: number;
}
type Job = 'still' | 'puncher' | 'thrower' | 'coat' | 'guard';
interface Dummy {
  job: Job;
  x: number;
  z: number;
  n: Npc | null;
  /** Until the next one is put there. */
  gone: number;
}

const W = 0.86;
const H = 0.573;
/** Where windows are, on both sides. */
const PLACES: [number, number][] = [...[4.2, 5.2, 6.2, 9.4, 10.4, 11.4].flatMap((x): [number, number][] => [[x, -1], [x, 1]]), [14.6, 1]];
const SPOTS: [Job, number, number][] = [['still', 4.6, -0.35], ['puncher', 7.4, 0.35], ['coat', 9.4, -0.45], ['guard', 10.7, 0.45], ['thrower', 14.2, -0.2]];
const DUMMY: Partial<PersonLook> = { skin: '#f3d9a4', hair: '#f3d9a4', hairStyle: 'bald', bottom: '#3c4150', shoes: '#22242c', outfit: 'casual', mask: false, glasses: false, earphones: false, scarf: undefined, bag: undefined, lanyard: undefined, tie: undefined, hat: undefined, gloves: undefined, headband: undefined, height: 1.06, width: 1.04 };
const TOPS: Record<Job, string> = { still: '#f2b632', puncher: '#e8573a', thrower: '#3f8fd9', coat: '#22262e', guard: '#6a4fc0' };
const WORDS: Record<Job, string> = { still: '때려도 됨', puncher: '때림', thrower: '던짐', coat: '두꺼움', guard: '막음' };

export class Drill {
  private readonly group = new THREE.Group();
  private readonly boards: Board[] = [];
  private readonly dummies: Dummy[] = [];
  private readonly film = document.createElement('video');
  private readonly screen: THREE.VideoTexture;
  private playing: Trick | null = null;
  private readonly cards = new Map<string, THREE.CanvasTexture>();
  private car: Car | null = null;
  private left = false;
  private all = false;
  private readonly v = new THREE.Vector3();

  constructor(private readonly game: GameApi, private readonly zone: Zone, private readonly world: TrainWorld) {
    this.film.muted = this.film.loop = this.film.playsInline = true;
    this.film.crossOrigin = 'anonymous';
    this.screen = new THREE.VideoTexture(this.film);
    this.screen.colorSpace = THREE.SRGBColorSpace;
    game.scene.add(this.group);
    const frame = shape('drillFrame', () => new THREE.BoxGeometry(W + 0.07, H + 0.07, 0.035));
    const dark = new THREE.MeshBasicMaterial({ color: '#12141d' });
    TRICK_ORDER.forEach((id, i) => {
      const [x, side] = PLACES[i];
      const holder = new THREE.Group();
      const back = new THREE.Mesh(frame, dark);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.card(id, false) }));
      mesh.position.z = 0.02;
      holder.add(back, mesh);
      holder.position.set(x, 1.45, side * (TRAIN.W - 0.05));
      holder.rotation.y = side > 0 ? Math.PI : 0;
      this.group.add(holder);
      this.boards.push({ id, mesh, got: false, flip: 0 });
    });
    this.group.visible = false;
  }

  /** What is printed on a board: a question mark, or the name with a tick. */
  private card(id: Trick, got: boolean): THREE.CanvasTexture {
    const key = got ? id : '?';
    let t = this.cards.get(key);
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = got ? '#ffd23f' : '#20263a';
    g.fillRect(0, 0, 384, 256);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (got) {
      g.fillStyle = '#1d1a24';
      g.font = "900 62px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
      g.fillText(TRICKS[id].name, 192, 100);
      g.strokeStyle = '#1d1a24';
      g.lineWidth = 16;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(150, 184);
      g.lineTo(182, 214);
      g.lineTo(240, 154);
      g.stroke();
    } else {
      g.strokeStyle = 'rgba(255,255,255,.14)';
      g.lineWidth = 8;
      g.strokeRect(14, 14, 356, 228);
      g.fillStyle = '#ffd23f';
      g.font = "900 190px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
      g.fillText('?', 192, 138);
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.cards.set(key, t);
    return t;
  }

  start(): void {
    const { world, game } = this;
    world.clear();
    world.speed = 7;
    world.river = 0;
    this.car = world.add(0, 'open');
    // something to see through the door
    world.add(1, 'std');
    world.screen('회송');
    this.left = false;
    this.group.visible = true;
    this.all = this.count() === TRICK_ORDER.length;
    for (const b of this.boards) {
      b.got = game.knows(b.id);
      b.flip = 0;
      this.print(b);
    }
    this.dummies.length = 0;
    for (const [job, x, z] of SPOTS) {
      const d: Dummy = { job, x, z, n: null, gone: 0 };
      this.dummies.push(d);
      this.put(d);
    }
  }

  stop(): void {
    this.group.visible = false;
    this.film.pause();
    this.playing = null;
    this.dummies.length = 0;
  }

  private count(): number {
    return TRICK_ORDER.filter((t) => this.game.knows(t)).length;
  }
  private print(b: Board): void {
    const m = b.mesh.material as THREE.MeshBasicMaterial;
    m.map = b.got && this.playing === b.id ? this.screen : this.card(b.id, b.got);
  }

  // ---------------------------------------------------------------- who stands here

  private put(d: Dummy): void {
    const { game, zone } = this;
    const room = this.car!.room;
    const style: FightStyle = d.job === 'thrower' ? 'throw' : 'shove';
    const opts: ArmOpts = { hp: d.job === 'guard' ? 26 : d.job === 'coat' ? 7 : 9, sight: 40, awake: true, lines: [], armor: d.job === 'coat', guard: d.job === 'guard', soft: d.job === 'guard' ? 0.7 : 1, moves: this.moves(d), brain: (n, dt, far) => this.think(d, n, dt, far) };
    const n = spawnFoe(game, zone, style, room, d.x, d.z, {
      ...opts, bare: true, yaw: -Math.PI / 2,
      look: {
        ...DUMMY, top: TOPS[d.job], ...(d.job === 'coat' ? { outfit: 'padding' as const, width: 1.16 } : null),
        wear: (t) => {
          // the seam of somebody made of foam, and the two circles to aim at
          const ring = shape('dummySeam', () => new THREE.TorusGeometry(0.264, 0.008, 6, 40));
          t.put('head', ring, '#c99d57', 0, 1.385, 0);
          t.put('head', shape('dummyDot', () => new THREE.CylinderGeometry(0.05, 0.05, 0.01, 20)), '#1d1a24', 0, 1.52, 0.225, { r: [Math.PI / 2 - 0.55, 0, 0] });
          t.put('head', shape('dummyDot2', () => new THREE.CylinderGeometry(0.026, 0.026, 0.014, 16)), '#ffd23f', 0, 1.522, 0.227, { r: [Math.PI / 2 - 0.55, 0, 0] });
        },
      },
    });
    n.label = '마네킹';
    n.person.gaze.set(0, 0);
    const s = sign(WORDS[d.job], 0.3, 0.12, { bg: '#fffdf5', ink: '#1d1a24' });
    s.position.set(0, 0.24, d.job === 'coat' ? 0.34 : 0.25);
    n.person.chest.add(s);
    n.person.own = (p) => {
      const f = n.f;
      if (!f || f.state === 'ko' || f.state === 'wind' || f.state === 'strike') return;
      const k = 1 - Math.min(1, n.person.flinch);
      if (d.job === 'guard') {
        hand(p, 'L', k, 0.1, 1.1, 0.4, [1, -0.6, 0]);
        hand(p, 'R', k, -0.1, 1.04, 0.4, [-1, -0.6, 0]);
        return;
      }
      // arms a little out: foam does not bend
      hand(p, 'L', k, 0.4, 0.68, 0.06);
      hand(p, 'R', k, -0.4, 0.68, 0.06);
    };
    d.n = n;
    const also = n.f!.onKo;
    n.f!.onKo = (m) => {
      also?.(m);
      d.n = null;
      d.gone = 1.5;
    };
  }

  private moves(d: Dummy): Move[] | undefined {
    const { game } = this;
    if (d.job === 'puncher') return [{
      id: 'jab', wind: 0.9, strike: 0.22, recover: 1.1, cool: [1.4, 2.0], near: 0, far: 2.1, answer: 2.4,
      act: (n, q) => {
        if (q > 0.2 && game.fight.tryHit(n, 1.9, 1, 3)) game.audio.puff();
      },
    }];
    if (d.job === 'thrower') return [{
      id: 'toss', wind: 0.75, strike: 0.25, recover: 0.8, cool: [1.3, 2.0], near: 1.8, far: 9, pose: 'throw',
      act: (n, _, __, first) => {
        if (first) game.fight.fire(n, { prop: 'cup', dmg: 1, scale: 1.3 });
      },
    }];
    return undefined;
  }

  /** Stands there, goes back there when pushed, and does its one thing when somebody is near enough. */
  private think(d: Dummy, n: Npc, dt: number, far: number): boolean {
    const { game } = this;
    const f = n.f!;
    const { pos } = game.player;
    const dx = d.x - n.pos.x;
    const dz = d.z - n.pos.y;
    const l = Math.hypot(dx, dz);
    if (l > 0.08) {
      const v = Math.min(l, 1.5 * dt);
      n.pos.x += (dx / l) * v;
      n.pos.y += (dz / l) * v;
    }
    let a = Math.atan2(pos.x - n.pos.x, pos.y - n.pos.y) - n.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    n.yaw += a * (1 - Math.exp(-dt * 5));
    n.person.walkAmount *= 0.8;
    if (f.cool > 0 || f.cover > 0) return true;
    if (d.job === 'puncher' && far < 2.0) game.fight.go(n, 'jab');
    // leaves whoever is busy with the others alone
    if (d.job === 'thrower' && far > 1.9 && far < 3.3) game.fight.go(n, 'toss');
    return true;
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    const { game, world } = this;
    const c = this.car;
    if (!c || this.left) return;
    game.heal(dt * 12);
    for (const d of this.dummies) {
      if (d.n) continue;
      d.gone -= dt;
      if (d.gone > 0) continue;
      this.put(d);
      game.fx.landDust(this.v.set(d.x, 0.05, d.z), 10, 2);
      game.audio.puff();
    }
    // ---- the board somebody looks at
    const { pos } = game.player;
    const fx = Math.sin(game.camYaw);
    const fz = Math.cos(game.camYaw);
    let seen: Board | null = null;
    let best = 0.9;
    this.boards.forEach((b, i) => {
      const [x, side] = PLACES[i];
      const dx = x - pos.x;
      const dz = side * TRAIN.W - pos.y;
      const l = Math.hypot(dx, dz) || 1;
      const k = (dx * fx + dz * fz) / l;
      if (l < 3 && k > best) {
        best = k;
        seen = b;
      }
      if (!b.got && game.knows(b.id)) {
        b.got = true;
        b.flip = 0.5;
        game.audio.coin(4);
      }
      if (b.flip > 0) {
        b.flip = Math.max(0, b.flip - dt);
        const q = 1 - b.flip / 0.5;
        b.mesh.parent!.scale.x = Math.max(0.02, Math.abs(Math.cos(q * Math.PI)));
        if (q > 0.5) this.print(b);
      }
    });
    const s = seen as Board | null;
    if (s) game.hint('board', s.got ? `${TRICKS[s.id].how}  ${TRICKS[s.id].name}` : `${TRICKS[s.id].how}  ?`, { again: true, dur: 0.35 });
    const want = s?.got ? s.id : null;
    if (want !== this.playing) {
      const old = this.boards.find((b) => b.id === this.playing);
      this.playing = want;
      if (old) this.print(old);
      if (want) {
        this.film.src = `${import.meta.env.BASE_URL}moves/${want}.mp4`;
        void this.film.play().catch(() => undefined);
        this.print(s!);
      } else this.film.pause();
    }
    if (!this.all && this.count() === TRICK_ORDER.length) {
      this.all = true;
      game.banner('전부 찾았다', '');
      game.audio.strike();
    }
    // ---- out through the front
    c.want = pos.x > TRAIN.L - 1.9 ? 1 : 0;
    world.speed = 7;
    if (pos.x > TRAIN.L + 0.25) {
      this.left = true;
      game.leave();
    }
  }

  objective(): string {
    return `기술 ${this.count()}/${TRICK_ORDER.length}`;
  }
}
