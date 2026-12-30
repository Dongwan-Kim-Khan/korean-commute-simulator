import * as THREE from 'three';
import type { OwnPose } from '../entities/Person';
import { defineProp, makeProp } from '../entities/Props';
import { softBox } from '../entities/Toy';
import { foot, hand, WARM } from './cast/kit';
import { even, late, quick, type Act, type Key } from './Cine';
import { DONE, STARS, type Star } from './names';
import type { Stage } from './stage';

/**
 * The last blow. Space, then a click, always; what the two of them do with it is another thing every time: a flying
 * kick, both feet from the straps, over the back of somebody who comes in like a bull. A press that is right on the
 * ring shows the hit once more from two other cameras.
 */
export type FinishId = 'jump' | 'strap' | 'vault' | 'axe' | 'wall' | 'throw' | 'bag' | 'flurry';
/** How somebody leaves: off down the room, into the floor, or up and away. */
export interface Landing {
  way: 'fly' | 'slam' | 'bag';
  neat: boolean;
  /** Where the player stands afterwards (metres along), and whether with the back to it. */
  at?: number;
  back?: boolean;
}
export interface EndOpts {
  /** What they say when there is nothing left. */
  last?: string;
  /** The ways that suit them, the best one first. */
  finish?: FinishId[];
  /** Just before the last blow really lands. */
  out?(s: Stage): void;
  /** The player stands there in gold: what is on them now that was not before. */
  gold?(s: Stage): void;
  /** Struck from here on; e.g. the zone lets go of its own rules. */
  over?(): void;
}
type Finish = (s: Stage, o: EndOpts) => Act<Landing | null>;

declare module '../entities/Props' {
  interface PropNames {
    strapRing: 1;
    briefcase: 1;
    floorCrack: 1;
  }
}
/** Hangs from its own origin, which is where the fingers go. */
defineProp('strapRing', (k, at) => {
  k.add(new THREE.TorusGeometry(0.075, 0.014, 8, 22), '#f7efe0', at(0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0));
  k.add(softBox(0.03, 0.06, 0.035, 0.4, 10), '#33363f', at(0, 0.1, 0));
  k.add(new THREE.BoxGeometry(0.008, 0.34, 0.03), '#4a4e5a', at(0, 0.28, 0));
});
defineProp('briefcase', (k, at) => {
  k.add(softBox(0.5, 0.36, 0.12, 0.22, 18), '#7a4a2c', at(0, -0.26, 0));
  k.add(softBox(0.505, 0.15, 0.14, 0.3, 14), '#5c3620', at(0, -0.16, 0));
  k.add(new THREE.TorusGeometry(0.06, 0.014, 8, 18, Math.PI), '#3f2414', at(0, -0.07, 0));
  for (const x of [-0.14, 0.14]) k.add(softBox(0.05, 0.05, 0.03, 0.4, 8), '#e0b050', at(x, -0.21, 0.07));
});
/** What a floor looks like under somebody who came down on it. */
defineProp('floorCrack', (k, at) => {
  for (let i = 0; i < 11; i += 1) {
    const a = i * 0.571 + (i % 3) * 0.12;
    const l = 0.42 + ((i * 7) % 5) * 0.11;
    k.add(new THREE.BoxGeometry(l, 0.004, 0.028 - (i % 2) * 0.01), '#23252e', at(Math.cos(a) * (l * 0.5 + 0.1), 0.006, -Math.sin(a) * (l * 0.5 + 0.1), 1, 1, 1, 0, a, 0));
    const b = a + 0.45;
    k.add(new THREE.BoxGeometry(l * 0.4, 0.004, 0.016), '#23252e', at(Math.cos(a) * (l + 0.06) + Math.cos(b) * l * 0.2, 0.006, -Math.sin(a) * (l + 0.06) - Math.sin(b) * l * 0.2, 1, 1, 1, 0, b, 0));
  }
  k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.005, 9), '#2c2f3a', at(0, 0.004, 0));
});
WARM.push(() => {
  const g = new THREE.Group();
  for (const p of ['strapRing', 'briefcase', 'floorCrack'] as const) g.add(makeProp(p));
  g.scale.setScalar(0.01);
  return g;
});

// ---------------------------------------------------------------- how they stand

/** Swaying, with nothing left. */
const DAZED: OwnPose = (p, t) => {
  p.to('chest', 1, 0.3, Math.sin(t * 3) * 0.1, Math.sin(t * 5) * 0.08);
  p.to('head', 1, 0.25, 0, Math.sin(t * 5 + 1) * 0.12);
  hand(p, 'L', 1, 0.3, 0.72, 0.1);
  hand(p, 'R', 1, -0.3, 0.72, 0.1);
};
/** At the player once more, hands first. */
const RUSH: OwnPose = (p, t) => {
  const w = Math.sin(t * 26);
  p.to('chest', 1, 0.4, 0, 0);
  hand(p, 'L', 1, 0.24, 1.2, 0.42);
  hand(p, 'R', 1, -0.24, 1.3, 0.36);
  foot(p, 'L', 1, 0.1, 0.12 + Math.max(0, w) * 0.16, w * 0.3);
  foot(p, 'R', 1, -0.1, 0.12 + Math.max(0, -w) * 0.16, -w * 0.3);
};
/** The same head down, like a bull. */
const BULL: OwnPose = (p, t) => {
  const w = Math.sin(t * 26);
  p.to('chest', 1, 1.18, 0, w * 0.05);
  p.to('head', 1, -0.5, 0, 0);
  hand(p, 'L', 1, 0.42, 0.72, -0.2, [1, 0.3, -1]);
  hand(p, 'R', 1, -0.42, 0.72, -0.2, [-1, 0.3, -1]);
  foot(p, 'L', 1, 0.1, 0.12 + Math.max(0, w) * 0.16, w * 0.3);
  foot(p, 'R', 1, -0.1, 0.12 + Math.max(0, -w) * 0.16, -w * 0.3);
};
/** A fist from far behind. */
const HAYMAKER: OwnPose = (p, t) => {
  const w = Math.sin(t * 24);
  p.to('chest', 1, 0.2, -0.75, 0);
  p.to('head', 1, 0, 0.6, 0);
  hand(p, 'R', 1, -0.42, 1.2, -0.28, [-1, 0.2, -0.6]);
  hand(p, 'L', 1, 0.24, 1.12, 0.34);
  foot(p, 'L', 1, 0.12, 0.1 + Math.max(0, w) * 0.14, w * 0.28);
  foot(p, 'R', 1, -0.12, 0.1 + Math.max(0, -w) * 0.14, -w * 0.28);
};
/** Sees it coming. */
const AGHAST: OwnPose = (p, t) => {
  p.to('chest', 1, -0.1, 0, 0);
  p.to('head', 1, -0.45, 0, 0);
  hand(p, 'L', 1, 0.4, 0.8, 0.2);
  hand(p, 'R', 1, -0.4, 0.8 + Math.sin(t * 9) * 0.01, 0.2);
};
/** Folded round a shoe. */
const HIT: OwnPose = (p) => {
  p.to('chest', 1, 0.5, 0, 0.1);
  p.to('head', 1, -0.5, 0.2, 0.15);
  hand(p, 'L', 1, 0.46, 1.1, 0.24, [1, 0, 0]);
  hand(p, 'R', 1, -0.46, 1.0, 0.24, [-1, 0, 0]);
  foot(p, 'L', 1, 0.2, 0.16, 0.26);
  foot(p, 'R', 1, -0.2, 0.2, 0.2);
};
/** On the back in the air, everything hanging. */
const FLOAT: OwnPose = (p, t) => {
  const w = Math.sin(t * 7);
  p.to('chest', 1, -0.35, 0, 0);
  p.to('head', 1, -0.5, 0, w * 0.1);
  hand(p, 'L', 1, 0.42, 1.2, -0.12, [1, 0.2, -0.4]);
  hand(p, 'R', 1, -0.42, 1.24, -0.1, [-1, 0.2, -0.4]);
  foot(p, 'L', 1, 0.16, 0.14, 0.14 + w * 0.03);
  foot(p, 'R', 1, -0.16, 0.18, 0.04 - w * 0.03);
};
const FLIGHT: OwnPose = (p) => {
  p.to('chest', 1, -0.3, 0.3, 0);
  p.to('head', 1, 0.2, -0.2, 0);
  foot(p, 'R', 1, -0.06, 0.56, 0.42);
  foot(p, 'L', 1, 0.12, 0.36, -0.12, [0.4, 0.2, 1]);
  hand(p, 'L', 1, 0.44, 1.1, 0.12);
  hand(p, 'R', 1, -0.44, 1.05, -0.16);
};

