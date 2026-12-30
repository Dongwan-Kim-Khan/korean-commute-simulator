import * as THREE from 'three';
import type { Npc } from '../../entities/Npc';
import { shape } from '../../entities/Person';
import { defineProp, makeProp } from '../../entities/Props';
import { chroma, Sink, toyMaterial, type Chroma } from '../../entities/Toy';
import { STARS } from '../names';
import type { GameApi } from '../zone';
import { at, blow, choose, part, pick, poses, prowl, puffs, rain, see, shove, sound, stand, tall, type Show } from './big';
import type { VillainDef } from './def';
import { aimGrip, foot, grip, hand, loseGrip, spot, WARM, type Grip } from './kit';

/**
 * 크로마키의 다니엘. Green from head to foot, and somebody in a studio far away does not know that he is on the train.
 *  point    the pointer: can be answered
 *  weather  곳곳에 비: a cloud over every place he names, and what is in it
 *  front    찬 공기가 내려옵니다: the whole length of the aisle on the player's side
 *  vanish   the wrong button: he is not there. Steps are. Then he is, right in front of somebody
 */
declare module '../../entities/Props' {
  interface PropNames {
    pointer: 1; stormCloud: 1; bolt: 1;
  }
}
const GREEN = '#00ff30';
defineProp('pointer', (k, at0) => {
  k.add(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10), '#23252e', at0(0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.CylinderGeometry(0.007, 0.011, 0.75, 8), '#e9edf5', at0(0, 0, 0.45, 1, 1, 1, Math.PI / 2, 0, 0));
  k.add(new THREE.SphereGeometry(0.026, 12, 9), '#e2433a', at0(0, 0, 0.84), 0, 0, null, 0.3);
});
defineProp('stormCloud', (k, at0) => {
  for (const [x, y, z, r] of [[0, 0, 0, 0.2], [0.2, -0.02, 0.03, 0.15], [-0.2, -0.03, 0, 0.16], [0.08, 0.1, 0.02, 0.15], [-0.1, 0.08, -0.03, 0.14], [0.0, -0.04, 0.12, 0.13]]) k.add(new THREE.SphereGeometry(r, 14, 10), '#6a7188', at0(x, y, z, 1, 0.82, 1));
});
defineProp('bolt', (k, at0) => {
  // a zigzag as in the pictures
  const s = new THREE.Shape([[0.05, 0.9], [-0.13, 0.42], [0.0, 0.42], [-0.1, 0], [0.17, 0.55], [0.03, 0.55], [0.19, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  k.add(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), '#fff04a', at0(-0.03, 0, -0.025, 1.3, 1.9, 1), 0, 0, null, 1);
});

/** Which picture: a beach, space, storm, snow, the map, and the one with the bars. */
const CELL = { beach: 0, space: 1, storm: 2, snow: 3, map: 4, bars: 5 } as const;
let sheet: THREE.Texture | null = null;
/** Six places he has never been to, side by side. */
function places(): THREE.Texture {
  if (sheet) return sheet;
  const [W, H] = [256, 512];
  const c = document.createElement('canvas');
  c.width = W * 3;
  c.height = H * 2;
  const g = c.getContext('2d')!;
  const cell = (i: number, draw: () => void): void => {
    g.save();
    g.translate((i % 3) * W, Math.floor(i / 3) * H);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    draw();
    g.restore();
  };
  const sky = (...q: [number, string][]): void => {
    const l = g.createLinearGradient(0, 0, 0, H);
    for (const [a, col] of q) l.addColorStop(a, col);
    g.fillStyle = l;
    g.fillRect(0, 0, W, H);
  };
  const ball = (x: number, y: number, r: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const cloud = (x: number, y: number, r: number, col: string): void => {
    for (const [a, b, q] of [[0, 0, 1], [0.9, 0.15, 0.75], [-0.9, 0.15, 0.7], [0.35, -0.45, 0.7]]) ball(x + a * r, y + b * r, r * q, col);
  };
  cell(CELL.beach, () => {
    sky([0, '#1f9bff'], [0.5, '#a9ecff'], [1, '#d8f7ff']);
    ball(188, 92, 42, '#ffe14a');
    cloud(64, 120, 24, '#ffffff');
    g.fillStyle = '#0f7fd0';
    g.fillRect(0, 270, W, 110);
    g.strokeStyle = '#d6f6ff';
    g.lineWidth = 6;
    for (const y of [296, 326, 356]) {
      g.beginPath();
      for (let x = -10; x <= W + 10; x += 8) g.lineTo(x, y + Math.sin(x / 15 + y) * 5);
      g.stroke();
    }
    g.fillStyle = '#ffe0a0';
    g.beginPath();
    g.moveTo(0, 392);
    g.quadraticCurveTo(130, 350, W, 384);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
    // a palm
    g.strokeStyle = '#8a5a2c';
    g.lineWidth = 17;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(70, 440);
    g.quadraticCurveTo(62, 300, 108, 210);
    g.stroke();
    g.strokeStyle = '#0c9d52';
    g.lineWidth = 13;
    for (const [x, y] of [[190, 190], [178, 250], [30, 200], [44, 256], [90, 130], [150, 140]]) {
      g.beginPath();
      g.moveTo(108, 210);
      g.quadraticCurveTo((108 + x) / 2, Math.min(210, y) - 26, x, y);
      g.stroke();
    }
    // somebody's parasol
    g.fillStyle = '#e2433a';
    g.beginPath();
    g.arc(196, 420, 44, Math.PI, 0);
    g.fill();
    g.fillStyle = '#fffdf5';
    g.fillRect(186, 378, 20, 42);
    g.fillStyle = '#7a4a2c';
    g.fillRect(193, 420, 6, 60);
  });
  cell(CELL.space, () => {
    sky([0, '#0b0f3a'], [0.6, '#2a1a6a'], [1, '#5b2a86']);
    for (let i = 0; i < 90; i += 1) ball((i * 83) % W, (i * 137) % H, 1 + (i % 4) * 0.8, i % 5 ? '#ffffff' : '#ffe9a0');
    ball(92, 176, 58, '#ffa95a');
    ball(76, 160, 15, '#ffc98a');
    ball(116, 200, 10, '#e2824a');
    g.strokeStyle = '#ffe9b0';
    g.lineWidth = 11;
    g.beginPath();
    g.ellipse(92, 176, 98, 25, -0.35, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffa95a';
    g.beginPath();
    g.arc(92, 176, 58, Math.PI * 1.02, Math.PI * 1.86);
    g.fill();
    ball(188, 372, 66, '#3f8fff');
    ball(170, 352, 24, '#3fd07a');
    ball(212, 396, 19, '#3fd07a');
    // a rocket
    g.save();
    g.translate(196, 110);
    g.rotate(0.6);
    g.fillStyle = '#fffdf5';
    g.beginPath();
    g.ellipse(0, 0, 17, 44, 0, 0, Math.PI * 2);
    g.fill();
    ball(0, -10, 8, '#3f8fff');
    g.fillStyle = '#e2433a';
    g.fillRect(-25, 22, 50, 12);
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(-10, 42);
    g.lineTo(0, 78);
    g.lineTo(10, 42);
    g.fill();
    g.restore();
  });
  cell(CELL.storm, () => {
    sky([0, '#2a2f4a'], [0.6, '#56607f'], [1, '#8a94ae']);
    for (const [x, y, r, col] of [[50, 90, 48, '#4a5170'], [150, 70, 56, '#5a6284'], [220, 120, 44, '#434a68'], [96, 142, 46, '#69728f']] as const) cloud(x, y, r, col);
    g.strokeStyle = '#a9d2ff';
    g.lineWidth = 5;
    for (let i = 0; i < 46; i += 1) {
      const x = (i * 71) % (W + 60);
      const y = 190 + ((i * 113) % 310);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 13, y + 34);
      g.stroke();
    }
    g.fillStyle = '#fff04a';
    g.beginPath();
    for (const [x, y] of [[140, 170], [84, 318], [128, 318], [96, 462], [190, 278], [146, 278], [186, 170]]) g.lineTo(x, y);
    g.fill();
  });
  cell(CELL.snow, () => {
    sky([0, '#5aa8ff'], [0.55, '#d4ecff'], [1, '#ffffff']);
    for (const [x, y, w, col] of [[60, 190, 150, '#6f8fc0'], [190, 150, 170, '#86a5d2'], [120, 250, 190, '#a9c4e6']] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w, 460);
      g.lineTo(x, y);
      g.lineTo(x + w, 460);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(x - w * 0.24, y + 64);
      g.lineTo(x, y);
      g.lineTo(x + w * 0.24, y + 64);
      g.lineTo(x + w * 0.08, y + 48);
      g.lineTo(x - w * 0.05, y + 72);
      g.fill();
    }
    g.fillStyle = '#ffffff';
    g.fillRect(0, 430, W, 90);
    for (let i = 0; i < 60; i += 1) ball((i * 59) % W, (i * 101) % H, 4 + (i % 3) * 2, '#ffffff');
  });
  cell(CELL.map, () => {
    sky([0, '#2f86e0'], [1, '#1c5fb8']);
    // land, more or less
    g.fillStyle = '#5fd07a';
    g.strokeStyle = '#e8fff0';
    g.lineWidth = 6;
    g.beginPath();
    for (const [x, y] of [[84, 60], [150, 44], [186, 92], [172, 150], [206, 214], [214, 300], [186, 372], [120, 396], [72, 372], [84, 300], [60, 240], [92, 184], [66, 122]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.stroke();
    ball(112, 452, 18, '#5fd07a');
    const deg = (x: number, y: number, t: string, col: string): void => {
      g.font = "900 44px Pretendard, 'Malgun Gothic', sans-serif";
      g.textAlign = 'center';
      g.lineWidth = 9;
      g.strokeStyle = '#ffffff';
      g.strokeText(t, x, y);
      g.fillStyle = col;
      g.fillText(t, x, y);
    };
    ball(116, 116, 24, '#ffd23f');
    deg(150, 178, '-3', '#2456c8');
    cloud(150, 226, 19, '#ffffff');
    deg(126, 300, '2', '#2456c8');
    cloud(140, 332, 18, '#5a6484');
    deg(172, 402, '7', '#e2433a');
  });
  cell(CELL.bars, () => {
    ['#c8c8c8', '#d8d22a', '#28c8cc', '#c832c4', '#d02c2c', '#2838d8'].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect((i * W) / 6, 0, W / 6 + 1, 330);
    });
    ['#2838d8', '#14141c', '#c832c4', '#14141c', '#28c8cc', '#c8c8c8'].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect((i * W) / 6, 330, W / 6 + 1, 60);
    });
    g.fillStyle = '#14141c';
    g.fillRect(0, 390, W, H);
    g.fillStyle = '#fffdf5';
    g.fillRect(20, 200, W - 40, 76);
    g.fillStyle = '#14141c';
    g.font = "900 46px Pretendard, 'Malgun Gothic', sans-serif";
    g.textAlign = 'center';
    g.fillText('화면 조정', W / 2, 254);
  });
  sheet = new THREE.CanvasTexture(c);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}
