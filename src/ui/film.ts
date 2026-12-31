/** When each of the sixteen pictures of the kick comes (sixtieths of a second): assets_src/front/make.mjs took them then. */
const AT = [0, 2, 4, 6, 8, 11, 15, 19, 22, 24, 26, 29, 32, 37, 44, 54].map((t) => t / 0.06);
const COLS = 4;
/** One picture of it, upright and on its side. */
export const SIZE = { tall: [414, 736], wide: [768, 432] } as const;
/** On the fourth of them the foot is there (ms after the first). */
export const LANDS = AT[3];
/** How long the empty bus stays, and how long everybody takes to come back (ms). */
const STAYS = 850;
const BACK = 280;

/**
 * The kick of the first picture (Front.ts), sixteen pictures on one sheet, drawn into a canvas that is empty otherwise.
 * It runs in a worker where a browser can do that (film.worker.ts): the page itself is busy with the world just then, and
 * a phone would stand still in the middle of the kick.
 */
export class Film {
  private sheet: ImageBitmap | null = null;
  /** Counts what is asked for: whatever belongs to something before it is dropped. */
  private turn = 0;
  private sheets = 0;
  /** Asked for before the pictures were there. */
  private due: (() => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement | OffscreenCanvas, private readonly say: (what: 'ready' | 'over') => void) {
    // something nobody sees, now: a browser gives the canvas its place on the screen with the first thing on it, and needs the page for that
    const g = this.pen();
    if (!g) return;
    g.fillStyle = 'rgba(0, 0, 0, 0.01)';
    g.fillRect(0, 0, 1, 1);
  }

  private pen(): CanvasRenderingContext2D | null {
    return this.canvas.getContext('2d') as CanvasRenderingContext2D | null;
  }

  async load(shape: keyof typeof SIZE, url: string): Promise<void> {
    const [w, h] = SIZE[shape];
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const no = (this.sheets += 1);
    this.sheet?.close();
    this.sheet = null;
    try {
      const sheet = await createImageBitmap(await (await fetch(url)).blob());
      if (no !== this.sheets) return sheet.close();
      this.sheet = sheet;
      this.say('ready');
      this.due?.();
      this.due = null;
    } catch {
      /* without it they are only stared at */
    }
  }

  /** The kick, `wait` ms from now or as soon as the pictures are there; `back`: a moment later everybody is in the way again. */
  play(wait: number, back: boolean): void {
    const turn = (this.turn += 1);
    const from = performance.now() + wait;
    const begin = (): void => void setTimeout(() => turn === this.turn && this.run(Math.max(from, performance.now()), back), Math.max(0, from - performance.now()));
    if (this.sheet) begin();
    else this.due = begin;
  }

  clear(): void {
    this.turn += 1;
    this.due = null;
    this.draw(0, 0);
  }

  private run(from: number, back: boolean): void {
    const { turn } = this;
    let on = -1;
    const step = (): void => {
      if (turn !== this.turn) return;
      const t = performance.now() - from;
      let i = AT.length - 1;
      while (i > 0 && AT[i] > t) i -= 1;
      if (i !== on) this.draw((on = i));
      if (i < AT.length - 1) return void setTimeout(step, AT[i + 1] - t);
      if (!back) return;
      const gone = (t - AT[i] - STAYS) / BACK;
      if (gone >= 1) {
        this.clear();
        this.say('over');
        return;
      }
      if (gone > 0) this.draw(i, 1 - gone);
      setTimeout(step, gone < 0 ? -gone * BACK : 16);
    };
    step();
  }

  private draw(i: number, alpha = 1): void {
    const g = this.pen();
    if (!g) return;
    const { width: w, height: h } = this.canvas;
    g.clearRect(0, 0, w, h);
    if (!this.sheet || alpha <= 0) return;
    g.globalAlpha = alpha;
    g.drawImage(this.sheet, (i % COLS) * w, Math.floor(i / COLS) * h, w, h, 0, 0, w, h);
    g.globalAlpha = 1;
  }
}
