import * as THREE from 'three';

/** The stick, its knob, the big button and the little one for jumping (index.html). */
export interface Pads {
  stick: HTMLElement;
  knob: HTMLElement;
  act: HTMLElement;
  jump: HTMLElement;
}

/** What the fingers tell Input. */
export interface FingerHost {
  /** The big button, or a short tap on the picture; `on` = the finger is still down. */
  tap(on: boolean): void;
  release(): void;
  /** The jump button goes down, and up again. */
  jump(on: boolean): void;
  /** Any finger anywhere on the picture. */
  touch(): void;
  /** The picture was dragged this far (px). */
  look(dx: number, dy: number): void;
}

/** A finger that moves less than this (px) and lifts sooner than this (ms) has tapped. */
const TAP_PX = 12;
const TAP_MS = 260;
/** On the side of the stick a tap has to be shorter: a thumb is put down there all the time. */
const DAB_MS = 170;
/** The middle of the stick stays at most this many stick lengths from the thumb. */
const ROPE = 1.5;
/** A finger on the picture that has moved this far (px) looks round; one on a button rolls a little when it presses. */
const SLOP = 3;
const ROLL = 10;
/**
 * A pixel under a finger turns the view so many times as far as one under a mouse: `[px/ms, times]`. A thumb has eighty
 * pixels to go before it runs out of screen: a quick stroke has to be enough for a look over the shoulder (90 degrees),
 * and a slow one still has to stop where it should.
 */
const REACH: readonly (readonly [number, number])[] = [[0, 1.8], [0.25, 3], [1.1, 5.2]];
/** The stick is for the lower part of its half of the picture; above it a thumb looks round like the other one. */
const WALKS = 0.42; // of the height, from the top
const WALKS_FLAT = 0.26; // on its side

const reach = (speed: number): number => {
  let [v0, g0] = REACH[0];
  for (const [v, g] of REACH) {
    if (speed < v) return g0 + ((g - g0) * (speed - v0)) / (v - v0);
    v0 = v;
    g0 = g;
  }
  return g0;
};

/**
 * Two thumbs. The left one walks: wherever it comes down on the lower part of its half of the picture is the middle of the
 * stick, and at the rim it runs. The right one taps, on the button or beside it, and what a tap is good for is the game's
 * business (game/Thumb.ts). If it moves instead, it looks round.
 */
