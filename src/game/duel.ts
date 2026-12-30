import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import type { OwnPose } from '../entities/Person';
import { foot, hand } from './cast/kit';
import { quick, type Act, type Key } from './Cine';
import { fury, steam } from './cuts';
import { finish, off, type EndOpts, type Landing } from './finish';
import { STARS, type Star } from './names';
import { Stage } from './stage';
import type { GameApi } from './zone';

export { holdOn, Stage } from './stage';

/**
 * What the big ones have over everybody else: they come in with a picture and a name of their own; when a third of their
 * strength is gone, and again after two, the two of them get their hands on the same thing (연타), and the last blow is
 * one the player has to land with two presses (finish.ts). Who gets that wrong takes one himself, and it goes on.
 */

const DEFAULT_LOCK = (q: () => number, side: 1 | -1): OwnPose => (p, t) => {
  // palm against palm, leaning into it; whoever is losing bends back
  const k = q();
  const w = Math.sin(t * 34 + side) * 0.012;
  const lean = side > 0 ? 0.34 - k * 0.5 : -0.12 + k * 0.42;
  p.to('chest', 1, lean, side * 0.12, 0);
  p.to('head', 1, -lean * 0.6, 0, w * 3);
  hand(p, 'L', 1, 0.17, 1.12 + w, 0.45, [0.8, -0.8, 0]);
  hand(p, 'R', 1, -0.17, 1.06 - w, 0.45, [-0.8, -0.8, 0]);
  foot(p, 'L', 1, 0.14, 0.07, lean > 0.1 ? -0.3 : 0.12);
  foot(p, 'R', 1, -0.14, 0.07, lean > 0.1 ? 0.12 : -0.3);
};
export interface DuelOpts extends EndOpts {
  /** Shares of their strength at which it comes to a struggle. */
  marks?: number[];
  /** Metres between the two while they struggle. */
  gap?: number;
  /** What they do with their hands meanwhile (q: how far along the player is), and what the player does. */
  hold?(s: Stage, q: () => number): { him?: OwnPose; you?: OwnPose };
  /** A moment before it, while the hands meet. */
  meet?(s: Stage, k: number): void;
  /** The player has won the k-th one: what it costs them. */
  won?(s: Stage, k: number): void;
  lost?(s: Stage, k: number): void;
  /** Sounds of every press. */
  tug?(q: number): void;
  /** There is nothing left in them: what they were holding goes. */
  spent?(s: Stage): void;
  /** The last blow missed: what they have again. */
  spared?(s: Stage): void;
  /** Nothing more comes out of them in the last third. */
  calm?: boolean;
  /** No music but their own. */
  hush?: boolean;
}

/** From now on this one is not beaten without a struggle. */
export function duel(game: GameApi, n: Npc, star: Star, o: DuelOpts = {}): void {
  const f = n.f!;
  let t = 0;
  f.duel = {
    marks: o.marks ?? [0.67, 0.34], k: 0, due: null, wait: 0, fury: 0, hush: o.hush,
    play: (what, k) => {
      if (what === 'mid') struggle(game, n, o, k);
      else ending(game, n, star, o);
    },
    rage: () => fury(game, n, () => {
      f.cool = 0.4;
    }),
    boil: (dt) => {
      t -= dt;
      if (t > 0) return;
      t = 0.11;
      steam(n, game, 1, 0.7);
      n.person.browAngry = 1;
    },
  };
}

/** Both hands on it, now (the lift has rules of its own about strength). */
export function struggle(game: GameApi, n: Npc, o: DuelOpts, k: number): void {
  let stage: Stage | null = null;
  game.cine.play(clash(game, n, o, k, (s) => (stage = s)), {
    done: (won) => {
      const s = stage as Stage | null;
      const f = n.f;
      if (!f || f.state === 'ko' || !s) return;
      // that was the last of these: from here on they mean it
      if (f.duel && !o.calm && f.duel.fury === 0 && k >= f.duel.marks.length - 1) f.duel.fury = 1;
      if (won) {
        game.fight.stun(n, 2.6);
        f.push.set(s.d.x * 2.4, s.d.y * 2.4);
        game.addRage(18);
      } else {
        game.fight.set(n, 'near');
        f.cool = 0.9;
        game.hurt(9, -s.d.x, -s.d.y, 5, n);
      }
    },
  });
}