/** What one does with one's hands when it is over. */
const AFTER: OwnPose[] = [
  // nothing at all
  (p) => {
    foot(p, 'L', 1, 0.16, 0.07, 0.16);
    foot(p, 'R', 1, -0.16, 0.07, -0.16);
    hand(p, 'L', 1, 0.3, 0.66, 0.05);
    hand(p, 'R', 1, -0.3, 0.66, 0.05);
  },
  // the tie
  (p, t) => {
    foot(p, 'L', 1, 0.15, 0.07, 0.1);
    foot(p, 'R', 1, -0.15, 0.07, -0.1);
    hand(p, 'R', 1, 0.0, 1.02 + Math.sin(t * 7) * 0.02, 0.27);
    hand(p, 'L', 1, 0.28, 0.66, 0.06);
    p.to('head', 1, -0.12, 0.1, 0.06);
  },
  // is it that late
  (p) => {
    foot(p, 'L', 1, 0.15, 0.07, 0.1);
    foot(p, 'R', 1, -0.15, 0.07, -0.1);
    hand(p, 'L', 1, 0.02, 1.0, 0.36, [1, -0.5, 0]);
    hand(p, 'R', 1, -0.26, 0.68, 0.06);
    p.to('head', 1, 0.34, 0.1, 0);
  },
  // dust off the hands
  (p, t) => {
    const w = Math.sin(t * 16) * 0.05;
    foot(p, 'L', 1, 0.15, 0.07, 0.1);
    foot(p, 'R', 1, -0.15, 0.07, -0.1);
    hand(p, 'L', 1, 0.03, 0.96 + w, 0.36);
    hand(p, 'R', 1, -0.03, 0.96 - w, 0.36);
  },
];

// ---------------------------------------------------------------- what they have in common

/** They have had enough. One look at each other. */
function* enough(s: Stage, o: EndOpts): Act {
  const { game, n, cine } = s;
  s.face(2.6, 0.2);
  s.him(DAZED);
  s.you(null);
  n.person.sweatAmount = 1;
  cine.rate = 0.5;
  if (o.last) game.say(n, o.last, 1.5, 'loud');
  const h = n.person.look.height ?? 1;
  const k = Math.floor(game.rng() * 3);
  if (k === 0) yield* cine.shot(1.0, { p: s.near(1.55, 0.6, 1.0 * h)(), l: s.near(0, 0, 1.22 * h)(), fov: 46, roll: 0.07 }, { p: s.near(1.35, 0.45, 1.08 * h)(), l: s.near(0, 0, 1.27 * h)(), fov: 41, roll: 0.02 });
  else if (k === 1) {
    // the two of them and the floor between, as if the sun stood low
    yield* cine.shot(1.05, { p: s.at(0.1, 1.42, 0.42), l: s.at(0.1, 0, 0.95), fov: 84, roll: 0.05 }, { p: s.at(0.1, 1.36, 0.34), l: s.at(0.1, 0, 1.0), fov: 78, roll: 0 });
  } else {
    // past the player's shoulder; a neck is cracked
    s.you((p, t) => {
      p.to('head', 1, 0, 0, Math.sin(t * 4.5) * 0.34);
      hand(p, 'L', 1, 0.05, 0.92, 0.3);
      hand(p, 'R', 1, -0.05, 0.92, 0.3);
    });
    yield* cine.shot(1.05, { p: s.at(-2.45, 0.98, 1.5), l: s.at(1.0, -0.1, 1.08 * h), fov: 42, roll: -0.04 }, { p: s.at(-2.4, 0.96, 1.46), l: s.at(1.0, -0.1, 1.12 * h), fov: 38, roll: 0 });
  }
  s.hero.browAngry = 1;
}

/** Too late, or far too early: the last thing the player sees of it is a hand. */
export function* missed(s: Stage): Act<null> {
  const { game, n, cine } = s;
  s.upright();
  cine.lines = false;
  cine.rate = 0.35;
  s.you((p, t) => {
    p.to('chest', 1, -0.6, 0, 0);
    p.to('head', 1, -0.4, Math.sin(t * 9) * 0.1, 0);
    hand(p, 'L', 1, 0.5, 1.2, 0.1, [1, 0, 0]);
    hand(p, 'R', 1, -0.5, 1.15, 0.1, [-1, 0, 0]);
    foot(p, 'R', 1, -0.1, 0.3, 0.3);
  });
  s.him((p) => {
    p.to('chest', 1, 0.45, 0.4, 0);
    hand(p, 'R', 1, -0.05, 1.12, 0.46);
    hand(p, 'L', 1, 0.36, 0.9, -0.12);
  });
  s.them(0.35);
  s.bang(s.at(-0.2, 0, 1.2), 1.1, 0.1);
  game.audio.hurt(1);
  n.person.mouthOpen = 0;
  yield* cine.shot(0.6, { p: s.at(0.2, 1.36, 1.0), l: s.at(-0.3, 0, 1.1), fov: 56, roll: -0.06 }, { p: s.at(-0.1, 1.36, 0.9), l: s.at(-1.1, 0, 1.0), fov: 50 }, (q) => s.me(-0.3 - quick(q) * 1.1, Math.sin(q * Math.PI) * 0.12));
  return null;
}

/** How high somebody can get off the floor here. */
const room = (s: Stage, most = 0.75): number => Math.min(most, (s.room.ceil ?? s.y + 9) - s.y - 1.86);

