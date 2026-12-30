import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp, type PropKind } from '../../entities/Props';
import { softBox } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, comes, dash, drift, part, pick, poses, prowl, runs, see, shove, sound, tall, volley, whirl, type Show } from './big';
import type { VillainDef } from './def';
import { clamp01, ease, foot, hand, loud, pan, sign, spot, TAU } from './kit';

/**
 * 빨간 박스의 발렌티노. A motorbike out of boxes, tape and red paint. The engine is his mouth and the wheels are his feet.
 *  drive    down the car; from the second third on he has learned to turn round at the end of it
 *  back     and here he comes again: that is where the wall is
 *  donut    round on the spot: over it
 *  wheelie  the front wheel up, and down on whoever is there: can be answered
 *  tape     what holds it together, a roll at a time: back
 *  fumes    turns round and lets go
 */
declare module '../../entities/Props' {
  interface PropNames {
    boxBike: 1; boxWheel: 1; tapeRoll: 1; boxPanel: 1; boxFlap: 1;
  }
}
const RED = '#dd3328';
const KRAFT = '#c9995c';
const TAPE = '#ecd9a4';
const DARK = '#22242e';
const CREAM = '#fff3dc';
const FOIL = '#dfe5ee';
const AXLE = 0.25;
const REACH = 0.6;
type K = Parameters<Parameters<typeof defineProp>[1]>[0];
type At = Parameters<Parameters<typeof defineProp>[1]>[1];
function pipe(k: K, at0: At, x: number, y0: number, z0: number, y1: number, z1: number, r: number, color: string): void {
  k.add(new THREE.CylinderGeometry(r, r, Math.hypot(y1 - y0, z1 - z0), 10), color, at0(x, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, Math.atan2(z1 - z0, y1 - y0), 0, 0));
}
/** Stands on the origin with him in the middle of it, goes along +z. */
defineProp('boxBike', (k, at0) => {
  // the front: three boxes and a bowl
  k.add(softBox(0.52, 0.4, 0.34, 0.2, 14), RED, at0(0, 0.68, 0.62, 1, 1, 1, -0.22, 0, 0));
  k.add(softBox(0.4, 0.22, 0.26, 0.25, 12), RED, at0(0, 0.63, 0.83, 1, 1, 1, 0.16, 0, 0));
  k.add(new THREE.BoxGeometry(0.535, 0.028, 0.3), KRAFT, at0(0, 0.485, 0.6, 1, 1, 1, -0.22, 0, 0));
  k.add(new THREE.BoxGeometry(0.09, 0.415, 0.352), TAPE, at0(0.12, 0.68, 0.62, 1, 1, 1, -0.22, 0, 0));
  k.add(softBox(0.4, 0.24, 0.018, 0.2, 10), '#a9dcff', at0(0, 0.96, 0.6, 1, 1, 1, -0.62, 0, 0));
  k.add(new THREE.SphereGeometry(0.092, 18, 10, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2), FOIL, at0(0, 0.65, 0.945));
  k.add(new THREE.SphereGeometry(0.056, 14, 10), '#fff4c8', at0(0, 0.65, 0.955), 0, 0, null, 1);
  // the sides, with the brown showing where it was cut
  for (const s of [1, -1]) {
    k.add(softBox(0.055, 0.32, 0.98, 0.12, 12), RED, at0(s * 0.315, 0.57, 0.02));
    k.add(new THREE.BoxGeometry(0.06, 0.026, 0.95), KRAFT, at0(s * 0.315, 0.412, 0.02));
    k.add(new THREE.BoxGeometry(0.06, 0.018, 0.95), KRAFT, at0(s * 0.315, 0.73, 0.02));
    k.add(new THREE.BoxGeometry(0.064, 0.36, 0.075), TAPE, at0(s * 0.315, 0.57, 0.31, 1, 1, 1, 0.22, 0, 0));
    k.add(new THREE.BoxGeometry(0.064, 0.36, 0.075), TAPE, at0(s * 0.315, 0.57, -0.36, 1, 1, 1, -0.12, 0, 0));
    // what the kitchen paper was on
    pipe(k, at0, s * 0.2, 0.36, -0.42, 0.42, -0.95, 0.058, KRAFT);
    k.add(new THREE.TorusGeometry(0.056, 0.013, 7, 18), FOIL, at0(s * 0.2, 0.42, -0.955, 1, 1, 1, 0.11, 0, 0));
    k.add(new THREE.CylinderGeometry(0.047, 0.047, 0.01, 14).rotateX(Math.PI / 2), DARK, at0(s * 0.2, 0.42, -0.957));
    k.add(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), CREAM, at0(s * 0.22, 1.0, 0.4, 1, 1, 1, 0, 0, Math.PI / 2));
  }
  // the back, whose lid does not close
  k.add(softBox(0.5, 0.25, 0.4, 0.18, 12), RED, at0(0, 0.66, -0.56, 1, 1, 1, 0.16, 0, 0));
  k.add(new THREE.BoxGeometry(0.44, 0.018, 0.2), KRAFT, at0(0, 0.875, -0.72, 1, 1, 1, 0.62, 0, 0));
  k.add(new THREE.BoxGeometry(0.44, 0.012, 0.19), RED, at0(0, 0.886, -0.722, 1, 1, 1, 0.62, 0, 0));
  k.add(softBox(0.22, 0.06, 0.03, 0.5, 8), '#ff4a35', at0(0, 0.67, -0.775), 0, 0, null, 0.9);
  k.add(new THREE.CylinderGeometry(0.017, 0.017, 0.5, 10), DARK, at0(0, 1.0, 0.4, 1, 1, 1, 0, 0, Math.PI / 2));
  for (const s of [1, -1]) pipe(k, at0, s * 0.1, 0.82, 0.56, 1.0, 0.41, 0.014, DARK);
});
/** Turns round x. */
defineProp('boxWheel', (k, at0) => {
  k.add(new THREE.CylinderGeometry(AXLE, AXLE, 0.11, 30).rotateZ(Math.PI / 2), DARK, at0(0, 0, 0));
  k.add(new THREE.CylinderGeometry(AXLE * 0.72, AXLE * 0.72, 0.122, 26).rotateZ(Math.PI / 2), KRAFT, at0(0, 0, 0));
  k.add(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16).rotateZ(Math.PI / 2), RED, at0(0, 0, 0));
  for (let i = 0; i < 3; i += 1) k.add(new THREE.BoxGeometry(0.128, 0.035, AXLE * 1.36), CREAM, at0(0, 0, 0, 1, 1, 1, (i * Math.PI) / 3, 0, 0));
});
defineProp('tapeRoll', (k, at0) => {
  // lies on its side: the hole is along x
  k.add(new THREE.TorusGeometry(0.105, 0.045, 10, 28).rotateY(Math.PI / 2), '#d8b878', at0(0, 0, 0, 1.25, 1, 1));
  k.add(new THREE.CylinderGeometry(0.143, 0.143, 0.085, 28, 1, true).rotateZ(Math.PI / 2), TAPE, at0(0, 0, 0));
  k.add(new THREE.TorusGeometry(0.068, 0.012, 7, 22).rotateY(Math.PI / 2), KRAFT, at0(0, 0, 0, 3, 1, 1));
  k.add(new THREE.BoxGeometry(0.084, 0.006, 0.11), TAPE, at0(0, 0.142, 0.05, 1, 1, 1, -0.12, 0, 0));
});
defineProp('boxPanel', (k, at0) => {
  k.add(softBox(0.42, 0.045, 0.34, 0.1, 10), RED, at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.41, 0.012, 0.33), KRAFT, at0(0, -0.024, 0));
  k.add(new THREE.BoxGeometry(0.07, 0.05, 0.35), TAPE, at0(0.08, 0, 0, 1, 1, 1, 0, 0.2, 0));
});
defineProp('boxFlap', (k, at0) => {
  k.add(new THREE.BoxGeometry(0.09, 0.012, 0.07), KRAFT, at0(0, 0, 0));
  k.add(new THREE.BoxGeometry(0.088, 0.006, 0.068), RED, at0(0, 0.008, 0));
});

