import * as THREE from 'three';
import type { Npc } from '../entities/Npc';

/** What is left of everybody who is after the player, over their heads: one notch per plain blow. The boss has the long one on top. */
interface Bar {
  readonly el: HTMLElement;
  readonly fill: HTMLElement;
  /** What the last blow took: it stays pale for a moment. */
  readonly lost: HTMLElement;
  /** How strong they are, on the endless train. */
  readonly belt: HTMLElement;
  n: Npc | null;
  hp: number;
  max: number;
  slow: number;
  hold: number;
  seen: number;
  x: number;
  y: number;
}
const MOST = 6;
const FAR = 9;

export class HpBars {
  private readonly bars: Bar[] = [];
  private readonly v = new THREE.Vector3();
  private readonly near: Npc[] = [];

  constructor(layer: HTMLElement) {
    for (let i = 0; i < MOST; i += 1) {
      const el = document.createElement('div');
      el.className = 'hp';
      el.style.display = 'none';
      const lost = document.createElement('i');
      lost.className = 'hp-lost';
      const fill = document.createElement('i');
      fill.className = 'hp-fill';
      const belt = document.createElement('em');
      el.append(lost, fill, belt);
      layer.append(el);
      this.bars.push({ el, fill, lost, belt, n: null, hp: 0, max: 0, slow: 0, hold: 0, seen: 0, x: 0, y: 0 });
    }
  }

  clear(): void {
    for (const b of this.bars) this.drop(b);
  }

  private drop(b: Bar): void {
    b.n = null;
    b.el.style.display = 'none';
  }

  /** Where the top of the bar over this head is on the screen, for the name above it. */
  top(n: Npc): number | null {
    const b = this.bars.find((q) => q.n === n);
    return b && b.el.style.display !== 'none' ? b.y - 6 : null;
  }

  update(dt: number, npcs: readonly Npc[], wants: (n: Npc) => boolean, me: THREE.Vector2, head: (n: Npc) => THREE.Vector3, camera: THREE.Camera, w: number, h: number): void {
    this.near.length = 0;
    for (const n of npcs) {
      const f = n.f;
      if (!f || f.guard || f.style === 'boss' || f.max > 90 || n.state === 'gone') continue;
      if (f.state === 'ko' || (!f.awake && f.hp >= f.max) || !wants(n)) continue;
      if (n.pos.distanceTo(me) < FAR) this.near.push(n);
    }
    this.near.sort((a, b) => a.pos.distanceToSquared(me) - b.pos.distanceToSquared(me));
    this.near.length = Math.min(this.near.length, MOST);
    for (const b of this.bars) {
      if (!b.n || this.near.includes(b.n)) continue;
      // the last blow is still to be seen running out
      if (b.n.f?.state === 'ko' && b.hold > -0.25) continue;
      this.drop(b);
    }
    for (const n of this.near) {
      if (this.bars.some((b) => b.n === n)) continue;
      const b = this.bars.find((q) => !q.n);
      if (!b) break;
      const f = n.f!;
      b.n = n;
      b.hp = f.hp;
      b.max = f.max;
      b.slow = f.max;
      b.hold = 0.3;
      b.el.style.width = `${Math.round(THREE.MathUtils.clamp(30 + f.max * 9, 58, 110))}px`;
      b.el.style.setProperty('--n', String(Math.max(1, Math.round(f.max))));
      b.belt.hidden = f.lv === 0;
      if (f.lv > 0) {
        b.belt.textContent = String(f.lv);
        b.belt.dataset.belt = String(Math.min(3, Math.floor((f.lv - 1) / 4)));
      }
      b.seen = -1;
    }
    for (const b of this.bars) {
      const { n } = b;
      if (!n) continue;
      const hp = n.f?.state === 'ko' ? 0 : Math.max(0, n.f?.hp ?? 0);
      if (hp < b.hp - 0.01) b.hold = 0.3;
      b.hp = hp;
      b.hold -= dt;
      if (b.hold < 0) b.slow += (hp - b.slow) * (1 - Math.exp(-dt * 12));
      const p = this.v.copy(head(n));
      p.y += 0.3;
      p.project(camera);
      const off = p.z > 1 || Math.abs(p.x) > 1.05 || p.y < -1;
      b.el.style.display = off ? 'none' : '';
      if (off) continue;
      b.x = (p.x * 0.5 + 0.5) * w;
      b.y = Math.max(Math.min(100, h * 0.15), (-p.y * 0.5 + 0.5) * h);
      const far = me.distanceTo(n.pos);
      b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) translate(-50%, -50%) scale(${(THREE.MathUtils.clamp(3.6 / Math.max(1, far), 0.62, 1) * THREE.MathUtils.clamp(h / 720, 1, 1.4)).toFixed(2)})`;
      b.fill.style.transform = `scaleX(${(hp / b.max).toFixed(3)})`;
      b.lost.style.transform = `scaleX(${(Math.max(hp, b.slow) / b.max).toFixed(3)})`;
    }
  }
}
