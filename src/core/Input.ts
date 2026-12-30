import * as THREE from 'three';

/** One verb (치기: the game picks kick / snatch / lift-and-throw), the jump, a quick step, the special, and the start. */
export type Action = 'hit' | 'jump' | 'dash' | 'gun' | 'start';

const KEY_ACTIONS: Record<string, Action[]> = {
  Space: ['jump', 'start'],
  // what other games use for picking up, opening and hitting does the same here
  KeyE: ['hit'],
  KeyF: ['hit'],
  KeyQ: ['gun'],
  // running (see `running`), and with a sideways or backward key a quick step
  ShiftLeft: ['dash'],
  ShiftRight: ['dash'],
  Enter: ['start'],
};
/** A mouse press that moves less than this and lifts sooner than this is a click (치기), not a look drag. */
const CLICK_PX = 6;
const CLICK_MS = 280;
/** With the mouse captured, a raw pixel of movement turns the view this much of a dragged one. */
const LOCK_GAIN = 0.52;
/** A single event above this is not a hand: browsers report such a jump now and then while the mouse is captured. */
const LOCK_SPIKE = 260;

/** Keyboard and mouse. Movement is camera-relative (x = right, y = forward). */
export class Input {
  private readonly keys = new Set<string>();
  private readonly held = new Set<Action>();
  private readonly pressed = new Set<Action>();
  private lookId: number | null = null;
  private readonly lastLook = new THREE.Vector2();
  readonly look = new THREE.Vector2();
  private readonly clickFrom = new THREE.Vector2();
  private clickAt = -1;
  /** The mouse is captured: moving it looks around, a press is 치기 at once. */
  private locked = false;
  private wantLock = false;
  private readonly cleanups: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** The mouse has been captured or let go; byPlayer = let go with ESC or by leaving the window, not by the game. */
    onLock?: (on: boolean, byPlayer: boolean) => void,
  ) {
    this.on(window, 'keydown', (e) => {
      const ev = e as KeyboardEvent;
      if (ev.repeat) return;
      this.keys.add(ev.code);
      for (const a of KEY_ACTIONS[ev.code] ?? []) {
        this.pressed.add(a);
        this.held.add(a);
      }
      if (ev.code === 'Space') ev.preventDefault();
    });
    this.on(window, 'keyup', (e) => {
      const ev = e as KeyboardEvent;
      this.keys.delete(ev.code);
      for (const a of KEY_ACTIONS[ev.code] ?? []) this.held.delete(a);
    });
    this.on(window, 'blur', () => {
      this.keys.clear();
      this.held.clear();
    });

    // A held key or finger never gets its release once the page is hidden
    this.on(document, 'visibilitychange', () => {
      if (document.hidden) this.reset();
    });

    // Mouse look with the pointer captured
    this.on(document, 'pointerlockchange', () => {
      const on = document.pointerLockElement === canvas;
      if (on === this.locked) return;
      this.locked = on;
      this.lookId = null;
      this.look.set(0, 0);
      onLock?.(on, !on && this.wantLock);
    });
    this.on(document, 'mousemove', (e) => {
      if (!this.locked) return;
      const ev = e as MouseEvent;
      if (Math.abs(ev.movementX) > LOCK_SPIKE || Math.abs(ev.movementY) > LOCK_SPIKE) return;
      this.look.x += ev.movementX * LOCK_GAIN;
      this.look.y += ev.movementY * LOCK_GAIN;
    });

    // Camera look: drag anywhere on the canvas (finger, or a mouse that is not captured).
    this.on(canvas, 'contextmenu', (e) => e.preventDefault());
    this.on(canvas, 'pointerdown', (e) => {
      const ev = e as PointerEvent;
      this.pressed.add('start');
      if (this.locked) {
        if (ev.button === 0) {
          this.pressed.add('hit');
          this.held.add('hit');
        }
        return;
      }
      if (ev.pointerType === 'mouse' && this.wantLock) this.requestLock();
      if (this.lookId !== null) return;
      this.lookId = ev.pointerId;
      this.lastLook.set(ev.clientX, ev.clientY);
      this.clickFrom.set(ev.clientX, ev.clientY);
      this.clickAt = ev.pointerType === 'mouse' && ev.button === 0 ? performance.now() : -1;
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        /* synthetic events */
      }
    });
    this.on(canvas, 'pointermove', (e) => {
      const ev = e as PointerEvent;
      if (ev.pointerId !== this.lookId) return;
      this.look.x += ev.clientX - this.lastLook.x;
      this.look.y += ev.clientY - this.lastLook.y;
      this.lastLook.set(ev.clientX, ev.clientY);
    });
    const endLook = (e: Event) => {
      const ev = e as PointerEvent;
      if (ev.pointerId !== this.lookId) return;
      this.lookId = null;
      // left click without dragging = 치기
      if (e.type === 'pointerup' && this.clickAt >= 0 && performance.now() - this.clickAt < CLICK_MS && Math.hypot(ev.clientX - this.clickFrom.x, ev.clientY - this.clickFrom.y) < CLICK_PX) this.pressed.add('hit');
      this.clickAt = -1;
    };
    this.on(canvas, 'pointerup', endLook);
    this.on(canvas, 'pointercancel', endLook);

    // a captured mouse lets go anywhere
    this.on(window, 'pointerup', (e) => {
      if ((e as PointerEvent).pointerType === 'mouse' && (e as PointerEvent).button === 0) this.held.delete('hit');
    });

  }

  /**
   * Capture the mouse (true, from a click or a key press) or let it go. A browser that refuses, or a player
   * who presses ESC, still has the drag look, and the next press on the picture asks again.
   */
  captureMouse(on: boolean): void {
    this.wantLock = on;
    if (on) this.requestLock();
    else if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  private requestLock(): void {
    if (this.locked || typeof this.canvas.requestPointerLock !== 'function') return;
    try {
      // a promise in current browsers, nothing in older ones
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => undefined);
    } catch {
      /* not allowed here (an embedded frame): drag look */
    }
  }

  /** x = strafe right, y = forward. */
  readMove(out: THREE.Vector2): THREE.Vector2 {
    out.set(0, 0);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) out.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) out.x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) out.y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) out.y -= 1;
    if (out.lengthSq() > 1) out.normalize();
    return out;
  }

  get running(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  isHeld(a: Action): boolean {
    return this.held.has(a);
  }

  consume(a: Action): boolean {
    const had = this.pressed.has(a);
    this.pressed.delete(a);
    return had;
  }

  /** Drop presses that nobody consumed this frame. */
  endFrame(): void {
    this.pressed.clear();
    this.look.set(0, 0);
  }

  /** Forget every held key and press (the page went to the background). */
  reset(): void {
    this.keys.clear();
    this.held.clear();
    this.pressed.clear();
    this.lookId = null;
    this.clickAt = -1;
  }

  dispose(): void {
    this.captureMouse(false);
    for (const c of this.cleanups) c();
  }

  private on(target: EventTarget, type: string, fn: (e: Event) => void): void {
    target.addEventListener(type, fn, { passive: false });
    this.cleanups.push(() => target.removeEventListener(type, fn));
  }
}
