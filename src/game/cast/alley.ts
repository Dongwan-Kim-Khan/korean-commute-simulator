import { light } from '../Fight';
import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import type { PersonLook } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { paintSign, type SignStyle } from '../../world/Baked';
import type { FoeOpts } from '../foes';
import type { GameApi } from '../zone';
import { cast, type VillainDef } from './def';
import { aimGrip, clamp01, grip, hand, lose, loud, mutter, pan, type Grip } from './kit';
import { singer } from './singer';

/** Who is out after the work dinner. */
declare module '../../entities/Props' {
  interface PropNames {
    spoonMic: 1;
    corpCard: 1;
    eomuk: 1;
    menuFrame: 1;
    wand: 1;
    tambourine: 1;
  }
}

// ---------------------------------------------------------------- things in hands

// a spoon in a bottle is a microphone: everybody has done it
defineProp('spoonMic', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.062, 0.066, 0.27, 16), '#3f9a5c', at(0, 0, 0));
  k.add(new THREE.SphereGeometry(0.0625, 16, 9), '#3f9a5c', at(0, 0.135, 0, 1, 0.95, 1));
  k.add(new THREE.CylinderGeometry(0.023, 0.031, 0.13, 12), '#4fb06d', at(0, 0.23, 0));
  k.add(new THREE.CylinderGeometry(0.0675, 0.0685, 0.12, 16), '#f7f4ea', at(0, -0.02, 0));
  k.add(new THREE.CylinderGeometry(0.069, 0.069, 0.03, 16), '#d8433f', at(0, -0.02, 0));
  k.add(softBox(0.024, 0.2, 0.014, 0.3, 8), '#dfe5ee', at(0, 0.38, 0));
  k.add(new THREE.SphereGeometry(0.06, 14, 9), '#eef2f8', at(0, 0.52, 0.004, 0.86, 1.16, 0.34));
});
// 법카: half as big as whoever holds it up
defineProp('corpCard', (k, at) => {
  k.add(softBox(0.4, 0.25, 0.018, 0.12, 14), '#23262f', at(0, 0, 0));
  k.add(softBox(0.38, 0.05, 0.02, 0.1, 10), '#e8b93c', at(0, 0.075, 0));
  k.add(softBox(0.065, 0.055, 0.022, 0.25, 10), '#f6d97a', at(-0.12, 0.0, 0));
  for (let i = 0; i < 4; i += 1) k.add(softBox(0.055, 0.018, 0.021, 0.2, 8), '#cfd3da', at(-0.12 + i * 0.075, -0.06, 0));
});
// 어묵: folded on a stick, steam included
defineProp('eomuk', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 8), '#e2c083', at(0, 0, 0));
  for (let i = 0; i < 4; i += 1) {
    const s = i % 2 ? 1 : -1;
    k.add(new THREE.CapsuleGeometry(0.03, 0.085, 4, 10), i % 2 ? '#d99b4f' : '#e6ae62', at(s * 0.012, 0.18 - i * 0.055, 0, 1, 1, 0.62, 0, 0, Math.PI / 2 + s * 0.16));
  }
});
// the frame of a menu board, 0.66 x 0.78; the front is put on it by the one who carries it
defineProp('menuFrame', (k, at) => {
  k.add(softBox(0.7, 0.82, 0.05, 0.12, 16), '#2a2d36', at(0, 0, -0.012));
  k.add(softBox(0.74, 0.06, 0.07, 0.4, 12), '#f0f2f6', at(0, 0.4, 0));
  k.add(softBox(0.74, 0.06, 0.07, 0.4, 12), '#f0f2f6', at(0, -0.4, 0));
});
defineProp('wand', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12), '#23262f', at(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.03, 0.026, 0.42, 14), '#ff4a2e', at(0, 0.28, 0), 0, 0, null, 1);
  k.add(new THREE.SphereGeometry(0.03, 12, 8), '#ff8a5a', at(0, 0.49, 0), 0, 0, null, 1);
});