// ---------------------------------------------------------------- the ways

/** 뛰고, 찬다. */
const jump: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const high = room(s);
  yield* enough(s, o);
  s.him(RUSH);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.5;
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.35, a - dt * 0.95);
      s.them(a);
      s.me(-1.1);
      cine.frame({ p: s.at(a + 0.95, 0.62, 1.5), l: s.at(-1.1, 0, 1.15), fov: 46, roll: -0.05 });
    },
  });
  if (!up) return yield* missed(s);
  cine.lines = false;
  game.audio.jump();
  s.you(FLIGHT);
  s.them(0.45);
  s.him(AGHAST);
  n.person.mouthOpen = 0.8;
  cine.rate = 0.4;
  const side: Key = { p: s.at(-0.5, 1.42, 0.75), l: s.at(-0.45, 0, 1.1 + high * 0.6), fov: 82, roll: 0.07 };
  const closer: Key = { p: s.at(-0.4, 1.38, 0.72), l: s.at(-0.3, 0, 1.14 + high * 0.6), fov: 75, roll: 0.03 };
  yield* cine.shot(0.34, side, closer, (q) => s.me(-1.15 + q * 0.45, high * quick(q)), quick);
  // there he hangs, and time with him
  cine.rate = 0.04;
  cine.lines = true;
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      s.me(-0.7 + q * 0.16, high);
      cine.frame(closer, { ...closer, fov: 70 }, q);
    },
  });
  if (!hit) return yield* missed(s);
  cine.rate = 0.6;
  yield* cine.shot(0.1, { ...closer, fov: 70 }, { ...closer, fov: 64 }, (q) => s.me(-0.54 + q * 0.3, high * (1 - q * 0.25)), late);
  return { way: 'fly', neat: up + hit === 4 };
};

/** The nearest bar with straps: how far to the camera's side, how high. */
function rail(s: Stage): { side: number; y: number } | null {
  let best: { side: number; y: number } | null = null;
  for (const r of s.room.rails ?? []) {
    // only one that runs the way they stand
    const l = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    if (l < 2 || Math.abs(((r.x1 - r.x0) * s.d.x + (r.z1 - r.z0) * s.d.y) / l) < 0.9) continue;
    const from = (r.x0 - s.c.x) * s.d.x + (r.z0 - s.c.y) * s.d.y;
    const to = (r.x1 - s.c.x) * s.d.x + (r.z1 - s.c.y) * s.d.y;
    if (Math.min(from, to) > -1.2 || Math.max(from, to) < 0) continue;
    const side = (r.x0 - s.c.x) * s.e.x + (r.z0 - s.c.y) * s.e.y;
    if (!best || side < best.side) best = { side, y: r.y };
  }
  return best && Math.abs(best.side) < 1.1 ? best : null;
}
/** 손잡이 두 개, 두 발. */
const strap: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const r = rail(s)!;
  yield* enough(s, o);
  s.him(RUSH);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.9;
  const hold = s.at(-0.95, r.side, r.y - s.y);
  const rings = [-0.13, 0.13].map((x) => {
    const m = s.put(makeProp('strapRing'));
    m.position.set(hold.x + s.e.x * x, hold.y, hold.z + s.e.y * x);
    m.rotation.y = s.yawToThem;
    return m;
  });
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.7, a - dt * 0.95);
      s.them(a, r.side);
      s.me(-0.98, 0, r.side);
      // over his shoulder: what hangs up there on the left, who is coming on the right
      cine.frame({ p: s.at(-2.75, r.side + 1.2, 0.98), l: s.at(0.4, r.side - 0.2, 1.24), fov: 58, roll: 0.05 });
    },
  });
  if (!up) return yield* missed(s);
  cine.lines = false;
  game.audio.jump();
  game.audio.strap(true);
  let legs = 0;
  s.you((p) => {
    p.to('chest', 1, -0.12 + legs * 0.34, 0, 0);
    p.to('head', 1, 0.2, 0, 0);
    hand(p, 'L', 1, 0.13, 1.44, 0.03, [1, 0, -0.4]);
    hand(p, 'R', 1, -0.13, 1.44, 0.03, [-1, 0, -0.4]);
    foot(p, 'L', 1, 0.09, 0.2 + legs * 0.16, -0.18 + legs * 0.54);
    foot(p, 'R', 1, -0.09, 0.2 + legs * 0.16, -0.14 + legs * 0.5);
  });
  const hang = (th: number): void => {
    s.pin('me', [0, 1.44, 0.03], hold, [th, 0, 0]);
    for (const m of rings) m.rotation.x = th * 0.18;
    s.now();
  };
  s.them(0.62, r.side);
  s.him(AGHAST);
  n.person.mouthOpen = 0.8;
  cine.rate = 0.4;
  const side: Key = { p: s.at(-0.75, 1.42, 0.62), l: s.at(-0.5, r.side, 1.2), fov: 84, roll: 0.06 };
  const near: Key = { p: s.at(-0.2, 1.4, 0.7), l: s.at(-0.05, r.side, 1.2), fov: 72, roll: -0.02 };
  // back
  yield* cine.shot(0.45, side, { ...side, roll: 0.02 }, (q) => hang(0.1 + quick(q) * 0.92), quick);
  // and forth
  cine.rate = 0.05;
  cine.lines = true;
  game.audio.throwWhoosh(1);
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      legs = q * q;
      hang(1.02 - 1.94 * q * q * (3 - 2 * q));
      cine.frame(side, near, q);
    },
  });
  if (!hit) return yield* missed(s);
  hang(-0.98);
  return { way: 'fly', neat: up + hit === 4, at: -0.8 };
};