WARM.push(() => {
  const m = toyMaterial({ puppet: true });
  chroma(m, places());
  const g = new THREE.Mesh(new Sink().add(new THREE.BoxGeometry(0.01, 0.01, 0.01), GREEN).build(true), m);
  g.frustumCulled = false;
  return g;
});

interface Kit {
  u: Chroma;
  rod: Grip;
  cell: number;
  /** Until the next picture (s). */
  next: number;
}
const kits = new WeakMap<Npc, Kit>();
const click = (n: Npc, game: GameApi): void => sound(n, game, 'channel', (s, v) => {
  s.noise(0.05, 4200, 0.7, 0.35 * v, 'highpass');
  s.knock([900, 1700], 0.2 * v, 0.03);
}, 26);
function show(n: Npc, game: GameApi, cell: number, quiet = false): void {
  const k = kits.get(n);
  if (!k || k.cell === cell) return;
  k.cell = cell;
  k.u.uCell.value = cell;
  k.next = 5 + game.rng() * 3;
  if (!quiet) click(n, game);
}
const V = new THREE.Vector3();
const TOP = new THREE.Vector3();
/** The picture goes with him over the screen, and shows as much of itself as there is of him. */
function lay(n: Npc, game: GameApi, u: Chroma): void {
  const cam = game.camera;
  const h = (n.person.look.height ?? 1) * 1.36;
  V.set(n.pos.x, n.room.floorAt(n.pos.x, n.pos.y) + n.lift + n.person.raise, n.pos.y);
  TOP.copy(V).setY(V.y + h);
  V.project(cam);
  TOP.project(cam);
  if (V.z > 1 || TOP.z > 1) {
    u.uBox.value.set(0, 0, 0.6, 1);
    return;
  }
  const half = Math.max(0.05, Math.hypot(TOP.x - V.x, TOP.y - V.y) / 2);
  u.uBox.value.set((V.x + TOP.x) / 2, (V.y + TOP.y) / 2, (half * 0.62) / cam.aspect, half * 1.04);
}