// 0.34 across, lying flat; the jingles are as big as coins
defineProp('tambourine', (k, at) => {
  k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 22, 1, true), '#f0b93a', at(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 22), '#fff2d4', at(0, 0, 0), 0, 0, null, 0.22);
  // a star on both skins, so that it is seen turning
  for (const y of [0.027, -0.027]) k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 5), '#e8453c', at(0, y, 0));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    for (const y of [0.014, -0.014]) k.add(new THREE.CylinderGeometry(0.036, 0.036, 0.007, 10), '#fff0c0', at(Math.sin(a) * 0.174, y, Math.cos(a) * 0.174), 0, 0, null, 0.45);
    k.add(new THREE.SphereGeometry(0.024, 8, 6), ['#ff5fb8', '#5fe0ff', '#ffe07a'][i % 3], at(Math.sin(a + 0.52) * 0.178, 0, Math.cos(a + 0.52) * 0.178), 0, 0, null, 0.8);
  }
});

/** Something printed, w x h metres: `draw` paints it once per key. Shines like a lit menu. */
const printed = new Map<string, THREE.MeshBasicMaterial>();
export function placard(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, lit = 0.92): THREE.Mesh {
  let m = printed.get(key);
  if (!m) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.round((256 * h) / w);
    draw(c.getContext('2d')!, c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    m = new THREE.MeshBasicMaterial({ map: t, fog: true });
    m.color.setScalar(lit);
    printed.set(key, m);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
export const ink = (bg: string, color: string, more: Partial<SignStyle> = {}): SignStyle => ({ bg, ink: color, lit: 1, pad: 0.1, ...more });

// ---------------------------------------------------------------- 2차 가자

const ROUND2 = {
  seen: ['2차 가야지 2차', '노래방 예약했어', '어디 가 김 대리', '오늘 법카야', '한 잔만 더 하고 가'],
  hold: ['집에 꿀 발라 놨어?', '어디 가 2차 가야지', '한 시간만 있다 가', '택시비 줄게', '나도 집에 못 가'],
  pile: ['나도 나도', '같이 가', '얘 잡아'],
  push: ['가자 가자', '바로 앞이야', '자 출발'],
  drink: ['이거 마시면 깨', '이거 마시고 와', '숙취해소제 받아'],
  idle: ['노래방 몇 명이지', '나 안 취했어', '김 대리 어디 갔어', '법카 한도 남았어'],
} as const;
const words = (game: GameApi, k: keyof typeof ROUND2): string => {
  const l = ROUND2[k];
  return l[Math.floor(game.rng() * l.length)];
};

const SUITS = ['#3a4256', '#5b4636', '#2f4a44', '#6a5a78'];
const TIES = ['#d8433f', '#e8b23a', '#3f7fd8', '#46a067'];
/** One of the team, in a suit. Every third has the tie on the head. */
export function team(game: GameApi, i: number, more: FoeOpts = {}): FoeOpts {
  const rng = (): number => game.rng();
  const tie = TIES[(i + Math.floor(rng() * 2)) % TIES.length];
  const onHead = i % 3 === 1;
  const look: Partial<PersonLook> = { outfit: 'suit', top: SUITS[i % SUITS.length], bottom: SUITS[i % SUITS.length], hairStyle: (['short', 'bob', 'twoblock', 'ponytail'] as const)[i % 4], tie: onHead ? undefined : tie, headband: onHead ? tie : undefined, lanyard: i % 3 === 0 ? '#3f7fd8' : undefined };
  return { ...more, look: { ...look, flushed: true, eyes: 0.6, ...more.look } };
}

const held = new WeakMap<Npc, Grip>();
/** Whoever hangs on as well while somebody else already has the arm: the one they hang on with. */
const helps = new WeakMap<Npc, Npc>();

function pile(n: Npc, game: GameApi, dt: number, d: number): boolean {
  const { fight, player } = game;
  const f = n.f!;
  const with_ = helps.get(n);
  const holder = fight.holder;
  if (holder && holder !== n && holder.who === 'round2' && (with_ === holder || d < 2.4)) {
    if (with_ !== holder) {
      const taken = game.npcs.filter((o) => o !== n && helps.get(o) === holder && o.data.slot > 0).map((o) => o.data.slot);
      const slot = [1, 2].find((s) => !taken.includes(s));
      if (!slot) return false;
      helps.set(n, holder);
      n.data.slot = slot;
      // one more press for each of them
      fight.holdN -= 1;
      game.audio.grab();
      game.feel.addTrauma(0.2);
      game.say(n, words(game, 'pile'), 1, 'loud');
    }
    const a = game.camYaw + (n.data.slot === 1 ? -0.52 : 1.35);
    const k = 1 - Math.exp(-dt * 12);
    n.pos.x += (player.pos.x + Math.sin(a) * 0.9 - n.pos.x) * k;
    n.pos.y += (player.pos.y + Math.cos(a) * 0.9 - n.pos.y) * k;
    n.yaw = Math.atan2(player.pos.x - n.pos.x, player.pos.y - n.pos.y);
    n.person.attack = 'hug';
    n.person.windup = 1;
    n.person.strike = 1;
    n.person.walkAmount *= 0.8;
    f.cool = 0.8;
    game.hurt(2.2 * dt, 0, 0, 0, n);
    return true;
  }
  if (with_) {
    helps.delete(n);
    n.data.slot = 0;
    n.person.attack = null;
    n.person.windup = 0;
    n.person.strike = 0;
    // shaken off: everybody who hung on goes with the first one
    if ((with_.state === 'flying' || with_.f?.state === 'ko') && d < 1.8) {
      const dx = n.pos.x - player.pos.x;
      const dz = n.pos.y - player.pos.y;
      const l = Math.hypot(dx, dz) || 1;
      game.strike(n, { kind: 'thrown', dx: dx / l, dz: dz / l, dmg: 2 }, 1.1);
      return true;
    }
  }
  return false;
}

const round2: VillainDef = {
  name: '2차 가자',
  page: '집에 가려는 사람 팔을 잡는다. 하나가 잡으면 옆에서도 매달린다. 뿌리치면 한꺼번에 날아간다. 던져 주는 숙취해소제는 돌려준다',
  style: 'hug',
  busy: true,
  prop: 'drink',
  lines: ['2차 가야지 2차', '노래방 예약했어', '한 잔만 더 하고 가'],
  arm: { hp: 4, ring: 2.0 },
  look: { outfit: 'suit', top: SUITS[0], bottom: SUITS[0], headband: TIES[0], hairStyle: 'short', flushed: true, eyes: 0.6 },
  dress: (n, game) => {
    const kind = Math.floor(game.rng() * 3);
    n.data.kind = kind;
    if (kind < 2) {
      const thing = new THREE.Group();
      const m = makeProp(kind === 0 ? 'spoonMic' : 'corpCard');
      // their own up is the way the hand points them
      m.rotation.x = Math.PI / 2;
      if (kind === 0) m.position.z = -0.1;
      else m.position.z = 0.1;
      thing.add(m);
      thing.scale.setScalar(kind === 0 ? 1.15 : 1.3);
      const g = grip(n, 'R', thing, 0);
      g.dir.set(0.1, 0.95, kind === 0 ? -0.12 : 0.2);
      held.set(n, g);
    }
    n.data.sway = game.rng() * 6;
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko' || u > 0.05 || s > 0.05 || f.state === 'stagger') return;
      const w = Math.sin(t * 2.3 + n.data.sway) * 0.05;
      const k = 1 - clamp01(n.person.flinch);
      // singing into the bottle, the card up in the air, or an arm out for somebody's shoulder
      if (kind === 0) hand(p, 'R', k, -0.03, 1.02 + w * 0.4, 0.27, [-1, -0.35, 0.1]);
      else if (kind === 1) hand(p, 'R', k, -0.34, 1.42 + w, 0.16, [-1, -0.2, 0]);
      else hand(p, 'R', k, -0.4, 1.12 + w, 0.18, [-0.6, -1, 0]);
      hand(p, 'L', k * 0.9, 0.42, 1.08 - w, 0.12, [0.6, -1, 0]);
      p.add('head', 0, 0, w * 1.6);
    };
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f || f.state === 'ko' || n.state === 'flying' || n.state === 'down') {
      n.person.turn.set(0, 0, 0);
      return;
    }
    const g = held.get(n);
    if (g && g.obj.parent) {
      const busy = f.state === 'wind' || f.state === 'strike' || f.state === 'hold';
      if (n.data.kind === 0) aimGrip(g, dt, busy ? -0.5 : 0.16, busy ? 0.75 : 0.95, busy ? 0.5 : -0.16);
      else aimGrip(g, dt, 0, 0.96, busy ? 0.5 : 0.18);
    }
    // not walking in a straight line any more
    const a = game.time * 2.1 + n.data.sway;
    const calm = f.state === 'near' || f.state === 'idle' ? 1 : 0.25;
    n.person.turn.z = Math.sin(a) * 0.1 * calm;
    n.person.turn.x = Math.sin(a * 0.63) * 0.06 * calm;
    if (f.state === 'near' && f.awake && !n.data.slot) {
      n.pos.x += Math.cos(a) * dt * 0.34;
      n.pos.y += Math.sin(a * 0.8) * dt * 0.34;
    }
    if (n.data.slot && game.fight.holder === null && f.state !== 'near') n.data.slot = 0;
    mutter(n, game, dt, ROUND2.idle, 5, 12);
  },
  brain: (n, game, dt, d) => pile(n, game, dt, d),
  moves: (n, game) => [
    {
      id: 'grab', wind: 0.52, strike: 0.66, recover: 0.95, cool: [1.4, 2.8], near: 0, far: 2.7, pose: 'hug', answer: 2.2, running: true,
      want: () => (game.fight.holder ? 0.1 : 2),
      start: () => {
        if (game.rng() < 0.45) game.say(n, words(game, 'seen'), 1.1, 'loud');
      },
      act: (_, q, dt) => {
        const { fight } = game;
        if (fight.dist(n) > 0.78) fight.dashOn(n, 4.4 * (1 - q * 0.55), dt);
        return fight.tryHold(n, 1.14, words(game, 'hold'));
      },
    },
    {
      id: 'push', wind: 0.5, strike: 0.2, recover: 0.8, cool: [1.2, 2.2], near: 0, far: 1.45, pose: 'shove', answer: 2,
      want: () => 0.8,
      start: () => {
        if (game.rng() < 0.5) game.say(n, words(game, 'push'), 0.9, 'loud');
      },
      act: (_, q) => {
        if (q > 0.25 && game.fight.tryHit(n, 1.45, 7, 7.5)) game.fx.pop('떠밀', game.headPos(n), 'hit', 0.9);
      },
    },
    {
      id: 'drink', wind: 0.66, strike: 0.22, recover: 0.7, cool: [2, 3.4], near: 3.3, far: 9.5, pose: 'throw',
      want: () => 1.1,
      start: () => game.say(n, words(game, 'drink'), 1.1, 'loud'),
      act: (_, __, ___, first) => {
        if (!first) return;
        game.hint('return', '{hit} 되받아치기', { dur: 3 });
        game.fight.throwAt(n, 'drink', { dmg: 7, scale: 2.4 });
      },
    },
  ],
  onKo: (n, game) => {
    n.person.turn.set(0, 0, 0);
    const g = held.get(n);
    if (g) lose(n, game, g.obj, { up: 4.6, flat: [Math.PI / 2, 0], sound: () => (n.data.kind === 0 ? game.audio.clack() : game.audio.card()) });
  },
};

