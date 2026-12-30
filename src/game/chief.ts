import * as THREE from 'three';
import type { Npc } from '../entities/Npc';
import { defineProp, makeProp } from '../entities/Props';
import { softBox } from '../entities/Toy';
import { foot, hand, lose, spot } from './cast/kit';
import type { Key } from './Cine';
import { entrance, holdOn, type DuelOpts, type Stage } from './duel';
import type { GameApi } from './zone';

/**
 * 결재판의 스티브, the 부장님. Wherever he turns up (the lift on Tuesday, the last car on Friday) he comes in the same
 * way, and it is about the same piece of paper.
 */
declare module '../entities/Props' {
  interface PropNames {
    approval: 1;
  }
}
/** Lies in the x-y plane, 0.56 wide: a hard cover, a form, three boxes to be stamped, one of them is. */
defineProp('approval', (k, at) => {
  k.add(softBox(0.56, 0.42, 0.026, 0.12, 14), '#1f2f5c', at(0, 0, 0));
  k.add(softBox(0.5, 0.36, 0.03, 0.05, 10), '#fffdf5', at(0, -0.01, 0));
  k.add(softBox(0.16, 0.04, 0.05, 0.4, 8), '#d9b45a', at(0, 0.185, 0));
  for (const z of [0.0165, -0.0165]) {
    for (let i = 0; i < 4; i += 1) k.add(new THREE.BoxGeometry(0.42 - (i % 2) * 0.1, 0.014, 0.002), '#8a90a4', at(-(i % 2) * 0.05, -0.02 - i * 0.04, z));
    for (let i = 0; i < 3; i += 1) {
      const x = 0.05 + i * 0.075;
      for (const [w, h, dx, dy] of [[0.07, 0.006, 0, 0.034], [0.07, 0.006, 0, -0.034], [0.006, 0.07, 0.034, 0], [0.006, 0.07, -0.034, 0]]) k.add(new THREE.BoxGeometry(w, h, 0.002), '#1c2030', at(x * Math.sign(z) + dx, 0.1 + dy, z));
    }
    k.add(new THREE.TorusGeometry(0.024, 0.006, 6, 18), '#e23b34', at(0.05 * Math.sign(z), 0.1, z));
  }
});
/** What he always has on him: under the arm. */
export function equip(n: Npc): void {
  const m = makeProp('approval');
  m.position.set(-0.02, -0.07, 0.03);
  m.rotation.set(0.15, Math.PI / 2, 0.1);
  n.person.handR.add(m);
  held.set(n, m);
}
const held = new WeakMap<Npc, THREE.Object3D>();

/** Shoes, what is in the hand, a flash of glasses, and one friendly word. `far` = metres still to walk. */
export function chiefIn(game: GameApi, n: Npc, o: { hi: string; far?: number; /** Has both arms full of paper. */ pile?: boolean; hero?(s: Stage): [Key, Key]; after(): void }): void {
  const far = o.far ?? 2.2;
  const h = n.person.look.height ?? 1;
  entrance(game, n, 'chief', function* (s) {
    const { cine } = game;
    const to = n.pos.clone();
    const walk = (a: number, b: number) => (q: number): void => {
      const m = a + (b - a) * q;
      n.pos.set(to.x + s.d.x * m, to.y + s.d.y * m);
      n.person.walkAmount = 0.75;
    };
    const loc = (x: number, y: number, z: number) => (): THREE.Vector3 => spot(n, x, y * h, z);
    walk(far, 0)(0);
    let steps = 0;
    yield* cine.shot(1.45, { p: loc(0.5, 0.24, 1.3), l: loc(0, 0.24, 0), fov: 44, roll: 0.05 }, { p: loc(0.4, 0.22, 1.2), l: loc(0, 0.26, 0), fov: 40 }, (q) => {
      walk(far, far * 0.35)(q);
      if (q * 3.4 <= steps) return;
      steps += 1;
      game.audio.synth('heel', (e) => {
        e.knock([190, 460, 1250], 0.34, 0.05);
        e.noise(0.05, 320, 1, 0.3, 'lowpass');
      });
      game.feel.addTrauma(0.1);
    });
    let slapped = !!o.pile;
    if (!o.pile) s.him((p, t) => {
      // pats it against the other palm: there is time
      const w = Math.abs(Math.sin(t * 7.5));
      hand(p, 'R', 1, -0.12, 0.98 + w * 0.12, 0.36);
      hand(p, 'L', 1, 0.1, 0.9, 0.38);
    });
    if (!o.pile) yield* cine.shot(1.15, { p: loc(-0.6, 1.16, 1.3), l: loc(-0.06, 0.98, 0.3), fov: 37, roll: -0.05 }, { p: loc(-0.42, 1.12, 1.2), l: loc(-0.04, 0.98, 0.3), fov: 33, roll: -0.01 }, (q) => {
      walk(far * 0.35, far * 0.1)(q);
      if (slapped || q < 0.3) return;
      slapped = true;
      game.audio.papers(0.8);
      game.audio.bump();
    });
    if (!o.pile) s.him(null);
    n.pos.copy(to);
    n.person.walkAmount = 0;
    game.say(n, o.hi, 1.6, 'loud');
    let lit = false;
    // over the top of all that, if there is any
    const low = o.pile ? 0.62 : 1.18;
    yield* cine.shot(1.35, { p: loc(0.3, low, 1.65), l: loc(0, o.pile ? 1.0 : 1.32, 0), fov: 40, roll: 0.05 }, { p: loc(0.2, 1.3, 1.5), l: loc(0, 1.38, 0), fov: 35, roll: 0.01 }, (q) => {
      if (lit || q < 0.42) return;
      lit = true;
      for (const x of [-0.1, 0.1]) game.fight.motes.icon('spark', ...(spot(n, x * h, 1.42 * h, 0.3 * h).toArray() as [number, number, number]), { life: 0.45, size: 0.34, color: '#ffffff', spin: 5 });
      game.audio.synth('glint', (e) => e.knock([2900, 4300, 6100], 0.13, 0.4));
    });
  }, (s) => {
    if (o.hero) return o.hero(s);
    return [{ p: s.near(1.9, 0.75, 0.42), l: s.near(0, -0.1, 1.2), fov: 58, roll: -0.05 }, { p: s.near(2.65, 0.5, 0.48), l: s.near(0, -0.05, 1.12), fov: 51 }];
  }, o.after);
}