/** What it is that sends them back when the player has won: another one every time. */
interface Win {
  you: OwnPose;
  /** Metres off the floor; how far they fold forward instead of falling back. */
  up?: number;
  fold?: number;
  say?: string;
  roll: number;
  from: [[number, number, number], [number, number, number]];
  to: [[number, number, number], [number, number, number]];
}
let won_ = Math.floor(Math.random() * 4);
const WINS: Win[] = [
  // the sole of a shoe
  {
    you: (p) => {
      p.to('chest', 1, -0.42, 0.2, 0);
      foot(p, 'R', 1, -0.05, 0.62, 0.46);
      foot(p, 'L', 1, 0.1, 0.07, -0.1);
      hand(p, 'L', 1, 0.46, 0.95, 0.05);
      hand(p, 'R', 1, -0.46, 1.0, -0.1);
    },
    roll: 0.04, from: [[-0.6, 1.3, 0.9], [0.5, 0, 1.1]], to: [[-0.2, 1.3, 0.8], [1.3, 0, 1.05]],
  },
  // forehead to forehead
  {
    you: (p) => {
      p.to('chest', 1, 0.62, 0, 0);
      p.to('head', 1, 0.42, 0, 0);
      foot(p, 'L', 1, 0.12, 0.07, 0.24);
      foot(p, 'R', 1, -0.12, 0.09, -0.3);
      hand(p, 'L', 1, 0.36, 0.86, -0.22, [1, 0, -1]);
      hand(p, 'R', 1, -0.36, 0.86, -0.22, [-1, 0, -1]);
    },
    say: '쿵', roll: -0.08, from: [[0.35, 1.05, 1.5], [0.1, 0, 1.3]], to: [[0.0, 1.25, 1.15], [1.2, 0, 1.15]],
  },
  // a knee where the belt is
  {
    you: (p) => {
      p.to('chest', 1, -0.26, 0.2, 0);
      foot(p, 'R', 1, -0.05, 0.4, 0.12, [0, 0.6, 1]);
      foot(p, 'L', 1, 0.1, 0.09, -0.1);
      hand(p, 'L', 1, 0.28, 0.9, 0.3);
      hand(p, 'R', 1, -0.3, 0.9, 0.26);
    },
    up: 0.12, fold: 0.6, roll: 0.09, from: [[-0.3, 1.25, 0.45], [0.2, 0, 1.0]], to: [[0.2, 1.3, 0.5], [1.2, 0, 0.95]],
  },
  // both hands: off you go
  {
    you: (p) => {
      p.to('chest', 1, 0.5, 0, 0);
      p.to('head', 1, -0.3, 0, 0);
      hand(p, 'L', 1, 0.12, 1.0, 0.47);
      hand(p, 'R', 1, -0.12, 1.0, 0.47);
      foot(p, 'L', 1, 0.14, 0.07, 0.3);
      foot(p, 'R', 1, -0.14, 0.09, -0.32);
    },
    roll: 0.06, from: [[-1.3, 0.8, 1.35], [0.5, 0, 1.1]], to: [[-1.0, 0.95, 1.2], [1.4, 0, 1.0]],
  },
];