// ---------------------------------------------------------------- 호객꾼

const boards = new WeakMap<Npc, { board: THREE.Group; wand: THREE.Object3D }>();
const TOUT = {
  back: ['몇 분이세요', '자리 있어요 자리', '2층 넓어요', '두 분이세요', '안주 하나 서비스', '여기 맛집이에요'],
  bash: ['메뉴 한번 보세요', '이거 보세요 이거', '일단 보고 가세요'],
  taste: ['시식 한번 하세요', '드셔 보고 가세요', '공짜예요 공짜'],
};
function menu(g: CanvasRenderingContext2D, W: number, H: number): void {
  g.fillStyle = '#fff6df';
  g.fillRect(0, 0, W, H);
  paintSign(g, 0, 0, W, H * 0.3, '2층 넓어요', ink('#d8332a', '#ffe9b0', { pad: 0.14 }));
  // dishes one can see from across the street
  const dish = (x: number, y: number, plate: string, food: string, top: string): void => {
    g.fillStyle = plate;
    g.beginPath();
    g.ellipse(x, y, W * 0.17, H * 0.088, 0, 0, 7);
    g.fill();
    g.fillStyle = food;
    g.beginPath();
    g.ellipse(x, y - 4, W * 0.125, H * 0.062, 0, 0, 7);
    g.fill();
    g.fillStyle = top;
    for (const [a, b] of [[-0.06, -0.012], [0.05, -0.02], [0, 0.012]]) {
      g.beginPath();
      g.ellipse(x + a * W, y + b * H - 5, W * 0.026, H * 0.014, 0.4, 0, 7);
      g.fill();
    }
  };
  dish(W * 0.24, H * 0.44, '#ffffff', '#e0552c', '#ffe08a');
  dish(W * 0.24, H * 0.65, '#2f3440', '#c9862f', '#6fae4e');
  dish(W * 0.24, H * 0.86, '#ffffff', '#f3c14b', '#d8433f');
  g.save();
  for (const [i, t] of ['12,000', '15,000', '9,900'].entries()) paintSign(g, W * 0.44, H * (0.365 + i * 0.21), W * 0.54, H * 0.15, t, ink('#fff6df', i === 2 ? '#d8332a' : '#2a2430', { pad: 0.02 }));
  g.restore();
}