/** 뜀틀, 그리고 돌아보기 전에. */
const vault: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const h = n.person.look.height ?? 1;
  yield* enough(s, o);
  s.him(BULL);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.9;
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.5, a - dt * 1.2);
      s.them(a);
      s.me(-1.0);
      cine.frame({ p: s.at(-1.75, 0.95, 0.5), l: s.at(0.35, 0, 0.95), fov: 62, roll: 0.06 });
    },
  });
  if (!up) return yield* missed(s);
  // ---- both hands on his back, and over
  cine.lines = false;
  game.audio.jump();
  s.you((p) => {
    p.to('chest', 1, 0.42, 0, 0);
    p.to('head', 1, -0.3, 0, 0);
    hand(p, 'L', 1, 0.11, 0.6, 0.24);
    hand(p, 'R', 1, -0.11, 0.6, 0.24);
    foot(p, 'L', 1, 0.42, 0.52, 0.12, [0.6, 0.4, 1]);
    foot(p, 'R', 1, -0.42, 0.52, 0.12, [-0.6, 0.4, 1]);
  });
  cine.rate = 0.3;
  const high = Math.min(room(s, 0.6), 0.32 + (h - 1) * 0.6);
  game.audio.throwWhoosh(0.7);
  yield* cine.shot(0.72, { p: s.at(-0.35, 1.42, 1.0), l: s.at(-0.35, 0, 1.0), fov: 82, roll: 0.05 }, { p: s.at(0.45, 1.42, 1.0), l: s.at(0.55, 0, 1.0), fov: 76, roll: -0.03 }, (q) => {
    s.me(-1.0 + q * 2.35, high * Math.sin(Math.min(1, q * 1.06) * Math.PI) + (q > 0.95 ? 0 : 0.03));
    s.them(0.5 - q * 0.45);
  }, even);
  game.audio.land(0.9);
  game.fx.landDust(s.at(1.35, 0, 0.05), 9, 2);
  // ---- where did he go
  s.turnRound();
  s.them(-0.05, 0, true);
  let gone = 0;
  let look = 0;
  s.him((p) => {
    p.to('chest', 1, 0.05, look * 0.3, 0);
    p.to('head', 1, -0.02, look * 0.8, 0);
    hand(p, 'R', 1, -0.08, 1.36, 0.3, [-1, 0, 0]);
    hand(p, 'L', 1, 0.3, 0.7, 0.06);
  });
  s.you((p) => {
    p.to('chest', 1, 0.05, 0, 0);
    p.to('head', 1, 0, 0.9 * s.left, 0);
    foot(p, 'L', 1, 0.13, 0.07, 0.08);
    foot(p, 'R', 1, -0.13, 0.07, -0.05);
  });
  n.person.sweatAmount = 0;
  cine.rate = 1;
  game.say(n, '어디 갔어', 1.1, 'loud');
  yield* cine.shot(1.05, { p: s.at(1.5, 0.42, 1.28), l: s.at(-0.3, -0.05, 1.22), fov: 46, roll: 0.03 }, { p: s.at(1.4, 0.36, 1.3), l: s.at(-0.3, -0.05, 1.24), fov: 42 }, (q) => {
    gone = q;
    look = Math.sin(gone * 9);
    s.me(-1.3 + q * 0.52, 0, 0, Math.PI);
    s.now();
  });
  // ---- there he is
  cine.rate = 0.06;
  cine.lines = true;
  let leg = 0;
  s.you((p) => {
    p.to('chest', 1, 0.5 + leg * 0.35, 0.25 * s.left, 0);
    p.to('head', 1, -0.35, 0.95 * s.left, 0);
    hand(p, 'L', 1, 0.34, 0.95, 0.3);
    hand(p, 'R', 1, -0.34, 0.95, 0.3);
    foot(p, 'L', 1, 0.08, 0.07, 0.02);
    foot(p, 'R', 1, -0.08, 0.52 + leg * 0.16, 0.2 - leg * 0.6, [0, 0.4, 1]);
  });
  const side: Key = { p: s.at(-0.5, 1.42, 0.72), l: s.at(-0.38, 0, 0.98), fov: 76, roll: -0.05 };
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      s.me(-0.76, 0, 0, Math.PI);
      s.them(-0.02 + q * 0.02, 0, true);
      n.yaw = s.yawToThem - Math.PI * 0.82 * q * q * s.left;
      look = 0;
      n.person.mouthOpen = q;
      cine.frame(side, { ...side, fov: 66 }, q);
      s.now();
    },
  });
  if (!hit) return yield* missed(s);
  leg = 1;
  s.now();
  return { way: 'fly', neat: up + hit === 4, at: -0.76, back: true };
};

/** 무릎으로 띄우고, 내려찍는다. */
const axe: Finish = function* (s, o) {
  const { game, cine } = s;
  const high = room(s, 0.8);
  yield* enough(s, o);
  s.him(HAYMAKER);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.6;
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.12, a - dt * 1.3);
      s.them(a);
      s.me(-0.6);
      cine.frame({ p: s.at(-1.85, -1.0, 1.55), l: s.at(a * 0.6, 0.12, 1.08), fov: 54, roll: -0.08 });
    },
  });
  if (!up) return yield* missed(s);
  // ---- the knee
  cine.lines = false;
  s.them(-0.12);
  s.you((p) => {
    p.to('chest', 1, -0.2, 0.2, 0);
    foot(p, 'R', 1, -0.05, 0.38, 0.12, [0, 0.6, 1]);
    foot(p, 'L', 1, 0.1, 0.1, -0.12);
    hand(p, 'L', 1, 0.2, 1.1, 0.4);
    hand(p, 'R', 1, -0.22, 1.1, 0.38);
  });
  s.him(HIT);
  s.me(-0.56, 0.12);
  s.bang(s.at(-0.2, 0, 0.95), 1, 0.1);
  cine.rate = 0.25;
  yield* cine.shot(0.2, { p: s.at(-0.3, 1.38, 0.5), l: s.at(-0.2, 0, 1.0), fov: 66, roll: 0.1 }, { p: s.at(-0.3, 1.34, 0.45), l: s.at(-0.2, 0, 1.05), fov: 60, roll: 0.06 });
  // ---- off the floor he goes
  s.him(FLOAT);
  const top = Math.min(1.5, (s.room.ceil ?? 9) - s.y - 0.62);
  const lift = (q: number): void => s.pin('him', [0, 0.74, 0], s.at(-0.05 + q * 0.42, 0, 0.8 + (top - 0.8) * quick(q)), [-1.5 * Math.min(1, q * 1.3), 0, 0]);
  const low: Key = { p: s.at(-1.0, 1.25, 0.14), l: s.at(0.05, 0, 1.25), fov: 82, roll: 0.05 };
  const low2: Key = { p: s.at(-0.8, 1.2, 0.12), l: s.at(0.1, 0, 1.3), fov: 74, roll: 0.01 };
  game.audio.throwWhoosh(0.8);
  yield* cine.shot(0.5, low, low2, lift, quick);
  // ---- and somebody above him
  let leg = 0;
  s.you((p) => {
    p.to('chest', 1, -0.16 + leg * 0.75, 0, 0);
    p.to('head', 1, 0.3, 0, 0);
    foot(p, 'R', 1, -0.05, leg > 0.5 ? 0.3 : 0.92, leg > 0.5 ? 0.38 : 0.1, [0, 0, 1]);
    foot(p, 'L', 1, 0.1, 0.24, -0.16, [0.3, 0, 1]);
    hand(p, 'L', 1, 0.44, 1.18, 0.02);
    hand(p, 'R', 1, -0.44, 1.18, 0.02);
  });
  game.audio.jump();
  cine.rate = 0.05;
  cine.lines = true;
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      s.me(-0.62 + q * 0.12, high * quick(Math.min(1, q * 1.8)), -0.2);
      s.pin('him', [0, 0.74, 0], s.at(0.37, 0, top - q * 0.06), [-1.5 - q * 0.12, 0, 0]);
      cine.frame(low2, { ...low2, fov: 66 }, q);
      s.now();
    },
  });
  if (!hit) return yield* missed(s);
  leg = 1;
  cine.rate = 0.5;
  yield* cine.shot(0.09, { ...low2, fov: 66 }, { ...low2, l: s.at(0.2, 0, 0.7), fov: 70 }, (q) => {
    s.me(-0.5 + q * 0.12, high * (1 - q), -0.1);
    s.pin('him', [0, 0.74, 0], s.at(0.37, 0, top + (0.24 - top) * q), [-1.57, 0, 0]);
    s.now();
  }, late);
  return { way: 'slam', neat: up + hit === 4, at: -0.38 };
};

