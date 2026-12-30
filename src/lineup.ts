// Character lineup for design review: /lineup.html?glance=1&side=1&walk=1&sit=1&close=1&mood=street|bus|subway|sunset
import * as THREE from 'three';
import { Person, type AttackStyle, type PersonLook } from './entities/Person';
import { easeMood, worldToy, type MoodName } from './entities/Toy';
import { installGrade } from './core/Grade';

const P = new URLSearchParams(location.search);
const mood = (P.get('mood') ?? 'street') as MoodName;
const BG: Record<string, string> = { street: '#1c2350', sunset: '#caa7a8', bus: '#5a4a44', subway: '#b9bdc9' };
const canvas = document.getElementById('c') as HTMLCanvasElement;
installGrade();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.CustomToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG[mood]);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(BG[mood]).lerp(new THREE.Color('#ffe2c0'), 0.25) }));
scene.add(floor);
easeMood(worldToy, mood, 1);

const looks: PersonLook[] = [
  { skin: '#f0cba8', top: '#2c3a5c', bottom: '#2a3048', hair: '#2a2221', hairStyle: 'twoblock', outfit: 'suit', height: 1.02, width: 1, tie: '#d04246', darkCircles: true, bag: '#6a4632', lanyard: '#2f6fd1', eyes: 0.62 },
  { skin: '#efc39d', top: '#9a323f', bottom: '#2b2f3a', hair: '#2a2221', hairStyle: 'bob', outfit: 'padding', height: 0.95, width: 1.05, mask: true, earphones: true },
  { skin: '#f6d3b3', top: '#dcc4a0', bottom: '#33405a', hair: '#33261f', hairStyle: 'beanie', hat: '#d8433f', outfit: 'padding', height: 1.0, width: 1.08, phone: true },
  { skin: '#e3b088', top: '#bd8f5e', bottom: '#3a4560', hair: '#4a3222', hairStyle: 'ponytail', outfit: 'coat', height: 0.97, width: 1, scarf: '#2f9a74', glasses: true, eyes: 0.8 },
  { skin: '#d69f76', top: '#44895f', bottom: '#4a6a8f', hair: '#22242f', hairStyle: 'cap', hat: '#2f4a7c', outfit: 'hoodie', height: 1.04, width: 1, backpack: '#c9573f', earphones: true },
  { skin: '#f9dfc6', top: '#e0a52e', bottom: '#2b2f3a', hair: '#74492e', hairStyle: 'long', outfit: 'padding', height: 0.94, width: 1.02, gloves: '#8a1f2a' },
  { skin: '#efc39d', top: '#2f79a8', bottom: '#64523f', hair: '#8f8a86', hairStyle: 'perm', outfit: 'casual', height: 0.93, width: 1.1, glasses: true, bag: '#6a3a3a', eyes: 0.75 },
  { skin: '#e3b088', top: '#26262e', bottom: '#2b2f3a', hair: '#2a2221', hairStyle: 'bald', outfit: 'padding', height: 1.05, width: 1.12, scarf: '#f3bd3c', flushed: true, eyes: 0.6 },
  { skin: '#f7d3b2', top: '#454f72', bottom: '#2f3444', hair: '#2a2221', hairStyle: 'short', outfit: 'uniform', height: 1.02, width: 1.04, apron: '#c9573f' },
  { skin: '#fae0c8', top: '#c44f64', bottom: '#404c6c', hair: '#33261f', hairStyle: 'bun', outfit: 'casual', height: 0.95, width: 0.98, headband: '#d04246' },
];
const attacks: AttackStyle[] = ['shove', 'swing', 'poke', 'charge', 'throw', 'hug', 'kick', 'slam', 'shove', 'swing'];
const people = looks.map((l, i) => {
  const p = new Person(l);
  p.root.position.set((i - (looks.length - 1) / 2) * 0.85, 0, 0);
  scene.add(p.root);
  if (l.phone && P.has('call')) p.phoneUp = true;
  return p;
});
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
const close = P.has('close');
const cx = Number(P.get('cx') ?? (close ? -2.1 : 0));
camera.position.set(cx, close ? 1.5 : 1.4, close ? 2.4 : 8.6);
camera.lookAt(cx, close ? 1.3 : 0.85, 0);
const yaw = Number(P.get('yaw') ?? 0);
const side = P.has('side');
let t = 0;
let last = performance.now();
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  people.forEach((p, i) => {
    if (side) p.root.rotation.y = Math.PI / 2 * (i % 2 ? 1 : -1) * 0.5;
    if (yaw) p.root.rotation.y = yaw;
    if (P.has('glance') && i > 0) {
      // 흘깃보기: the head stays, the pupils slide toward the camera, brows worry
      const toCam = Math.atan2(camera.position.x - p.root.position.x, camera.position.z) - p.root.rotation.y;
      p.gaze.set(Math.max(-1, Math.min(1, Math.sin(toCam) * 2.2 + (i % 2 ? 0.75 : -0.75))), i % 3 === 0 ? -0.3 : 0.15);
      p.worry = 0.9;
      p.sweatAmount = i % 2 ? 0.8 : 0;
      p.headTurn = i % 3 === 0 ? (i % 2 ? 0.3 : -0.3) : 0;
    }
    if (P.has('walk')) { p.walkAmount = 1; p.walkPhase = 1.2 + i * 0.9 + t * (P.has('still') ? 0 : 5); }
    if (P.has('run')) { p.walkAmount = 1; p.run = 1; p.walkPhase = 1.2 + i * 0.9 + t * (P.has('still') ? 0 : 9); }
    if (P.has('sit')) p.sitting = i % 2 === 0;
    if (P.has('strap')) p.strap = i % 2;
    if (P.has('pockets')) p.pockets = i % 2;
    if (P.has('arms') && i % 2 === 1) p.armsUp = 1;
    if (P.has('hold') && i % 2 === 1) p.holdHead = 1;
    if (P.has('splay')) p.splay = 1;
    if (P.has('windup')) { p.attack = attacks[i]; p.windup = 1; p.strike = 0; }
    if (P.has('strike')) { p.attack = attacks[i]; p.windup = 1; p.strike = 1; }
    p.animate(dt, t, 0.5);
  });
  renderer.render(scene, camera);
  const w = window as unknown as { __frame?: number; __info?: unknown };
  w.__info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, verts: people.map((p) => p.skin.geometry.attributes.position.count) };
  w.__frame = (w.__frame ?? 0) + 1;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