const tout: VillainDef = {
  name: '호객꾼',
  page: '지나가는 사람은 다 손님이다. 메뉴판 앞에서는 보통 발차기가 안 통한다. 달려가면서 차거나 돌려차면 메뉴판이 날아간다',
  style: 'shove',
  lines: ['몇 분이세요', '자리 있어요 자리', '어서 오세요'],
  arm: { hp: 5, ring: 1.9, speedK: 1.1 },
  look: {
    outfit: 'casual', top: '#d23a34', sleeves: '#fbf7ec', bottom: '#23262f', hairStyle: 'twoblock', hair: '#231d1c', shoes: '#16181d', height: 1.05, earphones: true,
    wear: (t) => {
      // a bow tie and two rows of buttons
      const wing = shape('toutBow', () => softBox(0.085, 0.06, 0.035, 0.5, 10));
      for (const s of [1, -1]) t.put('chest', wing, '#1b1d24', s * 0.045, 1.065, t.front(0.13) + 0.012, { r: [0, 0, s * 0.35] });
      const b = shape('toutButton', () => new THREE.SphereGeometry(0.014, 8, 6));
      for (const y of [0.94, 0.84, 0.74]) for (const s of [1, -1]) t.put('chest', b, '#ffd34a', s * 0.05, y, t.front(0.205) - 0.006, { s: [1, 1, 0.5], fine: true });
    },
  },
  dress: (n) => {
    const board = new THREE.Group();
    const front = placard('toutMenu', 0.64, 0.74, menu);
    front.position.z = 0.017;
    board.add(makeProp('menuFrame'), front);
    n.person.chest.add(board);
    const wand = makeProp('wand');
    wand.scale.setScalar(1.15);
    wand.rotation.x = Math.PI * 0.55;
    n.person.handR.add(wand);
    boards.set(n, { board, wand });
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko' || f.state === 'stagger') return;
      const k = 1 - clamp01(n.person.flinch);
      const armed = !n.data.broken;
      const id = f.mv?.id;
      // the board in the left arm, the lamp waving people in
      if (armed) hand(p, 'L', k, 0.24, 0.92, 0.33 + (id === 'bash' ? s * 0.12 : 0), [1, -0.5, 0]);
      if (id === 'taste' && (u > 0.05 || s > 0.05)) return;
      const w = Math.sin(t * 7);
      hand(p, 'R', k * (1 - Math.max(u, s)), -0.42, 1.3 + w * 0.1, 0.16 + w * 0.05, [-1, -0.6, 0]);
    };
  },
  tick: (n, game, dt) => {
    const b = boards.get(n);
    const f = n.f;
    if (!b || !f) return;
    if (!n.data.broken) {
      const s = f.state === 'strike' && f.mv?.id === 'bash' ? n.person.strike : 0;
      const u = f.state === 'wind' && f.mv?.id === 'bash' ? n.person.windup : 0;
      n.data.rattle = Math.max(0, (n.data.rattle ?? 0) - dt * 3);
      const r = Math.sin(game.time * 55) * n.data.rattle;
      b.board.position.set(0.05, 0.13 + u * 0.12, 0.4 + s * 0.42 - u * 0.12);
      b.board.rotation.set(-0.1 - u * 0.35 + s * 0.3 + r * 0.05, 0.08, r * 0.07);
    }
    mutter(n, game, dt, TOUT.back, 2.6, 13);
  },
  // walks backwards in front of whoever goes by, in step with them
  brain: (n, game, dt, d) => {
    const f = n.f!;
    if (f.token || (f.cool <= 0 && d < 4)) return false;
    const { player } = game;
    const sp = player.vel.length();
    const vx = sp > 0.6 ? player.vel.x / sp : Math.sin(game.camYaw);
    const vz = sp > 0.6 ? player.vel.y / sp : Math.cos(game.camYaw);
    const ahead = ((n.pos.x - player.pos.x) * vx + (n.pos.y - player.pos.y) * vz) / Math.max(d, 1e-3);
    if (d > 5 || ahead < 0.2) return false;
    const tx = player.pos.x + vx * 1.95 - n.pos.x;
    const tz = player.pos.y + vz * 1.95 - n.pos.y;
    const l = Math.hypot(tx, tz);
    const v = Math.min(4.6, l * 4.5);
    if (l > 0.03) {
      n.pos.x += (tx / l) * v * dt;
      n.pos.y += (tz / l) * v * dt;
    }
    let a = Math.atan2(player.pos.x - n.pos.x, player.pos.y - n.pos.y) - n.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    n.yaw += a * (1 - Math.exp(-dt * 10));
    n.person.walkAmount += (Math.min(1, v / 1.8) - n.person.walkAmount) * (1 - Math.exp(-dt * 10));
    n.person.walkPhase -= dt * v * 3.6;
    n.data.talk = (n.data.talk ?? 0) - dt;
    if (n.data.talk <= 0) {
      n.data.talk = 1.7 + game.rng();
      n.data.said = ((n.data.said ?? Math.floor(game.rng() * 6)) + 1) % TOUT.back.length;
      game.say(n, TOUT.back[n.data.said], 1.3, 'loud');
    }
    return true;
  },
  react: (b, n, game) => {
    const f = n.f!;
    const w = boards.get(n);
    if (!w || n.data.broken) return null;
    const open = f.state === 'recover' || f.state === 'stagger';
    if (light(b.kind) && !open) {
      n.data.dent = (n.data.dent ?? 0) + 1;
      n.data.rattle = 1;
      game.audio.synth('menuBoard', (s) => {
        s.tone(210 * s.pitch(), 0.16, 'triangle', 0.32, 120);
        s.noise(0.06, 1500, 2, 0.3);
      }, pan(game, n));
      game.hint('menuBoard', '{run} + {hit} 밑으로', { dur: 3.2 });
      if (n.data.dent < 4) return 'block';
    }
    // anything heavier takes it out of the hands
    n.data.broken = 1;
    lose(n, game, w.board, { up: 5.4, away: 2.8, rest: 0.05, flat: [-Math.PI / 2, 0], stay: 12, sound: () => game.audio.clang(0.7) });
    if (n.data.dent >= 4 && light(b.kind)) game.say(n, '메뉴판 비싼 건데', 1.4, 'loud');
    return null;
  },
  moves: (n, game) => [
    {
      id: 'bash', wind: 0.56, strike: 0.26, recover: 0.95, cool: [1.6, 2.8], near: 0, far: 1.7, pose: 'shove', answer: 2.1,
      want: () => (n.data.broken ? 0.4 : 1.6),
      start: () => {
        if (game.rng() < 0.6) game.say(n, TOUT.bash[Math.floor(game.rng() * 3)], 1.1, 'loud');
      },
      act: (_, q, dt) => {
        if (game.fight.dist(n) > 1.1) game.fight.dashOn(n, 3.4, dt);
        if (q > 0.2 && game.fight.tryHit(n, 1.5, 9, 6.5)) game.fx.pop('메뉴판', game.headPos(n), 'hit', 0.95);
      },
    },
    {
      id: 'taste', wind: 0.62, strike: 0.2, recover: 0.7, cool: [2, 3], near: 2.6, far: 8, pose: 'throw',
      want: () => 1,
      start: () => game.say(n, TOUT.taste[Math.floor(game.rng() * 3)], 1.1, 'loud'),
      act: (_, __, ___, first) => {
        if (first) game.fight.fire(n, { prop: 'eomuk', dmg: 7, scale: 1.9, spin: [9, 0, 3] });
      },
    },
  ],
  onKo: (n, game) => {
    const w = boards.get(n);
    if (!w) return;
    lose(n, game, w.wand, { up: 5, flat: [Math.PI / 2, 0], sound: () => game.audio.clack() });
    if (!n.data.broken) lose(n, game, w.board, { up: 3.6, away: 1.6, rest: 0.05, flat: [-Math.PI / 2, 0], stay: 12, sound: () => game.audio.clang(0.7) });
    n.data.broken = 1;
  },
};