/** Somewhere to put a foot: how far along, and which side (− = away from the camera) nobody sits. */
function wall(s: Stage): number | null {
  const far = s.at(-0.5, -9, 0);
  const d = Math.hypot(far.x - (s.c.x + s.d.x * -0.5), far.z - (s.c.y + s.d.y * -0.5));
  if (d > 2.1 || d < 1.0) return null;
  for (const a of [-0.55, -0.9, -0.2, -1.2]) {
    const p = s.at(a, -d, 0);
    if (s.game.npcs.some((n) => n !== s.n && n.room === s.room && n.person.root.visible && Math.hypot(n.pos.x - p.x, n.pos.y - p.z) < 0.85)) continue;
    return a;
  }
  return null;
}
/** 벽을 한 번 밟고, 돌아서. */
const wallKick: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const a0 = wall(s)!;
  const far = s.at(a0, -9, 0);
  const d = Math.hypot(far.x - (s.c.x + s.d.x * a0), far.z - (s.c.y + s.d.y * a0));
  yield* enough(s, o);
  s.him(RUSH);
  cine.rate = 0.4;
  cine.lines = true;
  let a = 1.8;
  s.you((p, t) => {
    const w = Math.sin(t * 24);
    p.to('chest', 1, 0.34, 0, 0);
    foot(p, 'L', 1, 0.1, 0.1 + Math.max(0, w) * 0.2, w * 0.3);
    foot(p, 'R', 1, -0.1, 0.1 + Math.max(0, -w) * 0.2, -w * 0.3);
    hand(p, 'L', 1, 0.26, 0.9, 0.2 - w * 0.2);
    hand(p, 'R', 1, -0.26, 0.9, 0.2 + w * 0.2);
  });
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (q, dt) => {
      a = Math.max(0.55, a - dt * 0.8);
      s.them(a);
      s.me(-1.7 + (a0 + 0.95) * q, 0, -0.62 * q);
      cine.frame({ p: s.at(0.55, 1.25, 1.35), l: s.at(-0.9, -0.3, 1.0), fov: 62, roll: 0.05 });
    },
  });
  if (!up) return yield* missed(s);
  // ---- one step up the side of the car
  cine.lines = false;
  game.audio.wallThud(0.7);
  let kick = 0;
  s.you((p) => {
    p.to('chest', 1, 0.2 - kick * 0.35, 0, 0);
    hand(p, 'L', 1, 0.42, 1.1, 0.1);
    hand(p, 'R', 1, -0.42, 1.05, 0.16);
    foot(p, 'L', 1, 0.1, 0.16 + kick * 0.14, 0.12 - kick * 0.2);
    foot(p, 'R', 1, -0.1 - kick * 0.24, 0.26 + kick * 0.42, 0.12 + kick * 0.26);
  });
  const lean = -s.left * 0.95;
  const on = s.at(a0, -(d - 0.04), Math.min(0.95, (s.room.ceil ?? 9) - s.y - 1.42));
  cine.rate = 0.3;
  yield* cine.shot(0.3, { p: s.at(a0 + 0.9, 1.1, 0.5), l: s.at(a0, -0.75, 1.3), fov: 70, roll: -0.08 }, { p: s.at(a0 + 0.8, 1.15, 0.5), l: s.at(a0, -0.6, 1.35), fov: 64, roll: -0.03 }, (q) => {
    s.pin('me', [0, 0.16, 0.1], on, [0, 0, lean * (0.8 + q * 0.2)]);
    s.now();
  });
  // ---- round he comes
  s.them(0.4);
  s.him(AGHAST);
  n.person.mouthOpen = 0.8;
  game.audio.throwWhoosh(1);
  cine.rate = 0.05;
  cine.lines = true;
  const from = s.at(a0 + 0.1, -0.85, 0);
  const to = s.at(-0.28, -0.16, 0);
  const high = room(s, 0.42);
  const fly = (q: number): void => {
    const e = q * q * (3 - 2 * q);
    const x = from.x + (to.x - from.x) * e;
    const z = from.z + (to.z - from.z) * e;
    s.hero.turn.set(0, -s.left * (1 - e) * Math.PI * 2.6, lean * (1 - e) * 0.7);
    cine.put(x, z, s.yawToThem, high);
    s.now();
  };
  const side: Key = { p: s.at(-0.55, 1.42, 1.02), l: s.at(-0.25, -0.2, 1.32), fov: 80, roll: 0.06 };
  const hit = yield* cine.tap({
    key: 'hit', time: 1.05, each: (q) => {
      kick = Math.max(0, q * 2 - 1);
      fly(q);
      cine.frame(side, { ...side, p: s.at(-0.35, 1.36, 1.0), fov: 68, roll: 0 }, q);
    },
  });
  if (!hit) return yield* missed(s);
  kick = 1;
  fly(1);
  return { way: 'fly', neat: up + hit === 4, at: -0.45 };
};

/** 업어치기. */
const shoulder: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const h = n.person.look.height ?? 1;
  yield* enough(s, o);
  s.him(HAYMAKER);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.7;
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.3, a - dt * 1.25);
      s.them(a);
      s.me(-0.62);
      cine.frame({ p: s.at(-0.35, 1.38, 1.15), l: s.at(0.0, 0, 1.12), fov: 70, roll: -0.06 });
    },
  });
  if (!up) return yield* missed(s);
  // ---- inside his arm, and round
  cine.lines = false;
  game.audio.grab();
  let pull = 0;
  s.you((p) => {
    p.to('chest', 1, 0.3 + pull * 0.75, 0.15, 0);
    p.to('head', 1, -0.2 + pull * 0.3, 0, 0);
    hand(p, 'L', 1, -0.1, 1.16 - pull * 0.5, 0.26 + pull * 0.12);
    hand(p, 'R', 1, -0.24, 1.18 - pull * 0.5, 0.18 + pull * 0.16);
    foot(p, 'L', 1, 0.17, 0.07, 0.1);
    foot(p, 'R', 1, -0.17, 0.07, -0.04);
  });
  s.him((p) => {
    p.to('chest', 1, 0.2, 0, 0);
    p.to('head', 1, -0.3, 0, 0);
    // the arm that is not his any more
    hand(p, 'R', 1, -0.16, 1.16, 0.44);
    hand(p, 'L', 1, 0.44, 1.1, 0.1, [1, 0, 0]);
    foot(p, 'L', 1, 0.16, 0.12, -0.1 - pull * 0.2);
    foot(p, 'R', 1, -0.16, 0.12, -0.16 - pull * 0.2);
  });
  n.person.mouthOpen = 0.9;
  // his middle on its way over: from behind the player to the floor in front
  const path = (q: number): void => {
    pull = Math.min(1, q * 1.5);
    const w = q * Math.PI;
    s.me(-0.46, 0, 0, Math.PI);
    s.pin('him', [0, 0.74, 0], s.at(-0.62 + Math.cos(w) * 0.72, 0, 0.26 + (0.5 * h) * (1 - q) + Math.sin(w) * 0.86), [0.16 + q * 4.5, 0, 0]);
    s.now();
  };
  cine.rate = 0.4;
  const side: Key = { p: s.at(-0.4, 1.42, 0.85), l: s.at(-0.35, 0, 1.0), fov: 76, roll: 0.04 };
  yield* cine.shot(0.32, { ...side, fov: 70, roll: -0.03 }, side, (q) => path(q * 0.1), quick);
  cine.rate = 0.05;
  cine.lines = true;
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      path(0.1 + q * 0.36);
      cine.frame(side, { p: s.at(-0.6, 1.42, 0.75), l: s.at(-0.6, 0, 1.05), fov: 74, roll: 0.08 }, q);
    },
  });
  if (!hit) return yield* missed(s);
  cine.rate = 0.6;
  game.audio.throwWhoosh(1.2);
  yield* cine.shot(0.2, { p: s.at(-0.6, 1.42, 0.75), l: s.at(-0.6, 0, 1.05), fov: 74, roll: 0.08 }, { p: s.at(-0.8, 1.42, 0.55), l: s.at(-1.0, 0, 0.6), fov: 78, roll: -0.02 }, (q) => path(0.46 + q * 0.54), even);
  // he lies where the player came from
  s.turnRound();
  s.them(1.32);
  return { way: 'slam', neat: up + hit === 4, at: 0.46 };
};

