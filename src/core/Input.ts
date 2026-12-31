import * as THREE from 'three';
import { Fingers, type Pads } from './Fingers';

/**
 * One verb (공격: the game picks kick / snatch / lift-and-throw), the jump, a quick step, the special, the start; and of a
 * touch screen the big button, which is any of them (tap: game/Thumb.ts), and the little one, which jumps (hop).
 */
export type Action = 'hit' | 'jump' | 'dash' | 'gun' | 'start' | 'tap' | 'hop';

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
/** A mouse press that moves less than this and lifts sooner than this is a click (공격), not a look drag. */
const CLICK_PX = 6;
const CLICK_MS = 280;
/** With the mouse captured, a raw pixel of movement turns the view this much of a dragged one. */
const LOCK_GAIN = 0.52;
/** A single event above this is not a hand: browsers report such a jump now and then while the mouse is captured. */
const LOCK_SPIKE = 260;

/** Keyboard and mouse, or two thumbs. Movement is camera-relative (x = right, y = forward). */
export class Input {
  private readonly keys = new Set<string>();
  private readonly held = new Set<Action>();
  private readonly pressed = new Set<Action>();
  private lookId: number | null = null;
  private readonly lastLook = new THREE.Vector2();
  readonly look = new THREE.Vector2();
  private readonly clickFrom = new THREE.Vector2();
  private clickAt = -1;
  /** The mouse is captured: moving it looks around, a press is 공격 at once. */
  private locked = false;
  private wantLock = false;
  readonly fingers: Fingers;
  /** Fingers play: a mouse is left alone. */
  glass = false;
  /** Seconds a press that the game has made of a tap stays held (see put). */
  private readonly lasting = new Map<Action, number>();
  private readonly cleanups: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    pads: Pads,
    /** A finger has touched the picture. */
    onTouch: () => void,
    /** The mouse has been captured or let go; byPlayer = let go with ESC or by leaving the window, not by the game. */
    onLock?: (on: boolean, byPlayer: boolean) => void,
  ) {
    this.fingers = new Fingers(canvas, pads, {
      tap: (on) => {
        this.pressed.add('tap');
        this.pressed.add('start');
        if (on) this.held.add('tap');
      },
      release: () => this.held.delete('tap'),
      jump: (on) => {
        if (!on) {
          this.held.delete('jump');
          return;
        }
        this.pressed.add('hop');
        this.pressed.add('start');
        this.held.add('jump');
      },
      touch: onTouch,
      look: (dx, dy) => {
        this.look.x += dx;
        this.look.y += dy;
      },
    }, (target, type, fn) => this.on(target, type, fn));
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

    // Camera look: drag anywhere on the canvas with a mouse that is not captured (fingers: Fingers.ts).
    this.on(canvas, 'contextmenu', (e) => e.preventDefault());
    this.on(canvas, 'pointerdown', (e) => {
      const ev = e as PointerEvent;
      this.pressed.add('start');
      if (ev.pointerType !== 'mouse') return;
      if (this.locked) {
        if (ev.button === 0) {
          this.pressed.add('hit');
          this.held.add('hit');
        }
        return;
      }
      if (this.wantLock) this.requestLock();
      if (this.lookId !== null) return;
      this.lookId = ev.pointerId;
      this.lastLook.set(ev.clientX, ev.clientY);
      this.clickFrom.set(ev.clientX, ev.clientY);
      this.clickAt = ev.button === 0 ? performance.now() : -1;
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
      // left click without dragging = 공격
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
    this.wantLock = on && !this.glass;
    if (this.wantLock) this.requestLock();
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
    out.x += this.fingers.stick.x;
    out.y -= this.fingers.stick.y;
    if (out.lengthSq() > 1) out.normalize();
    return out;
  }

  /** The stick may run (Game takes that away while somebody stands close). */
  mayRun = true;
  private rim = false;
  /** Shift, or the thumb at the rim of the stick. */
  get running(): boolean {
    this.rim = this.mayRun && this.fingers.push > (this.rim ? 0.82 : 0.94);
    return this.rim || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  /** What a tap has turned out to be: as if that key had been pressed, and held for `sec` seconds. */
  put(a: Action, sec = 0): void {
    this.pressed.add(a);
    if (sec > 0) this.lasting.set(a, sec);
  }

  /** The same without a press: it stays held for so long. */
  keep(a: Action, sec: number): void {
    this.lasting.set(a, Math.max(sec, this.lasting.get(a) ?? 0));
  }

  /** Once a frame: presses that were put run out. */
  tick(dt: number): void {
    for (const [a, t] of this.lasting) {
      if (t > dt) this.lasting.set(a, t - dt);
      else this.lasting.delete(a);
    }
  }

  isHeld(a: Action): boolean {
    return this.held.has(a) || this.lasting.has(a);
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

  /** Forget every held key, finger and press (the page went to the background). */
  reset(): void {
    this.keys.clear();
    this.held.clear();
    this.pressed.clear();
    this.lasting.clear();
    this.fingers.reset();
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