// ---------------------------------------------------------------- 탬버린

const HYPE = {
  seen: ['앵콜', '호응 좀 해요', '같이 쳐요', '박자 타요 박자'],
  toss: ['탬버린 받아요', '하나 들어요', '자 하나씩'],
};
const jingles = new WeakMap<Npc, THREE.Object3D[]>();
function jingle(n: Npc, game: GameApi, k = 1): void {
  const v = k * loud(game, n, 16);
  if (v < 0.04) return;
  game.audio.synth('jingle', (s) => {
    const p = s.pitch(0.05);
    s.noise(0.07, 7600, 1.4, 0.16 * v, 'highpass');
    for (const f of [5100, 6450, 7900]) s.tone(f * p, 0.09, 'sine', 0.018 * v);
    s.noise(0.05, 8200, 1.4, 0.08 * v, 'highpass', 0.055);
  }, pan(game, n));
}

const tambour: VillainDef = {
  name: '탬버린',
  page: '노래는 안 부르고 탬버린만 친다. 박자는 상관없다. 던져 주는 탬버린은 돌려준다',
  style: 'shove',
  busy: true,
  lines: HYPE.seen,
  arm: { hp: 3, ring: 1.95, speedK: 1.25 },
  look: {
    outfit: 'suit', top: '#3a4256', bottom: '#3a4256', hairStyle: 'short', flushed: true, tie: '#e8b23a',
    wear: (t) => {
      // what lies in the basket next to every machine: glasses nobody can see through
      const star = shape('starGlass', () => {
        const s = new THREE.Shape();
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2;
          const r = i % 2 ? 0.047 : 0.1;
          if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
          else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
        }
        return new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.01, bevelSegments: 2 });
      });
      for (const s of [1, -1]) t.put('head', star, '#ff5fb8', s * 0.1, 1.385, 0.25, { r: [0, s * 0.34, 0], glow: 0.8 });
      t.put('head', shape('starBridge', () => softBox(0.08, 0.02, 0.02, 0.4, 6)), '#ff5fb8', 0, 1.39, 0.268, { glow: 0.8 });
    },
  },
  dress: (n, game) => {
    const both = [n.person.handL, n.person.handR].map((h, i) => {
      const m = makeProp('tambourine');
      m.scale.setScalar(1.45);
      m.position.set(0, -0.1, 0.1);
      m.rotation.set(1.1, 0, i ? 0.3 : -0.3);
      h.add(m);
      return m;
    });
    jingles.set(n, both);
    n.data.seed = game.rng() * 6;
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko' || f.state === 'stagger') return;
      const k = 1 - clamp01(n.person.flinch);
      const w = Math.sin(t * 13 + n.data.seed);
      const q = Math.max(u, s);
      // over the head, all the time; before a blow both go back
      hand(p, 'R', k, -0.3 + w * 0.05, 1.46 - s * 0.42 + w * 0.06, 0.12 - u * 0.2 * (1 - s) + s * 0.4, [-1, -0.2, 0]);
      hand(p, 'L', k, 0.3 + w * 0.05, 1.46 - s * 0.42 - w * 0.06, 0.12 - u * 0.2 * (1 - s) + s * 0.4, [1, -0.2, 0]);
      p.add('chest', 0, w * 0.12 * (1 - q), w * 0.07);
      p.add('head', 0, 0, -w * 0.12);
    };
  },
  tick: (n, game, dt) => {
    const f = n.f;
    if (!f || f.state === 'ko' || n.state === 'flying' || n.state === 'down') {
      n.person.raise = 0;
      return;
    }
    n.person.raise = Math.abs(Math.sin(game.time * 6.5 + n.data.seed)) * 0.05;
    n.data.jing = (n.data.jing ?? game.rng() * 0.3) - dt;
    if (n.data.jing <= 0) {
      n.data.jing = 0.24 + game.rng() * 0.06;
      jingle(n, game, 0.55);
    }
  },
  moves: (n, game) => [
    {
      id: 'rattle', wind: 0.52, strike: 0.46, recover: 0.85, cool: [1.2, 2.2], near: 0, far: 2.6, answer: 2.1, running: true,
      want: () => 2,
      start: () => {
        jingle(n, game, 1.6);
        if (game.rng() < 0.5) game.say(n, HYPE.seen[Math.floor(game.rng() * HYPE.seen.length)], 1, 'loud');
      },
      act: (_, q, dt) => {
        if (game.fight.dist(n) > 0.9) game.fight.dashOn(n, 4.4 * (1 - q * 0.5), dt);
        if (q > 0.15 && game.fight.tryHit(n, 1.3, 7, 4.5)) {
          jingle(n, game, 2);
          game.fx.pop('찰찰찰', game.headPos(null), 'hit', 0.9);
        }
      },
    },
    {
      id: 'toss', wind: 0.62, strike: 0.2, recover: 0.7, cool: [1.8, 3], near: 3, far: 10, pose: 'throw',
      want: () => 1.2,
      start: () => {
        jingle(n, game, 1.4);
        game.say(n, HYPE.toss[Math.floor(game.rng() * 3)], 1, 'loud');
      },
      act: (_, __, ___, first) => {
        if (first) game.fight.fire(n, { prop: 'tambourine', dmg: 7, scale: 1.9, spin: [0, 15, 0], fly: () => jingle(n, game, 0.35) });
      },
    },
  ],
  onKo: (n, game) => {
    n.person.raise = 0;
    for (const m of jingles.get(n) ?? []) lose(n, game, m, { up: 4 + game.rng() * 2, away: 2.4, rest: 0.05, sound: () => jingle(n, game, 1.6) });
  },
};

