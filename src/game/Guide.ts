import * as THREE from 'three';
import type { Way } from './zone';

/** Another place, not the same one a little further on. */
const JUMP = 2.6;
const FAR = 13;

/**
 * For somebody who does not see where to go. After a few seconds of walking about without getting any nearer an
 * arrow stands over the next place, or at the edge of the picture when that is behind them. Gone again as soon
 * as they are on their way; whoever plays on never sees it.
 */
export class Guide {
  /** Where to: filled in by the zone (or by the nearest one still in the way). */
  readonly way: Way = { at: new THREE.Vector3(), near: 1.7, id: 0, left: -1, keep: 6 };
  on = false;
  private readonly el: HTMLDivElement;
  private readonly was = new THREE.Vector3(1e9, 0, 0);
  private readonly v = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private id = 0;
  private idle = 0;
  private best = Infinity;
  private from = 0;
  private bob = 0;

  constructor(layer: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'guide';
    this.el.hidden = true;
    this.el.innerHTML = '<svg viewBox="0 0 48 56"><path d="M17 4h14a3 3 0 0 1 3 3v20h9a2.6 2.6 0 0 1 2 4.3L26.2 52.7a3 3 0 0 1-4.4 0L3 31.3A2.6 2.6 0 0 1 5 27h9V7a3 3 0 0 1 3-3z"/></svg>';
    layer.append(this.el);
  }

  reset(): void {
    this.idle = 0;
    this.best = Infinity;
    this.was.x = 1e9;
    this.hide();
  }

  private hide(): void {
    if (!this.on) return;
    this.on = false;
    this.el.hidden = true;
  }

  /**
   * `patience` = seconds without getting nearer before it says anything, 0 = there is nowhere to go right now.
   * `busy` = somebody is at them: this can wait.
   */
  update(dt: number, patience: number, busy: boolean, x: number, z: number, camera: THREE.Camera, w: number, h: number): void {
    if (patience <= 0) {
      this.reset();
      return;
    }
    const { at: to, near, id, left, keep } = this.way;
    const line = Math.hypot(to.x - x, to.z - z);
    const d = left >= 0 ? left : line;
    if (id !== this.id || (left < 0 && this.was.distanceToSquared(to) > JUMP * JUMP)) {
      this.reset();
      this.best = d;
      this.id = id;
    }
    this.was.copy(to);
    if (busy) this.idle = Math.max(0, this.idle - dt * 1.5);
    else if (d < this.best - 0.8) {
      this.best = d;
      this.idle = 0;
    } else this.idle += dt;
    if (!this.on) {
      if (this.idle < patience || d < near) return;
      this.on = true;
      this.from = d;
      this.el.hidden = false;
    } else if (d < near || d < this.from - keep || (busy && this.idle <= 0)) {
      this.idle = 0;
      this.best = d;
      this.hide();
      return;
    }
    this.bob += dt;
    const hop = Math.abs(Math.sin(this.bob * 4.2)) * 13;
    // behind the eyes, or outside a comfortable part of the picture: at the edge, turned that way
    // the end of a long lane is a dot: some way ahead is enough
    const { at } = this;
    at.copy(to);
    if (line > FAR) {
      at.x = x + ((to.x - x) * FAR) / line;
      at.z = z + ((to.z - z) * FAR) / line;
    }
    const v = this.v.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > -0.2;
    const a = Math.atan2(v.x, -v.z);
    const p = this.v.copy(at).project(camera);
    let px = (p.x * 0.5 + 0.5) * w;
    let py = (-p.y * 0.5 + 0.5) * h;
    const out = behind || px < w * 0.08 || px > w * 0.92;
    let turn = 0;
    let k = THREE.MathUtils.clamp(7 / Math.max(line, 1), 0.62, 1.12);
    if (out) {
      px = w * 0.5 + Math.sin(a) * Math.min(w * 0.38, 330);
      py = h * 0.5 - Math.cos(a) * Math.min(h * 0.3, 210);
      turn = a + Math.PI;
      k = 1;
    } else py = THREE.MathUtils.clamp(py, h * 0.2, h * 0.7);
    this.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${turn.toFixed(3)}rad) translateY(${(-hop).toFixed(1)}px) scale(${k.toFixed(2)})`;
  }
}