/** 세 바퀴 돌린 서류 가방. */
const bag: Finish = function* (s, o) {
  const { game, n, cine } = s;
  yield* enough(s, o);
  s.him(RUSH);
  cine.rate = 0.35;
  cine.lines = true;
  const m = s.put(makeProp('briefcase'));
  s.hero.handR.add(m);
  m.position.set(0, -0.03, 0.02);
  m.rotation.set(0, 0, 0);
  let out = 0;
  s.you((p) => {
    // hangs down, then straight out by its own weight
    hand(p, 'R', 1, -0.3 - out * 0.32, 0.66 + out * 0.34, 0.06 + out * 0.06);
    hand(p, 'L', 1, 0.3 + out * 0.14, 0.8 + out * 0.3, 0.12);
    p.to('chest', 1, 0.02, -out * 0.2, out * 0.16);
    foot(p, 'L', 1, 0.15, 0.07, 0.1);
    foot(p, 'R', 1, -0.15, 0.07 + out * 0.1, -0.1);
    m.scale.setScalar(1 + out * 0.12);
  });
  let a = 1.8;
  const up = yield* cine.tap({
    key: 'jump', time: 1.1, each: (_q, dt) => {
      a = Math.max(0.85, a - dt * 0.8);
      s.them(a);
      s.me(-0.5);
      cine.frame({ p: s.at(-1.6, -1.05, 0.62), l: s.at(0.27, 0.12, 1.05), fov: 60, roll: 0.07 });
    },
  });
  if (!up) return yield* missed(s);
  // ---- one, two
  cine.lines = false;
  s.them(0.9);
  s.him((p, t) => {
    // not like that, please
    const w = Math.sin(t * 20) * 0.03;
    p.to('chest', 1, -0.24, 0, 0);
    p.to('head', 1, -0.2, 0, w * 3);
    hand(p, 'L', 1, 0.22, 1.24 + w, 0.4);
    hand(p, 'R', 1, -0.22, 1.24 - w, 0.4);
  });
  n.person.mouthOpen = 0.7;
  game.say(n, '잠깐만', 1, 'loud');
  cine.rate = 0.6;
  let turns = 0;
  const spin = (r: number): void => {
    s.hero.turn.set(0, -s.left * r * Math.PI * 2, 0);
    s.me(-0.42);
    s.now();
    if (Math.floor(r + 0.2) <= turns) return;
    turns = Math.floor(r + 0.2);
    game.audio.throwWhoosh(0.6 + turns * 0.25);
    game.feel.addTrauma(0.12 + turns * 0.06);
  };
  // from up under the lamps, going round the other way
  const above = (q: number, r: number): Key => {
    const w = -0.9 + q * 1.5;
    return { p: s.at(-0.4 + Math.sin(w) * 1.15, Math.cos(w) * 1.15, 2.05), l: s.at(-0.15, 0, 0.9), fov: 72, roll: r };
  };
  let q0 = 0;
  yield* cine.shot(0.95, above(0, 0.1), above(1, -0.05), (q) => {
    out = Math.min(1, q * 3);
    q0 = q;
    spin(q * q * 2.1);
    cine.frame(above(q0, 0));
  }, even);
  // ---- and three
  cine.rate = 0.05;
  cine.lines = true;
  const side: Key = { p: s.at(-1.3, 1.05, 0.95), l: s.at(0.25, 0, 1.15), fov: 64, roll: 0.05 };
  const hit = yield* cine.tap({
    key: 'hit', time: 1.0, each: (q) => {
      // the bag comes round from behind just when the two rings meet
      spin(2.1 + (0.72 * q * q * (3 - 2 * q)));
      s.them(0.62 + (1 - q) * 0.2);
      cine.frame(side, { ...side, p: s.at(-1.1, 1.0, 1.0), fov: 56, roll: 0.01 }, q);
    },
  });
  if (!hit) {
    s.hero.handR.remove(m);
    return yield* missed(s);
  }
  spin(2.86);
  return { way: 'bag', neat: up + hit === 4, at: -0.42 };
};