/** Whose signature it is: the sheet between the two of them, and the last word. */
export function chiefDuel(game: GameApi, o: Partial<DuelOpts> = {}): DuelOpts {
  let sheet: THREE.Object3D | null = null;
  const show = (n: Npc, on: boolean): void => {
    const m = held.get(n);
    if (m) m.visible = on;
  };
  return {
    gap: 1.16,
    last: '월요일에 보자고',
    // with what he has made the player carry home every evening
    finish: ['bag', 'throw'],
    hold: (s: Stage, q) => {
      const { n } = s;
      show(n, false);
      sheet = s.put(makeProp('approval'));
      const m = sheet;
      m.scale.setScalar(1.15);
      // facing the camera, whichever side that is on
      const k = s.e.x * -s.d.y + s.e.y * s.d.x >= 0 ? 1 : -1;
      m.rotation.set(0, Math.atan2(-s.d.y * k, s.d.x * k), 0);
      return {
        you: holdOn(q, 1.02, 0.1),
        him: (p, t) => {
          const v = q();
          const w = Math.sin(t * 33) * 0.012;
          p.to('chest', 1, 0.3 - (1 - v) * 0.6, 0, 0);
          p.to('head', 1, -0.08, 0, w * 3);
          hand(p, 'L', 1, 0.1, 1.02 + w, 0.42);
          hand(p, 'R', 1, -0.1, 0.99 - w, 0.42);
          foot(p, 'L', 1, 0.15, 0.07, 0.24);
          foot(p, 'R', 1, -0.15, 0.07, -0.2);
          m.position.set(n.pos.x - s.d.x * 0.58, s.y + 1.08 + w * 2, n.pos.y - s.d.y * 0.58);
          m.rotation.z = Math.sin(t * 19) * 0.05;
        },
      };
    },
    tug: (v) => {
      game.audio.synth('sheetTug', (s) => s.noise(0.07, 1700 + v * 1500, 1.4, 0.3, 'bandpass'));
    },
    won: (s) => {
      show(s.n, true);
      const at = s.at(0.1, 0, 1.15);
      for (let i = 0; i < 26; i += 1) {
        const a = game.rng() * 6.3;
        const v = 0.8 + game.rng() * 2;
        game.fight.motes.icon('paper', at.x, at.y, at.z, { vx: Math.cos(a) * v, vy: 1 + game.rng() * 2.2, vz: Math.sin(a) * v, g: 3.4, drag: 1.6, life: 1 + game.rng() * 0.6, size: 0.12 + game.rng() * 0.08, spin: 4 });
      }
      game.audio.papers(1.2);
      game.fx.pop('반려', at.clone().setY(at.y + 0.6), 'strike', 1.2);
      if (!sheet) return;
      const m = s.leave(sheet);
      lose(s.n, game, m, { up: 4.5, away: 1.4, rest: 0.03, flat: [Math.PI / 2, 0], stay: 10 });
    },
    lost: (s) => show(s.n, true),
    ...o,
  };
}