export const daniel: VillainDef = {
  name: STARS.green.name,
  page: '온몸이 초록이라 몸에 딴 데가 비친다. 구름이 뜨면 그 밑에서 나오고, 찬 바람은 반대편으로 피한다. 안 보일 때는 발소리를 듣고, 나타나는 순간 받아친다',
  style: 'boss',
  busy: true,
  lines: ['오늘의 날씨입니다', '뒤에 뭐가 보이세요'],
  arm: { hp: 38, guard: true, ring: 3.2, sight: 14, soft: 0.5 },
  look: {
    skin: '#f0c8a4', outfit: 'casual', top: GREEN, sleeves: GREEN, bottom: GREEN, hood: GREEN, hairStyle: 'bald', hair: '#2b2624', shoes: GREEN, gloves: GREEN, height: 1.1, width: 1.02,
    wear: (t) => {
      // the microphone of a studio
      t.put('chest', shape('dnMic', () => new THREE.CapsuleGeometry(0.013, 0.03, 4, 8)), '#1b1c22', 0.06, 1.0, t.front(0.19));
      t.put('chest', shape('dnWire', () => new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6)), '#1b1c22', 0.07, 0.87, t.front(0.212), { r: [0, 0, 0.08] });
      t.put('hip', shape('dnPack', () => new THREE.BoxGeometry(0.07, 0.1, 0.04)), '#1b1c22', 0.1, 0.66, t.front(-0.19));
    },
  },
  dress: (n) => {
    // a coat of his own: on the one that everybody wears, they would all show the weather, and vanish with him
    const coat = toyMaterial({ puppet: true });
    const u = chroma(coat, places());
    n.person.skin.material = coat;
    const rod = grip(n, 'R', makeProp('pointer'), 0);
    kits.set(n, { u, rod, cell: 0, next: 4 });
    poses(n, (p, t, k) => {
      // here you see, and over here
      const w = Math.sin(t * 1.3);
      hand(p, 'L', k, 0.36, 1.05 + w * 0.1, 0.22, [1, -0.2, 0]);
      hand(p, 'R', k, -0.24, 0.92, 0.32);
      p.to('chest', k, 0.02, 0.18 + w * 0.12, 0);
      p.to('head', k, 0, -0.18 - w * 0.12, 0.05);
    }, {
      point: (p, _, u0, s) => {
        if (s === 0) {
          p.to('chest', 1, -0.1 * u0, 0.55 * u0, 0);
          hand(p, 'R', 1, -0.36, 1.2, 0.2 - 0.3 * u0, [-1, 0.2, -0.5]);
        } else {
          p.to('chest', 1, 0.4, -0.35, 0);
          hand(p, 'R', 1, -0.05, 1.05, 0.47);
          foot(p, 'R', 1, -0.12, 0.08, 0.3);
        }
        hand(p, 'L', 1, 0.36, 0.86, -0.1, [1, 0, -1]);
      },
      weather: (p, t, u0, s) => {
        const q = s > 0 ? 1 : u0;
        const w = s > 0 ? Math.sin(t * 9) * 0.12 : 0;
        hand(p, 'R', 1, -0.2 + w, 0.95 + 0.5 * q, 0.3);
        hand(p, 'L', 1, 0.42, 1.1, 0.2, [1, 0, 0]);
        p.to('head', 1, -0.3 * q, 0, 0);
      },
      front: (p, _, u0, s) => {
        // the back of the hand from one side of the country to the other
        const q = s === 0 ? -u0 : -1 + s * 2;
        hand(p, 'L', 1, 0.1 - q * 0.36, 1.12, 0.36, [1, 0, 0]);
        hand(p, 'R', 1, -0.1 - q * 0.36, 1.02, 0.36, [-1, 0, 0]);
        p.to('chest', 1, 0.05, -q * 0.6, 0);
      },
      vanish: (p, _, u0, s) => {
        // looks for the button
        const q = s > 0 ? 1 : u0;
        hand(p, 'R', 1, -0.12, 0.88 + 0.1 * q, 0.36);
        hand(p, 'L', 1, 0.14, 0.92, 0.36);
        p.to('head', 1, 0.4 * (1 - s), 0, 0);
      },
      sneak: (p, _, u0, s) => {
        hand(p, 'L', 1, 0.2, s > 0 ? 1.0 : 1.36, s > 0 ? 0.47 : 0.1);
        hand(p, 'R', 1, -0.2, s > 0 ? 1.0 : 1.36, s > 0 ? 0.47 : 0.1);
        p.to('chest', 1, s > 0 ? 0.5 : -0.3 * u0, 0, 0);
      },
    }, (p, t) => {
      p.to('chest', 1, 0.3, Math.sin(t * 2.2) * 0.2, 0);
      p.to('head', 1, 0.3, 0, 0);
      hand(p, 'L', 1, 0.14, 0.8, 0.33);
      hand(p, 'R', 1, -0.14, 0.8, 0.33);
    });
  },
  tick: (n, game, dt) => {
    const k = kits.get(n);
    const f = n.f;
    if (!k || !f) return;
    lay(n, game, k.u);
    if (f.state === 'ko') return;
    if (f.awake) game.boss(STARS.green.name, Math.max(0.012, f.hp / f.max));
    const gone = at(n, 'vanish', 'strike') ? 1 : at(n, 'vanish') ? Math.max(0, n.person.windup - 0.4) : at(n, 'sneak') ? Math.max(0, 1 - n.person.windup * 2.6) : 0;
    const u = k.u.uGhost;
    u.value += (gone - u.value) * (1 - Math.exp(-dt * 14));
    if (u.value < 0.02) u.value = 0;
    k.rod.obj.visible = u.value < 0.5;
    // which picture is on
    if (f.state === 'recover' || f.state === 'stagger') show(n, game, CELL.bars);
    else if (at(n, 'weather')) show(n, game, CELL.storm);
    else if (at(n, 'front')) show(n, game, CELL.snow);
    else if (f.awake) {
      k.next -= dt;
      if (k.next < 0 || k.cell === CELL.bars || k.cell === CELL.storm || k.cell === CELL.snow) show(n, game, pick(game, [CELL.beach, CELL.space, CELL.map].filter((c) => c !== k.cell)));
    }
    if (at(n, 'point')) aimGrip(k.rod, dt, 0, f.state === 'wind' ? 0.6 : 0, 1, 26);
    else if (at(n, 'weather')) aimGrip(k.rod, dt, 0, 1, 0.2, 18);
    else aimGrip(k.rod, dt, -0.62, 0.7, 0.3, 10);
  },
  brain: (n, game, dt, d) => {
    if (!n.f!.awake) return false;
    const p = part(n);
    if (choose(n, game, d, [['point', 2, 0, 2.7], ['weather', 1.7, 0, 11], ['front', 1.5, 1.2, 12], ['vanish', p > 1 ? 1.8 : 0.7, 1.4, 9]])) return true;
    prowl(n, game, dt, d, 2, 4.2, 2.1);
    return true;
  },
  moves: (n, game) => [
    blow(n, game, { id: 'point', dmg: 11, reach: 2.4, step: 2.8, word: '콕', wind: 0.72, start: () => game.say(n, pick(game, ['여기 보시면', '이쪽입니다']), 1, 'loud') }),
    rain(n, game, {
      id: 'weather', dmg: 12, count: () => 2 + part(n), every: 0.62, sec: 1.05, r: 0.9, wind: 0.8,
      start: () => game.say(n, pick(game, ['곳곳에 비가 오겠습니다', '벼락에 주의하세요']), 1.5, 'loud'),
      fall: (x, z) => {
        const c = stand(n, game, makeProp('stormCloud'), x, 1.95, z, 1.4);
        c.scale.setScalar(0.1);
        return (q) => {
          c.scale.setScalar(0.35 + 0.75 * Math.min(1, q * 2.2));
          c.position.x = x + (q > 0.6 ? (game.rng() - 0.5) * 0.05 : 0);
          if (game.rng() < 0.35) game.fight.motes.puff(x + (game.rng() - 0.5) * 0.5, 1.75, z + (game.rng() - 0.5) * 0.5, { vy: -3, life: 0.5, size: 0.035, color: '#a9d2ff', g: 6 });
        };
      },
      land: (x, z) => {
        const b = stand(n, game, makeProp('bolt'), x, 0, z, 0.16);
        b.rotation.y = game.camYaw + Math.PI;
        game.fx.flash(0.28, 80, '#fff8c0');
        game.feel.addTrauma(0.2);
        puffs(game, new THREE.Vector3(x, 0.1, z), 7, ['#fff04a', '#ffffff'], { v: 2.2, up: 2, size: 0.05, life: 0.4 });
        sound(n, game, 'thunder', (s, v) => {
          s.noise(0.05, 5200, 0.6, 0.6 * v, 'highpass');
          s.noise(0.6, 240, 0.7, 0.8 * v, 'lowpass', 0.03, 70);
          s.knock([90, 160], 0.5 * v, 0.2);
        }, 26);
      },
    }),
    {
      // on whose side of the aisle? On the player's
      id: 'front', ask: 'side', area: { shape: 'lane', r: 13, w: 0.62 }, wind: 1.05, strike: 0.85, recover: 1.0, cool: [0.9, 1.7], near: 0, far: 12, still: true,
      start: () => {
        const f = n.f!;
        f.dx = Math.sign(game.player.pos.x - n.pos.x) || 1;
        f.dz = 0;
        n.yaw = Math.atan2(f.dx, 0);
        n.data.z = n.pos.y;
        n.pos.y = THREE.MathUtils.clamp(game.player.pos.y, n.room.minZ + 0.4, n.room.maxZ - 0.4);
        game.say(n, pick(game, ['찬 공기가 내려옵니다', '체감 온도 영하 12도']), 1.5, 'loud');
      },
      act: (_, q, dt, first) => {
        const f = n.f!;
        if (first) sound(n, game, 'coldFront', (s, v) => {
          s.noise(0.9, 700, 0.6, 0.6 * v, 'bandpass', 0, 2600);
          s.sweep(0.9, 500, 1500, 3, 0.2 * v);
        }, 30);
        for (let i = 0; i < 3; i += 1) game.fight.motes.puff(n.pos.x + f.dx * (0.6 + game.rng() * 3), 0.2 + game.rng() * 1.5, n.pos.y + (game.rng() - 0.5) * 1.1, { vx: f.dx * (9 + game.rng() * 5), vy: (game.rng() - 0.5) * 0.6, life: 0.9, size: 0.05 + game.rng() * 0.07, color: i ? '#ffffff' : '#bfe2ff', drag: 0.4 });
        // it takes a moment to get there
        const far = q * 16;
        if (Math.abs(game.player.pos.x - n.pos.x) < far && game.fight.tryHit(n, 13, 12, 9, { round: false, high: 1.7 })) {
          game.fx.pop('으 추워', game.headPos(null), 'hit', 1.05);
          game.fight.screen.fog(0.75, '225,240,255');
        }
        void dt;
      },
    },
    {
      id: 'vanish', ask: 'hit', area: null, silent: true, wind: 0.85, strike: 2.0, recover: 0.4, cool: [0.6, 1.2], near: 0, far: 10,
      start: () => {
        game.say(n, pick(game, ['잠시 화면이 고르지 못합니다', '어 이 버튼 아닌데']), 1.6, 'loud');
        click(n, game);
      },
      act: (_, q, dt, first) => {
        const { fight, player } = game;
        if (first) {
          puffs(game, spot(n, 0, 0.9, 0), 12, ['#7dffa0', '#ffffff'], { v: 1.4, g: 1, size: 0.06 });
          sound(n, game, 'zipOff', (s, v) => s.sweep(0.35, 3000, 200, 3, 0.4 * v));
          n.data.side = game.rng() < 0.5 ? 1 : -1;
          n.data.step = 0;
        }
        // to a place in front of the player, a little to one side
        const yaw = game.camYaw + n.data.side * 0.42;
        const x = player.pos.x + Math.sin(yaw) * 1.7;
        const z = THREE.MathUtils.clamp(player.pos.y + Math.cos(yaw) * 1.7, n.room.minZ + 0.45, n.room.maxZ - 0.45);
        const dx = x - n.pos.x;
        const dz = z - n.pos.y;
        const d = Math.hypot(dx, dz);
        const v = Math.min(d, 4.6 * dt);
        if (d > 0.02) n.pos.set(n.pos.x + (dx / d) * v, n.pos.y + (dz / d) * v);
        n.data.step -= dt;
        if (n.data.step < 0) {
          n.data.step = 0.2;
          n.data.left = 1 - (n.data.left ?? 0);
          game.fx.landDust(spot(n, n.data.left ? 0.12 : -0.12, 0.04, 0), 4, 1.5);
          sound(n, game, 'steps', (s, v2) => s.knock([150, 240], 0.55 * v2, 0.05), 14);
          if (game.rng() < 0.4) game.fight.motes.icon('spark', n.pos.x, 0.8 + game.rng() * 0.7, n.pos.y, { life: 0.3, size: 0.16, color: '#a9ffc0' });
        }
        fight.aimAt(n, dt, 20);
        return q > 0.35 && d < 0.35;
      },
      next: () => 'sneak',
    },
    { ...blow(n, game, { id: 'sneak', dmg: 13, reach: 2.2, step: 2.6, word: '까꿍', wind: 0.78, recover: 1.1, want: () => 0, start: () => {
      game.say(n, '다시 연결됐습니다', 1, 'loud');
      click(n, game);
    } }) },
  ],
  onKo: (n, game) => {
    const k = kits.get(n);
    game.boss('', null);
    if (!k) return;
    k.u.uGhost.value = 0;
    k.rod.obj.visible = true;
    show(n, game, CELL.bars, true);
    loseGrip(n, game, k.rod, { up: 4, away: 2, stay: 14 });
    // 삐
    game.audio.synth('testTone', (s) => s.tone(1000, 2.6, 'sine', 0.07));
  },
};