interface Kit {
  /** Turns round the back axle. */
  rear: THREE.Group;
  bike: THREE.Object3D;
  wheels: THREE.Object3D[];
  x: number;
  z: number;
}
const kits = new WeakMap<Npc, Kit>();
/** What a mouth can do: brr. */
function brum(n: Npc, game: GameApi, f0: number, f1: number, sec: number, k = 1): void {
  const v = loud(game, n, 24) * k;
  if (v <= 0.01) return;
  game.audio.synth('boxEngine', (s) => {
    const c = Math.round(sec / 0.042);
    for (let i = 0; i < c; i += 1) {
      const f = f0 + (f1 - f0) * (i / c);
      s.tone(f, 0.036, 'sawtooth', 0.13 * v, f * 0.86, i * 0.042);
      s.noise(0.02, 420 + f, 1.4, 0.16 * v, 'bandpass', i * 0.042 + 0.012);
    }
  }, pan(game, n));
}
const screech = (n: Npc, game: GameApi): void => sound(n, game, 'boxSkid', (s, v) => {
  s.talk(420, 700, 0.42, 0.2 * v, 'i', 'i');
  s.noise(0.3, 2100, 3, 0.18 * v);
}, 26);
const rip = (n: Npc, game: GameApi): void => sound(n, game, 'tapeRip', (s, v) => {
  s.sweep(0.17, 900, 3600, 1.6, 0.4 * v);
  s.noise(0.05, 3000, 1.2, 0.3 * v, 'bandpass', 0.15);
}, 22);
/** Cardboard comes off it. */
function scraps(n: Npc, game: GameApi, c: number, y = 0.6): void {
  for (let i = 0; i < c; i += 1) {
    const m = makeProp('boxFlap');
    m.scale.setScalar(0.8 + game.rng() * 0.9);
    m.position.copy(spot(n, (game.rng() - 0.5) * 0.5, y, (game.rng() - 0.5) * 0.9));
    game.scene.add(m);
    game.fight.bits.drop(m, n.room, { v: [(game.rng() - 0.5) * 4, 2 + game.rng() * 2.6, (game.rng() - 0.5) * 4], spin: [8, 5, 6], stay: 7, rest: 0.02, bounce: 0.1 });
  }
}
const nose = (n: Npc): number => n.data.nose ?? 0;

