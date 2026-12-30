import * as THREE from 'three';
import { halo, paintSign } from '../../world/Baked';
import { ink } from '../../game/cast/alley';
import { MIRRORED } from '../../world/AlleyWorld';

/**
 * What a singing place has around whoever sings: two screens with the words, a ball of mirrors with its spots
 * all over the square, and three beams that move with the beat.
 */
const W = 288;
const H = 168;
export type ScreenMode = 'dark' | 'idle' | 'title' | 'sing' | 'gap' | 'roll' | 'score' | 'extra';

export class Stage {
  readonly group = new THREE.Group();
  private readonly g: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;
  private readonly ball: THREE.Mesh;
  private readonly spots: THREE.InstancedMesh;
  private readonly beams: THREE.Mesh[] = [];
  private readonly rays: { a: number; e: number; c: THREE.Color; s: number }[] = [];
  private drawn = '';
  mode: ScreenMode = 'idle';
  title = '';
  words: string[] = [];
  score = 0;
  note = '';
  /** 0 = dark, 1 = the show is on. */
  light = 0;
  want = 0;
  /** One white lamp on whoever stands at `on`, 0..1. */
  solo = 0;
  readonly on = new THREE.Vector3();
  private spin = 0;

  constructor(private readonly at: { x: number; z: number; y: number }) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, fog: false });
    const back = new THREE.MeshBasicMaterial({ color: '#0b0a12' });
    for (const s of [-1, 1]) {
      const frame = new THREE.Group();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.69), mat);
      m.position.z = 0.05;
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.04, 1.83, 0.08), back);
      frame.add(b, m);
      frame.position.set(at.x + 0.35, 3.02, at.z + s * 3.5);
      frame.rotation.y = -Math.PI / 2 + s * 0.24;
      this.group.add(frame);
    }
    // ---- the ball
    const geo = new THREE.SphereGeometry(0.42, 22, 14);
    const tc = document.createElement('canvas');
    tc.width = 176;
    tc.height = 112;
    const g = tc.getContext('2d')!;
    for (let y = 0; y < 14; y += 1) for (let x = 0; x < 22; x += 1) {
      const k = ((x * 37 + y * 91) % 17) / 17;
      g.fillStyle = k > 0.82 ? '#ffffff' : k > 0.6 ? '#ffc6ee' : k > 0.42 ? '#a8ecff' : k > 0.2 ? '#8f86b8' : '#454064';
      g.fillRect(x * 8, y * 8, 7, 7);
    }
    const bt = new THREE.CanvasTexture(tc);
    bt.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bt, fog: false }));
    this.ball.position.set(at.x, at.y, at.z);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 5), back);
    wire.position.y = 1.05;
    this.ball.add(wire);
    this.group.add(this.ball);
    // ---- its spots on the ground
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const n = 46;
    this.spots = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ map: halo(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n);
    // (with colours from the start: the shader for them is another one, and it is linked behind the title)
    for (let i = 0; i < this.spots.count; i += 1) this.spots.setColorAt(i, WHITE);
    this.spots.frustumCulled = false;
    this.spots.renderOrder = -4;
    const col = ['#ff5fb8', '#5fe0ff', '#ffd34a', '#b08aff', '#ffffff'];
    let r = 5;
    const rnd = (): number => {
      r = (r * 16807) % 2147483647;
      return r / 2147483647;
    };
    for (let i = 0; i < n; i += 1) this.rays.push({ a: rnd() * Math.PI * 2, e: 0.22 + rnd() * 0.95, c: new THREE.Color(col[i % 5]), s: 0.7 + rnd() * 0.7 });
    this.group.add(this.spots);
    // ---- beams from the bridge
    const cone = new THREE.CylinderGeometry(0.1, 0.95, 5.2, 18, 1, true).translate(0, -2.6, 0);
    const p = cone.attributes.position;
    const cc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) {
      const k = Math.max(0, 1 + p.getY(i) / 5.2) ** 1.5;
      cc.set([k, k, k], i * 3);
    }
    cone.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    for (const [i, color] of ['#ff5fb8', '#ffe07a', '#5fe0ff'].entries()) {
      const b = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      b.position.set(at.x + 0.05, 4.8, at.z + (i - 1) * 2.6);
      b.renderOrder = 4;
      this.beams.push(b);
      this.group.add(b);
    }
    this.group.traverse((o) => {
      if (o !== this.spots) o.layers.enable(MIRRORED);
    });
  }

  /** `eye` = the camera: a beam one stands in must not paint the whole view. */
  update(dt: number, beat: number, see: boolean, eye: THREE.Vector3): void {
    this.group.visible = see;
    if (!see) return;
    this.light += (this.want - this.light) * (1 - Math.exp(-dt * 3.5));
    this.spin += dt * 0.55 * (0.3 + this.light);
    this.ball.rotation.y = this.spin;
    const pulse = 0.72 + 0.28 * Math.max(0, 1 - (beat % 1) * 2.4);
    const b = this.at;
    this.rays.forEach((q, i) => {
      const a = q.a + this.spin;
      const d = Math.min(24, this.at.y / Math.tan(q.e));
      const x = b.x + Math.sin(a) * d;
      const z = b.z + Math.cos(a) * d;
      const inside = x > 126.4 && x < 149.8 && z > 36.4 && z < 54.6 ? 1 : 0;
      const on = x > 144.2 && z > 38.4 && z < 48 ? 0.44 : 0.025;
      const s = q.s * (0.5 + d * 0.09) * inside * (this.light > 0.03 ? 1 : 0);
      M.makeScale(s, 1, s * 1.3);
      M.setPosition(x, on, z);
      this.spots.setMatrixAt(i, M);
      this.spots.setColorAt(i, C.copy(q.c).multiplyScalar(this.light * 0.85 * pulse));
    });
    this.spots.instanceMatrix.needsUpdate = true;
    if (this.spots.instanceColor) this.spots.instanceColor.needsUpdate = true;
    for (const [i, m] of this.beams.entries()) {
      m.rotation.set(Math.sin(beat * 0.785 + i * 2.1) * 0.42, 0, 0.32 + Math.sin(beat * 0.39 + i) * 0.22);
      // how far the eyes are from its middle, 0 = in it
      T.set(0, -1, 0).applyQuaternion(m.quaternion);
      const along = THREE.MathUtils.clamp(D.copy(eye).sub(m.position).dot(T), 0, 5.2);
      const out = D.addScaledVector(T, -along).length() - (0.1 + along * 0.164);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.34 * this.light * pulse * THREE.MathUtils.smoothstep(out, 0.05, 1.5);
    }
    if (this.solo > 0.01) {
      // the middle one goes white and stays on them
      const m = this.beams[1];
      const c = m.material as THREE.MeshBasicMaterial;
      c.color.copy(GOLD).lerp(WHITE, this.solo);
      c.opacity = Math.max(c.opacity, 0.55 * this.solo);
      m.quaternion.setFromUnitVectors(DOWN, T.copy(this.on).sub(m.position).normalize());
      M.makeScale(2.5 * this.solo, 1, 2.5 * this.solo);
      M.setPosition(this.on.x, 0.445, this.on.z);
      this.spots.setMatrixAt(0, M);
      this.spots.setColorAt(0, C.copy(WHITE).multiplyScalar(0.9 * this.solo));
    }
    this.paint(beat);
  }

  private paint(beat: number): void {
    const { g, mode } = this;
    // two bars per line
    const line = Math.floor(beat / 8) % Math.max(1, this.words.length);
    const q = mode === 'sing' ? Math.floor(((beat % 8) / 8) * 20) : mode === 'gap' || mode === 'roll' ? Math.floor(beat * 2) % 4 : 0;
    const key = `${mode}${this.title}${line}${q}${this.score}${this.note}`;
    if (key === this.drawn) return;
    this.drawn = key;
    // somewhere far away that has nothing to do with the song
    const sky = g.createLinearGradient(0, 0, 0, H);
    if (mode === 'dark') {
      g.fillStyle = '#07060c';
      g.fillRect(0, 0, W, H);
      this.tex.needsUpdate = true;
      return;
    }
    const p: Record<ScreenMode, [string, string]> = { dark: ['#000000', '#000000'], idle: ['#141a3c', '#3a2358'], title: ['#1f3f8f', '#6a3a9a'], sing: ['#123a7a', '#d8628a'], gap: ['#123a7a', '#d8628a'], roll: ['#1a1030', '#4a1a5a'], score: ['#7a1fa0', '#ff5f8f'], extra: ['#0f6a5a', '#f0b93a'] };
    sky.addColorStop(0, p[mode][0]);
    sky.addColorStop(1, p[mode][1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    if (mode === 'sing' || mode === 'gap' || mode === 'title') {
      g.fillStyle = '#ffe9b8';
      g.beginPath();
      g.arc(222, 46, 17, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(20,20,60,.55)';
      g.beginPath();
      g.moveTo(0, 118);
      for (const [x, y] of [[36, 84], [70, 104], [112, 66], [156, 106], [198, 82], [240, 108], [288, 78]]) g.lineTo(x, y);
      g.lineTo(W, H);
      g.lineTo(0, H);
      g.fill();
    }
    const text = (t: string, y: number, h: number, color: string, w = W - 16, x = 8): void => paintSign(g, x, y, w, h, t, ink('rgba(0,0,0,0)', color, { pad: 0.02 }));
    const both = (t: string, y: number, h: number, k: number): void => {
      // what is still to come in white, what has been sung in colour
      text(t, y, h, '#0b1030');
      g.save();
      g.translate(-2, -2);
      text(t, y, h, '#ffffff');
      g.beginPath();
      g.rect(0, y - 4, W * k, h + 8);
      g.clip();
      text(t, y, h, '#ffd23f');
      g.restore();
    };
    if (mode === 'idle') {
      text('별밤 노래방', 30, 52, '#ff9ede');
      text('예약 12곡', 96, 34, '#ffe07a');
    } else if (mode === 'title') {
      text(this.title, 44, 54, '#ffffff');
      text(this.note, 108, 30, '#ffe07a');
    } else if (mode === 'sing') {
      both(this.words[line] ?? '', 88, 32, q / 19);
      text(this.words[(line + 1) % this.words.length] ?? '', 126, 24, 'rgba(255,255,255,.72)');
    } else if (mode === 'gap') {
      text('간주 중', 84, 44, '#ffffff');
      text(['♪', '♪ ♪', '♪ ♪ ♪', '♪ ♪ ♪ ♪'][q], 132, 26, '#ffd23f');
    } else if (mode === 'roll') {
      text('점수는', 26, 40, '#ffffff');
      text(`${[37, 81, 64, 92][q]}`, 70, 86, '#ffd23f');
    } else if (mode === 'score') {
      text(`${this.score}점`, 18, 96, '#fff3c0');
      text(this.note, 122, 32, '#ffffff');
    } else {
      text('서비스 60분', 26, 70, '#ffffff');
      text('한 곡 더 부르세요', 112, 34, '#23264a');
    }
    this.tex.needsUpdate = true;
  }
}
const M = new THREE.Matrix4();
const C = new THREE.Color();
const T = new THREE.Vector3();
const D = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const WHITE = new THREE.Color('#fff6e0');
const GOLD = new THREE.Color('#ffe07a');