export class Fingers {
  /** x right, y down, at most 1 long. */
  readonly stick = new THREE.Vector2();
  /** How far out the thumb is, in stick lengths: 1 = at the rim. */
  push = 0;
  /** A scene is on: nothing to walk to, and the whole picture is the button. */
  whole = false;
  /** Where the last tap was (px from the upper left corner of the picture), and whether it was on the picture itself, not on the button. */
  readonly at = new THREE.Vector2(-1, -1);
  onPicture = false;
  private stickId: number | null = null;
  private readonly home = new THREE.Vector2();
  private readonly middle = new THREE.Vector2();
  private radius = 1;
  private lookId: number | null = null;
  /** The finger that looks round came down on this button. */
  private pad: HTMLElement | null = null;
  /** It has begun to look round; and it has gone too far to be a tap. */
  private looks = false;
  private far = false;
  /** How fast it goes (px/ms). */
  private speed = 0;
  private readonly from = new THREE.Vector2();
  private readonly last = new THREE.Vector2();
  private lastAt = 0;
  private downAt = 0;
  private stickAt = 0;
  private readonly stickFrom = new THREE.Vector2();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly pads: Pads,
    private readonly host: FingerHost,
    on: (target: EventTarget, type: string, fn: (e: Event) => void) => void,
  ) {
    const { stick, act, jump } = pads;
    for (const el of [canvas, stick, act, jump]) {
      on(el, 'pointerdown', (e) => this.down(e as PointerEvent, el));
      on(el, 'pointermove', (e) => this.moved(e as PointerEvent));
      on(el, 'pointerup', (e) => this.up(e as PointerEvent, true));
      on(el, 'pointercancel', (e) => this.up(e as PointerEvent, false));
      // never a swipe back, a zoom or a long press of the browser's
      on(el, 'touchstart', (e) => e.preventDefault());
    }
  }

  /** The finger on the picture has gone somewhere (it is not only resting on the button). */
  get dragging(): boolean {
    return this.lookId !== null && this.looks;
  }

  /** Where a thumb that comes down on the picture wants to walk. */
  private walks(e: PointerEvent): boolean {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    return e.clientX < w * 0.5 && e.clientY > h * (w > h ? WALKS_FLAT : WALKS);
  }

  private down(e: PointerEvent, on: HTMLElement): void {
    const pad = on === this.pads.act || on === this.pads.jump ? on : null;
    if (e.pointerType === 'mouse' && !pad) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    this.host.touch();
    try {
      on.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
    if (this.whole) {
      this.tapAt(e);
      return;
    }
    if (this.stickId === null && (on === this.pads.stick || (on === this.canvas && this.walks(e)))) {
      this.take(e);
      return;
    }
    pad?.classList.add('down');
    if (pad === this.pads.jump) this.host.jump(true);
    else if (pad) {
      this.at.set(e.clientX, e.clientY);
      this.onPicture = false;
      this.host.tap(true);
    }
    if (this.lookId !== null) return;
    this.lookId = e.pointerId;
    this.pad = pad;
    this.looks = false;
    this.far = false;
    this.speed = 0;
    this.from.set(e.clientX, e.clientY);
    this.last.copy(this.from);
    this.lastAt = e.timeStamp;
    this.downAt = performance.now();
  }

  private moved(e: PointerEvent): void {
    if (e.pointerId === this.stickId) {
      this.put(e.clientX, e.clientY);
      return;
    }
    if (e.pointerId !== this.lookId) {
      // a thumb that came down during a scene, or before the page came back, and is still there: it wants to walk
      if (!this.whole && this.stickId === null && e.pointerType !== 'mouse' && (e.currentTarget === this.canvas || e.currentTarget === this.pads.stick) && this.walks(e)) this.take(e);
      return;
    }
    const gone = Math.hypot(e.clientX - this.from.x, e.clientY - this.from.y);
    if (gone > TAP_PX) this.far = true;
    if (!this.looks) {
      if (gone < (this.pad ? ROLL : SLOP)) return;
      this.looks = true;
      // on the picture the way so far counts too; on a button that was the thumb pressing
      if (this.pad) {
        this.last.set(e.clientX, e.clientY);
        this.lastAt = e.timeStamp;
        return;
      }
    }
    const dx = e.clientX - this.last.x;
    const dy = e.clientY - this.last.y;
    // slow = careful, a flick = look behind you
    const v = Math.hypot(dx, dy) / Math.max(4, e.timeStamp - this.lastAt);
    this.speed += (v - this.speed) * 0.6;
    // up and down stays gentle, and a thumb that goes sideways never does that quite level
    this.host.look(dx * reach(this.speed), dy * (Math.abs(dx) > Math.abs(dy) * 1.5 ? 0.4 : 1.5));
    this.last.set(e.clientX, e.clientY);
    this.lastAt = e.timeStamp;
  }

  private up(e: PointerEvent, lifted: boolean): void {
    if (e.pointerId === this.stickId) {
      const dab = lifted && performance.now() - this.stickAt < DAB_MS && Math.hypot(e.clientX - this.stickFrom.x, e.clientY - this.stickFrom.y) < TAP_PX;
      this.drop();
      if (dab) this.tapAt(e);
      return;
    }
    const { act, jump } = this.pads;
    const pad = e.currentTarget === act || e.currentTarget === jump ? e.currentTarget : e.pointerId === this.lookId ? this.pad : null;
    if (pad) {
      (pad as HTMLElement).classList.remove('down');
      if (pad === jump) this.host.jump(false);
      else this.host.release();
    }
    if (e.pointerId !== this.lookId) return;
    this.lookId = null;
    if (lifted && !this.pad && !this.far && performance.now() - this.downAt < TAP_MS) this.tapAt(e);
    this.looks = this.far = false;
    this.pad = null;
  }

  private tapAt(e: PointerEvent): void {
    this.at.set(e.clientX, e.clientY);
    this.onPicture = true;
    this.host.tap(false);
  }

  /** A thumb has come down: on the stick or somewhere on its side, and the stick goes there. */
  private take(e: PointerEvent): void {
    const { stick } = this.pads;
    stick.style.transform = '';
    const r = stick.getBoundingClientRect();
    this.stickId = e.pointerId;
    this.stickAt = performance.now();
    this.stickFrom.set(e.clientX, e.clientY);
    this.home.set(r.left + r.width / 2, r.top + r.height / 2);
    this.middle.set(e.clientX, e.clientY);
    this.radius = Math.max(20, r.width * 0.4);
    stick.classList.add('on');
    this.put(e.clientX, e.clientY);
  }

  private put(x: number, y: number): void {
    const { stick, middle, radius } = this;
    stick.set((x - middle.x) / radius, (y - middle.y) / radius);
    this.push = stick.length();
    // far out it comes along, so that turning back is not a long way
    if (this.push > ROPE) {
      const k = 1 - ROPE / this.push;
      middle.x += stick.x * radius * k;
      middle.y += stick.y * radius * k;
      this.push = ROPE;
    }
    if (stick.length() > 1) stick.normalize();
    // a thumb trembles: the middle is nowhere
    if (this.push < 0.16) stick.set(0, 0);
    this.pads.stick.style.transform = `translate(${(middle.x - this.home.x).toFixed(1)}px, ${(middle.y - this.home.y).toFixed(1)}px)`;
    this.pads.knob.style.transform = `translate(calc(-50% + ${(stick.x * radius).toFixed(1)}px), calc(-50% + ${(stick.y * radius).toFixed(1)}px))`;
  }

  private drop(): void {
    this.stickId = null;
    this.push = 0;
    this.stick.set(0, 0);
    const { stick, knob } = this.pads;
    stick.classList.remove('on');
    stick.style.transform = '';
    knob.style.transform = '';
  }

  /** Forget every finger (the page went to the background, a scene begins). */
  reset(): void {
    this.drop();
    this.lookId = null;
    this.looks = this.far = false;
    this.pad = null;
    for (const pad of [this.pads.act, this.pads.jump]) pad.classList.remove('down');
  }
}