export const valentino: VillainDef = {
  name: STARS.moto.name,
  page: '박스로 만든 오토바이. 엔진은 입, 바퀴는 발. 빨간 길에서 비키면 벽에 박는다. 끝에서 돌아 한 번 더 올 때도 있다. 앞바퀴를 들면 받아친다',
  style: 'boss',
  busy: true,
  lines: ['부릉 부릉', '이거 손수 만들었어요'],
  arm: { hp: 40, guard: true, ring: 4, sight: 14, soft: 0.5 },
  look: {
    skin: '#eebd94', outfit: 'casual', top: RED, sleeves: RED, bottom: '#2e3040', hairStyle: 'short', hair: '#2a211f', shoes: '#fffdf5', gloves: '#fffdf5', height: 1.05, width: 1.02, shades: '#ffc93a',
    wear: (t) => {
      // a helmet that a rice cooker came in
      t.put('head', shape('vaHelm', () => new THREE.SphereGeometry(0.292, 24, 14, 0, TAU, 0, Math.PI * 0.53)), RED, 0, 1.425, -0.018, { s: [1.02, 1, 1.06], r: [-0.1, 0, 0] });
      t.put('head', shape('vaRim', () => new THREE.TorusGeometry(0.288, 0.017, 8, 30)), KRAFT, 0, 1.4, -0.02, { r: [Math.PI / 2 - 0.1, 0, 0], s: [1.03, 1.07, 1] });
      t.put('head', shape('vaStripe', () => new THREE.TorusGeometry(0.297, 0.02, 7, 24, Math.PI * 0.92)), CREAM, 0, 1.425, -0.018, { r: [0, Math.PI / 2, 0.06], s: [1.06, 1, 2.6] });
      for (const s of [1, -1]) {
        t.put('head', shape('vaCheek', () => softBox(0.04, 0.17, 0.15, 0.4, 10)), RED, s * 0.27, 1.32, 0.02);
        t.put('head', shape('vaTape', () => softBox(0.044, 0.05, 0.17, 0.2, 6)), TAPE, s * 0.272, 1.36, 0.02, { r: [0.4, 0, 0] });
        // what the whole thing hangs on
        t.put('chest', shape('vaStrap', () => new THREE.TorusGeometry(0.19, 0.02, 7, 16, Math.PI)), KRAFT, s * 0.13, 0.96, 0, { r: [0, Math.PI / 2, 0], s: [1.2, 0.85, 1] });
      }
      t.put('head', shape('vaChin', () => new THREE.TorusGeometry(0.262, 0.042, 9, 22, Math.PI * 0.8)), RED, 0, 1.168, 0.005, { r: [Math.PI / 2 + 0.1, 0, Math.PI * 0.1], s: [0.96, 0.98, 1] });
      // a zip and a stripe: he has thought of everything
      t.put('chest', shape('vaZip', () => softBox(0.022, 0.32, 0.016, 0.3, 6)), CREAM, 0, 0.88, t.front(0.212));
      t.put('chest', shape('vaBand', () => new THREE.TorusGeometry(0.207, 0.022, 8, 26)), CREAM, 0, 0.86, 0, { r: [Math.PI / 2, 0, 0], s: [1.03, 0.92, 1.3] });
    },
  },
  dress: (n) => {
    const rear = new THREE.Group();
    const frame = new THREE.Group();
    frame.position.set(0, -AXLE, REACH);
    const bike = makeProp('boxBike');
    const wheels = [makeProp('boxWheel'), makeProp('boxWheel')];
    wheels.forEach((w, i) => w.position.set(0, AXLE, i ? -REACH : REACH));
    frame.add(bike, ...wheels);
    for (const s of [1, -1]) {
      const no = sign('1호', 0.27, 0.2, { bg: CREAM, ink: RED });
      no.position.set(s * 0.346, 0.575, -0.03);
      no.rotation.y = (s * Math.PI) / 2;
      frame.add(no);
    }
    const plate = sign('손수 제작', 0.27, 0.085, { bg: CREAM, ink: '#1d2433' });
    plate.position.set(0, 0.79, 0.79);
    plate.rotation.x = -0.6;
    frame.add(plate);
    rear.add(frame);
    rear.position.set(0, AXLE, -REACH);
    n.person.root.add(rear);
    kits.set(n, { rear, bike: frame, wheels, x: n.pos.x, z: n.pos.y });
    const grips = (p: Parameters<NonNullable<typeof n.person.own>>[0], k: number, w = 0): void => {
      const q = nose(n);
      hand(p, 'L', k, 0.22, 0.98 + q * 0.34 + w, 0.4 - q * 0.06, [1, -0.3, -0.4]);
      hand(p, 'R', k, -0.22, 0.98 + q * 0.34 - w, 0.4 - q * 0.06, [-1, -0.3, -0.4]);
    };
    poses(n, (p, t, k) => {
      const w = Math.sin(t * 27) * 0.008;
      grips(p, k, w);
      p.to('chest', k, 0.17 + w, 0, 0);
      p.to('head', k, -0.1, Math.sin(t * 0.8) * 0.16, w * 2);
    }, {
      drive: (p, t, u, s) => {
        const w = Math.sin(t * 34) * 0.012;
        grips(p, 1, w);
        p.to('chest', 1, 0.2 + 0.3 * Math.max(u * 0.7, s > 0 ? 1 : 0), 0, w);
        p.to('head', 1, -0.36 * u, 0, w);
      },
      back: (p, t, u, s) => {
        const w = Math.sin(t * 34) * 0.012;
        grips(p, 1, w);
        p.to('chest', 1, 0.22 + 0.3 * (s > 0 ? 1 : 0), 0, s > 0 ? w : 0.3 * (1 - u));
        p.to('head', 1, -0.36, 0, 0);
        if (s === 0) foot(p, 'L', 1 - u, 0.42, 0.07, 0.1);
      },
      donut: (p, t, u, s) => {
        grips(p, 1);
        p.to('chest', 1, 0.2, 0, s > 0 ? -0.36 : 0.24 * u);
        p.to('head', 1, -0.1, 0, s > 0 ? 0.24 : 0);
        if (s > 0) foot(p, 'L', 1, 0.4, 0.07 + Math.abs(Math.sin(t * 20)) * 0.06, 0.12);
      },
      wheelie: (p, _, u, s) => {
        grips(p, 1);
        p.to('chest', 1, s > 0 ? 0.42 : 0.16 - 0.56 * u, 0, 0);
        p.to('head', 1, s > 0 ? -0.3 : 0.26 * u, 0, 0);
        foot(p, 'L', 1, 0.11, 0.07, s > 0 ? 0.24 : -0.2 * u);
        foot(p, 'R', 1, -0.11, 0.07, s > 0 ? -0.24 : 0.16 * u);
      },
      tape: (p, t, u, s) => {
        const w = s > 0 ? Math.sin(t * 15) : -u;
        hand(p, 'R', 1, -0.22, 0.98, 0.4, [-1, -0.3, -0.4]);
        hand(p, 'L', 1, 0.34 - w * 0.12, 1.12 + w * 0.16, 0.16 + w * 0.26, [1, 0.1, -0.2]);
        p.to('chest', 1, 0.1 + w * 0.12, -w * 0.3, 0);
      },
      fumes: (p, t, u, s) => {
        // looks over his shoulder to see where it goes
        const w = s > 0 ? Math.sin(t * 38) * 0.02 : 0;
        grips(p, 1, w);
        p.to('chest', 1, 0.42 * u + w, 0.3 * u, 0);
        p.to('head', 1, -0.1, 1.25 * u, 0);
      },
    }, (p, t) => {
      // something has come off again
      p.to('chest', 1, 0.42, Math.sin(t * 1.8) * 0.3, 0);
      p.to('head', 1, 0.34, Math.sin(t * 2.6) * 0.3, 0);
      hand(p, 'L', 1, 0.3, 0.76, 0.36 + Math.max(0, Math.sin(t * 11)) * 0.05);
      hand(p, 'R', 1, -0.3, 0.8, 0.3);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    runs(n, dt);
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.moto.name, Math.max(0.012, f.hp / f.max));
    // the wheels go round by themselves: they touch nothing
    const dx = n.pos.x - k.x;
    const dz = n.pos.y - k.z;
    k.x = n.pos.x;
    k.z = n.pos.y;
    const v = dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw);
    for (const w of k.wheels) w.rotation.x += v / AXLE + (at(n, 'drive', 'wind') || at(n, 'donut') ? dt * 22 : 0);
    const up = at(n, 'wheelie', 'wind') ? ease(clamp01(n.person.windup * 1.2)) : at(n, 'drive', 'wind') ? Math.max(0, Math.sin(game.time * 13)) * 0.16 : 0;
    n.data.nose = nose(n) + (up - nose(n)) * (1 - Math.exp(-dt * (up > nose(n) ? 16 : 34)));
    const hum = f.awake ? Math.sin(game.time * 41) * 0.008 : 0;
    k.rear.rotation.x = -0.62 * nose(n);
    drift(k.bike, dt, 0, -AXLE + hum, REACH, 0, 0, at(n, 'donut', 'strike') ? -0.26 : at(n, 'back', 'wind') ? 0.2 : 0, 20);
    const on = n.data.vroom === 1 || at(n, 'drive') || at(n, 'back') || at(n, 'donut') || at(n, 'fumes', 'strike');
    n.person.mouthOpen = on ? 0.55 + 0.35 * Math.sin(game.time * 52) : f.state === 'near' ? 0.16 + 0.12 * Math.sin(game.time * 40) : 0;
    // idling, with the lips
    n.data.put = (n.data.put ?? 0) - dt;
    if (f.state === 'near' && f.awake && n.data.put <= 0 && !game.cine.on) {
      n.data.put = 0.62;
      brum(n, game, 78, 70, 0.26, 0.34);
    }
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    if (choose(n, game, d, [['drive', 2, 2.2, 14], ['donut', 1.7, 0, 2.4], ['wheelie', 1.9, 0, 2.6], ['tape', 1.4, 2.3, 10], ['fumes', part(n) > 1 ? 1.6 : 0.8, 0, 3.2]])) return true;
    prowl(n, game, dt, d, 2.4, 5, 2.4);
    return true;
  },
  moves: (n, game) => [
    {
      id: 'drive', ask: 'side', area: { shape: 'lane', r: 12, w: 0.55 }, wind: 1.0, strike: 2.2, recover: 0.3, cool: [0.9, 1.6], near: 0, far: 14,
      start: () => {
        n.data.turns = 0;
        game.say(n, pick(game, ['부릉 부릉', '부르르르릉']), 1.0, 'loud');
        brum(n, game, 70, 190, 0.9);
      },
      act: (_, q, dt, first) => {
        const { fight } = game;
        if (first) {
          game.say(n, '부아아앙', 1.2, 'loud');
          brum(n, game, 190, 260, 0.8);
        }
        const go = fight.dashOn(n, 8 * Math.min(1, 0.4 + q * 5), dt);
        fight.bowl(n, 0.95, 3);
        if (game.rng() < 0.4) game.fx.landDust(spot(n, 0, 0.05, -0.6), 2, 1.6);
        if (fight.tryHit(n, 1.05, 14, 9, { high: 0.9, under: true, round: true })) game.fx.pop('부아앙', game.headPos(null), 'hit', 1.1);
        if (go) return undefined;
        if (part(n) > 1 || game.rng() < 0.25) {
          // one foot out, and round
          n.data.turns = 1;
          screech(n, game);
          game.fx.pop('끼이익', game.headPos(n), 'snap', 1.15);
          game.fx.landDust(spot(n, 0, 0.05, 0.4), 12, 2.6);
          return true;
        }
        crash(n, game);
        return true;
      },
      next: () => (n.data.turns ? 'back' : null),
    },
    dash(n, game, {
      id: 'back', v: 9, dmg: 14, word: '부아앙', w: 0.55, reach: 1.05, wind: 0.72, strike: 2.0, stun: 2.6, recover: 0.4,
      start: () => {
        n.data.turns = 0;
        brum(n, game, 120, 230, 0.6);
      },
      step: (_, __, first) => {
        if (first) brum(n, game, 200, 270, 0.8);
        if (game.rng() < 0.4) game.fx.landDust(spot(n, 0, 0.05, -0.6), 2, 1.6);
      },
      wall: ['브레이크를 안 만들었네', '앞이 안 보여요', '테이프가 모자랐나'],
      crash: () => scraps(n, game, 7),
    }),
    whirl(n, game, {
      id: 'donut', dmg: 10, r: 1.8, turns: 2, strike: 0.95, wind: 0.8, word: '빙글',
      start: () => {
        brum(n, game, 90, 210, 0.7);
        game.say(n, pick(game, ['번호판 자랑 좀', '도넛 한 바퀴']), 1.1, 'loud');
      },
      step: (q) => {
        if (q < 0.06) screech(n, game);
        const p = spot(n, 0, 0.08, -0.7);
        game.fight.motes.puff(p.x, p.y, p.z, { vy: 0.4, life: 0.7, size: 0.16, grow: 1.2, color: '#d9d2c6' });
      },
    }),
    blow(n, game, {
      id: 'wheelie', dmg: 13, reach: 2.3, step: 3, word: '쿵', wind: 0.82, recover: 1.1,
      start: () => {
        brum(n, game, 80, 240, 0.7);
        game.say(n, pick(game, ['앞바퀴 듭니다', '윌리']), 1.0, 'loud');
      },
      swing: () => {
        game.audio.wallThud(1);
        game.feel.addTrauma(0.26);
        game.fx.landDust(spot(n, 0, 0.05, 0.9), 12, 2.6);
        scraps(n, game, 2, 0.4);
      },
    }),
    volley(n, game, {
      id: 'tape', count: () => 2 + part(n), every: 0.4, wind: 0.72,
      start: () => {
        rip(n, game);
        game.say(n, pick(game, ['수리 중입니다', '테이프면 다 됩니다']), 1.1, 'loud');
      },
      shot: (i) => ({ prop: 'tapeRoll' as PropKind, scale: 1.25, dmg: 6, speed: 9, spread: [0, 0.08, -0.08, 0.04, -0.04][i % 5], spin: [15, 0, 0], from: spot(n, 0.34, 1.18, 0.5) }),
      each: () => rip(n, game),
    }),
    {
      id: 'fumes', ask: 'side', area: { shape: 'fan', r: 3.4, w: 0.66 }, still: true, wind: 1.0, strike: 0.9, recover: 1.3, cool: [0.8, 1.6], near: 0, far: 3.3,
      start: () => {
        game.fight.aimAt(n);
        n.data.aim = n.yaw + Math.PI;
        brum(n, game, 60, 120, 0.9);
        game.say(n, pick(game, ['배기량 큽니다', '뒤에 계시면 안 돼요']), 1.2, 'loud');
      },
      ready: (_, __, dt) => {
        const a = n.data.aim - n.yaw;
        n.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-dt * 9));
      },
      act: (_, q, __, first) => {
        const f = n.f!;
        if (first) {
          brum(n, game, 110, 60, 0.9, 1.3);
          game.audio.puff();
          game.fx.pop('뿌우웅', spot(n, 0, 1.2, -0.8), 'snap', 1.2);
        }
        for (let i = 0; i < 2; i += 1) {
          const p = spot(n, (i ? 1 : -1) * 0.2, 0.44, -1.0);
          const a = (game.rng() - 0.5) * 0.8;
          const v = 3.2 + game.rng() * 2.4;
          const [c, s] = [Math.cos(a), Math.sin(a)];
          game.fight.motes.puff(p.x, p.y, p.z, { vx: (f.dx * c - f.dz * s) * v, vy: 0.5 + game.rng() * 0.8, vz: (f.dz * c + f.dx * s) * v, life: 0.75, size: 0.18 + game.rng() * 0.12, grow: 1.7, color: ['#8d8579', '#b9b0a2', '#6f685f'][Math.floor(game.rng() * 3)] });
        }
        if (q > 0.1 && game.fight.tryHit(n, 3.3, 10, 10)) game.fx.pop('콜록', game.headPos(null), 'hit', 1.15);
      },
    },
  ],
  onKo: (n, game) => {
    game.boss('', null);
    wreck(n, game);
  },
};