function* clash(game: GameApi, n: Npc, o: DuelOpts, k: number, tell: (s: Stage) => void): Act<boolean> {
  const { cine } = game;
  const s = new Stage(game, n);
  tell(s);
  const gap = o.gap ?? 0.98;
  let q = 0.3;
  let m = 0;
  // somebody tall, and a wall right behind the camera: still both heads in the picture
  const up = ((n.person.look.height ?? 1) - 1) * 0.75;
  const back = Math.min(1, Math.max(0.5, Math.hypot(s.at(0, 1.42, 0).x - s.c.x, s.at(0, 1.42, 0).z - s.c.y) / 1.42));
  const key = (p: [number, number, number], l: [number, number, number], fov: number, roll = 0): Key => ({ p: s.at(p[0], p[1], p[2] + up), l: s.at(l[0], l[1], l[2] + up), fov: THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (1 + up * 0.6) / back)), roll });
  const now = (): number => q;
  try {
    s.clearAway();
    n.lift = 0;
    const p = o.hold?.(s, now) ?? {};
    const place = (dt: number): void => {
      const want = (q - 0.35) * 0.95;
      m += (want - m) * (1 - Math.exp(-dt * 9));
      s.face(gap, m);
    };
    place(1);
    s.him(p.him ?? DEFAULT_LOCK(now, -1));
    s.you(p.you ?? DEFAULT_LOCK(now, 1));
    s.hero.browAngry = 1;
    cine.rate = 0.3;
    o.meet?.(s, k);
    s.bang(s.at(m, 0.1, 1.1), 0.8, 0.05);
    cine.lines = true;
    yield* cine.shot(0.4, key([-0.35, 1.42, 1.0], [0, 0, 1.12], 40, 0.14), key([-0.1, 1.42, 1.18], [0, 0, 1.1], 58), undefined, quick);
    cine.lines = false;
    cine.rate = 0.55;
    // both of them from the side, nearer and nearer
    const side = key([-0.1, 1.42, 1.18], [0, 0, 1.1], 58);
    const near = key([0.12, 1.2, 1.12], [0, 0, 1.16], 47, -0.05);
    let kick = 0;
    const won = yield* cine.mash({
      need: 13 + k * 3, time: 4.2, push: 0.15 + k * 0.03, from: 0.3,
      on: (v) => {
        kick = 1;
        game.feel.addTrauma(0.1 + v * 0.1);
        game.audio.combo(Math.min(9, 2 + Math.floor(v * 8)));
        o.tug?.(v);
      },
      each: (v, dt) => {
        q = v;
        kick = Math.max(0, kick - dt * 6);
        place(dt);
        cine.lines = v > 0.62;
        const w = Math.max(0, v - 0.2) * 1.1;
        cine.frame(side, near, Math.min(1, w));
        cine.fov -= kick * 1.6;
        cine.look.x += s.d.x * m * 0.7;
        cine.look.z += s.d.y * m * 0.7;
        n.person.browAngry = 1;
        n.person.sweatAmount = v;
        n.person.mouthOpen = v > 0.6 ? 0.7 : 0;
        s.hero.sweatAmount = 1 - v;
      },
    });
    cine.lines = true;
    cine.rate = 0.28;
    if (won) {
      o.won?.(s, k);
      game.audio.counter();
      game.fx.flash(0.4, 110, '#fff2c8');
      s.bang(s.at(m + gap / 2, 0, 1.1), 1.2, 0.12);
      n.person.flinch = 1;
      n.person.flash = 1;
      const a0 = m + gap / 2;
      const w = WINS[(won_ += 1) % WINS.length];
      s.you(w.you);
      if (w.say) game.fx.pop(w.say, s.at(m, 0, 1.75), 'hit', 1.1);
      if (w.up) s.me(m - gap / 2, w.up);
      s.him((p2, t) => {
        p2.to('chest', 1, w.fold ?? -0.55, 0, Math.sin(t * 9) * 0.1);
        p2.to('head', 1, w.fold ? -0.5 : -0.4, 0, 0.1);
        hand(p2, 'L', 1, 0.5, 1.15, 0.1, [1, 0, 0]);
        hand(p2, 'R', 1, -0.5, 1.2, 0.05, [-1, 0, 0]);
      });
      yield* cine.shot(0.75, key(w.from[0], w.from[1], 54, w.roll), key(w.to[0], w.to[1], 47, 0.02), (v) => {
        const b = a0 + quick(v) * 1.25;
        const at = s.at(b, 0, 0);
        n.pos.set(at.x, at.z);
      });
    } else {
      o.lost?.(s, k);
      s.bang(s.at(m - gap / 2, 0, 1.1), 1.1, 0.1);
      game.audio.hurt(1);
      s.you((p2, t) => {
        p2.to('chest', 1, -0.6, 0, Math.sin(t * 8) * 0.1);
        p2.to('head', 1, -0.35, 0, 0);
        hand(p2, 'L', 1, 0.5, 1.2, 0.1, [1, 0, 0]);
        hand(p2, 'R', 1, -0.5, 1.15, 0.1, [-1, 0, 0]);
      });
      const a0 = m - gap / 2;
      yield* cine.shot(0.55, key([0.5, 1.3, 0.9], [-0.4, 0, 1.1], 52), key([0.1, 1.3, 0.9], [-1.1, 0, 1.0], 48), (v) => s.me(a0 - quick(v) * 1.0, Math.sin(v * Math.PI) * 0.12));
    }
    cine.lines = false;
    return won;
  } finally {
    n.person.sweatAmount = 0;
    n.person.mouthOpen = 0;
    s.hero.sweatAmount = 0;
    s.close();
  }
}

function ending(game: GameApi, n: Npc, star: Star, o: DuelOpts): void {
  let stage: Stage | null = null;
  const act = function* (): Act<Landing | null> {
    const s = new Stage(game, n);
    stage = s;
    try {
      s.clearAway(2.2);
      o.spent?.(s);
      const land = yield* finish(s, star, o);
      if (!land) {
        o.spared?.(s);
        return null;
      }
      yield* off(s, star, o, land);
      return land;
    } finally {
      s.close();
    }
  };
  game.cine.play(act(), {
    done: (land) => {
      const f = n.f;
      const s = stage as Stage | null;
      if (!f || !s || f.state === 'ko' || land) return;
      // he had one left
      f.hp = f.max * 0.13;
      game.fight.set(n, 'near');
      f.cool = 1.3;
      game.hurt(10, -s.d.x, -s.d.y, 6, n);
    },
  });
}

// ---------------------------------------------------------------- entrances

const seen = new Set<string>();
/**
 * Somebody comes in: `pics` is the storyboard up to the last picture, in which the name stands. The second time only
 * that one is shown, and any press ends it. `after` runs in any case.
 */
export function entrance(game: GameApi, n: Npc, star: Star, pics: (s: Stage) => Act, hero: (s: Stage) => [Key, Key], after: () => void): void {
  const first = !seen.has(star);
  seen.add(star);
  const { over, name } = STARS[star];
  const act = function* (): Act {
    const s = new Stage(game, n);
    try {
      if (first) yield* pics(s);
      const [a, b] = hero(s);
      n.person.browAngry = 1;
      game.cine.title(over, name, first ? 3 : 2.1);
      game.feel.addTrauma(0.3);
      yield* game.cine.shot(first ? 2.7 : 1.7, a, b, undefined, quick);
    } finally {
      s.close();
    }
  };
  game.cine.play(act(), { skip: true, done: after });
}
/** For tests: everybody is a stranger again. */
export const forget = (): void => seen.clear();