/** 공중에서 세 번. */
const flurry: Finish = function* (s, o) {
  const { game, n, cine } = s;
  const high = room(s);
  yield* enough(s, o);
  s.him(RUSH);
  cine.rate = 0.35;
  cine.lines = true;
  let a = 1.5;
  const up = yield* cine.tap({
    key: 'jump', time: 1.05, each: (_q, dt) => {
      a = Math.max(0.35, a - dt * 1.0);
      s.them(a);
      s.me(-1.05);
      cine.frame({ p: s.at(-0.2, 1.4, 0.36), l: s.at(-0.2, 0, 1.1), fov: 82, roll: 0.06 });
    },
  });
  if (!up) return yield* missed(s);
  cine.lines = false;
  game.audio.jump();
  let leg: 'L' | 'R' = 'R';
  let q1 = 0;
  s.you((p) => {
    const other = leg === 'R' ? 'L' : 'R';
    const x = leg === 'R' ? -1 : 1;
    p.to('chest', 1, -0.34, x * 0.3, 0);
    p.to('head', 1, 0.24, -x * 0.2, 0);
    foot(p, leg, 1, x * 0.05, 0.42 + q1 * 0.16, 0.12 + q1 * 0.3, [0, 0.4, 1]);
    foot(p, other, 1, -x * 0.1, 0.34, -0.06, [0, 0.3, 1]);
    hand(p, 'L', 1, 0.42, 1.12, 0.1);
    hand(p, 'R', 1, -0.42, 1.08, 0.02);
  });
  s.them(0.42);
  s.him(AGHAST);
  n.person.mouthOpen = 0.8;
  cine.rate = 0.4;
  const side: Key = { p: s.at(-0.45, 1.42, 0.8), l: s.at(-0.35, 0, 1.14 + high * 0.6), fov: 78, roll: 0.05 };
  yield* cine.shot(0.26, side, { ...side, fov: 72 }, (q) => {
    s.me(-1.05 + q * 0.42, high * quick(q));
    s.now();
  }, quick);
  let sum = up as number;
  const cams: Key[] = [
    { p: s.at(-0.4, 1.4, 0.78), l: s.at(-0.25, 0, 1.14 + high * 0.6), fov: 73, roll: 0.03 },
    { p: s.at(0.75, 0.95, 0.7), l: s.at(-0.1, 0, 1.15 + high * 0.5), fov: 64, roll: -0.08 },
    { p: s.at(-1.0, -0.8, 0.75), l: s.at(0.2, 0, 1.2), fov: 62, roll: 0.08 },
  ];
  let back = 0;
  for (let i = 0; i < 3; i += 1) {
    cine.rate = 0.05;
    cine.lines = true;
    const base = i;
    const k = yield* cine.tap({
      key: 'hit', time: i === 0 ? 0.85 : 0.62, each: (q) => {
        q1 = Math.max(0, q * 1.6 - 1);
        s.me(-0.62 + back, high - base * 0.05);
        s.them(0.3 + back);
        cine.frame(cams[base], { ...cams[base], fov: cams[base].fov! - 5 }, q);
        s.now();
      },
    });
    if (!k) return yield* missed(s);
    sum += k;
    q1 = 1;
    s.now();
    if (i === 2) break;
    s.him(HIT);
    n.person.flinch = 1;
    n.person.flash = 1;
    s.bang(s.at(0.1 + back, 0, 1.05), 0.85 + i * 0.15, 0.06);
    game.audio.combo(4 + i * 2);
    cine.rate = 0.3;
    cine.lines = false;
    yield* cine.shot(0.12, { ...cams[i], fov: cams[i].fov! - 5 }, { ...cams[i], fov: cams[i].fov! - 9 }, (q) => {
      s.them(0.3 + back + q * 0.12);
      s.me(-0.62 + back + q * 0.1, high - i * 0.05);
    });
    back += 0.1;
    leg = leg === 'R' ? 'L' : 'R';
    q1 = 0;
  }
  return { way: 'fly', neat: sum === 8, at: -0.3 };
};

const WAYS: Record<FinishId, { go: Finish; can(s: Stage): boolean }> = {
  jump: { go: jump, can: () => true },
  strap: { go: strap, can: (s) => rail(s) !== null },
  vault: { go: vault, can: (s) => (s.n.person.look.height ?? 1) < 1.3 },
  axe: { go: axe, can: () => true },
  wall: { go: wallKick, can: (s) => wall(s) !== null },
  throw: { go: shoulder, can: () => true },
  bag: { go: bag, can: () => true },
  flurry: { go: flurry, can: () => true },
};
const ALL = Object.keys(WAYS) as FinishId[];
/** The last ones shown, the latest first; and who has already had the one that suits them. */
let before: FinishId[] = [];
const had = new Set<string>();
let only: FinishId | null = null;
/** For tests. */
export const forceFinish = (id: FinishId | null): void => {
  only = id;
};
/** The one that suits them the first time, after that one that has not been seen for a while. */
export function* finish(s: Stage, star: Star, o: EndOpts): Act<Landing | null> {
  const can = ALL.filter((id) => WAYS[id].can(s));
  const own = (o.finish ?? []).find((id) => can.includes(id) && id !== before[0]);
  let id: FinishId;
  if (only && can.includes(only)) id = only;
  else if (own && !had.has(star)) id = own;
  else {
    const old = [...can].sort((a, b) => (before.indexOf(b) + 99) % 99 - ((before.indexOf(a) + 99) % 99));
    // never seen = 98, just seen = 0
    id = old[Math.floor(s.game.rng() * Math.min(3, old.length))];
  }
  had.add(star);
  before = [id, ...before.filter((x) => x !== id)];
  return yield* WAYS[id].go(s, o);
}

// ---------------------------------------------------------------- and off

/** It lands. Off he goes, a camera after him, and what there is to say about it is written in gold. */
export function* off(s: Stage, star: Star, o: EndOpts, land: Landing): Act {
  const { game, n, cine } = s;
  const f = n.f!;
  f.duel = null;
  f.react = null;
  f.hp = 0.1;
  f.soft = 1;
  o.over?.();
  o.out?.(s);
  cine.lines = true;
  const slam = land.way === 'slam';
  // (whoever stands about in the way he flies would be right in front of him in every picture from here on)
  const line = new Set(game.npcs.filter((q) => {
    const x = q.pos.x - s.c.x;
    const z = q.pos.y - s.c.y;
    const a = x * s.d.x + z * s.d.y;
    return q !== n && q.standing && a > -0.6 && a < 9 && Math.abs(x * s.e.x + z * s.e.y) < 0.85;
  }));
  if (line.size) cine.cast = (q) => !line.has(q);
  if (!slam) s.him(HIT);
  const h = n.person.look.height ?? 1;
  const at = slam ? n.pos.clone() : null;
  const hit = at ? new THREE.Vector3(at.x, s.y + 0.25, at.y) : s.near(0.14, 0, 1.1 * h)();
  // ---- once more, from over there, and from over there
  if (land.neat) {
    cine.rate = 0.02;
    const cuts: Key[] = slam
      ? [{ p: s.at(-0.9, 1.2, 0.3), l: hit, fov: 58, roll: -0.14 }, { p: s.at(1.6, 0.9, 0.6), l: hit, fov: 52, roll: 0.12 }]
      : [{ p: s.at(1.0, 1.1, 0.55), l: hit, fov: 46, roll: -0.13 }, { p: s.at(-0.75, 0.95, 1.85), l: hit, fov: 50, roll: 0.11 }];
    for (const [i, k] of cuts.entries()) {
      game.fx.flash(0.4, 60, i ? '#ffd98a' : '#ffffff');
      game.audio.kickHit(0.8 + i * 0.2);
      game.feel.addTrauma(0.34);
      yield* cine.shot(0.2, k, { ...k, fov: k.fov! - 7 }, undefined, quick);
    }
    game.stat('style');
    game.tip(500, hit);
  }
  game.fx.flash(0.7, 150, '#fff6df');
  game.feel.addTrauma(slam ? 1 : 0.7);
  game.hitstop(slam ? 0.26 : 0.2);
  if (slam) yield* crash(s, hit);
  s.him(null);
  s.upright();
  s.now();
  game.strike(n, { kind: land.way === 'bag' ? 'bag' : slam ? 'slam' : 'counter', dx: s.d.x, dz: s.d.y, dmg: 999, full: true }, slam ? 1 : 1.05);
  if (land.way === 'bag') game.audio.bagHit(1.4);
  else game.audio.bagHit(1.1);
  if (!slam) {
    game.fx.pop(land.way === 'bag' ? '퇴근' : '뻐억', hit.clone().setY(hit.y + 0.55), 'hit', 1.6);
    // slowly over himself: the face is worth seeing
    n.spin.set(0, 0, 2.4 * (game.rng() < 0.5 ? 1 : -1));
    if (land.way === 'bag') n.flyVel.y = 4.6;
    yield* after(s);
  } else {
    n.spin.set(0, 0, 0);
    n.person.pose.rotation.set(-Math.PI / 2, 0, 0);
  }
  yield* gold(s, star, o, land);
}