/** The wall was there first. */
function crash(n: Npc, game: GameApi): void {
  game.audio.wallThud(1.2);
  game.feel.addTrauma(0.32);
  game.fx.burst(spot(n, 0, 0.8, 0.5), 1, 0.05);
  game.fx.pop('우지끈', game.headPos(n), 'hit', 1.2);
  scraps(n, game, 7);
  game.fight.stun(n, 2.4);
  n.f!.push.set(-n.f!.dx * 2, -n.f!.dz * 2);
  game.say(n, pick(game, ['브레이크를 안 만들었네', '앞이 안 보여요']), 1.4, 'loud');
}
/** Back to what it was: boxes. */
function wreck(n: Npc, game: GameApi): void {
  const k = kits.get(n);
  if (!k?.rear.visible) return;
  k.rear.visible = false;
  sound(n, game, 'boxFall', (s, v) => {
    for (let i = 0; i < 5; i += 1) s.knock([210 + i * 34, 480], 0.5 * v, 0.06, i * 0.07);
    s.noise(0.3, 700, 0.8, 0.4 * v, 'lowpass');
  });
  for (let i = 0; i < 6; i += 1) {
    const m = makeProp('boxPanel');
    m.position.copy(spot(n, (i % 2 ? 1 : -1) * 0.3, 0.6, (Math.floor(i / 2) - 1) * 0.5));
    game.scene.add(m);
    game.fight.bits.drop(m, n.room, { v: [Math.cos(i) * 2.6, 2.4 + game.rng() * 2, Math.sin(i * 1.7) * 2.6], spin: [6, 3, 7], stay: 14, rest: 0.04, bounce: 0.15 });
  }
  for (const s of [1, -1]) {
    const w = makeProp('boxWheel');
    w.position.copy(spot(n, 0, 0.4, s * REACH));
    game.scene.add(w);
    game.fight.bits.drop(w, n.room, { v: [Math.sin(n.yaw) * s * 3, 2.6, Math.cos(n.yaw) * s * 3], spin: [9, 1, 0], stay: 14, rest: 0.06, flat: [0, Math.PI / 2], bounce: 0.3 });
  }
  scraps(n, game, 8);
}

