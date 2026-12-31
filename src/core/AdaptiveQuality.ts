/**
 * Picks the render scale (and, for a CPU-bound device, a lite tier) from frame times.
 * Frame times in, decisions out: no DOM and no three, so a node script can drive it with synthetic series.
 *
 * Why it judges like this:
 * - A window is one second of play. Its median is compared with the display's refresh interval, so a
 *   60 Hz screen and a 90 Hz phone are judged by what they could do, not by a fixed fps number.
 * - A browser hands pictures out on the beat of the screen. A chip that needs 19 ms per picture shows as 16.7, 16.7 .. 33.3:
 *   the median calls that fine, the eye sees a jerk every seventh picture. So the pictures that missed their turn count as
 *   well: many of them after three seconds, a few of them only after ten, because other programs make a few late on any
 *   machine, and those have nothing to do with the scale.
 * - A window with one or two hitch frames (a shader link, a spawn) says nothing about steady speed: skipped.
 *   The seconds after the start, a zone change or a tab return are skipped too (call hold()).
 * - A step down needs two slow windows in a row. After one the climb waits a minute, and the wait triples
 *   when the same scale fails again, so the picture does not pump between sharp and soft.
 * - A step that does not make the frame faster means the device is not fill-bound (CPU submit, or a capped
 *   refresh): the scale goes back, shrinking is off for a long time, and the lite tier is raised when the
 *   CPU submit time is what takes the frame.
 */

const WINDOW_MS = 1000;
const HITCH_MS = 100;
const MIN_FRAMES = 6;
/** Slow above this many refresh intervals, fits at or below FITS. In between: neither, nothing moves. */
const SLOW = 1.08;
const FITS = 1.04;
/** A picture this many refresh intervals after the one before it is late. */
const LATE = 1.6;
/** Share of late pictures that is slow: at once, or when it stays so for longer. A scale that is new has to do as well as FEW. */
const MANY = 0.12;
const MANY_WINDOWS = 3;
const SOME = 0.06;
const SOME_WINDOWS = 10;
const FEW = 0.025;
/** A step down has helped when no more than this part of the late ones is left. */
const LATE_LEFT = 0.5;
const STEP_DOWN = 0.9;
/** One picture in five late: a small step would not do, and if a big one does not help, nothing of the kind will. */
const LOTS = 0.2;
const STEP_DOWN_BIG = 0.8;
const STEP_UP = 0.05;
const FLOOR = 0.55;
const AFTER_STEP_MS = 600;
const SLOW_WINDOWS = 2;
const GOOD_WINDOWS = 4;
const RETRY_MS = 60_000;
const RETRY_MAX_MS = 900_000;
const LOCK_MS = 180_000;
const LOCK_MAX_MS = 1_440_000;
/** A smaller gain than this from a step down counts as no gain. */
const MIN_GAIN = 0.04;
const FUTILE_STEPS = 2;
/** CPU submit is the long pole when it takes at least this share of a slow frame, and this many ms. */
const CPU_SHARE = 0.5;
const CPU_MS = 8;
const CALM_FRAMES = 480;
/** Refresh intervals a display can plausibly have; 120 Hz and up are judged as 90 Hz (lenient on purpose). */
const REFRESH_MS = [1000 / 90, 1000 / 72, 1000 / 60];

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)] ?? 0;
}

export class AdaptiveQuality {
  /** Render scale, 0.55 to 1, always on a 0.05 grid. */
  scale = 1;
  /** CPU-bound tier: raised once, never lowered. */
  lite: boolean;
  /** How many times the scale has changed. */
  changes = 0;
  /** 60 pictures a second are enough (a phone gets hot, and a sharp picture is worth more there). */
  sixty = false;

  private clock = 0;
  private hold_ = 0;
  private win: number[] = [];
  private winRender: number[] = [];
  private winTime = 0;
  private hitches = 0;
  /** Share of late pictures in each of the last windows at this scale. */
  private lates: number[] = [];
  /** The scale is new: the share of late ones it may have (null: it has been good for a while). */
  private bar: number | null = null;
  private calm: number[] = [];
  private slowRun = 0;
  private goodRun = 0;
  /** The scale that last failed, and when the climb may go up again. */
  private failed = 2;
  private retryAt = 0;
  private retryWait = RETRY_MS;
  private lastMove: { dir: 'up' | 'down'; from: number; to: number } | null = null;
  /** Set by a step down until the windows after it say whether it helped; `late` when it was for the late ones. */
  private probe: { pre: number; late: number; big: boolean } | null = null;
  private futile = 0;
  private futileFrom = 1;
  private lockUntil = 0;
  private lockWait = LOCK_MS;

  constructor(lite = false) {
    this.lite = lite;
    this.hold();
  }

  /** The scale is shrunk and the climb is off while this is true. */
  get locked(): boolean {
    return this.clock < this.lockUntil;
  }

  /** Ignore the next `ms` of frames: game start, zone change, tab return. */
  hold(ms = 2000): void {
    this.hold_ = Math.max(this.hold_, ms);
    this.clearWindow();
    this.lates.length = 0;
    this.slowRun = 0;
    this.goodRun = 0;
    this.probe = null;
  }

  /** One frame: real ms since the last frame, and the ms the frame before spent in renderer.render. */
  push(frameMs: number, renderMs: number): void {
    // a tab return or a locked phone reports the whole gap as one frame: it must not eat the hold or move the timers
    const f = Math.min(frameMs, HITCH_MS);
    this.clock += f;
    if (this.hold_ > 0) {
      this.hold_ -= f;
      this.clearWindow();
      return;
    }
    if (frameMs > HITCH_MS) this.hitches += 1;
    else {
      this.calm.push(frameMs);
      if (this.calm.length > CALM_FRAMES) this.calm.shift();
    }
    this.win.push(frameMs);
    this.winRender.push(renderMs);
    this.winTime += frameMs;
    if (this.winTime >= WINDOW_MS) {
      this.judge();
      this.clearWindow();
    }
  }

