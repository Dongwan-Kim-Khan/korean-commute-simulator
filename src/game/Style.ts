import type { BlowKind } from './Fight';

/** How it looks from the seats. Written on the right, the higher the louder. */
export const RANKS = ['', '오', '사이다', '레전드'] as const;
const NEED = [0, 2.4, 5, 8];
const TOP = 10.5;
/** What a click on a click on a click gives is one and the same thing. */
const ROW: ReadonlySet<BlowKind> = new Set<BlowKind>(['front', 'punch', 'knee', 'head', 'push', 'spin']);

/**
 * 스타일: something else every time is worth more than the same thing ten times. It fills with every blow that differs
 * from the last few, runs out by itself, and most of it is gone when somebody lands one on the player. What it does is
 * felt at once: harder blows, more 빡침, and money at the end of the day.
 */
export class Style {
  value = 0;
  private idle = 0;
  private readonly last: string[] = [];

  reset(): void {
    this.value = 0;
    this.last.length = 0;
  }

  get rank(): number {
    return NEED.reduce((r, v, i) => (this.value >= v ? i : r), 0);
  }
  /** Of the way to the next one. */
  get share(): number {
    const r = this.rank;
    const a = NEED[r];
    return (this.value - a) / ((NEED[r + 1] ?? TOP) - a);
  }
  get power(): number {
    return [1, 1.1, 1.25, 1.45][this.rank];
  }
  get rage(): number {
    return [1, 1.25, 1.6, 2.2][this.rank];
  }

  /** Something has landed. True = one rank up. */
  land(kind: BlowKind): boolean {
    const what = ROW.has(kind) ? 'row' : kind;
    const before = this.rank;
    const ago = this.last.length - 1 - this.last.lastIndexOf(what);
    const seen = this.last.includes(what);
    const v = !seen || ago > 3 ? 1.7 : ago > 1 ? 1.1 : ago === 1 ? 0.8 : what === 'row' ? 0.12 : -0.6;
    this.value = Math.min(TOP, Math.max(0, this.value + v));
    this.idle = 0;
    if (ago > 0 || !seen) this.last.push(what);
    if (this.last.length > 5) this.last.shift();
    return this.rank > before;
  }

  hurt(): void {
    this.value = Math.max(0, this.value - 3.5);
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.idle > 2.6) this.value = Math.max(0, this.value - dt * 1.1);
  }
}