export const valentinoShow: Show = {
  *pics(s) {
    const { n, game, cine } = s;
    // the sound of an engine, and what makes it go
    const walk = comes(s, 3.4, 1.2);
    walk(0);
    n.data.vroom = 1;
    brum(n, game, 80, 170, 1.4);
    game.say(n, '부아아앙', 1.3, 'loud');
    yield* see(s, 1.35, [[1.55, 0.3, 0.5], [0.0, 0.36, 0.08], 46], [[1.45, 0.24, 0.3], [0, 0.34, 0.02], 40], (q) => {
      walk(q);
      n.person.walkAmount = 1;
      n.person.run = 1;
      n.person.walkPhase += 0.33;
      n.data.put = 9;
    }, [0.06, 0.02]);
    n.person.run = 0;
    // and where it comes from
    const near = comes(s, 1.2, 0);
    brum(n, game, 150, 210, 1.0);
    yield* see(s, 1.15, [[-0.5, 1.28, 1.35], [0, 1.27, 0.1], 36], [[-0.36, 1.3, 1.2], [0, 1.28, 0.1], 31], (q) => {
      near(q);
    }, [-0.05, -0.01]);
    n.person.walkAmount = 0;
    n.data.vroom = 0;
    screech(n, game);
    game.fx.pop('끼익', spot(n, 0.3, 1.5, 0.3), 'snap', 1.1);
    s.him((p, t) => {
      const w = Math.max(0, Math.sin(t * 9)) * 0.05;
      hand(p, 'R', 1, -0.24, 0.98, 0.4, [-1, -0.3, -0.4]);
      hand(p, 'L', 1, 0.14, 0.84 + w, 0.44, [1, 0, 0]);
      p.to('chest', 1, 0.2, -0.1, 0);
      p.to('head', 1, 0.05, -0.2, 0);
    });
    game.say(n, '손수 만들었습니다', 1.5, 'loud');
    yield* see(s, 1.4, [[0.62, 1.12, 1.75], [0.05, 0.78, 0.55], 40], [[0.4, 1.04, 1.7], [0.02, 0.82, 0.5], 35], (q) => {
      if (Math.floor(q * 5) > (n.data.pats ?? 0) && q < 0.8) {
        n.data.pats = Math.floor(q * 5);
        sound(n, game, 'boxPat', (e, v) => e.knock([190, 430], 0.6 * v, 0.05));
      }
    });
    n.data.pats = 0;
    yield* cine.wait(0.05);
  },
  hero: (s) => {
    s.him(null);
    s.n.data.put = 0;
    s.n.data.vroom = 0;
    return tall(s, { h: 0.34, look: 0.98, fov: 54 });
  },
  duel: {
    gap: 1.2, last: '이거 만드는 데 일주일 걸렸어요', finish: ['vault', 'throw'],
    hold: (_, q) => shove(q, 1.0, 0.24, 0.9, 0.26),
    meet: (s) => brum(s.n, s.game, 120, 200, 0.4),
    won: (s) => scraps(s.n, s.game, 9),
    spent: (s) => wreck(s.n, s.game),
    spared: (s) => {
      const k = kits.get(s.n);
      if (k) k.rear.visible = true;
    },
    out: (s) => {
      // one wheel has found a new place
      const w = makeProp('tapeRoll');
      w.rotation.z = Math.PI / 2;
      w.scale.setScalar(2.35);
      w.position.set(0, 0.36, -0.02);
      s.n.person.head.add(w);
      rip(s.n, s.game);
    },
    gold: (s) => {
      // and the number goes to somebody else
      const m = s.put(sign('1호', 0.2, 0.15, { bg: CREAM, ink: RED }));
      m.position.set(0, 0.17, 0.262);
      m.rotation.set(-0.42, 0, 0.12);
      s.hero.head.add(m);
    },
  },
  praise: ['박스는 분리수거요', '진짜 입으로 소리 낸 거예요?', '잘 만들긴 했네'],
  tug: (n, game, q) => brum(n, game, 90 + q * 130, 100 + q * 150, 0.09, 0.8),
};
