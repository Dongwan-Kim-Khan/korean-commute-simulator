import * as THREE from 'three';
import type { Box2, Room } from '../../world/Rooms';

const C = 0.4;
const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] as const;

/** Ways round the furniture: squares of 40 cm, the shortest way with a little distaste for tight places. */
export class Grid {
  private readonly w: number;
  private readonly h: number;
  private readonly open: Uint8Array;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;

  constructor(private readonly room: Room, blocked: readonly Box2[], pad = 0.33) {
    this.w = Math.ceil((room.maxX - room.minX) / C);
    this.h = Math.ceil((room.maxZ - room.minZ) / C);
    this.open = new Uint8Array(this.w * this.h);
    this.cost = new Float32Array(this.w * this.h);
    this.from = new Int32Array(this.w * this.h);
    for (let j = 0; j < this.h; j += 1) {
      for (let i = 0; i < this.w; i += 1) {
        const x = room.minX + (i + 0.5) * C;
        const z = room.minZ + (j + 0.5) * C;
        const wall = x < room.minX + pad || x > room.maxX - pad || z < room.minZ + pad || z > room.maxZ - pad;
        const hit = wall || blocked.some((b) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad);
        this.open[j * this.w + i] = hit ? 0 : 1;
      }
    }
  }

  private at(x: number, z: number): number {
    const i = THREE.MathUtils.clamp(Math.floor((x - this.room.minX) / C), 0, this.w - 1);
    const j = THREE.MathUtils.clamp(Math.floor((z - this.room.minZ) / C), 0, this.h - 1);
    return j * this.w + i;
  }

  free(x: number, z: number): boolean {
    return this.open[this.at(x, z)] === 1;
  }

  /** The nearest square one can stand on. */
  private near(x: number, z: number): number {
    const c = this.at(x, z);
    if (this.open[c]) return c;
    const ci = c % this.w;
    const cj = Math.floor(c / this.w);
    let best = c;
    let bd = Infinity;
    for (let r = 1; r < 9; r += 1) {
      for (let j = Math.max(0, cj - r); j <= Math.min(this.h - 1, cj + r); j += 1) {
        for (let i = Math.max(0, ci - r); i <= Math.min(this.w - 1, ci + r); i += 1) {
          const k = j * this.w + i;
          const d = (i - ci) ** 2 + (j - cj) ** 2;
          if (this.open[k] && d < bd) {
            bd = d;
            best = k;
          }
        }
      }
      if (bd < Infinity) break;
    }
    return best;
  }

  private spot(k: number): THREE.Vector2 {
    return new THREE.Vector2(this.room.minX + ((k % this.w) + 0.5) * C, this.room.minZ + (Math.floor(k / this.w) + 0.5) * C);
  }

  /** Nothing in the way on a straight line? */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.18);
    for (let i = 0; i <= n; i += 1) if (!this.free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
    return true;
  }

  /** Corners of the way from a to b (without a); the last one is as near to b as feet can get. */
  path(ax: number, az: number, bx: number, bz: number): THREE.Vector2[] {
    const s = this.near(ax, az);
    const e = this.near(bx, bz);
    const { w, h, open, cost, from } = this;
    cost.fill(Infinity);
    from.fill(-1);
    // backwards from the goal, so the way can be read off from the start
    cost[e] = 0;
    const heap: number[] = [e];
    const key = new Map<number, number>([[e, 0]]);
    const ei = s % w;
    const ej = Math.floor(s / w);
    const less = (a: number, b: number): boolean => key.get(a)! < key.get(b)!;
    const push = (k: number): void => {
      heap.push(k);
      let c = heap.length - 1;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (!less(heap[c], heap[p])) break;
        [heap[c], heap[p]] = [heap[p], heap[c]];
        c = p;
      }
    };
    const pop = (): number => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let c = 0;
        for (;;) {
          const l = c * 2 + 1;
          const r = l + 1;
          let m = c;
          if (l < heap.length && less(heap[l], heap[m])) m = l;
          if (r < heap.length && less(heap[r], heap[m])) m = r;
          if (m === c) break;
          [heap[c], heap[m]] = [heap[m], heap[c]];
          c = m;
        }
      }
      return top;
    };
    const done = new Uint8Array(w * h);
    while (heap.length > 0) {
      const k = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (k === s) break;
      const i = k % w;
      const j = Math.floor(k / w);
      for (const [di, dj, d] of N8) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const q = b * w + a;
        if (!open[q] || done[q]) continue;
        // no cutting corners
        if (di !== 0 && dj !== 0 && (!open[j * w + a] || !open[b * w + i])) continue;
        const c = cost[k] + d;
        if (c >= cost[q]) continue;
        cost[q] = c;
        from[q] = k;
        key.set(q, c + Math.hypot(a - ei, b - ej));
        push(q);
      }
    }
    if (from[s] < 0) return [new THREE.Vector2(bx, bz)];
    const way: THREE.Vector2[] = [];
    for (let k = from[s]; k >= 0; k = from[k]) way.push(this.spot(k));
    if (this.free(bx, bz) && way.length > 0) way[way.length - 1].set(bx, bz);
    // straight wherever that works
    const out: THREE.Vector2[] = [];
    let x = ax;
    let z = az;
    let i = 0;
    while (i < way.length) {
      let far = i;
      for (let j = Math.min(way.length - 1, i + 40); j > i; j -= 1) {
        if (this.clear(x, z, way[j].x, way[j].y)) {
          far = j;
          break;
        }
      }
      out.push(way[far]);
      x = way[far].x;
      z = way[far].y;
      i = far + 1;
    }
    return out;
  }
}