/** Straight down: the picture from above, a ring of dust, and everybody on the benches hops. */
function* crash(s: Stage, hit: THREE.Vector3): Act {
  const { game, n, cine } = s;
  const crack = makeProp('floorCrack');
  crack.position.set(hit.x, s.y + 0.012, hit.z);
  crack.scale.set(1.5, 1, 1.5);
  crack.rotation.y = game.rng() * 6;
  game.scene.add(crack);
  game.fight.bits.leave(crack, s.room, 14);
  game.audio.wallThud(1.4);
  game.audio.kickHit(1.4);
  game.audio.synth('slam', (e) => {
    e.tone(62, 0.7, 'sine', 0.6, 30);
    e.noise(0.4, 120, 0.8, 0.7, 'lowpass');
    e.knock([170, 240, 410], 0.3, 0.2, 0.02);
  });
  game.fx.ring(hit, 2.4, 0.4);
  game.fx.pop('쿠웅', hit.clone().setY(s.y + 1.0), 'hit', 1.7);
  for (let i = 0; i < 3; i += 1) game.fx.landDust(new THREE.Vector3(hit.x, s.y + 0.05, hit.z), 14, 2.4 + i * 1.2);
  n.person.mouthOpen = 1;
  const seated = game.npcs.filter((c) => c.room === s.room && c.state === 'seated' && c !== n);
  const up: Key = { p: new THREE.Vector3(hit.x + s.e.x * 0.35 - s.d.x * 0.2, s.y + Math.min(2.26, (s.room.ceil ?? s.y + 3) - s.y - 0.14), hit.z + s.e.y * 0.35 - s.d.y * 0.2), l: new THREE.Vector3(hit.x, s.y, hit.z), fov: 88, roll: 0.3 };
  cine.rate = 0.3;
  yield* cine.shot(0.75, up, { ...up, fov: 80, roll: 0.18 }, (q) => {
    s.pin('him', [0, 0.74, 0], new THREE.Vector3(hit.x, s.y + 0.24 + Math.abs(Math.sin(q * 7)) * 0.12 * (1 - q), hit.z), [-1.57, 0, 0]);
    seated.forEach((c, i) => (c.person.raise = Math.max(0, Math.sin(Math.min(1, q * 2.2 - (i % 3) * 0.1) * Math.PI)) * 0.13));
    s.now();
  }, quick);
  for (const c of seated) c.person.raise = 0;
  cine.lines = false;
}

/** The camera flies with him, face to face. */
function* after(s: Stage): Act {
  const { cine, n } = s;
  const d = new THREE.Vector3(s.d.x, 0, s.d.y);
  const v = new THREE.Vector3();
  yield* cine.wait(0.26);
  cine.rate = 0.34;
  yield* cine.wait(0.62, (q) => {
    if (n.state !== 'flying') return;
    const r = n.room;
    cine.lines = q < 0.8;
    v.copy(n.flyPos).addScaledVector(d, -1.25);
    // past the player first, then right behind him
    const wide = 0.95 - q * 0.65;
    v.x = THREE.MathUtils.clamp(v.x + s.e.x * wide, r.minX + 0.2, r.maxX - 0.2);
    v.z = THREE.MathUtils.clamp(v.z + s.e.y * wide, r.minZ + 0.2, r.maxZ - 0.2);
    v.y = n.flyPos.y + 0.12;
    if (q === 0) cine.pos.copy(v);
    cine.pos.lerp(v, 0.5);
    cine.look.copy(n.flyPos).y += 0.12;
    cine.fov = 70 - q * 8;
    cine.roll = Math.sin(q * 5) * 0.06;
  });
  cine.lines = false;
}

function* gold(s: Stage, star: Star, o: EndOpts, land: Landing): Act {
  const { game, n, cine } = s;
  cine.rate = 0.42;
  s.me(land.at ?? -0.25, 0, 0, land.back ? Math.PI : 0);
  s.hero.turn.set(0, 0, 0);
  const pose = AFTER[Math.floor(game.rng() * AFTER.length)];
  s.you(pose);
  o.gold?.(s);
  const { name } = STARS[star];
  let told = false;
  const slam = land.way === 'slam';
  // from the side from which he can be seen all the way
  const from = [1.0, -1.0].map((k) => s.at(-1.2, k, 0.8)).find((p) => s.sees(p, s.at(1.4, 0, 0.9)) && s.sees(p, s.at(2.8, 0, 0.5))) ?? s.at(-1.2, 1.0, 0.8);
  const me = s.at(land.at ?? -0.25, 0, 0);
  yield* cine.wait(2.0, (q) => {
    if (!told && q > 0.26) {
      told = true;
      // never across a face: his own is in the middle of the next picture, theirs is at the foot of this one if they lie there
      cine.title(name, DONE, 3, slam ? 'end mid' : 'end');
    }
    const p = n.state === 'flying' ? n.flyPos : new THREE.Vector3(n.pos.x, s.y + 0.4, n.pos.y);
    if (slam) {
      // from the floor, over the one who lies there, up at the one who stands
      const a = (p.x - me.x) * s.d.x + (p.z - me.z) * s.d.y + (land.at ?? -0.25);
      cine.frame({ p: s.at(a + 1.75 - q * 0.15, 1.05, 1.12), l: s.at((a + (land.at ?? -0.25)) / 2, 0, 0.72), fov: 60 - q * 6, roll: -0.04 });
      return;
    }
    cine.pos.copy(from);
    if (q === 0) cine.look.copy(p);
    cine.look.lerp(p, 0.2);
    // however far they got, they fill the picture
    cine.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.15 / Math.max(0.6, cine.pos.distanceTo(p)))), 24, 62) - q * 6;
    cine.roll = 0;
  });
  if (!o.gold || slam) return;
  // face to face with whoever has won, and with what is on them now
  const a = land.at ?? -0.25;
  const f = land.back ? -1 : 1;
  yield* cine.shot(1.25, { p: s.at(a + f * 1.8, 0.36, 1.22), l: s.at(a, 0, 1.3), fov: 50, roll: 0.05 }, { p: s.at(a + f * 1.55, 0.18, 1.32), l: s.at(a, 0, 1.35), fov: 45, roll: 0.01 });
}
