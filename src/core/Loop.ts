export class Loop {
  private frameId = 0;
  private lastTime = 0;
  private running = false;
  private prevUpdate = 0;
  private prevRender = 0;
  private errors = 0;
  /** Pictures that come sooner than this (ms) are left out: every other one of a 120 Hz screen. */
  minMs = 0;

  constructor(
    private readonly update: (deltaSeconds: number, elapsedSeconds: number) => void,
    private readonly render: () => void,
    /** Called after every frame: real ms since the last frame, and the ms the frame before spent in update and in render. */
    private readonly onFrame?: (frameMs: number, updateMs: number, renderMs: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private readonly tick = (time: number) => {
    if (!this.running) return;
    const frameMs = time - this.lastTime;
    if (frameMs < this.minMs && frameMs > 0) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    const deltaSeconds = Math.max(0, Math.min(frameMs / 1000, 0.05));
    this.lastTime = time;
    // schedule first: one exception in update or render must not stop the game for good
    this.frameId = requestAnimationFrame(this.tick);
    // a long gap is caused by the work of the frame before it: report that frame's update / render time
    this.onFrame?.(frameMs, this.prevUpdate, this.prevRender);
    const t0 = performance.now();
    let t1 = t0;
    try {
      this.update(deltaSeconds, time / 1000);
      t1 = performance.now();
      this.render();
    } catch (err) {
      // log the first one only: the same error every frame would drown the console
      this.errors += 1;
      if (this.errors === 1) console.error('frame failed, loop keeps running', err);
    }
    this.prevUpdate = t1 - t0;
    this.prevRender = performance.now() - t1;
  };
}