// ---------------------------------------------------------------- 택시 새치기

const CAB = {
  seen: ['제가 먼저 잡았어요', '저 급해요', '아까부터 서 있었어요'],
  elbow: ['어딜', '제가 먼저요', '줄 서세요'],
};
/** Runs where the taxi is (zones/alley/Taxi.ts tells them); without one they only push. */
const cabber: VillainDef = {
  name: '택시 새치기',
  page: '줄은 저 뒤에 있는데 스무 걸음 앞에서 손을 든다. 문에 손이 닿기 전에 달려가서 차면 내 택시다',
  style: 'shove',
  lines: CAB.seen,
  arm: { hp: 3, ring: 1.6, speedK: 1.2 },
  look: { outfit: 'coat', top: '#e3c08a', bottom: '#33384a', hairStyle: 'short', hair: '#2c2320', scarf: '#c4373a', bag: '#5a3a26', shoes: '#2a221e', height: 1.04 },
  dress: (n) => {
    const m = makeProp('umbrella');
    m.scale.setScalar(1.25);
    const g = new THREE.Group();
    m.rotation.x = Math.PI / 2;
    g.add(m);
    const w = grip(n, 'R', g, 0.1);
    w.dir.set(0, 1, 0.15);
    held.set(n, w);
    n.person.own = (p, t, u, s) => {
      const f = n.f;
      if (!f || f.state === 'ko' || f.state === 'stagger' || u > 0.05 || s > 0.05) return;
      const k = 1 - clamp01(n.person.flinch);
      // the umbrella as high as it goes: seen from three streets away
      const w2 = Math.sin(t * 8) * 0.08;
      if (n.person.run < 0.5) hand(p, 'R', k, -0.24 + w2, 1.5, 0.1, [-1, -0.2, 0]);
      else hand(p, 'R', k, -0.3, 1.36 + Math.abs(w2), 0.22, [-1, -0.4, 0]);
    };
  },
  tick: (n, _game, dt) => {
    const g = held.get(n);
    if (g?.obj.parent) aimGrip(g, dt, Math.sin(_game.time * 8) * 0.3, 0.95, n.person.run > 0.5 ? 0.5 : 0.12);
  },
  moves: (n, game) => [
    {
      id: 'elbow', wind: 0.46, strike: 0.22, recover: 0.6, cool: [1, 1.8], near: 0, far: 1.6, pose: 'shove', answer: 2.1,
      start: () => game.say(n, CAB.elbow[Math.floor(game.rng() * 3)], 0.9, 'loud'),
      act: (_, q) => {
        if (q > 0.2 && game.fight.tryHit(n, 1.5, 8, 8)) game.fx.pop('밀치기', game.headPos(n), 'hit', 0.9);
      },
    },
  ],
  onKo: (n, game) => {
    const g = held.get(n);
    if (g) lose(n, game, g.obj, { up: 5, flat: [0, 0], sound: () => game.audio.clack() });
  },
};

export const ALLEY_CAST = cast({ round2, tout, singer, tambour, cabber });
