/** What the big button does. */
export type Verb = 'hit' | 'answer' | 'push' | 'press' | 'jump' | 'hang' | 'side' | 'duck';

/** What it is for at this moment, and the word on it. */
export interface Task {
  verb: Verb;
  word: string;
  /** The moment to press has come: it lights up. */
  now: boolean;
  /** Again and again. */
  mash: boolean;
  /** Not yet: it is announced, but too far off to do anything about it. */
  soon: boolean;
  /** How far along that is (0..1). */
  near: number;
  /** At any time, also in the middle of hammering away (while something carries the player). */
  free: boolean;
}

/**
 * Left alone this long (s) it changes what it does. Whoever hammers away goes on hitting and nothing else: getting out of
 * the way is seen, let go of, and then one press.
 */
const REST = 0.27;
/** So often each of them is shown with the world standing nearly still. */
const LESSONS = 2;
/** The colours of the marks over their heads (menu.css). */
const TINT: Record<Verb, string> = { hit: 'hit', answer: 'answer', push: 'push', press: 'press', jump: 'jump', hang: 'hang', side: 'side', duck: 'duck' };

/**
 * The big button of a touch screen: always the thing that helps right now, in the colour of the mark over their heads, and
 * it hits when nothing else is asked for (Game.task). Only jumping has a button of its own as well, a little one beside it:
 * that is also something to do for the fun of it.
 */
export class Thumb {
  /** Seconds since it was last pressed. */
  rest = 9;
  private verb: Verb = 'hit';
  private word = '';
  private cls = '';
  private fill = -1;
  private readonly label: HTMLElement;
  private readonly seen: Partial<Record<Verb, number>> = {};
  /** Seconds left of a lesson. */
  lesson = 0;
  /** It may be pressed for what it says. */
  ready = true;
  /** The last press was one of its own, not one of many in a row. */
  meant = true;
  /** So many presses in a row went against what the button was saying: somebody hammers away without looking. */
  blind = 0;

  constructor(private readonly el: HTMLElement) {
    this.label = el.querySelector('b')!;
  }

  reset(): void {
    this.rest = 9;
    this.lesson = 0;
    this.blind = 0;
    this.verb = 'hit';
    this.ready = true;
  }

  /** Once a frame (real time). True = it has just become something new, for one of the first times. */
  update(dt: number, t: Task): boolean {
    this.rest += dt;
    this.lesson = Math.max(0, this.lesson - dt);
    const own = t.free || t.verb === 'hit' || t.verb === 'press';
    const ready = own || (this.rest >= REST && !t.soon);
    const turned = !own && ready && (t.verb !== this.verb || !this.ready);
    this.verb = t.verb;
    this.ready = ready;
    let first = false;
    if (turned) {
      const n = (this.seen[t.verb] = (this.seen[t.verb] ?? 0) + 1);
      first = n <= LESSONS;
      if (first) this.lesson = 1;
    }
    if (own) this.lesson = 0;
    if (t.word !== this.word) {
      this.word = t.word;
      this.label.textContent = t.word;
      this.el.classList.toggle('long', t.word.length > 3);
    }
    const cls = `is-${TINT[t.verb]}${ready ? '' : ' wait'}${t.now && ready ? ' now' : ''}${t.mash ? ' mash' : ''}${this.lesson > 0 ? ' show' : ''}`;
    if (cls !== this.cls) {
      for (const c of this.cls.split(' ')) if (c) this.el.classList.remove(c);
      for (const c of cls.split(' ')) this.el.classList.add(c);
      this.cls = cls;
    }
    const fill = ready ? 1 : Math.min(1, Math.round(Math.min(this.rest / REST, t.soon ? t.near : 1) * 16) / 16);
    if (fill !== this.fill) {
      this.fill = fill;
      this.el.style.setProperty('--rest', String(fill));
    }
    return first;
  }

  /** Its own button has done what this one was asking for. True = that was one of the first times. */
  own(): boolean {
    const first = this.lesson > 0;
    this.rest = 0;
    this.lesson = 0;
    this.blind = 0;
    this.meant = true;
    return first;
  }

  /** Pressed: what that was. */
  press(): Verb {
    const v = this.ready ? this.verb : 'hit';
    this.meant = this.rest >= REST;
    this.blind = this.ready ? (this.verb === 'hit' ? this.blind : 0) : this.blind + 1;
    this.rest = 0;
    this.lesson = 0;
    return v;
  }
}