export const danielShow: Show = {
  *pics(s) {
    const { n, game } = s;
    show(n, game, CELL.beach, true);
    sound(n, game, 'surf', (e) => {
      e.noise(1.6, 500, 0.5, 0.35, 'lowpass', 0, 1200);
      e.tone(1500, 0.16, 'triangle', 0.07, 1050, 0.5);
      e.tone(1600, 0.2, 'triangle', 0.07, 1000, 0.74);
    }, 40);
    // the sea, a palm, warm sand
    yield* see(s, 1.5, [[0.05, 0.78, 0.86], [0, 0.72, 0], 34], [[0.0, 0.8, 1.0], [0, 0.76, 0], 40], undefined, [0, 0]);
    // no: a man
    show(n, game, CELL.space);
    yield* see(s, 1.1, [[0.35, 1.0, 1.7], [0, 1.05, 0], 40], [[0.3, 1.02, 1.62], [0, 1.08, 0], 37]);
    show(n, game, CELL.map);
    game.say(n, '내일은 곳곳에 비', 1.3, 'loud');
    yield* see(s, 1.15, [[-0.5, 0.95, 1.75], [0, 1.08, 0], 42], [[-0.36, 1.0, 1.62], [0, 1.12, 0], 38]);
  },
  hero: (s) => {
    show(s.n, s.game, CELL.beach);
    return tall(s, { h: 0.4, look: 1.14 });
  },
  duel: {
    gap: 0.94, last: '내일도 이 시간에 뵙겠습니다', finish: ['jump', 'throw'],
    hold: (_, q) => shove(q, 1.0, 0.18),
    won: (s) => {
      show(s.n, s.game, CELL.bars);
      puffs(s.game, spot(s.n, 0, 1, 0.4), 14, ['#7dffa0', '#28c8cc', '#c832c4', '#d8d22a'], { v: 2.2, up: 2, size: 0.05 });
    },
    out: (s) => show(s.n, s.game, CELL.bars),
  },
  praise: ['날씨 끝났어요?', '방금 바다 보였는데', '우산 챙겨야겠다'],
  tug: (n, game, q) => {
    show(n, game, Math.floor(q * 17) % 6, true);
    sound(n, game, 'staticTug', (s) => s.noise(0.05, 2600 + q * 2600, 0.8, 0.22, 'highpass'));
  },
};
