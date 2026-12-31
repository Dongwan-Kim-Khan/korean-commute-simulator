import { Film, LANDS, SIZE } from './film';
import tall from './front/tall-kick.webp';
import wide from './front/wide-kick.webp';

/** From one excuse to the answer (ms): as long as `front-say` in front.css takes for both of them. */
const TALK = 3360;
/** The button is pressed: so much of the kick is seen before it goes on. */
const GOES = 680;

/**
 * The first thing anybody sees, before the game is there and until it starts: a bus, people who will not move down inside,
 * and what this game does about it. The picture, the name and the excuses are plain HTML and CSS (front.css); from here
 * comes the kick (film.ts), over and over while nobody presses anything, and once more when somebody does.
 */
export class Front {
  /** Over the game: the world behind it need not be drawn. */
  up = true;
  private readonly app = document.getElementById('app')!;
  private readonly root = document.getElementById('front')!;
  private readonly logo = document.querySelector<HTMLElement>('.logo')!;
  private readonly side = window.matchMedia('(orientation: landscape)');
  private worker: Worker | null = null;
  private film: Film | null = null;
  private ready = false;
  /** Asked for less motion: no kick of its own accord, only for the button. */
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private timers: number[] = [];

  constructor() {
    const canvas = this.root.querySelector('canvas')!;
    [canvas.width, canvas.height] = SIZE[this.shape];
    const hear = (what: 'ready' | 'over'): void => {
      if (what === 'ready') this.ready = true;
      else this.again();
    };
    if ('transferControlToOffscreen' in canvas) {
      this.worker = new Worker(new URL('./film.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => hear(e.data);
      const far = canvas.transferControlToOffscreen();
      this.worker.postMessage({ canvas: far }, [far]);
    } else this.film = new Film(canvas, hear);
    this.side.addEventListener('change', this.turned);
    this.turned();
    // the excuses are under way since the page came up: the kick is the answer to the second one
    const last = this.root.querySelector('.say:last-of-type')?.getAnimations?.()[0];
    const end = Number(last?.effect?.getComputedTiming().endTime ?? 0) - Number(last?.currentTime ?? 0);
    this.play(Math.max(0, end) + 60, true);
  }

  private get shape(): 'wide' | 'tall' {
    return this.side.matches ? 'wide' : 'tall';
  }

  /** The pictures of the kick for the way the screen is held. */
  private readonly turned = (): void => {
    this.ready = false;
    const { shape } = this;
    const url = new URL({ wide, tall }[shape], document.baseURI).href;
    if (this.film) void this.film.load(shape, url);
    else this.worker?.postMessage({ load: [shape, url] });
  };

  private play(wait: number, back: boolean): void {
    if (this.calm && back) return;
    if (this.film) this.film.play(wait, back);
    else this.worker?.postMessage({ play: [wait, back] });
    // (the page may come to it late: a name that shakes by itself a second after the kick is worse than one that does not)
    const due = performance.now() + wait + LANDS;
    this.after(wait + LANDS, () => {
      if (this.ready && performance.now() - due < 120) this.shake();
    });
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(window.setTimeout(fn, ms));
  }

  private hush(): void {
    for (const t of this.timers) window.clearTimeout(t);
    this.timers = [];
  }

  /** Everybody is in the way again, and says so. */
  again(): void {
    if (!this.up) return;
    this.hush();
    this.root.classList.remove('talk');
    void this.root.offsetWidth; // (the same words once more: for that the style has to have been without them)
    this.root.classList.add('talk');
    this.play(TALK, true);
  }

  private shake(): void {
    this.logo.classList.remove('hit');
    void this.logo.offsetWidth;
    this.logo.classList.add('hit');
  }

  /** Somebody has pressed the button: the kick, and after it `done`. The empty bus stays until off(). */
  go(lands: () => void, done: () => void): void {
    this.hush();
    this.root.classList.remove('talk');
    const wait = this.ready ? LANDS : 0;
    if (this.ready) this.play(0, false);
    else this.shake();
    this.after(wait, lands);
    this.after(this.ready ? GOES : 260, done);
  }

  /** The game itself is to be seen from here on, for good. */
  off(): void {
    if (!this.up) return;
    this.up = false;
    this.hush();
    this.side.removeEventListener('change', this.turned);
    this.app.classList.remove('front');
    this.worker?.terminate();
    this.film?.clear();
    this.root.remove();
  }
}