  private clearWindow(): void {
    this.win.length = 0;
    this.winRender.length = 0;
    this.winTime = 0;
    this.hitches = 0;
  }

  /** The display's refresh interval: the fastest stable frames (10th percentile), snapped to a real refresh rate. */
  private refresh(): number {
    if (this.sixty || this.calm.length < 90) return REFRESH_MS[2];
    const sorted = [...this.calm].sort((x, y) => x - y);
    const p10 = sorted[Math.floor(sorted.length * 0.1)];
    let best = REFRESH_MS[0];
    for (const r of REFRESH_MS) if (r <= p10 * 1.1) best = r;
    return best;
  }

  /** Share of late pictures over the last `n` windows, without the worst of them (one bad second is not the machine); -1: too early to say. */
  private late(n: number): number {
    if (this.lates.length < n) return -1;
    const last = this.lates.slice(-n);
    return (last.reduce((a, b) => a + b, 0) - Math.max(...last)) / (n - 1);
  }

  private judge(): void {
    if (this.win.length < MIN_FRAMES) return;
    // one or two hitch frames: the window is not a steady-state sample; more means the device is just slow
    if (this.hitches > 0 && this.hitches < 3) return;
    const m = median(this.win);
    const render = median(this.winRender);
    const refresh = this.refresh();
    this.lates.push(this.win.filter((ms) => ms > refresh * LATE).length / this.win.length);
    if (this.lates.length > SOME_WINDOWS) this.lates.shift();
    const drags = m > refresh * SLOW;
    const now = this.late(MANY_WINDOWS);
    const long = this.late(SOME_WINDOWS);
    const many = now >= MANY;
    const some = long > (this.bar ?? SOME);
    const late = many ? now : long;
    const slow = drags || many || some;
    const fits = m <= refresh * FITS && long >= 0 && long <= FEW;
    if (long >= 0 && !slow) this.bar = null;

    if (this.probe) {
      const { pre, late: before, big } = this.probe;
      if (before > 0 && !drags && late < 0) return; // too early to say
      const helped = before > 0 && !drags ? late <= before * LATE_LEFT : (pre - m) / pre >= MIN_GAIN;
      this.futile = slow && !helped ? this.futile + (big ? FUTILE_STEPS : 1) : 0;
      this.probe = null;
      if (this.futile >= FUTILE_STEPS) {
        this.giveUp(m, render);
        return;
      }
    }

    if (slow) {
      this.slowRun += 1;
      this.goodRun = 0;
      if (this.slowRun < SLOW_WINDOWS && !many && !some) return;
      this.slowRun = 0;
      if (this.scale > FLOOR + 1e-6) {
        if (!this.locked) this.stepDown(m, drags ? 0 : late);
      } else if (!this.lite && this.cpuBound(m, render)) {
        this.raiseLite();
      }
    } else if (fits) {
      this.slowRun = 0;
      this.goodRun += 1;
      const target = Math.min(1, this.scale + STEP_UP);
      if (this.goodRun >= GOOD_WINDOWS && this.scale < 1 && !this.locked && this.clock >= this.retryAt) {
        this.goodRun = 0;
        this.setScale(target, 'up');
        this.bar = FEW + long;
      }
    } else {
      this.slowRun = 0;
      this.goodRun = 0;
    }
  }

  private cpuBound(frame: number, render: number): boolean {
    return render >= frame * CPU_SHARE && render >= CPU_MS;
  }

  private stepDown(median: number, late: number): void {
    if (this.futile === 0) this.futileFrom = this.scale;
    // a climb that failed goes back to where it came from; any other slowness takes a bigger step
    const failedClimb = this.lastMove?.dir === 'up' && this.lastMove.to === this.scale ? this.lastMove : null;
    this.retryWait = this.failed === this.scale ? Math.min(this.retryWait * 3, RETRY_MAX_MS) : RETRY_MS;
    this.failed = this.scale;
    this.retryAt = this.clock + this.retryWait;
    const big = late >= LOTS;
    this.setScale(failedClimb ? failedClimb.from : Math.max(FLOOR, Math.floor((this.scale * (big ? STEP_DOWN_BIG : STEP_DOWN)) / 0.05 + 1e-6) * 0.05), 'down');
    this.bar = FEW;
    this.probe = { pre: median, late, big };
  }

  /** Shrinking has not helped twice: undo it, stop trying for a while, and lighten the CPU side if that is the cost. */
  private giveUp(frame: number, render: number): void {
    this.futile = 0;
    this.slowRun = 0;
    this.setScale(this.futileFrom, 'up');
    this.bar = null;
    this.lastMove = null;
    this.failed = 2;
    this.lockUntil = this.clock + this.lockWait;
    this.lockWait = Math.min(this.lockWait * 2, LOCK_MAX_MS);
    if (!this.lite && this.cpuBound(frame, render)) this.raiseLite();
    else this.hold(AFTER_STEP_MS);
  }

  private raiseLite(): void {
    this.lite = true;
    // the frame cost just changed: measure afresh
    this.hold();
  }

  private setScale(scale: number, dir: 'up' | 'down'): void {
    const snapped = Math.round(scale / 0.05) * 0.05;
    const from = this.scale;
    if (Math.abs(snapped - from) < 1e-6) return;
    this.scale = +snapped.toFixed(2);
    this.changes += 1;
    this.lastMove = { dir, from, to: this.scale };
    this.lates.length = 0;
    this.hold_ = Math.max(this.hold_, AFTER_STEP_MS);
  }
}
